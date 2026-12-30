// The wall, fridge, frame and calendar share the room's 940 × 1672 drawing space.
(() => {
  'use strict';
  const spots = {
    board: ['留言板', 586, 200, 209, 256],
    frame: ['共同相框', 795, 265, 131, 132],
    fridge: ['冰箱便签', 811, 725, 125, 180],
    calendar: ['纪念日', 795, 397, 131, 115]
  };
  const zone = 'Asia/Shanghai';
  const dayFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const stamp = new Intl.DateTimeFormat('zh-CN', {
    timeZone: zone, year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  function beijingDate(now = new Date()) {
    const parts = Object.fromEntries(dayFormat.formatToParts(now).map(p => [p.type,p.value]));
    return [parts.year,parts.month,parts.day].join('-');
  }
  function validDate(date) {
    const t = Date.parse(date + 'T00:00:00Z');
    return Number.isFinite(t) && new Date(t).toISOString().slice(0,10) === date;
  }
  function countdown(date, yearly, today = beijingDate()) {
    if (!validDate(date) || !validDate(today)) throw new RangeError('日期无效');
    let target = date;
    if (yearly && date < today) {
      // Work in calendar dates. A leap-day anniversary skips non-leap years.
      let year = Number(today.slice(0,4));
      do {
        target = String(year++).padStart(4, '0') + date.slice(4);
      } while (target < today || !validDate(target));
    }
    const days = (Date.parse(target) - Date.parse(today)) / 86400000;
    return {target, days, label: days === 0 ? '就是今天' : days < 0 ? '已过 ' + (-days) + ' 天' : '还有 ' + days + ' 天'};
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {beijingDate, countdown};
    return;
  }
  const elt = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  function button(title, handler, cls) {
    const b = elt('button', cls, title);
    b.type = 'button';
    b.addEventListener('click', handler);
    return b;
  }
  function imageFrom(blob) {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    return img.decode().then(() => img).finally(() => URL.revokeObjectURL(url));
  }
  async function jpeg(image, edge, quality) {
    const canvas = document.createElement('canvas');
    try {
      const scale = Math.min(1, edge / Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const ctx = canvas.getContext('2d', {alpha:false});
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const file = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',quality));
      if (!file || file.type !== 'image/jpeg') throw new Error('JPEG 编码失败');
      return file;
    } finally {
      canvas.width = canvas.height = 0;
    }
  }
  async function preparePhoto(file) {
    // Browser image decoding applies EXIF orientation. Re-encode pixels only.
    const source = await imageFrom(file);
    const main = await jpeg(source,2048,.88);
    for (let width = 384; width >= 24; width /= 2) {
      const thumb = await jpeg(source,width,.82);
      if (thumb.size <= 100000) return {main,thumb};
    }
    throw new Error('缩略图生成失败');
  }

  let api, home, panel, viewer, screen, epoch = 0;
  const thumbs = new Map();
  let wallPhotos = [], wallTexts = [], currentFrame = null;
  function thumb(id) {
    if (!thumbs.has(id)) {
      const record = {};
      record.ready = api.readPhoto(id,'thumb').then(imageFrom).then(img => {
        if (thumbs.get(id) === record) {
          record.img = img;
          api.redraw();
        }
        return img;
      }).catch(error => {
        if (thumbs.get(id) === record) thumbs.delete(id);
        throw error;
      });
      thumbs.set(id,record);
    }
    return thumbs.get(id).ready;
  }
  function pinned() {
    return new Set([...wallPhotos,currentFrame].filter(Boolean));
  }
  function prune() {
    const keep = pinned();
    for (const id of thumbs.keys()) if (!keep.has(id)) thumbs.delete(id);
  }

  // Crop only inside each small print. The viewer always shows the full photo.
  function paintPhoto(ctx, id, x, y, w, h, skewY, skewX) {
    const img = thumbs.get(id)?.img;
    if (!img) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.transform(1,skewY,skewX,1,0,0);
    const scale = Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const sw=w/scale, sh=h/scale;
    ctx.drawImage(img, (img.naturalWidth-sw)/2, (img.naturalHeight-sh)/2, sw,sh,0,0,w,h);
    ctx.restore();
  }
  function paper(ctx, body, x, y, background) {
    if (!body) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.transform(1,.17,-.13,1,0,0);
    ctx.fillStyle = background;
    ctx.fillRect(0,0,35,26);
    ctx.fillStyle='#613622';
    ctx.font='bold 11px sans-serif';
    const chars = Array.from(body.replace(/\s+/g,' '));
    ctx.fillText(chars.slice(0,3).join(''),1,11,33);
    ctx.fillText(chars.slice(3,chars.length>6?5:6).join('')+(chars.length>6?'…':''),1,23,33);
    ctx.restore();
  }
  function draw(ctx) {
    if (!home) return;
    paintPhoto(ctx,wallPhotos[0],646,238,40,40,.17,-.14);
    paintPhoto(ctx,wallPhotos[1],704,251,40,40,.17,-.14);
    paintPhoto(ctx,currentFrame,821,286,80,84,.22,0);
    paper(ctx,wallTexts[0],616,312,'#ffa7a0');
    paper(ctx,wallTexts[1],672,325,'#bfc3db');
    const latest = home.posts[0];
    if (latest?.body) paper(ctx,latest.body,850,811,'#ffdc77');
    else if (latest?.photo_id) paintPhoto(ctx,latest.photo_id,850,810,35,34,.17,-.14);
  }

  function update(snapshot) {
    if (!snapshot) return clear();
    if (home && (snapshot.room_id !== home.room_id || snapshot.slot !== home.slot)) clear();
    home=snapshot;
    wallPhotos = home.posts.filter(p=>p.photo_id).slice(0,2).map(p=>p.photo_id);
    wallTexts = home.posts.filter(p=>p.body).slice(0,2).map(p=>p.body);
    currentFrame = home.frame?.photo_id || null;
    if (!screen) prune();
    for (const id of pinned()) thumb(id).catch(()=>{}); // Report failed downloads in the open sheet.
    if (screen) showRecords(screen);
    api.redraw();
  }
  function dismiss() {
    if (!screen) return;
    screen.observer?.disconnect();
    if (screen.onDay) {
      clearTimeout(screen.midnight);
      document.removeEventListener('visibilitychange',screen.onDay);
    }
    screen = null;
    viewer.close();
    viewer.replaceChildren();
    panel.close();
    panel.replaceChildren();
    prune();
  }
  function clear() {
    epoch++;
    dismiss();
    closePhoto();
    home=null;
    thumbs.clear();
    wallPhotos=[]; wallTexts=[]; currentFrame=null;
    api.redraw();
  }
  function closeOnBackdrop(dialog,close) {
    dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
    dialog.addEventListener('click',event=>{
      if(event.target!==dialog) return;
      const r=dialog.getBoundingClientRect();
      if(event.clientX<r.left||event.clientY<r.top||event.clientX>r.right||event.clientY>r.bottom) close();
    });
  }
  function init(adapter) {
    api=adapter;
    const root=document.querySelector('.home');
    const scene=root.querySelector('.scene');
    for (const [key,[name,x,y,w,h]] of Object.entries(spots)) {
      const spot=button('',()=>open(key),'shared-spot');
      spot.dataset.surface=key;
      spot.setAttribute('aria-label',name);
      spot.setAttribute('aria-haspopup','dialog');
      Object.assign(spot.style,{left:x/940*100+'%',top:y/1672*100+'%',width:w/940*100+'%',height:h/1672*100+'%'});
      scene.append(spot);
    }
    panel=elt('dialog','shared-sheet');
    panel.setAttribute('aria-labelledby','shared-heading');
    viewer=elt('dialog','shared-viewer');
    viewer.setAttribute('aria-label','查看照片');
    root.append(panel,viewer);
    closeOnBackdrop(panel,dismiss);
    closeOnBackdrop(viewer,closePhoto);
  }
  function closePhoto() {
    viewer.close();
    viewer.replaceChildren();
  }
  async function openPhoto(id) {
    const slot=elt('div','sh-large','正在打开照片…');
    viewer.replaceChildren(slot,button('收起照片',closePhoto,'sh-back'));
    viewer.showModal();
    try {
      const img=await imageFrom(await api.readPhoto(id,'main'));
      if (!slot.isConnected) return;
      img.alt='共同照片';
      slot.replaceChildren(img);
    } catch {
      if (slot.isConnected) slot.textContent='照片加载失败，请稍后再试。';
    }
  }

  function placeImage(container,image) {
    const tile=elt('canvas');
    tile.width=image.naturalWidth;
    tile.height=image.naturalHeight;
    tile.getContext('2d').drawImage(image,0,0);
    container.replaceChildren(tile);
  }
  async function renderThumb(b) {
    try {
      const image=await thumb(b.dataset.photo);
      if (b.isConnected) placeImage(b,image);
    } catch {
      if (b.isConnected) b.textContent='缩略图加载失败，点开查看大图';
    }
  }
  function notePhoto(container,id){
    const b=button('正在展开照片…',()=>openPhoto(id),'sh-photo');
    b.dataset.photo=id;
    b.setAttribute('aria-label','查看纸条照片');
    container.replaceChildren(b);
    renderThumb(b);
  }
  function tile(s,id) {
    const b=button('加载缩略图…',()=>openPhoto(id),'sh-photo');
    b.dataset.photo=id;
    b.setAttribute('aria-label','查看大图');
    s.observer.observe(b);
    return b;
  }
  function open(surface) {
    if (!home || !api.canOpen() || screen) return;
    const heading=elt('strong','',surface==='calendar'?'纪念日与生日':spots[surface][0]);
    heading.id='shared-heading';
    const header=elt('header');
    header.append(heading,button('收起',dismiss,'close'));
    const status=elt('p','sh-status');
    status.setAttribute('role','status');
    const feed=elt('div','sh-feed');
    const form=elt('form','sh-form');
    const s=screen={surface,feed,form,status,full:false,busy:false,preparing:false};
    s.observer=new IntersectionObserver(entries=>{
      for(const entry of entries) {
        if(!entry.isIntersecting || !entry.target.isConnected || screen!==s) continue;
        s.observer.unobserve(entry.target);
        renderThumb(entry.target);
      }
    },{root:feed});
    if (surface==='frame') form.append(elt('p','sh-sub','从留言照片里选一张挂到墙上。'));
    else if (surface==='calendar') calendarForm(s);
    else postForm(s);
    panel.replaceChildren(header,form,status,feed);
    panel.showModal();
    showRecords(s);
    if (surface==='calendar') {
      // Wake-up and midnight are separate: suspended tabs may skip timers.
      const refreshDay=()=>{
        if (screen!==s) return;
        if (s.today!==beijingDate()) {showRecords(s);s.refreshCalendar();}
        const now=Date.now();
        clearTimeout(s.midnight);
        s.midnight=setTimeout(refreshDay,86400000-(now+8*3600000)%86400000+100);
      };
      s.onDay=refreshDay;
      document.addEventListener('visibilitychange',refreshDay);
      refreshDay();
    }
  }
  function showRecords(s) {
    const {feed,surface}=s;
    const top=feed.scrollTop;
    s.observer.disconnect();
    feed.replaceChildren();
    if (surface==='calendar') {
      s.today=beijingDate();
      for (const item of home.anniversaries) {
        const birthday=item.kind==='birthday'&&item.lunar;
        const target=birthday?(item.yearly?Lunar.next(birthday,s.today):Lunar.solar(birthday)):item.local_date;
        const info=target?countdown(target,!birthday&&item.yearly,s.today):null;
        const row=elt('article','sh-date');
        const label=elt('div');
        const kind=item.kind==='birthday'?'生日':'纪念日';
        label.append(elt('span','sh-kind',kind),elt('b','',item.title));
        if(birthday)label.append(elt('small','sh-original','农历 '+birthday.year+'年'+Lunar.label(birthday)));
        const when=info?info.target+(item.yearly?'　每年':''):'截至农历 '+Lunar.max+' 年无同日';
        label.append(elt('small','',when));
        row.append(label,elt('b','sh-days',info?info.label:'超出范围'));
        feed.append(row);
      }
      if (!feed.childElementCount) feed.append(elt('p','sh-empty','还没有纪念日或生日。'));
    } else if (surface==='frame') {
      const current=elt('article','sh-current');
      if (currentFrame) current.append(tile(s,currentFrame),elt('small','','当前相框'));
      else current.append(elt('p','sh-empty','还没选照片，先在留言板贴一张吧。'));
      feed.append(current);
      const grid=elt('div','sh-grid');
      const version=home.frame?.version ?? 0;
      for (const post of home.posts) {
        const id=post.photo_id;
        if (!id || id===currentFrame) continue;
        const item=elt('div');
        const pick=button('放进相框',()=>{
          commit(s, 'frame:'+id+':'+version, token=>api.setFrame(id,version,token),'已更新共同相框');
        },'sh-pick');
        pick.disabled=s.busy;
        item.append(tile(s,id),pick);
        grid.append(item);
      }
      feed.append(grid);
    } else {
      const fridge=surface==='fridge'&&!s.full;
      for(const post of fridge?home.posts.slice(0,1):home.posts) {
        const card=elt('article','sh-post');
        const author=post.slot===home.slot?'我':'对方';
        const info=elt('small','',author+'　'+stamp.format(new Date(post.created_at)));
        card.append(info);
        if(post.slot===home.slot&&post.note_seen>0){
          const tag=document.querySelector('#pawTemplate').content.firstElementChild.cloneNode(true);
          tag.classList.add('note-ack');
          tag.setAttribute('role','img');
          tag.setAttribute('aria-label','对方点了知道啦');
          tag.setAttribute('title','对方点了「知道啦」');
          info.append(tag);
        }
        if (post.body) card.append(elt('p','',post.body));
        if (post.photo_id) card.append(tile(s,post.photo_id));
        feed.append(card);
      }
      if (!feed.childElementCount) feed.append(elt('p','sh-empty','这里还没有留言。'));
      if (fridge && home.posts.length>1) {
        feed.append(button('查看全部留言',()=>{s.full=true;showRecords(s);},'sh-all'));
      }
    }
    feed.scrollTop=top;
  }

  function syncControls(s) {
    for (const control of s.form.elements) {
      control.disabled=s.busy || (s.preparing && control.type==='submit');
    }
    s.refreshCalendar?.();
    s.feed.querySelectorAll('.sh-pick').forEach(x=>x.disabled=s.busy);
  }
  async function commit(s,type,write,message) {
    if (screen!==s || s.busy || s.preparing) return;
    const session=epoch;
    s.busy=true;
    syncControls(s);
    s.status.textContent='正在保存…';
    try {
      if (s.attempt?.type!==type) s.attempt={type,token:crypto.randomUUID()};
      await write(s.attempt.token);
    } catch {
      if (screen===s) {
        s.busy=false;
        syncControls(s);
        s.status.textContent='保存未确认，请检查网络后重试。';
      }
      return;
    }
    if (session!==epoch) return;
    if (screen===s) dismiss();
    try {
      await api.refresh();
      if (session===epoch) api.notice(message);
    } catch {
      if (session===epoch) api.notice('保存成功，暂时无法刷新。');
    }
  }
  function submit(text) {
    const b=elt('button','sh-submit',text);
    b.type='submit';
    return b;
  }
  function postForm(s) {
    const text=elt('textarea');
    text.rows=2;
    text.placeholder='写给对方的话';
    text.setAttribute('aria-label','留言内容');
    const upload=elt('input');
    upload.type='file';
    upload.accept='image/*';
    upload.hidden=true;
    const choose=button('选一张照片',()=>upload.click(),'sh-add');
    const preview=elt('div','sh-preview');
    const controls=elt('div','sh-actions');
    controls.append(choose,submit('发留言'));
    s.form.append(text,upload,preview,controls);
    let selection=0, photo=null;
    function unsaved() {
      s.attempt=null;
      if (!s.preparing) s.status.textContent='';
    }
    text.addEventListener('input',unsaved);
    function remove() {
      selection++;
      s.preparing=false;
      photo=null;
      upload.value='';
      preview.replaceChildren();
      choose.textContent='选一张照片';
      unsaved();
      syncControls(s);
    }
    upload.addEventListener('change',async()=>{
      const file=upload.files[0];
      if(!file) return;
      remove();
      const index=selection;
      s.preparing=true;
      syncControls(s);
      s.status.textContent='正在处理照片…';
      try {
        const result=await preparePhoto(file);
        const image=await imageFrom(result.thumb);
        if(screen!==s || index!==selection) return;
        photo=result;
        placeImage(preview,image);
        preview.append(button('移除照片',remove,'sh-remove'));
        choose.textContent='换一张';
        s.status.textContent='';
      } catch {
        if(screen!==s || index!==selection) return;
        s.status.textContent='无法生成照片和缩略图，请换一张可读取的图片。';
      } finally {
        if(screen===s && index===selection) {
          s.preparing=false;
          syncControls(s);
        }
      }
    });
    s.form.addEventListener('submit',event=>{
      event.preventDefault();
      if(!text.value.trim()&&!photo) {
        s.status.textContent='请写下留言或选一张照片。';
        return;
      }
      commit(s,'post',token=>api.publishPost(text.value,photo,token),'已贴到留言板');
    });
  }
  function calendarForm(s) {
    function switcher(name,legend,options){
      const group=elt('fieldset','sh-kinds');
      group.append(elt('legend','sr',legend));
      for(const [value,caption] of options){
        const label=elt('label'),radio=elt('input');
        radio.type='radio';radio.name=name;radio.value=value;
        radio.checked=value===options[0][0];
        label.append(radio,elt('span','',caption));group.append(label);
      }
      return group;
    }
    const kind=switcher('kind','日期类型',[['anniversary','纪念日'],['birthday','生日']]);
    const mode=switcher('calendarMode','生日历法',[['solar','公历'],['lunar','农历']]);
    mode.classList.add('sh-mode');
    const title=elt('input'),date=elt('input'),repeat=elt('select');
    title.required=true;date.type='date';date.required=true;repeat.required=true;
    repeat.setAttribute('aria-label','重复方式');
    repeat.append(new Option('重复方式',''),new Option('一次','once'),new Option('按年','yearly'));
    const line=elt('div','sh-date-inputs');
    line.append(date,repeat);
    const info=elt('small','sh-calendar-hint'),lunarRow=elt('div','sh-lunar');
    info.setAttribute('aria-live','polite');
    const year=elt('select'),month=elt('select'),day=elt('select');
    year.setAttribute('aria-label','农历年');month.setAttribute('aria-label','农历月');day.setAttribute('aria-label','农历日');
    const add=submit('');
    s.form.append(kind,title,line,info,add);
    const isBirthday=()=>s.form.elements.kind.value==='birthday';
    const isLunar=()=>isBirthday()&&mode.querySelector('input:checked').value==='lunar';
    const key=m=>(m.leap?'L':'')+m.month;
    function pick(){
      return {year:Number(year.value),month:Number(month.value.replace(/^L/,'')),day:Number(day.value),leap:month.value.startsWith('L')};
    }
    function fillDays(){
      const old=day.value;
      const current=Lunar.months(+year.value).find(m=>key(m)===month.value);
      day.replaceChildren(new Option('日期',''));
      if(current)for(let n=1;n<=current.days;n++)day.add(new Option(Lunar.dayNames[n-1],String(n)));
      if(current&&+old<=current.days)day.value=old;
    }
    function fillMonths(){
      const old=month.value;
      const all=Lunar.months(+year.value);
      month.replaceChildren(new Option('月份',''));
      for(const item of all)month.add(new Option(item.label,key(item)));
      if(all.some(m=>key(m)===old))month.value=old;
      fillDays();
    }
    function initialize(){
      if(year.options.length)return;
      year.add(new Option('年份',''));
      const current=Math.min(Lunar.max,Number(beijingDate().slice(0,4)));
      for(let i=current;i>=Lunar.first;i--)year.add(new Option(i+'年',String(i)));
      for(let i=current+1;i<=Lunar.max;i++)year.add(new Option(i+'年',String(i)));
      year.onchange=()=>{fillMonths();explain();};
      month.onchange=()=>{fillDays();explain();};
      day.onchange=explain;
      lunarRow.append(year,month,day);
      fillMonths();
    }
    function explain(){
      if(!isLunar()){info.textContent='按北京时间计算';return;}
      month.disabled=s.busy||!year.value;day.disabled=s.busy||!month.value;
      const fields=pick(),iso=Lunar.solar(fields);
      const yearly=repeat.value==='yearly';
      info.textContent=iso?'对应公历 '+iso:'可选农历 '+Lunar.first+'–'+Lunar.max+' 年';
      if(iso&&yearly){
        const next=Lunar.next(fields,beijingDate());
        info.textContent+=next?' · 下次 '+next:' · 查询范围内无下次';
      }
      if(yearly&&(fields.leap||fields.day===30)){
        info.append(elt('span','sh-exact','缺少相同农历月日的年份会跳过。'));
      }
    }
    function labels(){
      const birthday=isBirthday(),lunar=isLunar(),name=birthday?'生日':'纪念日';
      title.placeholder=name+'名称';title.setAttribute('aria-label',title.placeholder);
      date.setAttribute('aria-label',name+'日期');add.textContent='添加'+name;
      // Keep the original anniversary form and native Gregorian date picker intact.
      if(birthday){
        line.insertBefore(mode,repeat);
        mode.hidden=false;
      }else mode.remove();
      line.classList.toggle('sh-birthday',birthday);
      if(lunar){
        initialize();
        date.remove();line.after(lunarRow);
      }else{
        lunarRow.remove();
        if(birthday)line.after(date);
        else line.insertBefore(date,repeat);
      }
      explain();
    }
    kind.addEventListener('change',labels);
    mode.addEventListener('change',labels);
    repeat.addEventListener('change',explain);
    s.refreshCalendar=explain;
    labels();
    s.form.addEventListener('input',()=>{s.attempt=null;s.status.textContent='';});
    s.form.addEventListener('submit',event=>{
      event.preventDefault();
      const lunar=isLunar()?pick():null;
      const iso=lunar?Lunar.solar(lunar):date.value;
      if(!title.value.trim()||!iso||!validDate(iso)){
        s.status.textContent=lunar?'请选择完整的农历年月日。':'请填写名称和有效日期。';
        return;
      }
      const type=s.form.elements.kind.value;
      commit(s,'day',token=>api.saveAnniversary(title.value,iso,repeat.value==='yearly',token,type,lunar),
        type==='birthday'?'已添加生日':'已添加纪念日');
    });
  }
  window.Shared={init,update,clear,draw,beijingDate,notePhoto,closeNotePhoto:closePhoto};
})();
