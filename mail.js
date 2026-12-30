// Only the IDs captured on entry may open a note automatically during this visit.
const Mail=(()=>{
  const $=q=>document.querySelector(q);
  const sheet=$('#letter'),hint=$('#noteHint'),ok=$('#noteOK'),later=$('#noteLater');
  const body=$('#noteBody'),media=$('#notePhoto'),message=$('#noteResult');
  let api,home,batch=[],total=0,current=null,attempt=null,doneTimer=null;
  const waiting=()=>home?home.posts.filter(p=>p.slot!==home.slot&&p.note_seen===0).reverse():[];
  const date=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function badge(){
    const n=waiting().length;
    hint.hidden=!n||!!current||!!batch.length;
    hint.querySelector('span').textContent='纸条 '+n;
    hint.setAttribute('aria-label','查看 '+n+' 张新纸条');
  }
  function close(){
    attempt?.abort();attempt=null;current=null;
    clearTimeout(doneTimer);
    sheet.classList.remove('stamped');
    if(sheet.open)sheet.close();
    body.textContent=message.textContent='';
    media.replaceChildren();
    Shared.closeNotePhoto();
    badge();
  }
  function postpone(){
    batch=[];total=0;
    if(current)close();else badge();
  }
  function offer(){
    if(!home||current||!api.idle())return;
    const p=waiting().find(post=>batch.includes(post.id));
    if(!p){batch=[];badge();return;}
    current=p.id;
    $('#noteCount').textContent=(total-batch.length+1)+' / '+total;
    $('#noteTime').textContent=date.format(new Date(p.created_at));
    $('#noteFrom').textContent='给你的小纸条';
    Scene.portrait(p.slot==='A'?0:1,$('#noteFace'));
    body.textContent=p.body||'';body.hidden=!p.body;
    media.hidden=!p.photo_id;
    if(p.photo_id)Shared.notePhoto(media,p.photo_id);
    sheet.classList.remove('stamped');
    ok.textContent='知道啦';ok.disabled=false;later.disabled=false;
    badge();sheet.showModal();$('.note-scroll').scrollTop=0;
  }
  function visit(){
    batch=waiting().map(p=>p.id);
    total=batch.length;
    badge();
  }
  function update(snapshot){
    // A poll started before a successful acknowledgement must not revive it.
    if(home&&snapshot.room_id===home.room_id&&snapshot.slot===home.slot){
      const received=new Map(home.posts.filter(p=>p.note_seen>0).map(p=>[p.id,p.note_seen]));
      for(const p of snapshot.posts)if(p.note_seen===0&&received.has(p.id))p.note_seen=received.get(p.id);
    }
    home=snapshot;
    const ids=new Set(waiting().map(p=>p.id));
    batch=batch.filter(k=>ids.has(k));
    if(current&&!ids.has(current)&&!sheet.classList.contains('stamped'))close();
    badge();
  }
  async function confirm(){
    if(!current||attempt||ok.disabled||!sheet.open||document.hidden)return;
    const key=current,ctl=attempt=new AbortController();
    const timer=setTimeout(()=>ctl.abort(),10000);
    ok.disabled=true;ok.textContent='正在盖章…';message.textContent='';
    try{
      const reply=await api.ack(key,ctl.signal);
      if(current!==key||attempt!==ctl)return;
      if(reply?.id!==key||!(reply.note_seen>0))throw Error('UNCONFIRMED');
      const p=home.posts.find(item=>item.id===key);
      if(p)p.note_seen=reply.note_seen;
      batch=batch.filter(id=>id!==key);
      sheet.classList.add('stamped');
      ok.textContent='已盖章';later.disabled=true;
      doneTimer=setTimeout(()=>{if(current===key){close();api.schedule();}},matchMedia('(prefers-reduced-motion: reduce)').matches?30:410);
    }catch{
      if(current!==key||attempt!==ctl)return;
      message.textContent='还没盖上爪印，请重试。';
      ok.disabled=false;ok.textContent='重试';
    }finally{
      clearTimeout(timer);if(attempt===ctl)attempt=null;
    }
  }
  function init(handlers){
    api=handlers;
    hint.onclick=()=>{if(api.idle()){visit();api.schedule();}};
    ok.onclick=confirm;later.onclick=postpone;
    sheet.addEventListener('cancel',e=>{e.preventDefault();postpone()});
  }
  function clear(){home=null;postpone();hint.hidden=true;}
  return {init,update,visit,offer,clear,postpone};
})();
