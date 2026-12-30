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
  const drops=Array.from({length:235},()=>[Math.random()*940,Math.random()*620,Math.random()]);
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
    ctx.drawImage(img,x+1,y+1,half-2,half-2,-13,149,477,456);
    ctx.restore();
    ctx.save();
    ctx.clip(roof);
    // Take separate sky strips to avoid repeating the sun above the roof.
    ctx.drawImage(img,x+1,y+14,240,107,0,0,470,210);
    ctx.drawImage(img,x+2,y+20,227,138,638,0,302,180);
    ctx.restore();
  }
  function precipitation(ctx,type,t,alpha) {
    if(type!=='snow'&&type!=='rain') return;
    const snow=type==='snow';
    ctx.globalAlpha=alpha*(snow?.90:.56);
    ctx.fillStyle=snow?'#fffdf2':'#c3dcff';
    for (const [x0,y0,k] of drops) {
      const y=(y0+t*(.75+k)*(snow?.036:.23))%620;
      const x=x0+(snow?12*Math.sin(t/840+k*90):0);
      if (y>205 && x>330) continue;
      const w=snow?Math.round(3+k*4):2;
      ctx.fillRect(Math.round(x), Math.round(y),w,snow?w:6+k*13);
    }
  }
  function paint(ctx,type,t,sun,alpha) {
    ctx.save();
    ctx.clip(exterior);
    if(type==='sunny') {
      layer(ctx,2,alpha);
      layer(ctx,0,alpha*sun);
    } else if(type==='rain') {
      // Midnight rain uses the original painted night beneath this layer.
      layer(ctx,1,alpha*sun);
      ctx.fillStyle='#2b395a';
      ctx.globalAlpha=alpha*sun*.38;
      ctx.fillRect(0,0,940,610);
    } else {
      layer(ctx,type==='snow'?3:1,alpha);
      ctx.fillStyle='#152056';
      ctx.globalAlpha=alpha*(1-sun)*(type==='snow'?.5:.67);
      ctx.fillRect(0,0,940,610);
    }
    precipitation(ctx,type,reduced.matches?0:t,alpha);
    ctx.restore();
  }

  function draw(ctx,t) {
    if (!chosen || !loaded) return;
    const sun=daylight(Date.now());
    const blend=previous&&!reduced.matches?ease(Math.min(1,Math.max(0,(performance.now()-changedAt)/600))):1;
    if (blend<1) paint(ctx,previous,t,sun,1-blend);
    else previous=null;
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
