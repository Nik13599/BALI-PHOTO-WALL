'use strict';
// A depth-sorted perspective renderer. Cached sprites approximate glossy
// low-poly geometry and reflections without shipping a large GPU library.
window.createWishTreeScene=function(canvas,ornaments,slots){
 const W=100,H=290/190*100,T=2*Math.PI;
 const g=canvas.getContext('2d',{alpha:false});
 let seed=8916;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const particles=[],snow=[];
 const ROTATION_MS=75000;
 let angle=.2,last=0,frame=0,items=[],w=0,h=0,cssW=0,cssH=0,stopped=false;
 function point(t,a,r,d,kind,sprite,phase){return {x:r*Math.cos(a),z:r*Math.sin(a),y:H*(.155+.65*t),d,kind,sprite,phase};}
 for(let i=0;i<620;i++){
  const t=Math.pow(rand(),.66),a=rand()*T,r=(2+33*t)*(.72+.29*rand()),v=rand();
  const kind=v<.65?'green':v<.86?'gold':'red';
  const d=(kind==='green'?3.25:kind==='red'?2.35:2.65)*(.52+rand()*.88)*(.70+.55*t);
  particles.push(point(t,a,r,d,kind,Math.floor(rand()*16),rand()*T));
 }
 for(let i=0;i<380;i++){
  const t=Math.pow(rand(),.8),a=rand()*T,r=(3+34*t)*(.86+.21*rand());
  particles.push(point(t,a,r,.15+rand()*.52,'light',0,rand()*T));
 }
 for(let i=0;i<100;i++)snow.push({x:rand()*W,y:rand()*H,d:.06+rand()*.18,s:.45+rand()*1.5,phase:rand()*T});
 function sprite(kind,i){
  const c=document.createElement('canvas');c.width=c.height=128;
  const a=c.getContext('2d');
  if(kind==='light'){
   const q=a.createRadialGradient(64,64,0,64,64,64);
   for(const [x,color] of [[0,'#fffdf1'],[.12,'#fff8cd'],[.27,'#ffd978a0'],[1,'#ffb83500']])q.addColorStop(x,color);
   a.fillStyle=q;a.fillRect(0,0,128,128);return c;
  }
  if(kind==='gold'){
   const q=a.createRadialGradient(38,28,2,64,64,58);
   for(const [x,color] of [[0,'#fffefd'],[.15,'#fff4bd'],[.35,'#d7a645'],[.60,'#6a4914'],[.79,'#291c09'],[.94,'#c28d2b'],[1,'#f9d88b']])q.addColorStop(x,color);
   a.beginPath();a.arc(64,64,57,0,T);a.fillStyle=q;a.fill();a.save();a.clip();
   const b=a.createRadialGradient(88,93,0,88,93,36);b.addColorStop(0,'#ffe7a9c0');b.addColorStop(1,'#eab34800');a.fillStyle=b;a.fillRect(0,0,128,128);
   a.fillStyle='#fffef1';a.beginPath();a.ellipse(37,29,8,5,-.4,0,T);a.fill();a.restore();return c;
  }
  // Polygon mesh facets, drawn as lit triangles at varied orientations.
  const phi=(i/16)*T,coords=Array.from({length:6},(_,k)=>[64+Math.cos(phi+k*T/6)*(k%2?54:58),64+Math.sin(phi+k*T/6)*(k%2?49:57)]);
  const mid=[52+Math.sin(phi)*13,47+Math.cos(phi)*9];
  const colors=kind==='red'?['#571512','#ad2921','#e94a35','#6d2017','#b62d21','#f57144']:['#07251b','#0b452b','#187446','#29925a','#104c32','#165739'];
  for(let k=0;k<6;k++){
   a.fillStyle=colors[(k+i)%6];a.beginPath();a.moveTo(...mid);a.lineTo(...coords[k]);a.lineTo(...coords[(k+1)%6]);a.closePath();a.fill();
  }
  return c;
 }
 const sprites={green:Array.from({length:16},(_,i)=>sprite('green',i)),red:Array.from({length:16},(_,i)=>sprite('red',i)),gold:[sprite('gold',0)],light:[sprite('light',0)]};
 const gpuCanvas=document.createElement('canvas');gpuCanvas.className='wish-gpu';gpuCanvas.hidden=true;
 canvas.insertAdjacentElement('afterend',gpuCanvas);
 let gpu=null;try{gpu=window.createWishTreeGPU?.(gpuCanvas,particles)||null;}catch(e){console.warn('Wish tree GPU fallback',e);}
 gpuCanvas.hidden=!gpu;
 function resize(){
  const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
  // Bound rendering work on high-resolution LED outputs; keep native ratio.
  cssW=r.width;cssH=r.height;
  const ratio=Math.min(devicePixelRatio||1,(gpu?.available?1900:1200)/r.width,(gpu?.available?2900:1832)/r.height);
  w=canvas.width=Math.max(1,Math.round(r.width*ratio));h=canvas.height=Math.max(1,Math.round(r.height*ratio));
  if(gpu){gpuCanvas.width=w;gpuCanvas.height=h;}
  if(gpu?.available){const bgScale=Math.min(ratio,1200/r.width,1832/r.height);w=canvas.width=Math.max(1,Math.round(r.width*bgScale));h=canvas.height=Math.max(1,Math.round(r.height*bgScale));}
  fitBalls();
 }
 const nameMeasure=document.createElement('canvas').getContext('2d');
 function fitBalls(){
  if(!cssW||!nameMeasure)return;
  for(const {ball,slot} of items){
   const label=ball.querySelector('.guest-name');
   if(!label)continue;
   const fit=wishTreeFitName(slot,ball.title,cssW,(text,size)=>{
    nameMeasure.font='600 '+size+'px system-ui, sans-serif';
    return nameMeasure.measureText(text).width;
   });
   ball.style.width=fit.d+'%';label.style.fontSize=fit.font+'px';
   ball.classList.toggle('name-two',fit.lines.length>1);
   const rows=fit.lines.map(line=>{const span=document.createElement('span');span.textContent=line;return span;});
   label.replaceChildren(...rows);
  }
 }
 function visibleBalls(){
  const c=Math.cos(angle),s=Math.sin(angle);
  for(const {ball,slot} of items){
   const x=slot.x*c-slot.z*s,z=slot.x*s+slot.z*c,k=210/(210-z);
   const px=(50+x*k)*cssW/100,py=(H*.48+(slot.y-H*.48)*k)*cssH/H;
   // Only a composited transform changes each frame; no layout or fade toggles.
   ball.style.transform='translate3d('+px+'px,'+py+'px,0) translate(-50%,-50%)';
   ball.style.zIndex=String(200+Math.round(z*4));
  }
 }
 // A double-sided, faceted five-point star in world coordinates.
 const starY=H*.103,starR=8.2,starDepth=3.0;
 const starRing=Array.from({length:10},(_,i)=>{
  const a=-Math.PI/2+i*Math.PI/5,r=starR*(i%2?.46:1);
  return {x:r*Math.cos(a),y:starY+r*Math.sin(a),z:0,d:0};
 });
 const starFaces=[];
 for(const side of [-1,1])for(let i=0;i<10;i++){
  const a=starRing[i],b=starRing[(i+1)%10],c={x:0,y:starY,z:side*starDepth,d:0};
  starFaces.push(side===1?[c,a,b]:[c,b,a]);
 }
 function drawStar(){
  const cx=50,cy=starY,glow=g.createRadialGradient(cx,cy,1,cx,cy,17);
  glow.addColorStop(0,'#ffec9c76');glow.addColorStop(.38,'#ffbe3650');glow.addColorStop(1,'#ffb83500');
  g.fillStyle=glow;g.fillRect(cx-17,cy-17,34,34);
  const c=Math.cos(angle),s=Math.sin(angle);
  const faces=starFaces.map(f=>{
   const p=f.map(v=>wishTreeProject(v,angle));
   const u={x:f[1].x-f[0].x,y:f[1].y-f[0].y,z:f[1].z-f[0].z};
   const v={x:f[2].x-f[0].x,y:f[2].y-f[0].y,z:f[2].z-f[0].z};
   const nx=u.y*v.z-u.z*v.y,ny=u.z*v.x-u.x*v.z,nz=u.x*v.y-u.y*v.x;
   const n=Math.hypot(nx,ny,nz)||1;
   const rx=nx*c-nz*s,rz=nx*s+nz*c;
   const light=Math.max(0,(-.35*rx-.55*ny+.75*rz)/n);
   return {p,z:p.reduce((sum,q)=>sum+q.z,0)/3,light};
  }).sort((a,b)=>a.z-b.z);
  for(const f of faces){
   const l=37+60*f.light;
   const grad=g.createLinearGradient(f.p[0].x,f.p[0].y,f.p[1].x,f.p[1].y);
   grad.addColorStop(0,'hsl(42 100% '+Math.min(97,l+25)+'%)');grad.addColorStop(.52,'hsl(38 100% '+l+'%)');grad.addColorStop(1,'hsl(48 100% '+Math.min(98,l+12)+'%)');
   g.fillStyle=grad;g.strokeStyle='hsl(46 100% '+Math.min(98,l+27)+'%)';g.lineWidth=.085;
   g.beginPath();g.moveTo(f.p[0].x,f.p[0].y);g.lineTo(f.p[1].x,f.p[1].y);g.lineTo(f.p[2].x,f.p[2].y);g.closePath();g.fill();g.stroke();
  }
 }
 function render(time){
  frame=requestAnimationFrame(render);
  if(stopped||!w||!h||document.hidden){last=time;return;}
  if(last)angle=(angle+Math.max(0,Math.min(100,time-last))*T/ROTATION_MS)%T;last=time;
  g.setTransform(w/W,0,0,h/H,0,0);
  g.fillStyle='#030504';g.fillRect(0,0,W,H);
  const ambient=g.createRadialGradient(50,H*.5,1,50,H*.5,70);ambient.addColorStop(0,'#132b1c');ambient.addColorStop(.6,'#08120c');ambient.addColorStop(1,'#030504');g.fillStyle=ambient;g.fillRect(0,0,W,H);
  for(const f of snow){g.fillStyle='#fff2d6';g.globalAlpha=.22+.3*Math.sin(f.phase+time*.0009)**2;g.fillRect(f.x+Math.sin(time*.0003+f.phase)*.7,(f.y+time*.001*f.s)%H,f.d,f.d);}
  g.globalAlpha=1;
  if(gpu?.available){try{gpu.render(angle,time);}catch(e){console.warn('Wish tree GPU runtime fallback',e);gpu.destroy();gpu=null;gpuCanvas.hidden=true;}}
  else {
  const scene=particles.map(o=>({o,p:wishTreeProject(o,angle)})).sort((a,b)=>a.p.z-b.p.z);
  for(const {o,p} of scene){
   let d=p.d;
   if(o.kind==='light'){d*=6;g.globalAlpha=.5+.5*Math.sin(time*.003+o.phase)**2;}
   else g.globalAlpha=.94;
   // Fixed facet textures remove simultaneous abrupt sprite changes.
   const sp=sprites[o.kind],idx=sp.length===1?0:o.sprite;
   g.drawImage(sp[idx],p.x-d/2,p.y-d/2,d,d);
  }
  }
  g.globalAlpha=1;drawStar();visibleBalls();
 }
 // LED display rotates in a single direction; pointer gestures cannot reverse it.
 window.addEventListener('resize',resize);
 resize();frame=requestAnimationFrame(render);
 return {resize,update(list){items=list.map((ball,i)=>({ball,slot:slots[i]}));for(const {ball,slot} of items){ball.style.left='0';ball.style.top='0';ball.style.width=slot.d+'%';ball.style.opacity='1';ball.style.visibility='visible';}fitBalls();},pause(v){stopped=v;},destroy(){cancelAnimationFrame(frame);window.removeEventListener('resize',resize);gpu?.destroy();gpuCanvas.remove();}};
};
