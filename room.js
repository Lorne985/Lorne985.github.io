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
    phone:'玩手机',daydream:'发呆',eat:'吃饭',coffee:'喝咖啡',play:'打游戏',slack:'摸鱼',sad:'不开心',miss:'想你了'};
  const actions={hug:'拥抱',pat:'摸头',hold:'牵手'};
  const weathers={sunny:'晴天',cloudy:'阴天',rain:'雨天',snow:'雪天'};
  const stamp=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const stateLabel=a=>a==='unset'?'未设置':(['sad','miss'].includes(a)?labels[a]:labels[a]+'中');
  const buttons=[...document.querySelectorAll('#together button')];
  let db,home,selected,selection,version,epoch=0,refreshId=0,primed=false;
  let shown=['work','read'],playing=null,dirty=true,last=-Infinity,locked=false;
  let timer,tipTimer,waitingAck=null,attempt;
  const sendWaitMs=10000;
  let sending=null;
  const redraw=()=>{dirty=true;};
  const me=()=>slots.indexOf(home.slot);
  const record=i=>home?.states.find(s=>s.slot===slots[i]);
  const desired=()=>slots.map((_,i)=>record(i)?.activity??(cloud?'unset':['work','read'][i]));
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
    pending.hidden=!next||!hint.classList.contains('quiet');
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
  }
  function settle() {
    if(!home)return;
    shown=desired();
    position();redraw();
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
    if(root.hidden||!primed||document.hidden||(!dirty&&!playing&&reduced.matches)||now-last<29)return;
    last=now;dirty=false;
    if(playing) {
      // Count visible time only. A delayed frame cannot finish an unseen replay.
      const elapsed=Math.max(0,now-playing.last);
      playing.last=now;
      playing.time+=Math.min(elapsed,playing.replay?100:Infinity);
      if(playing.time>=playing.motion.duration) finishAnimation(true);
    }
    Scene.render(now,playing?playing.motion.frame(playing.time):Motion.rest(shown));
  }
  function animate(motion,replay=false) {
    if(document.hidden||!home)return Promise.resolve(false);
    return new Promise(resolve=>{playing={motion,last:performance.now(),time:0,replay,resolve};});
  }
  function stopPrivateView(reason) {
    if(home&&cloud)for(const kind of Object.keys(actions))sessionStorage.removeItem(sendKey(kind));
    sending?.controller.abort();
    sending=null;
    epoch++;refreshId++;clearInterval(timer);clearTimeout(tipTimer);
    root.hidden=true;home=null;primed=false;waitingAck=null;attempt=null;
    finishAnimation(false);lock(false);
    Shared.clear();
    resident.close();options.close();choices.replaceChildren();
    $('#note').value=$('#mood').value=$('.record').textContent='';
    $('#feedback').textContent='';pending.hidden=true;
    $('.scene canvas').getContext('2d').clearRect(0,0,940,1672);
    entry.hidden=false;resetForm();
    $('#entryMessage').textContent=reason==='NOT_MEMBER'?'这个账号还没有绑定小屋。':reason||'请重新登录。';
  }

  function describe(error) {
    if (error.message==='SEND_ASSET_TIMEOUT')return '动作加载超时，本次未发送。请重试。';
    if (error.message==='SEND_UNCONFIRMED')return '发送结果未确认。请点“重试'+actions[error.kind]+'”核对这次互动。';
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
    if(run!==epoch||serial!==refreshId)return;
    if(home&&cloud&&snapshot.slot!==home.slot)throw Error('SESSION_CHANGED');
    if(home&&snapshot.revision<home.revision)return;
    const next=slots.map((slot,i)=>snapshot.states.find(s=>s.slot===slot)?.activity??(cloud?'unset':['work','read'][i]));
    await Scene.prepare(next).catch(()=>{throw Error('ASSET')});
    if(run!==epoch||serial!==refreshId)return;
    home=snapshot;
    if(waitingAck&&home.pending[0]?.id!==waitingAck)waitingAck=null;
    Shared.update(home);
    HomeWeather.set(home.weather?.weather??'rain',redraw);
    $('#forecast').textContent=weathers[home.weather?.weather??'rain'];
    if(!playing&&!locked)settle();
    inboxBadge();
    if(resident.open&&cloud&&selected!==me())profile(selected);
  }
  async function refresh(light=false) {
    if(!db||(cloud&&!db.signedIn()))return;
    const run=epoch;
    if(light&&home) {
      const v=await db.revision();
      if(run!==epoch||!home||v===home.revision)return;
    }
    const serial=++refreshId;
    await accept(await db.load(),run,serial);
  }
  async function poll(light) {
    if(!cloud||document.hidden||!primed||!home)return;
    try {await refresh(light);$('#house').textContent='我的小屋';}
    catch {if(home)$('#house').textContent='同步未完成';}
  }
  function onHide() {
    if(playing)finishAnimation(false);
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)onHide();
    else {redraw();poll(false);}
  });
  window.addEventListener('pagehide',onHide);
  window.addEventListener('pageshow',event=>{if(event.persisted)poll(false)});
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
      if(dialog.open)msg.textContent=describe(error);
      else notice(describe(error),6000);
    } finally {
      if(run===epoch){lock(false);settle();}
    }
  }
  function profile(i) {
    const r=record(i);
    $('#who').textContent=nameOf(i)+(r?'　'+stamp.format(new Date(r.updated_at))+' 更新':'');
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
    $('#edit').hidden=!edit;
    $('#mood').value=edit?r?.mood||'':'';
    $('#note').value=edit?r?.note||'':'';
    profile(i);Scene.portrait(i,$('.portrait'));
    select(desired()[i]);
    for(const btn of $('#activity').querySelectorAll('button'))btn.classList.toggle('related',!!list?.includes(btn.value));
    $('#together').hidden=cloud&&i===me();
    showRetryLabels();
    $('#together legend').textContent=cloud?'与对方互动':'由'+nameOf(i)+'发起';
    open(resident);
  }
  function saveState() {
    return runAction(resident,async run=>{
      if(selection==='unset') throw Error('CHOOSE');
      const values={activity:selection,mood:$('#mood').value.trim(),note:$('#note').value.trim()};
      if(shown[selected]!==selection)
        await Promise.all([Scene.prepare(shown.map((a,i)=>i===selected?selection:a)),Scene.load('walk')]).catch(()=>{throw Error('ASSET')});
      if(run!==epoch)return;
      const row=await db.setState(slots[selected],values,version,token(JSON.stringify([values,version])));
      if(run!==epoch)return;
      refreshId++;
      home.states=home.states.filter(s=>s.slot!==row.slot).concat(row);
      resident.close();
      if(shown[selected]!==selection)await animate(Motion.change(shown,selected,selection));
      if(run!==epoch)return;
      feedback.textContent=stateLabel(selection);
      if(cloud)await poll(false);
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
  $('#saveState').onclick=saveState;
  people.forEach((b,i)=>b.onclick=()=>openPerson(i));

  // Retain only the unresolved operation ID, scoped to this tab and member.
  // Reopening the panel or reloading must not turn a retry into another hug.
  function sendKey(kind) {
    return 'myhome:send:'+home.room_id+':'+home.slot+':'+kind;
  }
  function showRetryLabels() {
    for(const b of buttons) {
      const retry=cloud&&sessionStorage.getItem(sendKey(b.value));
      b.textContent=(retry?'重试':'')+actions[b.value];
    }
  }
  function progress(text) {
    sending.text=text;
    if(resident.open) {
      $('#together legend').textContent=text;
      feedback.textContent=text;
    } else notice(text,sendWaitMs);
  }
  resident.addEventListener('close',()=>{
    if(sending&&!resident.open)progress(sending.text);
  });

  async function prepareAndSend(before,leader,kind,run) {
    const controller=new AbortController();
    const job=sending={controller};
    const legend=$('#together legend'),oldTitle=legend.textContent;
    resident.querySelector('.close').disabled=false;
    const deadline=Date.now()+sendWaitMs;
    const timeout=setTimeout(()=>controller.abort(),sendWaitMs);
    const interrupted=new Promise((_,reject)=>{
      controller.signal.addEventListener('abort',()=>reject(Error('SEND_TIMEOUT')),{once:true});
    });
    let sendingRequest=false;
    try {
      progress('正在加载动作…');
      await Promise.race([Scene.prepareInteraction(before,leader,controller.signal),interrupted]);
      if(run!==epoch||!cloud)return;
      if(controller.signal.aborted||Date.now()>=deadline)throw Error('SEND_TIMEOUT');
      const key=sendKey(kind);
      const requestId=sessionStorage.getItem(key)||id();
      sessionStorage.setItem(key,requestId);
      sendingRequest=true;
      progress('正在发送'+actions[kind]+'…');
      const result=await Promise.race([db.send(kind,requestId,controller.signal),interrupted]);
      if(run!==epoch)return;
      if(!result?.id||result.kind!==kind)throw Error('UNCONFIRMED');
      sessionStorage.removeItem(key);
      showRetryLabels();
    } catch(error) {
      if(run!==epoch) return;
      if(!sendingRequest)throw Error(controller.signal.aborted||error.message==='SEND_TIMEOUT'?'SEND_ASSET_TIMEOUT':'ASSET');
      showRetryLabels();
      throw Object.assign(Error('SEND_UNCONFIRMED'),{kind});
    } finally {
      clearTimeout(timeout);
      controller.abort();
      if(sending===job) {
        sending=null;
        legend.textContent=oldTitle;
        feedback.textContent='';
        if(!resident.open){clearTimeout(tipTimer);hint.classList.add('quiet');inboxBadge();}
      }
    }
  }

  async function interaction(leader,kind,run,replay=false) {
    const before=shown.slice();
    if(replay)await Scene.prepareInteraction(before,leader).catch(()=>{throw Error('ASSET')});
    else await prepareAndSend(before,leader,kind,run);
    if(run!==epoch)return;
    resident.close();options.close();
    feedback.textContent=actions[kind];
    return animate(Motion.together(before,leader,kind),replay);
  }
  for (const b of buttons) b.onclick=()=>runAction(resident,
    run=>interaction(cloud?me():selected,b.value,run));

  function optionTitle(title){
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
  function showInbox(){
    if(!canOpen()||!home.pending.length)return;
    const event=home.pending[0],confirmOnly=waitingAck===event.id;
    optionTitle('来自对方的互动');
    paragraph(stamp.format(new Date(event.occurred_at))+'　'+actions[event.kind]+'\n还有 '+home.pending.length+' 条，按时间先后查看。');
    choice(confirmOnly?'重试确认':'播放'+actions[event.kind],()=>runAction(options,async run=>{
      if(event.clip_version!==event.kind+'-01'||!Object.hasOwn(actions,event.kind))throw Error('UNSUPPORTED_CLIP');
      await refresh();
      if(run!==epoch)return;
      if(home.pending[0]?.id!==event.id){options.close();throw Error('STALE');}
      const leader=slots.indexOf(event.slot);
      if(leader!==1-me())throw Error('STALE');
      shown=desired();
      if(!confirmOnly) {
        const done=await interaction(leader,event.kind,run,true);
        if(run!==epoch||!done)return;
        waitingAck=event.id;
      }
      options.close();
      try {
        await db.ack(event.id);
      } catch {throw Error('CONFIRM');}
      if(run!==epoch)return;
      waitingAck=null;home.pending=home.pending.filter(item=>item.id!==event.id);
      inboxBadge();await poll(false);
    }),'primary wide');
    open(options);
  }
  pending.onclick=showInbox;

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
        HomeWeather.set(saved.weather,redraw);
        $('#forecast').textContent=weathers[saved.weather];
        options.close();redraw();
        if(cloud)await poll(false);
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
    paragraph('点窗户换天气，点家具安排活动。点墙上的留言板、相框、日历或冰箱便签，查看和添加内容。');
    if(cloud){
      choice('立即同步',()=>runAction(options,async run=>{
        await refresh();
        if(run===epoch){options.close();notice('已更新小屋');$('#house').textContent='我的小屋';}
      }));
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
  async function enter(){
    const run=epoch;
    await Promise.all([Scene.load('room','pose'),refresh()]);
    if(run!==epoch||!home)return;
    primed=true;entry.hidden=true;
    root.hidden=false;$('#house').textContent='我的小屋';
    lock(false);settle();
    Scene.render(performance.now(),Motion.rest(shown));
    if(!home.pending.length)notice(cloud?'点自己设置状态，点对方互动':'轻点小人或家具，探索小屋',4800);
    else {hint.classList.add('quiet');inboxBadge();}
    clearInterval(timer);
    if(cloud)timer=setInterval(()=>poll(true),30000);
  }
  function showLogin(){
    resetForm();
    entry.hidden=false;
    $('#entryMessage').textContent='请用已绑定的邮箱和密码登录。';
  }
  function retryEntry(err) {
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
    $('#email').closest('label').hidden=false;$('#email').required=true;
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

