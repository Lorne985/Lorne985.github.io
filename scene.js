window.Scene = (() => {
  'use strict';
  const atlas={"walk":[[4,4,152,282],[180,4,144,283],[356,4,147,282],[532,4,150,282],[4,300,161,272],[180,300,149,274],[356,300,157,274],[532,300,164,274],[4,596,144,286],[180,596,141,284],[356,596,144,288],[532,596,141,286],[4,892,151,275],[180,892,147,272],[356,892,149,277],[532,892,145,274],[4,1188,149,280],[180,1188,139,280],[356,1188,145,280],[532,1188,142,280],[4,1484,142,282]],"duo":[[4,4,430,439],[444,4,326,441],[884,4,399,439],[4,476,381,456],[444,476,417,432],[884,476,381,464]]};
  const $=s=>document.querySelector(s);
  const canvas=$('.scene canvas'), ctx=canvas.getContext('2d',{alpha:false});
  const {width:W,height:H}=canvas;
  const art={}, pending=new Map();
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
    img.src='art/'+name+'.webp';
    return task;
  }

  function load(...names) {
    return Promise.all(names.map(name=>loadOne(name==='pose'?'heads':name)));
  }

  // Sleep, portraits and unset standing poses share the small heads sheet.
  // Each seated activity loads only the two frames for the requested slot.
  function prepare(activities) {
    const names=[];
    for (const [id,a] of activities.entries()) {
      if (a==='nap'||a==='sleep'||a==='unset') continue;
      const name=a+id;
      if (!Object.hasOwn(ExtraAtlas,name)) return Promise.reject(new Error('未知活动 '+a));
      names.push(name);
    }
    return load(...names);
  }
  function prepareInteraction(activities,leader,signal) {
    const names=Motion.group(activities[1-leader])==='sleep'
      ? ['walk','duo','bed'] : ['walk','duo'];
    return Promise.all(names.map(name=>loadOne(name,signal)));
  }

  // The origin of each sprite is at the middle of its lower edge.
  function draw(sheet,n,x,y,h,flip=false,c=ctx) {
    const rect=(atlas[sheet] ?? ExtraAtlas[sheet])[n], w=Math.round(h*rect[2]/rect[3]);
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
  // The left cup and its steam are painted into the background. Reuse clean
  // sections of the same tabletop/bed edge while that cup is in her hands.
  // The right cup is fully behind the resident on the nearer stool.
  const steam=poly([[651,786],[667,774],[676,776],[678,789],[670,796],[678,800],
    [679,811],[672,819],[672,829],[658,831],[646,808],[648,793]]);
  function liftCup() {
    ctx.save();
    ctx.clip(steam);
    ctx.drawImage(art.room,611,761,40,65,645,772,40,65);
    ctx.restore();
    ctx.drawImage(art.room,704,824,8,70,635,824,69,70);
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
    ctx.save();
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
  function sit(actor,t) {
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
      draw('heads',id*2,at[0],at[1]+(1-amount)*70,110+breath);
      cover(duvet);
      return;
    }

    const moving=(1-amount)*.75;
    const x=at[0]+(feet[0]-at[0])*moving;
    const y=at[1]+(feet[1]-at[1])*moving;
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
    const index=leader*3+{hug:0,pat:1,hold:2}[action];
    const [hx,hy]=seats.sleep[sleeper.id];
    const height=leader?193:(action==='pat'?227:213);
    const [,,sw,sh]=ExtraAtlas.bed[index];
    const width=height*sw/sh;
    const reach=Math.min(1,p/.22,(1-p)/.22);
    const rise=reduced.matches?0:Math.sin(p*Math.PI*(action==='pat'?6:2))*3;
    const x=hx-width*.44+({hold:-24,hug:-8,pat:5}[action]);
    const y=hy+(leader?{hug:82,pat:58,hold:109}:{hug:94,pat:84,hold:116})[action]+rise;
    if (action==='hold') sleeperHand(sleeper.id,hx,hy);
    draw('bed',index,where[0]+(x-where[0])*reach,where[1]+(y-where[1])*reach,height);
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
  function pair({action,leader,progress:p,where:[x,y]}) {
    let n=2;
    if (action==='hug') n=p<.19||p>.87?0:1;
    if (action==='pat'&&p>.13&&p<.86) n=leader===0?3:4;
    if (action==='hold'&&p>.26&&p<.83) n=5;
    const height=[284,289,287,297,278,299][n];
    const wave=reduced.matches?0:Math.sin(p*Math.PI*(action==='pat'?6:2));
    const dx=n===1?49:79;
    shadow(x-dx,y,56);shadow(x+dx,y,56);
    draw('duo',n,x,y,height+wave*4);
  }
  function depth(actor) {
    if (actor.pos) return actor.pos[1]+2000;
    return {sleep:0,work:100,read:200,eat:300,sad:400}[Motion.group(actor.activity)]-actor.id;
  }
  function render(t,frame) {
    ambience(t);
    if(frame.actors?.[1].activity==='coffee'&&frame.actors[1].amount>=.5) liftCup();
    if (frame.sleeper) bedside(frame,t);
    else if (frame.action) pair(frame);
    else frame.actors.slice().sort((a,b)=>depth(a)-depth(b))
      .forEach(actor=>actor.pos?walker(actor):sit(actor,t));
    window.HomeWeather?.light(ctx,t);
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

  return {load,prepare,prepareInteraction,render,target,portrait};
})();
