import {startStage,IDS} from './stage.js';
import {localDb,tryCode,boardCode,cleanCode,online} from './local.js';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)],root=document.documentElement,body=document.body;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const day=(d=new Date())=>[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
const NAMES={outclip:'OutClip','just-crabs':'Just Crabs','jack-solves':'Jack Solves','fl-enterprise':'FL Enterprise'};
const OWN=root.hasAttribute('data-own');   // the GitHub copy
// Files fetched before the keeper (sw.js) woke up are handed to it afterwards, so one visit is enough.
const sw=OWN&&navigator.serviceWorker,held=sw?sw.register('sw.js').then(()=>sw.controller||new Promise(ok=>sw.addEventListener('controllerchange',ok,{once:true}))).catch(()=>{}):null;
const keepAll=async()=>{if(!held)return;await held;try{for(const{name:u}of performance.getEntriesByType('resource'))if(/\/(a-[a-z]+|app)\.js|fonts\.(googleapis|gstatic)\.com/.test(u)&&!await caches.match(u,{ignoreVary:true}))await fetch(u,{cache:'force-cache'});
 const r=await fetch('./');if(r.ok)await(await caches.open('board-light')).put(new URL('./',location).href,r)}catch(e){console.warn(e)}};
let locked=false;   // the GitHub copy has no board code on this device yet
let db=null,biz=null,items=null,meta={},open=null,pick=null,loadFail=false,stage=null;

/* ---------- time of day: the sky, the light and the greeting follow the clock ---------- */
const TIMES=['morning','day','evening','night'];
const clockTime=()=>{const h=new Date().getHours();return h>=5&&h<11?'morning':h>=11&&h<16?'day':h>=16&&h<19?'evening':'night'};
let t=clockTime(),peek=false;
// On an iPhone's home screen the window is reported shorter than the glass by exactly the status bar, which left a strip at the bottom.
const full=()=>{const gap=screen.height-innerHeight;navigator.standalone&&innerHeight>innerWidth&&gap>0&&gap<75?root.style.setProperty('--H',screen.height+'px'):root.style.removeProperty('--H')};full();
const hello=()=>{const h=new Date().getHours(),n=meta.name?', '+meta.name:'';
 const g=peek?{morning:'Good morning',day:'Good afternoon',evening:'Good evening',night:'Good night'}[t]:h<5?'Still up':h<11?'Good morning':h<16?'Good afternoon':h<22?'Good evening':'Still up';
 $('#hello').textContent=g+n.replace(', ',tall()?',\n':', ')+(g==='Still up'?'?':'');fit()};
// the greeting always runs edge to edge
const tall=()=>innerWidth/innerHeight<1.02;
const fit=()=>{const e=$('#hello');e.style.fontSize='100px';const r=document.createRange();r.selectNodeContents(e);const w=r.getBoundingClientRect().width||1;e.style.fontSize=Math.min(100*innerWidth*(tall()?.9:.94)/w,innerHeight*(tall()?.115:.2),tall()?innerWidth*.138:1e4)+'px'};
// the phone's status bar takes the colour of the screen under it
const BAR={morning:'#FFB41F',day:'#2FA8F0',evening:'#E5391B',night:'#0C0F36','just-crabs':'#FFB41F','jack-solves':'#FF6B1A','fl-enterprise':'#FFD93B',outclip:'#F7D5C5'};
const tint=()=>$('meta[name=theme-color]')?.setAttribute('content',BAR[open||t]);
const setTime=x=>{t=x;root.dataset.t=t;tint();hello();stage?.light(t)};

/* ---------- data helpers ---------- */
const of=(b,kind)=>(items||[]).filter(i=>i.biz===b&&i.kind===kind&&!i.done).sort((p,q)=>(p.order??0)-(q.order??0));
const B=id=>biz?.find(b=>b.id===id),next=id=>of(id,'step')[0];
const doneToday=()=>(items||[]).filter(i=>i.done&&i.doneAt&&day(new Date(i.doneAt))===day()).length;
const choices=()=>{const o=[meta.first,...[...(biz||[])].sort((a,b)=>(a.touched||'').localeCompare(b.touched||'')).map(b=>b.id)];return[...new Set(o)].filter(id=>id&&B(id)&&next(id))};

/* ---------- drawing ---------- */
const put=(el,s)=>{if(el.textContent!==(s||''))el.textContent=s||''};
let shownStep='',late=false;
// tell the 3D scene how much room the words leave it
function room(){if(!stage)return;const k=open?'focus':'home',a=$(open?'#name':'#hello'),b=$(open?'#biz':'#first');if(b.offsetHeight)stage.room(k,a.offsetTop+a.offsetHeight,b.offsetTop)}
function draw(){paint();room()}
function paint(){
 const n=doneToday();root.style.setProperty('--lift',Math.min(n,5));put($('#wins'),n?`${n} finished today`:'');
 const f=$('#first'),ready=biz&&items;f.hidden=!!open;$('#biz').hidden=!open;$('#nav').hidden=!open;body.classList.toggle('open',!!open);
 $('#pair').hidden=!locked||!!open;
 if(locked){put($('.lead',f),'Connect this device');put($('.what',f),'Paste your board code to see your list.');$('.acts',f).hidden=true;return}
 if(!ready){put($('.lead',f),loadFail?'Your list couldn’t load.':'');put($('.what',f),loadFail?(OWN?'Check your connection, then open this again.':'Sign in to Claude, then open this again.'):'');$('.acts',f).hidden=true;return}
 const c=choices();if(!c.includes(pick))pick=c[0]||null;
 if(pick){put($('.lead',f),(n?'Next up, ':'Start with ')+B(pick).name);put($('.what',f),next(pick).text);$('.acts',f).hidden=false;$('[data-a=other]',f).hidden=c.length<2}
 else{put($('.lead',f),'That’s everything.');put($('.what',f),'Go enjoy your day, or tap a business to plan more.');$('.acts',f).hidden=true}
 if(!open)stage?.pick(pick);
 if(open&&B(open)){const b=B(open),s=next(open),z=$('#biz'),key=open+(s?.id||'');z.dataset.b=open;put($('.sr',z),b.name);put($('.state',z),b.state);
  put($('.what',z),s?s.text:'Nothing to do here');put($('.why',z),s?s.why:'Add something whenever you’re ready.');
  if(shownStep!==key){const j=$('.job',z);j.classList.remove('swap');if(shownStep.startsWith(open)){void j.offsetWidth;j.classList.add('swap')}shownStep=key}
  const steps=of(open,'step').length,more=Math.max(0,steps-1)+of(open,'change').length,a=$('.acts',z);
  const h=(s?`<button class="b go" type="button" data-a="done" data-id="${esc(s.id)}">Done</button>${steps>1?`<button class="b" type="button" data-a="later" data-id="${esc(s.id)}">Not now</button>`:''}`:'')+`<button class="b${s?'':' go'}" type="button" data-a="sheet">${more>0?`Everything else (${more})`:'Add something'}</button>`;if(a._h!==h){a.innerHTML=h;a._h=h}}
 sheet();
}
const svg={up:'<path d="M12 19V5M6 11l6-6 6 6"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>'},ib=(a,ic,l,id)=>`<button class="i" type="button" data-a="${a}" data-id="${esc(id)}" aria-label="${l}" title="${l}"><svg viewBox="0 0 24 24">${svg[ic]}</svg></button>`;
function sheet(){const d=$('#sheet');if(!d.open||!open||!B(open))return;if(document.activeElement?.isContentEditable){late=true;return}late=false;const b=B(open);d.dataset.b=open;
 put($('h2',d),b.name);const nw=$('.now',d);put(nw,b.now);nw.dataset.path='businesses/'+open;
 $('.links',d).innerHTML=(b.links||[]).filter(l=>/^https:\/\//.test(l.url)).map(l=>`<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('');
 const row=(i,s)=>`<li><button class="tick" type="button" data-a="done" data-id="${esc(i.id)}" aria-label="Mark done"></button><p class="t" contenteditable="plaintext-only" role="textbox" aria-label="${s?'Step':'Change'}" data-path="items/${esc(i.id)}" data-field="text">${esc(i.text)}</p>${s?ib('first','up','Do this first',i.id):''}${ib('del','x','Delete',i.id)}</li>`;
 const ch=of(open,'change'),st=of(open,'step'),dn=items.filter(i=>i.biz===open&&i.done).sort((p,q)=>(q.doneAt||'').localeCompare(p.doneAt||''));
 const set=(l,h)=>{const u=$(`[data-l=${l}]`,d);if(u._h!==h){u.innerHTML=h;u._h=h}};
 set('change',ch.map(i=>row(i)).join('')||'<li class="none">Nothing written down yet.</li>');set('step',st.map(i=>row(i,1)).join('')||'<li class="none">Nothing planned.</li>');
 set('done',dn.slice(0,60).map(i=>`<li><span class="t">${esc(i.text)}</span><button class="b" type="button" data-a="undone" data-id="${esc(i.id)}">Put back</button></li>`).join(''));
 $('.copy',d).hidden=!ch.length;$('details',d).hidden=!dn.length;put($('summary',d),`Finished (${dn.length})`)}

/* ---------- moving between businesses ---------- */
let rects={};const sunIcon='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>';
function go(id){if(id===open)return;const was=open;open=id;$('#sheet').close();const fl=$('#floods');
 const r=rects[id],x=r&&!was?r.x:innerWidth*.7,y=r&&!was?r.y-r.h/2:innerHeight*.55;
 if(id){const d=document.createElement('div');d.className='flood';d.dataset.b=id;d.style.setProperty('--x',x+'px');d.style.setProperty('--y',y+'px');fl.append(d);void d.offsetWidth;d.classList.add('on');setTimeout(()=>{while(d.isConnected&&fl.firstChild!==d)fl.firstChild.remove()},900)}
 else $$('.flood',fl).forEach(d=>{const q=stage?.homeOf(was);if(q){d.style.setProperty('--x',q.x+'px');d.style.setProperty('--y',q.y+'px')}void d.offsetWidth;d.classList.remove('on');setTimeout(()=>d.remove(),900)});
 const nm=$('#name');nm.classList.remove('in');if(id){nm.dataset.b=id;nm.textContent=tall()?NAMES[id]:NAMES[id].replace(' ','\n');void nm.offsetWidth;nm.classList.add('in')}
 const z=$('#biz');z.classList.remove('in');if(id){void z.offsetWidth;z.classList.add('in')}
 const nav=$('#nav');nav.dataset.b=id||'';nav.innerHTML=`<button type="button" data-go="" aria-label="Home">${sunIcon}</button>`+IDS.map(i=>`<button type="button" data-go="${i}"${i===id?' aria-current="true"':''}>${NAMES[i].replace(' Enterprise','')}</button>`).join('');
 stage?.view(id);tint();draw()}
const route=()=>{const h=location.hash.slice(1);go(IDS.includes(h)?h:null)};
const show=id=>{const h=id||'home';if(location.hash.slice(1)===h)route();else location.hash=h};
addEventListener('hashchange',route);

/* ---------- saving ---------- */
let queue=Promise.resolve(),timer,undo;const T=$('#toast');
const toast=(s,u)=>{T.firstElementChild.textContent=s;undo=u;T.lastElementChild.hidden=!u;try{T.hidePopover();T.showPopover()}catch{}clearTimeout(timer);timer=setTimeout(()=>{try{T.hidePopover()}catch{}},u?7000:4000)};
T.lastElementChild.onclick=()=>{try{T.hidePopover()}catch{}undo?.()};
const save=(fn,bad)=>queue=queue.then(fn).catch(e=>{bad?.();console.error(e);toast('That didn’t save. Check your connection and try again.');return reload()});
const row=p=>{const[c,id]=p.split('/');return(c==='items'?items:biz).find(x=>x.id===id)};
const touch=id=>{const b=B(id);if(b&&b.touched!==day()){b.touched=day();save(()=>db.doc('businesses/'+id).update({touched:day()}))}};
const patch=(path,data)=>{const r=row(path);if(!r)return;Object.assign(r,data);save(()=>db.doc(path).update(data));touch(path.startsWith('items/')?r.biz:r.id);draw()};
const create=(i,bad)=>{const{id,...d}=i;items.push({...i});save(()=>db.doc('items/'+id).set(d),bad);touch(i.biz);draw()};
const ends=(b,k)=>{const o=of(b,k).map(i=>i.order??0);return o.length?[Math.min(...o),Math.max(...o)]:[0,0]};
const A={
 go:()=>show(pick),other(){const c=choices();pick=c[(c.indexOf(pick)+1)%c.length];draw()},
 done(id){const i=row('items/'+id),top=next(i.biz)?.id===id;patch('items/'+id,{done:true,doneAt:new Date().toISOString()});if(top&&!$('#sheet').open)stage?.cheer(i.biz);const n=doneToday();toast(n===1?'First one done today.':`Done. That’s ${n} today.`,()=>patch('items/'+id,{done:false}))},
 undone:id=>patch('items/'+id,{done:false}),
 later(id){const i=row('items/'+id),was=i.order??0;patch('items/'+id,{order:ends(i.biz,'step')[1]+1});toast('Moved to the end.',()=>patch('items/'+id,{order:was}))},
 first(id){const i=row('items/'+id);patch('items/'+id,{order:ends(i.biz,'step')[0]-1})},
 del(id){const i={...row('items/'+id)};items=items.filter(x=>x.id!==id);save(()=>db.doc('items/'+id).delete());draw();toast('Deleted.',()=>create(i))},
 sheet(){const d=$('#sheet');if(!d.open)d.showModal();d.scrollTop=0;sheet()},close:()=>$('#sheet').close(),
 async copy(){const s=`These are the changes I want for ${B(open).name}:\n\n${of(open,'change').map((i,k)=>`${k+1}. ${i.text}`).join('\n')}\n\nWork through them one by one and ask me if anything is unclear. As you finish each one, mark it done on my "My businesses" board.`;try{await navigator.clipboard.writeText(s);toast('Copied. Paste it into your chat.')}catch{toast('Copying is blocked here. Ask Claude to read the changes from your board.')}}};
addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g)return show(g.dataset.go||null);const a=e.target.closest('[data-a]');if(a)return A[a.dataset.a](a.dataset.id);if(e.target.id==='sheet')e.target.close()});
addEventListener('submit',async e=>{e.preventDefault();
 if(e.target.id==='pair'){const v=cleanCode($('#code').value);if(!v)return $('#code').focus();const w=$('#first .what');put(w,'Checking…');
  try{if(await tryCode(v)){boardCode.set(v);location.reload()}else put(w,'That code didn’t work. Check it and try again.')}catch(x){console.error(x);put(w,x.status?'Your list’s server had a problem ('+x.status+'). Try again in a minute.':await online()?'Your internet works, but this network is blocking your list. Switch between Wi‑Fi and mobile data, then try again.':'This device is offline. Check your connection.')}return}
 const f=e.target,inp=$('input',f),text=inp.value.trim(),kind=f.dataset.kind;if(!text)return inp.focus();inp.value='';create({id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),biz:open,kind,text,order:ends(open,kind)[1]+1,done:false,created:new Date().toISOString()},()=>{if(!inp.value)inp.value=text});inp.focus()});
addEventListener('keydown',e=>{const n=e.target;if(n.isContentEditable){if(e.key==='Enter'){e.preventDefault();n.blur()}if(e.key==='Escape'){e.preventDefault();n.textContent=row(n.dataset.path)?.[n.dataset.field]||'';n.blur()}return}
 if($('#sheet').open||n.matches?.('input'))return;const k={ArrowRight:1,ArrowLeft:-1}[e.key];if(k&&open)show(IDS[(IDS.indexOf(open)+k+4)%4]);if(e.key==='Escape'&&open)show(null)});
addEventListener('focusout',e=>{const n=e.target;if(!n.isContentEditable)return;const r=row(n.dataset.path),v=n.textContent.replace(/\s+/g,' ').trim(),f=n.dataset.field;setTimeout(()=>{if(r&&v&&v!==r[f])patch(n.dataset.path,{[f]:v});else{if(r&&n.textContent!==r[f])n.textContent=r[f]||'';if(late)draw()}})});
let sx=null;addEventListener('pointerdown',e=>{sx=open&&!$('#sheet').open&&e.pointerType!=='mouse'&&!e.target.closest('button')?[e.clientX,e.clientY]:null});
addEventListener('pointerup',e=>{if(!sx)return;const dx=e.clientX-sx[0],dy=e.clientY-sx[1];sx=null;if(Math.abs(dx)>55&&Math.abs(dx)>2*Math.abs(dy))show(IDS[(IDS.indexOf(open)+(dx<0?1:-1)+4)%4])});
$('#clock').onclick=()=>{peek=true;setTime(TIMES[(TIMES.indexOf(t)+1)%4])};

/* ---------- start ---------- */
const hits=$('#hits');hits.innerHTML=IDS.map(i=>`<button type="button" data-go="${i}" aria-label="Open ${NAMES[i]}" hidden><span>${NAMES[i]}</span></button>`).join('');
$$('button',hits).forEach(b=>b.addEventListener('pointerenter',e=>e.pointerType==='mouse'&&stage?.hover(b.dataset.go)));
// if the device can't do 3D, the same four buttons stand in a plain row
const flat=()=>$$('button',hits).forEach((b,i)=>{b.hidden=false;b.style.cssText=`width:22vw;height:20vh;transform:translate(${4+i*23.5}vw,45vh)`;b.firstChild.style.cssText='opacity:1;scale:1;top:40%'});
try{stage=startStage($('#cv'),{onReady:keepAll,onFrame(r){rects=r;if(open)return;for(const b of hits.children){const q=r[b.dataset.go];if(!q)continue;b.hidden=false;b.style.width=q.w+'px';b.style.height=q.h+'px';b.style.transform=`translate(${q.x-q.w/2}px,${q.y-q.h}px)`}}})}catch(e){console.error(e);flat()}
setTime(t);setInterval(()=>{if(!peek){if(clockTime()!==t)setTime(clockTime());else hello()}},60000);
draw();route();addEventListener('resize',()=>{full();hello();draw()});document.fonts?.ready.then(()=>{fit();draw()});document.fonts?.load('400 100px "Bagel Fat One"').then(()=>{fit();draw()}).catch(()=>{});
const read=s=>s.docs.map(d=>({...d.data(),id:d.id})),blank=s=>s.metadata?.fromCache&&!s.docs.length;
const ready=()=>{if(biz&&items){loadFail=false;clearTimeout(slow);draw()}};
const gotB=s=>{if(blank(s))return;biz=read(s);ready()},gotI=s=>{if(blank(s))return;items=read(s);ready()},gotM=s=>{const m=read(s).find(x=>x.id==='me');if(m){meta=m;hello();if(biz&&items)draw()}};
const reload=async()=>{try{gotB(await db.collection('businesses').get());gotI(await db.collection('items').get())}catch(e){console.error(e)}};
const fail=()=>{if(!biz||!items){loadFail=true;draw()}},slow=setTimeout(fail,10000);
(async()=>{if(OWN)try{db=await localDb(()=>{locked=true;draw()})}catch(e){if(e.code){locked=true;clearTimeout(slow);draw();return}console.error(e);return fail()}else{if(!window.claude?.use)return fail();db=await claude.use('db')}if(!db)return fail();db.collection('meta').onSnapshot(gotM,()=>{});db.collection('businesses').onSnapshot(gotB,fail);db.collection('items').onSnapshot(gotI,fail)})();
