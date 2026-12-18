import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import {attachWishTree} from '../wish-tree.mjs';

test('wish tree: open initially, consent, immediate publication, protected media and removal',async t=>{
 const db=new Database(':memory:'),app=express();app.use(express.json());
 const guard=role=>(req,res,next)=>req.get('role')===role?next():res.sendStatus(401);
 attachWishTree({app,db,adminAuth:guard('admin'),screenAuth:guard('screen'),requireAction:(req,res,next)=>req.get('X-BALI-Action')==='1'?next():res.sendStatus(403),asyncRoute:f=>(req,res,next)=>Promise.resolve(f(req,res)).catch(next),guestIdentity:req=>req.get('guest'),ROOT:process.cwd(),PUBLIC_URL:'https://example.test'});
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));db.close()});
 const root='http://127.0.0.1:'+server.address().port+'/api/';
 const get=(p,role='guest')=>fetch(root+p,{headers:{role,guest:'a'}});
 const post=(p,data,role='guest')=>fetch(root+p,{method:'POST',headers:{role,guest:'a','X-BALI-Action':'1',...(data instanceof FormData?{}:{'Content-Type':'application/json'})},body:data instanceof FormData?data:JSON.stringify(data)});
 const admin=(action,id)=>post('admin/wish-tree',{action,id},'admin');
 const screen=async()=>await (await get('screen/wish-tree','screen')).json();
 const photo=await sharp({create:{width:8,height:8,channels:3,background:'red'}}).png().toBuffer();
 const data=()=>{const f=new FormData();f.set('consent','1');f.set('poster',new Blob([photo]),'test.png');return f};
 assert.equal((await get('screen/wish-tree')).status,401);
 assert.equal((await (await get('wish-tree/state')).json()).enabled,true);
 const noConsent=data();noConsent.delete('consent');
 assert.equal((await post('wish-tree/join',noConsent)).status,400);
 assert.equal((await admin('close')).status,200);
 assert.equal((await post('wish-tree/join',data())).status,400);
 assert.equal((await admin('open')).status,200);
 const previous=(await screen()).revision;
 const joined=await post('wish-tree/join',data());
 assert.equal(joined.status,200);const payload=await joined.json();
 assert.equal(payload.me.status,'ok');assert.equal(payload.photoCount,1);assert.equal(payload.otherUsed,false);
 // A single guest cookie can upload more than a complete display page.
 const ids=[payload.me.id];
 for(let i=1;i<45;i++){
  const result=await post('wish-tree/join',data());assert.equal(result.status,200);
  const next=await result.json();assert.equal(next.photoCount,i+1);assert.equal(next.otherUsed,false);ids.push(next.me.id);
 }
 assert.equal(new Set(ids).size,45);
 const updated=await screen();assert.equal(updated.items.length,45);assert.notEqual(updated.revision,previous);
 assert.deepEqual(updated.items.map(p=>p.id),ids);
 const guest=await (await get('wish-tree/state')).json();
 assert.equal(guest.photoCount,45);assert.equal(guest.me.id,ids.at(-1));assert.equal(guest.otherUsed,false);
 const textOnly=()=>{const f=new FormData();f.set('consent','1');f.set('wish','С Новым годом!');return f};
 const other=await post('wish-tree/join',textOnly());assert.equal(other.status,200);assert.equal((await other.json()).otherUsed,true);
 assert.equal((await post('wish-tree/join',textOnly())).status,400);
 const oneMore=await post('wish-tree/join',data());assert.equal(oneMore.status,200);const last=await oneMore.json();
 assert.equal(last.photoCount,46);assert.equal(last.otherUsed,true);const me=last.me;
 assert.equal((await get('screen/wish-tree/photo/'+me.id)).status,401);
 assert.equal((await admin('approve',me.id)).status,400);
 assert.equal((await screen()).items[0].name,'Гость BALI');const adminItems=(await (await get('admin/wish-tree','admin')).json()).items;assert.equal(adminItems.length,47);assert.ok(Number.isInteger(adminItems[0].created_ms)&&adminItems[0].created_ms<=Date.now());
 assert.equal((await get('screen/wish-tree/photo/'+me.id,'screen')).headers.get('content-type'),'image/webp');
 assert.equal((await admin('focus',me.id)).status,200);
 assert.equal((await screen()).focus.id,me.id);
 assert.equal((await admin('reject',me.id)).status,200);
 assert.equal((await screen()).items.length,46);
 const afterRemoval=await (await get('wish-tree/state')).json();assert.equal(afterRemoval.photoCount,45);assert.equal(afterRemoval.otherUsed,true);
 assert.equal((await get('screen/wish-tree/photo/'+me.id,'screen')).status,404);
 assert.equal((await get('admin/wish-tree/photo/'+me.id,'admin')).status,404);
 assert.equal((await get('screen/wish-tree/photo/'+ids[0],'screen')).status,200);
 assert.equal((await admin('clear')).status,200);
 const cleared=await (await get('wish-tree/state')).json();assert.equal(cleared.me,null);assert.equal(cleared.photoCount,0);assert.equal(cleared.otherUsed,false);
});

test('auto-publication upgrades an existing pending queue once without resurrecting rejected photos',()=>{
 const db=new Database(':memory:');
 try{
  db.exec("CREATE TABLE wish_config(id INTEGER PRIMARY KEY,enabled INTEGER NOT NULL); INSERT INTO wish_config VALUES(1,0); CREATE TABLE wish_items(id INTEGER PRIMARY KEY AUTOINCREMENT,guest TEXT NOT NULL,name TEXT NOT NULL,wish TEXT NOT NULL,poster BLOB,video BLOB,mime TEXT,status TEXT NOT NULL); INSERT INTO wish_items(guest,name,wish,status) VALUES('a','A','wish','pending'),('b','','','no')");
  const attach=()=>attachWishTree({app:express(),db,adminAuth:(_,__,n)=>n(),screenAuth:(_,__,n)=>n(),requireAction:(_,__,n)=>n(),asyncRoute:f=>f,guestIdentity:()=> 'a',ROOT:process.cwd(),PUBLIC_URL:'https://example.test'});
  attach();
  assert.equal(db.prepare('SELECT enabled FROM wish_config').get().enabled,1);
  assert.deepEqual(db.prepare('SELECT status FROM wish_items ORDER BY id').all().map(r=>r.status),['ok','no']);assert.deepEqual(db.prepare('SELECT created_ms FROM wish_items ORDER BY id').all().map(r=>r.created_ms),[null,null]);
  db.prepare('UPDATE wish_config SET enabled=0 WHERE id=1').run();
  attach();
  assert.equal(db.prepare('SELECT enabled FROM wish_config').get().enabled,0);
 }finally{db.close();}
});
