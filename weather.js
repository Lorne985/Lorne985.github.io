// Exterior artwork uses the same 940 × 1672 coordinates as room.webp.
// Each polygon lies inside glass or between the outer branches and the roof.
window.HomeWeather = (() => {
  'use strict';
  const panes = new Path2D([
    'M123 286 L201 241 V324 L106 376 Z',
    'M220 231 L291 193 L305 265 L220 312 Z',
    'M102 402 L201 345 V521 L77 592 L65 519 L70 494 L65 492 L84 448 Z',
    'M220 334 L309 284 L317 309 L316 453 L220 512 Z'
  ].join(' '));
  const roof = new Path2D([
    'M644 0 H940 V166 Z',
    'M0 90 L24 68 L40 72 L20 122 L0 149 Z',
    'M54 103 L71 68 L114 45 L98 82 Z',
    'M112 77 L132 44 L143 65 L163 48 L154 62 Z',
    'M23 176 L39 140 L91 109 L89 130 L104 131 L124 144 L135 137 L129 109',
    'L153 111 L144 94 L124 84 L175 70 L185 85 L216 90 L213 67 L201 60',
    'L239 49 L239 64 L254 58 L281 70 L286 47 L316 47 L315 28 L303 13',
    'L323 4 L337 18 L364 31 L362 8 L380 0 L463 0 L91 198 L77 180',
    'L95 165 L80 155 L61 156 L62 144 L41 147 L32 166 L36 177 Z'
  ].join(' '));
  const exterior=new Path2D(panes);
  exterior.addPath(roof);

  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const skies=new Map(),fields=new Map();
  const surface=(w,h)=>{
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d');
    c.imageSmoothingEnabled=false;
    return c;
  };
  const img=new Image();
  let chosen,previous,loaded=false,started=false,redraw,clock,changedAt;
  const ease=x=>x*x*(3-2*x);

  // One continuous 24-hour lighting cycle. Noon is the brightest point;
  // smoothstep widens the dusk/dawn blends near the horizon.
  function daylight(now) {
    const fraction=((now+8*3600000)%86400000)/86400000;
    const altitude=-Math.cos(fraction*2*Math.PI);
    return ease(Math.max(0,Math.min(1,(altitude+.27)/.54)));
  }

  function set(weather,paint) {
    redraw=paint;
    if (!weather) {
      chosen=previous=null;
      skies.clear();
      fields.clear();
      clearInterval(clock);
      clock=null;
      redraw();
      return;
    }
    if(!started) {
      started=true;
      img.onload=()=>{loaded=true;redraw();};
      img.onerror=()=>{started=false;};
      img.src='art/sky.webp';
    }
    if (!clock) clock=setInterval(()=>redraw(),60000);
    if (chosen===weather) return;
    previous=chosen;
    chosen=weather;
    for(const key of skies.keys())if(key!==previous&&key!==chosen)skies.delete(key);
    changedAt=performance.now();
    redraw();
  }

  function layer(ctx,tile,opacity) {
    if(opacity<=0) return;
    const half=img.naturalWidth/2;
    const x=(tile%2)*half, y=Math.floor(tile/2)*half;
    ctx.globalAlpha=opacity;
    ctx.save();
    ctx.clip(panes);
    // Place the moon and sun inside the top right pane.
    // In winter the frame looks down onto the snow caps of the village.
    if(tile===3)ctx.drawImage(img,x+101,y+162,279,316,20,164,358,443);
    else ctx.drawImage(img,x+1,y+1,half-2,half-2,-13,149,477,456);
    ctx.restore();
    ctx.save();
    ctx.clip(roof);
    // Take separate sky strips to avoid repeating the sun above the roof.
    ctx.drawImage(img,x+1,y+14,240,107,0,0,470,210);
    ctx.drawImage(img,x+2,y+20,227,138,638,0,302,180);
    ctx.restore();
  }
  // Warm village windows remain lit through the blue of dusk.
  const houses=new Path2D('M162 511h8v7h-8Z M174 511h9v7h-9Z M88 466h2v2h-2Z M92 466h2v2h-2Z '+
    'M106 475h3v3h-3Z M111 475h3v3h-3Z M106 482h3v3h-3Z M111 482h3v3h-3Z');
  const cabins=new Path2D('M116 470h11v10h-11Z M132 470h12v10h-12Z M162 450h6v7h-6Z '+
    'M172 450h6v7h-6Z M298 403h8v10h-8Z M311 403h6v10h-6Z');
  // Keep two sky composites only during their transition. At
  // dawn and dusk the light changes slowly enough for 128 brightness steps.
  function backdrop(type,sun) {
    let c=skies.get(type);
    if(c?.sun===sun)return c.canvas;
    if(!c){c=surface(940,600);skies.set(type,c);}
    c.sun=sun;
    c.clearRect(0,0,940,600);
    if(type==='sunny') {
      layer(c,2,1);layer(c,0,sun);
      c.save();c.clip(panes);
      const glow=c.createRadialGradient(259,249,23,259,249,105);
      glow.addColorStop(0,'#ffefac');glow.addColorStop(1,'#fff3ca00');
      c.fillStyle=glow;c.globalAlpha=.12+.48*sun;
      c.fillRect(130,175,213,210);
      c.fillStyle='#fffac8';c.globalAlpha=.95*sun;
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        for(let r=30;r<=38;r+=3)c.fillRect(Math.round(259+Math.cos(a)*r),Math.round(254+Math.sin(a)*r),3,3);
      }
      c.restore();
    }else{
      layer(c,type==='snow'?3:1,1);
      c.save();c.clip(exterior);
      const wash=(color,amount)=>{
        c.fillStyle=color;c.globalAlpha=amount;c.fillRect(0,0,940,600);
      };
      if(type==='rain') {
        wash('#14637c',.47);wash('#051b3f',.74*(1-sun));
      }else {
        wash(type==='snow'?'#172053':'#212044',(1-sun)*(type==='snow'?.53:.68));
      }
      if(sun<1){
        c.globalAlpha=(1-sun)*.9;
        c.fillStyle='#ffdd93';
        c.fill(type==='snow'?cabins:houses);
      }
      c.restore();
    }
    return c.canvas;
  }

  const stars=[[133,332],[179,276],[166,378],[121,420],[251,374],[292,329],
    [92,96],[170,148],[255,88],[346,35],[763,28],[895,75],[847,37]];
  function twinkle(c,t,a) {
    c.fillStyle='#fff3b9';
    stars.forEach(([x,y],i)=>{
      const k=.5+.5*Math.sin(t/675+2.3*i);
      const w=4+Math.round(4*k);
      c.globalAlpha=a*(.3+.7*k);
      c.fillRect(x-w,y-1,w*2+3,4);c.fillRect(x,y-w,w>6?4:3,w*2+3);
      c.fillRect(x-2,y-3,7,7);
    });
  }

  // A low-resolution bank with a lit edge and several overlapping lobes.
  // Render once, then slide different depths at independent wind speeds.
  function bank() {
    if(fields.has('bank'))return fields.get('bank');
    const c=surface(102,30);
    const lobes=[[11,21,7],[21,18,12],[37,15,14],[49,18,8],
      [60,14,10],[69,15,6],[79,20,10],[90,22,6]];
    for(let x=4;x<96;x++){
      let top=30,mid=30,base=0;
      for(const [cx,cy,r] of lobes) {
        if(Math.abs(x-cx)>r)continue;
        const h=Math.sqrt(r*r-(x-cx)**2);
        top=Math.min(top,Math.round(cy-h));
        mid=Math.min(mid,Math.round(cy+.22*r-.46*h));
        base=Math.max(base,Math.round(cy+.55*h));
      }
      c.fillStyle='#797c9f';c.fillRect(x,top,1,base-top);
      c.fillStyle='#a9abcb';c.fillRect(x,top,1,mid-top);
      c.fillStyle='#d4d1e7';c.fillRect(x,top,1,Math.ceil((mid-top)*.44));
    }
    fields.set('bank',c.canvas);
    return c.canvas;
  }
  function mist() {
    if(fields.has('mist'))return fields.get('mist');
    const c=surface(135,17);
    c.fillStyle='#efeafa';
    for(let x=0;x<135;x++){
      const fade=Math.sin(Math.PI*x/135);
      const y=8+Math.round(1.6*Math.sin(x*.11)+Math.sin(x*.26));
      for(let i=1;i<=5;i++){
        c.globalAlpha=fade*.19;
        c.fillRect(x,y-i,1,2*i);
      }
    }
    fields.set('mist',c.canvas);
    return c.canvas;
  }
  function overcast(c,t,sun,alpha) {
    c.imageSmoothingEnabled=false;
    c.globalAlpha=alpha*(.51+.49*sun);
    const drift=Math.round(71*Math.sin(t/8800));
    const shape=bank();
    c.drawImage(shape,22+drift,202,367,104);
    c.drawImage(shape,-92-drift,309,390,89);
    c.drawImage(shape,114+drift,22,331,92);
    c.drawImage(shape,713-drift,-19,264,72);
    // Mist crosses the tree line, behind the glass.
    c.globalAlpha=alpha*(.28+.33*sun);
    const x=Math.round(74*Math.sin(t/5800));
    const haze=mist();
    c.drawImage(haze,7+x,378,396,82);
    c.drawImage(haze,64-x,432,312,69);
    c.drawImage(haze,-105+x,479,335,45);
  }

  // A repeating tile for each depth avoids a per-frame particle loop.
  // Seeded shapes make the still version and a restored scene identical.
  function field(ctx,snow,near) {
    const key=(snow?'s':'r')+near;
    if(fields.has(key))return fields.get(key);
    const c=surface(256,256);
    let seed=(near?18409:6737)+(snow?0:417);
    const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
    const count=snow?(near?22:46):(near?19:31);
    for(let i=0;i<count;i++){
      const x=Math.floor(rnd()*256), y=Math.floor(rnd()*256);
      const w=near?7+Math.floor(rnd()*4):3+Math.floor(rnd()*3);
      const length=near?7+Math.floor(rnd()*5):4+Math.floor(rnd()*4);
      c.globalAlpha=.62+.38*rnd();
      // Duplicate only shapes which cross a tile edge.
      for(const u of [x,x-256])for(const v of [y,y-256]){
        if(u<-15||v<-38)continue;
        if(snow) {
          c.fillStyle='#e3f3ff';
          if(near&&i%4===0) {
            c.fillRect(u+5,v,3,13);c.fillRect(u,v+5,13,3);
            c.fillStyle='#fffdf1';c.fillRect(u+3,v+3,7,7);
          }else{
            c.fillRect(u,v+1,w,w-2);c.fillRect(u+1,v,w-2,w);
            if(near){c.fillStyle='#fffdf1';c.fillRect(u+1,v+1,w-3,w-3);}
          }
        }else{
          c.fillStyle=near?'#c8edff':'#acd6ed';
          for(let j=0;j<length;j++)c.fillRect(u+length-j,v+j*3,near?3:2,4);
        }
      }
    }
    const pattern=ctx.createPattern(c.canvas,'repeat');
    fields.set(key,pattern);
    return pattern;
  }
  function falling(c,t,snow,alpha) {
    for(const near of [false,true]) {
      const y=t*(snow?(near?.056:.027):(near?.36:.21));
      const x=snow?y*.17+12*Math.sin(t/1630+(near?0:3)):-y/3;
      const dx=Math.round(x%256),dy=Math.round(y%256);
      c.save();c.translate(dx,dy);
      c.globalAlpha=alpha*(snow?(near?1:.68):(near?.76:.49));
      c.fillStyle=field(c,snow,near);
      c.fillRect(-dx,-dy,940,600);c.restore();
    }
  }
  const beads=[[148,287],[185,249],[240,219],[279,210],[101,444],[125,397],
    [151,456],[176,366],[192,416],[231,386],[252,318],[275,377],[295,300],[305,354]];
  function bead() {
    if(fields.has('bead'))return fields.get('bead');
    const c=surface(12,46);
    c.fillStyle='#c1edff45';c.fillRect(5,0,2,36);
    c.fillStyle='#c1edff74';c.fillRect(5,20,2,14);
    c.fillStyle='#082b47b8';c.fillRect(1,36,10,7);c.fillRect(3,34,6,11);
    c.fillStyle='#7dcde3';c.fillRect(2,36,8,6);c.fillRect(4,32,4,11);
    c.fillStyle='#3182a6';c.fillRect(4,36,5,5);
    c.fillStyle='#edfdff';c.fillRect(3,35,3,4);c.fillRect(7,41,2,2);
    fields.set('bead',c.canvas);
    return c.canvas;
  }
  function glass(c,t,a) {
    const drop=bead();
    c.save();c.clip(panes);c.imageSmoothingEnabled=false;
    beads.forEach(([x,start],i)=>{
      const p=(i*.363+t/(3250+i*190))%1;
      const slide=Math.max(0,(p-.44)/.56);
      const y=start+Math.round(slide*slide*(i<4?51:111));
      const w=i%3===0?14:10;
      const tail=Math.min(30,y-start);
      c.globalAlpha=a*Math.min(1,10*p,6*(1-p));
      c.drawImage(drop,0,30-tail,12,tail+16,x,y-tail,w,tail+w+3);
    });
    c.restore();
  }
  function paint(ctx,type,t,sun,alpha) {
    ctx.save();
    ctx.globalAlpha=alpha;
    ctx.drawImage(backdrop(type,sun),0,0);
    if(type!=='sunny'||sun<1)ctx.clip(exterior);
    if(type==='sunny'&&sun<1)twinkle(ctx,t,alpha*(1-sun));
    if(type==='cloudy')overcast(ctx,t,sun,alpha);
    if(type==='rain'||type==='snow')falling(ctx,t,type==='snow',alpha);
    if(type==='rain')glass(ctx,t,alpha);
    ctx.restore();
  }

  function draw(ctx,t) {
    if (!chosen || !loaded) return;
    if(reduced.matches)t=0;
    const sun=Math.round(daylight(Date.now())*128)/128;
    const blend=previous&&!reduced.matches?ease(Math.min(1,Math.max(0,(performance.now()-changedAt)/600))):1;
    if (blend<1) paint(ctx,previous,t,sun,1);
    else if(previous){skies.delete(previous);previous=null;}
    paint(ctx,chosen,t,sun,blend);
  }

  function light(ctx) {
    if (!chosen || !loaded) return;
    const sun=daylight(Date.now());
    if (!sun) return;
    // A mild wash by the window, fading before the foreground.
    ctx.save();
    const light=ctx.createRadialGradient(198,400,75,198,400,1100);
    light.addColorStop(0,'#fff3db');
    light.addColorStop(1,'rgba(255,243,219,0)');
    ctx.globalCompositeOperation='screen';
    ctx.globalAlpha=.16*sun;
    ctx.fillStyle=light;
    ctx.fillRect(0,0,940,1550);
    ctx.restore();
  }
  return {set,draw,light,exterior,daylight};
})();
