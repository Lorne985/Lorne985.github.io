// Public ambience is separate from room data and never blocks the scene.
window.RoomSound=(()=>{
  'use strict';
  const button=document.querySelector('#sound'),pref='myhome:sound';
  const lengths={keys:20,paper:22,bird:31,breeze:34,rain:32,snow:34};
  const weather={sunny:'bird',cloudy:'breeze',rain:'rain',snow:'snow'};
  const voices=new Map(),warming=new Map(),ready=new Set();
  const worker=location.protocol.startsWith('http')&&navigator.serviceWorker;
  let live=false,enabled=false,ctx,report,sky='rain',work=false,study=false,draining=false;
  let away=false;
  const audible=()=>live&&enabled&&!document.hidden&&!away;
  const wanted=()=>[sky,work&&'keys',study&&'paper'].filter(Boolean);
  const soundUrl=name=>new URL('audio/'+name+'.m4a',document.baseURI).href;
  function seed(reg,name){
    if(ready.has(name))return Promise.resolve(true);
    if(!warming.has(name)){
      const channel=new MessageChannel();
      const task=new Promise(resolve=>{
        const timer=setTimeout(()=>resolve(false),47000);
        channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data===true)};
        reg.active.postMessage({type:'sound',name},[channel.port2]);
      }).then(ok=>{if(ok)ready.add(name);return ok}).finally(()=>{
        channel.port1.close();warming.delete(name);
      });
      warming.set(name,task);
    }
    return warming.get(name);
  }
  async function warm(){
    if(!worker||draining||!live||document.hidden||away||!navigator.onLine)return;
    draining=true;
    try{
      const reg=await worker.ready;
      for(const name of new Set([...wanted(),...Object.keys(lengths)])){
        if(ready.has(name))continue;
        await new Promise(resolve=>window.requestIdleCallback?requestIdleCallback(resolve):setTimeout(resolve,300));
        if(!live||document.hidden||away||!navigator.onLine||!reg.active)break;
        await seed(reg,name);
      }
    }catch{}finally{draining=false;}
  }
  async function bytes(name){
    const url=soundUrl(name);
    // A first visit may have an installed worker but no controller yet.
    if(worker&&!worker.controller){
      const reg=await worker.getRegistration().catch(()=>null);
      if(reg?.active&&await seed(reg,name)){
        const cache=await caches.open('myhome-public:'+reg.scope);
        const hit=await cache.match(url,{ignoreSearch:true});
        if(hit)return hit.arrayBuffer();
        ready.delete(name);
      }
    }
    const response=await fetch(url,{credentials:'omit',cache:'force-cache'});
    if(!response.ok)throw Error('SOUND');
    return response.arrayBuffer();
  }
  function stop(name,immediate=false){
    const voice=voices.get(name);
    voices.delete(name);
    if(!voice?.source)return;
    const t=ctx.currentTime,d=immediate?0:.32;
    const gain=voice.gain.gain;
    gain.cancelScheduledValues(t);gain.setValueAtTime(gain.value,t);
    gain.linearRampToValueAtTime(0,t+d);
    voice.source.stop(t+d);
  }
  async function start(name){
    const v={};voices.set(name,v);
    try{
      const data=await bytes(name);
      if(voices.get(name)!==v)return;
      const pcm=await ctx.decodeAudioData(data);
      if(voices.get(name)!==v||!audible())return;
      const s=v.source=ctx.createBufferSource();
      const g=v.gain=ctx.createGain(),t=ctx.currentTime;
      s.buffer=pcm;s.loop=true;
      // The encoded clip wraps 320 ms of matching material around each
      // end. Keep the loop inside it, away from AAC priming and padding.
      s.loopStart=.32;s.loopEnd=.32+lengths[name];
      s.connect(g);g.connect(ctx.destination);
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(name===sky ? .40 : .58,t+.36);
      s.onended=()=>{s.disconnect();g.disconnect();};
      s.start(t,.32);
    }catch{
      if(voices.get(name)!==v)return;
      voices.delete(name);
      report('有声音没能加载，请联网后再开一次声音。');
    }
  }
  function sync(){
    if(!audible()){
      for(const k of voices.keys())stop(k,true);
      if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{});
      return;
    }
    if(!ctx){
      try{ctx=new (window.AudioContext||window.webkitAudioContext)();}
      catch{enabled=false;paint();report('此浏览器暂时无法播放音效。');return;}
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{});
    const next=wanted();
    for(const k of voices.keys())if(!next.includes(k))stop(k);
    for(const k of next)if(!voices.has(k))start(k);
  }
  function paint(){
    button.setAttribute('aria-label',enabled?'关闭声音':'开启声音');
    button.setAttribute('aria-pressed',String(enabled));
  }
  button.onclick=()=>{
    enabled=!enabled;
    try{localStorage.setItem(pref,enabled?'on':'off');}catch{}
    paint();sync();
  };
  function unlock(){if(audible()&&ctx&&ctx.state!=='running')ctx.resume().catch(()=>{});}
  document.addEventListener('pointerup',unlock);
  document.addEventListener('keydown',unlock);
  document.addEventListener('visibilitychange',()=>{sync();warm()});
  window.addEventListener('pagehide',()=>{away=true;sync()});
  window.addEventListener('pageshow',()=>{away=false;sync();warm()});
  window.addEventListener('online',warm);
  function frame(actors){
    const w=!!actors?.some(a=>a.activity==='work'&&a.amount>=.5);
    const s=!!actors?.some(a=>a.activity==='study'&&a.amount>=.5);
    if(w===work&&s===study)return;
    work=w;study=s;
    if(audible())sync();
  }
  function setWeather(value){
    if(sky===weather[value])return;
    sky=weather[value];if(audible())sync();
  }
  function enter(notice){
    report=notice;live=true;
    try{enabled=localStorage.getItem(pref)==='on';}catch{enabled=false;}
    paint();sync();warm();
  }
  function leave(){live=false;work=study=false;sync();}
  return {enter,leave,frame,setWeather};
})();
