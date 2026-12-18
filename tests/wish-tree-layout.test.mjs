import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/wish-tree-layout.js';
test('deterministic collision-spaced 3D positions, equal diameters, no rear fade or stage clipping',()=>{
 const s=globalThis.wishTreeSlots();assert.ok(s.length>=28);assert.deepEqual(s,globalThis.wishTreeSlots());
 assert.ok(s[0].hero&&s[0].t<.1);
 for(let i=1;i<12;i++)assert.ok(s[i].t>s[i-1].t);
 for(const p of s)assert.equal(p.d,s[0].d);
 for(let i=0;i<s.length;i++)for(let j=0;j<i;j++)assert.ok(globalThis.wishTreeClearance(s[i],s[j])>=1.18-1e-10);
 for(let angle=0;angle<Math.PI*2;angle+=.025){
  const hero=globalThis.wishTreeProject(s[0],angle);
  for(const p of s){const q=globalThis.wishTreeProject({...p,d:p.maxD},angle);assert.equal(q.visibility,1);assert.equal(q.d,hero.d);assert.ok(q.x-q.d/2>0&&q.x+q.d/2<100);assert.ok(q.y-q.d/2>0&&q.y+q.d/2<290/190*100*.9);const name=globalThis.wishTreePlaqueBounds(q),qrTop=290/190*100*.974-14;assert.ok(name.left>=19||name.right<=5||name.bottom<=qrTop);assert.ok(q.x-q.d/2>=19||q.x+q.d/2<=5||q.y+q.d/2<=qrTop);}
 }
});

test('long guest names remain complete without enlarging any sphere',()=>{
 const s=globalThis.wishTreeSlots(),upper=s[1],measure=(text,font)=>Array.from(text).length*font*.65;
 const samples=['Анна','Александра Константинова','ШШШШШШШШШШШШШШШШШШШШШШШШ','👩‍🎤✨ Александра','Иван Петров'];
 for(const width of [320,760,1900])for(const name of samples)for(const slot of [s[0],upper,s[11]]){
  const fit=globalThis.wishTreeFitName(slot,name,width,measure);
  assert.equal(fit.lines.join(''),name);
  assert.ok(fit.lines.length<=2&&fit.font>0&&fit.d>=slot.d-1e-9&&fit.d<=slot.maxD+1e-9);
  for(const line of fit.lines)assert.ok(measure(line,fit.font)+fit.font*.5<=width*fit.d*.008-Math.max(1,width*.0018)+1e-6);
 }
 assert.equal(globalThis.wishTreeFitName(upper,samples[1],760,measure).d,upper.d);
});

import '../public/wish-tree-shapes.js';
import '../public/wish-tree-glitter.js';
test('every guest completes a full one-way orbit behind a slower rotating, color-balanced tree',()=>{
 const root=globalThis,slots=root.wishTreeSlots(),decor=root.wishTreeDecorations();
 const time=root.wishTreeOrbitMs,angle=root.wishTreeOrbitAngle;
 assert.equal(decor.length,410);
 for(const color of ['gold','silver','burgundy','emerald','pearl'])assert.equal(decor.filter(d=>d.kind===color).length,82);
 const coreFrames=Array.from({length:240},(_,i)=>decor.map(d=>root.wishTreeProject(d,root.wishTreeCoreAngle(i*time/120))));
 for(const slot of slots){
  const first=root.wishTreeProject(slot,angle(0)),half=root.wishTreeProject(slot,angle(time/2)),end=root.wishTreeProject(slot,angle(time));
  assert.deepEqual(first,end);assert.ok(Math.abs(first.z+half.z)<1e-8);
  let covered=false,front=false;
  for(let i=0;i<240;i++){
   const a=angle(i*time/120),b=angle((i+1)*time/120);
   const p=root.wishTreeProject(slot,a);
   assert.ok(Math.sin(b-a)>0,'phase must only advance');
   assert.ok(Math.abs(Math.hypot((p.x-50)/p.k,p.z)-Math.hypot(slot.x,slot.z))<1e-8);
   assert.equal(p.visibility,1);
   if(p.z<0&&coreFrames[i].some(d=>root.wishTreeDepthOrder(d.z)>root.wishTreeGuestDepth(slot,p.z)&&Math.hypot(p.x-d.x,p.y-d.y)<(p.d+d.d)/2))covered=true;
   if(p.z>0&&coreFrames[i].some(d=>root.wishTreeDepthOrder(d.z)<root.wishTreeGuestDepth(slot,p.z)&&Math.hypot(p.x-d.x,p.y-d.y)<(p.d+d.d)/2))front=true;
  }
  assert.ok(covered,'guest must pass behind a decorative ball');
  assert.ok(front,'guest must pass in front of a decorative ball');
 }
});

test('renderer revolves all decorations and keeps surviving guests in their orbit slots',async()=>{
 const root=globalThis,keys=['window','document','devicePixelRatio','requestAnimationFrame','cancelAnimationFrame','addEventListener','removeEventListener','wishTreeOrnamentSprite','createWishTreeScene'];
 const before=new Map(keys.map(k=>[k,Object.getOwnPropertyDescriptor(root,k)]));
 let callback;
 const gradient={addColorStop(){}};
 const ctx=new Proxy({}, {get(target,key){if(key in target)return target[key];if(key==='createRadialGradient'||key==='createLinearGradient')return ()=>gradient;return ()=>{};}});
 const node=()=>({style:{},hidden:false,children:[],classList:{toggle(){}},getBoundingClientRect:()=>({width:760,height:1160}),getContext:()=>ctx,setAttribute(){},append(child){this.children.push(child);},insertAdjacentElement(){},querySelector(){return null;},remove(){}});
 try{
  Object.assign(root,{window:root,document:{hidden:false,createElement:node},devicePixelRatio:1,requestAnimationFrame:cb=>(callback=cb,1),cancelAnimationFrame(){},addEventListener(){},removeEventListener(){},wishTreeOrnamentSprite:()=>''});
  await import('../public/wish-tree-scene.js');
  const ornaments=node(),canvas=node(),scene=root.createWishTreeScene(canvas,ornaments,root.wishTreeSlots());
  const a=node(),b=node();scene.update([a,b]);callback(0);
  const initial=ornaments.children.map(el=>[el.style.transform,el.style.zIndex,el.hidden]);
  const start=[a.style.transform,a.style.zIndex,b.style.transform,b.style.zIndex];
  callback(root.wishTreeOrbitMs/2);assert.notEqual(b.style.transform,start[2]);assert.equal(Math.sign(Number(b.style.zIndex)-10000),-Math.sign(Number(start[3])-10000));
  assert.ok(ornaments.children.every((el,i)=>el.style.transform!==initial[i][0]));
  callback(root.wishTreeOrbitMs);assert.deepEqual([a.style.transform,a.style.zIndex,b.style.transform,b.style.zIndex],start);
  callback(root.wishTreeCoreMs/2);assert.ok(ornaments.children.every((el,i)=>Math.sign(Number(el.style.zIndex)-10000)===-Math.sign(Number(initial[i][1])-10000)));
  callback(root.wishTreeCoreMs);assert.deepEqual(ornaments.children.map(el=>[el.style.transform,el.style.zIndex,el.hidden]),initial);
  callback(root.wishTreeOrbitMs*5);scene.update([b]);assert.equal(b.style.transform,start[2]);assert.equal(b.style.zIndex,start[3]);scene.destroy();
 }finally{for(const [k,d] of before)if(d)Object.defineProperty(root,k,d);else delete root[k];}
});

test('all front portraits are unobstructed by regular decorations or other front portraits',()=>{
 const root=globalThis,slots=root.wishTreeSlots(),decor=root.wishTreeDecorations();
 const maxDepth=Math.max(...decor.map(d=>Math.hypot(d.x,d.z)));
 for(let a=0;a<Math.PI*2;a+=.005){
  const front=slots.map(s=>({s,p:root.wishTreeProject(s,a)})).filter(({s,p})=>root.wishTreeFacing(s,p.z)>=.35);
  for(let i=0;i<front.length;i++){
   const {s,p}=front[i];
   assert.ok(root.wishTreeGuestDepth(s,p.z)>root.wishTreeDepthOrder(maxDepth));
   for(const other of slots){const q=root.wishTreeProject(other,a);if(root.wishTreeFacing(other,q.z)<.35)assert.ok(root.wishTreeGuestDepth(s,p.z)>root.wishTreeGuestDepth(other,q.z));}
   const plaque=root.wishTreePlaqueBounds(p);
   assert.ok(plaque.top>p.y+p.d/2&&plaque.bottom<290/190*100);
   for(let j=0;j<i;j++){const q=front[j].p;assert.ok(root.wishTreePortraitClear(p,q),'names and front portraits must have separate visible areas');}
  }
 }
});

test('star remains four times as fast as guest ornaments; core revolves 20% slower than the previous 48 s',()=>{
 const root=globalThis,t=root.wishTreeOrbitMs,c=root.wishTreeCoreMs;
 assert.equal(t,24000);assert.equal(c,60000);
 assert.equal(root.wishTreeStarAngle(0),root.wishTreeStarAngle(t/4));
 assert.equal(root.wishTreeStarAngle(t/16),root.wishTreeOrbitAngle(t/4));
 assert.equal(root.wishTreeStarAngle(t/16),root.wishTreeCoreAngle(c/4));
 assert.notEqual(root.wishTreeStarAngle(t/8),root.wishTreeStarAngle(0));
 assert.equal(root.wishTreeCoreAngle(0),root.wishTreeCoreAngle(c));
 assert.equal(48000/c,.8);
});
