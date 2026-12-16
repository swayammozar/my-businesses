import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {JackRig} from './rig.ts';

// The window is always VH units tall. Backgrounds and giant lettering are plain page
// elements behind this transparent canvas; everything you can touch is drawn here.
const VH=10,FOV=26,{PI,sin,cos,min,max,abs,random}=Math;
const clamp=(v,a=0,b=1)=>min(b,max(a,v)),lerp=(a,b,t)=>a+(b-a)*t,damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
const ease=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
export const IDS=['outclip','just-crabs','jack-solves','fl-enterprise'];

const get=n=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=n;s.onload=ok;s.onerror=no;document.head.append(s)});
const bytes=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0));
const pic=b=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src='data:image/webp;base64,'+b});
const M=(c,o={})=>new THREE.MeshPhysicalMaterial({color:c,roughness:.34,clearcoat:.8,clearcoatRoughness:.14,...o});

function room(){
 const s=new THREE.Scene(),B=(c,k)=>new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(k),side:THREE.DoubleSide});
 s.add(new THREE.Mesh(new THREE.SphereGeometry(20,24,16),B('#fbf4ee',.62)));
 for(const[w,h,p,k,c]of[[11,7,[-3,13,5],9,'#fff'],[5,12,[-13,3,6],5,'#fff'],[5,13,[13,3,4],5,'#fff2dc'],[12,3,[0,3,-14],3.5,'#eef3ff']]){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),B(c,k));m.position.set(...p);m.lookAt(0,0,0);s.add(m)}
 const f=new THREE.Mesh(new THREE.CircleGeometry(16,24),B('#a3846c',.5));f.rotation.x=PI/2;f.position.y=-8;s.add(f);return s}
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c};
const tex=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
const blobTex=()=>new THREE.CanvasTexture(canvas(128,128,x=>{const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(30,6,0,.6)');g.addColorStop(.5,'rgba(30,6,0,.28)');g.addColorStop(1,'rgba(30,6,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128)}));

/* ---------- little things that fly ---------- */
class Burst{
 constructor(scene,meshes,floor=-6){this.p=meshes.map(m=>{m.visible=false;scene.add(m);return{m,v:new THREE.Vector3(),w:new THREE.Vector3(),life:0,s:1}});this.i=0;this.g=15;this.floor=floor}
 shoot(at,v,s=1,life=3,g){const p=this.p[this.i++%this.p.length];p.m.position.copy(at);p.v.copy(v);p.w.set(random()*8-4,random()*8-4,random()*8-4);p.life=p.t=life;p.s=s;p.g=g??this.g;p.m.visible=true;p.m.rotation.set(random()*3,random()*3,random()*3);return p}
 step(dt){for(const p of this.p){if(p.life<=0)continue;p.life-=dt;p.v.y-=p.g*dt;p.v.multiplyScalar(1-dt*(p.g<0?.6:.35));p.m.position.addScaledVector(p.v,dt);p.m.rotation.x+=p.w.x*dt;p.m.rotation.y+=p.w.y*dt;p.m.rotation.z+=p.w.z*dt;
  p.m.scale.setScalar(p.s*min(1,(p.t-p.life)*8)*clamp(p.life*2.5));if(p.life<=0||p.m.position.y<this.floor-3){p.life=0;p.m.visible=false}}}
}

/* ---------- just crabs: your own film, played like a flip book ---------- */
class Crab{
 w=.6;h=.56;constructor(){
  this.root=new THREE.Group();this.cv=canvas(1200,1200,()=>{});this.cx=this.cv.getContext('2d');this.t=tex(this.cv);this.t.generateMipmaps=false;this.t.minFilter=THREE.LinearFilter;
  const p=this.plane=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:this.t,transparent:true,toneMapped:false,depthWrite:false}));p.position.y=.3;this.root.add(p);this.imgs={};this.f=138;this.path=null;this.shown=-1}
 async load(){await get('a-crab.js');const s=window.A.crabStill;[this.s0,this.s138]=await Promise.all([pic(s[0]),pic(s[138])]);this.paint(138);
  // the film is the biggest file, so it waits until everything else is on screen
  this.later=()=>get('a-film.js').then(async()=>{const c=window.A.crab,k=Object.keys(c);for(let i=0;i<k.length;i+=8)await Promise.all(k.slice(i,i+8).map(async n=>{this.imgs[n]=await pic(c[n])}));window.A.crab=null;this.full=true}).catch(()=>{})}
 paint(f){f=Math.round(f/2)*2;if(f===this.shown)return;const i=f<=0?this.s0:f>=138?this.s138:this.imgs[f];if(!i)return;this.shown=f;const x=this.cx;x.globalCompositeOperation='source-over';x.clearRect(0,0,1200,1200);x.drawImage(i,0,0,1200,1200);
  const g=x.createLinearGradient(0,1120,0,1200);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'#000');x.globalCompositeOperation='destination-out';x.fillStyle=g;x.fillRect(0,1120,1200,80);
  for(const[a,b]of[[170,0],[1030,1200]]){const q=x.createLinearGradient(a,0,b,0);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,'#000');x.fillStyle=q;if(f<30||f>100)x.fillRect(min(a,b),0,170,1200)}this.t.needsUpdate=true}
 play(...p){if(!this.full||still){this.f=p.at(-1)[0];this.paint(this.f);return}this.path=[[this.f,0],...p];this.k=0;this.pt=0}
 focus(on){on?this.play([0,1.7]):this.play([138,1.5])}
 hover(){if(!this.path&&this.f>=138)this.play([112,.42],[138,.6])}
 cheer(){if(this.f<60)this.play([76,1.25],[90,.5],[0,1.35]);else this.hover()}
 update(dt,time){if(this.path){this.pt+=dt;const a=this.path[this.k],b=this.path[this.k+1],t=clamp(this.pt/b[1]);this.f=lerp(a[0],b[0],ease(t));if(t>=1){this.k++;this.pt=0;if(this.k>=this.path.length-1)this.path=null}this.paint(this.f)}
  // the film's camera pulls back while the crab is up: keep the tub planted
  const k=clamp(this.f/138);this.plane.position.y=lerp(.335,.3,k);this.plane.rotation.z=this.path?0:sin(time*1.6)*.004}
}

/* ---------- jack ---------- */
class Jack{
 w=2.6;h=3.1;constructor(){this.root=new THREE.Group();this.hold=new THREE.Group();this.root.add(this.hold);this.hold.rotation.y=-.42}
 async load(scene){await get('a-jack.js');const l=new GLTFLoader();l.register(p=>{p.textureLoader=new THREE.TextureLoader();return{name:'plain-textures'}});
  const g=await l.parseAsync(bytes(window.A.jack).buffer,'');window.A.jack=null;this.rig=new JackRig(g.scene);this.hold.add(this.rig.root);this.rig.reset('peek');
  this.rig.root.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;if(o.material.map)o.material.map.anisotropy=8}});
  const c=['#D81E3F','#2250E0','#FFCB45','#fff','#4DBEFF','#FF6B1A'].map(x=>M(x,{side:2}));const q=[new THREE.BoxGeometry(.2,.02,.12),new THREE.SphereGeometry(.07,12,8),new THREE.TorusGeometry(.09,.03,8,16)];
  this.b=new Burst(scene,Array.from({length:110},(_,i)=>new THREE.Mesh(q[i%3===2?1+(i%2):0],c[i%6])))}
 focus(on){clearTimeout(this.tm);if(on){if(still){this.rig.pop();this.rig.settle();return}this.rig.pose='wind';this.spin=1;this.tm=setTimeout(()=>{this.rig.pop();this.spin=0;this.party(50)},950)}else{this.rig.pose='peek';this.spin=0}}
 hover(){if(this.rig.pose==='peek'){this.rig.body.v.y+=5;this.wind=.8}else this.rig.hop(6)}
 party(n){const s=this.root.scale.x,o=this.root.position;for(let i=0;i<n;i++){const a=random()*PI*2,r=1+random()*4;this.b.shoot(new THREE.Vector3(o.x,o.y+2.2*s,o.z+.8),new THREE.Vector3(cos(a)*r,7+random()*8,sin(a)*r*.6),.7+random()*.9,2.6)}}
 cheer(){if(this.rig.pose!=='out')this.focus(true);else{this.rig.hop(11);this.wind=1}this.party(90)}
 update(dt,time,look){if(!this.rig)return;const r=this.rig;this.wind=max(0,(this.wind||0)-dt);r.crankTurns+=dt*(this.spin?2.4:this.wind?1.6:still?0:.07);r.look.x=damp(r.look.x,look.x,5,dt);r.look.y=damp(r.look.y,look.y,5,dt);r.update(still&&r.pose!=='out'?.016:dt);this.b.step(dt)}
}

/* ---------- fl enterprise: the phone, playing your own reel ---------- */
const rr=(w,h,r)=>{const s=new THREE.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-PI/2,0);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,PI/2);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,PI/2,PI);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,PI,PI*1.5);return s};
const heart=()=>{const s=new THREE.Shape();s.moveTo(0,-.5);s.bezierCurveTo(-.2,-.3,-.62,-.06,-.6,.24);s.bezierCurveTo(-.58,.52,-.2,.6,0,.3);s.bezierCurveTo(.2,.6,.58,.52,.6,.24);s.bezierCurveTo(.62,-.06,.2,-.3,0,-.5);const g=new THREE.ExtrudeGeometry(s,{depth:.14,bevelEnabled:true,bevelSize:.1,bevelThickness:.12,bevelSegments:6,curveSegments:18});g.center();return g};
class Phone{
 w=1.06;h=2.1;likes=12400;constructor(){this.root=new THREE.Group();this.hold=new THREE.Group();this.root.add(this.hold);this.hold.position.y=1.06}
 async load(scene){
  const W=1,H=2.08,body=new THREE.ExtrudeGeometry(rr(W-.04,H-.04,.15),{depth:.09,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:5,curveSegments:16});body.center();
  const b=new THREE.Mesh(body,M('#17171b',{metalness:.5,roughness:.22}));b.castShadow=true;this.hold.add(b);
  const rim=new THREE.ExtrudeGeometry((()=>{const s=rr(W+.012,H+.012,.172);s.holes.push(rr(W-.03,H-.03,.15));return s})(),{depth:.05,bevelEnabled:true,bevelSize:.006,bevelThickness:.006,bevelSegments:2,curveSegments:16});rim.center();this.hold.add(new THREE.Mesh(rim,M('#FF6A2B',{metalness:.35,roughness:.25})));
  const sw=W-.075,sh=H-.075,sg=new THREE.ShapeGeometry(rr(sw,sh,.125),16),uv=sg.attributes.uv,ps=sg.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,ps.getX(i)/sw+.5,ps.getY(i)/sh+.5);
  this.scr=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:'#1a1440',toneMapped:false}));this.scr.position.z=.067;this.hold.add(this.scr);
  this.ui=canvas(540,1162,()=>{});this.ut=tex(this.ui);const o=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({map:this.ut,transparent:true,toneMapped:false}));o.position.z=.069;this.hold.add(o);this.drawUI();document.fonts?.load('400 60px Anton').then(()=>this.drawUI()).catch(()=>{});
  const hg=heart(),hm=[M('#F5274B'),M('#FF6A2B'),M('#fff')];this.b=new Burst(scene,Array.from({length:60},(_,i)=>new THREE.Mesh(hg,hm[i%5===4?2:i%3===2?1:0])));
  await get('a-reel.js');const v=this.v=document.createElement('video');v.muted=v.loop=v.playsInline=true;v.setAttribute('playsinline','');v.src=URL.createObjectURL(new Blob([bytes(window.A.reel)],{type:'video/mp4'}));window.A.reel=null;
  v.addEventListener('loadeddata',()=>{const t=new THREE.VideoTexture(v);t.colorSpace=THREE.SRGBColorSpace;const r=(sw/sh)/(v.videoWidth/v.videoHeight);t.repeat.x=r;t.offset.x=(1-r)/2;this.scr.material.map=t;this.scr.material.color.set('#fff');this.scr.material.needsUpdate=true},{once:true});v.play?.().catch(()=>{});addEventListener('pointerdown',()=>v.paused&&v.play().catch(()=>{}),{once:true})}
 drawUI(){const x=this.ui.getContext('2d');x.clearRect(0,0,540,1162);let g=x.createLinearGradient(0,0,0,190);g.addColorStop(0,'rgba(0,0,0,.5)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,540,190);g=x.createLinearGradient(0,800,0,1162);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.75)');x.fillStyle=g;x.fillRect(0,800,540,362);
  x.fillStyle='#000';x.beginPath();x.roundRect(185,24,170,48,24);x.fill();x.fillStyle='#fff';x.font='700 28px Inter,system-ui,sans-serif';x.fillText('9:41',58,60);x.beginPath();x.roundRect(432,40,46,22,6);x.fill();
  x.beginPath();x.fillStyle='#FF6A2B';x.arc(72,1010,38,0,7);x.fill();x.beginPath();x.fillStyle='#111114';x.arc(72,1010,32,0,7);x.fill();x.fillStyle='#fff';x.textAlign='center';x.font='400 30px Anton,Impact,sans-serif';x.fillText('FL',72,1022);x.textAlign='left';x.font='700 29px Inter,system-ui,sans-serif';x.fillText('flenterprise',126,1020);
  x.save();x.translate(478,760);x.scale(50,-50);x.fillStyle='#F5274B';x.beginPath();x.moveTo(0,-.5);x.bezierCurveTo(-.2,-.3,-.62,-.06,-.6,.24);x.bezierCurveTo(-.58,.52,-.2,.6,0,.3);x.bezierCurveTo(.2,.6,.58,.52,.6,.24);x.bezierCurveTo(.62,-.06,.2,-.3,0,-.5);x.fill();x.restore();
  x.strokeStyle='#fff';x.lineWidth=6;x.lineJoin='round';x.beginPath();x.roundRect(450,848,56,46,14);x.stroke();x.beginPath();x.moveTo(450,960);x.lineTo(506,946);x.lineTo(478,1002);x.lineTo(472,970);x.closePath();x.stroke();this.ut.needsUpdate=true}
 hearts(n,up){const s=this.root.scale.x,o=this.root.position;for(let i=0;i<n;i++)this.b.shoot(new THREE.Vector3(o.x+(random()-.5)*s*(up?1:.9),o.y+s*(up?.5+random():1),o.z+.5+random()*.5),up?new THREE.Vector3((random()-.5)*1.2,1.2+random(),0):new THREE.Vector3((random()-.5)*11,4+random()*9,random()*3),(up?.16:.3)*(.6+random()*.9)*max(1,s*.36),up?3.4:2.6,up?-.6:13)}
 focus(on){this.kick=1;if(on)setTimeout(()=>this.hearts(14),500)}hover(){this.kick=1;this.hearts(6)}cheer(){this.kick=1.6;this.hearts(46)}
 update(dt,time,look){this.kick=max(0,(this.kick||0)-dt*1.1);const k=this.kick;this.hold.rotation.set(-.05+look.y*-.08,(this.on?-.34:-.42)+look.x*.22+sin(k*14)*k*.28+(still?0:sin(time*.9)*.05),(this.on?.05:.06)+sin(k*17)*k*.07);this.hold.position.y=1.08+abs(sin(k*9))*k*.12;
  this.next=(this.next??1)-dt;if(this.next<0&&!still&&this.root.visible){this.next=this.on?.5:1.5;this.hearts(1,true)}this.b?.step(dt)}
}

/* ---------- outclip: scissors that never stop clipping ---------- */
class Snip{
 w=2.1;h=4;constructor(){this.root=new THREE.Group();this.hold=new THREE.Group();this.root.add(this.hold);this.hold.position.y=2.12;this.t=0}
 tile(x,w,h,c,k){x.fillStyle='#171412';x.fillRect(0,0,w,h);x.fillStyle='#FBF1E9';for(let i=0;i<4;i++)for(const y of[12,h-40]){x.beginPath();x.roundRect(i*w/4+w/8-13,y,26,28,7);x.fill()}x.fillStyle=c;x.beginPath();x.roundRect(12,56,w-24,h-112,18);x.fill();
  x.fillStyle='#fff';if(k%3===2){[[.7,1],[.95,.7],[.45,.45]].forEach(([l,a],i)=>{x.globalAlpha=a;x.beginPath();x.roundRect(w*.2,h*.38+i*44,w*.6*l,26,13);x.fill()});x.globalAlpha=1}else{x.beginPath();x.arc(w/2,h/2,46,0,7);x.fill();x.fillStyle=c;x.beginPath();x.moveTo(w/2-14,h/2-24);x.lineTo(w/2+26,h/2);x.lineTo(w/2-14,h/2+24);x.closePath();x.fill()}}
 async load(scene){
  const steel=M('#dfe7f7',{metalness:.55,roughness:.24,clearcoat:1}),clay=M('#D4633A',{roughness:.3}),brass=M('#F2B84B',{metalness:1,roughness:.2});
  const blade=new THREE.Shape();blade.moveTo(.25,-.34);blade.lineTo(.29,.3);blade.quadraticCurveTo(.3,1.35,.05,2.22);blade.quadraticCurveTo(-.02,2.34,-.05,2.2);blade.lineTo(-.1,.1);blade.lineTo(-.2,-.34);blade.closePath();
  const bg=new THREE.ExtrudeGeometry(blade,{depth:.02,bevelEnabled:true,bevelSize:.07,bevelOffset:-.05,bevelThickness:.05,bevelSegments:5,curveSegments:24});
  const ring=new THREE.Shape();ring.absellipse(0,0,.5,.68,0,PI*2);const hole=new THREE.Path();hole.absellipse(0,0,.3,.46,0,PI*2,true);ring.holes.push(hole);
  const rg=new THREE.ExtrudeGeometry(ring,{depth:.1,bevelEnabled:true,bevelSize:.09,bevelThickness:.11,bevelSegments:10,curveSegments:40});rg.center();
  const V=(x,y)=>new THREE.Vector3(x,y,0),sg=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(.06,-.12),V(-.04,-.4),V(-.26,-.68),V(-.4,-.92)]),30,.19,18);
  this.half=[1,-1].map(s=>{const g=new THREE.Group(),f=new THREE.Group();g.add(f);f.scale.x=s;f.position.z=s*.075;const a=new THREE.Mesh(bg,steel),r=new THREE.Mesh(rg,clay),k=new THREE.Mesh(sg,clay),e=new THREE.Mesh(new THREE.SphereGeometry(.19,20,14),clay);a.position.z=-.025;r.position.set(-.62,-1.4,0);r.rotation.z=-.22;e.position.set(.06,-.12,0);k.scale.z=e.scale.z=.8;f.add(a,r,k,e);this.hold.add(g);return g});
  if(steel.side!==2)steel.side=clay.side=2;
  const sc=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,.42,32),brass);sc.rotation.x=PI/2;this.hold.add(sc);
  this.hold.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
  // the strip: N frames long, feeding into the blades from off screen
  const cols=['#D4633A','#2A2340','#E9A184','#2250E0','#171412','#FFB41F'],cw=240,ch=420;
  const strip=canvas(cw*6,ch,x=>cols.forEach((c,i)=>{x.save();x.translate(i*cw,0);this.tile(x,cw,ch,c,i);x.restore()}));this.st=tex(strip);this.st.wrapS=THREE.RepeatWrapping;
  this.cell=.72;const N=24,L=N*this.cell,sgm=200,g=new THREE.PlaneGeometry(L,1.26,sgm,1),p=g.attributes.position;this.home=p.array.slice();this.L=L;
  this.st.repeat.x=N/6;this.strip=new THREE.Mesh(g,new THREE.MeshStandardMaterial({map:this.st,side:2,roughness:.45}));this.strip.castShadow=true;this.side=new THREE.Group();this.side.add(this.strip);this.side.position.y=1.02;this.hold.add(this.side);
  const cg=new THREE.PlaneGeometry(this.cell,1.26);const ct=cols.map((c,i)=>tex(canvas(cw,ch,x=>this.tile(x,cw,ch,c,i))));this.b=new Burst(scene,Array.from({length:40},(_,i)=>new THREE.Mesh(cg,new THREE.MeshStandardMaterial({map:ct[i%6],side:2,roughness:.45}))));this.b.g=11}
 drop(big){const s=this.root.scale.x,o=this.root.position,d=this.dir||1;const at=new THREE.Vector3(o.x+d*.4*s,o.y+3.1*s,o.z+.2);const p=this.b.shoot(at,big?new THREE.Vector3((random()-.5)*12,5+random()*8,random()*4):new THREE.Vector3(d*(1.6+random()),1.8,.8),s*(big?.5+random()*.5:1),big?3:2.4);if(!big){p.m.rotation.set(0,0,0);p.w.set(1.2,2.4,-d*2)}}
 focus(on){this.fast=on?1.2:.4}hover(){this.fast=.9}cheer(){this.fast=2.4;for(let i=0;i<24;i++)setTimeout(()=>this.drop(true),i*45)}
 update(dt,time,look){this.dir=this.on?-1:1;this.side.scale.x=this.dir;this.st.repeat.x=this.dir*this.L/this.cell/6;this.fast=max(0,(this.fast||0)-dt);const T=this.fast>0?.42:2.2;if(!still||this.fast>0)this.t+=dt/T;
  if(this.t>=1){this.t-=1;this.cut=(this.cut||0)+1;if(this.root.visible)this.drop()}
  // open while the film feeds, then snap shut
  const t=this.t,open=t<.8?lerp(.06,.34,sin(clamp(t/.55)*PI/2)):lerp(.34,0,((t-.8)/.2)**2),feed=clamp(t/.7);
  this.half[0].rotation.z=-open;this.half[1].rotation.z=open;this.st.offset.x=-this.dir*((this.cut||0)+ease(feed))/6;
  const p=this.strip.geometry.attributes.position,h=this.home,e=this.cell*.35;for(let i=0;i<p.count;i++){const x=h[i*3]-this.L/2+e,d=max(0,-x-.5);p.setX(i,x);p.setY(i,h[i*3+1]+sin(d*.55+time*.9)*min(d*.16,.42));p.setZ(i,sin(d*.9-time*1.1)*min(d*.18,.5))}p.needsUpdate=true;this.strip.geometry.computeVertexNormals();
  this.hold.rotation.set(0,look.x*.1,(this.on?.1:.03)+sin(time*.8)*.015);this.b.step(dt)}
}

/* ---------- where everything stands: fractions of the window from its centre ---------- */
const SEAT={ // [x, y of the base, size]
 wide:{home:{outclip:[-.345,-.2,1.06],'just-crabs':[-.135,-.268,6.1],'jack-solves':[.095,-.2,1.36],'fl-enterprise':[.315,-.262,2.05]},
  focus:{outclip:[.2,-.425,1.78],'just-crabs':[.215,-.345,10.4],'jack-solves':[.22,-.4,1.38],'fl-enterprise':[.225,-.445,3.95]}},
 tall:{home:{outclip:[-.225,.03,.6],'just-crabs':[-.21,-.205,3.5],'jack-solves':[.215,.022,.7],'fl-enterprise':[.225,-.205,.98]},
  focus:{outclip:[.02,-.055,.88],'just-crabs':[0,-.07,5.6],'jack-solves':[0,-.06,.73],'fl-enterprise':[.0,-.06,1.95]}}};

export function startStage(cv,{onFrame,onReady}){
 const small=matchMedia('(max-width:820px)').matches,R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'high-performance'});
 R.toneMapping=THREE.NeutralToneMapping;R.toneMappingExposure=1.04;R.shadowMap.enabled=!small;R.shadowMap.type=THREE.PCFShadowMap;
 const scene=new THREE.Scene(),pm=new THREE.PMREMGenerator(R);scene.environment=pm.fromScene(room(),.035).texture;scene.environmentIntensity=.86;
 const dist=VH/2/Math.tan(FOV*PI/360),cam=new THREE.PerspectiveCamera(FOV,1,4,60);cam.position.z=dist;
 const key=new THREE.DirectionalLight('#fff0dc',1.7);key.position.set(-5,9,10);key.castShadow=!small;key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.0006;key.shadow.normalBias=.03;key.shadow.radius=4;Object.assign(key.shadow.camera,{left:-11,right:11,top:8,bottom:-8,near:1,far:34});scene.add(key);
 const O={outclip:new Snip,'just-crabs':new Crab,'jack-solves':new Jack,'fl-enterprise':new Phone},bt=blobTex();
 IDS.forEach((id,i)=>{const o=O[id];o.id=id;o.x=0;o.y=-.2;o.s=1;o.pop=0;o.vp=0;o.root.visible=false;scene.add(o.root);if(id!=='just-crabs'){o.blob=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:bt,transparent:true,depthWrite:false,toneMapped:false}));o.blob.renderOrder=-2;scene.add(o.blob)}});
 O['just-crabs'].plane.renderOrder=-1;
 let W=1,H=1,u=1,VW=10,view=null,pick=null,seated=false;const look={x:0,y:0},aim={x:0,y:0};
 const size=()=>{W=cv.clientWidth||innerWidth;H=cv.clientHeight||innerHeight;u=VH/H;VW=W*u;R.setPixelRatio(min(devicePixelRatio||1,small?1.8:1.75));R.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix()};size();new ResizeObserver(size).observe(cv);
 addEventListener('pointermove',e=>{aim.x=e.clientX/W*2-1;aim.y=1-e.clientY/H*2},{passive:true});
 const wide=()=>W/H>1.02;
 // Tall screens: the page says how much room is really free between the lettering and the text (space, in pixels).
 // At home that room becomes two equal rows, each with its own space for the name tags, so nothing can sit under a tag.
 const space={home:null,focus:null},TAG=40,GAP=14;
 // widest each may be, and how much of its row it fills, allowing for the parts that stick out (Jack's crank and lid, the blades)
 const WIDE={outclip:.385,'jack-solves':.35,'just-crabs':.43,'fl-enterprise':.3},FILL={outclip:.88,'jack-solves':.84,'just-crabs':.96,'fl-enterprise':.93};
 const tallHome=o=>{const[a,b]=space.home||[H*.2,H*.78],row=(b-a)/2,low=o.id==='just-crabs'||o.id==='fl-enterprise',base=a+row*(low?2:1)-TAG,[x]=SEAT.tall.home[o.id];
  return[x,.5-base/H,min((row-TAG-GAP)*FILL[o.id]*u/o.h,WIDE[o.id]*VW/o.w),1]};
 const seat=o=>{if(!wide()){if(!view)return tallHome(o);
   if(view===o.id){const[a,b]=space.focus||[H*.13,H*.59],[x,,s]=SEAT.tall.focus[o.id];return[x,.5-(b-22)/H,s*min(clamp(VW/4.7,.7,1.5),max(.35,(b-a-22)/H/.44)),1]}}
  const S=SEAT[wide()?'wide':'tall'];if(!view){const[x,y,s]=S.home[o.id];return[x,y,s*(wide()?clamp(VW/17.2,.62,1.12):clamp(VW/4.7,.8,1.5)),1]}
  if(view===o.id){const[x,y,s]=S.focus[o.id];return[x,y,s*(wide()?clamp(VW/15.5,.66,1.06):clamp(VW/4.7,.8,1.35)),1]}
  const d=IDS.indexOf(o.id)-IDS.indexOf(view);return[(d<0?-1:1)*1.05,S.home[o.id][1],S.focus[o.id][2]*.7,0]};
 const place=o=>{const[x,y,s]=seat(o);o.x=x;o.y=y;o.s=s};
 const load=async(id,k)=>{const o=O[id];try{await o.load(scene);await R.compileAsync?.(scene,cam);place(o);o.live=true;o.wait=still?0:k*.13}catch(e){console.error(id,e)}};
 Promise.all(IDS.map(load)).then(()=>{onReady?.();Promise.resolve(O['just-crabs'].later?.()).then(()=>onReady?.())});
 let last=performance.now(),time=0;
 const frame=now=>{requestAnimationFrame(frame);if(document.hidden){last=now;return}const dt=min(.05,(now-last)/1000);last=now;time+=dt;look.x=damp(look.x,aim.x,4,dt);look.y=damp(look.y,aim.y,4,dt);
  const rects={};
  for(const id of IDS){const o=O[id];if(!o.live)continue;if(o.wait>0){o.wait-=dt;continue}
   const[x,y,s,on]=seat(o),k=still?99:5.2;o.x=damp(o.x,x,k,dt);o.y=damp(o.y,y,k,dt);o.s=damp(o.s,s*(!view&&pick===id?1.07:1),k,dt);
   o.vp+=((1-o.pop)*130-o.vp*13)*dt;o.pop=still?1:o.pop+o.vp*dt;
   o.root.visible=on===1||abs(o.x)<.95;o.root.position.set(o.x*VW,o.y*VH,id===view?1:0);o.root.scale.setScalar(max(.001,o.s*o.pop));
   if(o.blob){o.blob.visible=o.root.visible;o.blob.position.set(o.x*VW,o.y*VH+.02,-1.2);o.blob.scale.set(o.w*o.s*1.7*o.pop,o.s*(id==='jack-solves'?.75:id==='outclip'?.6:.34),1)}
   o.on=view===id;o.update(dt,time,look);
   rects[id]={x:W/2+o.x*W,y:H/2-o.y*H,w:o.w*o.s/u,h:o.h*o.s/u}}
  cam.position.x=look.x*.22;cam.position.y=look.y*.12;cam.lookAt(look.x*.1,look.y*.05,0);
  R.render(scene,cam);onFrame?.(rects)};
 requestAnimationFrame(frame);
 return{view(id){if(id===view)return;const was=view;view=id;if(id&&was){const o=O[id],d=IDS.indexOf(id)-IDS.indexOf(was);o.x=d<0?-1.05:1.05}
   if(was)O[was].live&&O[was].focus(false);if(id&&O[id].live)O[id].focus(true);else if(id){const t=setInterval(()=>{if(view!==id)clearInterval(t);else if(O[id].live){clearInterval(t);O[id].focus(true)}},120)}},
  pick(id){if(pick===id)return;pick=id;O[id]?.live&&!view&&O[id].hover()},hover(id){O[id].live&&O[id].hover()},cheer(id){O[id].live&&O[id].cheer()},
  room(k,a,b){if(b-a>60)space[k]=[a,b]},
  homeOf(id){if(!wide()){const[x,y]=tallHome(O[id]);return{x:W/2+x*W,y:H/2-y*H-H*.08}}const S=SEAT[wide()?'wide':'tall'].home[id];return{x:W/2+S[0]*W,y:H/2-S[1]*H-H*.15}},
  light(t){const n={morning:['#ffe6c4',1.8,.86],day:['#fff4ea',1.7,.92],evening:['#ffc78f',1.9,.74],night:['#c9d4ff',1.5,.56]}[t];key.color.set(n[0]);key.intensity=n[1];scene.environmentIntensity=n[2]}};
}
