// Keeps the board on the phone, so after the first visit it opens fast, even with a bad connection.
const HEAVY='board-1b437e276a',LIGHT='board-light';
addEventListener('install',()=>skipWaiting());
addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('board-')&&k!==HEAVY&&k!==LIGHT)await caches.delete(k);await clients.claim()})()));
const stash=async(name,req,res)=>{if(res.ok||res.type==='opaque')try{await(await caches.open(name)).put(req,res)}catch{}};
const keepFirst=async(e,name)=>{const hit=await caches.match(e.request,{ignoreVary:true});if(hit)return hit;const r=await fetch(e.request);e.waitUntil(stash(name,e.request,r.clone()));return r};
addEventListener('fetch',e=>{const u=new URL(e.request.url),own=u.origin===location.origin,f=u.pathname.split('/').pop();if(e.request.method!=='GET')return;
 if(own&&/^a-.*\.js$/.test(f))return e.respondWith(keepFirst(e,HEAVY));
 if(own&&f==='app.js')return e.respondWith((async()=>{const hit=await caches.match(e.request,{ignoreVary:true});if(hit)return hit;const r=await fetch(e.request);const c=r.clone();e.waitUntil((async()=>{const b=await caches.open(LIGHT);for(const k of await b.keys())if(k.url.includes('/app.js'))await b.delete(k);await stash(LIGHT,e.request,c)})());return r})());
 if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.host))return e.respondWith(keepFirst(e,LIGHT));
 // the page: newest copy if it arrives quickly, the kept one otherwise. Its script must be kept too, or the kept page would be blank.
 if(e.request.mode==='navigate')e.respondWith((async()=>{const key=new URL('./',location).href,old=await caches.match(key);
  const net=fetch(e.request).then(async r=>{if(!r.ok)return r;const text=await r.clone().text(),src=new URL(text.match(/app\.js\?v=\w+/)[0],location).href;
   if(!await caches.match(src)){const a=await fetch(src);if(!a.ok)throw Error('script');const b=await caches.open(LIGHT);for(const k of await b.keys())if(k.url.includes('/app.js'))await b.delete(k);await b.put(src,a)}
   await stash(LIGHT,key,r.clone());return r});
  e.waitUntil(net.catch(()=>{}));if(!old)return net;
  return Promise.race([net.catch(()=>old),new Promise(ok=>setTimeout(()=>ok(old),1500))])})())});
