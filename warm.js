// Called after the room has rendered. No session credentials, room IDs,
// account IDs or private URLs are sent to the worker.
window.Warm=(()=>{
  'use strict';
  const ready=new Set();
  let queue=[],busy=false,idle=null;
  const available=()=>!document.hidden && navigator.onLine &&
    !navigator.connection?.saveData &&
    !['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType) &&
    !matchMedia('(prefers-reduced-data: reduce)').matches;

  function next() {
    if(busy||idle!==null||!queue.length||!available())return;
    idle=window.requestIdleCallback ? requestIdleCallback(step) : setTimeout(step,300);
  }

  async function step() {
    idle=null;
    if(!queue.length||busy||!available())return;
    busy=true;
    try {
      const reg=await navigator.serviceWorker.ready;
      if(!queue.length||!reg.active||!available())return;
      const name=queue.shift();
      if(ready.has(name))return;
      const channel=new MessageChannel();
      const ok=await new Promise(resolve=>{
        const timeout=setTimeout(()=>resolve(false),8000);
        channel.port1.onmessage=event=>{clearTimeout(timeout);resolve(event.data===true);};
        reg.active.postMessage({type:'warm',name},[channel.port2]);
      });
      channel.port1.close();
      if(ok)ready.add(name);
    } catch {
      // Keep idle requests separate from the user-visible retry path.
    } finally {
      busy=false;
      next();
    }
  }
  function cancel() {
    queue=[];
    if(idle===null)return;
    if(window.cancelIdleCallback)cancelIdleCallback(idle);
    else clearTimeout(idle);
    idle=null;
  }
  function schedule(states,slot,firstPending) {
    if(!['https:','http:'].includes(location.protocol)||!navigator.serviceWorker)return;
    const wanted=new Set();
    const add=(i,kind)=>Scene.interactionAssets(states,i,kind).forEach(n=>wanted.add(Scene.sourceName(n)));
    if(firstPending && ['A','B'].includes(firstPending.slot)&&['hug','pat','hold','kiss'].includes(firstPending.kind))
      add(firstPending.slot==='A'?0:1,firstPending.kind);
    if(!navigator.serviceWorker.controller) {
      // These sheets were needed for the initial view before the first SW
      // controlled it. Only promote that view, never the entire collection.
      wanted.add('heads');
      states.forEach((a,i)=>{
        if(!['sleep','nap','unset'].includes(a))wanted.add(a+i);
      });
    }
    add(slot,'hug');
    add(1-slot,'hug');
    if(states.every(a=>a==='sleep'||a==='nap')){
      for(const name of ['cuddle0','cuddle1','cuddle2','cuddle3'])wanted.add(name);
    }
    queue=[...wanted].filter(n=>!ready.has(n));
    next();
  }
  document.addEventListener('visibilitychange',next);
  window.addEventListener('online',next);
  navigator.connection?.addEventListener?.('change',next);
  return {schedule,cancel};
})();
