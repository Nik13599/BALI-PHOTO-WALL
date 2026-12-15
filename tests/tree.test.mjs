import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import Database from 'better-sqlite3';
import sharp from 'sharp';
import {attachTree} from '../tree.mjs';

test('tree: separate roles, two players, moderation, photo, deadline, reset',async t=>{
  const db=new Database(':memory:'),app=express();
  app.use(express.json());
  const guard=role=>(req,res,next)=>req.get('role')===role?next():res.sendStatus(401);
  attachTree({app,db,adminAuth:guard('admin'),screenAuth:guard('screen'),
    requireAction:(req,res,next)=>req.get('X-BALI-Action')==='1'?next():res.sendStatus(403),
    asyncRoute:f=>(req,res,next)=>f(req,res).catch(next),
    guestIdentity:req=>req.get('guest'),ROOT:process.cwd(),PUBLIC_URL:'https://example.test'});
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>{server.close();db.close()});
  await new Promise(resolve=>server.once('listening',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const get=(url,role='guest')=>fetch(origin+'/api/'+url,{headers:{role,guest:'a'}});
  const post=(url,data,role='guest',guest='a')=>fetch(origin+'/api/'+url,{
    method:'POST',headers:{role,guest,'X-BALI-Action':'1',...(data instanceof FormData?{}:{'Content-Type':'application/json'})},
    body:data instanceof FormData?data:JSON.stringify(data)
  });
  const control=(action,round,id)=>post('admin/tree',{action,round,id,goal:100},'admin');
  const screen=async()=>await (await get('screen/tree','screen')).json();
  assert.equal((await get('screen/tree')).status,401);
  assert.equal((await get('admin/tree','screen')).status,401);
  assert.equal((await post('admin/tree',{action:'free',round:1,goal:100})).status,401);
  assert.equal((await control('race',1)).status,200);
  const {round,ends}=await screen();
  const data=new FormData();
  for(const [k,v] of Object.entries({round,name:'Тест',color:1,shape:2,wish:'С праздником!'}))data.set(k,v);
  const file=await sharp({create:{width:8,height:8,channels:3,background:'red'}}).png().toBuffer();
  data.set('photo',new Blob([file]),'test.png');
  assert.equal((await post('tree/join',data)).status,200);
  assert.equal((await post('tree/join',data)).status,400);
  assert.equal((await post('tree/join',data,'guest','b')).status,200);
  const {me}=await (await get('tree/state')).json();
  const url='screen/tree/photo/'+me.id;
  assert.equal((await get(url,'screen')).status,404);
  assert.equal((await screen()).items.length,0);
  assert.equal((await post('tree/play',{round,taps:13})).status,400);
  await post('tree/play',{round,taps:8});
  await post('tree/play',{round,taps:7},'guest','b');
  assert.equal((await screen()).total,15);
  assert.equal((await post('tree/play',{round,show:true})).status,400);
  await control('approve',round,me.id);
  assert.equal((await screen()).items.length,1);
  assert.equal((await get(url)).status,401);
  assert.equal((await get(url,'screen')).headers.get('content-type'),'image/webp');
  assert.equal((await post('tree/play',{round,show:true})).status,200);
  assert.equal((await screen()).focus.id,me.id);
  const clock=t.mock.method(Date,'now',()=>ends+100);
  assert.equal((await screen()).finished,true);
  assert.equal((await post('tree/play',{round,taps:2})).status,400);
  clock.mock.restore();
  await control('reject',round,me.id);
  assert.equal((await get(url,'screen')).status,404);
  await control('off',round);
  assert.equal((await screen()).players,0);
  assert.equal((await control('free',round)).status,400);
  assert.equal((await post('tree/play',{round,taps:1})).status,400);
});
