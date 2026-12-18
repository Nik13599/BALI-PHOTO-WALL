(function(root){
 'use strict';
 // The original BALI vector outlines, not a font approximation.
 const logo=[[[1338,152],[1338,149],[1319,130],[1299,124],[1279,122],[1235,122],[1204,124],[1186,127],[1178,127],[1176,125],[1170,107],[1170,104],[1176,98],[1267,37],[1275,30],[1274,28],[1264,28],[1214,38],[1129,62],[1135,67],[1145,84],[1145,98],[1139,120],[1124,142],[1129,146],[1152,147],[1183,144],[1206,144],[1325,156],[1334,156]],[[1057,116],[1051,111],[1011,89],[996,79],[971,52],[961,33],[954,28],[949,28],[946,30],[947,38],[941,48],[846,141],[841,147],[841,149],[851,153],[898,158],[908,157],[913,154],[916,146],[909,123],[909,110],[916,108],[969,109],[981,102],[987,102],[992,109],[1008,123],[1010,127],[1030,142],[1037,149],[1043,152],[1048,152],[1052,147],[1052,128],[1057,122]],[[956,71],[977,92],[976,94],[962,89],[951,89],[951,81]],[[1477,16],[1472,14],[1462,14],[1455,16],[1425,17],[1424,25],[1427,33],[1427,63],[1412,105],[1395,137],[1396,157],[1398,160],[1402,160],[1406,156],[1418,138],[1426,121],[1436,92],[1455,46],[1463,33],[1476,22],[1478,18]],[[557,4],[557,10],[562,24],[571,42],[597,86],[597,88],[593,92],[584,96],[582,99],[585,101],[598,104],[604,110],[605,113],[604,138],[602,141],[590,148],[590,151],[592,153],[607,156],[621,156],[705,145],[745,145],[768,148],[774,146],[775,139],[772,134],[758,123],[723,106],[702,102],[698,100],[699,98],[719,97],[740,93],[743,90],[744,84],[742,80],[737,76],[713,68],[668,61],[628,51],[614,44],[601,35],[592,26],[589,16],[580,13],[571,4],[567,2],[559,2]],[[645,137],[646,133],[658,119],[661,109],[665,105],[684,106],[705,110],[714,114],[718,118],[718,121],[711,125],[686,128],[649,140]],[[644,81],[650,78],[692,90],[656,94],[648,89]]];
 const ring=Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,r=8.2*(i%2?.46:1);return [r*Math.cos(a),r*Math.sin(a)];});
 const faceRing=ring.map(([x,y])=>[x*.935,y*.935]);
 const holes=logo.map(poly=>poly.map(([x,y])=>[(x-1017.5)*6.7/921,(y-81)*6.7/921]));
 // A single real through-hole would read mirrored from the rear. This digital
 // star switches between two real hollow meshes at the edge-on orientation,
 // preserving an unobstructed aperture without reversing the readable logo.
 const frontLoops=[faceRing,...holes],rearLoops=[faceRing,...holes.map(p=>p.map(([x,y])=>[-x,y]))];
 const thickness=.83,sideThickness=.57,crown=.44,R=8.2;
 const loopsForAngle=a=>Math.cos(a)>=0?frontLoops:rearLoops;
 const loopsForMirror=mirror=>mirror?rearLoops:frontLoops;
 function contains(loops,x,y){
  let hit=false;
  for(const p of loops)for(let i=0,j=p.length-1;i<p.length;j=i++){
   const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }return hit;
 }
 function inside(x,y,mirror=false){return contains(loopsForMirror(mirror),x,y);}
 function facePoint(p,sign){const [x,y]=p;return [x,y,sign*(thickness+crown*(1-(x*x+y*y)/(R*R)))];}
 function faceNormal(p,sign){const [x,y]=p,k=2*crown/(R*R),n=[k*x,k*y,sign],l=Math.hypot(...n);return n.map(v=>v/l);}
 function normal(a,b,c,expected){
  const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
  let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;
  if(n.reduce((sum,x,i)=>sum+x*expected[i],0)<0)l=-l;
  return n.map(x=>x/l);
 }
 function edgeOut(a,b,loops){
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
  const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],sign=contains(loops,mid[0]+nx*.00005,mid[1]+ny*.00005)?-1:1;
  return [nx*sign,ny*sign];
 }
 function starWalls(mirror=false){
  const loops=loopsForMirror(mirror),out=[];
  function quad(a,b,c,d,expected,kind){out.push({p:[a,b,c,d],n:normal(a,b,c,expected),kind});}
  // Polished outer bevel wraps both gently crowned faces and a solid side band.
  for(let i=0;i<ring.length;i++){
   const j=(i+1)%ring.length,a=ring[i],b=ring[j],fa=faceRing[i],fb=faceRing[j],n=edgeOut(a,b,[ring]);
   quad([...a,-sideThickness],[...b,-sideThickness],[...b,sideThickness],[...a,sideThickness],[...n,0],'side');
   for(const sign of [-1,1])quad([...a,sign*sideThickness],[...b,sign*sideThickness],facePoint(fb,sign),facePoint(fa,sign),[...n,sign*.8],'bevel');
  }
  // Aperture sidewalls remain hollow and use the exact BALI vector outlines.
  for(const poly of loops.slice(1))for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length];if(a[0]===b[0]&&a[1]===b[1])continue;
   const n=edgeOut(a,b,loops);
   quad(facePoint(a,-1),facePoint(b,-1),facePoint(b,1),facePoint(a,1),[...n,0],'cut');
  }
  return out;
 }
 function starMesh(mirror=false){
  const loops=loopsForMirror(mirror),out=[],edges=[];
  for(const p of loops)for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];if(a[0]!==b[0]||a[1]!==b[1])edges.push([a,b]);}
  const yy=[...new Set(loops.flat().map(p=>p[1]))].sort((a,b)=>a-b);
  function tri(a,b,c,n){for(const p of [a,b,c])out.push(...p,...(typeof n==='function'?n(p):n));}
  function xAt(e,y){return e[0][0]+(e[1][0]-e[0][0])*(y-e[0][1])/(e[1][1]-e[0][1]);}
  // Both metal faces are triangulated around the cutouts, never filled with
  // black text or an opaque logo image.
  for(let i=0;i<yy.length-1;i++){
   const lo=yy[i],hi=yy[i+1],m=(lo+hi)/2;
   const active=edges.filter(([a,b])=>m>Math.min(a[1],b[1])&&m<Math.max(a[1],b[1])).sort((a,b)=>xAt(a,m)-xAt(b,m));
   for(let j=0;j+1<active.length;j+=2){
    const l=active[j],r=active[j+1];if(xAt(r,m)-xAt(l,m)<1e-8)continue;
    for(const sign of [-1,1]){
     const a=facePoint([xAt(l,lo),lo],sign),b=facePoint([xAt(r,lo),lo],sign),c=facePoint([xAt(r,hi),hi],sign),d=facePoint([xAt(l,hi),hi],sign),n=p=>faceNormal(p,sign);
     tri(a,b,c,n);tri(a,c,d,n);
    }
   }
  }
  for(const {p:[a,b,c,d],n} of starWalls(mirror)){tri(a,b,c,n);tri(a,c,d,n);}
  return out;
 }
 const colors=['gold','silver','burgundy','emerald','pearl'];
 function decorations(){
  let seed=8122026;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),H=290/190*100,T=2*Math.PI;
  const result=[];
  for(let i=0;i<30000&&result.length<350;i++){
   const t=.045+.91*Math.pow(rand(),.67),a=rand()*T,r=(2.8+32*t)*(.32+.68*rand());
   const d=(2.65+3.9*Math.pow(rand(),1.7))*(.72+.28*t);rand();
   const q={x:r*Math.cos(a),y:H*(.155+.65*t),z:r*Math.sin(a),d,kind:'',sprite:Math.floor(rand()*3),phase:rand()*T};
   if(result.every(p=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>(p.d+q.d)*.61))result.push(q);
  }
  // One of each color in every five consecutive height-sorted positions.
  // Randomized assignment retains the organic distribution without color bias.
  const sorted=[...result].sort((a,b)=>a.y-b.y);
  for(let i=0;i<sorted.length;i+=colors.length){
   const palette=[...colors];
   for(let j=palette.length-1;j>0;j--){const k=Math.floor(rand()*(j+1));[palette[j],palette[k]]=[palette[k],palette[j]];}
   for(let j=0;j<palette.length&&i+j<sorted.length;j++)sorted[i+j].kind=palette[j];
  }
  // Fill the top separately: leave the original lower/middle layout and its
  // colors intact. Compact glossy baubles follow the cone below the star.
  const top=[],bands=[
   {lo:.012,hi:.095,n:12},
   {lo:.087,hi:.190,n:23},
   {lo:.180,hi:.305,n:25}
  ];
  for(const band of bands){
   let placed=0;
   for(let i=0;i<18000&&placed<band.n;i++){
    const t=band.lo+(band.hi-band.lo)*rand(),a=rand()*T,r=(2.8+32*t)*(.59+.53*rand());
    const d=2.05+1.6*t+.75*rand();
    const q={x:r*Math.cos(a),y:H*(.155+.65*t),z:r*Math.sin(a),d,kind:'',sprite:Math.floor(rand()*3),phase:rand()*T,topFill:true};
    if(result.every(p=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>(p.d+q.d)*.61)){result.push(q);top.push(q);placed++;}
   }
  }
  top.sort((a,b)=>a.y-b.y);
  for(let i=0;i<top.length;i+=colors.length){
   const palette=[...colors];
   for(let j=palette.length-1;j>0;j--){const k=Math.floor(rand()*(j+1));[palette[j],palette[k]]=[palette[k],palette[j]];}
   for(let j=0;j<palette.length&&i+j<top.length;j++)top[i+j].kind=palette[j];
  }
  return result;
 }
 function visibleDecorations(decor,guests){
  const groups=colors.map(kind=>decor.filter(p=>p.kind===kind&&!guests.some(g=>Math.hypot(g.x-p.x,g.y-p.y,g.z-p.z)<(g.d+p.d)*.56)));
  const count=Math.min(...groups.map(a=>a.length));
  // Hide only the extra ornaments needed to keep all five colors balanced.
  // Prefer retaining the more outward-facing spheres.
  return new Set(groups.flatMap(a=>[...a].sort((p,q)=>Math.hypot(q.x,q.z)-Math.hypot(p.x,p.z)).slice(0,count)));
 }
 // Linear-light studio environment reflected by a spherical glass/metal surface.
 // The cached high-resolution sprites have a genuinely calculated sphere normal
 // at each pixel; no flat circle gradients or lettering are used.
 function ornamentSprite(kind,variant){
  const SIZE=384,scale=SIZE/256,R=98,cx=128,cy=143;
  const c=document.createElement('canvas');c.width=c.height=SIZE;const ctx=c.getContext('2d');
  const img=ctx.createImageData(SIZE,SIZE),data=img.data;
  const materials={
   gold:{base:[.97,.70,.34],metal:.96,coat:.18},
   silver:{base:[.94,.96,1],metal:.98,coat:.13},
   burgundy:{base:[.33,.012,.035],metal:.36,coat:.91},
   emerald:{base:[.012,.27,.11],metal:.32,coat:.93},
   pearl:{base:[.94,.87,.76],metal:.18,coat:.85}
  };
  const mat=materials[kind];if(!mat)throw Error('Unknown ornament material');
  const clamp=x=>Math.max(0,Math.min(1,x)),smooth=(lo,hi,x)=>{const a=clamp((x-lo)/(hi-lo));return a*a*(3-2*a);};
  // Separate warm key, neutral softbox, narrow rim and overhead white strips.
  const panels=[
   [-.67,-.50,.86,.33,.70,4.5,[1,.97,.92]],
   [.85,-.24,.42,.070,.69,4.6,[.93,.98,1]],
   [.14,-.96,-.24,.60,.25,2.1,[1,.92,.79]],
   [-.66,.35,-.65,.18,.43,1.7,[1,.78,.47]],
   [.32,.58,-.64,.60,.12,1.15,[.78,.86,1]],
   [-.31,.30,.90,.09,.19,.72,[1,.92,.74]]
  ].map(([ax,ay,az,w,h,power,tint])=>{
   const l=Math.hypot(ax,ay,az);ax/=l;ay/=l;az/=l;
   const ul=Math.hypot(ax,az),ux=az/ul,uz=-ax/ul;
   return {ax,ay,az,ux,uz,vx:ay*uz,vy:az*ux-ax*uz,vz:-ay*ux,w,h,power,tint};
  });
  const bulbs=Array.from({length:18},(_,i)=>{
   const a=i*2.399963,yy=-.60+.95*((i*7%19)/18),r=Math.sqrt(1-yy*yy);
   return {x:r*Math.cos(a),y:yy,z:r*Math.sin(a),p:.16+.12*(i%4)};
  });
  const env=[0,0,0];
  function environment(x,y,z,rough){
   const floor=.024+.07*Math.max(0,y),ceiling=.21*Math.pow(Math.max(0,-y),3);
   const horizon=.16*Math.exp(-((y-.14)**2)/.053),warm=.11*Math.max(0,-x)**2,green=.035*Math.max(0,z)**2;
   env[0]=floor+ceiling+horizon+warm;env[1]=floor*.96+ceiling*.97+horizon*.80+warm*.68+green;env[2]=floor*.91+ceiling+horizon*.52+warm*.36+green*.32;
   for(const p of panels){
    const n=x*p.ax+y*p.ay+z*p.az;if(n<=.01)continue;
    const u=Math.abs((x*p.ux+z*p.uz)/n),v=Math.abs((x*p.vx+y*p.vy+z*p.vz)/n);
    const e=p.power*(1-smooth(p.w-rough*.45,p.w+rough,u))*(1-smooth(p.h-rough*.45,p.h+rough,v));
    env[0]+=e*p.tint[0];env[1]+=e*p.tint[1];env[2]+=e*p.tint[2];
   }
   for(const b of bulbs){
    const d=x*b.x+y*b.y+z*b.z;if(d<.96)continue;
    const e=b.p*Math.exp((d-1)*(rough>.10?95:520));
    env[0]+=e;env[1]+=e*.81;env[2]+=e*.49;
   }
   return env;
  }
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
   const sx=((x+.5)/scale-cx)/R,sy=((y+.5)/scale-cy)/R,rr=sx*sx+sy*sy;if(rr>=1)continue;
   let nx=sx,ny=sy,nz=Math.sqrt(1-rr);
   const lon=Math.atan2(nx,nz),lat=Math.asin(ny),ridge=Math.sin(lon*20)*Math.cos(lat);
   // All three variants remain glossy; the third has fine pressed glass ribs.
   if(variant===2){nx+=.022*ridge;const m=Math.hypot(nx,ny,nz);nx/=m;ny/=m;nz/=m;}
   const rx=2*nx*nz,ry=2*ny*nz,rz=2*nz*nz-1;
   const rough=variant===1?.15:variant===2?.07:.042;
   const reflection=environment(rx,ry,rz,rough);
   const ndl=Math.max(0,-nx*.38-ny*.56+nz*.73);
   const edge=Math.pow(1-Math.max(0,nz),5),coatF=.045+.955*edge;
   const hot=Math.pow(Math.max(0,-rx*.43-ry*.55+rz*.715),variant===1?70:180)*2.8;
   const shape=.84+.16*Math.sqrt(1-rr),rib=variant===2?.975+.025*Math.cos(lon*20):1;
   const j=(y*SIZE+x)*4;
   for(let k=0;k<3;k++){
    const base=mat.base[k],f0=.045*(1-mat.metal)+base*mat.metal;
    const fres=f0+(1-f0)*edge;
    const diffuse=base*(1-mat.metal)*(.16+.65*ndl+.095*Math.max(0,ny));
    const spec=reflection[k]*fres;
    const clearcoat=mat.coat*coatF*(reflection[k]*1.18+hot*1.1);
    const metallicGlint=hot*f0*.28;
    let value=(diffuse+spec+clearcoat+metallicGlint)*shape*rib;
    // Extremely fine surface variation prevents perfectly synthetic flat patches.
    value*=1+.004*Math.sin(x*12.9898+y*78.233);
    // Filmic shoulder preserves the deep pigment and natural white glints.
    value*=1.22;
    const mapped=clamp((value*(2.51*value+.03))/(value*(2.43*value+.59)+.14));
    data[j+k]=Math.round(255*(mapped<=.0031308?12.92*mapped:1.055*Math.pow(mapped,1/2.4)-.055));
   }
   data[j+3]=Math.round(255*clamp((1-Math.sqrt(rr))*R*scale));
  }
  ctx.putImageData(img,0,0);
  ctx.scale(scale,scale);
  // A contact shadow beneath the collar anchors the metal hardware to glass.
  ctx.save();ctx.beginPath();ctx.arc(cx,cy,R,0,2*Math.PI);ctx.clip();
  const contact=ctx.createRadialGradient(cx,50,0,cx,50,27);contact.addColorStop(0,'#0008');contact.addColorStop(.45,'#0005');contact.addColorStop(1,'#0000');ctx.fillStyle=contact;ctx.fillRect(cx-28,43,56,36);ctx.restore();
  // Shaped metal collar: concave neck, ridged crown, rolled edges, wire loop.
  const silver=kind==='silver'||kind==='pearl';
  const metal=silver?['#282d34','#a4afb9','#fafcff','#78848f','#30363d']:['#392817','#b99558','#fff0c1','#ad8542','#4d3319'];
  const rim=ctx.createLinearGradient(106,0,150,0);[0,.21,.38,.72,1].forEach((v,j)=>rim.addColorStop(v,metal[j]));
  const neck=ctx.createLinearGradient(116,0,140,0);neck.addColorStop(0,metal[0]);neck.addColorStop(.38,metal[2]);neck.addColorStop(1,metal[4]);
  ctx.fillStyle=neck;ctx.beginPath();ctx.roundRect(116,40,24,17,5);ctx.fill();
  ctx.fillStyle=rim;ctx.beginPath();ctx.moveTo(107,33);ctx.quadraticCurveTo(128,28,149,33);ctx.lineTo(146,49);ctx.quadraticCurveTo(128,55,110,49);ctx.closePath();ctx.fill();
  for(let i=0;i<9;i++){
   const x=111+i*4.25;
   ctx.strokeStyle=metal[4];ctx.lineWidth=.85;ctx.beginPath();ctx.moveTo(x,34);ctx.lineTo(128+(x-128)*.86,48);ctx.stroke();
   ctx.strokeStyle=metal[2];ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(x+1.1,34);ctx.lineTo(129+(x-128)*.86,48);ctx.stroke();
  }
  ctx.strokeStyle=metal[1];ctx.lineWidth=1.6;ctx.beginPath();ctx.ellipse(128,49,18,3.2,0,0,Math.PI);ctx.stroke();
  ctx.fillStyle=rim;ctx.beginPath();ctx.ellipse(128,32,21,4.1,0,0,2*Math.PI);ctx.fill();
  ctx.strokeStyle=metal[0];ctx.lineWidth=4.2;ctx.beginPath();ctx.ellipse(128,19.5,10.5,12,0,0,2*Math.PI);ctx.stroke();
  ctx.strokeStyle=metal[1];ctx.lineWidth=2.7;ctx.beginPath();ctx.ellipse(128,19.5,10.5,12,0,0,2*Math.PI);ctx.stroke();
  ctx.strokeStyle=metal[2];ctx.lineWidth=1.05;ctx.beginPath();ctx.ellipse(127.5,19,10.5,12,0,Math.PI*.78,Math.PI*1.95);ctx.stroke();
  return c.toDataURL('image/png');
 }
 root.wishTreeDecorations=decorations;root.wishTreeVisibleDecorations=visibleDecorations;root.wishTreeOrnamentSprite=ornamentSprite;
 root.wishTreeStarMesh=starMesh;root.wishTreeStarLoops=frontLoops;root.wishTreeStarLoopsForAngle=loopsForAngle;root.wishTreeStarInside=inside;root.wishTreeStarWalls=starWalls;root.wishTreeStarFacePoint=facePoint;root.wishTreeStarThickness=thickness;
})(typeof window==='undefined'?globalThis:window);
