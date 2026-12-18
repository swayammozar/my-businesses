// The GitHub copy keeps its list on a small server on Vercel (see sync/), so laptop and phone always agree.
// Every change is made on the device first, so the board never waits on the internet, and is queued until the
// server has it. Offline changes are sent when the connection comes back. The server's copy wins for everything else.
// The server needs the board code. It is never in this code: each device is given it once (pasted, or ?code= in a link).
const API='https://my-businesses-sync.vercel.app/api/board',STORE='my-businesses-sync',OLD='my-businesses',CODE='my-businesses-code';
const clone=o=>JSON.parse(JSON.stringify(o)),blank=()=>({businesses:{},items:{},meta:{}});
const apply=(data,ops)=>{for(const o of ops){const[c,id]=o.path.split('/'),col=data[c]??={};if(o.op==='delete')delete col[id];else col[id]=o.op==='set'||!col[id]?{...o.data}:{...col[id],...o.data}}return data};
// a pasted code can bring line breaks, quotes or invisible characters along, and those make the request fail before it is sent
export const cleanCode=t=>((t.match(/[?&]code=([\w-]+)/)||[])[1]||t.replace(/[^\w-]/g,''));
export const boardCode={get:()=>localStorage.getItem(CODE),set:c=>localStorage.setItem(CODE,cleanCode(c)),clear:()=>localStorage.removeItem(CODE)};
{const u=new URL(location.href),c=u.searchParams.get('code');if(c){boardCode.set(c);u.searchParams.delete('code');history.replaceState(null,'',u)}}
// some mobile networks let a request hang forever, so each try has a time limit and is repeated (every change is safe to send twice)
const reach=async(url,o,tries=4,ms=7000)=>{for(let i=1;;i++){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{...o,signal:c.signal});return{ok:r.ok,status:r.status,text:await r.text()}}catch(e){if(i>=tries)throw e;await new Promise(r=>setTimeout(r,400*i))}finally{clearTimeout(t)}}};
export const online=()=>reach('icon-192.png?t='+Date.now(),{cache:'no-store'},1,6000).then(r=>r.ok,()=>false);
const call=async(method,body,code=boardCode.get())=>{const r=await reach(API,{method,cache:'no-store',headers:{'x-board-key':code||'',...(body?{'content-type':'application/json'}:{})},body:body&&JSON.stringify(body)});
 if(!r.ok)throw Object.assign(Error('sync '+r.status),{status:r.status});return JSON.parse(r.text)};
export const tryCode=async c=>{try{await call('GET',null,cleanCode(c));return true}catch(e){if(e.status===401)return false;throw e}};
const needCode=()=>Object.assign(Error('board code needed'),{code:true});

export async function localDb(onLocked){
 if(!boardCode.get())throw needCode();
 const load=()=>{try{return JSON.parse(localStorage.getItem(STORE))}catch{return null}};
 let s=load()||{base:null,pending:[]};
 // first time on this device: whatever was ticked or written here before the server existed joins the shared list
 if(!s.base&&!s.moved){try{const o=JSON.parse(localStorage.getItem(OLD)||'null');if(o?.data){
  for(const[c,col]of Object.entries(o.data))for(const[id,v]of Object.entries(col)){const p=c+'/'+id;if(o.seed?.[p]!==JSON.stringify(v))s.pending.push({op:'set',path:p,data:v})}
  for(const p of Object.keys(o.seed||{})){const[c,id]=p.split('/');if(!o.data[c]?.[id])s.pending.push({op:'delete',path:p})}}}catch{}s.moved=true}
 const L={},view=()=>apply(clone(s.base?.data||blank()),s.pending);let data=view();
 const keep=()=>{try{localStorage.setItem(STORE,JSON.stringify(s))}catch{}};keep();
 const snap=c=>({metadata:{},docs:Object.entries(data[c]||{}).map(([id,v])=>({id,data:()=>clone(v)}))});
 const fire=()=>{data=view();for(const c of Object.keys(L))L[c].forEach(f=>f(snap(c)))};
 const locked=e=>{if(e?.status!==401)return false;boardCode.clear();onLocked?.();return true};
 let busy=false,timer;
 const pull=async()=>{if(busy)return;try{const b=await call('GET');if(busy)return;if(!s.base||b.rev!==s.base.rev){s.base=b;keep();fire()}}catch(e){if(!locked(e))console.warn(e)}};
 const push=async()=>{clearTimeout(timer);if(busy||!s.pending.length||!boardCode.get())return;busy=true;const n=s.pending.length;
  try{s.base=await call('POST',{ops:s.pending.slice(0,n)});s.pending.splice(0,n);keep();fire()}
  catch(e){if(locked(e));else if(e.status===400||e.status===413){s.pending.splice(0,n);keep();fire()}else timer=setTimeout(push,15000)}   // a change the server can never take is dropped, anything else waits
  finally{busy=false;if(s.pending.length)timer=setTimeout(push,400)}};
 if(s.base)pull().then(push);else{await pull();if(!s.base){if(!boardCode.get())throw needCode();if(!s.pending.length)throw Error('no connection')}push()}
 const wake=()=>{if(!document.hidden){push();pull()}};
 addEventListener('online',wake);addEventListener('visibilitychange',wake);addEventListener('focus',wake);setInterval(()=>{if(!document.hidden)pull()},45000);
 addEventListener('storage',e=>{if(e.key===STORE){s=load()||s;fire()}});
 const write=op=>{const[c,id]=op.path.split('/');if(op.op==='update'&&!data[c]?.[id])throw Error('gone');s.pending.push(op);keep();fire();timer=setTimeout(push,250)};
 return{collection:c=>({get:async()=>snap(c),onSnapshot(f){(L[c]??=[]).push(f);f(snap(c))}}),
  doc:p=>({set:async v=>write({op:'set',path:p,data:clone(v)}),update:async v=>write({op:'update',path:p,data:clone(v)}),delete:async()=>write({op:'delete',path:p})})};
}
