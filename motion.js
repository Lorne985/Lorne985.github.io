// All coordinates are in the 940 × 1672 artwork. Paths trace the clear floor,
// stopping at the edge of each seat. Entering furniture is a separate pose.
const Motion = (() => {
  const meet = [[372,1263], [545,1263]];
  const exits = {
    work: [[450,878], [324,947]],
    sleep: [[494,810], [590,838]],
    read: [[344,1264], [324,1112]],
    eat: [[605,1140], [488,1024]],
    sad: [[345,1410], [545,1410]]
  };
  const areas = {
    work:'work', study:'work', slack:'work',
    sleep:'sleep', nap:'sleep',
    read:'read', play:'read', tv:'read', daydream:'read', phone:'read', miss:'read',
    eat:'eat', coffee:'eat', sad:'sad', unset:'sad'
  };
  const group = kind => areas[kind];
  const dist = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  const mix = (a,b,t) => a.map((v,i) => v+(b[i]-v)*t);
  const clamp = t => Math.min(1,Math.max(0,t));
  const ease = t => t*t*(3-2*t);

  function route(from, to, id) {
    const a = group(from), b = group(to);
    const start = exits[a][id];
    const dest = exits[b][id];
    if (a === b) return [start];
    if (a === 'sad') return route(to,from,id).reverse();
    // Keep the approach to the far stool below the table, skirting both stools.
    if (b === 'eat') return route(to,from,id).reverse();
    if (a === 'eat') {
      if (b==='sleep'||b==='work') return id
        ? [start,[434,938],dest] : [start,[448,1080],[437,924],dest];
      if (b==='sad'&&!id) return [start,[428,1240],dest];
      return [start,dest];
    }
    if (a === 'read' && (b==='sleep'||b==='work')) return route(to,from,id).reverse();
    if (a === 'read') return id ? [start,[485,1155],dest] : [start,dest];
    if (b === 'sleep' || b === 'work') return [start,dest];
    const aisle = id ? [410,980] : [437,924];
    const turn = id ? [495,1105] : [400,1070];
    return [start,aisle,turn,dest];
  }

  function path(points) {
    const segments = [];
    let total = 0;
    for (let i=1; i<points.length; i++) {
      const a=points[i-1], b=points[i], length=dist(a,b);
      if (!length) continue;
      segments.push({a,b,length,start:total});
      total += length;
    }
    return {
      duration: total/0.36,
      sample(t,reverse) {
        const x = clamp(reverse ? 1-t : t)*total;
        const seg = segments.find(s => x <= s.start+s.length) || segments.at(-1);
        const {a,b,start,length} = seg;
        const dir = reverse ? -1 : 1;
        const dx = dir*(b[0]-a[0]), dy = dir*(b[1]-a[1]);
        const facing = Math.abs(dx) > Math.abs(dy)*.70 ? (dx>0 ? 'right':'left') : (dy>0?'down':'up');
        return {pos:mix(a,b,(x-start)/length),facing,travel:t*total};
      }
    };
  }

  const step = 270;
  const standing = (id,spot,facing) => ({id,pos:spot,facing,travel:0});
  function seated(id,activity,amount=1) {
    const feet=exits[group(activity)][id];
    if (activity==='unset') return standing(id,feet,'down');
    return {id,activity,amount,feet};
  }
  function stride(id, trip, elapsed, reverse) {
    return {id,...trip.sample(elapsed/trip.duration,reverse)};
  }
  function change(activities,id,next) {
    const from = activities[id];
    const trip = path(route(from,next,id));
    const target=activities.slice();
    target[id]=next;
    const duration = trip.duration ? 2*step + trip.duration : 240;
    return {
      target,duration,
      frame(t) {
        let actor;
        if (!trip.duration) actor=seated(id,t<120?from:next);
        else if (t<step) actor=seated(id,from,1-ease(t/step));
        else if (t<step+trip.duration) actor=stride(id,trip,t-step,false);
        else actor=seated(id,next,ease(clamp((t-step-trip.duration)/step)));
        return {actors:activities.map((act,i)=>i===id?actor:seated(i,act))};
      }
    };
  }
  // The receiver stays by their own furniture. Each point is the centre
  // of the two-person sprite in front of that particular occupied seat.
  const visits={
    work:[[451,897],[386,972]],
    read:[[424,1264],[384,1124]],
    eat:[[581,1168],[417,1024]],
    sad:[[428,1410],[462,1410]],
    sleep:[[496,811],[575,837]]
  };
  function visitRoute(from,dest,id) {
    const start=exits[group(from)][id];
    const via=[];
    // The table and its stools project into the right of the aisle.
    if (start[0]>550 && start[1]<1100 && dest[1]>900) via.push([452,937]);
    if (start[0]>550 && start[1]>1100 && dest[1]<1100) via.push([469,1099]);
    if (dest[0]>550 && dest[1]>1100 && start[1]<1100) via.push([474,1089]);
    if (dest[0]>550 && dest[1]<900 && start[1]>900) via.push([456,941]);
    // Approach a partner standing at the front of the room from their open side.
    if (dest[1]===exits.sad[1-id][1]) {
      if (start[0]>550 && !id) via.push([428,1240]);
      if (group(from)==='read' && id) via.push([474,1196]);
    }
    return [start,...via,dest];
  }

  // Compare furniture, not the activity name: reading and playing both use the sofa.
  const sharedPlace={work:'desk',sleep:'sleep',read:'sofa',eat:'table',sad:'floor'};
  function interactionPlace(activities,leader) {
    const area=group(activities[1-leader]);
    if(group(activities[leader])===area)return sharedPlace[area];
    return area==='sleep'?'visitor':'standing';
  }
  function together(activities,leader,kind) {
    const place=interactionPlace(activities,leader);
    const playTime=kind==='hold'?2580:2240;
    if (place!=='visitor' && place!=='standing') {
      // Begin and end with each resident's own pose. The two-person keyframes
      // between these phases share the seat anchors, with no route or exit.
      const duration=2*step+playTime;
      return {
        target:activities.slice(), duration,
        frame(t) {
          const edge=Math.min(t,duration-t);
          if (edge<=0) return rest(activities);
          if (edge<step) return {...rest(activities), turn:ease(edge/step), place, leader};
          return {action:kind,leader,place,progress:clamp((t-step)/playTime)};
        }
      };
    }
    const recipient=1-leader;
    const activity=activities[recipient];
    const area=group(activity);
    const asleep=area==='sleep';
    const where=visits[area][recipient];
    const side=id=>[where[0]+(id?83:-83),where[1]];
    const goal=asleep?where:side(leader);
    const trip=path(visitRoute(activities[leader],goal,leader));
    const restTime=asleep||activity==='unset'?0:step;
    const reach=step+trip.duration;
    const arrival=reach+restTime;
    const duration=arrival*2+playTime;
    return {
      target:activities.slice(),duration,
      frame(t) {
        const returning=t>=arrival+playTime;
        if (!returning && t>=arrival) {
          return {action:kind,leader,place,progress:clamp((t-arrival)/playTime),
            where, sleeper:asleep?seated(recipient,activity):null};
        }
        // Reverse the approach after the action, without changing user state.
        const clock=returning ? duration-t : t;
        return {actors:activities.map((act,i)=>{
          if (i===recipient) {
            if (!restTime || clock<=reach) return seated(i,act);
            return {...seated(i,act,1-ease((clock-reach)/step)),feet:side(i)};
          }
          if (clock<step) return seated(i,act,1-ease(clamp(clock/step)));
          if (clock>=reach) return standing(i,goal,i?'left':'right');
          const elapsed=clock-step;
          return stride(i,trip,returning?trip.duration-elapsed:elapsed,returning);
        })};
      }
    };
  }
  const rest = activities => ({actors:activities.map((a,i)=>seated(i,a))});
  return {rest,change,together,meet,group,interactionPlace};
})();
if (typeof module!=='undefined') module.exports=Motion;
