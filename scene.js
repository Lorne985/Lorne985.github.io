window.Scene = (() => {
  'use strict';
  const atlas={"walk":[[4,4,152,282],[180,4,144,283],[356,4,147,282],[532,4,150,282],[4,300,161,272],[180,300,149,274],[356,300,157,274],[532,300,164,274],[4,596,144,286],[180,596,141,284],[356,596,144,288],[532,596,141,286],[4,892,151,275],[180,892,147,272],[356,892,149,277],[532,892,145,274],[4,1188,149,280],[180,1188,139,280],[356,1188,145,280],[532,1188,142,280],[4,1484,142,282]],"duo":[[4,4,430,439],[444,4,326,441],[884,4,399,439],[4,476,381,456],[444,476,417,432],[884,476,381,464]]};
  const $=s=>document.querySelector(s);
  const canvas=$('.scene canvas'), ctx=canvas.getContext('2d',{alpha:false});
  const {width:W,height:H}=canvas;
  const art={}, pending=new Map();
  // A tab running the previous atlas may still request the original sofa.
  const sourceName=name=>name==='sofa'?'sofaseated':name;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');

  function loadOne(name,signal) {
    if (pending.has(name)) return pending.get(name);
    const img=new Image();
    const task=new Promise((resolve,reject)=>{
      function detach() {
        img.onload=img.onerror=null;
        signal?.removeEventListener('abort',cancel);
      }
      function cancel() {
        detach();
        pending.delete(name);
        img.removeAttribute('src');
        reject(new Error('ASSET'));
      }
      img.onload=()=>{detach();art[name]=img;resolve(img);};
      img.onerror=()=>{detach();pending.delete(name);reject(new Error(name));};
      signal?.addEventListener('abort',cancel,{once:true});
    });
    pending.set(name,task);
    img.src='art/'+sourceName(name)+'.webp';
    return task;
  }

  function load(...names) {
    return Promise.all(names.map(name=>loadOne(name==='pose'?'heads':name)));
  }

  // Sleep, portraits and unset standing poses share the small heads sheet.
  // Each seated activity loads only the two frames for the requested slot.
  function prepare(activities,signal) {
    const names=[];
    for (const [id,a] of activities.entries()) {
      if (a==='nap'||a==='sleep'||a==='unset') continue;
      const name=a+id;
      if (!Object.hasOwn(ExtraAtlas,name)) return Promise.reject(new Error('未知活动 '+a));
      names.push(name);
    }
    return Promise.all(names.map(name=>loadOne(name,signal)));
  }
  function prepareChange(activities,signal) {
    return Promise.all([prepare(activities,signal),loadOne('walk',signal)]);
  }
  function interactionAssets(activities,leader,kind='hug') {
    const place=Motion.interactionPlace(activities,leader);
    if(place==='standing')return ['walk','standing'];
    if(place!=='visitor')return [place];
    if(kind==='kiss')return ['walk','visitor'];
    return kind==='hold'?['walk','bed','duo']:['walk','bed'];
  }
  function prepareInteraction(activities,leader,signal,kind='hug') {
    const names=interactionAssets(activities,leader,kind);
    return Promise.all(names.map(name=>loadOne(name,signal)));
  }
  const prepareBed=(pose,signal)=>loadOne(Pillows.asset(pose),signal);

  // The origin of each sprite is at the middle of its lower edge.
  function draw(sheet,n,x,y,h,flip=false,c=ctx) {
    const rect=(atlas[sheet] ?? ExtraAtlas[sheet] ?? window.PairAtlas[sheet])[n];
    const w=Math.round(h*rect[2]/rect[3]);
    c.save();
    c.translate(Math.round(x),Math.round(y));
    if(flip) c.scale(-1,1);
    c.drawImage(art[sheet],...rect,-Math.round(w/2),-Math.round(h),w,Math.round(h));
    c.restore();
  }

  const poly=coords=>{
    const p=new Path2D();
    coords.forEach(([x,y])=>p.lineTo(x,y));
    p.closePath();
    return p;
  };
  // Foreground pieces use the original pixels from the same plate.
  const chair=[
    poly([[373,760],[373,685],[382,666],[459,624],[477,627],[487,646],[493,760],[407,782]]),
    poly([[183,838],[183,766],[189,747],[247,709],[266,714],[275,733],[285,812],[215,858]])
  ];
  const duvet=poly([[492,614],[528,560],[578,533],[612,525],[635,527],[667,539],[701,553],[752,558],[792,570],[818,589],[810,648],[680,687],[510,667]]);
  const armrest=poly([[0,1280],[29,1268],[208,1272],[229,1290],[229,1425],[0,1425]]);
  // The original cups are painted into the room. Restore the tabletop and
  // vase behind them before drawing the two drinks or putting them in hand.
  const steam=poly([[651,786],[667,774],[676,776],[678,789],[670,796],[678,800],
    [679,811],[672,819],[672,829],[658,831],[646,808],[648,793]]);
  function liftCup() {
    ctx.save();
    ctx.clip(steam);
    ctx.drawImage(art.room,611,761,40,25,645,772,40,25);
    ctx.drawImage(art.room,611,797,40,24,645,797,40,24);
    ctx.transform(1,-.16,0,1,645,814);
    ctx.drawImage(art.room,680,816,18,18,0,7,40,18);
    ctx.restore();
    ctx.drawImage(art.room,680,825,20,6,655,825,20,6);
    ctx.drawImage(art.room,704,831,8,63,637,831,67,63);
  }
  const mug=poly([[744,851],[757,845],[766,844],[766,818],[779,818],[784,846],
    [790,854],[807,857],[810,890],[793,897],[785,903],[747,903],[742,888]]);
  function liftRightCup() {
    ctx.save();
    ctx.clip(mug);
    ctx.drawImage(art.room,784,825,22,34,766,817,22,34);
    ctx.drawImage(art.room,703,844,9,60,741,844,70,60);
    ctx.translate(1478,0);
    ctx.scale(-1,1);
    ctx.drawImage(art.room,714,841,25,49,714,841,25,49);
    ctx.restore();
  }
  function drinks(actors) {
    const holding=id=>actors?.[id].activity==='coffee'&&actors[id].amount>=.5;
    if (art.boba||holding(1)) liftCup();
    if (art.boba||holding(0)) liftRightCup();
    if (!art.boba) return;
    if (!holding(1)) {shadow(671,882,22);ctx.drawImage(art.boba,641,806,53,78);}
    if (!holding(0)) {shadow(777,897,22);ctx.drawImage(art.boba,747,821,53,78);}
  }
  const lights=[[195,477,64],[366,470,128],[871,563,130],[664,1327,110],[253,191,48],[542,80,52],[640,166,53],[756,225,51],[870,229,47]];
  function cover(shape) {
    ctx.save();ctx.clip(shape);ctx.drawImage(art.room,0,0,W,H);ctx.restore();
  }
  function shadow(x,y,w) {
    ctx.save();ctx.fillStyle='rgba(55,21,12,.32)';
    ctx.beginPath();ctx.ellipse(x,y-3,w,10,0,0,2*Math.PI);ctx.fill();ctx.restore();
  }
  function ambience(t) {
    ctx.drawImage(art.room,0,0,W,H);
    if(art.decor)ctx.drawImage(art.decor,0,0,W,H);
    if(!reduced.matches) lamps(t);
    window.HomeWeather?.draw(ctx,t);
    // The tiny photo is made of the same two portraits as the activity menu.
    ctx.save();
    ctx.translate(821,286);ctx.transform(1,.21,0,1,0,0);
    ctx.beginPath();ctx.rect(0,0,90,85);ctx.clip();
    ctx.fillStyle='#735369';ctx.fillRect(0,0,90,85);
    ctx.fillStyle='#ce9761';ctx.fillRect(0,59,90,27);
    draw('heads',1,24,79,54);draw('heads',3,66,84,54);
    ctx.restore();
    window.Shared?.draw(ctx,t);
  }
  function lamps(t) {
    const power=1-(window.HomeLights?.level?.(t)??0);
    if(!power)return;
    ctx.save();
    ctx.globalAlpha=power;
    ctx.globalCompositeOperation='screen';
    lights.forEach(([x,y,r],i)=>{
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'rgba(255,165,41,'+(.18+.085*Math.sin(t/660+i*5))+')');
      g.addColorStop(1,'rgba(255,162,13,0)');
      ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
    });
    ctx.restore();
  }
  function walker(actor) {
    const {id,pos:[x,y],facing,travel}=actor;
    if (travel===0 && facing==='down') {
      shadow(x,y,58);
      draw('heads',4+id,x,y,272-7*id);
      return;
    }
    const step=Math.floor(travel/36)%4;
    const lateral=facing==='left'||facing==='right';
    let index=lateral ? 4*id+step : 8+4*id+(facing==='up'?1:0)+(step%2)*2;
    let mirror=facing==='left'||(!lateral&&step===3);
    // B 款只在左胸拼色，侧面及正面的另一迈步姿势需要独立画面。
    if (id===0 && mirror && facing!=='up') {
      index=facing==='left'?16+step:20;
      mirror=false;
    }
    shadow(x,y,58);
    draw('walk',index,x,y-(step%2)*5,272-7*id,mirror);
  }
  const seats={
    work:[[377,754],[208,834]],
    sleep:[[632,545],[745,570]],
    read:[[177,1332],[175,1150]],
    eat:[[747,1042],[601,1004]]
  };
  // Align each single pose with the near edge of the paired sprite before
  // changing keyframes. Both roots remain on the same seat, never on a path.
  const lean={
    work:[[0,1],[3,-1]],
    read:[[0,0],[0,0]],
    eat:[[-2,0],[2,0]],
    sad:[[29,0],[-29,0]]
  };
  function sit(actor,t,turn=0) {
    const {id,activity:a,amount,feet}=actor;
    const beat=t+id*745;
    const breath=reduced.matches?0:2.8*Math.sin(beat/560);
    const group=Motion.group(a);
    const at=group==='sad'?feet:seats[group][id];
    if (amount<.5) {
      const anchor=group==='sleep'?[id?728:628,685]:at;
      const pos=feet.map((v,i)=>v+(anchor[i]-v)*amount*.83);
      const face=group==='work'?'left':group==='sleep'?'up':
        group==='eat'&&!id?'left':group==='sad'?'down':'right';
      walker({id,pos,travel:0,facing:face});
      return;
    }
    if (group==='sleep') {
      draw('heads',id*2,at[0]+turn*(id?-6:6),at[1]+(1-amount)*70,110+breath);
      cover(duvet);
      return;
    }

    const moving=(1-amount)*.75;
    const [dx,dy]=lean[group][id];
    const x=at[0]+(feet[0]-at[0])*moving+dx*turn;
    const y=at[1]+(feet[1]-at[1])*moving+dy*turn;
    const height=({work:294,read:255,eat:231,sad:233}[group])+(1-amount)*14+breath;
    const variant=!reduced.matches && (
      a==='work'?beat%2890>2530:
      a==='read'?beat%4650>4000:
      a==='play'?beat%2720>2040:
      a==='miss'?beat%2350>1310:beat%2700>1770
    );
    // The second rice-bowl drawing faces right in the source sheet.
    draw(a+id,Number(variant),x,y,height,variant&&a==='eat'&&id===0);
    if (group==='work') cover(chair[id]);
    if (group==='read'&&!id) cover(armrest);
  }
  // Reuse the sleeve and grasp from the existing hand-holding frame. Only
  // the cuff emerges above the quilt, the sleeper never leaves the pillow.
  const arm=[
    poly([[145,220],[171,222],[197,270],[208,283],[216,306],[209,321],[178,321],
      [166,306],[163,281],[148,257],[143,235]]),
    poly([[223,234],[249,248],[237,300],[230,308],[218,309],[207,320],[182,320],
      [173,306],[173,285],[198,274],[195,258],[203,252]])
  ];
  function sleeperHand(id,x,y) {
    ctx.save();
    ctx.translate(x-34,y+25);
    ctx.scale(id ? .61 : -.61,.61);
    ctx.translate(-194,-296);
    ctx.clip(arm[id]);
    const rect=atlas.duo[2];
    ctx.drawImage(art.duo,...rect,0,0,rect[2],rect[3]);
    ctx.restore();
  }
  function bedside({action,leader,sleeper,progress:p,where},t) {
    // The recipient remains in bed with the duvet in front throughout.
    sit(sleeper,t);
    const [hx,hy]=seats.sleep[sleeper.id];
    if (action==='kiss') {
      forehead(leader,p,where);
      return;
    }
    const index=leader*3+{hug:0,pat:1,hold:2}[action];
    const height=leader?193:(action==='pat'?227:213);
    const [,,sw,sh]=ExtraAtlas.bed[index];
    const width=height*sw/sh;
    const reach=Math.min(1,p/.22,(1-p)/.22);
    const rise=reduced.matches?0:Math.sin(p*Math.PI*(action==='pat'?6:2))*3;
    const x=hx-width*.44+({hold:-24,hug:-8,pat:5}[action]);
    const y=hy+(leader?{hug:82,pat:58,hold:109}:{hug:94,pat:84,hold:116})[action]+rise;
    if (action==='hold'&&reach>.55) {
      ctx.save();
      if (!reduced.matches) ctx.globalAlpha=Math.min(1,(reach-.55)/.3);
      sleeperHand(sleeper.id,hx,hy);
      ctx.restore();
    }
    draw('bed',index,where[0]+(x-where[0])*reach,where[1]+(y-where[1])*reach,height);
    if(action==='hold')heart(hx-56,hy-120,p);
    if (action==='hug') {
      // Far arm slips behind the sleeping person's face, near arm rests on the duvet.
      ctx.save();
      ctx.beginPath();
      ctx.rect(hx-64,hy-121,130,108);
      ctx.clip();
      const breath=reduced.matches?0:2.8*Math.sin((t+sleeper.id*745)/560);
      draw('heads',sleeper.id*2,hx,hy,110+breath);
      ctx.restore();
    }
  }
  function forehead(leader,p,where) {
    const [hx,hy]=seats.sleep[1-leader];
    const near=Math.min(1,p/.28,(1-p)/.28);
    const n=leader+(near===1?2:0);
    const [,,sw,sh]=window.PairAtlas.visitor[n];
    const h=leader?204:221;
    const x=hx-h*sw/sh*.52, y=hy+(leader?57:65);
    const t=near*near*(3-2*near);
    draw('visitor',n,where[0]+(x-where[0])*t,where[1]+(y-where[1])*t,h);
  }
  function heart(x,y,p) {
    if (p<.28||p>.82)return;
    const phase=(p-.28)/.54;
    ctx.save();
    if (!reduced.matches) {
      y-=32*phase;
      ctx.globalAlpha=Math.min(1,phase*5,(1-phase)*4);
    }
    ctx.translate(Math.round(x)-14,Math.round(y)-27);
    ctx.fillStyle='#8a3437';
    ctx.fillRect(4,0,8,4);ctx.fillRect(16,0,8,4);
    ctx.fillRect(0,4,28,8);ctx.fillRect(4,12,20,4);
    ctx.fillRect(8,16,12,4);ctx.fillRect(12,20,4,4);
    ctx.fillStyle='#ff707a';
    ctx.fillRect(4,4,8,4);ctx.fillRect(16,4,8,4);
    ctx.fillRect(4,8,20,4);ctx.fillRect(8,12,12,4);ctx.fillRect(12,16,4,4);
    ctx.fillStyle='#fff3dc';ctx.fillRect(8,4,4,4);
    ctx.restore();
  }
  // Seat anchors are in the same drawing space as the one-person poses.
  const paired={
    desk:  [280,848,404],
    sofa:  [160,1343,478],
    table: [674,1056,294],
    sleep: [690,566,140],
    floor: [445,1410,230]
  };
  function pair({action,leader,progress:p,where,place}) {
    const [x,y,h]=where ? [...where,286] : paired[place];
    const edge=Math.min(p,1-p);
    // Each frame has a different drawing: turn to each other, reach for
    // hands, lean into contact, release and turn back to the original pose.
    let n=6;
    if(place==='sofa'){
      if(action==='hold')n=edge>=.12?3:6;
      else if(action==='pat'&&leader===1)n=edge>=.12?2:6;
      else if(edge>=.20)n=action==='pat'?1:action==='kiss'?4+leader:leader===0?8:0;
      else if(edge>=.08)n=7;
    }else if (edge>=.10) {
      if(action==='pat') n=1+leader;
      else if(edge<.21&&action!=='hold'&&(place==='desk'||place==='table'))n=7;
      else if (edge<.21||action==='hold') n=3;
      else n=action==='hug'?0:4+leader;
    }
    const weight=reduced.matches?0:Math.sin(p*Math.PI);
    const nod=reduced.matches?0:Math.sin(p*Math.PI*(action==='pat'?6:2));
    const lift=weight*(action==='hug'?-3:2)+nod*2;
    if(place==='standing'||place==='floor') {
      const dx=n===0?49:75;
      shadow(x-dx,y,56);shadow(x+dx,y,56);
    }
    // Fixed-size frames share the two individual seat anchors, including
    // the difference in height between chairs. Only the upper poses turn.
    const fixed=place==='sofa'||place==='desk'||place==='table';
    // Align the shoulders with the sloping quilt. The clasped hands clear
    // the rim of the blanket while both lower edges stay underneath it.
    if(place==='sleep'){
      ctx.save();
      const angle=.19;
      const c=Math.cos(angle),s=Math.sin(angle);
      ctx.transform(c,s,-s,c,x,n===6?563:558+Math.round(lift));
      draw(place,n,0,0,n===6?116:h);
      ctx.restore();
    }else draw(place,n,x,fixed?y:y+lift,h);
    if(place==='desk'){cover(chair[0]);cover(chair[1]);}
    if(place==='sofa')cover(armrest);
    if(place==='sleep')cover(duvet);
    if(action==='hold'||action==='kiss')place==='sofa'?heart(264,982,p):heart(x,y-h,p);
  }
  function depth(actor) {
    if (actor.pos) return actor.pos[1]+2000;
    return {sleep:0,work:100,read:200,eat:300,sad:400}[Motion.group(actor.activity)]-actor.id;
  }
  function catCover(place){cover(place==='chair'?chair[0]:armrest);}
  function render(t,frame) {
    ambience(t);
    window.HomeLights?.before(ctx,t);
    drinks(frame.actors);
    const catOnQuilt=window.Kitten?.draw(ctx,t,frame,catCover);
    if (frame.bedPose) Pillows.draw(ctx,art,t,frame,reduced.matches);
    else if (frame.sleeper) bedside(frame,t);
    else if (frame.action) pair(frame);
    else frame.actors.slice().sort((a,b)=>depth(a)-depth(b))
      .forEach(actor=>actor.pos?walker(actor):sit(actor,t,reduced.matches?0:frame.turn));
    catOnQuilt?.();
    window.HomeWeather?.light(ctx,t);
    window.HomeLights?.after(ctx,t);
  }

  const targets=[
    {work:[377,590,175,240],sleep:[631,491,118,125],read:[165,1178,185,180],
      eat:[750,909,140,176],sad:[345,1290,165,180],unset:[345,1270,155,245]},
    {work:[204,679,170,209],sleep:[747,520,116,125],read:[167,991,189,200],
      eat:[595,864,140,176],sad:[545,1290,165,180],unset:[545,1270,155,245]}
  ];
  function target(id,activity) {
    return targets[id][activity==='unset'?'unset':Motion.group(activity)];
  }
  function portrait(id,canvas) {
    const c=canvas.getContext('2d');
    c.clearRect(0,0,canvas.width,canvas.height);
    const rect=ExtraAtlas.heads[id*2+1];
    draw('heads',id*2+1,canvas.width/2,canvas.height-4,
      Math.min(canvas.height-6,(canvas.width-1)*rect[3]/rect[2]),false,c);
  }

  return {load,prepare,prepareChange,interactionAssets,prepareInteraction,prepareBed,sourceName,render,target,portrait};
})();
