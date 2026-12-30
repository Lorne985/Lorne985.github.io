// Room coordinates match art/room.webp. Keep the outside sky and the
// monitors luminous when the indoor fixtures are switched off.
window.HomeLights = (() => {
  'use strict';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const fixtures=new Path2D([
    'M848 532 Q864 513 903 528 L922 586 Q896 608 831 586 Z',
    'M401 474 Q389 424 438 432 Q461 434 471 455 Q440 483 401 474 Z',
    'M680 1285 Q705 1268 732 1285 V1355 Q710 1378 680 1350 Z'
  ].join(' '));
  for (const [x,y] of [[220,40],[407,142],[448,93],[482,66],[574,95],[596,140],[645,169],[704,173],[763,195],[811,224],[862,217]]) {
    fixtures.moveTo(x+14,y);
    fixtures.arc(x,y,14,0,2*Math.PI);
  }
  const walls=new Path2D();
  walls.rect(0,0,940,1672);
  walls.addPath(HomeWeather.exterior);
  const screens=new Path2D('M101 622L184 575V642L101 694Z M266 526L343 481V550L266 597Z');
  let from=0,target=0,changed=null;
  function level(t) {
    if (changed===null||reduced.matches) return target;
    const u=Math.min(1,Math.max(0,(t-changed)/480));
    return from+(target-from)*u*u*(3-2*u);
  }
  function set(on,immediate=false) {
    const next=on?0:1;
    if(immediate){from=target=next;changed=null;return;}
    if(next===target)return;
    const now=performance.now();
    from=level(now);changed=now;target=next;
  }
  function before(c,t) {
    const dim=level(t);
    if(!dim)return;
    c.save();
    c.globalCompositeOperation='multiply';
    c.globalAlpha=dim*.88;
    c.fillStyle='#565578'; c.fill(fixtures);
    c.globalCompositeOperation='source-over';
    c.globalAlpha=dim*.44;
    c.fillStyle='#b4daf8'; c.fill(screens);
    c.restore();
  }
  function after(c,t) {
    const dim=level(t);
    if(!dim)return;
    const day=HomeWeather.daylight(Date.now());
    c.save();
    c.clip(walls,'evenodd');
    c.globalCompositeOperation='multiply';
    c.globalAlpha=dim*(.82-day*.55);
    const shade=c.createRadialGradient(139,397,76,177,440,1080);
    shade.addColorStop(0,'#86aade');shade.addColorStop(.55,'#4e538b');shade.addColorStop(1,'#282549');
    c.fillStyle=shade;c.fillRect(0,0,940,1672);
    c.globalCompositeOperation='source-over';
    c.fillStyle='#131c48';c.globalAlpha=dim*(.31-.23*day);c.fillRect(0,0,940,1672);
    c.globalCompositeOperation='screen';
    const pool=c.createRadialGradient(295,630,0,295,630,287);
    pool.addColorStop(0,'#98c8ff');pool.addColorStop(1,'#6584ff00');
    c.globalAlpha=dim*(.29-.18*day);c.fillStyle=pool;c.fillRect(0,325,604,624);
    // Reflected window light keeps the pillows and faces legible at night.
    const moon=c.createRadialGradient(659,482,52,659,482,251);
    moon.addColorStop(0,'#a7bdeb');moon.addColorStop(1,'#a7bdeb00');
    c.globalAlpha=dim*(1-day)*.135;c.fillStyle=moon;c.fillRect(408,231,502,502);
    c.restore();
  }
  return {set,level,before,after};
})();
