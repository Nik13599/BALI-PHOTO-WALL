import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/wish-tree-layout.js';
test('deterministic collision-spaced 3D positions, hero largest, no rear fade or stage clipping',()=>{
 const s=globalThis.wishTreeSlots();assert.ok(s.length>40);assert.deepEqual(s,globalThis.wishTreeSlots());
 assert.ok(s[0].hero&&s[0].t<.1);
 for(let i=1;i<12;i++)assert.ok(s[i].t>s[i-1].t);
 for(let i=2;i<12;i++)assert.ok(s[i].d>s[i-1].d);
 for(let i=0;i<s.length;i++)for(let j=0;j<i;j++)assert.ok(globalThis.wishTreeClearance(s[i],s[j])>=1.18-1e-10);
 for(let angle=0;angle<Math.PI*2;angle+=.025){
  const hero=globalThis.wishTreeProject(s[0],angle);
  for(const p of s){const q=globalThis.wishTreeProject(p,angle);assert.equal(q.visibility,1);assert.ok(q.d<=hero.d+1e-9);assert.ok(q.x-q.d/2>0&&q.x+q.d/2<100);assert.ok(q.y-q.d/2>0&&q.y+q.d/2<290/190*100*.9);}
 }
});
