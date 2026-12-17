import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/wish-tree-layout.js';
test('deterministic collision-spaced 3D positions, equal diameters, no rear fade or stage clipping',()=>{
 const s=globalThis.wishTreeSlots();assert.ok(s.length>40);assert.deepEqual(s,globalThis.wishTreeSlots());
 assert.ok(s[0].hero&&s[0].t<.1);
 for(let i=1;i<12;i++)assert.ok(s[i].t>s[i-1].t);
 for(const p of s)assert.equal(p.d,s[0].d);
 for(let i=0;i<s.length;i++)for(let j=0;j<i;j++)assert.ok(globalThis.wishTreeClearance(s[i],s[j])>=1.18-1e-10);
 for(let angle=0;angle<Math.PI*2;angle+=.025){
  const hero=globalThis.wishTreeProject(s[0],angle);
  for(const p of s){const q=globalThis.wishTreeProject({...p,d:p.maxD},angle);assert.equal(q.visibility,1);assert.equal(q.d,hero.d);assert.ok(q.x-q.d/2>0&&q.x+q.d/2<100);assert.ok(q.y-q.d/2>0&&q.y+q.d/2<290/190*100*.9);}
 }
});

test('long guest names remain complete without enlarging any sphere',()=>{
 const s=globalThis.wishTreeSlots(),upper=s[1],measure=(text,font)=>Array.from(text).length*font*.65;
 const samples=['Анна','Александра Константинова','ШШШШШШШШШШШШШШШШШШШШШШШШ','👩‍🎤✨ Александра','Иван Петров'];
 for(const width of [320,760,1900])for(const name of samples)for(const slot of [s[0],upper,s[11]]){
  const fit=globalThis.wishTreeFitName(slot,name,width,measure);
  assert.equal(fit.lines.join(''),name);
  assert.ok(fit.lines.length<=2&&fit.font>0&&fit.d>=slot.d-1e-9&&fit.d<=slot.maxD+1e-9);
  for(const line of fit.lines)assert.ok(measure(line,fit.font)<=Math.max(1,width*fit.d*.0078-Math.max(2,width*.003))+1e-6);
 }
 assert.equal(globalThis.wishTreeFitName(upper,samples[1],760,measure).d,upper.d);
});
