// This list is fetched on demand. No persisted copy of a private timeline.
window.Today = (() => {
  const panel=document.getElementById('timeline');
  const list=panel.querySelector('.moments');
  const clock=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  let generation=0, dayTimer;
  function clear(){
    generation++;
    clearTimeout(dayTimer);
    list.replaceChildren();
    if(panel.open)panel.close();
  }
  panel.querySelector('button').onclick=clear;
  panel.addEventListener('close',()=>{if(!panel.open)clear()});
  function open(slot,person,labels,fetchToday) {
    const ticket=++generation;
    let request=0;
    panel.querySelector('strong').textContent=person+'的今日状态';
    async function load(){
      const day=Shared.beijingDate(),seq=++request;
      const current=()=>ticket===generation&&seq===request&&day===Shared.beijingDate();
      clearTimeout(dayTimer);
      dayTimer=setTimeout(()=>{if(ticket===generation)load()},86400000-(Date.now()+28800000)%86400000+25);
      list.textContent='正在查看今天的记录…';
      try {
        const rows=await fetchToday();
        if(!current())return;
        list.replaceChildren();
        for(const row of rows) {
          const when=new Date(row.updated_at);
          if(row.slot!==slot||Shared.beijingDate(when)!==day)continue;
          const card=document.createElement('article');
          const time=document.createElement('time'),title=document.createElement('b');
          time.dateTime=when.toISOString();time.textContent=clock.format(when);
          title.textContent=labels[row.activity];
          card.append(time,title);
          for(const text of [row.mood,row.note]){
            if(!text)continue;
            const part=document.createElement('p');
            part.textContent=text;card.append(part);
          }
          list.append(card);
        }
        if(!list.childElementCount)list.textContent='今天还没有保存过状态。';
      }catch {
        if(current())list.textContent='暂时无法读取，收起后可重新查看。';
      }
    }
    const wake=()=>{if(!document.hidden&&panel.open&&ticket===generation)load()};
    document.addEventListener('visibilitychange',wake);
    panel.addEventListener('close',()=>document.removeEventListener('visibilitychange',wake),{once:true});
    panel.showModal();
    load();
  }
  return {open,clear};
})();
