import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/wish-tree-sphere.js';
test('a guest photo is rendered as transparent spherical glass without changing the source',()=>{
 const s=64,source=new Uint8ClampedArray(s*s*4);
 for(let y=0;y<s;y++)for(let x=0;x<s;x++){const i=4*(y*s+x);source.set([120+x,80+y,60+x,255],i);}
 const initial=source.slice(),out=globalThis.wishTreeSphere.renderPixels(source,s);
 assert.deepEqual(source,initial);
 assert.equal(out.length,source.length);
 assert.equal(out[3],0);
 const center=(Math.floor(s/2)*s+Math.floor(s/2))*4;assert.equal(out[center+3],255);
 assert.ok(out[center]>100&&out[center+1]>70&&out[center+2]>50);
 assert.ok(out.some((v,i)=>i%4===3&&v>0&&v<255));
 assert.deepEqual(out,globalThis.wishTreeSphere.renderPixels(source,s));
});
