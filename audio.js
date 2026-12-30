// Public ambience is separate from room data and never blocks the scene.
window.RoomSound=(()=>{
  'use strict';
  const button=document.querySelector('#sound'),pref='myhome:sound';
  const lengths={keys:20,paper:22,bird:31,breeze:34,rain:32,snow:34};
  const calls=['catmew','catcall','cattrill','cathello','catchirp','catcoo','catask','catpurr'];
  const greetings=['cattrill','cathello','catcoo'];
  const attention=['catmew','catcall','catchirp','catask'];
  const replies=['cattrill','catchirp','catcoo','cathello','catmew'];
  const samples=new Map();
  let catVoice=null,catTimer=null,secondsLeft=0,lastClip=null,followTimer=null;
  let held=false,strokeSince=null,stillTimer=null,purred=false;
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
      for(const name of new Set([...wanted(),...Object.keys(lengths),...calls])){
        if(ready.has(name))continue;
        await new Promise(resolve=>window.requestIdleCallback?requestIdleCallback(resolve):setTimeout(resolve,300));
        if(!live||document.hidden||away||!navigator.onLine||!reg.active)break;
        if(await seed(reg,name)&&calls.includes(name)&&audible())prepareCall(name);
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
  // Only a ready, decoded clip can play. A slow request never queues a reply
  // for a stroke that ended or a room that the user already left.
  async function prepareCall(name){
    if(samples.has(name))return;
    samples.set(name,null);
    try{
      const data=await bytes(name);
      samples.set(name,await ctx.decodeAudioData(data));
    }catch{samples.delete(name);}
  }
  const awake=()=>audible()&&ctx?.state==='running'&&window.Kitten?.canMeow();
  const interval=()=>10+Math.floor(16*Math.random());
  function cancelFollow(){
    clearTimeout(followTimer);followTimer=null;
    if(catVoice)catVoice.more=0;
  }
  function resetStroke(){
    clearTimeout(stillTimer);stillTimer=null;
    strokeSince=null;purred=false;
  }
  function hush(){
    cancelFollow();resetStroke();held=false;
    if(!catVoice)return;
    const {source}=catVoice;
    catVoice=null;
    source.stop();
  }
  function choose(pool,more=0){
    const available=pool.filter(name=>samples.get(name));
    if(!available.length)return false;
    const choices=available.length>1?available.filter(name=>name!==lastClip):available;
    return playCall(choices[Math.floor(Math.random()*choices.length)],more);
  }
  function playCall(name,more=0,stroking=false){
    const pcm=samples.get(name);
    if(!pcm||catVoice||!awake())return false;
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=pcm;source.loop=false;
    gain.gain.value=name==='catpurr'?.47:.52;
    source.connect(gain);gain.connect(ctx.destination);
    const voice={source,gain,more,stroking};
    source.onended=()=>{
      source.disconnect();gain.disconnect();
      if(catVoice!==voice)return;
      catVoice=null;
      // Start the gap at the actual end of this recording, even on a slow phone.
      if(!voice.more||held||!awake())return;
      followTimer=setTimeout(()=>{
        followTimer=null;
        if(!held&&awake())choose(replies,voice.more-1);
      },400+Math.random()*800);
    };
    source.start();
    catVoice=voice;lastClip=name;
    return true;
  }
  function pet(pointer=false){
    if(!awake())return;
    // A new stroke takes the place of the rest of an unattended call.
    cancelFollow();resetStroke();held=pointer;
    if(!catVoice&&Math.random()<.9)choose(replies);
  }
  function pauseStroke(){
    resetStroke();
    if(!catVoice?.stroking)return;
    catVoice.stroking=false;
    const t=ctx.currentTime,level=catVoice.gain.gain;
    level.setValueAtTime(level.value,t);
    level.linearRampToValueAtTime(0,t+.20);
    catVoice.source.stop(t+.20);
  }
  function stroke(){
    if(!held||!awake())return;
    const now=performance.now();
    if(strokeSince===null)strokeSince=now;
    // A brief pause lets the finger reverse direction. Holding still does
    // not count, and a single long rub plays just one breathing phrase.
    clearTimeout(stillTimer);stillTimer=setTimeout(pauseStroke,250);
    if(!purred&&now-strokeSince>=1200){
      purred=true;
      playCall('catpurr',0,true);
    }
  }
  function unpet(){held=false;pauseStroke();}
  function catSecond(){
    if(!awake()){quietCat();return;}
    if(secondsLeft>0)secondsLeft--;
    if(secondsLeft>0||held||catVoice||followTimer!==null)return;
    const mood=window.Kitten.callMood();
    if(mood==='greeting')choose(Math.random()<.8?greetings:attention);
    else if(mood==='attention'){
      const roll=Math.random();
      choose(attention,roll<.65?0:roll<.9?1:2);
    }else choose(replies);
    secondsLeft=interval();
  }
  function quietCat(){
    if((catVoice||held||followTimer!==null)&&!awake())hush();
  }
  // Native dialogs can open even when reduced-motion mode skips drawing.
  new MutationObserver(quietCat).observe(document.documentElement,
    {subtree:true,attributes:true,attributeFilter:['open']});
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
      clearInterval(catTimer);catTimer=null;hush();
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
    if(window.Kitten&&catTimer===null){
      for(const name of calls)prepareCall(name);
      if(!secondsLeft)secondsLeft=interval();
      catTimer=setInterval(catSecond,1000);
    }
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
    quietCat();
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
  function leave(){live=false;work=study=false;secondsLeft=0;lastClip=null;sync();}
  return {enter,leave,frame,setWeather,pet,stroke,unpet};
})();
