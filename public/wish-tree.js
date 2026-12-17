'use strict';
const $=id=>document.getElementById(id);
const role=location.pathname==='/screen/wish-tree'?'screen':location.pathname==='/admin/wish-tree'?'admin':'guest';
const api=role==='guest'?'/api/wish-tree/state':'/api/'+role+'/wish-tree';
const slots=wishTreeSlots();
let state={},timer,busy=false,focusKey='',page=-1,revision='',selected=null,previewURL='',refreshing=false;
function error(e){$('error').textContent=e.message;}
async function req(url,data){
 const form=data instanceof FormData;
 const r=await fetch(url,data?{method:'POST',headers:{'X-BALI-Action':'1',...(form?{}:{'Content-Type':'application/json'})},body:form?data:JSON.stringify(data)}:{});
 if(r.status===401){scene?.destroy();scene=null;$('interface').hidden=false;$('login').hidden=false;$('screen').hidden=true;$('admin').hidden=true;throw Error('Введите пароль');}
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Ошибка соединения');
 return r.json();
}
$('login').onsubmit=async e=>{e.preventDefault();try{await req('/api/'+role+'/login',{password:$('pass').value});$('pass').value='';$('login').hidden=true;$('error').textContent='';refresh();}catch(e){error(e)}};
function makeBall(p,large=false){
 const b=document.createElement('div');b.className='ball';
 if(p.clip&&large){const v=document.createElement('video');v.src='/api/screen/wish-tree/video/'+p.id;v.muted=true;v.playsInline=true;v.autoplay=true;v.loop=true;b.append(v);v.play().catch(()=>{});}
 else if(p.pic){const img=new Image();img.src='/api/screen/wish-tree/photo/'+p.id;img.alt=p.name;b.append(img);}
 else{const i=document.createElement('i');i.textContent='✦';b.append(i);}
 if(p.clip&&!large){const i=document.createElement('span');i.className='playmark';i.textContent='▶';b.append(i);}
 if(!large){const label=document.createElement('span');label.className='guest-name';label.textContent=p.name;b.append(label);}
 b.title=p.name;return b;
}
let scene=null;
let balls=new Map(),playing=null,pageStarted=0;
function stopClip(){if(!playing)return;const {video,img}=playing;video.pause();video.removeAttribute('src');video.load();video.remove();if(img)img.hidden=false;playing=null;}
function renderScreen(s){
 $('screen').hidden=false;$('interface').hidden=true;
 if(!$('qr').getAttribute('src'))$('qr').src='/api/screen/wish-tree/qr';
 $('qr').hidden=!s.enabled;
 $('count').textContent=s.enabled?s.items.length+' поздравлений':'Приём поздравлений закрыт';
 if(!scene){scene=createWishTreeScene($('pine'),$('ornaments'),slots);page=-1;}
 const pages=Math.max(1,Math.ceil(s.items.length/slots.length));let p=page<0?0:Math.min(page,pages-1);if(page<0||p!==page)pageStarted=performance.now();else if(pages>1&&performance.now()-pageStarted>=75000){p=(p+1)%pages;pageStarted=performance.now();}
 if(page!==p||revision!==s.revision){
  stopClip();page=p;revision=s.revision;
  const items=s.items.slice(p*slots.length,(p+1)*slots.length),wanted=new Set(items.map(x=>x.id));
  for(const [id,b] of balls)if(!wanted.has(id)){b.remove();balls.delete(id);}
  items.forEach(item=>{let b=balls.get(item.id);if(!b){b=makeBall(item);b.classList.add('rotating-ball');balls.set(item.id,b);$('ornaments').append(b);}});
  scene.update(items.map(item=>balls.get(item.id)));
 }
 const f=s.focus&&s.items.find(x=>x.id===s.focus.id),key=f?String(f.id):'';
 if(focusKey!==key){focusKey=key;$('featured').replaceChildren();$('spotlight').hidden=!f;if(f){stopClip();$('featured').append(makeBall(f,true));$('featuredName').textContent=f.name;$('featuredWish').textContent=f.wish;}}
 // Play one video within its glass ornament at a time; all other balls use posters.
 if(!f){const clips=s.items.slice(p*slots.length,(p+1)*slots.length).filter(x=>x.clip);
  const item=clips[Math.floor(Date.now()/16000)%clips.length];
  if(item&&playing?.id!==item.id){stopClip();const b=balls.get(item.id);if(b){const img=b.querySelector('img'),v=document.createElement('video');v.src='/api/screen/wish-tree/video/'+item.id;v.muted=true;v.loop=true;v.playsInline=true;v.autoplay=true;b.append(v);playing={id:item.id,video:v,img};v.play().then(()=>{if(playing?.video===v&&img)img.hidden=true}).catch(()=>{if(playing?.video===v)stopClip()});}}
 }
}
function renderAdmin(s){
 $('admin').hidden=false;$('adminStatus').textContent=(s.enabled?'Приём открыт':'Приём закрыт')+' · На проверке: '+s.items.filter(x=>x.status==='pending').length+' · На ёлке: '+s.items.filter(x=>x.status==='ok').length;
 if(revision===s.revision)return;revision=s.revision;
 $('queue').replaceChildren();
 for(const p of s.items){
  const row=document.createElement('article');
  if(p.clip){const v=document.createElement('video');v.src='/api/admin/wish-tree/video/'+p.id;v.controls=true;v.playsInline=true;v.preload='none';row.append(v);}
  else if(p.pic){const img=new Image();img.src='/api/admin/wish-tree/photo/'+p.id;img.alt='Фото гостя';img.loading='lazy';row.append(img);}
  const span=document.createElement('span');span.textContent=p.name+' · '+(p.status==='ok'?'На ёлке':'На проверке')+' '+p.wish;row.append(span);
  for(const [action,label] of p.status==='ok'?[['focus','Крупный план'],['reject','Убрать']]:[['approve','Одобрить'],['reject','Отклонить']]){const b=document.createElement('button');b.dataset.action=action;b.dataset.id=p.id;b.textContent=label;row.append(b);}
  $('queue').append(row);
 }
}
function renderGuest(s){$('guest').hidden=false;const joined=s.me&&s.me.status!=='no';$('join').hidden=!s.enabled||joined;$('guestStatus').textContent=joined?(s.me.status==='ok'?'Твой шар уже на ёлке!':'Поздравление на проверке'):!s.enabled?'Приём поздравлений пока закрыт':s.me?.status==='no'?'Попробуй отправить другой материал':'Добавь своё воспоминание на общую ёлку.';}
async function refresh(){if(refreshing)return;refreshing=true;clearTimeout(timer);try{const s=await req(api+(state.revision?'?revision='+encodeURIComponent(state.revision):''));s.items??=state.items||[];state=s;if(role==='screen')renderScreen(s);else if(role==='admin')renderAdmin(s);else renderGuest(s);}catch(e){error(e)}finally{refreshing=false;if($('login').hidden)timer=setTimeout(refresh,role==='screen'?1200:role==='admin'?4000:8000);}}
function clearPreview(){const v=$('video');v.pause();v.removeAttribute('src');v.load();v.hidden=true;$('photo').removeAttribute('src');$('photo').hidden=true;if(previewURL)URL.revokeObjectURL(previewURL);previewURL='';}
function choose(input,other){clearPreview();other.value='';selected=input.files[0]||null;if(!selected)return;previewURL=URL.createObjectURL(selected);const el=selected.type.startsWith('video/')?$('video'):$('photo');el.src=previewURL;el.hidden=false;}
$('file').onchange=()=>choose($('file'),$('camera'));$('camera').onchange=()=>choose($('camera'),$('file'));
async function poster(el){const w=el.videoWidth||el.naturalWidth,h=el.videoHeight||el.naturalHeight;if(!w||!h)throw Error('Дождись предпросмотра');const n=Math.min(w,h),c=document.createElement('canvas');const size=Math.min(720,n);c.width=c.height=size;c.getContext('2d').drawImage(el,(w-n)/2,(h-n)/2,n,n,0,0,size,size);const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.92));if(!blob)throw Error('Не удалось обработать файл');return blob;}
$('join').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('submit').disabled=true;try{
 const form=new FormData(e.target);
 if(selected){
  if(selected.type.startsWith('video/')){
   const v=$('video');if(selected.size>8*1024*1024)throw Error('Видео до 8 МБ');if(!Number.isFinite(v.duration)||v.duration>15.5||v.duration<=0)throw Error('Видео до 15 секунд');if(v.readyState<2)throw Error('Дождись предпросмотра видео');
   form.set('video',selected);form.set('poster',await poster(v),'frame.jpg');
  }else form.set('poster',await poster($('photo')),'photo.jpg');
 }
 await req('/api/wish-tree/join',form);e.target.reset();selected=null;clearPreview();$('error').textContent='';refresh();
 }catch(e){error(e)}finally{busy=false;$('submit').disabled=false;}};
$('admin').onclick=async e=>{const action=e.target.dataset.action;if(!action||busy)return;if(action==='clear'&&!confirm('Удалить все поздравления без возможности восстановления?'))return;busy=true;e.target.disabled=true;try{await req(api,{action,id:Number(e.target.dataset.id)});$('error').textContent='';refresh();}catch(e){error(e)}finally{busy=false;e.target.disabled=false;}};
if(role==='screen'){$('screen').addEventListener('dblclick',()=>document.documentElement.requestFullscreen?.().catch(()=>{}));}
refresh();
