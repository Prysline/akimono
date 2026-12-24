/** The one-command local trial: fresh start, clean resume, and recovery after
 * the process is killed. Real processes, HTTPS and signed saves. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {mkdtemp,realpath,rm} from 'node:fs/promises';
import {createServer} from 'node:net';
import {request} from 'node:https';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const module=new URL('../../scripts/play-local.mjs',import.meta.url).href;
const child=`const real=Date.now;Date.now=()=>real()+Number(process.argv[3]);import(${JSON.stringify(module)}).then(async({startLocalPlay})=>{
 const play=await startLocalPlay({root:process.argv[1],port:Number(process.argv[2]),log:m=>console.log('LOG '+m),onTime:row=>console.log('TIME '+JSON.stringify(row))});
 console.log('READY '+JSON.stringify({resumed:play.resumed,save:play.save}));
 process.stdin.once('data',()=>play.close().then(()=>process.exit(0)));
}).catch(e=>{console.log('FAILED '+e.message);process.exit(3)})`;
test('local trial starts, resumes the same shop, recovers after a kill and advances time by itself',{timeout:220000},async()=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'play-local-'))),running=new Set();
 try{
  const probe=createServer();await new Promise(done=>probe.listen(0,'127.0.0.1',done));const port=probe.address().port;await new Promise(done=>probe.close(done));
  const start=(aheadMs=0)=>new Promise((done,no)=>{
   const p=spawn(process.execPath,['-e',child,root,String(port),String(aheadMs)],{stdio:['pipe','pipe','inherit']});let out='';running.add(p);
   p.once('exit',code=>{running.delete(p);p.ended=true;done({p,out,code})});p.once('error',no);
   p.stdout.on('data',x=>{out+=x;const line=/READY (.*)\n/.exec(out);if(line)done({p,out,ready:JSON.parse(line[1])})});
  });
  const stop=(p,kill)=>new Promise(done=>{p.once('exit',done);if(kill)p.kill('SIGKILL');else p.stdin.write('x')});
  let cookies=[],from='127.0.0.1';
  const send=(path,body)=>new Promise((done,no)=>{
   const bytes=body===undefined?null:JSON.stringify(body),{cert}=JSON.parse(readFileSync(join(root,'certificate.json'),'utf8'));
   const req=request({host:'127.0.0.1',localAddress:from,port,path,ca:cert,agent:false,method:bytes===null?'GET':'POST',headers:{Origin:'https://127.0.0.1:'+port,'User-Agent':'play-local',Cookie:cookies.join('; '),
    ...(bytes===null?{}:{'Content-Type':'application/json','X-Akimono-Csrf':'1','Content-Length':Buffer.byteLength(bytes)})}},res=>{
    let text='';res.on('data',x=>text+=x);res.on('end',()=>{
     for(const raw of res.headers['set-cookie']??[]){const pair=raw.split(';')[0];cookies=[...cookies.filter(c=>c.split('=')[0]!==pair.split('=')[0]),pair]}
     done({status:res.statusCode,body:JSON.parse(text)});
    });
   });req.on('error',no);req.end(bytes);
  });
  const master={loginName:'trialplayer',password:'controlled trial password'},owner={ownerName:'試玩店主',password:'pw_trial'};
  const first=await start();assert.equal(first.ready?.resumed,false,first.out);
  const busy=await start();assert.equal(busy.code,3);assert.match(busy.out,/已經在執行/);
  assert.equal((await send('/api/platform/master/register',master)).status,201);
  async function enter(){
   cookies=[];
   assert.equal((await send('/api/platform/master/login',master)).status,200);
   assert.deepEqual((await send('/api/platform/streets')).body.map(row=>row.operatingStreetId).sort(),['street-a','street-b']);
  }
  await enter();
  const {expectedRevision}=(await send('/api/platform/shop/registration-revision',{operatingStreetId:'street-a'})).body;
  const made=await send('/api/platform/shop/register',{operatingStreetId:'street-a',registration:{expectedRevision,ownerName:owner.ownerName,shopName:'試玩小店',icon:3,password:owner.password,confirmation:owner.password}});
  assert.equal(made.body.state,'committed',JSON.stringify(made.body));
  async function reopen(){
   await enter();
   assert.equal((await send('/street/street-a/api/account/login',owner)).status,200);
   const {shop}=(await send('/street/street-a/api/account/commerce')).body;
   assert.equal(shop.id,made.body.receipt.shopId);
  }
  await stop(first.p,false);assert.equal(existsSync(join(root,'running.json')),false);
  const resumed=await start();assert.deepEqual(resumed.ready,{resumed:true,save:first.ready.save});assert.doesNotMatch(resumed.out,/LOG/);
  await reopen();
  await stop(resumed.p,true);assert.equal(existsSync(join(root,'running.json')),true);
  const recovered=await start();assert.deepEqual(recovered.ready,{resumed:true,save:first.ready.save},recovered.out);assert.match(recovered.out,/LOG .*解除殘留的鎖定/);
  await reopen();
  const idle=(await send('/street/street-a/api/account/commerce')).body;
  await stop(recovered.p,false);
  // Left closed for 60 hours: time catches up by itself, across a settlement.
  const later=await start(60*3600*1000);assert.equal(later.ready?.resumed,true,later.out);
  await reopen();
  let caught;
  for(let i=0;i<60;i++){
   caught=(await send('/street/street-a/api/account/commerce')).body;
   if(caught.nowSeconds>idle.nowSeconds)break;
   await new Promise(done=>setTimeout(done,500));
  }
  assert.ok(caught.nowSeconds-idle.nowSeconds>=60*3600-600,JSON.stringify([idle.nowSeconds,caught.nowSeconds]));
  assert.ok(caught.marketOffers.length>0);
  await stop(later.p,false);
  // Away for twenty days: the original closes the shop at the next settlement,
  // and a new one can be opened on the same street, surviving a restart.
  const gone=await start(23*86400*1000);assert.equal(gone.ready?.resumed,true,gone.out);
  await enter();
  const state=async()=>(await send('/api/platform/street/select',{operatingStreetId:'street-a'})).body.registrationState;
  for(let i=0;i<120&&await state()!=='closed';i++)await new Promise(done=>setTimeout(done,500));
  assert.equal(await state(),'closed');
  assert.equal((await send('/street/street-a/api/account/login',owner)).body.code,'PLATFORM_COMMITTED_BINDING_REQUIRED');
  const again=async()=>{
   const {expectedRevision:revision}=(await send('/api/platform/shop/registration-revision',{operatingStreetId:'street-a'})).body;
   return (await send('/api/platform/shop/register',{operatingStreetId:'street-a',registration:{expectedRevision:revision,ownerName:owner.ownerName,shopName:'重開小店',icon:3,password:owner.password,confirmation:owner.password}})).body;
  };
  // new.cgi refuses the address that opened the street's last shop.
  assert.equal((await again()).code,'REGISTRATION_IP_DENIED');
  from='127.0.0.2';await enter();
  const second=await again();assert.equal(second.state,'committed',JSON.stringify(second));
  assert.equal(second.receipt.shopId,made.body.receipt.shopId+1);made.body=second;
  await reopen();await stop(gone.p,false);
  const last=await start(23*86400*1000);assert.equal(last.ready?.resumed,true,last.out);
  await reopen();await stop(last.p,false);
 }finally{
  for(const p of running)p.kill('SIGKILL');
  await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:200});
 }
});
