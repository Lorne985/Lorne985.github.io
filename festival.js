// Local, once-per-device celebrations. Only a date and the completed effects
// are recorded. Titles and full calendar entries stay in the room snapshot.
(() => {
  'use strict';
  const captions={newyear:'新年快乐',anniversary:'纪念日快乐',birthday:'生日快乐'};
  function occasions(entries,day) {
    const kinds=new Set();
    if(day.endsWith('-01-01')) kinds.add('newyear');
    for(const item of entries) {
      const date=item.local_date;
      // Compare calendar dates directly. A leap-day birthday matches only
      // when today's Beijing date is itself February 29.
      if(date===day || (item.yearly && date<day && date.slice(4)===day.slice(4))) {
        kinds.add(item.kind==='birthday'?'birthday':'anniversary');
      }
    }
    return [...kinds];
  }

  function untilMidnight(t) {
    const day=86400000;
    return day-(t+8*3600000)%day;
  }
  if(typeof module!=='undefined'&&module.exports) {
    module.exports={occasions,untilMidnight};
    return;
  }

  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let room, timer, active, onDue, localRecord, generation=0;
  const day=()=>Shared.beijingDate();
  const key=()=>'myhome:festival:'+room.room_id;
  function completed(today) {
    let record=localRecord;
    if(room.room_id!=='demo') {
      try { record=JSON.parse(localStorage.getItem(key())) || record; } catch {}
    }
    return record?.day===today && Array.isArray(record.played)?record.played:[];
  }
  function mark(today,kind) {
    localRecord={day:today,played:[...new Set([...completed(today),kind])]};
    if(room.room_id!=='demo') {
      try { localStorage.setItem(key(),JSON.stringify(localRecord)); } catch {}
    }
  }
  function next(today) {
    const seen=completed(today);
    return occasions(room.anniversaries,today).find(k=>!seen.includes(k));
  }
  function interrupt() { active?.finish(false); }
  function clear() {
    generation++;
    clearTimeout(timer);
    room=null;
    localRecord=null;
    interrupt();
  }
  function signal() {
    if(!room) return;
    clearTimeout(timer);
    timer=setTimeout(signal,untilMidnight(Date.now())+50);
    if(!document.hidden && !active && next(day())) onDue();
  }
  function init(handlers) {
    if(!onDue) {
      document.addEventListener('visibilitychange',()=>document.hidden?interrupt():signal());
      window.addEventListener('pagehide',interrupt);
      window.addEventListener('pageshow',signal);
    }
    onDue=handlers.onDue;
  }
  function update(snapshot) {
    if(!snapshot) return clear();
    if(room && (room.room_id!==snapshot.room_id || room.slot!==snapshot.slot)) clear();
    room=snapshot;
    signal();
  }
  function playNext() {
    if(!room || document.hidden || active) return Promise.resolve(false);
    const session=generation;
    const tryPlay=()=>{
      if(!room || session!==generation || active || document.hidden ||
         document.querySelector('dialog[open]') || document.querySelector('.home').hidden) return false;
      const today=day(),kind=next(today);
      return kind?show(kind,today):false;
    };
    // Never queue a second tab behind a running show. It may observe an
    // old completion marker just after the first tab releases its lock.
    return navigator.locks && room.room_id!=='demo'
      ? navigator.locks.request(key(),{ifAvailable:true},lock=>lock?tryPlay():false)
      : Promise.resolve(tryPlay());
  }

  function show(kind,today) {
    return new Promise(resolve=>{
      const stage=document.createElement('canvas');
      stage.width=314;stage.height=558;
      stage.className='fest-art';
      stage.setAttribute('aria-hidden','true');
      const ctx=stage.getContext('2d');
      const bar=document.createElement('dialog');
      bar.className='fest-bar';
      bar.autofocus=true;
      bar.setAttribute('aria-label',captions[kind]);
      bar.append(captions[kind]);
      const skip=document.createElement('button');
      skip.textContent='跳过';skip.type='button';
      bar.append(skip);
      document.querySelector('.scene').append(stage);
      document.querySelector('.home').append(bar);
      const still=reduced.matches;
      const duration=still?2000:4800;
      const atTable=room.states.some(s=>s.activity==='eat'||s.activity==='coffee');
      let raf,started,last=-Infinity;
      function finish(done) {
        if(active?.finish!==finish) return;
        active=null;
        cancelAnimationFrame(raf);
        bar.close(); bar.remove(); stage.remove();
        if(done) mark(today,kind);
        resolve(done);
      }
      active={finish};
      skip.onclick=()=>finish(true);
      bar.oncancel=e=>{e.preventDefault();finish(true);};
      bar.showModal();
      function paint(t) {
        ctx.clearRect(0,0,314,558);
        ctx.save();
        if(!still)ctx.globalAlpha=Math.min(1,t*10,(1-t)*6);
        if(kind==='newyear') fireworks(ctx,t);
        if(kind==='anniversary') petals(ctx,t);
        if(kind==='birthday') birthday(ctx,t,atTable);
        ctx.restore();
      }
      function frame(now) {
        if(document.hidden) return finish(false);
        started??=now;
        const t=(now-started)/duration;
        if(t>=1) return finish(true);
        if(now-last>=32 && (!still || !t)) {
          paint(still ? .61 : t);
          last=now;
        }
        raf=requestAnimationFrame(frame);
      }
      raf=requestAnimationFrame(frame);
    });
  }

  // Draw on a low-resolution transparent canvas registered to the room.
  function dot(c,x,y,color,w=1,h=w) {
    c.fillStyle=color;
    c.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function glint(c,x,y,size,color) {
    dot(c,x-size,y,color,2*size+1,1);
    dot(c,x,y-size,color,1,2*size+1);
    dot(c,x,y,'#fffbe2');
  }
  function halo(c,x,y,size,color) {
    const g=c.createRadialGradient(x,y,0,x,y,size);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    dot(c,x-size,y-size,g,size*2);
  }
  const glass=new Path2D('M41 95L67 80V108L35 125Z M73 77L97 64L102 88L73 104Z M34 134L67 115V173L26 197L22 173Z M73 111L103 95L106 106V151L73 170Z M215 0H314V55Z');
  function fireworks(c,t) {
    c.clip(glass);
    dot(c,0,0,'#20184db8',314,202);
    const bursts=[
      [84,127,.01,33,'#ff9870'], [277,14,.07,26,'#ffc55e'],
      [46,153,.13,24,'#88f7e5'], [56,137,.26,33,'#ffc260'],
      [86,103,.35,32,'#ff83bd'], [289,17,.37,25,'#9ef6ff'],
      [49,156,.43,25,'#ffd889'], [62,131,.50,44,'#ffad63'],
      [81,104,.59,27,'#eb97ff'], [285,23,.64,26,'#ff8885'],
      [84,135,.67,30,'#92eeea']
    ];
    for(const [x,y,start,r,color] of bursts) {
      const p=(t-start)/.32;
      if(p<0||p>=1) continue;
      if(p<.2) {
        glint(c,x,y+(1-5*p)*65,1,color);
        continue;
      }
      const q=(p-.2)/.8;
      c.save();
      c.globalAlpha*=Math.min(1,2.4*(1-q));
      halo(c,x,y,r,color+'65');
      for(let i=0;i<26;i++) {
        const a=i*Math.PI/13+t*.12;
        for(let j=0;j<5;j++) {
          const d=r*(1-Math.pow(1-q,3))*(i%3 ? .98 : .6)-1.25*j;
          if(d<0)continue;
          const u=x+Math.cos(a)*d, v=y+Math.sin(a)*d+q*q*10;
          if(!j && i%5===1) glint(c,u,v,2,color);
          else dot(c,u,v,!j?'#fffbd0':color,j===1?2:1);
        }
      }
      c.restore();
    }
  }
  function petals(c,t) {
    for(let i=0;i<56;i++) {
      const y=640*(t*1.14-i*.014)+i%9*30;
      if(y<0||y>=558) continue;
      const a=i+11*t, x=16+(i*83)%280+Math.sin(a*.55)*26;
      c.save();
      c.translate(Math.round(x),Math.round(y));
      const size=i%3?1:1.4;
      c.scale(size,size);
      c.globalAlpha*=.85;
      const color=i%2?'#ffa7b1':'#fbc7d5';
      if(i%5===0) {
        for(let j=0;j<5;j++) {
          const angle=a*.3+j*Math.PI*2/5;
          const u=3.6*Math.cos(angle),v=3.6*Math.sin(angle);
          dot(c,u-2,v-1,'#e37790',5,4);
          dot(c,u-2,v-2,color,5,4);
          dot(c,u-1,v-3,'#fff5e8',3,2);
        }
        dot(c,-1,-1,'#ffb434',3);
        dot(c,-1,-1,'#fff1ab');
      } else {
        c.scale(Math.cos(a)<0?-1:1,1);
        const w=Math.round(1+3*Math.abs(Math.sin(a)));
        dot(c,-1,-2,'#de6a82',w,5);
        dot(c,0,-3,color,w,4);
        dot(c,1,-3,'#fff7ee',w,1);
        dot(c,1,-4,color,w,2);
        dot(c,-1,0,'#f99da2',w,1);
      }
      c.restore();
    }
  }
  function birthday(c,t,atTable) {
    // Use the books by the rug when the dining table is occupied.
    c.translate(atTable?57:236,atTable?511:292);
    c.save();
    halo(c,0,-39,87,'#ffae4355');
    const ink='#592638';
    function oval(y,r,h,col) {
      for(let n=-h;n<=h;n++) {
        const w=Math.round(r*Math.sqrt(1-n*n/(h+.25)**2));
        dot(c,-w,y+n,col,w*2+1,1);
      }
    }
    oval(0,39,13,ink);oval(-1,37,12,'#fff7e3');oval(-2,33,10,'#e5b29d');
    dot(c,-30,-24,ink,61,22);
    oval(-2,30,10,ink);oval(-3,28,9,'#c76358');
    dot(c,-28,-24,'#db725e',57,21);
    oval(-9,28,9,'#ffe4b6');oval(-13,28,9,'#cb5c58');
    for(let n=-4;n<=4;n++) ovalDrip(n);
    function ovalDrip(n) {
      const h=Math.round(13*Math.sqrt(1-(n/5)**2));
      dot(c,n*6-3,-22,'#fff4cf',7,h);
      dot(c,n*6-2,-22+h,'#ffe1be',5,2);
    }
    oval(-24,30,10,ink);oval(-24,28,9,'#fff6da');
    for(let n=-2;n<=2;n++) {
      const x=n*11,y=-19-Math.abs(n)*2;
      dot(c,x-4,y-5,'#ae384b',9,4);dot(c,x-3,y-7,'#f05662',7,7);
      dot(c,x-2,y-6,'#fff7bd',2);dot(c,x-2,y-9,'#68915c',5,2);
    }
    for(let n=0;n<3;n++) {
      const x=(n-1)*13, y=n===1?-47:-44;
      dot(c,x-3,y,ink,7,18);
      dot(c,x-2,y+1,n===1?'#fc949c':'#7abdc1',5,16);
      for(let j=0;j<3;j++) dot(c,x-2,y+3+j*5,'#fffad6',5,2);
      dot(c,x-1,y-3,ink,2,3);
      if(t<.12+n*.1)continue;
      const flick=Math.round(Math.sin(t*38+n));
      halo(c,x,y-7,17,'#ffbd4ace');
      dot(c,x-3,y-10,'#ef7534',7,8);
      dot(c,x-2,y-13,'#ffb129',5,10);
      dot(c,x+flick,y-16,'#ffd650',2,6);
      dot(c,x-1,y-9,'#fffde2',3,7);
    }
    for(let i=0;i<12;i++) {
      const angle=2*Math.PI*i/12;
      if(Math.cos(t*23+i)>.12)glint(c,42*Math.cos(angle),-34+37*Math.sin(angle),i%2+1,'#ffd772');
    }
    c.restore();
  }
  window.Festival={init,update,playNext,interrupt,clear};
})();
