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
 for(let i=0;i<550;i++){
  const t=Math.pow(rand(),.66),a=rand()*T,r=(2+33*t)*(i<475?(.72+.29*rand()):(.19+.48*rand())),v=rand();
  const kind=i>=475?(v<.75?'green':'red'):(v<.65?'green':v<.86?'gold':'red');
  const d=(kind==='green'?3.25:kind==='red'?2.35:2.65)*(.52+rand()*.88)*(.70+.55*t)*(i>=475?.88:1);
  particles.push(point(t,a,r,d,kind,Math.floor(rand()*16),rand()*T));
 }
 for(let i=0;i<470;i++){
  const t=Math.pow(rand(),.8),a=rand()*T,r=(3+34*t)*(.86+.21*rand());
  particles.push(point(t,a,r,.15+rand()*.52,'light',0,rand()*T));
 }
 for(let i=0;i<180;i++)snow.push({x:rand()*W,y:rand()*H,d:.07+rand()*.22,s:.25+rand()*1.2,phase:rand()*T,flake:false});
 for(let i=0;i<52;i++)snow.push({x:rand()*W,y:rand()*H,d:.65+rand()*1.65,s:.19+rand()*.58,phase:rand()*T,flake:true});
 function sprite(kind,i){
  const c=document.createElement('canvas');c.width=c.height=128;
  const a=c.getContext('2d');
  if(kind==='light'){
   const q=a.createRadialGradient(64,64,0,64,64,64);
   for(const [x,color] of [[0,'#fffdf1'],[.12,'#fff8cd'],[.27,'#ffd978a0'],[1,'#ffb83500']])q.addColorStop(x,color);
   a.fillStyle=q;a.fillRect(0,0,128,128);return c;
  }
  if(kind==='gold'){
   const q=a.createRadialGradient(37,34,2,64,70,55);
   for(const [x,color] of [[0,'#ffffe8'],[.11,'#fff0ad'],[.28,'#bd7622'],[.43,'#5b340d'],[.60,'#e6a443'],[.76,'#2c1a08'],[.90,'#a86620'],[1,'#ffe9a8']])q.addColorStop(x,color);
   a.beginPath();a.arc(64,73,49,0,T);a.fillStyle=q;a.fill();a.save();a.clip();
   const refl=a.createLinearGradient(0,0,128,100);refl.addColorStop(0,'#fff0');refl.addColorStop(.30,'#fff0');refl.addColorStop(.37,'#fffad9b0');refl.addColorStop(.43,'#fff0');refl.addColorStop(.70,'#fff0');refl.addColorStop(.75,'#ffd88680');refl.addColorStop(.83,'#fff0');refl.addColorStop(1,'#fff0');a.fillStyle=refl;a.fillRect(0,0,128,128);
   if(i%3===1){for(let j=-4;j<=4;j++){a.strokeStyle='#fff0b45c';a.lineWidth=1.5;a.beginPath();a.ellipse(64,73,Math.abs(j)*10+3,49,j*.08,0,T);a.stroke();}}
   if(i%3===2){a.strokeStyle='#fff0b480';a.lineWidth=1.2;for(let j=-6;j<=6;j++){a.beginPath();a.moveTo(j*18,16);a.lineTo(j*18+100,130);a.stroke();a.beginPath();a.moveTo(j*18+100,16);a.lineTo(j*18,130);a.stroke();}}
   a.restore();const cap=a.createLinearGradient(51,0,77,0);cap.addColorStop(0,'#634017');cap.addColorStop(.35,'#fff2b1');cap.addColorStop(.7,'#ba792d');cap.addColorStop(1,'#573413');a.fillStyle=cap;a.fillRect(52,15,24,12);a.strokeStyle='#f9d991';a.lineWidth=2.2;a.beginPath();a.ellipse(64,9,7,6,0,0,T);a.stroke();return c;
  }
  const phi=(i/16)*T,n=kind==='red'?6:8;
  const outer=Array.from({length:n},(_,k)=>[64+Math.cos(phi+k*T/n)*56,64+Math.sin(phi+k*T/n)*54]);
  const inner=outer.map(([x,y])=>[59+(x-64)*.43,47+(y-64)*.43]);
  const palettes=kind==='red'?['#300411','#bd082a','#fa3a55','#ff8c9f','#580716','#f71b37']:['#00261e','#006d42','#10b675','#9ef8cc','#004631','#00d895'];
  function face(p,q,r,j){const grad=a.createLinearGradient(p[0],p[1],q[0],q[1]);grad.addColorStop(0,palettes[(j+i)%6]);grad.addColorStop(.53,palettes[(j+i+2)%6]);grad.addColorStop(1,palettes[(j+i+4)%6]);a.fillStyle=grad;a.beginPath();a.moveTo(...p);a.lineTo(...q);a.lineTo(...r);a.closePath();a.fill();a.strokeStyle=kind==='red'?'#ffcedb49':'#baffdf48';a.lineWidth=.65;a.stroke();}
  for(let k=0;k<n;k++){let j=(k+1)%n;face(inner[k],outer[k],outer[j],k);face(inner[k],outer[j],inner[j],k+3);face([59,47],inner[k],inner[j],k+1);}
  a.strokeStyle='#ffffebaa';a.lineWidth=1.4;a.beginPath();a.moveTo(...outer[0]);a.lineTo(...inner[0]);a.lineTo(...inner[1]);a.stroke();
  return c;
 }
 const flakes=[];for(let i=0;i<4;i++){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.translate(64,64);x.strokeStyle='#e7f6ff';x.lineWidth=1.6;x.lineCap='round';for(let j=0;j<6;j++){x.save();x.rotate(j*T/6);x.beginPath();x.moveTo(0,0);x.lineTo(0,-52);for(const n of [17,31,42]){const k=(i%2?10:13)*(1-n/85);x.moveTo(0,-n);x.lineTo(-k,-n-8);x.moveTo(0,-n);x.lineTo(k,-n-8);}x.stroke();x.restore();}flakes.push(c);}
 const sprites={green:Array.from({length:16},(_,i)=>sprite('green',i)),red:Array.from({length:16},(_,i)=>sprite('red',i)),gold:Array.from({length:16},(_,i)=>sprite('gold',i)),light:[sprite('light',0)]};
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
 function drawStarGlow(){const glow=g.createRadialGradient(50,starY,0,50,starY,19);glow.addColorStop(0,'#fff2bda6');glow.addColorStop(.22,'#ffdb7775');glow.addColorStop(.48,'#ffb52e30');glow.addColorStop(1,'#ffb83500');g.fillStyle=glow;g.fillRect(31,starY-19,38,38);}
 const starLogo=document.getElementById('starLogo');
 function positionStarLogo(){if(!starLogo)return;const facing=Math.abs(Math.cos(angle));const scale=.62+.38*facing;starLogo.style.transform='translate(-50%,-50%) scale('+scale+',1)';starLogo.style.left='50%';starLogo.style.top=starY/H*100+'%';starLogo.style.opacity='1';starLogo.style.setProperty('--star-brightness',String(.88+.12*Math.sin(angle*5)**2));}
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
   const l=45+52*f.light;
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
  for(const f of snow){const x=f.x+Math.sin(time*.0003+f.phase)*1.6,y=(f.y+time*.001*f.s)%H;g.globalAlpha=f.flake?.24+.31*Math.sin(f.phase+time*.0005)**2:.20+.43*Math.sin(f.phase+time*.0009)**2;if(f.flake){g.save();g.translate(x,y);g.rotate(f.phase+time*.00012);g.drawImage(flakes[Math.floor(f.phase)%flakes.length],-f.d/2,-f.d/2,f.d,f.d);g.restore();}else{g.fillStyle='#fff2d6';g.beginPath();g.arc(x,y,f.d/2,0,T);g.fill();}}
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
   if(o.kind==='green'||o.kind==='red'){const spin=o.phase+angle*(2+o.sprite%3),u=((spin%T+T)%T)*sp.length/T,j=Math.floor(u),blend=u-j;g.save();g.translate(p.x,p.y);g.rotate(spin+angle);g.scale(.72+.28*Math.abs(Math.cos(spin)),1);g.globalAlpha=1-blend;g.drawImage(sp[j],-d/2,-d/2,d,d);g.globalAlpha=blend;g.drawImage(sp[(j+1)%sp.length],-d/2,-d/2,d,d);g.restore();}else g.drawImage(sp[idx],p.x-d/2,p.y-d/2,d,d);
  }
  }
  g.globalAlpha=1;if(!gpu?.available)drawStar();else drawStarGlow();positionStarLogo();visibleBalls();
 }
 // LED display rotates in a single direction; pointer gestures cannot reverse it.
 window.addEventListener('resize',resize);
 resize();frame=requestAnimationFrame(render);
 return {resize,update(list){items=list.map((ball,i)=>({ball,slot:slots[i]}));for(const {ball,slot} of items){ball.style.left='0';ball.style.top='0';ball.style.width=slot.d+'%';ball.style.opacity='1';ball.style.visibility='visible';}fitBalls();},pause(v){stopped=v;},destroy(){cancelAnimationFrame(frame);window.removeEventListener('resize',resize);gpu?.destroy();gpuCanvas.remove();}};
};
