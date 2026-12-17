'use strict';
// A depth-sorted perspective renderer. Cached sprites approximate glossy
// low-poly geometry and reflections without shipping a large GPU library.
window.createWishTreeScene=function(canvas,ornaments,slots){
 const W=100,H=290/190*100,T=2*Math.PI;
 const g=canvas.getContext('2d',{alpha:false});
 let seed=8916;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const particles=[],snow=[];
 let angle=.2,last=0,frame=0,items=[],w=0,h=0,drag=null,stopped=false;
 function point(t,a,r,d,kind,sprite,phase){return {x:r*Math.cos(a),z:r*Math.sin(a),y:H*(.155+.65*t),d,kind,sprite,phase};}
 for(let i=0;i<990;i++){
  const t=Math.pow(rand(),.66),a=rand()*T,r=(2+33*t)*(.49+.52*rand()),v=rand();
  const kind=v<.71?'green':v<.92?'gold':'red';
  const d=(kind==='green'?2.9:kind==='red'?1.5:2.1)*(.45+rand()*.95)*(.70+.55*t);
  particles.push(point(t,a,r,d,kind,Math.floor(rand()*16),rand()*T));
 }
 for(let i=0;i<510;i++){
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
 function resize(){
  const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
  // Bound rendering work on high-resolution LED outputs; keep native ratio.
  const ratio=Math.min(devicePixelRatio||1,1200/r.width,1832/r.height);
  w=canvas.width=Math.max(1,Math.round(r.width*ratio));h=canvas.height=Math.max(1,Math.round(r.height*ratio));
 }
 function visibleBalls(){
  const sorted=items.map(({ball,slot})=>({ball,p:wishTreeProject(slot,angle)})).sort((a,b)=>b.p.z-a.p.z);
  const accepted=[];
  for(const entry of sorted){
   const {ball,p}=entry;
   const overlap=accepted.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<(q.d+p.d)*.57);
   const visibility=p.visibility>.05&&!overlap?p.visibility:0;
   if(visibility>.05)accepted.push(p);
   ball.style.left=p.x+'%';ball.style.top=p.y/H*100+'%';ball.style.width=p.d+'%';
   ball.style.zIndex=String(100+Math.round(p.z));ball.style.opacity=String(visibility);
   ball.style.visibility=visibility>.05?'visible':'hidden';
  }
 }
 function render(time){
  frame=requestAnimationFrame(render);
  if(stopped||!w||!h||document.hidden){last=time;return;}
  if(last&&drag===null)angle=(angle+Math.min(40,time-last)*T/29000)%T;last=time;
  g.setTransform(w/W,0,0,h/H,0,0);
  g.fillStyle='#030504';g.fillRect(0,0,W,H);
  const ambient=g.createRadialGradient(50,H*.5,1,50,H*.5,70);ambient.addColorStop(0,'#132b1c');ambient.addColorStop(.6,'#08120c');ambient.addColorStop(1,'#030504');g.fillStyle=ambient;g.fillRect(0,0,W,H);
  for(const f of snow){g.fillStyle='#fff2d6';g.globalAlpha=.22+.3*Math.sin(f.phase+time*.0009)**2;g.fillRect(f.x+Math.sin(time*.0003+f.phase)*.7,(f.y+time*.001*f.s)%H,f.d,f.d);}
  g.globalAlpha=1;
  const trunk=g.createLinearGradient(46,0,54,0);trunk.addColorStop(0,'#2a1b10');trunk.addColorStop(.45,'#765031');trunk.addColorStop(1,'#2b1d11');g.fillStyle=trunk;g.fillRect(46.5,H*.77,7,H*.082);
  const scene=particles.map(o=>({o,p:wishTreeProject(o,angle)})).sort((a,b)=>a.p.z-b.p.z);
  for(const {o,p} of scene){
   let d=p.d;
   if(o.kind==='light'){d*=6;g.globalAlpha=.5+.5*Math.sin(time*.003+o.phase)**2;}
   else g.globalAlpha=.94;
   const sp=sprites[o.kind],idx=sp.length===1?0:(o.sprite+Math.floor(angle*16/T))%16;
   g.drawImage(sp[idx],p.x-d/2,p.y-d/2,d,d);
  }
  g.globalAlpha=1;visibleBalls();
 }
 function pointerDown(e){drag=e.clientX;canvas.setPointerCapture?.(e.pointerId);}
 canvas.addEventListener('pointerdown',pointerDown);
 canvas.addEventListener('pointermove',e=>{if(drag!==null){angle=(angle+(e.clientX-drag)*.012+T)%T;drag=e.clientX;}});
 canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);
 window.addEventListener('resize',resize);
 resize();frame=requestAnimationFrame(render);
 return {resize,update(list){items=list.map((ball,i)=>({ball,slot:slots[i]}));},pause(v){stopped=v;},destroy(){cancelAnimationFrame(frame);window.removeEventListener('resize',resize);}};
};
