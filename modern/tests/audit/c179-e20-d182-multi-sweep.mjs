import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,mkdir,realpath,rm,readFile,readdir,stat} from 'node:fs/promises';
import {independentPeriodDiskDigest,PERIOD_DISK_DIRECTORY} from '../../src/r4-independent-period-disk-store.mjs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {request as httpRequest} from 'node:http';
import {getAccountWorldRuntimePin} from '../../scripts/dev-local-account.mjs';
import {createPlatformService} from '../../src/platform/platform-service.mjs';
import {startPlatformHttp} from '../../src/platform/platform-http.mjs';

const publicOrigin='https://platform.example.test';
// C179: independent cross-window candidate; E20 transport/admission harness is reused, not its prior test result.
// No fixture stock, money, world time, RNG, or mailbox bytes are written.
const discardPairing=true;
const streets=[{operatingStreetId:'street-a'},{operatingStreetId:'street-b'}];
const namespaces=root=>Object.fromEntries(['master','binding','metadata','worldRoot'].map((k,i)=>[
 k==='worldRoot'?k:k+'Directory',join(root,['masters','bindings','streets','worlds'][i])
]));

// This worker exists only in the controlled CI harness. It runs the actual
// E service, HTTP endpoint and D V3 startup, not a mocked publisher.
async function worker(root,mode){
 const admin=Object.freeze({}),runtimePin=await getAccountWorldRuntimePin();
 const platform=createPlatformService({...namespaces(root),masterMode:mode,bindingMode:mode,metadataMode:mode,
  authorizeAdministrator:c=>c===admin,runtimePin,enableManagedTime:true,enableManagedMultiOwnerLifecycle:true});
 const handles=[];
 for(const street of streets){
  if(mode==='create')await platform.openStreet(admin,{...street,settingsVersionId:'standard-street-source-v1'});
  handles.push(await platform.serveStreet(admin,street));
  if(mode==='create')await platform.activateStreet(admin,street);
 }
 const transport=await startPlatformHttp({platform,publicOrigin});
 process.on('message',async msg=>{
  try{
   let value;
   if(msg.action==='revision')value=platform.readShopRegistrationRevision(msg.token,msg.street);
   else if(msg.action==='schedule')value=platform.readLiveSchedule(admin,msg.street);
   else if(msg.action==='close'){
    await transport.close();for(const h of handles)await h.close();platform.close();
    process.send({id:msg.id,ok:true},()=>process.disconnect());return;
   }else throw Error('unknown harness action');
   process.send({id:msg.id,ok:true,value});
  }catch(error){process.send({id:msg.id,ok:false,code:error.code??'HARNESS_OPERATION_FAILED'});}
 });
 process.send({type:'ready',origin:transport.origin,ownerOrigins:handles.map(h=>h.origin),pid:process.pid});
}

function request(origin,path,{data,cookie,ip='127.0.0.1',ua='E V3 controlled client',headers={}}={}){
 const payload=data===undefined?null:JSON.stringify(data);
 return new Promise((resolve,reject)=>{
  const req=httpRequest(origin+path,{method:payload===null?'GET':'POST',localAddress:ip,headers:{
   Host:'platform.example.test',Origin:publicOrigin,'X-Akimono-Csrf':'1','User-Agent':ua,
   ...(cookie?{Cookie:cookie}:{}),...(payload===null?{}:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload)}),...headers
  }},res=>{
   const chunks=[];res.on('data',c=>chunks.push(c));res.on('error',reject);res.on('aborted',()=>reject(Error('aborted HTTP response')));
   res.on('end',()=>{try{resolve({status:res.statusCode,body:JSON.parse(Buffer.concat(chunks)),cookie:res.headers['set-cookie']?.[0]?.split(';')[0]});}catch(e){reject(e);}});
  });
  req.on('error',reject);req.setTimeout(20000,()=>req.destroy(Error('HTTP timeout')));req.end(payload);
 });
}
const token=cookie=>cookie.slice(cookie.indexOf('=')+1);
const sameSchedule=(a,b)=>assert.deepEqual(a,b);
const creds=i=>({loginName:'master-v3-'+i,password:'controlled master v3 password '+i});
const reg=(i,expectedRevision)=>({expectedRevision,ownerName:'owner'+i,shopName:'source shop '+i,icon:3,password:'pw_'+i,confirmation:'pw_'+i});

if(process.argv[2]==='--worker'){
 await worker(process.argv[3],process.argv[4]);
}else test('C179 exact E20 × D182 actual master admission, lawful multi-owner sweep cap and cross-street signed persistence', {timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-c179-sweep-')));
 for(const dir of Object.values(namespaces(root)))await mkdir(dir,{mode:0o700});
 const children=[];
 t.after(async()=>{for(const c of children)if(c.exitCode===null&&c.signalCode===null){const exited=once(c,'exit');c.kill();await exited;}await rm(root,{recursive:true,force:true});});
 async function start(mode){
  const child=fork(fileURLToPath(import.meta.url),['--worker',root,mode],{execArgv:[],stdio:['ignore','inherit','inherit','ipc']});children.push(child);
  const ready=await Promise.race([once(child,'message').then(([m])=>m),once(child,'exit').then(([code,signal])=>{throw Error('worker exited '+code+'/'+signal);})]);
  assert.equal(ready.type,'ready');let id=0;
  function invoke(action,fields={}){
   return new Promise((resolve,reject)=>{
    const seq=++id;
    const cleanup=()=>{child.off('message',reply);child.off('exit',exited);};
    const reply=m=>{if(m.id!==seq)return;cleanup();m.ok?resolve(m.value):reject(Object.assign(Error(m.code),{code:m.code}));};
    const exited=()=>{cleanup();reject(Error('worker exited during '+action));};
    child.on('message',reply);child.once('exit',exited);
    child.send({id:seq,action,...fields},error=>{if(error){cleanup();reject(error);}});
   });
  }
  async function close(){const exited=once(child,'exit');await invoke('close');assert.deepEqual(await exited,[0,null]);}
  return {...ready,invoke,close};
 }
 let p=await start('create');
 const masterCookies=[],ownerCookies=[],bindings=[],ids=[];
 const master=(i,path,data,extra={})=>request(p.origin,'/api/platform'+path,{data,cookie:masterCookies[i],ip:'127.0.0.'+(i+1),ua:'E V3 master '+i,...extra});
 const owner=(i,path,data,street=0,cookie=ownerCookies[i])=>request(p.ownerOrigins[street],'/api/account'+path,{data,cookie,ua:'E V3 owner '+i,headers:{Host:new URL(p.ownerOrigins[street]).host,Origin:p.ownerOrigins[street]}});
 const schedule=street=>p.invoke('schedule',{street});
 const revision=(i,street)=>p.invoke('revision',{token:token(masterCookies[i]),street});
 const a=streets[0],b=streets[1],initialB=await schedule(b);
 for(let i=0;i<3;i++){
  const created=await master(i,'/master/register',creds(i));assert.equal(created.status,201);ids.push(created.body.accountId);
  const login=await master(i,'/master/login',creds(i));assert.equal(login.status,200);assert.equal(login.body.accountId,ids[i]);assert.ok(login.cookie);masterCookies[i]=login.cookie;
  const before=await schedule(a),observed=await revision(i,a);
  assert.deepEqual(observed,{...a,worldId:before.worldId,expectedRevision:before.worldRevision});
  const preflight=await master(i,'/shop/registration-revision',a);
  assert.equal(preflight.status,200);assert.deepEqual(preflight.body,observed);
  sameSchedule(await schedule(a),before);
  const registration=reg(i,preflight.body.expectedRevision);
  if(i===1){
   const denied=await master(i,'/shop/register',{...a,registration},{ip:'127.0.0.1',headers:{'X-Forwarded-For':'127.0.0.2'}});
   assert.equal(denied.status,200);assert.equal(denied.body.state,'denied');assert.equal(denied.body.code,'REGISTRATION_IP_DENIED');
   sameSchedule(await schedule(a),before);
  }
  const admitted=await master(i,'/shop/register',{...a,registration});
  assert.equal(admitted.status,200);assert.equal(admitted.body.state,'committed',JSON.stringify(admitted.body));bindings.push(admitted.body);
  assert.equal(admitted.body.receipt.shopId,100+i);assert.equal(admitted.body.receipt.revision,before.worldRevision+1);
  assert.equal(admitted.body.receipt.generation,before.generation+1);
  assert.equal((await master(i,'/street/select',a)).body.binding.shopId,100+i);
  assert.deepEqual((await master(i,'/shop/reconcile',a)).body,admitted.body);
  assert.deepEqual((await master(i,'/shop/register',{...a,registration})).body,admitted.body);
  await assert.rejects(revision(i,a),{code:'PLATFORM_SHOP_ALREADY_BOUND'});
  const bound=await master(i,'/shop/registration-revision',a);
  assert.equal(bound.status,409);assert.deepEqual(bound.body,{code:'PLATFORM_SHOP_ALREADY_BOUND'});
  if(discardPairing&&i===0){
   // D177 retains the lawful single-owner gift route; acquire #9 before later stores open.
   const loginOwner=await owner(0,'/login',{ownerName:'owner0',password:'pw_0'});
   assert.equal(loginOwner.status,200,JSON.stringify(loginOwner.body));assert.ok(loginOwner.cookie);ownerCookies[0]=loginOwner.cookie;
   const beforeGift=await schedule(a);
   const gift=await owner(0,'/gift',{expectedRevision:beforeGift.worldRevision,itemId:79,useId:0,requestedCount:1});
   assert.equal(gift.status,200,JSON.stringify(gift.body));
   const afterGift=await schedule(a);
   assert.equal(afterGift.worldRevision,beforeGift.worldRevision+1);
   assert.equal(afterGift.generation,beforeGift.generation+1);
  }
 }
 sameSchedule(await schedule(b),initialB);
 const observedB=await revision(0,b),preflightB=await master(0,'/shop/registration-revision',b);
 assert.equal(preflightB.status,200);assert.deepEqual(preflightB.body,observedB);
 const rb=await master(0,'/shop/register',{...b,registration:reg(0,preflightB.body.expectedRevision)});
 assert.equal(rb.status,200);assert.equal(rb.body.state,'committed');assert.equal(rb.body.receipt.shopId,100);assert.notEqual(rb.body.worldId,bindings[0].worldId);
 assert.equal((await master(1,'/street/select',b)).body.binding,null);
 for(let i=0;i<3;i++){
  const selected=(await master(i,'/street/select',a)).body;
  assert.equal(selected.binding.accountId,ids[i]);assert.equal(selected.binding.shopId,100+i);assert.equal(selected.lifecycleRevision,1);
  const login=await owner(i,'/login',{ownerName:'owner'+i,password:'pw_'+i});
  assert.equal(login.status,200,JSON.stringify(login.body));assert.ok(login.cookie);ownerCookies[i]=login.cookie;
  const read=await owner(i,'/commerce');assert.equal(read.status,200);assert.equal(read.body.shop.id,100+i);assert.equal(read.body.mutationsReviewed,false);
 }
 assert.equal((await owner(0,'/commerce',undefined,1)).status,401);

 // C-owned assertions start here. No E source or D product mutation.
 const loginB=await owner(0,'/login',{ownerName:'owner0',password:'pw_0'},1,'');
 assert.equal(loginB.status,200,JSON.stringify(loginB.body));let otherCookie=loginB.cookie;assert.ok(otherCookie);
 async function saved(street){
  const sc=await schedule(street),base=join(root,'worlds'),rows=[];
  for(const n of await readdir(base,{recursive:true})){
   if(!['world-a.json','world-b.json'].includes(n.split('/').at(-1)))continue;
   const path=join(base,n),bytes=await readFile(path,'utf8'),env=JSON.parse(bytes),world=JSON.parse(env.world);
   if(world.worldId!==sc.worldId)continue;
   assert.equal(env.format,'akimono.local-world-save.v2');assert.match(env.checkpointAuth,/^[a-f0-9]{64}$/);
   rows.push({path,bytes,generation:env.generation,world,proof:JSON.parse(env.careerProof)});
  }
  rows.sort((x,y)=>y.generation-x.generation);
  assert.equal(rows.length,2);assert.equal(rows[0].generation,sc.generation);assert.equal(rows[0].world.revision,sc.worldRevision);
  return {latest:rows[0],both:rows.map(x=>[x.path,x.bytes])};
 }
 const stableB=await saved(b),scheduleB=await schedule(b);
 const send=async(i,recipientId,message)=>{
  const prior=await schedule(a),x=await owner(i,'/wis/send',{expectedRevision:prior.worldRevision,command:{kind:'send-wis',recipientId,message}});
  assert.equal(x.status,200,JSON.stringify(x.body));assert.equal(x.body.code,'COMMITTED');assert.equal(x.body.details.suppressMenu,true);
  const next=await schedule(a);assert.equal(next.generation,prior.generation+1);assert.equal(next.worldRevision,prior.worldRevision+1);
 };
 await send(0,101,'C179 pending through sweep <木> &');
 await send(0,100,'C179 other owner untouched');
 const supply=await owner(0,'/discard',{expectedRevision:(await schedule(a)).worldRevision,itemId:9,count:1});
 assert.equal(supply.status,200,JSON.stringify(supply.body));assert.equal(supply.body.details.garbageAdded,2000);
 const prices=[];
 for(let n=0;n<5;n++){
  const v=await owner(1,'/commerce'),q=v.body.marketOffers.find(o=>o.itemId===9);
  assert.equal(v.status,200);assert.ok(q?.canBuy,JSON.stringify(q));assert.ok(q.price>0);
  const buy=await owner(1,'/buy',{expectedRevision:v.body.revision,itemId:9,requestedCount:1,marketShelf:q.shelf,expectedPrice:q.price});
  assert.equal(buy.status,200,JSON.stringify(buy.body));assert.equal(buy.body.details.purchasedCount,1);prices.push(q.price);
  const drop=await owner(1,'/discard',{expectedRevision:(await schedule(a)).worldRevision,itemId:9,count:1});
  assert.equal(drop.status,200,JSON.stringify(drop.body));assert.equal(drop.body.details.garbageAdded,2000);
 }
 const pre=await saved(a),w=pre.latest.world,actor=w.shops.find(s=>s.id===101),v=await owner(1,'/commerce');
 assert.equal(actor.trush,10000);assert.equal(v.body.shop.id,101);assert.equal(v.body.sweep.garbage,10000);assert.equal(v.body.sweep.canSweep,true);
 assert.equal(v.body.sweepMutationReviewed,true);assert.equal(v.body.mutationsReviewed,false);
 const cap=v.body.sweep.availableHours;assert.ok(cap>1&&cap<99);
 const body={expectedRevision:w.revision,requestedHours:99};
 for(const [payload,status] of [[{...body,expectedRevision:w.revision-1},409],[{...body,requestedHours:0},400],[{...body,requestedHours:1.5},400],[{...body,shopId:100},400],[{...body,observedAtSeconds:1},400]]){
  const x=await owner(1,'/sweep',payload);assert.equal(x.status,status,JSON.stringify(x.body));
 }
 assert.equal((await owner(1,'/sweep',body,0,masterCookies[1])).status,401);
 const cross=await owner(1,'/sweep',{...body,expectedRevision:scheduleB.worldRevision},1,ownerCookies[1]);
 assert.equal(cross.status,401,JSON.stringify(cross.body));assert.equal(cross.body.code,'OWNER_SESSION_DENIED');
 assert.deepEqual((await saved(a)).both,pre.both);assert.deepEqual((await saved(b)).both,stableB.both);sameSchedule(await schedule(b),scheduleB);
 const result=await owner(1,'/sweep',body);assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.code,'COMMITTED');
 const post=await saved(a),z=post.latest.world,cmd=post.latest.proof.commands.at(-1);
 assert.deepEqual(cmd,{kind:'sweep-shop',...body,shopId:101,observedAtSeconds:cmd.observedAtSeconds});
 assert.ok(cmd.observedAtSeconds>=w.nowSeconds);
 const effective=Math.min(99,Math.trunc(Math.min(cmd.observedAtSeconds-actor.time,259200)/3600));
 assert.equal(effective,cap);assert.deepEqual(result.body.details,{shopId:101,effectiveHours:effective,garbageRemoved:10000,timeSpentSeconds:1320});
 assert.equal(z.revision,w.revision+1);assert.equal(post.latest.generation,pre.latest.generation+1);
 assert.equal(z.nowSeconds,w.nowSeconds);assert.deepEqual(z.market,w.market);
 assert.deepEqual(z.shops,w.shops.map(x=>x.id===101?{...x,trush:0,time:Math.max(actor.time,cmd.observedAtSeconds-259200)+1320,lastlogin:cmd.observedAtSeconds}:x));
 assert.deepEqual(z.period.disk.subdata,w.period.disk.subdata);
 for(const n of ['log0.cgi','log1.cgi','log2.cgi'])assert.deepEqual(z.period.disk.live[n],w.period.disk.live[n]);
 assert.equal(z.period.disk.live['play.cgi'].mtime,cmd.observedAtSeconds);assert.equal(z.period.disk.live['lasttime.cgi'].mtime,w.nowSeconds);
 const dir=join(post.latest.path,'..',PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(z));
 for(const n of ['play.cgi','lasttime.cgi','log0.cgi','subdata/100-wis.cgi','subdata/101-wis.cgi']){
  const row=n.startsWith('subdata/')?z.period.disk.subdata[n.slice(8)]:z.period.disk.live[n];
  assert.equal(await readFile(join(dir,n),'utf8'),row.bytes);
  assert.equal(Math.floor((await stat(join(dir,n))).mtimeMs/1000),row.mtime);
 }
 assert.equal((await owner(1,'/sweep',body)).status,409);assert.deepEqual((await saved(a)).both,post.both);
 assert.deepEqual((await saved(b)).both,stableB.both);
 const masterBytes=await readFile(join(root,'masters','master-accounts.json')),bindingBytes=await readFile(join(root,'bindings','shop-bindings.json'));
 const beforeRestart=await Promise.all(streets.map(schedule)),pid=p.pid;
 await p.close();p=await start('open');assert.notEqual(p.pid,pid);
 assert.deepEqual(await Promise.all(streets.map(schedule)),beforeRestart);
 assert.deepEqual((await saved(a)).both,post.both);assert.deepEqual((await saved(b)).both,stableB.both);
 for(let i=0;i<3;i++){
  assert.equal((await owner(i,'/commerce')).status,401);assert.equal((await master(i,'/master')).status,401);
  const m=await master(i,'/master/login',creds(i));assert.equal(m.status,200);masterCookies[i]=m.cookie;
  assert.deepEqual((await master(i,'/shop/reconcile',a)).body,bindings[i]);
  const l=await owner(i,'/login',{ownerName:'owner'+i,password:'pw_'+i});assert.equal(l.status,200,JSON.stringify(l.body));ownerCookies[i]=l.cookie;
 }
 const reloaded=await owner(1,'/commerce');assert.equal(reloaded.body.shop.garbage,0);assert.equal(reloaded.body.shop.money,actor.money);
 const menu=await owner(1,'/wis/menu',{expectedRevision:(await schedule(a)).worldRevision});
 assert.equal(menu.status,200,JSON.stringify(menu.body));assert.deepEqual(menu.body.details,{shopId:101,mailboxPresent:true,display:{kind:'wis',sender:'owner0',text:'C179 pending through sweep <木> &'}});
 const emptyBefore=await schedule(a),empty=await owner(1,'/wis/menu',{expectedRevision:emptyBefore.worldRevision});
 assert.equal(empty.status,200);assert.equal(empty.body.code,'WIS_EMPTY');sameSchedule(await schedule(a),emptyBefore);
 const own=await owner(0,'/wis/menu',{expectedRevision:(await schedule(a)).worldRevision});
 assert.equal(own.status,200);assert.equal(own.body.details.display.text,'C179 other owner untouched');
 assert.deepEqual((await saved(b)).both,stableB.both);sameSchedule(await schedule(b),scheduleB);
 assert.deepEqual(await readFile(join(root,'masters','master-accounts.json')),masterBytes);assert.deepEqual(await readFile(join(root,'bindings','shop-bindings.json')),bindingBytes);
 await p.close();
 t.diagnostic('C179_MULTI_SWEEP '+JSON.stringify({prices,requestedHours:99,effectiveHours:effective,receipt:result.body.details,revisionBefore:w.revision,revisionAfter:z.revision,generationBefore:pre.latest.generation,generationAfter:post.latest.generation,peerIsolation:true,crossStreetBothSlots:true,realProcessRestart:true,wisConsumed:true,formalPlayerAcceptance:false}));
});
