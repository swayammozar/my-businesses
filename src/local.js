// The GitHub copy has no server, so ticks and edits are kept on the device.
// tasks.json holds what Claude puts on the board: anything new or changed there arrives on the next open,
// anything taken out of it goes away, and everything the person did themself is left alone.
const KEY='my-businesses';
export async function localDb(){
 const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return{}}};
 let d={data:{businesses:{},items:{},meta:{}},seed:{},...load()};const L={};
 const keep=()=>localStorage.setItem(KEY,JSON.stringify(d));
 const snap=c=>({metadata:{},docs:Object.entries(d.data[c]||{}).map(([id,v])=>({id,data:()=>structuredClone(v)}))});
 const fire=c=>(L[c]||[]).forEach(f=>f(snap(c)));
 const pull=async()=>{const r=await fetch('tasks.json',{cache:'no-store'});if(!r.ok)throw Error('tasks '+r.status);const s=await r.json();let hit=false;
  for(const[p,v]of Object.entries(s)){const j=JSON.stringify(v);if(d.seed[p]===j)continue;const[c,id]=p.split('/');d.data[c][id]={...d.data[c][id],...v};d.seed[p]=j;hit=true}
  for(const p of Object.keys(d.seed))if(!(p in s)){const[c,id]=p.split('/');delete d.data[c][id];delete d.seed[p];hit=true}
  if(hit)keep();return hit};
 // what is already on the device shows at once; anything new slides in when it arrives
 if(Object.keys(d.seed).length)pull().then(h=>h&&Object.keys(L).forEach(fire)).catch(()=>{});else await pull();
 navigator.storage?.persist?.();
 addEventListener('storage',e=>{if(e.key===KEY){d={...d,...load()};Object.keys(L).forEach(fire)}});
 addEventListener('visibilitychange',()=>{if(!document.hidden)pull().then(h=>h&&Object.keys(L).forEach(fire)).catch(()=>{})});
 const write=(c,fn)=>{const was=JSON.stringify(d);fn(d.data[c]);try{keep()}catch(e){d=JSON.parse(was);throw e}fire(c)};
 return{collection:c=>({get:async()=>snap(c),onSnapshot(f){(L[c]??=[]).push(f);f(snap(c))}}),
  doc:p=>{const[c,id]=p.split('/');return{set:async v=>write(c,o=>{o[id]=structuredClone(v)}),update:async v=>write(c,o=>{if(!o[id])throw Error('gone');Object.assign(o[id],structuredClone(v))}),delete:async()=>write(c,o=>{delete o[id]})}}};
}
