export const CLOCK_DEFAULTS=Object.freeze({mode:'photos',message:'ВРЕМЯ ОТРЫВАТЬСЯ',motion:'static',theme:'warm',dial:'ivory'});
export function normalizeClock(value){
 if(!value||typeof value!=='object')throw new Error('Неверные настройки');
 const allowed=(key,values)=>{if(!values.includes(value[key]))throw new Error('Неверное поле '+key);return value[key]};
 if(typeof value.message!=='string'||value.message.length>160)throw new Error('Надпись до 160 символов');
 return {mode:allowed('mode',['photos','clock']),message:value.message.replace(/[\x00-\x1f\x7f]/g,' ').trim(),motion:allowed('motion',['static','scroll']),theme:allowed('theme',['warm','dark','classic']),dial:allowed('dial',['ivory','warm','dark'])};
}
export function attachClock({app,db,adminAuth,screenAuth,requireAction,asyncRoute,multer,sharp,fs,path,ROOT}){
 db.exec("CREATE TABLE IF NOT EXISTS clock_profile (id INTEGER PRIMARY KEY CHECK(id=1), settings_json TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, background BLOB, dial_image BLOB, background_rev INTEGER NOT NULL DEFAULT 0, dial_rev INTEGER NOT NULL DEFAULT 0)");
 const fields=db.pragma('table_info(clock_profile)').map(c=>c.name);
 if(!fields.includes('facade'))db.exec('ALTER TABLE clock_profile ADD COLUMN facade BLOB');
 if(!fields.includes('facade_rev'))db.exec('ALTER TABLE clock_profile ADD COLUMN facade_rev INTEGER NOT NULL DEFAULT 0');
 db.prepare('INSERT OR IGNORE INTO clock_profile(id,settings_json) VALUES(1,?)').run(JSON.stringify(CLOCK_DEFAULTS));
 const get=()=>{const r=db.prepare('SELECT settings_json,revision,background_rev,dial_rev,facade_rev,facade IS NOT NULL AS has_facade,background IS NOT NULL AS has_background,dial_image IS NOT NULL AS has_dial FROM clock_profile WHERE id=1').get();return {...CLOCK_DEFAULTS,...JSON.parse(r.settings_json),revision:r.revision,backgroundRev:r.has_background?r.background_rev:0,dialRev:r.has_dial?r.dial_rev:0,facadeRev:r.has_facade?r.facade_rev:0}};
 const config=(req,res)=>res.set('Cache-Control','no-store').json(get());
 app.get('/api/screen/clock',screenAuth,config);
 app.get('/api/admin/clock',adminAuth,config);
 app.post('/api/admin/clock',adminAuth,requireAction,(req,res)=>{try{const next=normalizeClock({...req.body,mode:get().mode});db.prepare('UPDATE clock_profile SET settings_json=?,revision=revision+1 WHERE id=1').run(JSON.stringify(next));return config(req,res)}catch(e){return res.status(400).json({error:e.message})}});
 app.post('/api/admin/clock/mode',adminAuth,requireAction,(req,res)=>{try{const next=normalizeClock({...get(),mode:req.body?.mode});db.prepare('UPDATE clock_profile SET settings_json=?,revision=revision+1 WHERE id=1').run(JSON.stringify(next));return config(req,res)}catch(e){return res.status(400).json({error:e.message})}});
 const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:8*1024*1024,files:1,fields:0}});
 const columns=kind=>kind==='background'?['background','background_rev']:kind==='dial'?['dial_image','dial_rev']:kind==='facade'?['facade','facade_rev']:null;
 app.post('/api/admin/clock/image/:kind',adminAuth,requireAction,upload.single('image'),asyncRoute(async(req,res)=>{const c=columns(req.params.kind);if(!c||!req.file?.buffer)return res.status(400).json({error:'Выберите изображение'});let out;try{const image=sharp(req.file.buffer,{limitInputPixels:20000000,failOn:'error'});const meta=await image.metadata();if(!['jpeg','png','webp'].includes(meta.format))return res.status(415).json({error:'Только JPG, PNG или WebP'});if(req.params.kind==='facade'&&(!meta.width||!meta.height||Math.abs(meta.width/meta.height-928/1648)>.003))return res.status(400).json({error:'Загрузите подготовленный фасад BALI 928 × 1648, без стрелок и цифр'});out=await image.rotate().resize({width:req.params.kind==='dial'?1200:1600,height:req.params.kind==='dial'?1200:2400,fit:'inside',withoutEnlargement:true}).webp({quality:req.params.kind==='facade'?95:86}).toBuffer()}catch{return res.status(400).json({error:'Не удалось прочитать изображение'})}db.prepare('UPDATE clock_profile SET '+c[0]+'=?, '+c[1]+'='+c[1]+'+1,revision=revision+1 WHERE id=1').run(out);return config(req,res)}));
 app.delete('/api/admin/clock/image/:kind',adminAuth,requireAction,(req,res)=>{const c=columns(req.params.kind);if(!c)return res.sendStatus(404);db.prepare('UPDATE clock_profile SET '+c[0]+'=NULL,'+c[1]+'='+c[1]+'+1,revision=revision+1 WHERE id=1').run();return config(req,res)});
 app.get('/api/screen/clock/image/:kind',screenAuth,(req,res)=>{const c=columns(req.params.kind);if(!c)return res.sendStatus(404);const row=db.prepare('SELECT '+c[0]+' AS image FROM clock_profile WHERE id=1').get();if(!row?.image)return res.sendStatus(404);res.set('Cache-Control','private, max-age=3600').type('webp').send(row.image)});
 const clockDir=path.join(ROOT,'clock');
 function sendPage(req,res,file,framed=false){const nonce=res.locals.pageNonce;const policy="default-src 'self'; img-src 'self' data:; script-src 'self' 'nonce-"+nonce+"'; style-src 'self' 'nonce-"+nonce+"'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors "+(framed?"'self'":"'none'")+"; form-action 'self'";res.set('Content-Security-Policy',policy).set('Cache-Control','no-store').type('html').send(fs.readFileSync(path.join(clockDir,file),'utf8').replaceAll('__CLOCK_NONCE__',nonce))}
 app.get('/admin/clock',(req,res)=>sendPage(req,res,'admin.html'));
 app.get('/clock/display',screenAuth,(req,res)=>sendPage(req,res,get().facadeRev?'approved-facade.html':'display.html',true));
 for(const file of ['three.min.js','facade-materials.js','clock-client.js','approved-facade.js'])app.get('/clock/assets/'+file,screenAuth,(req,res)=>res.set('Cache-Control','private, max-age=300').sendFile(path.join(clockDir,file)));
}
