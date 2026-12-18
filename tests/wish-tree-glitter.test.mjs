import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/wish-tree-layout.js';
import '../public/wish-tree-glitter.js';
const g=globalThis.wishTreeGlitter,H=290/190*100;
test('gold spirals and floating dust are distinct, deterministic and depth separated',()=>{
 const seeds=g.seeds();assert.deepEqual(seeds,g.seeds());assert.equal(seeds.length,432);
 assert.equal(seeds.filter(p=>p.kind==='ribbon').length,264);
 assert.equal(seeds.filter(p=>p.kind==='dust').length,144);assert.equal(seeds.filter(p=>p.kind==='crown').length,24);
 for(let t=0;t<60000;t+=733){
  const f=g.frame(seeds,t);assert.equal(f.front.length+f.rear.length,432);assert.ok(f.front.length>100&&f.rear.length>100);
  assert.ok(f.front.every(p=>p.z>=0));assert.ok(f.rear.every(p=>p.z<0));
  for(const p of [...f.front,...f.rear]){assert.ok(p.alpha>=0&&p.alpha<=1&&p.d>0&&[p.x,p.y,p.z].every(Number.isFinite));
   const q=globalThis.wishTreeProject(p,0);assert.ok(q.x>0&&q.x<100&&q.y>0&&q.y<H);}
 }
});
test('a point in a golden helix crosses the front and back and completes a full revolution',()=>{
 const p=g.seeds().find(p=>p.kind==='ribbon'),r=g.ribbonMs;
 const first=g.position(p,0),half=g.position(p,r/2),end=g.position(p,r);
 assert.ok(Math.abs(first.z+half.z)<.6);assert.ok(Math.abs(first.x+half.x)<.6);
 assert.ok(Math.abs(first.z-end.z)<.6);assert.ok(Math.abs(first.x-end.x)<.6);
});
test('floating gold dust ascends and fades organically before wrapping',()=>{
 const p={...g.seeds().find(p=>p.kind==='dust'),life:0};const a=g.position(p,0),b=g.position(p,p.duration/2),c=g.position(p,p.duration*.9999);
 assert.ok(a.y>b.y&&b.y>c.y);assert.equal(a.alpha,0);assert.ok(c.alpha<.01);
});
