import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/wish-tree-crop.js';
const api=globalThis.wishTreeCrop,mid={x:.5,y:.5};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('default square is centered, pan and zoom never reveal blank edges',()=>{
 for(const [w,h] of [[1200,800],[800,1200],[1000,1000],[1,1]]){
  let c=api.start(w,h),r=api.rect(c);near(r.side,Math.min(w,h));near(r.x,(w-r.side)/2);near(r.y,(h-r.side)/2);
  for(const z of [.1,1,2.4,5,50])for(const end of [{x:-10,y:-10},{x:10,y:10},{x:.3,y:.1}]){
   c=api.transform(c,mid,end,z);r=api.rect(c);
   assert.ok(r.x>=-1e-8&&r.y>=-1e-8&&r.x+r.side<=w+1e-8&&r.y+r.side<=h+1e-8);
   assert.ok(c.zoom>=1&&c.zoom<=5);
  }
 }
});
test('pinch or wheel zoom keeps the chosen source pixel under the gesture',()=>{
 const c=api.transform(api.start(1600,1200),mid,mid,2),old={x:.4,y:.4},next={x:.55,y:.65};
 const r=api.rect(c),d=api.transform(c,old,next,3.5),s=api.rect(d);
 near(r.x+old.x*r.side,s.x+next.x*s.side);near(r.y+old.y*r.side,s.y+next.y*s.side);
});
test('preview and exported 720px photo receive the same exact crop rectangle',()=>{
 const c=api.transform(api.start(1400,900),mid,{x:.35,y:.54},2.4),a=[],b=[],img={};
 const ctx=arr=>({clearRect(){},drawImage(...args){arr.push(args);}});
 api.draw(ctx(a),img,c,480);api.draw(ctx(b),img,c,720);
 assert.deepEqual(a[0].slice(0,7),b[0].slice(0,7));assert.deepEqual(a[0].slice(7),[480,480]);assert.deepEqual(b[0].slice(7),[720,720]);
});
