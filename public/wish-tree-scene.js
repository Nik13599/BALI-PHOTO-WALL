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
 for(let i=0;i<310;i++){
  const t=Math.pow(rand(),.66),a=rand()*T,r=(2+33*t)*(i<260?(.67+.34*rand()):(.18+.55*rand())),v=rand();
  const kind=i>=260?(v<.82?'green':'red'):(v<.62?'green':v<.87?'gold':'red');
  const d=(kind==='green'?7.6:kind==='red'?2.7:3.1)*(.64+rand()*.65)*(.67+.55*t)*(i>=260?.82:1);
  particles.push(point(t,a,r,d,kind,Math.floor(rand()*16),rand()*T));
 }
 for(let i=0;i<510;i++){
  const t=Math.pow(rand(),.8),a=rand()*T,r=(3+34*t)*(.86+.21*rand());
  particles.push(point(t,a,r,.15+rand()*.52,'light',0,rand()*T));
 }
 for(let i=0;i<180;i++)snow.push({x:rand()*W,y:rand()*H,d:.07+rand()*.22,s:.25+rand()*1.2,phase:rand()*T,flake:false});
 for(let i=0;i<68;i++)snow.push({x:rand()*W,y:rand()*H,d:.65+rand()*1.65,s:.19+rand()*.58,phase:rand()*T,flake:true});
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
  if(kind==='green'){
   a.save();a.translate(64,64);a.rotate((i%5-2)*.12);a.translate(-64,-64);
   const stem=t=>[64+8*Math.sin(t*2.7),118-110*t];
   a.strokeStyle='#94bd46';a.lineWidth=1.6;a.beginPath();for(let j=0;j<=24;j++){const p=stem(j/24);if(j===0)a.moveTo(...p);else a.lineTo(...p);}a.stroke();
   for(let j=0;j<13;j++)for(const side of [-1,1]){const t=.09+j*.066,p=stem(t),len=48*Math.pow(Math.sin(Math.PI*t),.78)*(1-.18*t),tip=[p[0]+side*len,p[1]-13-12*t];const grad=a.createLinearGradient(p[0],p[1],tip[0],tip[1]);grad.addColorStop(0,'#1b582a');grad.addColorStop(.38,'#74bc57');grad.addColorStop(.57,'#1b7c42');grad.addColorStop(1,'#0b3824');a.fillStyle=grad;a.beginPath();a.moveTo(...p);a.quadraticCurveTo(p[0]+side*len*.60,p[1]-30,...tip);a.quadraticCurveTo(p[0]+side*len*.55,p[1]-8,...p);a.fill();a.strokeStyle='#a5e38488';a.lineWidth=.6;a.beginPath();a.moveTo(...p);a.quadraticCurveTo(p[0]+side*len*.55,p[1]-19,...tip);a.stroke();}
   a.restore();return c;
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
 // The perforated star uses matching 3D geometry in both rendering paths.
 const starY=H*.103,starLoops=window.wishTreeStarLoops,starZ=window.wishTreeStarThickness;
 function drawStarGlow(){
  const glow=g.createRadialGradient(50,starY,0,50,starY,18);glow.addColorStop(0,'#ffb73c20');glow.addColorStop(.38,'#ffbc372d');glow.addColorStop(1,'#ffb83500');g.fillStyle=glow;g.fillRect(32,starY-18,36,36);
  // Light rays radiate around the silhouette without filling the letter openings.
  const a=.12+.08*Math.sin(angle*5)**2;g.save();g.translate(50,starY);g.globalAlpha=a;for(let i=0;i<8;i++){g.rotate(T/8);const q=g.createLinearGradient(0,0,0,-13);q.addColorStop(0,'#ffe9ae00');q.addColorStop(.42,'#ffdb7db0');q.addColorStop(1,'#ffcb5400');g.fillStyle=q;g.beginPath();g.moveTo(-.12,-4);g.lineTo(.12,-4);g.lineTo(0,-13);g.fill();}g.restore();
 }
 function drawStar(){
  const project=(p,z)=>wishTreeProject({x:p[0],y:p[1]+starY,z,d:0},angle);
  const c=Math.cos(angle),s=Math.sin(angle),far=c>=0?-starZ:starZ,near=-far;
  function face(z){g.beginPath();for(const poly of starLoops){poly.forEach((v,i)=>{const p=project(v,z);if(i===0)g.moveTo(p.x,p.y);else g.lineTo(p.x,p.y);});g.closePath();}const q=g.createLinearGradient(43,starY-6,57,starY+6);q.addColorStop(0,'#fff5b9');q.addColorStop(.26,'#d99520');q.addColorStop(.52,'#ffe3a1');q.addColorStop(.77,'#8b4e0d');q.addColorStop(1,'#f9d171');g.fillStyle=q;g.fill('evenodd');}
  face(far);
  const walls=[];for(const poly of starLoops)for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],p=[project(a,far),project(b,far),project(b,near),project(a,near)];walls.push({p,z:p.reduce((n,q)=>n+q.z,0)/4,light:.3+.6*Math.abs((b[1]-a[1])*s/(Math.hypot(b[0]-a[0],b[1]-a[1])||1))});}
  walls.sort((a,b)=>a.z-b.z);for(const f of walls){g.fillStyle='hsl(39 86% '+(26+f.light*35)+'%)';g.beginPath();f.p.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fill();}
  face(near);
 }
 function render(time){
  frame=requestAnimationFrame(render);
  if(stopped||!w||!h||document.hidden){last=time;return;}
  if(last)angle=(angle+Math.max(0,Math.min(100,time-last))*T/ROTATION_MS)%T;last=time;
  g.setTransform(w/W,0,0,h/H,0,0);
  g.fillStyle='#030504';g.fillRect(0,0,W,H);
  const ambient=g.createRadialGradient(50,H*.5,1,50,H*.5,70);ambient.addColorStop(0,'#10261b');ambient.addColorStop(.6,'#060e09');ambient.addColorStop(1,'#030504');g.fillStyle=ambient;g.fillRect(0,0,W,H);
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
  g.globalAlpha=1;drawStarGlow();if(!gpu?.available)drawStar();visibleBalls();
 }
 // LED display rotates in a single direction; pointer gestures cannot reverse it.
 window.addEventListener('resize',resize);
 resize();frame=requestAnimationFrame(render);
 return {resize,update(list){items=list.map((ball,i)=>({ball,slot:slots[i]}));for(const {ball,slot} of items){ball.style.left='0';ball.style.top='0';ball.style.width=slot.d+'%';ball.style.opacity='1';ball.style.visibility='visible';}fitBalls();},pause(v){stopped=v;},destroy(){cancelAnimationFrame(frame);window.removeEventListener('resize',resize);gpu?.destroy();gpuCanvas.remove();}};
};
