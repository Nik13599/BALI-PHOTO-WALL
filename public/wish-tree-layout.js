(function(root){
 const TAU=Math.PI*2,H=290/190*100,ORBIT_MS=24000,CORE_MS=60000;
 // Independent, complete, one-way revolutions; never ping-pong.
 function orbitAngle(elapsed){return .2+TAU*((Math.max(0,elapsed)%ORBIT_MS)/ORBIT_MS);}
 function coreAngle(elapsed){return orbitAngle(elapsed*ORBIT_MS/CORE_MS);}
 function starAngle(elapsed){return orbitAngle(elapsed*4);}
 function depthOrder(z){return 10000+Math.round(z*100);}
 // First third of the front hemisphere is the unobstructed viewing zone.
 // On the rear hemisphere the regular z-order is retained.
 function facing(slot,z){return z/Math.hypot(slot.x,slot.z);}
 function guestDepth(slot,z){
  const f=facing(slot,z),front=Math.max(0,Math.min(1,(f-.04)/.28));
  return depthOrder(z+(f>=.35?100:front*50));
 }
 function point(t,a,hero=false){
  const R=5+32*t,d=10.4;
  return {t,a,x:R*Math.cos(a),z:R*Math.sin(a),y:H*(.195+.60*t),d,maxD:d,hero};
 }
 function clearance(a,b){return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)/(((a.maxD??a.d)+(b.maxD??b.d))/2);}
 // Reserve the entire name plaque outside the circle, not only the sphere.
 function plaqueBounds(p){return {left:p.x-p.d*.4,right:p.x+p.d*.4,top:p.y+p.d*.5+.18,bottom:p.y+p.d*.5+.18+p.d*.32};}
 function plaqueHitsPortrait(p,q){
  const b=plaqueBounds(p),dx=Math.max(b.left-q.x,q.x-b.right,0),dy=Math.max(b.top-q.y,q.y-b.bottom,0);
  return Math.hypot(dx,dy)<q.d*.5;
 }
 function separated(p,q){
  const a=plaqueBounds(p),b=plaqueBounds(q),margin=.1;
  return Math.hypot(p.x-q.x,p.y-q.y)>=(p.d+q.d)*.52&&!plaqueHitsPortrait(p,{...q,d:q.d+margin*2})&&!plaqueHitsPortrait(q,{...p,d:p.d+margin*2})&&
    (a.right+margin<=b.left||b.right+margin<=a.left||a.bottom+margin<=b.top||b.bottom+margin<=a.top);
 }
 function slots(){
  let seed=12026;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const result=[point(.015,.8,true)];
  for(let i=1;i<12;i++){
   const p=point(.15+(i-1)*.81/10+(random()-.5)*.021,i*2.399963+(random()-.5)*.8);
   if(result.every(q=>clearance(p,q)>=1.18))result.push(p);
  }
  const candidates=Array.from({length:2200},()=>point(.14+.82*random(),TAU*random())).map(p=>({p,score:Math.min(...result.map(q=>clearance(p,q)))}));
  while(result.length<150){
   let best=-1,score=1.18;
   for(let i=0;i<candidates.length;i++)if(candidates[i].score>score){best=i;score=candidates[i].score;}
   if(best<0)break;
   const next=candidates[best].p;result.push(next);candidates.splice(best,1);
   for(const entry of candidates)entry.score=Math.min(entry.score,clearance(entry.p,next));
  }
  const angles=Array.from({length:120},(_,i)=>TAU*i/120),kept=[];
  const frontFrames=p=>angles.map(a=>{const q=project(p,a);return facing(p,q.z)>=.30?q:null;});
  function reserve(p){
   if(!kept.every(k=>clearance(k.p,p)>=1.18))return false;
   const frames=frontFrames(p);
   if(kept.every(k=>frames.every((q,i)=>!q||!k.frames[i]||separated(q,k.frames[i])))){kept.push({p,frames});return true;}return false;
  }
  for(let i=0;i<result.length;i++){
   const p=result[i];if(reserve(p)||i>=12)continue;
   for(const dt of [.008,.016,.024,-.008,-.016,-.024]){
    if([0,.18,-.18,.36,-.36,.62,-.62,1,-1].some(da=>reserve(point(p.t+dt,p.a+da,p.hero))))break;
   }
  }
  // Fill the freed 3D spaces with alternatives that also respect the
  // front-view separation. The top-to-bottom original pattern is retained;
  // if necessary, a seed is nudged slightly to fit its external plaque.
  const alternatives=candidates.map(({p})=>({p,score:Math.min(...kept.map(k=>clearance(k.p,p)))})).filter(x=>x.score>=1.18).sort((a,b)=>b.score-a.score);
  for(const {p} of alternatives)reserve(p);
  return kept.map(k=>k.p);
 }
 function project(p,angle){
  const c=Math.cos(angle),s=Math.sin(angle),x=p.x*c-p.z*s,z=p.x*s+p.z*c,k=210/(210-z);
  return {x:50+x*k,y:H*.48+(p.y-H*.48)*k,z,k,d:p.hero===undefined?p.d*k:p.d,visibility:1};
 }
 // Fit at the unprojected stage width, then move the whole ornament as one
 // composited object. Splits prefer word boundaries but never discard characters.
 function fitName(slot,raw,width,measure){
  const name=String(raw||'Гость BALI'),font=Math.min(38,width*.0185);
  const parts=typeof Intl!=='undefined'&&Intl.Segmenter?Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(name),s=>s.segment):Array.from(name);
  const needed=(line,size)=>measure(line,size);
  const padding=Math.max(2,width*.003);
  const available=d=>Math.max(1,width*d*.008-Math.max(1,width*.0018));
  const maxD=slot.maxD??slot.d;
  let lines=[name],lineWidth=needed(name,font);
  // Keep a single diameter; split long names before reducing their font.
  if(lineWidth+font*.5>available(maxD)&&/\s/u.test(name)&&parts.length>1){
   let best=null;
   for(let i=1;i<parts.length;i++){
    const a=parts.slice(0,i).join(''),b=parts.slice(i).join('');
    const w=Math.max(needed(a,font),needed(b,font));
    const score=w*(/\s$/u.test(a)||/^\s/u.test(b)?1:1.10);
    if(!best||score<best.score)best={lines:[a,b],w,score};
   }
   if(best){lines=best.lines;lineWidth=best.w;}
  }
  const d=slot.d;
  const maxFontWidth=font*Math.min(1,available(d)/Math.max(1,lineWidth+font*.5));
  const maxFontHeight=Math.max(.5,(width*d*.0029-padding)/(1.14*lines.length));
  return {d,lines,font:Math.max(.5,Math.min(font,maxFontWidth,maxFontHeight))};
 }
 root.wishTreeOrbitAngle=orbitAngle;root.wishTreeStarAngle=starAngle;root.wishTreeCoreAngle=coreAngle;root.wishTreeDepthOrder=depthOrder;root.wishTreeGuestDepth=guestDepth;root.wishTreeFacing=facing;root.wishTreeCoreMs=CORE_MS;root.wishTreeOrbitMs=ORBIT_MS;root.wishTreeSlots=slots;root.wishTreeProject=project;root.wishTreeClearance=clearance;root.wishTreeFitName=fitName;root.wishTreePlaqueBounds=plaqueBounds;root.wishTreePortraitClear=separated;
})(typeof window==='undefined'?globalThis:window);
