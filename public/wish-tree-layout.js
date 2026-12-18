(function(root){
 const TAU=Math.PI*2,H=290/190*100,ORBIT_MS=24000;
 // Independent, complete, one-way revolutions; never ping-pong.
 function orbitAngle(elapsed){return .2+TAU*((Math.max(0,elapsed)%ORBIT_MS)/ORBIT_MS);}
 function coreAngle(elapsed){return orbitAngle(elapsed/2);}
 function starAngle(elapsed){return orbitAngle(elapsed*4);}
 function depthOrder(z){return 10000+Math.round(z*100);}
 function point(t,a,hero=false){
  const R=5+32*t,d=8.6;
  return {t,a,x:R*Math.cos(a),z:R*Math.sin(a),y:H*(.195+.60*t),d,maxD:d,hero};
 }
 function clearance(a,b){return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)/(((a.maxD??a.d)+(b.maxD??b.d))/2);}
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
  return result;
 }
 function project(p,angle){
  const c=Math.cos(angle),s=Math.sin(angle),x=p.x*c-p.z*s,z=p.x*s+p.z*c,k=210/(210-z);
  return {x:50+x*k,y:H*.48+(p.y-H*.48)*k,z,k,d:p.hero===undefined?p.d*k:p.d,visibility:1};
 }
 // Fit at the unprojected stage width, then move the whole ornament as one
 // composited object. Splits prefer word boundaries but never discard characters.
 function fitName(slot,raw,width,measure){
  const name=String(raw||'Гость BALI'),font=Math.min(26,width*.014);
  const parts=typeof Intl!=='undefined'&&Intl.Segmenter?Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(name),s=>s.segment):Array.from(name);
  const needed=(line,size)=>measure(line,size);
  const padding=Math.max(2,width*.003);
  const available=d=>Math.max(1,width*d*.0105-padding);
  const maxD=slot.maxD??slot.d;
  let lines=[name],lineWidth=needed(name,font);
  // Keep a single diameter; split long names before reducing their font.
  if(lineWidth>available(maxD)&&parts.length>1){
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
  const maxFontWidth=font*Math.min(1,available(d)/Math.max(1,lineWidth));
  const maxFontHeight=Math.max(.5,(width*d*.0030-padding)/(1.14*lines.length));
  return {d,lines,font:Math.max(.5,Math.min(font,maxFontWidth,maxFontHeight))};
 }
 root.wishTreeOrbitAngle=orbitAngle;root.wishTreeStarAngle=starAngle;root.wishTreeCoreAngle=coreAngle;root.wishTreeDepthOrder=depthOrder;root.wishTreeOrbitMs=ORBIT_MS;root.wishTreeSlots=slots;root.wishTreeProject=project;root.wishTreeClearance=clearance;root.wishTreeFitName=fitName;
})(typeof window==='undefined'?globalThis:window);
