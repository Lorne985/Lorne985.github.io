window.HomeData = (() => {
  'use strict';
  function cloud(config,expired) {
    if(!config || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(config.url) ||
       !/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey))
      throw Error('CONFIG_REQUIRED');
    const base=config.url.replace(/\/$/,'');
    const key='myhome:'+base;
    let session=JSON.parse(localStorage.getItem(key)||'null'),renewing=null,roomId,epoch=0;
    const current=()=>session?.user?.id;
    const clear=()=>{epoch++;session=null;roomId=null;localStorage.removeItem(key);};
    // Invalidate a live view if another tab signs out or changes identity.
    window.addEventListener('storage',event=>{
      if (event.key!==key && event.key!==null) return;
      const next=JSON.parse(localStorage.getItem(key)||'null');
      if (current()&&current()!==next?.user?.id) {
        epoch++;session=null;roomId=null;expired();
      } else if(current()) session=next;
    });
    async function request(path,value,token,signal) {
      const headers={apikey:config.publishableKey};
      if(token) headers.Authorization='Bearer '+token;
      const upload=value instanceof Blob;
      if (upload) {headers['Content-Type']='image/jpeg';headers['x-upsert']='false';}
      else if(value!==undefined) headers['Content-Type']='application/json';
      const opt={method:value===undefined?'GET':'POST',headers,cache:'no-store',referrerPolicy:'no-referrer',credentials:'omit'};
      if(signal) opt.signal=signal;
      if (value!==undefined) opt.body=upload?value:JSON.stringify(value);
      const res=await fetch(base+path,opt);
      if(!res.ok) {
        const detail=await res.json().catch(()=>({}));
        const err=new Error(detail.message || detail.msg || 'REQUEST_FAILED');
        err.status=res.status;
        err.code=detail.error||detail.code;
        throw err;
      }
      if(res.status===204) return;
      if(value===undefined && path.startsWith('/storage/')) return res.blob();
      const text=await res.text();
      return text?JSON.parse(text):null;
    }
    function remember(data) {
      if (!data?.user?.id || !data.access_token || !data.refresh_token) throw Error('LOGIN_FAILED');
      const safe={user:{id:data.user.id},access_token:data.access_token,refresh_token:data.refresh_token,
        expires_at:data.expires_at || (Date.now()/1000+data.expires_in)};
      localStorage.setItem(key,JSON.stringify(safe));
      session=safe;
    }
    async function renew() {
      const at=epoch;
      const run=async()=>{
        if(!session||epoch!==at) throw Error('SESSION_CHANGED');
        const saved=JSON.parse(localStorage.getItem(key)||'null');
        if (saved?.user?.id!==current()) throw Error('SESSION_CHANGED');
        if (saved.expires_at>Date.now()/1000+60) {session=saved;return;}
        try {
          const next=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:saved.refresh_token});
          if (epoch!==at||next.user.id!==current()) throw Error('SESSION_CHANGED');
          remember(next);
        } catch(e) {
          if(epoch===at&&[400,401,403].includes(e.status)){clear();expired();}
          throw e;
        }
      };
      if(!renewing)renewing=(navigator.locks?navigator.locks.request(key,run):run()).finally(()=>{renewing=null;});
      await renewing;
    }
    async function call(path,body,signal) {
      const at=epoch;
      if (!session) throw Error('LOGIN_REQUIRED');
      if (session.expires_at<=Date.now()/1000+60) await renew();
      if (epoch!==at||!session) throw Error('SESSION_CHANGED');
      // A shared token refresh can outlive a send. Never dispatch it afterwards.
      if (signal?.aborted) throw Error('SEND_TIMEOUT');
      try {
        const result=await request(path,body,session.access_token,signal);
        if(epoch!==at) throw Error('SESSION_CHANGED');
        return result;
      } catch(e) {
        if (at===epoch&&(e.status===401||e.message==='NOT_MEMBER')) {
          clear();expired(e.message);
        }
        throw e;
      }
    }
    const rpc=(name,args={},signal)=>call('/rest/v1/rpc/home_'+name,args,signal);
    const storage='/storage/v1/object/';
    const bucket='home-photos/';
    async function put(name,blob) {
      try {await call(storage+bucket+name,blob);}
      catch(e) {
        // A lost response may leave a complete immutable object in this
        // reservation. Verify bytes rather than overwriting a different image.
        if (![403,409].includes(e.status)&&!/row-level security/i.test(e.message)&&e.code!=='Duplicate'&&!/already exists/i.test(e.message)) throw e;
        const downloaded=await call(storage+'authenticated/'+bucket+name).catch(()=>{throw e;});
        const a=new Uint8Array(await downloaded.arrayBuffer()),b=new Uint8Array(await blob.arrayBuffer());
        if(a.length!==b.length||a.some((v,i)=>v!==b[i]))throw Error('PHOTO_CONFLICT');
      }
    }
    return {
      signedIn:()=>!!current(),
      async signIn(email,password) {
        const at=epoch;
        const result=await request('/auth/v1/token?grant_type=password',{email,password});
        if(at!==epoch) throw Error('SESSION_CHANGED');
        remember(result);
      },
      signOut() {
        const token=session?.access_token;
        clear();
        return token?request('/auth/v1/logout?scope=local',{},token):Promise.resolve();
      },
      async load(){
        const data=await rpc('load');
        if(!data?.room_id||!['A','B'].includes(data.slot))throw Error('NOT_MEMBER');
        roomId=data.room_id;
        return data;
      },
      revision:()=>rpc('revision'),
      sync:(revision,post,signal)=>rpc('sync',{p_revision:revision,p_post:post},signal),
      today:()=>rpc('today'),
      setLight:(on,version,id,signal)=>rpc('light',{p_on:on,p_expected_version:version,p_request_id:id},signal),
      setState:(_slot,{activity,mood,note},version,id,signal)=>rpc('state',{p_activity:activity,p_mood:mood,p_note:note,p_expected_version:version,p_request_id:id},signal),
      setWeather:(weather,version,id)=>rpc('weather',{p_weather:weather,p_expected_version:version,p_request_id:id}),
      send:(kind,id,signal)=>rpc('send',{p_kind:kind,p_request_id:id},signal),
      ack:(id,signal)=>rpc('ack',{p_event_id:id},signal),
      noteAck:(id,signal)=>rpc('note_ack',{p_post_id:id},signal),
      async publishPost(body,photo,id) {
        const at=epoch;
        let photoId=null;
        if (photo) {
          const reservation=await rpc('prepare',{p_request_id:id});
          photoId=reservation.id;
          await put(reservation.thumb_key,photo.thumb);
          await put(reservation.object_key,photo.main);
        }
        if(at!==epoch) throw Error('SESSION_CHANGED');
        // The reservation and publish request have separate, stable keys.
        return rpc('post',{p_body:body,p_photo_id:photoId,p_request_id:photoId||id});
      },
      readPhoto:(id,size)=>call(storage+'authenticated/'+bucket+roomId+'/'+id+'/'+size+'.jpg'),
      setFrame:(id,v,r)=>rpc('frame',{p_photo_id:id,p_expected_version:v,p_request_id:r}),
      saveAnniversary:(title,date,yearly,id,kind,lunar)=>{
        const args={p_title:title,p_local_date:date,p_yearly:yearly,p_request_id:id};
        return kind==='birthday'&&lunar?rpc('lunar_birthday',{...args,p_lunar:lunar}):rpc(kind==='birthday'?'birthday':'date',args);
      },
    };
  }
  return {cloud};
})();
