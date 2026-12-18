'use strict';
// A depth-sorted perspective renderer. Cached sprites approximate glossy
// low-poly geometry and reflections without shipping a large GPU library.
window.createWishTreeScene=function(canvas,ornaments,slots){
 const W=100,H=290/190*100,T=2*Math.PI;
 const g=canvas.getContext('2d',{alpha:false});
 let seed=8916;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const particles=[],snow=[],foregroundSnow=[],glitterSeeds=wishTreeGlitter.seeds();
 let elapsed=0,last=null,frame=0,items=[],w=0,h=0,cssW=0,cssH=0,stopped=false;
 function point(t,a,r,d,kind,sprite,phase){return {x:r*Math.cos(a),z:r*Math.sin(a),y:H*(.155+.65*t),d,kind,sprite,phase};}
 const decorations=wishTreeDecorations();
 const atlas=new Map(),decorNodes=decorations.map(slot=>{
  const key=slot.kind+slot.sprite;if(!atlas.has(key))atlas.set(key,wishTreeOrnamentSprite(slot.kind,slot.sprite));
  const el=document.createElement('img');el.className='wish-decoration';el.alt='';el.setAttribute('aria-hidden','true');el.src=atlas.get(key);el.style.width=(slot.d/0.765625)+'%';ornaments.append(el);
  return {el,slot};
 });
 for(let i=0;i<510;i++){
  const t=Math.pow(rand(),.8),a=rand()*T,r=(3+34*t)*(.86+.21*rand());
  particles.push(point(t,a,r,.15+rand()*.52,'light',0,rand()*T));
 }
 for(let i=0;i<330;i++)snow.push({x:rand()*W,y:rand()*H,d:.10+rand()*.29,s:.85+rand()*1.9,phase:rand()*T,flake:false});
 for(let i=0;i<125;i++)snow.push({x:rand()*W,y:rand()*H,d:.65+rand()*1.65,s:.60+rand()*1.5,phase:rand()*T,flake:true});
 for(let i=0;i<95;i++)foregroundSnow.push({x:rand()*W,y:rand()*H,d:.19+rand()*(i%4===0?1.9:.40),s:1.5+rand()*2.9,phase:rand()*T,flake:i%4===0});
 function sprite(kind,i){
  const c=document.createElement('canvas');c.width=c.height=128;
  const a=c.getContext('2d');
  if(kind==='light'){
   const q=a.createRadialGradient(64,64,0,64,64,64);
   for(const [x,color] of [[0,'#fffdf1'],[.12,'#fff8cd'],[.27,'#ffd978a0'],[1,'#ffb83500']])q.addColorStop(x,color);
   a.fillStyle=q;a.fillRect(0,0,128,128);return c;
  }

  return c;
 }
 const flakes=[];for(let i=0;i<4;i++){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.translate(64,64);x.strokeStyle='#e7f6ff';x.lineWidth=1.6;x.lineCap='round';for(let j=0;j<6;j++){x.save();x.rotate(j*T/6);x.beginPath();x.moveTo(0,0);x.lineTo(0,-52);for(const n of [17,31,42]){const k=(i%2?10:13)*(1-n/85);x.moveTo(0,-n);x.lineTo(-k,-n-8);x.moveTo(0,-n);x.lineTo(k,-n-8);}x.stroke();x.restore();}flakes.push(c);}
 const lightSprite=sprite('light',0);
 function glitterSprite(glint){
  const c=document.createElement('canvas');c.width=c.height=128;
  const a=c.getContext('2d'),q=a.createRadialGradient(64,64,0,64,64,64);
  for(const [x,color] of [[0,'#fffef2'],[.075,'#fff7c9'],[.16,'#ffde81'],[.28,'#ffb64391'],[.55,'#ee921c26'],[1,'#e7951600']])q.addColorStop(x,color);
  a.fillStyle=q;a.fillRect(0,0,128,128);
  if(glint){
   a.translate(64,64);
   const rays=a.createRadialGradient(0,0,1,0,0,62);
   rays.addColorStop(0,'#fffef2');rays.addColorStop(.28,'#fff1c6');rays.addColorStop(.67,'#ffc25b99');rays.addColorStop(1,'#fdb13a00');
   a.fillStyle=rays;a.beginPath();
   for(let i=0;i<8;i++){const angle=i*Math.PI/4,length=i%2?7:(i%4===0?47:60);const x=Math.cos(angle)*length,y=Math.sin(angle)*length;if(i===0)a.moveTo(x,y);else a.lineTo(x,y);}
   a.closePath();a.fill();
  }
  return c;
 }
 const goldSprites={dot:glitterSprite(false),glint:glitterSprite(true)};
 function drawGlitter(ctx,list){
  // Cached soft-focus sprites permit hundreds of sparkling lights with no
  // per-particle gradients, filters, DOM elements or large texture uploads.
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(const o of list){
   if(o.alpha<.015)continue;
   const p=wishTreeProject(o,0),d=p.d*(o.sprite==='glint'?1.65:1);
   ctx.globalAlpha=o.alpha;ctx.drawImage(goldSprites[o.sprite],p.x-d/2,p.y-d/2,d,d);
  }
  ctx.restore();ctx.globalAlpha=1;
 }
 const gpuCanvas=document.createElement('canvas');gpuCanvas.className='wish-gpu';gpuCanvas.hidden=true;
 canvas.insertAdjacentElement('afterend',gpuCanvas);
 let gpu=null;try{gpu=window.createWishTreeGPU?.(gpuCanvas,particles)||null;}catch(e){console.warn('Wish tree GPU fallback',e);}
 gpuCanvas.hidden=!gpu;
 const snowCanvas=document.createElement('canvas');snowCanvas.id='wishForegroundSnow';snowCanvas.setAttribute('aria-hidden','true');canvas.insertAdjacentElement('afterend',snowCanvas);
 const fg=snowCanvas.getContext('2d');
 function resize(){
  const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
  // Bound rendering work on high-resolution LED outputs; keep native ratio.
  cssW=r.width;cssH=r.height;
  const ratio=Math.min(devicePixelRatio||1,(gpu?.available?1900:1200)/r.width,(gpu?.available?2900:1832)/r.height);
  w=canvas.width=Math.max(1,Math.round(r.width*ratio));h=canvas.height=Math.max(1,Math.round(r.height*ratio));
  if(gpu){gpuCanvas.width=w;gpuCanvas.height=h;}
  if(gpu?.available){const bgScale=Math.min(ratio,1200/r.width,1832/r.height);w=canvas.width=Math.max(1,Math.round(r.width*bgScale));h=canvas.height=Math.max(1,Math.round(r.height*bgScale));}
  snowCanvas.width=w;snowCanvas.height=h;
  positionDecorations();fitBalls();
 }
 const nameMeasure=document.createElement('canvas').getContext('2d');
 function fitBalls(){
  if(!cssW||!nameMeasure)return;
  for(const {ball,slot} of items){
   const label=ball.querySelector('.guest-name');
   if(!label)continue;
   const fit=wishTreeFitName(slot,ball.title,cssW,(text,size)=>{
    nameMeasure.font='700 '+size+'px Georgia, serif';
    return nameMeasure.measureText(text).width;
   });
   ball.style.width=fit.d+'%';label.style.fontSize=fit.font+'px';
   ball.classList.toggle('name-two',fit.lines.length>1);
   const rows=fit.lines.map(line=>{const span=document.createElement('span');span.textContent=line;return span;});
   label.replaceChildren(...rows);
  }
 }
 function positionDecorations(angle=wishTreeCoreAngle(elapsed)){
  // All 410 regular baubles orbit with the slow tree. Keep the DOM sizes
  // fixed and use a perspective scale in the transform to avoid per-frame layout.
  // Guest ornaments share exactly the same depth stack and can pass behind them.
  const c=Math.cos(angle),sin=Math.sin(angle);
  for(const entry of decorNodes){
   const {el,slot}=entry,x=slot.x*c-slot.z*sin,z=slot.x*sin+slot.z*c,k=210/(210-z);
   const px=(50+x*k)*cssW/100,py=(H*.48+(slot.y-H*.48)*k)*cssH/H;
   el.style.transform='translate3d('+px+'px,'+py+'px,0) scale('+k+') translate(-50%,-55.86%)';
   const order=wishTreeDepthOrder(z);if(entry.order!==order){el.style.zIndex=String(order);entry.order=order;}
  }
 }
 function visibleBalls(){
  const orbit=wishTreeOrbitAngle(elapsed);
  for(const {ball,slot} of items){
   const p=wishTreeProject(slot,orbit),px=p.x*cssW/100,py=p.y*cssH/H;
   // Real horizontal x/z orbit, with perspective and a unified depth stack.
   // Rear photos are covered by intervening decorations, not faded or swapped.
   ball.style.transform='translate3d('+px+'px,'+py+'px,0) translate(-50%,-50%)';
   ball.style.zIndex=String(wishTreeGuestDepth(slot,p.z));ball.classList.toggle('is-front',wishTreeFacing(slot,p.z)>.35);
  }
 }
 // The perforated star uses matching 3D geometry in both rendering paths.
 const starY=H*.103,starWallsFront=window.wishTreeStarWalls(false),starWallsRear=window.wishTreeStarWalls(true);
 function drawStarGlow(time){
  const glow=g.createRadialGradient(50,starY,0,50,starY,18);glow.addColorStop(0,'#ffb73c20');glow.addColorStop(.38,'#ffbc372d');glow.addColorStop(1,'#ffb83500');g.fillStyle=glow;g.fillRect(32,starY-18,36,36);
  // Light rays radiate around the silhouette without filling the letter openings.
  const a=.12+.08*Math.sin(time*.0012)**2;g.save();g.translate(50,starY);g.globalAlpha=a;for(let i=0;i<8;i++){g.rotate(T/8);const q=g.createLinearGradient(0,0,0,-13);q.addColorStop(0,'#ffe9ae00');q.addColorStop(.42,'#ffdb7db0');q.addColorStop(1,'#ffcb5400');g.fillStyle=q;g.beginPath();g.moveTo(-.12,-4);g.lineTo(.12,-4);g.lineTo(0,-13);g.fill();}g.restore();
 }
 const starLayer=document.createElement("canvas"),starCanvasCtx=g;
 function drawStar(starAngle){
  const bg=starCanvasCtx,x0=38,y0=starY-12,extent=24;
  const sw=Math.ceil(extent*w/W),sh=Math.ceil(extent*h/H);
  if(starLayer.width!==sw||starLayer.height!==sh){starLayer.width=sw;starLayer.height=sh;}
  const g=starLayer.getContext("2d"),sx=sw/extent,sy=sh/extent;
  g.setTransform(sx,0,0,sy,-x0*sx,-y0*sy);g.clearRect(x0,y0,extent,extent);
  const c=Math.cos(starAngle),s=Math.sin(starAngle),mirror=c<0,near=mirror?-1:1,far=-near,loops=window.wishTreeStarLoopsForAngle(starAngle);
  const project=p=>wishTreeProject({x:p[0],y:p[1]+starY,z:p[2],d:0},starAngle);
  function face(sign){g.beginPath();for(const poly of loops){poly.forEach((v,i)=>{const p=project(window.wishTreeStarFacePoint(v,sign));if(i===0)g.moveTo(p.x,p.y);else g.lineTo(p.x,p.y);});g.closePath();}const q=g.createLinearGradient(43+1.8*c,starY-7,57+1.8*c,starY+6);for(const [x,color] of [[0,'#4b2b0a'],[.12,'#aa6e21'],[.29,'#fff3c0'],[.37,'#dca247'],[.55,'#a16016'],[.69,'#fbe0a0'],[.78,'#fff5d5'],[.82,'#b17b25'],[1,'#59320a']])q.addColorStop(x,color);g.fillStyle=q;g.fill('evenodd');}
  face(far);
  const walls=(mirror?starWallsRear:starWallsFront).map(w=>{const p=w.p.map(project),[x,y,z]=w.n,nx=x*c-z*s,nz=x*s+z*c,light=Math.max(0,nx*-.5+y*-.65+nz*.72);return {p,z:p.reduce((n,q)=>n+q.z,0)/4,light,kind:w.kind};});
  walls.sort((a,b)=>a.z-b.z);for(const f of walls){g.fillStyle='hsl(39 78% '+((f.kind==='cut'?16:26)+f.light*54)+'%)';g.beginPath();f.p.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fill();}
  face(near);
  // Digital aperture: guarantee transparency through the silhouette.
  g.globalCompositeOperation="destination-out";g.beginPath();for(const poly of loops.slice(1)){poly.forEach((v,i)=>{const p=project(window.wishTreeStarFacePoint(v,near));if(i===0)g.moveTo(p.x,p.y);else g.lineTo(p.x,p.y);});g.closePath();}g.fillStyle="#000";g.fill("evenodd");g.globalCompositeOperation="source-over";bg.drawImage(starLayer,x0,y0,extent,extent);
 }
 function drawSnow(ctx,list,time,near){
  for(const f of list){
   const x=(f.x+Math.sin(time*.00065+f.phase)*(near?3.2:1.9)+W)%W,y=(f.y+time*.001*f.s)%H;
   ctx.globalAlpha=near?(f.flake?.20+.24*Math.sin(f.phase+time*.0007)**2:.24+.40*Math.sin(f.phase+time*.001)**2):(f.flake?.30+.37*Math.sin(f.phase+time*.0005)**2:.24+.50*Math.sin(f.phase+time*.0009)**2);
   if(f.flake){ctx.save();ctx.translate(x,y);ctx.rotate(f.phase+time*.00018);ctx.drawImage(flakes[Math.floor(f.phase)%flakes.length],-f.d/2,-f.d/2,f.d,f.d);ctx.restore();}
   else{ctx.fillStyle='#fff5e3';ctx.beginPath();ctx.arc(x,y,f.d/2,0,T);ctx.fill();}
  }
  ctx.globalAlpha=1;
 }
 function render(time){
  frame=requestAnimationFrame(render);
  if(stopped||!w||!h||document.hidden){last=time;return;}
  if(last!==null)elapsed+=Math.max(0,time-last);last=time;
  g.setTransform(w/W,0,0,h/H,0,0);
  g.fillStyle='#030708';g.fillRect(0,0,W,H);
  const ambient=g.createRadialGradient(50,H*.46,1,50,H*.46,76);ambient.addColorStop(0,'#25301c');ambient.addColorStop(.34,'#13271f');ambient.addColorStop(.72,'#071311');ambient.addColorStop(1,'#030608');g.fillStyle=ambient;g.fillRect(0,0,W,H);
  const halo=g.createRadialGradient(50,H*.46,0,50,H*.46,45);halo.addColorStop(0,'#ffbb3c12');halo.addColorStop(.55,'#ffc45c08');halo.addColorStop(1,'#ffba3600');g.fillStyle=halo;g.fillRect(0,0,W,H);
  drawSnow(g,snow,time,false);
  const gold=wishTreeGlitter.frame(glitterSeeds,elapsed);drawGlitter(g,gold.rear);
  g.globalAlpha=1;
  const core=wishTreeCoreAngle(elapsed);
  if(gpu?.available){try{gpu.render(core,time,wishTreeStarAngle(elapsed),false);}catch(e){console.warn('Wish tree GPU runtime fallback',e);gpu.destroy();gpu=null;gpuCanvas.hidden=true;}}
  else {
  const scene=particles.map(o=>({o,p:wishTreeProject(o,core)})).sort((a,b)=>a.p.z-b.p.z);
  for(const {o,p} of scene){
   let d=p.d;
   if(o.kind==='light'){d*=6;g.globalAlpha=.5+.5*Math.sin(time*.003+o.phase)**2;}
   else g.globalAlpha=.94;
   g.drawImage(lightSprite,p.x-d/2,p.y-d/2,d,d);
  }
  }
  g.globalAlpha=1;drawStarGlow(time);drawStar(wishTreeStarAngle(elapsed));positionDecorations(core);visibleBalls();
  if(fg){fg.setTransform(w/W,0,0,h/H,0,0);fg.clearRect(0,0,W,H);drawGlitter(fg,gold.front);drawSnow(fg,foregroundSnow,time,true);}
 }
 // The tree, guest ornaments and star revolve independently in one direction.
 window.addEventListener('resize',resize);
 resize();frame=requestAnimationFrame(render);
 return {resize,update(list){const existing=new Map(items.map(({ball,slot})=>[ball,slot]));const occupied=new Set(list.map(ball=>existing.get(ball)).filter(Boolean));items=list.map(ball=>{let slot=existing.get(ball);if(!slot){slot=slots.find(s=>!occupied.has(s));occupied.add(slot);}return {ball,slot};});for(const {ball,slot} of items){ball.style.left='0';ball.style.top='0';ball.style.width=slot.d+'%';ball.style.opacity='1';ball.style.visibility='visible';}fitBalls();visibleBalls();},pause(v){stopped=v;},destroy(){cancelAnimationFrame(frame);window.removeEventListener('resize',resize);gpu?.destroy();gpuCanvas.remove();snowCanvas.remove();for(const {el} of decorNodes)el.remove();}};
};
