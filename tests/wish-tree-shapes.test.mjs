import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/wish-tree-shapes.js';
test('star has actual through-cut geometry, both faces and inside walls',()=>{
 const loops=globalThis.wishTreeStarLoops,mesh=globalThis.wishTreeStarMesh();
 assert.equal(loops.length,8);assert.ok(mesh.length>1000&&mesh.length%18===0&&mesh.every(Number.isFinite));
 let front=0,back=0,wall=0;
 for(let i=0;i<mesh.length;i+=18){
  const a=mesh.slice(i,i+3),b=mesh.slice(i+6,i+9),c=mesh.slice(i+12,i+15);
  const area=Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2;
  if(mesh[i+5]===0){wall++;continue;}if(area<1e-10)continue;
  const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3;
  assert.ok(globalThis.wishTreeStarInside(x,y));
  if(mesh[i+5]>0)front+=area;else back+=area;
 }
 assert.ok(front>30&&wall>100);assert.ok(Math.abs(front-back)<1e-8);
});
