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
      if(item.kind==='birthday'&&item.lunar){
        const calendar=typeof module!=='undefined'&&module.exports?require('./lunar.js'):Lunar;
        const target=item.yearly?calendar.next(item.lunar,day):calendar.solar(item.lunar);
        if(target===day)kinds.add('birthday');
        continue;
      }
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
  let visibleDay,priorityDay,loading=false;
  function interrupt() {
    visibleDay=priorityDay=null;
    active?.finish(false);
  }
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
    if(document.hidden)return;
    const today=day(),year=today.endsWith('-01-01');
    // Only a continuous foreground visit can preempt an open panel or replay.
    if(year&&visibleDay===String(+today.slice(0,4)-1)+'-12-31'&&!document.querySelector('.home').hidden)
      priorityDay=today;
    visibleDay=today;
    // The service worker stores the drawings at install time. Prepare them
    // before midnight without adding another blocking script to every visit.
    if(!window.HomeNewYear&&!loading&&(year||today.endsWith('-12-31'))){
      loading=true;
      const script=document.createElement('script');
      script.src='art/newyear.js';
      script.onload=()=>{loading=false;signal();};
      script.onerror=()=>{loading=false;script.remove();};
      document.head.append(script);
    }
    if(active||!next(today)||(year&&!window.HomeNewYear))return;
    onDue(priorityDay===today);
    priorityDay=null;
  }
  function init(handlers) {
    if(!onDue) {
      document.addEventListener('visibilitychange',()=>document.hidden?interrupt():signal());
      window.addEventListener('pagehide',interrupt);
      window.addEventListener('pageshow',signal);
      window.addEventListener('online',signal);
    }
    onDue=handlers.onDue;
  }
  function update(snapshot) {
    if(!snapshot) return clear();
    if(room && (room.room_id!==snapshot.room_id || room.slot!==snapshot.slot)) clear();
    room=snapshot;
    signal();
  }
  function playNext(priority=false) {
    if(!room || document.hidden || active) return Promise.resolve(false);
    const session=generation;
    const tryPlay=()=>{
      if(!room || session!==generation || active || document.hidden || document.querySelector('.home').hidden) return false;
      const today=day(),kind=next(today);
      if(kind==='newyear'&&!window.HomeNewYear)return false;
      if(document.querySelector('dialog[open]')&&!(priority&&kind==='newyear'))return false;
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
      const year=kind==='newyear';
      const stage=document.createElement('canvas');
      stage.width=314;stage.height=558;
      stage.className='fest-art';
      stage.setAttribute('aria-hidden','true');
      const ctx=stage.getContext('2d');
      const bar=document.createElement('dialog');
      bar.className=year?'fest-bar fest-year':'fest-bar';
      bar.autofocus=true;
      bar.setAttribute('aria-label',captions[kind]);
      if(year)bar.append(stage);
      else bar.append(captions[kind]);
      const skip=document.createElement('button');
      skip.textContent='跳过';skip.type='button';
      bar.append(skip);
      if(!year)document.querySelector('.scene').append(stage);
      document.querySelector('.home').append(bar);
      const still=reduced.matches;
      const duration=still?2000:year?9000:4800;
      const atTable=room.states.some(s=>s.activity==='eat'||s.activity==='coffee');
      let raf,started,last=-Infinity;
      function finish(done) {
        if(active?.finish!==finish) return;
        active=null;
        cancelAnimationFrame(raf);
        if(year)document.body.classList.remove('year-live');
        bar.close(); bar.remove(); stage.remove();
        if(done) mark(today,kind);
        resolve(done);
      }
      active={finish,year};
      skip.onclick=()=>finish(true);
      bar.oncancel=e=>{e.preventDefault();finish(true);};
      bar.showModal();
      if(year)document.body.classList.add('year-live');
      const greeting=year&&window.HomeNewYear(stage,today.slice(0,4));
      function paint(t) {
        if(year)return greeting(t);
        ctx.clearRect(0,0,314,558);
        ctx.save();
        if(!still)ctx.globalAlpha=Math.min(1,t*10,(1-t)*6);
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
          paint(still ? (year ? .72 : .61) : t);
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
  window.Festival={init,update,playNext,interrupt,clear,get foreground(){return !!active?.year;}};
})();
