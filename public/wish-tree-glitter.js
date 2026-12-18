(function(root){
 'use strict';
 const TAU=Math.PI*2,H=290/190*100,RIBBON_MS=18000;
 const mod=(a,b)=>((a%b)+b)%b;
 const turn=(ms,period)=>TAU*mod(ms,period)/period;
 // Original BALI particle choreography: two fine golden helices circling the
 // glossy baubles, with independently floating dust and a small star halo.
 function seeds(){
  let seed=8122027;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const out=[];
  for(let lane=0;lane<2;lane++)for(let i=0;i<132;i++){
   const t=.015+.965*(i+.22+.55*rand())/132;
   out.push({kind:'ribbon',lane,t,phase:TAU*rand(),radial:(rand()-.5)*1.5,angular:(rand()-.5)*.11,size:.85+rand()*1.25,glint:i%13===lane*3});
  }
  for(let i=0;i<144;i++)out.push({kind:'dust',life:rand(),phase:TAU*rand(),duration:12500+rand()*11500,radial:.8+rand()*4.6,size:.65+rand()*1.2,glint:i%9===0,period:16000+rand()*14000});
  for(let i=0;i<24;i++)out.push({kind:'crown',phase:TAU*rand(),radial:7.7+rand()*4.5,offset:(rand()-.5)*7.4,size:.75+rand()*1.1,glint:i%3===0,period:12500+rand()*7500});
  return out;
 }
 function position(p,elapsed){
  let angle,r,y,alpha,size=p.size;
  const pulse=.5+.5*Math.sin(elapsed*.0022+p.phase);
  if(p.kind==='ribbon'){
   const t=p.t,wave=.5+.5*Math.sin(elapsed*.0016-t*TAU*2.6+p.lane*.9);
   angle=turn(elapsed,RIBBON_MS)+p.lane*Math.PI+t*TAU*2.85+p.angular;
   r=4.2+33.5*t+p.radial+.28*Math.sin(elapsed*.0009+p.phase);
   y=H*(.155+.65*t)+.23*Math.sin(elapsed*.0011+p.phase);
   alpha=.44+.26*wave+.30*pulse**3;size*=.78+.38*pulse;
  }else if(p.kind==='dust'){
   const life=mod(p.life+elapsed/p.duration,1),t=.98-.94*life;
   angle=p.phase+turn(elapsed,p.period)+t*TAU*.95;
   r=4.6+33*t+p.radial+1.1*Math.sin(life*TAU+p.phase);
   y=H*(.153+.65*t)+.48*Math.sin(elapsed*.001+p.phase);
   alpha=Math.sin(Math.PI*life)**.85*(.24+.63*pulse**2);
   size*=.8+.5*pulse;
  }else{
   angle=p.phase+turn(elapsed,p.period);
   r=p.radial+.45*Math.sin(elapsed*.001+p.phase);
   y=H*.103+p.offset+.9*Math.sin(elapsed*.0009+p.phase);
   alpha=.13+.63*pulse**3;size*=.7+.55*pulse;
  }
  // Glitter points are true x/z positions, not a flat screen-space wiggle.
  const x=r*Math.cos(angle),z=r*Math.sin(angle);
  return {x,y,z,d:size,alpha,sprite:p.glint&&pulse>.40?'glint':'dot'};
 }
 function frame(list,elapsed){
  const front=[],rear=[];
  for(const p of list){const o=position(p,elapsed);(o.z>=0?front:rear).push(o);}
  return {front,rear};
 }
 root.wishTreeGlitter={seeds,position,frame,ribbonMs:RIBBON_MS};
})(typeof window==='undefined'?globalThis:window);
