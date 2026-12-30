'use strict';
// Build with node tests/pwa-assets.cjs --write. The shell is required, the
// public sprites below it are cached only when used or requested at idle.
// BEGIN PUBLIC
const files = {
  "index.html": "6CqRHyLV8XX5kVK4yfpY/i//MgFFu30xfFp1sUq4V3w=",
  "manifest.webmanifest": "3m9XSOFx3EMQUO4r1TZ+o4kF2yCOHaEbuxm/3B3cZFQ=",
  "install.js": "WVII3PBY28Z8Jz5WvwBGJlgaTafRJHzsYUe2SanWdxo=",
  "motion.js": "a+NLMNM4pk3GKn0zVp4NB2SfVNxF1aw4NAJK09XNMzw=",
  "scene.js": "oIrQAeRoL32aQR5asDq85H1eQ9kaydMhZcscfPoyQuA=",
  "room.js": "o99fCAZ5ZcUzlJcBhyULgsl1wHeAMQmKt5OFWpwTo6c=",
  "extra-atlas.js": "Hw7rMKBdoVYUnqM3NnqwS/JL6OOJKTCPUIK6F9nFioQ=",
  "pair-atlas.js": "Qojz/GZctp4b0MiFIW4P0NnI3W1MHFDEumi6tyY+pSo=",
  "data.js": "YXf8vgg+MP9IMXQWveT4bN5JkPdjYz2NsYhI0zTXMPY=",
  "weather.js": "IlDEmLXh/boLPmW3eYDf7DuRG8sx4TpRUcztPHQ8nyo=",
  "shared.js": "/Bfys2TnN9lORcvqyC4Y/ZjYj2i+DT3FqGRFnFNOOEo=",
  "room.css": "e/sPe0mwP3glD/GVjIKf7pnMpsMDkhPgQ4wHhrZLz7M=",
  "shared.css": "ZSJSWPT1b2jH0N/0KTbeCP0Jkf0rILOaXBUw8bR3/zQ=",
  "lights.js": "Wtn8bMV5e9l4aH0c5b/UJK6pYI07Bzw/c0J0N4F8spY=",
  "queue.js": "9zzD9ddrZS2/pMwCYrYQAh39pghLA3py47YIf7PUBKE=",
  "festival.js": "udTyEEI3y/rZMmF7kbrR9ZuiFqUIYyLGS9BIYm5fNqE=",
  "warm.js": "KTYC1jn/6hWe/3DB4N9Pq/QaMXUrQ/ELL6TUudwyWCU=",
  "moments.js": "AEt/55uSGZ6HHAPzIWCUIOIuqnIXXjqnymZiT6ujmlk=",
  "art/room.webp": "Q9UtXqQsZOrthUCuKqKDCyT2H9t95HRUi9KYwReNZDM=",
  "art/sky.webp": "dBTgFyqnBxAIkU1sUb+45S0cBi75twL+GDMalkebbhA=",
  "art/boba.webp": "lKfGVCLJbzcfuthvg6uV4WCcpBM/2YCfrjDgnnYspuY=",
  "icons/home-180.png": "UvvOY1Lt7FFWHb4SXKN/IdIQPBF5BkImBxFVvyuAs1o=",
  "icons/home-192.png": "7SJz9r50Fka0jn97n/AsDYIwRg9aTRXrgZptmEnHIpk=",
  "icons/home-512.png": "nu1aIyJen5eEBOVv9185kxUgNyoj0U4CPyQCi+4PjNY="
};
const lazy = {
  "art/heads.webp": "bipVPN/7Fz1BboXekL7N/2oLEEzVjon7/4aiql/CRxM=",
  "art/walk.webp": "tD8CIMVVPuZkLqPfzMGWjG123Ael1tpIPMfUmcdvO1g=",
  "art/duo.webp": "UjUaNI5d8heMB0QmsWiHu54ieRq9AqYySjJMzC64Fvk=",
  "art/bed.webp": "B3FLNXkqELBTCukqin7h8QA+JCnDIPD1KcspEJDBreE=",
  "art/sofa.webp": "5jpGf8xvcmGnkUJYplTaQC4iVPx+dIHsIS/qubT/A1M=",
  "art/desk.webp": "n1ZHZNh6l0q9+IN9mzmNeZbtuGf/k6peiPP4rTLFIYE=",
  "art/table.webp": "MNJnHGgNgtb5rk6mBRGKcvZk4qYGpJpVSvcDNdkpz1A=",
  "art/sleep.webp": "2PF6qiNJyiL3XTnEOPlEhmZS5S5vBFT+cvjWSu/nJTc=",
  "art/floor.webp": "TlmdtW9ujxXzz9N1PaRlWgprr+c/NHUuJYrc98y59tc=",
  "art/standing.webp": "mV82eVNYtgRq7PM3DmDedR56lFiZk1kDPYcj2m4I/Ig=",
  "art/visitor.webp": "0tT5QdVpUd3mutKO4afJnO8lS+VnbTh7tOfQWseDbkA=",
  "art/study0.webp": "ZpnrPxmLatzQrQ1V/lrHAGA0teIxiov/n6aVAQYX/ok=",
  "art/study1.webp": "TTcJXIZegJoWENc+jg/CQqjt66feKGUTob8EfICj5cQ=",
  "art/slack0.webp": "i0tMhlzRVvw8knAX6+f0kkV3o1PqQzvewKwigk2H91U=",
  "art/slack1.webp": "SvigkXON0Q9g3vViAO15g082Cdas6JAGBnhRYE8lfiA=",
  "art/tv0.webp": "QZwfvu3g/yVWLQwEjE9pRqxSNVeH0d6NkuDD3Rdwq68=",
  "art/tv1.webp": "EKLWVAL6pE2IQdD6UzzffW4nxydmKRhAiE1QY532SGc=",
  "art/phone0.webp": "FwbA/WoDqLOyMZvkm220WFJoKznBNGfbWUFJElvEq04=",
  "art/phone1.webp": "i6U58EPgtPNA59oQ3mfcy/AbQu6QycgzWM7eyP5eyJo=",
  "art/daydream0.webp": "A23qLyc0FH8bv9EMABMOt+cfjhYnjITfxBRYjCbFCvY=",
  "art/daydream1.webp": "dXNdCh5RbDJ34DIRbPs3yKJ5qDlyl/jg8vJ38MMi734=",
  "art/eat0.webp": "O744yqTCFWtXiWCeldokgy35Mo/mzVdfpqDewT60XyY=",
  "art/eat1.webp": "ieI1tglt/6tfGYhu/Fl9+aAnrv03neBP+ltbRR6/Nlc=",
  "art/coffee0.webp": "0wS2aFBquYFk7MnWvDyp13G9bc2GEGsy5OiQob1ow3E=",
  "art/coffee1.webp": "mhaTyAtDBqadpKvss/dbtqGeG8OWjpNcOSuOrICbPSA=",
  "art/sad0.webp": "RC1SZLaY9boJZ5NQI4njngfFhjgFcXq+rua2fynyCDU=",
  "art/sad1.webp": "i+WUp0ZobPIuo1DVlZboYl3r8yFtQSQa0zJyVyskvDE=",
  "art/miss0.webp": "8wAM5t+gpaQU4Uf9eMiVhcyOBdWHNfxeaoZ9FAaT/FE=",
  "art/miss1.webp": "hbizSELTSJws9cMBo6OagnvPRW0kVdsoydu6UaHqbyU=",
  "art/work0.webp": "4H9t/uIqNjV8jwJg3f4k+QtrLPBgJBACnYhQunKkPwU=",
  "art/work1.webp": "9FilfEQ4T3VWJo5dFJY42J4Wu5VLJit5RhbPBLPhx9I=",
  "art/read0.webp": "6gtG1dlAA0bfiLBSLvSNmXdXfwtbyJZOFyGUIVF2vA0=",
  "art/read1.webp": "IiNxliNYzgGiAdmRi9fU48x9mI444/PYr3/arXp+Kmo=",
  "art/play0.webp": "eh0eYvDL3njoxIzi0xXAUhQhNeb5hn5IeIIj59gx4zk=",
  "art/play1.webp": "J2qpZwnPrg5KcgmxnX+j1tDX9fKmZgFo6EZVbMga90E=",
  "cover.webp": "C3NOsaE+zRElIlquLzBx0MjQe0Pl1voSb+nxE/GzVz8="
};
// END PUBLIC

const base=self.registration.scope;
const cacheName='myhome-public:'+base;
const resources=new Map();
for(const [path,digest] of Object.entries({...files,...lazy})) {
  const url=new URL(path,base).href;
  resources.set(url,{url,key:url+'?rev='+encodeURIComponent(digest),
    integrity:'sha256-'+digest, lazy:Object.hasOwn(lazy,path)});
}
const inFlight=new Map();

async function verified(item,initial,signal) {
  const options={
    cache:initial?'force-cache':'no-cache',
    credentials:'omit',redirect:'error',integrity:item.integrity,signal
  };
  // A newly installed page may already have these assets in the HTTP cache.
  // A stale HTTP response fails SRI, so retry with revalidation before giving up.
  let response;
  try {
    response=await fetch(item.url,options);
  } catch(error) {
    if(!initial||!navigator.onLine||signal?.aborted) throw error;
    response=await fetch(item.url,{...options,cache:'no-cache'});
  }
  if(!response.ok) throw Error('公开资源获取失败');
  return response;
}

// An idle warm-up and an immediate tap can request one sheet together. State
// stays in the active worker, so tabs share one verified request per revision.
async function asset(item,initial=false) {
  const cache=await caches.open(cacheName);
  const saved=await cache.match(item.key);
  if(saved) return saved;
  let pending=inFlight.get(item.key);
  if(!pending) {
    // Release a stalled lazy fetch before a later user retry can join it.
    // Installation retains its original lifecycle and is never cut short here.
    const controller=item.lazy?new AbortController():null;
    const timer=controller&&setTimeout(()=>controller.abort(),10000);
    pending=(async()=>{
      const response=await verified(item,initial,controller?.signal);
      try {
        await cache.put(item.key,response.clone());
      } catch(error) {
        // A quota failure must not make a downloaded sprite unusable.
        if(!item.lazy) throw error;
      }
      return response;
    })().finally(()=>{clearTimeout(timer);inFlight.delete(item.key);});
    inFlight.set(item.key,pending);
  }
  return (await pending).clone();
}

self.addEventListener('install',event=>{
  // Do not skip waiting. Keep the old app and cache usable until all tabs close.
  const shell=[...resources.values()].filter(item=>!item.lazy);
  event.waitUntil(Promise.all(shell.map(item=>asset(item,!self.registration.active))));
});
self.addEventListener('activate',event=>{
  const keep=new Set([...resources.values()].map(item=>item.key));
  event.waitUntil(caches.open(cacheName).then(async cache=>{
    const obsolete=(await cache.keys()).filter(r=>!keep.has(r.url));
    await Promise.all(obsolete.map(r=>cache.delete(r)));
  }));
});

self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||req.headers.has('Authorization')||req.headers.has('Range'))return;
  let url=req.url;
  if(req.mode==='navigate'&&[base,base+'?mode=cloud',base+'index.html?mode=cloud'].includes(url)) {
    url=base+'index.html';
  }
  const item=resources.get(url);
  if(!item)return;
  event.respondWith(asset(item));
});

// A first visit is not controlled until reopening. Reuse the browser's HTTP
// cache to seed sprites for the next visit without taking control mid-session.
self.addEventListener('message',event=>{
  const {type,name}=event.data||{};
  if(type!=='warm' || typeof name!=='string'||!/^[a-z0-9-]+$/.test(name)) return;
  const item=resources.get(new URL('art/'+name+'.webp',base).href);
  if(!item?.lazy)return;
  event.waitUntil(asset(item,true).then(()=>event.ports[0]?.postMessage(true),
    ()=>event.ports[0]?.postMessage(false)));
});
