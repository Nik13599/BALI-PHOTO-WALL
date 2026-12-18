'use strict';
const $=id=>document.getElementById(id);
const role=location.pathname==='/screen/wish-tree'?'screen':location.pathname==='/admin/wish-tree'?'admin':'guest';
const api=role==='guest'?'/api/wish-tree/state':'/api/'+role+'/wish-tree';
const slots=wishTreeSlots();
let state={},timer,busy=false,page=-1,revision='',selected=null,previewURL='',refreshing=false,guestMutation=0;
function error(e){$('error').textContent=e.message;}
async function req(url,data,attempt=0){
 const form=data instanceof FormData;
 const r=await fetch(url,data?{method:'POST',headers:{'X-BALI-Action':'1',...(form?{}:{'Content-Type':'application/json'})},body:form?data:JSON.stringify(data)}:{cache:'no-store'});
 if(form&&r.status===503&&attempt<3){await new Promise(resolve=>setTimeout(resolve,750+Math.random()*750+attempt*500));return req(url,data,attempt+1);}
 if(r.status===401){scene?.destroy();scene=null;$('interface').hidden=false;$('login').hidden=false;$('screen').hidden=true;$('admin').hidden=true;throw Error('Введите пароль');}
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Ошибка соединения');
 return r.json();
}
$('login').onsubmit=async e=>{e.preventDefault();try{await req('/api/'+role+'/login',{password:$('pass').value});$('pass').value='';$('login').hidden=true;$('error').textContent='';refresh();}catch(e){error(e)}};
function makeBall(p,large=false){
 const b=document.createElement('div');b.className='ball';
 if(p.clip&&large){const v=document.createElement('video');v.src='/api/screen/wish-tree/video/'+p.id;v.muted=true;v.playsInline=true;v.autoplay=true;v.loop=true;b.append(v);v.play().catch(()=>{});}
 else if(p.pic){const img=new Image();img.decoding='async';img.src='/api/screen/wish-tree/photo/'+p.id;img.alt=p.name;b.append(img);}
 else{const i=document.createElement('i');i.textContent='✦';b.append(i);}
 if(p.clip&&!large){const i=document.createElement('span');i.className='playmark';i.textContent='▶';b.append(i);}
 if(!large){const label=document.createElement('span');label.className='guest-name';label.textContent=p.name;b.append(label);}
 b.title=p.name;return b;
}
let scene=null;
let balls=new Map(),playing=null,pageStarted=0,seenScreenIds=null;
function stopClip(){if(!playing)return;const {video,img}=playing;video.pause();video.removeAttribute('src');video.load();video.remove();if(img)img.hidden=false;playing=null;}
function renderScreen(s){
 $('screen').hidden=false;$('interface').hidden=true;
 if(!$('qr').getAttribute('src'))$('qr').src='/api/screen/wish-tree/qr';
 $('qrCta').hidden=!s.enabled;
 if(!scene){scene=createWishTreeScene($('pine'),$('ornaments'),slots);page=-1;}
 const pages=Math.max(1,Math.ceil(s.items.length/slots.length));let p=page<0?0:Math.min(page,pages-1);
 // Fresh submissions become visible on the screen even when the tree has multiple pages.
 let fresh=-1;if(seenScreenIds)for(let i=s.items.length-1;i>=0;i--)if(!seenScreenIds.has(s.items[i].id)){fresh=i;break;}
 if(fresh!==-1)p=Math.floor(fresh/slots.length);
 if(page<0||p!==page||fresh!==-1)pageStarted=performance.now();else if(pages>1&&performance.now()-pageStarted>=75000){p=(p+1)%pages;pageStarted=performance.now();}
 seenScreenIds=new Set(s.items.map(x=>x.id));
 if(page!==p||revision!==s.revision){
  stopClip();page=p;revision=s.revision;
  const items=s.items.slice(p*slots.length,(p+1)*slots.length),wanted=new Set(items.map(x=>x.id));
  for(const [id,b] of balls)if(!wanted.has(id)){b.remove();balls.delete(id);}
  items.forEach(item=>{let b=balls.get(item.id);if(!b){b=makeBall(item);b.classList.add('rotating-ball');balls.set(item.id,b);$('ornaments').append(b);}});
  scene.update(items.map(item=>balls.get(item.id)));
 }
 // Play one video within its glass ornament at a time; all other balls use posters.
 {const clips=s.items.slice(p*slots.length,(p+1)*slots.length).filter(x=>x.clip);
  const item=clips[Math.floor(Date.now()/16000)%clips.length];
  if(item&&playing?.id!==item.id){stopClip();const b=balls.get(item.id);if(b){const img=b.querySelector('img'),v=document.createElement('video');v.src='/api/screen/wish-tree/video/'+item.id;v.muted=true;v.loop=true;v.playsInline=true;v.autoplay=true;b.append(v);playing={id:item.id,video:v,img};v.play().then(()=>{if(playing?.video===v&&img)img.hidden=true}).catch(()=>{if(playing?.video===v)stopClip()});}}
 }
}
function renderAdmin(s){
 $('admin').hidden=false;$('adminStatus').textContent=(s.enabled?'Приём открыт':'Приём закрыт')+' · На ёлке: '+s.items.filter(x=>x.status==='ok').length;
 if(revision===s.revision)return;revision=s.revision;
 $('queue').replaceChildren();
 for(const p of s.items){
  const row=document.createElement('article');
  if(p.clip){const v=document.createElement('video');v.src='/api/admin/wish-tree/video/'+p.id;v.controls=true;v.playsInline=true;v.preload='none';row.append(v);}
  else if(p.pic){const img=new Image();img.src='/api/admin/wish-tree/photo/'+p.id;img.alt='Фото гостя';img.loading='lazy';row.append(img);}
  const span=document.createElement('span');span.textContent=p.name+' · '+p.wish;row.append(span);
  for(const [action,label] of [['reject','Удалить']]){const b=document.createElement('button');b.dataset.action=action;b.dataset.id=p.id;b.textContent=label;row.append(b);}
  $('queue').append(row);
 }
}
function renderGuest(s){$('guest').hidden=false;const joined=s.me&&s.me.status!=='no';$('join').hidden=!s.enabled||joined;$('guestStatus').textContent=joined?(s.me.status==='ok'?'Твой шар уже на ёлке!':'Поздравление отправлено'):!s.enabled?'Приём поздравлений пока закрыт':s.me?.status==='no'?'Попробуй отправить другой материал':'Добавь своё воспоминание на общую ёлку.';}
async function refresh(){if(refreshing||(role==='guest'&&busy))return;refreshing=true;const observedMutation=guestMutation;clearTimeout(timer);try{const s=await req(api+(state.revision?'?revision='+encodeURIComponent(state.revision):''));if(role==='guest'&&observedMutation!==guestMutation)return;s.items??=state.items||[];state=s;if(role==='screen')renderScreen(s);else if(role==='admin')renderAdmin(s);else renderGuest(s);}catch(e){error(e)}finally{refreshing=false;if($('login').hidden)timer=setTimeout(refresh,role==='screen'?1000:role==='admin'?4000:8000);}}
const cropApi=wishTreeCrop,cropCanvas=$('cropCanvas'),cropZoom=$('cropZoom'),cropCtx=cropCanvas.getContext('2d');
const cropCenter={x:.5,y:.5},pointers=new Map();
let crop=null;
function paintCrop(){
 if(!crop)return;
 cropApi.draw(cropCtx,$('photo'),crop,cropCanvas.width);
 cropZoom.value=String(crop.zoom);$('cropMinus').disabled=crop.zoom<=1+1e-6;$('cropPlus').disabled=crop.zoom>=cropApi.maxZoom-1e-6;
}
function adjustCrop(from,to,zoom){if(!crop||busy)return;crop=cropApi.transform(crop,from,to,zoom);paintCrop();}
function resetCrop(){if(!crop||busy)return;crop=cropApi.start(crop.w,crop.h);paintCrop();}
function pos(e){const r=cropCanvas.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};}
const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2}),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
cropCanvas.addEventListener('pointerdown',e=>{
 if(!crop||busy||pointers.size>=2||(e.pointerType==='mouse'&&e.button!==0))return;
 e.preventDefault();pointers.set(e.pointerId,pos(e));cropCanvas.setPointerCapture?.(e.pointerId);
});
cropCanvas.addEventListener('pointermove',e=>{
 if(!crop||busy||!pointers.has(e.pointerId))return;
 e.preventDefault();const before=[...pointers.values()];pointers.set(e.pointerId,pos(e));const after=[...pointers.values()];
 if(before.length===1)adjustCrop(before[0],after[0],crop.zoom);
 else{const old=distance(...before);if(old>1e-4)adjustCrop(midpoint(...before),midpoint(...after),crop.zoom*distance(...after)/old);}
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])cropCanvas.addEventListener(event,e=>pointers.delete(e.pointerId));
cropCanvas.addEventListener('wheel',e=>{if(!crop||busy)return;e.preventDefault();const p=pos(e);adjustCrop(p,p,crop.zoom*Math.exp(-e.deltaY*.002));},{passive:false});
cropCanvas.addEventListener('keydown',e=>{
 if(!crop||busy)return;
 const step=.06,delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
 if(delta){e.preventDefault();adjustCrop(cropCenter,{x:.5+delta[0],y:.5+delta[1]},crop.zoom);}
 else if(['+','=','-','_'].includes(e.key)){e.preventDefault();adjustCrop(cropCenter,cropCenter,crop.zoom*(e.key==='-'||e.key==='_'?1/1.2:1.2));}
});
cropZoom.oninput=()=>adjustCrop(cropCenter,cropCenter,Number(cropZoom.value));
$('cropMinus').onclick=()=>adjustCrop(cropCenter,cropCenter,crop.zoom/1.2);
$('cropPlus').onclick=()=>adjustCrop(cropCenter,cropCenter,crop.zoom*1.2);
$('cropReset').onclick=resetCrop;
function clearPreview(){
 const v=$('video');v.pause();v.removeAttribute('src');v.load();v.hidden=true;
 const photo=$('photo');photo.onload=null;photo.onerror=null;photo.removeAttribute('src');photo.hidden=true;
 crop=null;pointers.clear();$('cropEditor').hidden=true;
 if(previewURL)URL.revokeObjectURL(previewURL);previewURL='';
}
function choose(input,other){
 if(busy)return;
 clearPreview();other.value='';selected=input.files[0]||null;$('error').textContent='';$('submit').disabled=false;
 if(!selected)return;
 const file=selected;previewURL=URL.createObjectURL(file);
 if(file.type.startsWith('video/')){const v=$('video');v.src=previewURL;v.hidden=false;return;}
 const photo=$('photo');$('submit').disabled=true;
 photo.onload=()=>{if(selected!==file)return;try{crop=cropApi.start(photo.naturalWidth,photo.naturalHeight);$('cropEditor').hidden=false;paintCrop();$('submit').disabled=false;}catch(e){error(e);}};
 photo.onerror=()=>{if(selected!==file)return;error(Error('Не удалось открыть фото. Выбери JPEG, PNG или WebP.'));};
 photo.src=previewURL;
}
$('file').onchange=()=>choose($('file'),$('camera'));$('camera').onchange=()=>choose($('camera'),$('file'));
async function poster(el){
 if(el.tagName==='IMG'&&el.decode)await el.decode();
 const w=el.videoWidth||el.naturalWidth,h=el.videoHeight||el.naturalHeight;if(!w||!h)throw Error('Дождись предпросмотра');
 const frame=el.tagName==='IMG'?(crop||cropApi.start(w,h)):cropApi.start(w,h);
 const size=Math.max(1,Math.min(720,Math.round(cropApi.rect(frame).side))),c=document.createElement('canvas');
 c.width=c.height=size;cropApi.draw(c.getContext('2d'),el,frame,size);
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.86));if(!blob)throw Error('Не удалось обработать файл');return blob;
}
$('join').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;guestMutation++;$('file').disabled=$('camera').disabled=true;$('submit').disabled=true;$('submit').textContent='Загружаем…';try{
 const form=new FormData(e.target);
 if(selected){
  if(selected.type.startsWith('video/')){
   const v=$('video');if(selected.size>8*1024*1024)throw Error('Видео до 8 МБ');if(!Number.isFinite(v.duration)||v.duration>15.5||v.duration<=0)throw Error('Видео до 15 секунд');if(v.readyState<2)throw Error('Дождись предпросмотра видео');
   form.set('video',selected);form.set('poster',await poster(v),'frame.jpg');
  }else form.set('poster',await poster($('photo')),'photo.jpg');
 }
 const result=await req('/api/wish-tree/join',form);e.target.reset();selected=null;clearPreview();$('error').textContent='';state={...state,...result};renderGuest(state);
 }catch(e){error(e)}finally{busy=false;$('file').disabled=$('camera').disabled=false;$('submit').disabled=!!selected&&!selected.type.startsWith('video/')&&!crop;$('submit').textContent='Повесить шар';refresh();}};
$('admin').onclick=async e=>{const action=e.target.dataset.action;if(!action||busy)return;if(action==='clear'&&!confirm('Удалить все поздравления без возможности восстановления?'))return;busy=true;e.target.disabled=true;try{await req(api,{action,id:Number(e.target.dataset.id)});$('error').textContent='';refresh();}catch(e){error(e)}finally{busy=false;e.target.disabled=false;}};
if(role==='screen'){$('screen').addEventListener('dblclick',()=>document.documentElement.requestFullscreen?.().catch(()=>{}));}
refresh();
