(() => {
  'use strict';
  const $=q=>document.querySelector(q);
  const root=$('#appRoot'), entry=$('#entry'), people=[...document.querySelectorAll('.person')];
  const resident=$('#resident'), options=$('#options'), choices=$('#choices');
  const hint=$('#hint'), pending=$('#pending'), feedback=$('#feedback');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const cloud=true;
  const slots=['A','B'];
  const labels={work:'工作',study:'学习',sleep:'睡觉',nap:'午休',read:'看书',tv:'看电视',
    phone:'玩手机',daydream:'发呆',eat:'吃饭',coffee:'喝奶茶',play:'打游戏',slack:'摸鱼',sad:'不开心',miss:'想你了'};
  const actions={hug:'拥抱',pat:'摸头',hold:'牵手',kiss:'亲亲'};
  const weathers={sunny:'晴天',cloudy:'阴天',rain:'雨天',snow:'雪天'};
  const stamp=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const stateLabel=a=>a==='unset'?'未设置':(['sad','miss'].includes(a)?labels[a]:labels[a]+'中');
  const buttons=[...document.querySelectorAll('#together button')];
  let db,home,selected,selection,version,epoch=0,refreshId=0,primed=false;
  let shown=['work','read'],playing=null,dirty=true,last=-Infinity,locked=false;
  let timer,tipTimer,waitingAck=null,attempt;
  const sendWaitMs=10000;
  let sending=null,outbox=null;
  const redraw=()=>{dirty=true;};
  const me=()=>slots.indexOf(home.slot);
  const stored=i=>home?.states.find(s=>s.slot===slots[i]);
  const record=i=>(outbox&&i===me()?outbox.preview():null)??stored(i);
  const desired=()=>slots.map((_,i)=>record(i)?.activity??(cloud?'unset':['work','read'][i]));
  let demoBed='apart';
  const bedPose=()=>cloud?(outbox?.previewBed()??home.bed_pose??'apart'):demoBed;
  const nameOf=i=>cloud?(i===me()?'我':'对方'):['男生','女生'][i];
  const canOpen=()=>!!home&&!locked&&!playing&&!root.hidden;
  const id=()=>crypto.randomUUID();
  function notice(text,delay=3400) {
    clearTimeout(tipTimer);
    hint.textContent=text;
    hint.classList.remove('quiet');
    pending.hidden=true;
    tipTimer=setTimeout(()=>{hint.classList.add('quiet');inboxBadge();},delay);
  }
  function inboxBadge(){
    const next=home?.pending[0];
    pending.hidden=!!replayJob||!next||!hint.classList.contains('quiet');
    pending.textContent=next?'待看互动  '+home.pending.length+'  ·  '+actions[next.kind]:'';
  }
  function position(){
    people.forEach((el,i)=>{
      const [x,y,w,h]=Scene.target(i,shown[i]);
      Object.assign(el.style,{left:x/940*100+'%',top:y/1672*100+'%',width:w/940*100+'%',height:h/1672*100+'%'});
      el.setAttribute('aria-label',nameOf(i)+'，'+stateLabel(shown[i])+'，查看状态');
      el.hidden=false;
    });
  }
  function lock(value) {
    locked=value;
    for(const button of people) button.disabled=value;
    for(const el of document.querySelectorAll('#resident button,#resident input,#options button'))
      el.disabled=value;
    pending.disabled=value;
    syncButton.disabled=value;
  }
  function settle() {
    if(!home)return;
    shown=desired();
    if(resident.open&&!sending)interactionLabels();
    position();redraw();
  }
  function displayFrame(frame){
    const resting=frame.actors?.every(a=>a.amount===1&&Motion.group(a.activity)==='sleep');
    if((resting||frame.place==='sleep')&&Pillows.together(shown)){
      // Earlier events without a recorded sleep pose keep their short clip.
      if(!playing?.replayPose&&(frame.action==='hug'||frame.action==='hold'))return frame;
      frame.bedPose=playing?.replayPose||bedPose();
    }
    return frame;
  }
  function finishAnimation(done) {
    if(!playing)return;
    const {resolve}=playing;
    playing=null;
    settle();
    resolve(done);
  }
  function tick(now) {
    requestAnimationFrame(tick);
    // Keep the underlying clip parked. Nothing hidden by fireworks earns a receipt.
    if(playing&&Festival.foreground){playing.last=now;return;}
    if(root.hidden||!primed||document.hidden||(!dirty&&!playing&&reduced.matches)||now-last<29)return;
    last=now;dirty=false;
    if(playing) {
      // Count visible time only. A delayed frame cannot finish an unseen replay.
      const elapsed=Math.max(0,now-playing.last);
      playing.last=now;
      playing.time+=Math.min(elapsed,playing.replay?100:Infinity);
      if(playing.time>=playing.motion.duration) finishAnimation(true);
    }
    const frame=playing?playing.motion.frame(playing.time):Motion.rest(shown);
    Scene.render(now,displayFrame(frame));
    RoomSound.frame(frame.actors);
  }
  function animate(motion,replay=false,replayPose=null) {
    if(document.hidden||!home)return Promise.resolve(false);
    return new Promise(resolve=>{playing={motion,last:performance.now(),time:0,replay,replayPose,resolve};});
  }
  function stopPrivateView(reason) {
    if(home&&cloud)for(const kind of Object.keys(actions))sessionStorage.removeItem(sendKey(kind));
    window.removeEventListener('beforeunload',beforeLeaving);
    outbox?.clear();outbox=null;needSync=false;syncPanel=false;
    syncButton.hidden=true;syncButton.textContent='';
    sending?.controller.abort();
    sending=null;
    epoch++;refreshId++;clearInterval(timer);clearTimeout(tipTimer);
    root.hidden=true;home=null;primed=false;waitingAck=null;attempt=null;
    finishAnimation(false);lock(false);
    switching?.abort();switching=null;lightAttempt=null;lamp.disabled=false;waking=false;
    arrival=null;wakeId++;replayJob?.controller.abort();replayJob=null;replayBar.hidden=true;
    RoomSound.leave();release.close();Today.clear();Festival.clear();Warm.cancel();HomeLights.set(true,true);
    Mail.clear();Kitten.reset();Shared.clear();
    resident.close();options.close();choices.replaceChildren();
    $('#note').value=$('#mood').value=$('.record').textContent='';
    $('#feedback').textContent='';pending.hidden=true;
    $('.scene canvas').getContext('2d').clearRect(0,0,940,1672);
    $('#opening').hidden=true;entry.hidden=false;resetForm();
    $('#entryMessage').textContent=reason==='NOT_MEMBER'?'这个账号还没有绑定小屋。':reason||'请重新登录。';
  }

  function describe(error) {
    if (error.message==='SEND_ASSET_TIMEOUT')return '动作加载超时，本次未发送。请重试。';
    if (error.message==='VERSION_CONFLICT')return '另一端已经更新，请收起后重新打开再保存。';
    if (error.message==='PARTNER_NOT_BOUND')return '对方还没有绑定这间小屋。';
    if (error.message==='NOT_MEMBER')return '这个账号还没有绑定小屋。';
    if (error.message==='OUT_OF_ORDER')return '请先查看较早的互动。';
    if (error.message==='UNSUPPORTED_CLIP')return '这个动作版本暂时无法播放，记录已保留。';
    if (error.message==='STALE')return '这条互动已在另一端看过。';
    if (error.message==='ASSET')return '动作素材加载失败，请重试。';
    if (error.message==='CONFIRM')return '已播完，确认尚未送达。请点开待看互动重试确认。';
    if (error.message==='CHOOSE')return '请选择一项活动。';
    return '请求未确认，请检查网络后重试。';
  }
  async function accept(snapshot,run,serial) {
    if(run!==epoch||serial!==refreshId)return false;
    if(home&&cloud&&snapshot.slot!==home.slot)throw Error('SESSION_CHANGED');
    if(home&&snapshot.revision<home.revision)return false;
    const next=slots.map((slot,i)=>snapshot.states.find(s=>s.slot===slot)?.activity??(cloud?'unset':['work','read'][i]));
    try{
      await Promise.all([Scene.prepare(next),
        Pillows.together(next)&&snapshot.bed_pose?Scene.prepareBed(snapshot.bed_pose):null]);
    }catch{throw Error('ASSET');}
    if(run!==epoch||serial!==refreshId)return false;
    home=snapshot;
    if(waitingAck&&home.pending[0]?.id!==waitingAck)waitingAck=null;
    Mail.update(home);
    Shared.update(home);
    Festival.update(home);
    paintLamp(!primed);
    HomeWeather.set(home.weather?.weather??'rain',redraw);
    RoomSound.setWeather(home.weather?.weather??'rain');
    $('#forecast').textContent=weathers[home.weather?.weather??'rain'];
    if(!playing&&!locked)settle();
    if(primed)Warm.schedule(desired(),me(),inOrder());
    inboxBadge();
    if(resident.open&&cloud&&selected!==me())profile(selected);
    return true;
  }
  async function refresh() {
    if(!db||(cloud&&!db.signedIn()))return false;
    const run=epoch,serial=++refreshId;
    const prior=home;
    if(!prior||!primed||!cloud)return accept(await db.load(),run,serial);
    const control=new AbortController();
    const timerId=setTimeout(()=>control.abort(),sendWaitMs);
    let delta;
    try {delta=await db.sync(prior.revision,prior.posts[0]?.id??null,control.signal);}
    finally {clearTimeout(timerId);}
    if(run!==epoch||serial!==refreshId)return false;
    if(!delta.room_id){
      if(delta.revision!==prior.revision)throw Error('INVALID_SNAPSHOT');
      return true;
    }
    if(delta.room_id!==prior.room_id)throw Error('SESSION_CHANGED');
    if(!Object.hasOwn(delta,'posts')){
      delta.posts=delta.note_marks?prior.posts.map(p=>Object.hasOwn(delta.note_marks,p.id)?
        {...p,note_seen:delta.note_marks[p.id]}:p):prior.posts;
    }
    return accept(delta,run,serial);
  }
  async function poll() {
    if(!cloud||document.hidden||!primed||!home)return false;
    try {if(!await refresh())return false;$('#house').textContent='我的小屋';return true;}
    catch {if(home)$('#house').textContent='同步未完成';return false;}
  }
  function onHide() {
    Mail.postpone();
    wakeId++;waking=false;deferPlayback();Festival.interrupt();Warm.cancel();
    if(playing)finishAnimation(false);
  }
  document.addEventListener('visibilitychange',()=>document.hidden?onHide():wake());
  window.addEventListener('pagehide',onHide);
  window.addEventListener('pageshow',e=>{if(e.persisted&&!document.hidden&&!waking)wake()});
  reduced.addEventListener('change',redraw);

  function open(dialog) {
    clearTimeout(tipTimer);hint.classList.add('quiet');inboxBadge();
    dialog.querySelector('.error').textContent='';
    dialog.showModal();dialog.scrollTop=0;
  }
  for(const dialog of [options,resident]) {
    const canDismiss=()=>!locked||(dialog===resident&&sending!==null);
    dialog.querySelector('.close').onclick=()=>dialog.close();
    dialog.addEventListener('cancel',e=>{if(!canDismiss())e.preventDefault()});
    dialog.addEventListener('click',e=>{
      if(e.target!==dialog||!canDismiss())return;
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    });
  }
  // A retry of the same operation in the same panel retains its request id.
  function token(signature) {
    if(attempt?.signature!==signature)attempt={signature,id:id()};
    return attempt.id;
  }
  async function runAction(dialog,fn) {
    if(!canOpen())return;
    const run=epoch;
    lock(true);
    const msg=dialog.querySelector('.error');
    msg.textContent='';
    try {
      await fn(run);
      if(run===epoch)attempt=null;
    } catch(error) {
      if(run!==epoch)return;
      if(error.message==='VERSION_CONFLICT')await refresh().catch(()=>{});
      if(error.name==='AbortError')return;
      if(dialog.open)msg.textContent=describe(error);
      else notice(describe(error),6000);
    } finally {
      if(run===epoch){lock(false);settle();schedule();}
    }
  }
  function profile(i) {
    const r=record(i);
    $('#who').textContent=nameOf(i)+(r?.pending?'　'+syncLabel():(r?'　'+stamp.format(new Date(r.updated_at))+' 更新':''));
    $('#current').textContent=stateLabel(desired()[i]);
    const block=$('.record');
    block.textContent=[r?.mood,r?.note].filter(Boolean).join('　');
    block.hidden=!block.textContent;
  }
  function select(value) {
    selection=value;
    for(const option of $('#activity').querySelectorAll('button'))
      option.setAttribute('aria-pressed',String(option.value===selection));
  }
  function openPerson(i,list) {
    if(!canOpen())return;
    selected=i;attempt=null;
    const r=record(i);
    version=r?.version??0;
    const edit=!cloud||i===me();
    const review=edit&&outbox?.reviewing;
    $('#resolveState').hidden=!review;
    $('#edit').hidden=!edit||!!review;
    $('#mood').value=edit?r?.mood||'':'';
    $('#note').value=edit?r?.note||'':'';
    profile(i);Scene.portrait(i,$('.portrait'));
    select(desired()[i]);
    for(const btn of $('#activity').querySelectorAll('button'))btn.classList.toggle('related',!!list?.includes(btn.value));
    $('#together').hidden=cloud&&i===me();
    interactionLabels();
    open(resident);
  }
  function saveState() {
    return runAction(resident,async run=>{
      if(selection==='unset') throw Error('CHOOSE');
      const values={activity:selection,mood:$('#mood').value.trim(),note:$('#note').value.trim()};
      const before=shown.slice(),moving=before[selected]!==selection;
      const wakingUp=Motion.group(before[selected])==='sleep'&&Motion.group(selection)!=='sleep';
      if(moving) {
        const next=before.map((a,i)=>i===selected?selection:a);
        const walking=Motion.group(before[selected])!==Motion.group(selection);
        await prepareLocal(signal=>walking?Scene.prepareChange(next,signal):Scene.prepare(next,signal),true,run);
      }
      if(run!==epoch)return;
      if(!cloud) {
        const row=await db.setState(slots[selected],values,version,token(JSON.stringify([values,version])));
        if(run!==epoch)return;
        refreshId++;
        home.states=home.states.filter(s=>s.slot!==row.slot).concat(row);
        if(wakingUp)demoBed='apart';
      }
      resident.close();
      const animation=moving?animate(Motion.change(before,selected,selection)):null;
      if(cloud)outbox.enqueue({type:'state',values,version,id:id(),bedPose:wakingUp?'apart':null});
      if(animation)await animation;
      if(run===epoch)feedback.textContent=stateLabel(selection);
    });
  }
  for(const [key,label] of Object.entries(labels)){
    const b=document.createElement('button');
    b.type='button'; b.value=key;b.textContent=label;
    b.onclick=()=>{
      select(key);
      if(!cloud)saveState();
    };
    $('#activity').append(b);
  }
  $('#history').onclick=()=>{
    if(canOpen())Today.open(slots[selected],nameOf(selected),labels,db.today);
  };
  $('#saveState').onclick=saveState;
  people.forEach((b,i)=>b.onclick=()=>openPerson(i));

  const syncButton=$('#syncQueue');
  let syncPanel=false,needSync=false;
  function beforeLeaving(event) {
    if(!outbox?.count)return;
    event.preventDefault();
    event.returnValue=true;
  }
  function syncLabel() {
    switch(outbox.phase){
      case 'retry':case 'checkFailed':return '待重试';
      case 'rejected':case 'conflict':return '需确认';
      case 'checking':return '核对中';
      default:return '同步中';
    }
  }
  function queueChanged(){
    if(!home||!outbox)return;
    const n=outbox.count;
    syncButton.hidden=!n;
    syncButton.textContent=n?syncLabel()+' · '+n:'';
    syncButton.classList.toggle('attention',n>0&&['conflict','retry','checkFailed','rejected'].includes(outbox.phase));
    if(n)window.addEventListener('beforeunload',beforeLeaving);
    else window.removeEventListener('beforeunload',beforeLeaving);
    if(!locked&&!playing)settle();
    if(resident.open&&selected===me())profile(selected);
    if(syncPanel&&options.open){
      if(n)syncDetails();
      else options.close();
    }
    if(!n&&needSync){needSync=false;poll();}
  }
  function confirmed(job,row) {
    if(job.type==='state'){
      const local=stored(me());
      if((local?.version??0)<row.version){
        refreshId++;
        home.states=home.states.filter(s=>s.slot!==row.slot).concat(row);
        if(Motion.group(row.activity)!=='sleep')home.bed_pose='apart';
      }
      needSync=true;
    }else{
      if(job.bedPose||row.bed){
        // Never install an older retry's receipt over a more recent snapshot.
        // A concurrent change can also result in a different, as yet unloaded
        // pose. In that case accept() loads it before displaying it.
        if(row.bed?.revision>home.revision&&row.bed.pose===job.bedPose){
          refreshId++;
          home.bed_pose=row.bed.pose;
        }
        needSync=true;
      }
      if(job.legacy){
        sessionStorage.removeItem(sendKey(job.kind));
        if(resident.open)interactionLabels();
      }
    }
  }
  function syncDetails(){
    const job=outbox.head;
    const phase=outbox.phase;
    const title=job.type==='send'?actions[job.kind]:stateLabel(job.values.activity);
    optionTitle(syncLabel()+' · '+outbox.count+' 项');
    syncPanel=true;
    const line=r=>[stateLabel(r.activity),r.mood,r.note].filter(Boolean).join('　');
    if(phase==='conflict'){
      const saved=stored(me());
      const seen=saved?.version??0;
      paragraph('另一台设备更新了状态，已显示云端记录。');
      paragraph('云端　'+(saved?line(saved):'未设置'));
      paragraph('未提交　'+line(job.values));
      choice('保留云端，放弃本条',()=>{options.close();outbox.decide(false);},'wide').id='discardSync';
      choice('重新提交这条状态',()=>{options.close();outbox.decide(true,seen);},'primary wide').id='confirmSync';
      return;
    }
    paragraph('当前　'+title);
    if(phase==='rejected'){
      paragraph(job.reason==='PARTNER_NOT_BOUND'?'对方还没有绑定小屋。':'无法确认这次操作，已停止提交。');
      choice('放弃本条',()=>{options.close();outbox.decide(false);},'wide').id='discardSync';
    }else if(phase==='retry'||phase==='checkFailed'){
      paragraph(phase==='checkFailed'?'状态有冲突，需联网核对云端记录。':'网络未确认，已暂停后续提交。恢复网络后请点重试。');
      choice('重试',()=>{options.close();outbox.retry();},'primary wide').id='retrySync';
    }else paragraph('正在按操作顺序同步，你可以继续使用小屋。');
    paragraph('未确认的内容仅留在本页，刷新或关闭后无法继续提交。');
  }
  function showSync(){
    if(!canOpen()||!outbox?.count)return;
    syncDetails();open(options);
  }
  syncButton.onclick=showSync;
  $('#resolveState').onclick=()=>{resident.close();showSync();};

  // An older installed version could leave an ambiguous send ID in this
  // tab. Honor it once, without persisting any of the new pending actions.
  function sendKey(kind) {
    return 'myhome:send:'+home.room_id+':'+home.slot+':'+kind;
  }
  function previousId(kind){
    const legacy=cloud&&sessionStorage.getItem(sendKey(kind));
    return legacy&&!outbox?.has(legacy)?legacy:null;
  }
  function interactionLabels() {
    const pose=Pillows.together(desired())?bedPose():null;
    $('#together legend').textContent=pose?Pillows.names[pose]+' · 点抱抱切换':cloud?'与对方互动':'由'+nameOf(selected)+'发起';
    for(const b of buttons){
      const label=pose&&b.value==='hug'?'抱抱':pose==='hands'&&b.value==='hold'?'松手':actions[b.value];
      b.textContent=(previousId(b.value)?'重试':'')+label;
    }
  }
  function progress(text) {
    sending.text=text;
    if(resident.open) {
      if(sending.state)$('#saveState').textContent=text;
      else $('#together legend').textContent=text;
      feedback.textContent=text;
    } else notice(text,sendWaitMs);
  }
  resident.addEventListener('close',()=>{
    if(sending&&!resident.open)progress(sending.text);
  });
  // Only missing art can delay a local animation. Network writes run on
  // their own clock and never hold the scene's animation lock.
  async function prepareLocal(load,state,run) {
    const controller=new AbortController();
    const job=sending={controller,state};
    const legend=$('#together legend'),oldTitle=legend.textContent;
    resident.querySelector('.close').disabled=false;
    const timeout=setTimeout(()=>controller.abort(),sendWaitMs);
    const interrupted=new Promise((_,reject)=>{
      controller.signal.addEventListener('abort',()=>reject(Error('SEND_TIMEOUT')),{once:true});
    });
    try {
      progress('正在加载动作…');
      await Promise.race([load(controller.signal),interrupted]);
    }catch{
      if(run===epoch)throw Error(controller.signal.aborted?'SEND_ASSET_TIMEOUT':'ASSET');
    }finally{
      clearTimeout(timeout);
      controller.abort();
      if(sending===job) {
        sending=null;
        legend.textContent=oldTitle;
        $('#saveState').textContent='保存状态';
        feedback.textContent='';
        if(!resident.open){clearTimeout(tipTimer);hint.classList.add('quiet');inboxBadge();}
      }
    }
  }
  async function interaction(leader,kind,run) {
    const before=shown.slice();
    const pose=Pillows.together(before)&&(kind==='hug'||kind==='hold')?Pillows.next(bedPose(),kind):null;
    await prepareLocal(signal=>pose?Scene.prepareBed(pose,signal):Scene.prepareInteraction(before,leader,signal,kind),false,run);
    if(run!==epoch)return;
    resident.close();options.close();
    feedback.textContent=pose?Pillows.names[pose]:actions[kind];
    const animation=pose?null:animate(Motion.together(before,leader,kind));
    if(cloud){
      const legacy=previousId(kind);
      outbox.enqueue({type:'send',kind,id:legacy||id(),legacy:!!legacy,bedPose:pose});
    }else if(pose)demoBed=pose;
    return animation;
  }
  for (const b of buttons) b.onclick=()=>runAction(resident,
    run=>interaction(cloud?me():selected,b.value,run));

  function optionTitle(title){
    syncPanel=false;
    choices.replaceChildren();
    $('#optionsTitle').textContent=title;
    attempt=null;
  }
  function paragraph(text){
    const p=document.createElement('p');
    p.textContent=text;choices.append(p);
  }
  function choice(text,handler,style=''){
    const btn=document.createElement('button');
    btn.type='button';btn.textContent=text;btn.onclick=handler;btn.className=style;
    choices.append(btn);return btn;
  }
  // One foreground visit owns a finite queue. Polling during a visit may
  // show an inbox badge, but never steals focus from a user's current task.
  const replayBar=$('#replayBar'),later=$('#later');
  let arrival=null, running=false, replayJob=null, wakeId=0, waking=false;
  const inOrder=()=>home?.pending[0];
  function deferPlayback() {
    arrival=null;
    if(replayJob&&!replayJob.confirming){
      replayJob.controller.abort();
      if(playing?.replay)finishAnimation(false);
    }
  }
  later.onclick=deferPlayback;
  function idle() {return !waking&&canOpen()&&!document.hidden&&!document.querySelector('dialog[open]');}
  function schedule(priority=false) {
    if(priority===true){
      Festival.playNext(true).then(()=>schedule());
      return;
    }
    if(running||!idle())return;
    running=true;
    const run=epoch;
    queueMicrotask(async()=>{
      try {
        if(run!==epoch||!idle())return;
        while(idle()&&run===epoch&&arrival?.has(inOrder()?.id)) {
          const event=inOrder();
          if(waitingAck===event.id)break;
          lock(true);
          try {
            await replayOne(event,run,true);
          } catch(err) {
            arrival=null;
            if(run===epoch&&err.name!=='AbortError')notice(describe(err),5000);
            break;
          } finally {
            if(run===epoch){lock(false);settle();}
          }
          if(inOrder()?.id===event.id)break;
        }
        if(run===epoch&&idle()) {
          arrival=null;
          while(run===epoch&&idle()&&await Festival.playNext()){}
          if(run===epoch&&idle())Mail.offer();
        }
      } finally {
        running=false;
        if(home&&(run!==epoch||arrival?.has(inOrder()?.id)))schedule();
      }
    });
  }
  document.addEventListener('close',schedule,true);

  function enterQueue(){
    arrival=new Set(home.pending.map(e=>e.id));
    if(cloud)Mail.visit();
    schedule();
  }
  async function wake(){
    const turn=++wakeId;
    redraw();
    if(!cloud||!primed||document.hidden)return;
    waking=true;
    await welcome();
    if(turn!==wakeId)return;
    const synced=await poll();
    if(turn!==wakeId)return;
    waking=false;
    if(!home||document.hidden)return;
    if(synced){
      Warm.schedule(desired(),me(),inOrder());
      enterQueue();
    } else schedule();
  }
  function bounded(job,action) {
    if(job.controller.signal.aborted)return Promise.reject(new DOMException('取消','AbortError'));
    const timerId=setTimeout(()=>{job.timedOut=true;job.controller.abort()},sendWaitMs);
    const aborted=new Promise((_,reject)=>job.controller.signal.addEventListener('abort',()=>reject(
      job.timedOut?Error('ASSET'):new DOMException('取消','AbortError')),{once:true}));
    return Promise.race([action,aborted]).finally(()=>clearTimeout(timerId));
  }
  async function replayOne(event,run,automatic) {
    if(event.clip_version!==event.kind+'-01'||!Object.hasOwn(actions,event.kind))throw Error('UNSUPPORTED_CLIP');
    if(inOrder()?.id!==event.id)throw Error('STALE');
    const leader=slots.indexOf(event.slot);
    if(leader!==1-me())throw Error('STALE');
    const job=replayJob={controller:new AbortController(),confirming:false};
    const signal=job.controller.signal;
    try {
      shown=desired();
      if(waitingAck!==event.id) {
        if(!automatic)options.close();
        hint.classList.add('quiet');
        pending.hidden=true;
        replayBar.querySelector('span').textContent=stamp.format(new Date(event.occurred_at))+'　'+actions[event.kind];
        replayBar.hidden=false;
        later.hidden=false;
        const before=shown.slice();
        const pose=Pillows.together(before)?event.bed?.pose:null;
        try {
          await bounded(job,pose?Scene.prepareBed(pose,signal):Scene.prepareInteraction(before,leader,signal,event.kind));
        } catch(err) {
          if(err.name==='AbortError')throw err;
          throw Error('ASSET');
        }
        if(run!==epoch||document.hidden||signal.aborted||inOrder()?.id!==event.id)return;
        const done=await animate(Motion.together(before,leader,event.kind),true,pose);
        if(run!==epoch||!done||signal.aborted)return;
        waitingAck=event.id;
      }
      options.close();
      job.confirming=true;
      pending.hidden=true;replayBar.hidden=false;later.hidden=true;
      replayBar.querySelector('span').textContent='正在确认已播放…';
      try {await bounded(job,db.ack(event.id,signal));}
      catch {throw Error('CONFIRM');}
      if(run!==epoch)return;
      waitingAck=null;
      home.pending=home.pending.filter(item=>item.id!==event.id);
      // The receipt has committed. Refresh activities in the background:
      // the next sprite download must not hold the playback controls.
      poll();
    } finally {
      if(replayJob===job) {
        replayJob=null;replayBar.hidden=true;inboxBadge();
      }
    }
  }
  function showInbox() {
    if(!canOpen()||!inOrder())return;
    const event=inOrder();
    optionTitle('来自对方的互动');
    paragraph(stamp.format(new Date(event.occurred_at))+'　'+actions[event.kind]+'\n还有 '+home.pending.length+' 条，按时间先后查看。');
    choice(waitingAck===event.id?'重试确认':'播放'+actions[event.kind],()=>runAction(options,async run=>{
      await refresh();
      if(run!==epoch)return;
      if(inOrder()?.id!==event.id){options.close();throw Error('STALE');}
      await replayOne(event,run,false);
    }),'primary wide');
    open(options);
  }
  pending.onclick=showInbox;

  const lamp=document.createElement('button');
  lamp.className='furnish';lamp.id='lamp';lamp.type='button';
  $('.scene').append(lamp);
  let switching=null,lightAttempt=null;
  function paintLamp(immediate=false) {
    const on=home.light?.on??true;
    HomeLights.set(on,immediate);
    lamp.setAttribute('aria-label',on?'关灯':'开灯');
    lamp.setAttribute('aria-pressed',String(on));
    redraw();
  }
  lamp.onclick=async()=>{
    if(!canOpen()||switching)return;
    const run=epoch,v=home.light?.version??0,on=!(home.light?.on??true);
    if(lightAttempt?.version!==v)lightAttempt={version:v,id:id()};
    const ctl=switching=new AbortController();
    const timeout=setTimeout(()=>ctl.abort(),sendWaitMs);
    lamp.disabled=true;
    try {
      const saved=await db.setLight(on,v,lightAttempt.id,ctl.signal);
      if(run!==epoch)return;
      lightAttempt=null;
      if((home.light?.version??0)<saved.version) {
        refreshId++;
        home.light=saved;paintLamp();
      }
      feedback.textContent=home.light.on?'灯已打开':'灯已关上';
      if(!hint.classList.contains('quiet')&&hint.textContent==='灯光未确认，请联网后再点一次。')
        notice(feedback.textContent,1600);
    } catch(error) {
      if(run!==epoch)return;
      if(error.message==='VERSION_CONFLICT'&&await poll()){
        if(run===epoch&&home.light.on!==on)notice('灯光刚被修改，请再点一次。');
      } else if(run===epoch)notice('灯光未确认，请联网后再点一次。');
    } finally {
      clearTimeout(timeout);
      if(switching===ctl){switching=null;lamp.disabled=false;}
    }
  };

  function openWeather() {
    if(!canOpen())return;
    const v=home.weather?.version??0;
    optionTitle('窗外的天气');
    paragraph('两人共用同一片天空，昼夜跟随北京时间。');
    for (const [key,label] of Object.entries(weathers)) {
      const btn=choice(label,()=>runAction(options,async run=>{
        if(home.weather?.weather===key){options.close();return;}
        const saved=await db.setWeather(key,v,token('weather:'+key+':'+v));
        if(run!==epoch)return;
        refreshId++;home.weather=saved;
        HomeWeather.set(saved.weather,redraw);RoomSound.setWeather(saved.weather);
        $('#forecast').textContent=weathers[saved.weather];
        options.close();redraw();
        if(cloud)await poll();
      }));
      btn.dataset.weather=key;
      btn.setAttribute('aria-pressed',String(home.weather?.weather===key));
    }
    open(options);
  }
  $('#forecast').onclick=openWeather;
  $('#house').onclick=()=>{
    if(!canOpen())return;
    optionTitle('双人小屋');
    paragraph('你是'+(me()===0?'男生':'女生')+'。点自己改状态，点对方发互动。');
    paragraph('点窗户换天气，点床边台灯开关灯。点家具安排活动。点墙上的留言板、相框、日历或冰箱便签，查看和添加内容。');
    if(cloud){
      choice('立即同步',()=>runAction(options,async run=>{
        await refresh();
        if(run===epoch){options.close();notice('已更新小屋');$('#house').textContent='我的小屋';}
      }));
      if(outbox?.count)paragraph('还有 '+outbox.count+' 项未确认。退出后，本页无法继续提交这些操作。');
      choice('退出登录',()=>{
        const signout=db.signOut();
        stopPrivateView('已在本机退出。');
        signout.catch(()=>{if(!home)$('#entryMessage').textContent='本机已退出，云端会话注销未确认。';});
      });
    }
    open(options);
  };
  const furniture=[
    ['窗户',119,324,170,169,null],
    ['双人书桌',24,568,206,198,['work','study','slack']],
    ['电脑',253,468,125,132,['work','study','slack']],
    ['双人床',522,547,246,189,['sleep','nap']],
    ['沙发',36,998,200,414,['read','tv','phone','daydream','play','miss']],
    ['餐桌',622,805,165,114,['eat','coffee']],
    ['游戏机',739,1150,153,209,['play']]
  ];
  for(const [label,x,y,w,h,related] of furniture){
    const b=document.createElement('button');
    b.className='furnish';b.type='button';
    b.setAttribute('aria-label',label);b.setAttribute('aria-haspopup','dialog');
    Object.assign(b.style,{left:x/940*100+'%',top:y/1672*100+'%',width:w/940*100+'%',height:h/1672*100+'%'});
    b.onclick=()=>{
      if(!canOpen())return;
      if(!related)return openWeather();
      if(cloud)return openPerson(me(),related);
      optionTitle(label);
      paragraph('安排谁的活动？');
      for(const i of [0,1])choice(nameOf(i),()=>{options.close();openPerson(i,related);});
      open(options);
    };
    $('.scene').append(b);
  }
  function resetForm() {
    $('#access').reset();
    $('#email').closest('label').hidden=false;$('#email').required=true;
    $('#passwordLabel').hidden=false;
    $('#email').readOnly=false;
    $('#password').required=true;
    $('#submitLogin').textContent='进入小屋';
    $('#restart').hidden=true;
  }
  // The note belongs to this release, independently of SW cache revisions.
  const release=$('#release'),releaseId=release.dataset.release,seenReleases=new Set();
  $('#acceptUpdate').onclick=()=>release.close();
  async function welcome() {
    if(!cloud||document.hidden||release.open||!home)return;
    const run=epoch,key='myhome:release:'+home.room_id+':'+home.slot;
    if(seenReleases.has(key)||localStorage.getItem(key)===releaseId)return;
    const display=()=>{
      if(run!==epoch||document.hidden||release.open||localStorage.getItem(key)===releaseId)return;
      release.querySelectorAll('canvas').forEach((el,i)=>Scene.portrait(i,el));
      release.showModal();
      seenReleases.add(key);
      try{localStorage.setItem(key,releaseId);}catch{}
    };
    if(navigator.locks)await navigator.locks.request(key,{ifAvailable:true},lock=>{if(lock)display()});
    else display();
  }
  let petReady=false;
  async function enter(){
    const run=epoch;
    if(cloud){
      if(entry.hidden)$('#opening').hidden=false;
      else $('#entryMessage').textContent='正在进屋…';
    }
    await Promise.all([Scene.load('room','pose'),refresh()]);
    if(run!==epoch||!home)return;
    if(cloud)outbox=HomeQueue.create({db,slot:home.slot,timeout:sendWaitMs,
      changed:queueChanged,confirmed,refresh:poll});
    primed=true;entry.hidden=true;$('#opening').hidden=true;
    root.hidden=false;$('#house').textContent='我的小屋';
    lock(cloud);settle();
    const initial=Motion.rest(shown);
    Scene.render(performance.now(),displayFrame(initial));
    RoomSound.frame(initial.actors);RoomSound.enter(notice);
    if(!petReady){Kitten.init(redraw,idle,desired,()=>playing?.motion?.target);petReady=true;}
    Scene.load('decor').then(redraw).catch(()=>{});
    Scene.load('boba').then(redraw).catch(()=>{});
    Warm.schedule(shown,me(),inOrder());
    if(!home.pending.length)notice(cloud?'点自己设置状态，点对方互动':'轻点小人或家具，探索小屋',4800);
    else {hint.classList.add('quiet');inboxBadge();}
    await welcome();
    if(run!==epoch||!home)return;
    lock(false);
    enterQueue();
    clearInterval(timer);
    if(cloud)timer=setInterval(()=>poll(),30000);
  }
  function showLogin(){
    resetForm();
    entry.hidden=false;
    $('#entryMessage').textContent='请用已绑定的邮箱和密码登录。';
  }
  function retryEntry(err) {
    $('#opening').hidden=true;
    if(!cloud){root.hidden=false;notice('小屋素材加载失败，请刷新页面。',60000);return;}
    entry.hidden=false;
    if(db?.signedIn()) {
      $('#entryMessage').textContent='暂时无法读取小屋。请检查网络后重试。';
      $('#email').closest('label').hidden=true;
      $('#email').required=false;
      $('#passwordLabel').hidden=true;$('#password').required=false;
      $('#submitLogin').textContent='重新进入';
      $('#restart').hidden=false;
    }else if(err.message==='NOT_MEMBER') {
      $('#entryMessage').textContent='这个账号还没有绑定小屋。';
    }else if(err.message!=='SESSION_CHANGED') {
      $('#entryMessage').textContent='登录未完成，请检查邮箱、密码和网络。';
    }
  }
  $('#restart').onclick=()=>{
    if(db?.signedIn())db.signOut().catch(()=>{});
    stopPrivateView();
    showLogin();
  };
  $('#access').onsubmit=async e=>{
    e.preventDefault();
    const submit=$('#submitLogin'), email=$('#email').value.trim();
    if(!db||submit.disabled)return;
    submit.disabled=true;$('#restart').disabled=true;
    try {
      if(db.signedIn()){await enter();return;}
      $('#entryMessage').textContent='正在进屋…';
      const password=$('#password').value;
      $('#password').value='';
      await db.signIn(email,password);
      await enter();
      $('#access').reset();
    } catch(err){retryEntry(err);}
    finally {submit.disabled=false;$('#restart').disabled=false;}
  };
  function boot(){
    try {
      db=HomeData.cloud(window.MYHOME_CONFIG,stopPrivateView);
    } catch {
      entry.hidden=false;
      $('#entryMessage').textContent='双人模式尚未就绪。请检查 config.js 的项目地址、公开密钥及浏览器存储权限。';
      document.getElementById("passwordLabel").hidden=true;
      $('#email').closest('label').hidden=true;
      $('#submitLogin').hidden=true;
      return;
    }
    Festival.init({onDue:schedule});
    Mail.init({idle,schedule,ack:db.noteAck});
    Shared.init({
      canOpen,redraw,notice,refresh,
      publishPost:db.publishPost,readPhoto:db.readPhoto,
      setFrame:db.setFrame,saveAnniversary:db.saveAnniversary
    });
    requestAnimationFrame(tick);
    if(cloud&&!db.signedIn()){showLogin();return;}
    enter().catch(retryEntry);
  }
  boot();
})();

