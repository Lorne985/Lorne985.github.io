// All routes and paw anchors use the same 940 × 1672 coordinates as the room.
window.Kitten=(()=>{
  'use strict';
  const src=name=>'art/'+name+'.webp';
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  // Visit and return at the same waypoint, so a hop never cuts across a
  // chair or the end of the coffee table. Leave the lower circuit to people.
  const chair=[393,931],bed=[495,881],near=[340,1396],far=[356,1120],upper=[359,1086];
  const aisle=[[358,1004],chair,[440,895],bed,[462,972],[465,1055]];
  const paths=[
    [[470,1452],[407,1474],near,[342,1300],far,...aisle,
      [514,1112],[604,1168],[622,1237],[577,1316],[541,1396]],
    [[415,1106],upper,...aisle]
  ];
  const launch=(name,seat)=>name==='desk'?chair:name==='bed'?bed:crowded?upper:seat===1?far:near;
  const antics={
    groom:[260,0,1,0,1,2,3,2,1,2,3,2,0],
    stretch:[310,4,5,6,6,6,7,7,5,4],
    look:[440,8,11,9,9,10,10,11,8],
    chase:[120,12,13,14,15,16,17,18,19,12,13,14,15,16,17,18,19,12]
  };
  // Resting frames share the same paw line as the other catplay frames.
  // Each sequence eases into its pose, holds, then lifts the head again.
  const rests={
    loaf:[20,21,22,22,22,22,22,23,22,22,22,22,22,22,23,22,22,22,22,22,21,20],
    chin:[24,25,27,26,26,26,26,26,26,27,26,26,26,26,26,26,26,27,25,24],
    curl:[24,25,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,26,25,24]
  };
  const restNames=Object.keys(rests),restStep=340;
  const atlas={},failed=new Map(),hearts=[];
  const networkArt=typeof LocalAssets==='undefined'&&/^https?:$/.test(window.location?.protocol);
  const actions=Object.keys(antics),stride=[0,1,3,2];
  const perches=['sofa','bed','desk'];
  const random=(min,max)=>min+Math.random()*(max-min);
  const wait=()=>random(12500,18700);
  const sinceZoom=()=>random(120000,240000);
  const distance=([u,v])=>Math.hypot(u-x,v-y);
  const clamp=t=>Math.min(1,Math.max(t,0));
  const sheets=name=>perches.includes(name)||name==='patrol'||name==='zoom'?['catwalk','catrun','catplay']:
    ['catplay'];
  let button,redraw,idle,desired,target,previous,clock,live,due,touch,nextZoom;
  let x,y,width=180,phase,began,route,manual,crowded,mirror,back,travel,dash;
  let visit,afterPatrol,restIndex;
  let pointer=null,lastX,lastY,pose=2,timer,calmTimer,visible=false;
  function state(name){
    phase=name;began=clock;
  }
  function rest(){
    restIndex=(restIndex+1)%restNames.length;
    route=dash=null;state('resting');due=clock+wait();
  }
  function place(){
    const left=+(x/9.4).toFixed(3)+'%',top=+((y-elevation()-size()*.415)/16.72).toFixed(3)+'%';
    if(button.style.left!==left)button.style.left=left;
    if(button.style.top!==top)button.style.top=top;
    const name=pointer!==null||live-touch<1330?'petting':phase;
    if(button.dataset.motion!==name)button.dataset.motion=name;
    const surface=visit?.stage==='air'?'air':visit?.points[visit.index][3]||'floor';
    if(button.dataset.surface!==surface)button.dataset.surface=surface;
    const stage=visit?.stage||'';
    if(button.dataset.stage!==stage)button.dataset.stage=stage;
  }
  function resize(){
    const w=button.parentElement.clientWidth;
    if(w&&!visible)resumeArt();
    visible=w>0;
    if(w)width=Math.min(74,Math.max(69,w*.177))*940/w;
    place();redraw();
  }
  function reset(){
    if(!button)return;
    clearTimeout(timer);clearTimeout(calmTimer);
    pointer=previous=manual=route=dash=null;mirror=back=false;
    visit=null;afterPatrol=false;restIndex=0;
    crowded=null;live=clock=began=travel=0;touch=-1e5;hearts.length=0;
    [x,y]=paths[0][0];state('resting');due=12300;nextZoom=sinceZoom();
    button.setAttribute('aria-label','摸摸小猫');place();
  }
  // Keep one retry per missing sheet. A foreground or reconnect event can
  // take the pending retry early, never start another copy of an active load.
  function retryArt(name){
    const job=failed.get(name);
    if(!job||document.hidden||window.navigator?.onLine===false||!button.parentElement.clientWidth)return;
    clearTimeout(job.timer);
    failed.delete(name);
    load(name,Math.min(job.delay*2,60000));
  }
  function resumeArt(){
    if(networkArt)for(const name of [...failed.keys()])retryArt(name);
  }
  function load(name,delay=2000){
    const img=new Image();
    img.onload=()=>{
      atlas[name]=img;
      if(typeof LocalAssets==='undefined'&&/^https?:$/.test(window.location?.protocol)&&typeof navigator!=='undefined'){
        const sw=navigator.serviceWorker;
        if(sw&&!sw.controller)sw.ready.then(reg=>reg.active?.postMessage({type:'warm',name})).catch(()=>{});
      }
      if(name==='cat'){
        button.hidden=false;resize();
        // Leave the room and all controls usable throughout the idle loads.
        const later=()=>['catwalk','catplay','catrun'].forEach(key=>load(key));
        if(window.requestIdleCallback)requestIdleCallback(later,{timeout:2200});
        else setTimeout(later,360);
      }
      redraw();
    };
    img.onerror=()=>{
      failed.set(name,{delay,timer:networkArt?setTimeout(()=>retryArt(name),delay):null});
      if(manual&&sheets(manual).includes(name))manual=null;
    };
    if(name!=='cat')img.fetchPriority='low';
    img.src=src(name);
  }
  function love(){
    if(hearts.length&&live-hearts[hearts.length-1].at<205)return;
    hearts.push({at:live,dir:hearts.length%2?1:-1});
    if(hearts.length>4)hearts.shift();
  }
  function settleTouch(){
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if(pointer!==null)return;
      button.setAttribute('aria-label','摸摸小猫');
      if(calm.matches)touch=-1e5;
      place();redraw();
    },1450);
  }
  function enjoy(which){
    if(!visit)clearTimeout(calmTimer);
    if(visit?.stage==='approach'||visit?.stage==='ready'&&visit.index===0)visit=null;
    manual=null;
    if(visit){
      // Finish an airborne stride, then stay for the stroke. Never restart
      // a cancelled sprint behind the user's hand.
      if(visit.rush){visit.rush=false;visit.hold=wait();state(visit.name);dash=null;}
      visit.resume=null;
    }else rest();
    touch=live;pose=which;love();
    button.setAttribute('aria-label','小猫正舒服地蹭你的手');
    place();redraw();settleTouch();
  }
  function release(e){
    if(pointer===null||e&&e.pointerId!==pointer)return;
    window.RoomSound?.unpet?.();
    pointer=null;touch=live;redraw();settleTouch();
  }
  function init(draw,isIdle,getStates,getTarget){
    if(button)return;
    button=document.querySelector('#pet');
    if(!button)return;
    redraw=draw;idle=isIdle;desired=getStates;target=getTarget;
    reset();button.hidden=true;
    if(window.ResizeObserver)new ResizeObserver(resize).observe(button.parentElement);
    else window.addEventListener('resize',resize);
    document.addEventListener('visibilitychange',()=>{
      previous=null;
      if(document.hidden)release();
      else {resumeArt();redraw();}
    });
    if(networkArt){
      window.addEventListener('online',resumeArt);
      window.addEventListener('pageshow',resumeArt);
    }
    window.addEventListener('blur',()=>release());
    calm.addEventListener('change',()=>{
      clearTimeout(calmTimer);landOnFloor();manual=null;previous=null;redraw();
    });
    button.addEventListener('pointerdown',e=>{
      if(pointer!==null||e.button!==0||!idle())return;
      // Test the original pose before petting replaces a sleeping sprite.
      // Moving the same finger never rolls another chance to respond.
      window.RoomSound?.pet(true);
      e.preventDefault();pointer=e.pointerId;
      button.setPointerCapture(pointer);lastX=e.clientX;lastY=e.clientY;
      enjoy(5);
    });
    button.addEventListener('pointermove',e=>{
      if(e.pointerId!==pointer||!idle())return;
      const dx=e.clientX-lastX,dy=e.clientY-lastY;
      if(Math.hypot(dx,dy)<3)return;
      lastX=e.clientX;lastY=e.clientY;
      window.RoomSound?.stroke?.();
      enjoy(Math.abs(dy)>Math.abs(dx)?5:(dx>0)!==mirror?4:6);
    });
    for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,release);
    button.onclick=e=>{if(e.detail===0&&idle()){window.RoomSound?.pet();enjoy(5)}};
    load('cat');
  }
  // Match the real seat assignment in Motion. Check the incoming activity
  // as well, so a resident walking to their chair has already reserved it.
  function freeSeat(name,seat){
    const states=[desired(),target?.()].filter(Boolean);
    if(name==='desk')return states.some(pair=>pair.some(a=>Motion.group(a)==='work')) ? -1 : 0;
    if(name!=='sofa')return 0;
    return (seat===undefined?[1,0]:[seat]).find(i=>
      states.every(pair=>Motion.group(pair[i])!=='read'))??-1;
  }
  function size(){
    if(!visit)return width;
    const {index,to,points,stage,progress}=visit;
    const at=i=>points[i][3]==='bed'?width*.6875:Math.min(width,points[i][2]);
    return stage==='air'?at(index)+(at(to)-at(index))*progress:at(index);
  }
  function elevation(){
    if(!visit&&phase==='zoom')return dash.lift;
    if(visit?.stage!=='air')return 0;
    const {progress:p,height}=visit;
    return 4*height*p*(1-p);
  }
  function landOnFloor(){
    if(visit)[x,y]=visit.points[0];
    visit=null;rest();
  }
  function headTo(name,mode,seat=freeSeat(name)){
    if(seat<0||freeSeat(name,seat)<0)return false;
    const ground=launch(name,seat),rush=mode==='zoom',resume=mode==='patrol'?route:null;
    // x, paw line, perspective width limit and contact surface.
    const points=[[...ground,Infinity,'floor']];
    if(name==='bed')points.push([611,703,Infinity,'bed']);
    else if(name==='desk')points.push([357,752,151,'chair'],[431,575,138,'desk']);
    else points.push(seat===1?[171,1108,167,'sofa']:[170,1277,165,'sofa']);
    if(!rush){route=null;travel=0;state(name);}
    // Only direct requests need an approach. Patrols arrive at the waypoint.
    const via=ground[1]<1070&&x>460&&y>1100?[438,1112]:null;
    const hold=rush?130:resume?random(2200,4150):wait();
    visit={name,seat,points,via,stage:'approach',index:0,elapsed:0,hold,resume,rush};
    if(mode)prepareHop(1);
    else if(calm.matches){
      visit.index=points.length-1;visit.stage='stay';
      [x,y]=points[visit.index];mirror=name!=='desk';
    }
    return true;
  }
  function prepareHop(direction){
    const v=visit;
    v.to=v.index+direction;v.elapsed=0;v.stage='ready';
    if(!v.to&&v.points[0][1]>1110&&[desired(),target?.()].some(pair=>pair?.some(a=>Motion.group(a)==='sad'))){
      v.points[0]=[391,1109,Infinity,'floor'];
    }
    const [tx,ty]=v.points[v.to];
    mirror=tx>x;back=ty<y;
    v.duration=v.rush?260:direction===1?480:430;
    v.height=v.name==='sofa'?90:direction===1?95:54;
  }
  function leave(){
    if(visit.escape)return;
    if(calm.matches){clearTimeout(calmTimer);landOnFloor();return;}
    visit.escape=true;
    if(visit.stage==='air'||visit.stage==='land')return;
    if(visit.index===0){visit=null;rest();}
    else prepareHop(-1);
  }
  function hop(dt,petting){
    const v=visit;
    if(v.stage==='approach'){
      if(v.via){if(stepTo(v.via,dt*.19))v.via=null;}
      else if(stepTo(v.points[0],dt*.19))prepareHop(1);
      return;
    }
    if(v.stage!=='air'&&!(v.stage==='land'&&v.elapsed<90)&&petting&&!v.escape)return;
    v.elapsed+=v.stage==='stay'?dt:Math.min(110,dt*(v.escape?2.2:1));
    if(v.stage==='stay'){
      if(v.elapsed>=v.hold)prepareHop(-1);
    }else if(v.stage==='ready'){
      if(v.elapsed>=(v.rush?70:310)){v.stage='air';v.progress=0;v.elapsed=0;}
    }else if(v.stage==='air'){
      const [u,w]=v.points[v.index],[tx,ty]=v.points[v.to];
      const p=v.progress=clamp(v.elapsed/v.duration);
      // The desk's clear landing strip is on the right of the keyboard.
      const side=v.name==='desk'&&Math.max(v.index,v.to)===2 ? 37*4*p*(1-p) : 0;
      // Curve around the front edge of the near cushion, clear of the
      // reader's feet on the far cushion, in either direction.
      const front=v.name==='sofa'&&v.seat===0?4*p*(1-p):0;
      x=u+(tx-u)*p+side+(crowded?80:0)*front;
      y=w+(ty-w)*p+(crowded?96:56)*front;
      if(p===1){
        v.direction=v.to-v.index;v.index=v.to;
        v.stage='land';v.elapsed=0;
        // A stroke in flight gets an immediate heart and a full rub on landing.
        if(petting&&!v.escape)touch=live;
      }
    }else if(v.elapsed>=(v.rush?70:180)){
      if(!v.index){
        if(v.rush&&!v.escape)visit=null;
        else if(v.resume&&!v.escape){
          visit=null;route=v.resume;travel=0;state('walking');
        }else landOnFloor();
      }
      else if(v.escape||v.direction<0)prepareHop(-1);
      else if(v.index+1<v.points.length)prepareHop(1);
      else {v.stage='stay';v.elapsed=0;mirror=v.name!=='desk';}
    }
  }
  function perchFrame(){
    const {name,stage,progress:p,elapsed}=visit;
    if(stage==='stay'){
      if(visit.rush)return ['catrun',elapsed<60?6:0];
      if(name==='desk')return ['catplay',[8,11,10,8,8,9,8][Math.floor(elapsed/1230)%7]];
      if(name==='bed')return ['catplay',calm.matches||elapsed>=520?28:elapsed<260?25:26];
      const blink=elapsed%3650;
      return ['cat',blink<2940?0:blink<3090?1:blink<3320?2:0];
    }
    const frame=stage==='ready'?(elapsed<(visit.rush?35:170)?0:1):
      stage==='air'?(p<.19?2:p<.59?3:p<.8?4:7):(elapsed<(visit.rush?35:90)?5:6);
    return ['catrun',frame+(back?8:0)];
  }
  function circuit(laps,hopAllowed){
    const path=paths[Number(crowded)];
    let index=0;
    path.forEach((p,i)=>{if(distance(p)<distance(path[index]))index=i;});
    const dir=Math.random()<.5?1:-1;
    const point=i=>path[(index+path.length*3+dir*i)%path.length];
    const pts=[];
    if(distance(point(0))>4)pts.push(point(0));
    for(let j=1;j<=path.length*laps;j++)pts.push(point(j));
    let jump=null;
    if(hopAllowed&&atlas.catwalk&&atlas.catrun&&atlas.catplay&&!calm.matches){
      const choices=perches.filter(name=>freeSeat(name)>=0);
      const name=choices[Math.floor(random(0,choices.length))],seat=freeSeat(name);
      const at=launch(name,seat);
      // A running start and some room for the stride after the landing.
      // If starting right at the launch, visit it on the return leg.
      let i=pts.indexOf(at);
      if(i===0)i+=path.length;
      for(let j=1;pts.length<i+4;j++)pts.push(point(j));
      jump={name,seat,point:at,remaining:pts.length-i-1};
    }
    return {pts,jump};
  }
  function patrol(preview=false){
    const laps=1+Math.floor(Math.random()*2);
    route=circuit(laps,preview||Math.random()<.55);
    route.stop=Math.floor(random(1,route.pts.length-1));
    if(route.jump&&route.stop===route.pts.length-route.jump.remaining)route.stop--;
    state('walking');travel=0;
  }
  function zoom(){
    route=null;state('zoom');
    dash=circuit(crowded?2:1,true);
    const jumpTime=dash.jump?(dash.jump.name==='desk'?4:2)*400+130:0;
    let length=0,u=x,v=y;
    for(const [a,b] of dash.pts){length+=Math.hypot(a-u,b-v);u=a;v=b;}
    dash.ready=370;dash.stride=0;dash.lift=0;dash.jumpTime=jumpTime;
    dash.speed=length/(random(3760,4510)-dash.ready-jumpTime);
    nextZoom=clock+sinceZoom();
  }
  function begin(name){
    if(name==='patrol')patrol(true);
    else if(name==='zoom')zoom();
    else if(perches.includes(name))headTo(name);
    else {route=null;state(name);}
  }
  function stepTo([tx,ty],speed){
    const dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy);
    const step=Math.min(len,speed);
    if(len){mirror=dx>0;back=dy<0;x+=dx*step/len;y+=dy*step/len;travel+=step;}
    if(step<len)return false;
    x=tx;y=ty;return true;
  }
  function atJump(track,point,mode){
    const jump=track.jump;
    if(!jump||jump.point!==point||track.pts.length!==jump.remaining)return false;
    track.jump=null;
    if(mode==='patrol'&&clock+15000>=nextZoom)return false;
    if(headTo(jump.name,mode,jump.seat))return true;
    // A new reservation can arrive during the approach. Use the rest of the
    // sprint for another run along the floor instead of jumping on someone.
    if(mode==='zoom'){
      const path=paths[Number(crowded)];
      const start=path.indexOf(point),dir=path[(start+1)%path.length]===track.pts[0]?1:-1;
      let extra=0,last=track.pts.at(-1),i=path.indexOf(last);
      while(extra<track.speed*track.jumpTime){
        i=(i+dir+path.length)%path.length;
        const next=path[i];
        extra+=Math.hypot(next[0]-last[0],next[1]-last[1]);
        track.pts.push(next);last=next;
      }
    }
    return false;
  }
  function walk(dt){
    const point=route.pts[0];
    if(!stepTo(point,dt*.149))return;
    route.pts.shift();
    if(!route.pts.length){afterPatrol=!route.refuge&&!route.jumped;rest();return;}
    route.stop--;
    if(atJump(route,point,'patrol'))visit.resume.jumped=true;
    else if(route.stop===0&&atlas.catplay)state(actions[Math.floor(random(0,actions.length))]);
  }
  function run(dt){
    const crouch=Math.min(dt,dash.ready);
    dash.ready-=crouch;dt-=crouch;
    // Consume leftover time at each turn. Short jump stages use small steps
    // so a slow phone still completes the circuit in the same 3–5 seconds.
    while(dt>0){
      if(visit){
        const step=Math.min(dt,10);
        hop(step,false);dt-=step;
        if(phase!=='zoom')return;
        continue;
      }
      const point=dash.pts[0];
      const step=Math.min(dt,distance(point)/dash.speed);
      const arrived=stepTo(point,step*dash.speed+1e-7);
      dash.stride+=step;dt-=step;
      const t=(dash.stride%320)/320;
      dash.lift=t<.72?width*.21*4*(t/.72)*(1-t/.72):0;
      if(!arrived)return;
      dash.pts.shift();
      if(!dash.pts.length){rest();return;}
      if(atJump(dash,point,'zoom')){dash.lift=0;dash.stride=0;}
    }
  }
  function advance(t,frame){
    const dt=previous===null?0:Math.min(250,Math.max(0,t-previous));
    previous=t;
    if(document.hidden||!visible||document.querySelector('dialog[open]')){
      previous=null;return;
    }
    const free=idle(),incoming=target?.();
    if(!free){
      // Only yield the furniture during a room animation. Neither a pending
      // operation nor time spent in the background advances the patrol clock.
      if(visit&&(incoming||frame?.action||frame?.turn)){
        leave();
        if(visit)hop(dt,false);
      }else previous=null;
      return;
    }
    live+=dt;
    const onRug=desired().some(a=>a==='sad'||a==='unset')||
      frame?.actors?.some(a=>a.activity==='sad'||a.pos&&a.pos[1]>1250)===true;
    const petting=pointer!==null||live-touch<1330;
    if(visit){
      if(manual||freeSeat(visit.name,visit.seat)<0||onRug!==crowded)leave();
      if(visit){
        if(!calm.matches){
          if(!petting)clock+=dt;
          if(visit.rush&&!visit.escape)run(dt);
          else hop(dt,petting);
        }
        return;
      }
    }
    if(crowded!==onRug){
      crowded=onRug;
      if(crowded&&y>1120){
        if(calm.matches||!atlas.catwalk||clock===0){[x,y]=paths[1][0];rest();}
        else {route={pts:[paths[1][0]],stop:-1,refuge:true};state('walking');}
      }else if(route||phase==='zoom')rest();
    }
    if(petting)return;
    const ready=manual&&sheets(manual).every(name=>atlas[name]);
    if(calm.matches){
      if(ready){
        clearTimeout(calmTimer);begin(manual);manual=null;
        calmTimer=setTimeout(()=>{landOnFloor();redraw();},1800);
      }
      return;
    }
    clock+=dt;
    if(ready){begin(manual);manual=null;}
    else if(clock>=nextZoom&&atlas.catrun)zoom();
    if(visit)hop(dt,false);
    else if(phase==='walking')walk(dt);
    else if(phase==='zoom')run(dt);
    else if(phase==='resting'){
      if(clock>=due&&atlas.catwalk){
        if(afterPatrol&&clock+28500<nextZoom&&atlas.catplay&&atlas.catrun&&Math.random()<.45){
          const choices=perches.filter(name=>freeSeat(name)>=0);
          headTo(choices[Math.floor(random(0,choices.length))]);
        }else patrol();
        afterPatrol=false;
      }
    }else if(rests[phase]){
      if(clock-began>=restStep*rests[phase].length)rest();
    }else{
      const frames=antics[phase];
      if(clock-began>=frames[0]*(frames.length-1)){
        if(route)state('walking');else rest();
      }
    }
  }
  function pick(){
    const age=clock-began,d=live-touch;
    if(visit?.stage==='air'||visit?.stage==='land'&&visit.elapsed<90||visit?.escape)return perchFrame();
    if(pointer!==null||d<1330){
      if(calm.matches)return ['cat',2];
      if(pointer!==null)return ['cat',d>370?2:pose];
      return ['cat',d<320?pose:d<610?4:d<790?5:d<1080?6:2];
    }
    if(visit&&visit.stage!=='approach')return perchFrame();
    if(calm.matches&&phase!=='resting'){
      if(phase==='walking')return ['catwalk',1];
      if(phase==='zoom')return ['catrun',1];
      return ['catplay',({groom:2,look:9,stretch:6,chase:14,loaf:22,chin:26,curl:28})[phase]];
    }
    if(phase==='walking'||visit?.stage==='approach'){
      const leg=Math.floor(travel/(width*.143))%4;
      return ['catwalk',back?4+leg:stride[leg]];
    }
    if(phase==='zoom'){
      const frame=dash.ready>160?0:dash.ready>0?1:[2,3,3,4,7,5,6,1][Math.floor(dash.stride%320/40)];
      return ['catrun',frame+(back?8:0)];
    }
    if(antics[phase]){
      const frames=antics[phase];
      return ['catplay',frames[1+Math.floor(age/frames[0])]];
    }
    if(calm.matches)return ['cat',0];
    const frames=rests[phase]||rests[restNames[restIndex]];
    const index=Math.floor((age-(rests[phase]?0:2140))/restStep);
    if(atlas.catplay&&index>=0&&index<frames.length)return ['catplay',frames[index]];
    const loop=age%15800,blink=loop%3400;
    return ['cat',loop>9750&&loop<11900?7:loop>11900&&loop<12500?1:
      loop>3670&&loop<5350||loop>12700&&loop<13750?3:blink<2940?0:blink<3020?1:blink<3160?2:blink<3240?1:0];
  }
  function heart(c,age,dir){
    const dx=x+(mirror?1:-1)*size()*.13+dir*(16+Math.sin(age*4)*10),dy=y-elevation()-size()*.79-age*64;
    const scale=1.55*(.74+Math.sin(age*3)*.38);
    c.save();c.translate(dx,dy);c.scale(scale,scale);
    c.globalAlpha=clamp(Math.min((age+.02)*10,(1-age)*4));
    c.beginPath();c.moveTo(0,7);
    c.bezierCurveTo(-4,3,-10,-1,-7,-6);c.quadraticCurveTo(-4,-10,0,-5);
    c.quadraticCurveTo(4,-10,7,-6);c.bezierCurveTo(10,-1,4,3,0,7);
    c.lineWidth=2;c.strokeStyle='#953c41';c.stroke();c.fillStyle='#ff7888';c.fill();
    c.fillStyle='#ffe8cf';c.fillRect(-5,-5,2.5,2.5);c.restore();
  }
  function paint(c,cover){
    const [key,i,lift=0]=pick(),w=size(),s=w/101,h=elevation();
    c.save();c.translate(Math.round(x),Math.round(y));if(mirror)c.scale(-1,1);
    c.fillStyle='rgba(86,37,29,.23)';
    const radius=1-h/230;
    c.beginPath();c.ellipse(0,-w*.125,w*.34*radius,w*.065*radius,phase==='walking'&&back ? .22 : -.18,0,2*Math.PI);c.fill();
    c.shadowColor='#55252269';c.shadowOffsetY=2;c.shadowBlur=3;
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    c.drawImage(atlas[key],i%4*120,Math.floor(i/4)*144,120,144,-60*s,-136*s-lift-h,120*s,144*s);
    c.restore();
    if(visit&&visit.stage!=='approach'){
      if(visit.name==='desk')cover?.('chair');
      if(visit.name==='sofa'&&visit.seat===0)cover?.('sofa');
    }
    if(calm.matches){if(live-touch<1330)heart(c,.33,1);}
    else for(const e of hearts){const age=(live-e.at)/1140;if(age>=0&&age<1)heart(c,age,e.dir);}
  }
  function draw(c,t,frame,cover){
    if(!button||!atlas.cat)return;
    advance(t,frame);place();
    // The duvet is itself a foreground layer. At the foot of the bed
    // defer painting until that layer is restored, still before lighting.
    if(cover&&visit?.name==='bed'&&visit.stage!=='approach')return ()=>paint(c,cover);
    paint(c,cover);
  }
  function canMeow(){
    if(!button||button.hidden||!visible||!atlas.cat||!idle())return false;
    if(visit?.name==='bed'&&visit.stage!=='approach')return false;
    if(phase==='chin'||phase==='curl')return false;
    const [sheet,index]=pick();
    return !(sheet==='cat'&&index===7||sheet==='catplay'&&index>=24);
  }
  function callMood(){
    if(phase==='look'||phase==='walking'||visit?.stage==='approach'||
        (visit?.name==='desk'&&visit.stage==='stay'))return 'greeting';
    if(phase==='resting'||phase==='loaf'||(visit?.name==='sofa'&&visit.stage==='stay'))return 'attention';
    return 'busy';
  }
  const api={init,draw,reset,canMeow,callMood};
  if(typeof LocalAssets!=='undefined'&&LocalAssets)api.preview=name=>{
    if(!button||!['zoom','patrol',...actions,...restNames,...perches].includes(name)||failed.has('cat')||
      sheets(name).some(n=>failed.has(n))||freeSeat(name)<0)return false;
    manual=name;touch=-1e5;redraw();return true;
  };
  return api;
})();
