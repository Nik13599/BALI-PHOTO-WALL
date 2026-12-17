import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/wish-tree-layout.js';
test('wish tree slots: top-down then denser; larger lower balls; all fit 19:29 stage',()=>{
 const s=globalThis.wishTreeSlots();
 assert.ok(s.length>40);
 assert.equal(s[0].row,0);
 for(let i=1;i<12;i++){assert.ok(s[i].y>s[i-1].y);assert.ok(s[i].d>s[i-1].d);}
 assert.ok(s[12].row<11);
 assert.equal(new Set(s.map(p=>p.x+':'+p.y)).size,s.length);
 for(const p of s){assert.ok(p.x-p.d/2>0&&p.x+p.d/2<100);assert.ok(p.y>12&&p.y<83);}
});
