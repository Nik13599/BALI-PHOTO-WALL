'use strict';
const $=id=>document.getElementById(id);
const role=location.pathname==='/admin/tree'?'admin':location.pathname==='/screen/tree'?'screen':'guest';
const route=role==='guest'?'/api/tree/state':'/api/'+role+'/tree';
const art=window.treeArt($('scene'),role);
let state,timer,notice,version=0,taps=0,busy=false,queueKey='';
function error(e){
  $('error').textContent=e.message;
  clearTimeout(notice);
  notice=setTimeout(()=>$('error').textContent='',5000);
}
async function request(url,body){
  const form=body instanceof FormData;
  const res=await fetch(url,body?{method:'POST',headers:{'X-BALI-Action':'1',...(form?{}:{'Content-Type':'application/json'})},body:form?body:JSON.stringify(body)}:{});
  if(res.status===401){$('login').hidden=false;for(const id of ['panel','display'])$(id).hidden=true;art.clear();throw Error('Введите пароль')}
  if(!res.ok)throw Error((await res.json().catch(()=>({}))).error||'Ошибка соединения');
  return res.json();
}
const modes={off:'Игра закрыта',race:'Соревнование',free:'Свободная игра'};
function render(s){
  const changed=state?.round!==s.round;
  if(changed){taps=0;$('goal').value=s.goal}
  if(state&&state.roster===s.roster&&role!=='guest'){
    s.items??=state.items;
    s.queue??=state.queue;
  }
  state=s;
  const percent=Math.min(100,Math.floor(s.total*100/s.goal));
  const time=s.ends&&!s.finished?' · '+Math.ceil((s.ends-s.now)/1000)+' с':'';
  const info=percent+'%  ·  '+s.players+' в игре'+time;
  const title=s.mode==='off'?'Скоро начнём':s.finished?'Итоги игры':percent===100?'Ёлка сияет!':'Зажги ёлку';
  if(role==='screen'){
    $('display').hidden=false;
    $('title').textContent=s.focus?'Моя игрушка':title;
    $('display').querySelector('footer').hidden=!!s.focus;
    $('subtitle').textContent=s.focus?'':s.mode==='off'?'BALI NIGHTCLUB':s.finished?s.items.slice(0,3).map((p,i)=>(i+1)+'. '+p.name+' · '+p.score).join('   /   '):info;
    $('qr').hidden=s.finished||s.mode==='off';
    $('call').textContent=$('qr').hidden?'С Новым годом!':'Сканируй QR и строй ёлку';
    $('link').textContent=$('qr').hidden?'':new URL(s.joinUrl).host+'/tree';
    if(!$('qr').hidden&&!$('qr').src)$('qr').src='/api/tree/qr';
    art.update(s);
  }else if(role==='admin'){
    $('panel').hidden=false;
    $('stats').textContent=(s.finished?'Итоги':modes[s.mode])+' · '+s.total+' / '+s.goal+' · '+info;
    const key=JSON.stringify(s.queue);
    if(key===queueKey)return;
    queueKey=key;
    $('queue').replaceChildren();
    if(!s.queue.length)$('queue').textContent='Пока нет игрушек';
    for(const p of s.queue){
      const row=document.createElement('article');
      if(p.pic){const img=new Image();img.loading='lazy';img.src='/api/admin/tree/photo/'+p.id;row.append(img)}
      const span=document.createElement('span');
      span.textContent=p.name+' · '+(p.status==='ok'?'На экране':'На проверке')+' '+p.wish;
      row.append(span);
      for(const action of p.status==='ok'?['reject']:['approve','reject']){
        const b=document.createElement('button');b.textContent=action==='approve'?'Показать':'Убрать';
        b.dataset.action=action;b.dataset.id=p.id;row.append(b);
      }
      $('queue').append(row);
    }
  }else{
    $('guest').hidden=false;
    const open=s.mode!=='off'&&!s.finished, joined=s.me&&s.me.status!=='no';
    $('headline').textContent=title;
    $('status').textContent=s.mode==='off'?'Ждём старта от ведущего':info;
    $('join').hidden=!open||joined;
    $('play').hidden=!joined;
    $('tap').hidden=!open;
    $('tap').textContent=percent===100?'Добавить огней':percent>=65?'Зажечь':percent>=35?'Украсить':'Строить';
    $('show').hidden=s.me?.status!=='ok';
    $('review').textContent=s.me?.status==='pending'?'Игрушка на проверке. Очки уже засчитываются.':'Твоя игрушка на ёлке';
    if(joined)$('score').textContent='Твои очки · '+s.me.score;
    if(s.me?.status==='no')$('status').textContent='Игрушку отклонили. Попробуй другую.';
    art.update(s);
  }
}
async function refresh(){
  clearTimeout(timer);
  const v=++version;
  try{const s=await request(route+(state?.roster?'?roster='+state.roster:''));if(v===version&&!busy)render(s)}
  catch(e){error(e)}
  finally{if(v===version&&$('login').hidden)timer=setTimeout(refresh,role==='screen'?1000:role==='admin'?4000:state?.ends&&!state.finished?2000:9000)}
}
$('login').onsubmit=async e=>{
  e.preventDefault();
  try{await request('/api/'+role+'/login',{password:$('pass').value});$('pass').value='';$('login').hidden=true;$('error').textContent='';refresh()}catch(e){error(e)}
};
$('panel').onclick=async e=>{
  const {action,id}=e.target.dataset;
  if(!action)return;
  if(['free','race','off'].includes(action)&&!confirm('Очистить все игрушки и очки и сменить режим?'))return;
  try{await request(route,{action,id:Number(id),goal:Number($('goal').value),round:state.round});refresh()}catch(e){error(e)}
};
for(const [i,color] of art.palette.entries()){
  const input=document.createElement('input');input.type='radio';input.name='color';input.value=i;
  input.setAttribute('aria-label',['Золото','Рубин','Лёд','Мята','Роза'][i]);
  input.style.backgroundColor=color;input.checked=i===0;$('colors').append(input);
}
$('join').onsubmit=async e=>{
  e.preventDefault();
  const data=new FormData(e.target),file=data.get('photo'),button=e.target.querySelector('button');
  data.set('round',state.round);button.disabled=true;
  try{
    if(file?.size){
      const img=await createImageBitmap(file),size=Math.min(img.width,img.height);
      const canvas=document.createElement('canvas');canvas.width=canvas.height=480;
      canvas.getContext('2d').drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,480,480);
      img.close();
      data.set('photo',await new Promise(r=>canvas.toBlob(r,'image/jpeg',.85)),'tree.jpg');
    }else data.delete('photo');
    await request('/api/tree/join',data);e.target.reset();refresh();
  }catch(e){error(e)}finally{button.disabled=false}
};
$('tap').onclick=()=>{taps=Math.min(12,taps+1);$('score').textContent='Твои очки · '+(state.me.score+taps)};
async function play(show=false){
  if(busy||(!show&&!taps))return;
  busy=true;
  const n=show?0:taps;taps-=n;
  try{
    const s=await request('/api/tree/play',{round:state.round,taps:n,show});
    if(s.round===state.round){render(s);if(state.ends&&state.ends-state.now<1300)setTimeout(refresh,Math.max(0,state.ends-state.now)+50)}
    if(show)$('review').textContent='Посмотри на экран фотозоны!';
  }catch(e){error(e);refresh()}finally{busy=false}
}
$('show').onclick=()=>play(true);
if(role==='guest'){
  setInterval(()=>play(),1000);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)play();else refresh();
  });
}
if(role==='screen'){
  document.body.classList.add('wall');

  document.body.onclick=()=>{if($('login').hidden&&!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(error)};
}
refresh();
