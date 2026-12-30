// The outbox is deliberately page-local. One member, one ordered stream,
// one in-flight request. Neither a poll nor reconnecting can resume a failure.
(() => {
  'use strict';
  function create({db,slot,timeout,changed,confirmed,refresh,online=()=>navigator.onLine}) {
    const jobs=[];
    let alive=true,phase='idle',control=null,generation=0;
    function publish(next) {
      phase=next;
      if(alive)changed();
    }
    function preview() {
      for(let i=jobs.length-1;i>=0;i--) {
        const job=jobs[i];
        if(job.type==='state'&&!job.review) {
          return {...job.values,slot,version:job.version+1,pending:true};
        }
      }
    }
    // Keep an absolute prediction, not a list of increments. A sync can see
    // an already committed hug before its HTTP response reaches this tab.
    function previewBed(){
      for(let i=jobs.length-1;i>=0;i--){
        const job=jobs[i];
        if(!job.review&&job.bedPose)return job.bedPose;
      }
    }
    function enqueue(job) {
      if(!alive)return;
      // An older request can conflict while the next animation is loading.
      // The new draft depends on that request even if it joined us later.
      if(job.type==='state'&&jobs.some(item=>item.review))job.review=true;
      jobs.push(job);
      if(phase==='idle')pump();
      else changed();
    }
    async function submit(job,controller) {
      const {signal}=controller;
      const cancelled=new Promise((_,reject)=>{
        signal.addEventListener('abort',()=>reject(Error('TIMEOUT')),{once:true});
      });
      const timer=setTimeout(()=>controller.abort(),timeout);
      try{
        const response=job.type==='state'
          ? db.setState(slot,job.values,job.version,job.id,signal)
          : db.send(job.kind,job.id,signal);
        const row=await Promise.race([response,cancelled]);
        if(job.type==='state'){
          if(row?.slot!==slot||row.version!==job.version+1||!row.updated_at||
             !['activity','mood','note'].every(k=>row[k]===job.values[k])) throw Error('UNCONFIRMED');
        }else if(!row?.id||row.kind!==job.kind||row.slot!==slot)throw Error('UNCONFIRMED');
        return row;
      }finally{clearTimeout(timer);}
    }
    async function review() {
      const turn=++generation;
      // A later edit was composed against this proposed state. Do not
      // silently rebase it on a different device's version.
      for(const item of jobs)if(item.type==='state')item.review=true;
      publish('checking');
      let ok=false;
      try{ok=await refresh();}catch{}
      if(alive&&generation===turn)publish(ok?'conflict':'checkFailed');
    }
    async function pump() {
      if(!alive||control)return;
      const job=jobs[0];
      if(!job)return publish('idle');
      if(job.review)return review();
      if(!online())return publish('retry');
      const attempt=control=new AbortController();
      publish('sending');
      let row;
      try{
        row=await submit(job,attempt);
      }catch(error){
        if(!alive||control!==attempt)return;
        control=null;
        if(job.type==='state'&&error.message==='VERSION_CONFLICT')return review();
        if(error.message==='PARTNER_NOT_BOUND'||error.message==='REQUEST_MISMATCH'){
          job.reason=error.message;
          return publish('rejected');
        }
        return publish('retry');
      }
      if(!alive||control!==attempt)return;
      control=null;
      jobs.shift();
      confirmed(job,row);
      pump();
    }
    function retry() {
      if(!alive)return;
      if(phase==='retry')pump();
      else if(phase==='checkFailed')review();
    }
    function decide(keep,version) {
      if(!alive||!(phase==='conflict'||phase==='rejected'))return;
      if(!keep)jobs.shift();
      else if(phase==='conflict') {
        jobs[0].version=version;
        delete jobs[0].review;
      }else return;
      pump();
    }
    function clear(){
      alive=false;
      generation++;
      control?.abort();
      control=null;jobs.length=0;
    }
    return {enqueue,retry,decide,clear,preview,previewBed,
      get phase(){return phase;},get count(){return jobs.length;},
      get head(){return jobs[0];},
      has:id=>jobs.some(job=>job.id===id),
      get reviewing(){return jobs.some(job=>job.review)}};
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={create};
  else window.HomeQueue={create};
})();
