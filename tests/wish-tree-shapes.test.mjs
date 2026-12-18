import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/wish-tree-shapes.js';
test('star has actual through-cut geometry, both faces and inside walls',()=>{
 const root=globalThis,frontLoops=root.wishTreeStarLoopsForAngle(0),rearLoops=root.wishTreeStarLoopsForAngle(Math.PI);
 assert.equal(frontLoops.length,8);assert.equal(rearLoops.length,8);
 for(let i=1;i<frontLoops.length;i++)for(let j=0;j<frontLoops[i].length;j++){
  const p=frontLoops[i][j],q=rearLoops[i][j];assert.equal(q[0],-p[0]);assert.equal(q[1],p[1]);
 }
 for(const mirror of [false,true]){
  const mesh=root.wishTreeStarMesh(mirror),walls=root.wishTreeStarWalls(mirror);
  assert.ok(mesh.length>1000&&mesh.length%18===0&&mesh.every(Number.isFinite));
  assert.ok(walls.filter(x=>x.kind==='cut').length>100);
  assert.equal(walls.filter(x=>x.kind==='bevel').length,20);
  let front=0,back=0;
  const length=mesh.length-walls.length*36;
  for(let i=0;i<length;i+=18){
   const a=mesh.slice(i,i+3),b=mesh.slice(i+6,i+9),c=mesh.slice(i+12,i+15);
   const area=Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2;
   if(area<1e-10)continue;
   const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3;
   assert.ok(root.wishTreeStarInside(x,y,mirror));
   if(mesh[i+5]>0)front+=area;else back+=area;
  }
  assert.ok(front>30);assert.ok(Math.abs(front-back)<1e-8);
 }
});

test('decorative balls are deterministic, collision-spaced and use only five festive colors',()=>{
 const a=globalThis.wishTreeDecorations();
 assert.equal(a.length,410);assert.deepEqual(a,globalThis.wishTreeDecorations());
 for(const kind of ['gold','silver','burgundy','emerald','pearl'])assert.equal(a.filter(p=>p.kind===kind).length,82);
 for(let i=0;i<a.length;i++){assert.ok(['gold','silver','burgundy','emerald','pearl'].includes(a[i].kind));for(let j=0;j<i;j++)assert.ok(Math.hypot(a[i].x-a[j].x,a[i].y-a[j].y,a[i].z-a[j].z)>(a[i].d+a[j].d)*.61);}
});

test('guest reservations retain equal numbers of visible decorations',()=>{
 const a=globalThis.wishTreeDecorations();
 const guest={...a[0],d:8.6};
 const visible=globalThis.wishTreeVisibleDecorations(a,[guest]);
 assert.ok(visible.size<410);
 assert.equal(visible.size%5,0);
 for(const kind of ['gold','silver','burgundy','emerald','pearl'])assert.equal([...visible].filter(p=>p.kind===kind).length,visible.size/5);
 for(const p of visible)assert.ok(Math.hypot(guest.x-p.x,guest.y-p.y,guest.z-p.z)>=(guest.d+p.d)*.56);
 assert.equal(globalThis.wishTreeVisibleDecorations(a,[]).size,410);
});

test('60 additional decorations densely fill the upper cone, with equal colors',()=>{
 const a=globalThis.wishTreeDecorations(),top=a.filter(p=>p.topFill),H=290/190*100;
 assert.equal(top.length,60);
 for(const color of ['gold','silver','burgundy','emerald','pearl'])assert.equal(top.filter(p=>p.kind===color).length,12);
 const t=p=>(p.y/H-.155)/.65;
 assert.ok(top.every(p=>t(p)>=.012-1e-8&&t(p)<.305));
 assert.ok(top.filter(p=>t(p)<.095).length>=12);
 assert.ok(top.filter(p=>t(p)<.19).length>=35);
});
