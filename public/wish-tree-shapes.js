(function(root){
 'use strict';
 // The original BALI vector outlines, not a font approximation.
 const logo=[[[1338,152],[1338,149],[1319,130],[1299,124],[1279,122],[1235,122],[1204,124],[1186,127],[1178,127],[1176,125],[1170,107],[1170,104],[1176,98],[1267,37],[1275,30],[1274,28],[1264,28],[1214,38],[1129,62],[1135,67],[1145,84],[1145,98],[1139,120],[1124,142],[1129,146],[1152,147],[1183,144],[1206,144],[1325,156],[1334,156]],[[1057,116],[1051,111],[1011,89],[996,79],[971,52],[961,33],[954,28],[949,28],[946,30],[947,38],[941,48],[846,141],[841,147],[841,149],[851,153],[898,158],[908,157],[913,154],[916,146],[909,123],[909,110],[916,108],[969,109],[981,102],[987,102],[992,109],[1008,123],[1010,127],[1030,142],[1037,149],[1043,152],[1048,152],[1052,147],[1052,128],[1057,122]],[[956,71],[977,92],[976,94],[962,89],[951,89],[951,81]],[[1477,16],[1472,14],[1462,14],[1455,16],[1425,17],[1424,25],[1427,33],[1427,63],[1412,105],[1395,137],[1396,157],[1398,160],[1402,160],[1406,156],[1418,138],[1426,121],[1436,92],[1455,46],[1463,33],[1476,22],[1478,18]],[[557,4],[557,10],[562,24],[571,42],[597,86],[597,88],[593,92],[584,96],[582,99],[585,101],[598,104],[604,110],[605,113],[604,138],[602,141],[590,148],[590,151],[592,153],[607,156],[621,156],[705,145],[745,145],[768,148],[774,146],[775,139],[772,134],[758,123],[723,106],[702,102],[698,100],[699,98],[719,97],[740,93],[743,90],[744,84],[742,80],[737,76],[713,68],[668,61],[628,51],[614,44],[601,35],[592,26],[589,16],[580,13],[571,4],[567,2],[559,2]],[[645,137],[646,133],[658,119],[661,109],[665,105],[684,106],[705,110],[714,114],[718,118],[718,121],[711,125],[686,128],[649,140]],[[644,81],[650,78],[692,90],[656,94],[648,89]]];
 const ring=Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,r=8.2*(i%2?.46:1);return [r*Math.cos(a),r*Math.sin(a)];});
 const holes=logo.map(poly=>poly.map(([x,y])=>[(x-1017.5)*6.7/921,(y-81)*6.7/921]));
 const loops=[ring,...holes];
 const thickness=.83;
 function inside(x,y){
  let hit=false;
  for(const p of loops)for(let i=0,j=p.length-1;i<p.length;j=i++){
   const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }return hit;
 }
 function starMesh(){
  const out=[],edges=[];
  for(const p of loops)for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];if(a[0]!==b[0]||a[1]!==b[1])edges.push([a,b]);}
  const yy=[...new Set(loops.flat().map(p=>p[1]))].sort((a,b)=>a-b);
  function tri(a,b,c,normal){for(const p of [a,b,c])out.push(...p,...normal);}
  function xAt(e,y){return e[0][0]+(e[1][0]-e[0][0])*(y-e[0][1])/(e[1][1]-e[0][1]);}
  // Even-odd trapezoid decomposition of the solid minus the exact logo.
  // Both faces contain holes; the side walls close the solid at their edges.
  for(let i=0;i<yy.length-1;i++){
   const lo=yy[i],hi=yy[i+1],m=(lo+hi)/2;
   const active=edges.filter(([a,b])=>m>Math.min(a[1],b[1])&&m<Math.max(a[1],b[1])).sort((a,b)=>xAt(a,m)-xAt(b,m));
   for(let j=0;j+1<active.length;j+=2){
    const l=active[j],r=active[j+1];if(xAt(r,m)-xAt(l,m)<1e-8)continue;
    for(const z of [-thickness,thickness]){
     const a=[xAt(l,lo),lo,z],b=[xAt(r,lo),lo,z],c=[xAt(r,hi),hi,z],d=[xAt(l,hi),hi,z],n=[0,0,Math.sign(z)];
     tri(a,b,c,n);tri(a,c,d,n);
    }
   }
  }
  for(const [a,b] of edges){
   const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len;
   const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],sign=inside(mid[0]+nx*.00005,mid[1]+ny*.00005)?-1:1,n=[nx*sign,ny*sign,0];
   const p=[...a,-thickness],q=[...b,-thickness],r=[...b,thickness],s=[...a,thickness];
   tri(p,q,r,n);tri(p,r,s,n);
  }
  return out;
 }
 root.wishTreeStarMesh=starMesh;root.wishTreeStarLoops=loops;root.wishTreeStarInside=inside;root.wishTreeStarThickness=thickness;
})(typeof window==='undefined'?globalThis:window);
