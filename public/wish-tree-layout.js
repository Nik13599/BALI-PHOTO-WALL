(function(root){
  const TAU=Math.PI*2,H=290/190*100;
  const radius=t=>3.5+34*t;
  const diameter=t=>3.8+5.4*t;
  function point(t,a){
    const R=radius(t);
    return {t,a,x:R*Math.cos(a),z:R*Math.sin(a),y:H*(.155+.65*t),d:diameter(t),row:Math.min(11,Math.floor(t*12))};
  }
  function clearance(a,b){return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)/((a.d+b.d)/2);}
  function slots(){
    let seed=12026;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const result=[];
    // Sparse first pass runs from crown to base, on different sides.
    for(let i=0;i<12;i++){
      const t=.045+i*.91/11+(random()-.5)*.026;
      const a=i*2.399963+(random()-.5)*.8;
      const p=point(t,a);
      if(result.every(q=>clearance(p,q)>=1.18))result.push(p);
    }
    // Fill the widest remaining gaps over the entire conical surface.
    // Seeded irregular candidates avoid rigid rows, columns and spirals.
    let candidates=Array.from({length:1800},()=>point(.035+.93*random(),TAU*random()));
    const scored=candidates.map(p=>({p,score:Math.min(...result.map(q=>clearance(p,q)))}));
    while(result.length<150){
      let best=-1,score=1.18;
      for(let i=0;i<scored.length;i++)if(scored[i].score>score){best=i;score=scored[i].score;}
      if(best<0)break;
      const next=scored[best].p;
      result.push(next);scored.splice(best,1);
      for(const entry of scored)entry.score=Math.min(entry.score,clearance(entry.p,next));
    }
    return result;
  }
  function project(p,angle){
    const c=Math.cos(angle),s=Math.sin(angle),x=p.x*c-p.z*s,z=p.x*s+p.z*c,k=210/(210-z);
    return {x:50+x*k,y:H*.48+(p.y-H*.48)*k,z,k,d:p.d*k,visibility:Math.max(0,Math.min(1,(z/Math.max(1,Math.hypot(p.x,p.z))+.22)/.36))};
  }
  root.wishTreeSlots=slots;
  root.wishTreeProject=project;
  root.wishTreeClearance=clearance;
})(typeof window==='undefined'?globalThis:window);
