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
 if(r.status===401){document.body.classList.remove('wish-admin-mode');if($('adminDetail')?.open)closeAdminDetail();scene?.destroy();scene=null;$('interface').hidden=false;$('login').hidden=false;$('screen').hidden=true;$('admin').hidden=true;throw Error('Введите пароль');}
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Ошибка соединения');
 return r.json();
}
$('login').onsubmit=async e=>{e.preventDefault();try{await req('/api/'+role+'/login',{password:$('pass').value});$('pass').value='';$('login').hidden=true;$('error').textContent='';refresh();}catch(e){error(e)}};
function makeBall(p,large=false){
 const b=document.createElement('div');b.className='ball';
 if(p.clip&&large){const v=document.createElement('video');v.src='/api/screen/wish-tree/video/'+p.id;v.muted=true;v.playsInline=true;v.autoplay=true;v.loop=true;b.append(v);v.play().catch(()=>{});}
 else if(p.pic){const img=new Image();img.decoding='async';img.alt=p.name;if(!large)wishTreeSphere.prepare(img);img.src='/api/screen/wish-tree/photo/'+p.id;b.append(img);}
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
let adminPage=0,adminItems=[];
const adminPageSize=()=>innerHeight>=740?7:innerHeight>=650?6:innerHeight>=530?5:innerHeight>=450?4:3;
const adminType=p=>p.clip?'Видео':p.pic?'Фото':'Пожелание';
function adminTime(ms){
 if(!Number.isFinite(ms)||ms<=0)return '';
 const mins=Math.max(0,Math.floor((Date.now()-ms)/60000));
 return mins===0?'только что':mins<60?mins+' мин назад':mins<1440?Math.floor(mins/60)+' ч назад':Math.floor(mins/1440)+' дн назад';
}
function adminSub(p){const time=adminTime(p.created_ms);return adminType(p)+(time?' · '+time:'');}
function closeAdminDetail(){
 const dialog=$('adminDetail');if(dialog.open){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');}
 $('adminDetailBody').replaceChildren();
}
function showAdminDetail(p){
 const body=$('adminDetailBody');body.replaceChildren();
 if(p.clip){const v=document.createElement('video');v.src='/api/admin/wish-tree/video/'+p.id;v.controls=true;v.playsInline=true;v.preload='metadata';body.append(v);}
 else if(p.pic){const img=new Image();img.src='/api/admin/wish-tree/photo/'+p.id;img.alt=p.name;body.append(img);}
 const title=document.createElement('h3');title.textContent=p.name;body.append(title);
 if(p.wish){const wish=document.createElement('p');wish.textContent=p.wish;body.append(wish);}
 const time=document.createElement('small');time.textContent=adminSub(p);body.append(time);
 const dialog=$('adminDetail');if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
}
function drawAdminQueue(){
 if(role!=='admin'||$('admin').hidden)return;
 const q=$('adminSearch').value.trim().toLocaleLowerCase('ru'),list=adminItems.filter(p=>String(p.name||'').toLocaleLowerCase('ru').includes(q)),size=adminPageSize(),pages=Math.max(1,Math.ceil(list.length/size));
 adminPage=Math.max(0,Math.min(adminPage,pages-1));const start=adminPage*size,queue=$('queue');
 queue.style.gridTemplateRows='repeat('+size+',minmax(0,1fr))';queue.replaceChildren();
 for(const p of list.slice(start,start+size)){
  const row=document.createElement('article');row.className='wish-admin-row';
  const thumb=document.createElement('button');thumb.type='button';thumb.className='wish-admin-thumb';thumb.setAttribute('aria-label','Открыть '+p.name);thumb.onclick=()=>showAdminDetail(p);
  if(p.pic){const img=new Image();img.src='/api/admin/wish-tree/photo/'+p.id;img.alt='';img.loading='lazy';thumb.append(img);}else{thumb.textContent='✦';}
  if(p.clip){const mark=document.createElement('i');mark.textContent='▶';thumb.append(mark);}
  const data=document.createElement('div');data.className='wish-admin-row-data';
  const name=document.createElement('button');name.type='button';name.className='wish-admin-name';name.textContent=p.name;name.onclick=()=>showAdminDetail(p);
  const meta=document.createElement('small');meta.dataset.itemId=String(p.id);meta.textContent=adminSub(p);data.append(name,meta);
  const remove=document.createElement('button');remove.type='button';remove.className='wish-admin-remove';remove.dataset.action='reject';remove.dataset.id=String(p.id);remove.setAttribute('aria-label','Удалить '+p.name);remove.textContent='×';
  row.append(thumb,data,remove);queue.append(row);
 }
 if(!list.length){const empty=document.createElement('p');empty.className='wish-admin-empty';empty.textContent=q?'Ничего не найдено':'Загрузок пока нет';queue.append(empty);}
 $('adminPage').textContent=list.length?(start+1)+'–'+Math.min(start+size,list.length)+' из '+list.length:'Нет загрузок';
 $('adminPrev').disabled=adminPage===0;$('adminNext').disabled=adminPage+1>=pages;
}
function renderAdmin(s){
 $('admin').hidden=false;document.body.classList.add('wish-admin-mode');
 $('adminStatus').textContent=s.enabled?'Приём открыт':'Приём закрыт';$('adminCount').textContent=String(s.items.filter(x=>x.status==='ok').length);
 $('adminCard').classList.toggle('is-closed',!s.enabled);$('adminToggle').dataset.action=s.enabled?'close':'open';$('adminToggle').setAttribute('aria-checked',String(s.enabled));
 if(revision===s.revision){
  const byId=new Map(adminItems.map(p=>[String(p.id),p]));for(const meta of $('queue').querySelectorAll('[data-item-id]')){const p=byId.get(meta.dataset.itemId);if(p)meta.textContent=adminSub(p);}return;
 }
 revision=s.revision;adminItems=s.items;drawAdminQueue();
}
$('adminSearch').oninput=()=>{adminPage=0;drawAdminQueue();};
$('adminPrev').onclick=()=>{adminPage--;drawAdminQueue();};$('adminNext').onclick=()=>{adminPage++;drawAdminQueue();};
$('adminDetailClose').onclick=closeAdminDetail;$('adminDetail').addEventListener('close',()=>$('adminDetailBody').replaceChildren());
if(role==='admin')window.addEventListener('resize',drawAdminQueue);
const PHOTO_TYPES='image/jpeg,image/png,image/webp',MEDIA_TYPES=PHOTO_TYPES+',video/mp4,video/webm';
function guestInputState(s){
 const photosOnly=!!s.otherUsed;
 $('file').accept=photosOnly?PHOTO_TYPES:MEDIA_TYPES;$('fileLabel').textContent=photosOnly?'Фотография':'Фото или видеокружок';
 $('cameraLabel').hidden=$('videoNote').hidden=photosOnly;
 $('file').disabled=busy;$('camera').disabled=busy||photosOnly;
}
function renderGuest(s){
 $('guest').hidden=false;$('join').hidden=!s.enabled;guestInputState(s);
 const n=s.photoCount||0;
 $('guestStatus').textContent=!s.enabled?'Приём поздравлений пока закрыт':n?'Твоих фотошаров на ёлке: '+n+'. Можешь добавить ещё.':s.otherUsed?'Твой шар уже на ёлке! Добавь фотографию.':s.me?.status==='no'?'Можешь загрузить другую фотографию.':'Добавь своё воспоминание на общую ёлку. Фотографии можно добавлять снова и снова.';
}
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
 if(state.otherUsed&&selected.type.startsWith('video/')){selected=null;input.value='';error(Error('Добавь фотографию — шар с видео или пожеланием уже отправлен.'));return;}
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
 if(state.otherUsed&&(!selected||selected.type.startsWith('video/')))throw Error('Добавь фотографию — шар с видео или пожеланием уже отправлен.');
 if(selected){
  if(selected.type.startsWith('video/')){
   const v=$('video');if(selected.size>8*1024*1024)throw Error('Видео до 8 МБ');if(!Number.isFinite(v.duration)||v.duration>15.5||v.duration<=0)throw Error('Видео до 15 секунд');if(v.readyState<2)throw Error('Дождись предпросмотра видео');
   form.set('video',selected);form.set('poster',await poster(v),'frame.jpg');
  }else form.set('poster',await poster($('photo')),'photo.jpg');
 }
 const result=await req('/api/wish-tree/join',form);
 // Retain the guest's name and visible consent; only reset the submitted
 // media and wish. The form remains available for the next individual photo.
 const name=String(form.get('name')||''),consent=form.get('consent')==='1';
 e.target.reset();e.target.elements.namedItem('name').value=name;e.target.elements.namedItem('consent').checked=consent;
 selected=null;clearPreview();$('error').textContent='';state={...state,...result};renderGuest(state);
 }catch(e){error(e)}finally{busy=false;guestInputState(state);$('submit').disabled=!!selected&&!selected.type.startsWith('video/')&&!crop;$('submit').textContent='Повесить шар';refresh();}};
$('admin').onclick=async e=>{const action=e.target.dataset.action;if(!action||busy)return;if(action==='clear'&&!confirm('Удалить все поздравления без возможности восстановления?'))return;if(action==='reject'&&!confirm('Удалить это поздравление с ёлки?'))return;busy=true;e.target.disabled=true;try{await req(api,{action,id:Number(e.target.dataset.id)});$('error').textContent='';refresh();}catch(e){error(e)}finally{busy=false;e.target.disabled=false;}};
if(role==='screen'){$('screen').addEventListener('dblclick',()=>document.documentElement.requestFullscreen?.().catch(()=>{}));}
refresh();
