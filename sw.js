'use strict';
// Build with node tests/pwa-assets.cjs --write. The shell is required, the
// public sprites and sounds are cached on demand or when requested at idle.
// BEGIN PUBLIC
const files = {
  "index.html": "cwT8jX2aBIu/2zaUIicFfTITZMqp9pbZsYjrdlE4AkY=",
  "manifest.webmanifest": "3m9XSOFx3EMQUO4r1TZ+o4kF2yCOHaEbuxm/3B3cZFQ=",
  "install.js": "WVII3PBY28Z8Jz5WvwBGJlgaTafRJHzsYUe2SanWdxo=",
  "motion.js": "a+NLMNM4pk3GKn0zVp4NB2SfVNxF1aw4NAJK09XNMzw=",
  "scene.js": "XbASHQUSELce6o4Ioe5Ggvn3GDCBMBrwPmfwALo5k6w=",
  "room.js": "TZoAlBWeQS52auh3Beuu/DPPvuBkEijt7o+DAphL6G8=",
  "extra-atlas.js": "Hw7rMKBdoVYUnqM3NnqwS/JL6OOJKTCPUIK6F9nFioQ=",
  "pair-atlas.js": "6GYM/PTXcHwwx4568JWuDxENLJDbs49wJBshBiCcxE4=",
  "data.js": "F1LfZvQs/RDSvCe9Pc7pq4xLfDDu2sfrdbDp0Lc6hoE=",
  "weather.js": "fwa73SqtKiCK5ev/hyT0IB+MH2NZ533RfOvEMROO3j4=",
  "shared.js": "O9yYY9FvIpyL8Crv5JofIY3ZhfXDg99ABYiYymZ85so=",
  "room.css": "HM4adWjqf3kjGoYVeVCDhGo60BRj1tQ4LiOkmaMPXuY=",
  "shared.css": "w7iLWwioIkNaQIb3p4e480NR5nTnduzz1T5trsd7/k4=",
  "lights.js": "Wtn8bMV5e9l4aH0c5b/UJK6pYI07Bzw/c0J0N4F8spY=",
  "queue.js": "mAIO/FJy6j4P8E8WP7Mcc8wVqrtvBQC9Inw3OoK40yM=",
  "festival.js": "gcAAOJ1uvFZy4pqoHgfM9bWpehtZV32b1iPPG6fFigc=",
  "warm.js": "jLyVIAzUbSwYVXeuAazTjBryLZ1jeA+soT3FASaWAhY=",
  "moments.js": "AEt/55uSGZ6HHAPzIWCUIOIuqnIXXjqnymZiT6ujmlk=",
  "audio.js": "r3PmVXV1CjebeuUrtqFVOwHg3WLKyCpSkJV79qRuim8=",
  "pillows.js": "79nZowAW3fz47+Eku0pD1uxvP8YAektjN2wvowLkZCE=",
  "lunar.js": "4VgUxJ90tnjXaBJ8H91P9M4nU6Ge3AquFWajcI70zsQ=",
  "mail.js": "XmBh4NAeuUbLYk3BodzwwLA8T+lsHbTA/89Jpp5JEgM=",
  "kitten.js": "RMvJmjSsfoGXIeX7juArnl1/BeY2Yh2j5BApLaz7L84=",
  "art/room.webp": "jSBnwzSeRYFC6WFuE1+nO4Tz4gccN4TaiT3HtgsQCaw=",
  "art/decor.webp": "0SVH4VmD1bdz48eVaNJ9QgmRG7lLt8RCN1ZSKHtL9wM=",
  "art/sky.webp": "dBTgFyqnBxAIkU1sUb+45S0cBi75twL+GDMalkebbhA=",
  "art/boba.webp": "lKfGVCLJbzcfuthvg6uV4WCcpBM/2YCfrjDgnnYspuY=",
  "art/newyear.js": "5WLGJFdy18n0r1P0uLsGeshaA+SCVs2OQho+s/PUNFI=",
  "icons/home-180.png": "MB5fSzCfj0E6WYyrwtLXoMZoDuHEFLf+0sU2S5cTLoI=",
  "icons/home-192.png": "37P8cPk/PAa2rdLXsV2DUlU2vYKquTA8IspVzChqHQ8=",
  "icons/home-512.png": "fAJXQVaXjKY8n/jQDBj1/kDJinhZbLYYPUZqDPUK6XY="
};
const lazy = {
  "art/heads.webp": "bipVPN/7Fz1BboXekL7N/2oLEEzVjon7/4aiql/CRxM=",
  "art/walk.webp": "tD8CIMVVPuZkLqPfzMGWjG123Ael1tpIPMfUmcdvO1g=",
  "art/duo.webp": "UjUaNI5d8heMB0QmsWiHu54ieRq9AqYySjJMzC64Fvk=",
  "art/bed.webp": "B3FLNXkqELBTCukqin7h8QA+JCnDIPD1KcspEJDBreE=",
  "art/sofa.webp": "5jpGf8xvcmGnkUJYplTaQC4iVPx+dIHsIS/qubT/A1M=",
  "art/desk.webp": "aev+W1HG6VmAo4cdUdpuxBt8vyPw9IcDAX/evxeaVjk=",
  "art/table.webp": "EWQLjVlt97bMWplpGec/kOYi+/qaTVuYb3G1TI13MUo=",
  "art/sleep.webp": "2PF6qiNJyiL3XTnEOPlEhmZS5S5vBFT+cvjWSu/nJTc=",
  "art/floor.webp": "TlmdtW9ujxXzz9N1PaRlWgprr+c/NHUuJYrc98y59tc=",
  "art/standing.webp": "mV82eVNYtgRq7PM3DmDedR56lFiZk1kDPYcj2m4I/Ig=",
  "art/visitor.webp": "0tT5QdVpUd3mutKO4afJnO8lS+VnbTh7tOfQWseDbkA=",
  "art/cat.webp": "QIdY747LsXidt10ahL95l0ZGQ/IJ9hzfcC8mqTqQUwU=",
  "art/catwalk.webp": "WqJmxk0G3WP1J3i/jTt9cmgz7OzayW4t5jcCzleQzAY=",
  "art/catplay.webp": "ptnA3Od/yHRZvuZ1GGQpR6TxLKeHH7tfhdCsL+1XJnI=",
  "art/catrun.webp": "MVoB9K2ftPDn/YKAn0P27p+AN7R/Okd0LSMFxD4v4pk=",
  "art/sofaseated.webp": "ZRPI/5acGRAeMJE/0beYEQtxVYXI1U/4Ij2G6KEFxC0=",
  "art/cuddle0.webp": "A8IDLW1F7J9v3Dv0bYALK38Gbt6VtaWlEesUj/hpHmc=",
  "art/cuddle1.webp": "riOjHBx1XQQNseMZnnFI56E4EgQv4cT5gbv5X1hzhg4=",
  "art/cuddle2.webp": "NIgFE1NF7G/gb0OgZRCjlXGLd5bLMW+dGKHY1Z6QmLA=",
  "art/cuddle3.webp": "u6IAvNtED9ECsvS2Ak4qNLI35xW2y4/w1cJnc2gupG8=",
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
  "audio/keys.m4a": "RDCE9O8V5Zg4rYhBLWYtm5fjlZzFs+1w59grmvyb7X0=",
  "audio/paper.m4a": "+0mIWA/N0jiHRl6jW9sfikCYdPWVMGkIL0sVdpGnGkU=",
  "audio/bird.m4a": "jfyOGVUbYar5WIFMyV6/x2K6t41n+Fr5CPnARGbXgUY=",
  "audio/breeze.m4a": "GqI0u6JxKOBd31IfWeQTpTY8U5RxH0DKnuwhSNK/vps=",
  "audio/rain.m4a": "5k3i6Z0aXACSt7LvbdnXGFOL2PelPhpmSUfUlsiBupo=",
  "audio/snow.m4a": "bnwAC44bMRthH4f54XOv4iOfB+WZQ6A42vHMykhfPSo=",
  "audio/catmew.m4a": "LAYdzK4Cixxr+b0Rzy6hF0tkkm6hPardZrW6uzo7b2c=",
  "audio/catcall.m4a": "S0Mh6Yzb1WpHmPMm9auEpNuN4RAS7BtC/5QfjgB6koo=",
  "audio/cattrill.m4a": "kS2ZUM16grUX311MLHISts4RfHkAkal+Ab+sr5T+Mxk=",
  "audio/cathello.m4a": "74DzgrhEZ7FycVp07+8R41f1Yit/64g7Qqd4KXordWc=",
  "audio/catchirp.m4a": "nBrllqknN0qOmMEgSSqyWGoAJlzRv+bLzlop6BuSH1g=",
  "audio/catcoo.m4a": "BLUyHGBAKZSGyZ3O1A4s3dAjl52QoqIaQtN6P5rRIYY=",
  "audio/catask.m4a": "JBU6zIEh0gRqUntgiswqQ+A1JAbJFnz+hRZBq+R9CQQ=",
  "audio/catpurr.m4a": "+Q1l0JDpfTbGOYqQ141O5s9rhScL/LMGsDcMfaelG64=",
  "cover.webp": "C3NOsaE+zRElIlquLzBx0MjQe0Pl1voSb+nxE/GzVz8="
};
// END PUBLIC

const base=self.registration.scope;
const cacheName='myhome-public:'+base;
const resources=new Map();
for(const [path,digest] of Object.entries({...files,...lazy})) {
  const url=new URL(path,base).href;
  resources.set(url,{url,key:url+'?rev='+encodeURIComponent(digest),
    integrity:'sha256-'+digest,lazy:Object.hasOwn(lazy,path),audio:path.startsWith('audio/')});
}
const inFlight=new Map();

async function verified(item,initial,signal) {
  const options={
    cache:initial?'force-cache':'no-cache',
    credentials:'omit',redirect:'error',integrity:item.integrity,signal
  };
  if(initial&&item.audio)options.priority='low';
  // A newly installed page may already have these assets in the HTTP cache.
  // A stale HTTP response fails SRI, so retry with revalidation before giving up.
  let response;
  try {
    response=await fetch(item.url,options);
  } catch(error) {
    if(!initial||!navigator.onLine||signal?.aborted) throw error;
    response=await fetch(item.url,{...options,cache:'no-cache'});
  }
  if(response.status!==200) throw Error('公开资源获取失败');
  return response;
}

// An idle warm-up and an immediate tap can request the same resource. State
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
    const timer=controller&&setTimeout(()=>controller.abort(),item.audio?45000:10000);
    pending=(async()=>{
      const response=await verified(item,initial,controller?.signal);
      try {
        await cache.put(item.key,response.clone());
      } catch(error) {
        // A quota failure must not make a downloaded resource unusable.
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

// A first visit can ask the active worker for a file before it has control.
// Confirm storage for audio so the page can read it without a second transfer.
self.addEventListener('message',event=>{
  const {type,name}=event.data||{},sound=type==='sound';
  if(!sound&&type!=='warm')return;
  const reply=ok=>event.ports[0]?.postMessage(ok);
  if(typeof name!=='string'||!/^[a-z0-9-]+$/.test(name))return reply(false);
  const path=sound?'audio/'+name+'.m4a':'art/'+name+'.webp';
  const item=resources.get(new URL(path,base).href);
  if(!item?.lazy)return reply(false);
  event.waitUntil(asset(item,true).then(()=>sound?caches.match(item.key,{cacheName}):true)
    .then(hit=>reply(!!hit),()=>reply(false)));
});
