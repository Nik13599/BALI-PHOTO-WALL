import path from 'node:path';
import {randomUUID} from 'node:crypto';
import QRCode from 'qrcode';
import sharp from 'sharp';
import multer from 'multer';
import {rateLimit} from 'express-rate-limit';

export function attachWishTree({app,db,adminAuth,screenAuth,requireAction,asyncRoute,guestIdentity,ROOT,PUBLIC_URL}){
  db.exec("CREATE TABLE IF NOT EXISTS wish_config(id INTEGER PRIMARY KEY CHECK(id=1),enabled INTEGER NOT NULL); INSERT OR IGNORE INTO wish_config VALUES(1,1); CREATE TABLE IF NOT EXISTS wish_items(id INTEGER PRIMARY KEY AUTOINCREMENT,guest TEXT NOT NULL,name TEXT NOT NULL,wish TEXT NOT NULL,poster BLOB,video BLOB,mime TEXT,status TEXT NOT NULL); CREATE INDEX IF NOT EXISTS wish_guest ON wish_items(guest);");
  const sql=s=>db.prepare(s);
  // Existing entries do not have a known upload time. Keep it null rather
  // than inventing a date on migration; new entries record actual time.
  if(!sql('PRAGMA table_info(wish_items)').all().some(c=>c.name==='created_ms'))db.exec('ALTER TABLE wish_items ADD COLUMN created_ms INTEGER');
  // One-time upgrade: make intake available without a moderator and publish
  // the existing pending queue. Already removed items remain removed.
  db.exec('CREATE TABLE IF NOT EXISTS wish_migrations(name TEXT PRIMARY KEY)');
  db.transaction(()=>{
    const applied=sql("INSERT OR IGNORE INTO wish_migrations(name) VALUES('auto-publish-v1')").run();
    if(applied.changes){sql('UPDATE wish_config SET enabled=1 WHERE id=1').run();sql("UPDATE wish_items SET status='ok' WHERE status='pending'").run();}
  })();
  const enabled=()=>!!sql('SELECT enabled FROM wish_config').get().enabled;
  const clean=(v,n)=>typeof v==='string'?Array.from(v.replace(/[\p{C}]/gu,' ').trim()).slice(0,n).join(''):'';
  const fail=(res,error,status=400)=>res.status(status).json({error});
  const select="SELECT id,name,wish,status,poster IS NOT NULL AS pic,video IS NOT NULL AS clip,created_ms FROM wish_items";
  let revision=randomUUID(),focus=null;
  const changed=()=>{revision=randomUUID()};
  for(const u of ['/wish-tree','/admin/wish-tree','/screen/wish-tree'])app.get(u,(_,res)=>res.set('Cache-Control','no-store').sendFile(path.join(ROOT,'public/wish-tree.html')));
  function guestState(guest){
    const counts=sql("SELECT count(CASE WHEN poster IS NOT NULL AND video IS NULL THEN 1 END) AS photoCount,count(CASE WHEN poster IS NULL OR video IS NOT NULL THEN 1 END) AS otherCount FROM wish_items WHERE guest=? AND status!='no'").get(guest);
    const me=sql("SELECT id,status FROM wish_items WHERE guest=? ORDER BY id DESC LIMIT 1").get(guest)||null;
    return {enabled:enabled(),me,photoCount:counts.photoCount,otherUsed:counts.otherCount>0};
  }
  app.get('/api/wish-tree/state',(req,res)=>res.json(guestState(guestIdentity(req,res))));
  app.get('/api/screen/wish-tree/qr',screenAuth,asyncRoute(async(_,res)=>res.type('svg').send(await QRCode.toString(PUBLIC_URL+'/wish-tree',{type:'svg',margin:3}))));
  app.get('/api/screen/wish-tree',screenAuth,(req,res)=>res.json({enabled:enabled(),revision,focus:focus?.until>Date.now()?focus:null,items:req.query.revision===revision?undefined:sql(select+" WHERE status='ok' ORDER BY id").all()}));
  app.get('/api/admin/wish-tree',adminAuth,(req,res)=>res.json({enabled:enabled(),revision,items:req.query.revision===revision?undefined:sql(select+" WHERE status!='no' ORDER BY id DESC").all()}));
  const MAX=8*1024*1024,MAX_TOTAL=512*1024*1024;
  const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:MAX,files:2,fields:4,fieldSize:1024}}).fields([{name:'poster',maxCount:1},{name:'video',maxCount:1}]);
  // Shared venue Wi-Fi may put many different guests behind the same IP.
  const limit=rateLimit({windowMs:60000,limit:240,message:{error:'Повтори позже'}});
  let active=0;
  function slot(req,res,next){if(active>=6){res.set('Retry-After','1');return fail(res,'Много загрузок, повтори позже',503);}active++;let released=false;const release=()=>{if(!released){released=true;active--}};res.once('finish',release);res.once('close',release);next();}
  function mime(b){if(b.length>=12&&b.toString('ascii',4,8)==='ftyp')return 'video/mp4';if(b.length>=4&&b.subarray(0,4).equals(Buffer.from([26,69,223,163])))return 'video/webm';return null;}
  app.post('/api/wish-tree/join',requireAction,limit,slot,(req,res,next)=>{
    if(!enabled())return fail(res,'Приём закрыт');
    upload(req,res,err=>err?fail(res,'Видео до 8 МБ, фото до 2 МБ'):next());
  },asyncRoute(async(req,res)=>{
    const guest=guestIdentity(req,res),body=req.body||{};
    if(body.consent!=='1')return fail(res,'Подтверди согласие на показ');
    const name=clean(body.name,24),wish=clean(body.wish,120);
    const raw=req.files?.video?.[0]?.buffer||null,kind=raw&&mime(raw);
    if(raw&&!kind)return fail(res,'Поддерживаются MP4 и WebM');
    let poster=null;const photo=req.files?.poster?.[0]?.buffer;
    if(photo){if(photo.length>2*1024*1024)return fail(res,'Фото до 2 МБ');try{const img=sharp(photo,{limitInputPixels:24000000});if(!['jpeg','png','webp'].includes((await img.metadata()).format))throw Error();poster=await img.rotate().resize(720,720,{fit:'cover',withoutEnlargement:true}).webp({quality:86,effort:2}).toBuffer();}catch{return fail(res,'Выбери другое фото');}}
    if(!poster&&!wish)return fail(res,'Добавь фото, видео или пожелание');
    if(raw&&!poster)return fail(res,'Не удалось получить кадр видео');
    if(!enabled())return fail(res,'Приём закрыт');
    // Every validated photo creates a separate ball, even for the same
    // guest cookie. Keep the one non-photo ball rule and overall resource
    // safeguards; a guest can still upload photos after a video or wish.
    if((!poster||raw)&&sql("SELECT 1 FROM wish_items WHERE guest=? AND status!='no' AND (poster IS NULL OR video IS NOT NULL)").get(guest))return fail(res,'Видео или пожелание без фото уже отправлено. Можешь добавить ещё фотографии.');
    const total=sql('SELECT coalesce(sum(coalesce(length(video),0)+coalesce(length(poster),0)),0) AS n FROM wish_items').get().n;
    if(total+(raw?.length||0)+(poster?.length||0)>MAX_TOTAL)return fail(res,'Хранилище заполнено',507);
    const inserted=sql("INSERT INTO wish_items(guest,name,wish,poster,video,mime,status,created_ms) VALUES(?,?,?,?,?,?,'ok',?)").run(guest,name||'Гость BALI',wish,poster,raw,kind,Date.now());
    changed();res.json({ok:true,...guestState(guest),me:{id:Number(inserted.lastInsertRowid),status:'ok'}});
  }));
  function media(req,res,admin,video){
    const row=sql('SELECT '+(video?'video AS content,mime':'poster AS content')+" FROM wish_items WHERE id=? AND (status='ok' OR status=?)").get(req.params.id,admin?'pending':'ok');
    if(!row?.content)return res.sendStatus(404);
    res.type(video?row.mime:'image/webp').set('Cache-Control','no-store');
    if(video){const size=row.content.length,r=req.get('range');res.set('Accept-Ranges','bytes');if(r){const m=/^bytes=(\d+)-(\d*)$/.exec(r),a=m?Number(m[1]):-1,b=m&&m[2]?Math.min(Number(m[2]),size-1):size-1;if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||a>=size||b<a)return res.status(416).set('Content-Range','bytes */'+size).end();return res.status(206).set('Content-Range','bytes '+a+'-'+b+'/'+size).send(row.content.subarray(a,b+1));}}
    res.send(row.content);
  }
  for(const [role,auth] of [['admin',adminAuth],['screen',screenAuth]])for(const kind of ['photo','video'])app.get('/api/'+role+'/wish-tree/'+kind+'/:id',auth,(req,res)=>media(req,res,role==='admin',kind==='video'));
  app.post('/api/admin/wish-tree',adminAuth,requireAction,(req,res)=>{
    const {action,id}=req.body||{};
    if(action==='open'||action==='close')sql('UPDATE wish_config SET enabled=? WHERE id=1').run(action==='open'?1:0);
    else if(action==='clear'){sql('DELETE FROM wish_items').run();focus=null;}
    else if(['approve','reject','focus'].includes(action)){
      if(!Number.isSafeInteger(id))return fail(res,'Неверный номер');
      if(action==='approve')return fail(res,'Поздравления публикуются автоматически');
      if(action==='reject'){sql("UPDATE wish_items SET status='no',name='',wish='',poster=NULL,video=NULL,mime=NULL WHERE id=?").run(id);if(focus?.id===id)focus=null;}
      if(action==='focus'){if(!sql("SELECT id FROM wish_items WHERE id=? AND status='ok'").get(id))return fail(res,'Поздравление не найдено');focus={id,until:Date.now()+18000};}
    }else return fail(res,'Неизвестная команда');
    changed();res.json({ok:true});
  });
}
