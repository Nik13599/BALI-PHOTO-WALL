(function(root){
 const TAU=Math.PI*2,H=290/190*100;
 function point(t,a,hero=false){
  const R=5+32*t,d=hero?11:5+3.1*t;
  return {t,a,x:R*Math.cos(a),z:R*Math.sin(a),y:H*(.195+.60*t),d,hero};
 }
 function clearance(a,b){return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)/((a.d+b.d)/2);}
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
  return {x:50+x*k,y:H*.48+(p.y-H*.48)*k,z,k,d:p.d*k,visibility:1};
 }
 root.wishTreeSlots=slots;root.wishTreeProject=project;root.wishTreeClearance=clearance;
})(typeof window==='undefined'?globalThis:window);
