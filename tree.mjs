import {randomUUID} from 'node:crypto';
import path from 'node:path';
import QRCode from 'qrcode';
import sharp from 'sharp';
import multer from 'multer';
import {rateLimit} from 'express-rate-limit';

export function attachTree({app,db,adminAuth,screenAuth,requireAction,asyncRoute,guestIdentity,ROOT,PUBLIC_URL}){
  db.exec(`CREATE TABLE IF NOT EXISTS tree_game (
    id INTEGER PRIMARY KEY CHECK(id=1), round INTEGER, mode TEXT, goal INTEGER, ends INTEGER, effect INTEGER);
    INSERT OR IGNORE INTO tree_game VALUES(1,1,'off',3000,0,0);
    CREATE TABLE IF NOT EXISTS tree_players (
      id INTEGER PRIMARY KEY AUTOINCREMENT, guest TEXT UNIQUE, name TEXT, wish TEXT,
      color INTEGER, shape INTEGER, photo BLOB, status TEXT, score INTEGER DEFAULT 0, last INTEGER DEFAULT 0);`);
  const sql=s=>db.prepare(s);
  const game=sql('SELECT * FROM tree_game').get();
  const save=()=>sql('UPDATE tree_game SET round=@round,mode=@mode,goal=@goal,ends=@ends,effect=@effect').run(game);
  const player=sql('SELECT id,status,score,last FROM tree_players WHERE guest=?');
  const list=sql("SELECT id,name,color,shape,wish,photo IS NOT NULL AS pic,score FROM tree_players WHERE status='ok' ORDER BY score DESC,id");
  const sum=sql("SELECT coalesce(sum(score),0) AS total,count(*) AS players FROM tree_players WHERE status!='no'");
  let focus=null,dirty=true,cache,deadline=0;
  function summary(){
    const now=Date.now();
    if(dirty||!cache||now>=deadline){
      cache={...game,...sum.get()};
      dirty=false;
      deadline=game.ends>now?game.ends:Infinity;
    }
    return {...cache,now,finished:!!game.ends&&now>=game.ends};
  }
  // A new server process invalidates operator caches as well.
  let roster=randomUUID(),final=false;
  function display(req){
    const s=summary();
    if(s.finished!==final){final=s.finished;roster=randomUUID()}
    return {...s,joinUrl:PUBLIC_URL+'/tree',roster,
      items:req.query.roster===roster?undefined:list.all(),
      focus:focus?.until>s.now?focus:null};
  }
  for(const url of ['/tree','/admin/tree','/screen/tree']){
    app.get(url,(_,res)=>res.set('Cache-Control','no-store').sendFile(path.join(ROOT,'public/tree.html')));
  }
  app.get('/api/tree/qr',screenAuth,asyncRoute(async(_,res)=>{
    res.type('svg').send(await QRCode.toString(PUBLIC_URL+'/tree',{type:'svg',margin:3}));
  }));
  app.get('/api/tree/state',(req,res)=>{
    const me=player.get(guestIdentity(req,res));
    res.json({...summary(),me});
  });
  app.get('/api/screen/tree',screenAuth,(req,res)=>res.json(display(req)));
  app.get('/api/admin/tree',adminAuth,(req,res)=>res.json({...summary(),roster,queue:req.query.roster===roster?undefined:sql(
    "SELECT id,name,wish,photo IS NOT NULL AS pic,status FROM tree_players WHERE status!='no' ORDER BY status DESC,id DESC"
  ).all()}));
  function image(req,res,admin){
    const row=sql('SELECT photo FROM tree_players WHERE id=? AND (status=? OR status=?)')
      .get(req.params.id,'ok',admin?'pending':'ok');
    if(!row?.photo)return res.sendStatus(404);
    res.type('webp').send(row.photo);
  }
  app.get('/api/screen/tree/photo/:id',screenAuth,(req,res)=>image(req,res,false));
  app.get('/api/admin/tree/photo/:id',adminAuth,(req,res)=>image(req,res,true));

  const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:2*1024*1024,files:1,fields:7,fieldSize:512}}).single('photo');
  const limit=rateLimit({windowMs:60000,limit:600,message:{error:'Повтори через минуту'}});
  const fail=(res,error)=>res.status(400).json({error});
  const clean=(v,n)=>typeof v==='string'?Array.from(v.replace(/[\p{C}]/gu,' ').trim()).slice(0,n).join(''):'';
  app.post('/api/tree/join',requireAction,limit,(req,res,next)=>{
    upload(req,res,err=>err?fail(res,'Фото до 2 МБ'):next());
  },asyncRoute(async(req,res)=>{
    const {round,name,wish,color,shape}=req.body||{};
    if(!clean(name,18)||!(/^[0-4]$/.test(String(color)))||!(/^[0-2]$/.test(String(shape))))
      return fail(res,'Укажи имя, цвет и форму');
    const guest=guestIdentity(req,res);
    let photo=null;
    if(req.file){
      try{
        const src=sharp(req.file.buffer,{limitInputPixels:24000000});
        if(!['jpeg','webp','png'].includes((await src.metadata()).format))throw Error();
        photo=await src.rotate().resize(240,240).webp({quality:80}).toBuffer();
      }catch{return fail(res,'Выбери другое фото JPG, PNG или WebP')}
    }
    if(+round!==game.round||game.mode==='off'||summary().finished)return fail(res,'Обнови страницу — раунд изменился');
    const old=player.get(guest);
    if(old&&old.status!=='no')return fail(res,'Ты уже в игре');
    if(old)sql("DELETE FROM tree_players WHERE guest=?").run(guest);
    sql("INSERT INTO tree_players(guest,name,wish,color,shape,photo,status) VALUES(?,?,?,?,?,?,'pending')")
      .run(guest,clean(name,18),clean(wish,64),+color,+shape,photo);
    roster=randomUUID();
    dirty=true;
    res.json({ok:true});
  }));
  const add=sql('UPDATE tree_players SET score=score+?,last=? WHERE id=?');
  app.post('/api/tree/play',requireAction,(req,res)=>{
    const me=player.get(guestIdentity(req,res)),{round,taps,show}=req.body||{};
    const state=summary();
    if(!me||me.status==='no'||round!==game.round||game.mode==='off')return fail(res,'Обнови игру');
    if(show){
      if(me.status!=='ok')return fail(res,'Дождись проверки игрушки');
      if(focus?.until>state.now)return fail(res,'Сейчас показываем игрушку. Попробуй через несколько секунд');
      focus={id:me.id,until:state.now+9000};
    }else{
      if(state.finished||!Number.isInteger(taps)||taps<1||taps>12)return fail(res,'Раунд завершён или неверный счёт');
      // Credit at most 12 taps per second, independently of client timing.
      const count=Math.min(taps,Math.floor((state.now-me.last)*.012));
      if(count>0){
        add.run(count,state.now,me.id);
        me.score+=count;
        dirty=true;
      }
    }
    res.json({...summary(),me});
  });
  app.post('/api/admin/tree',adminAuth,requireAction,(req,res)=>{
    const {action,id,round,goal}=req.body||{};
    if(round!==game.round)return fail(res,'Раунд уже изменился');
    if(['free','race','off'].includes(action)){
      if(!Number.isInteger(goal)||goal<10||goal>1000000)return fail(res,'Цель от 10 до 1 000 000');
      db.transaction(()=>{
        db.exec('DELETE FROM tree_players');
        Object.assign(game,{round:round+1,mode:action,goal,ends:action==='race'?Date.now()+180000:0,effect:0});
        save();
      })();
      focus=null;
    }else if(action==='effect'){
      game.effect=Date.now();save();
    }else if(action==='approve'||action==='reject'){
      if(!Number.isSafeInteger(id))return fail(res,'Выбери игрушку');
      if(action==='approve')sql("UPDATE tree_players SET status='ok' WHERE id=? AND status='pending'").run(id);
      else sql("UPDATE tree_players SET status='no',name='',wish='',photo=NULL,score=0 WHERE id=?").run(id);
    }else return fail(res,'Неизвестная команда');
    roster=randomUUID();
    dirty=true;
    res.json(summary());
  });
}
