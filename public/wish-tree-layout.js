(function(root){
  // First pass: one ball per level, from top to bottom. Later passes
  // fill symmetric gaps at the same levels, without moving earlier balls.
  function slots(){
    const rows=12,levels=Array.from({length:rows},(_,r)=>{
      const t=r/(rows-1),diam=3.5+4.0*t,half=1.5+34*t,spacing=diam*1.23;
      const shift=r===0?0:(r%2?1:-1)*Math.min(half*.24,spacing*.34);
    const n=Math.floor((half-Math.abs(shift))/spacing),a=[{x:50+shift,y:18+62*t,d:diam,row:r}];
      for(let j=1;j<=n;j++){
        const s=r%2?1:-1;
        a.push({x:50+shift+s*j*spacing,y:18+62*t,d:diam,row:r},{x:50+shift-s*j*spacing,y:18+62*t,d:diam,row:r});
      }
      return a;
    });
    const result=[];
    for(let pass=0;pass<Math.max(...levels.map(a=>a.length));pass++)for(const row of levels)if(row[pass])result.push(row[pass]);
    return result;
  }
  root.wishTreeSlots=slots;
})(typeof window==='undefined'?globalThis:window);
