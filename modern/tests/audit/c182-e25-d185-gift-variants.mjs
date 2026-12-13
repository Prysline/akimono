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
// C182: independent D185 variants; reuse C181.1 proven admission, transport and disk observation.
// No fixture stock, money, world time, RNG, or mailbox bytes are written.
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
}else test('C182 exact E25 × D185 multi-owner lawful gift variants and signed cross-street persistence', {timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-c182-gift-')));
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

 await send(0,101,'C182 pending through gift <木> &');
 await send(0,100,'C182 peer mailbox');
 const pre=await saved(a),w=pre.latest.world;
 assert.deepEqual(w.shops.map(x=>x.item[78]),[5,5,5]);
 for(let i=0;i<3;i++){
  const view=await owner(i,'/commerce');assert.equal(view.status,200);
  assert.equal(view.body.giftMapMutationReviewed,true);assert.equal(view.body.giftVariantsMutationReviewed,true);
  assert.equal(view.body.mutationsReviewed,false);
 }
 const body={expectedRevision:w.revision,itemId:79,useId:3,requestedCount:1};
 // Ten vouchers are not legally available to a newly admitted owner. No stock injection.
 for(const [payload,status] of [[{...body,useId:2},409],[{...body,expectedRevision:w.revision-1},409],[{...body,shopId:100},400],[{...body,observedAtSeconds:1},400],[{...body,randomDraws:[]},400],[{...body,requestedCount:0},400],[{...body,useId:5},400]]){
  const x=await owner(1,'/gift',payload);assert.equal(x.status,status,JSON.stringify(x.body));
 }
 assert.equal((await owner(1,'/gift',body,0,masterCookies[1])).status,401);
 const cross=await owner(1,'/gift',{...body,expectedRevision:scheduleB.worldRevision},1,ownerCookies[1]);
 assert.equal(cross.status,401,JSON.stringify(cross.body));assert.equal(cross.body.code,'OWNER_SESSION_DENIED');
 assert.deepEqual((await saved(a)).both,pre.both);assert.deepEqual((await saved(b)).both,stableB.both);
 const receipts=[];
 async function exchange(i,useId,cost,outputs){
  const before=await saved(a),old=before.latest.world,shopId=100+i,actor=old.shops.find(x=>x.id===shopId);
  const requestBody={expectedRevision:old.revision,itemId:79,useId,requestedCount:1};
  const result=await owner(i,'/gift',requestBody);assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.code,'COMMITTED');
  const expected={shopId,itemId:79,useId,effectiveCount:1,moneySpent:0,timeSpentSeconds:1800,originalAddItem:outputs.map(id=>[id,1]),originalUseItem:[[79,cost]]};
  assert.deepEqual(result.body.details,expected);receipts.push(expected);
  const after=await saved(a),z=after.latest.world,cmd=after.latest.proof.commands.at(-1);
  assert.deepEqual(cmd,{kind:'use-item',...requestBody,shopId,observedAtSeconds:cmd.observedAtSeconds});
  assert.ok(cmd.observedAtSeconds>=old.nowSeconds);
  const items=[...actor.item];items[78]-=cost;for(const id of outputs)items[id-1]++;
  assert.equal(z.revision,old.revision+1);assert.equal(after.latest.generation,before.latest.generation+1);assert.equal(z.nowSeconds,old.nowSeconds);
  assert.deepEqual(z.shops,old.shops.map(x=>x.id===shopId?{...x,item:items,time:Math.max(actor.time,cmd.observedAtSeconds-259200)+1800,lastlogin:cmd.observedAtSeconds}:x));
  // All created items remain below the source per-street wholesale caps.
  // #79 cap is zero; other legally admitted owners retain vouchers, defining slot 78.
  assert.ok(z.shops.reduce((n,row)=>n+row.item[78],0)>0);
  assert.deepEqual(old.market.wholesale,Array(79).fill(0));
  assert.deepEqual(z.market,{...old.market,sparseWrittenSlots:[78],originalWholesaleCsv:','.repeat(78)+'0'});
  const {disk:oldDisk,...oldPeriod}=old.period,{disk:newDisk,...newPeriod}=z.period;
  assert.deepEqual(newPeriod,oldPeriod);assert.deepEqual(newDisk.subdata,oldDisk.subdata);
  for(const n of ['log0.cgi','log1.cgi','log2.cgi'])assert.deepEqual(newDisk.live[n],oldDisk.live[n]);
  assert.equal(newDisk.live['play.cgi'].mtime,cmd.observedAtSeconds);assert.equal(newDisk.live['lasttime.cgi'].mtime,old.nowSeconds);
  const dir=join(after.latest.path,'..',PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(z));
  for(const n of ['play.cgi','lasttime.cgi','log0.cgi','subdata/100-wis.cgi','subdata/101-wis.cgi']){
   const row=n.startsWith('subdata/')?newDisk.subdata[n.slice(8)]:newDisk.live[n];
   assert.equal(await readFile(join(dir,n),'utf8'),row.bytes);
   assert.equal(Math.floor((await stat(join(dir,n))).mtimeMs/1000),row.mtime);
  }
  assert.equal((await owner(i,'/gift',requestBody)).status,409);
  assert.deepEqual((await saved(a)).both,after.both);assert.deepEqual((await saved(b)).both,stableB.both);
  return after;
 }
 assert.deepEqual(w.market.sparseWrittenSlots,[]);assert.equal(w.market.originalWholesaleCsv,'');
 await exchange(0,1,5,[15,16,17]);
 await exchange(1,3,2,[37]);
 const post=await exchange(1,4,1,[25]),z=post.latest.world;
 assert.deepEqual(z.shops.map(x=>x.item[78]),[0,2,5]);
 assert.equal(z.revision,w.revision+3);assert.equal(post.latest.generation,pre.latest.generation+3);
 // Exhausted owner may not exchange again; no partial write.
 const exhausted=await owner(0,'/gift',{expectedRevision:z.revision,itemId:79,useId:4,requestedCount:1});
 assert.equal(exhausted.status,409,JSON.stringify(exhausted.body));assert.deepEqual((await saved(a)).both,post.both);
 const masterBytes=await readFile(join(root,'masters','master-accounts.json')),bindingBytes=await readFile(join(root,'bindings','shop-bindings.json'));
 const beforeRestart=await Promise.all(streets.map(schedule)),pid=p.pid;
 await p.close();p=await start('open');assert.notEqual(p.pid,pid);
 assert.deepEqual(await Promise.all(streets.map(schedule)),beforeRestart);
 assert.deepEqual((await saved(a)).both,post.both);assert.deepEqual((await saved(b)).both,stableB.both);
 for(let i=0;i<3;i++){
  assert.equal((await owner(i,'/commerce')).status,401);assert.equal((await master(i,'/master')).status,401);
  const m=await master(i,'/master/login',creds(i));assert.equal(m.status,200);masterCookies[i]=m.cookie;
  assert.deepEqual((await master(i,'/shop/reconcile',a)).body,bindings[i]);
  // D185 authenticated owner-login publishes an exact source-state-preserving command.
  const loginBefore=await saved(a);
  const l=await owner(i,'/login',{ownerName:'owner'+i,password:'pw_'+i});assert.equal(l.status,200,JSON.stringify(l.body));ownerCookies[i]=l.cookie;
  const loginAfter=await saved(a),loginRevision=loginBefore.latest.world.revision+1;
  assert.deepEqual(l.body,{ok:true,code:'OWNER_LOGIN',revision:loginRevision});
  assert.equal(loginAfter.latest.generation,loginBefore.latest.generation+1);
  assert.deepEqual(loginAfter.latest.world,{...loginBefore.latest.world,revision:loginRevision});
  assert.deepEqual(loginAfter.latest.proof.commands.at(-1),{kind:'owner-login',expectedRevision:loginRevision-1,shopId:100+i});
  assert.deepEqual((await saved(b)).both,stableB.both);
 }
 const restored=await saved(a);
 assert.equal(restored.latest.generation,post.latest.generation+3);
 assert.deepEqual(restored.latest.world,{...z,revision:z.revision+3});
 const menu=await owner(1,'/wis/menu',{expectedRevision:(await schedule(a)).worldRevision});
 assert.equal(menu.status,200,JSON.stringify(menu.body));assert.deepEqual(menu.body.details,{shopId:101,mailboxPresent:true,display:{kind:'wis',sender:'owner0',text:'C182 pending through gift <木> &'}});
 const emptyBefore=await schedule(a),empty=await owner(1,'/wis/menu',{expectedRevision:emptyBefore.worldRevision});
 assert.equal(empty.status,200);assert.equal(empty.body.code,'WIS_EMPTY');sameSchedule(await schedule(a),emptyBefore);
 const own=await owner(0,'/wis/menu',{expectedRevision:(await schedule(a)).worldRevision});
 assert.equal(own.status,200);assert.equal(own.body.details.display.text,'C182 peer mailbox');
 assert.deepEqual((await saved(b)).both,stableB.both);sameSchedule(await schedule(b),scheduleB);
 assert.deepEqual(await readFile(join(root,'masters','master-accounts.json')),masterBytes);assert.deepEqual(await readFile(join(root,'bindings','shop-bindings.json')),bindingBytes);
 await p.close();
 t.diagnostic('C182_MULTI_GIFT_VARIANTS '+JSON.stringify({receipts,stocksBefore:w.shops.map(x=>x.item[78]),stocksAfter:z.shops.map(x=>x.item[78]),revisionBefore:w.revision,revisionAfter:z.revision,generationBefore:pre.latest.generation,generationAfter:post.latest.generation,insufficientTenVoucherDenied:true,peerIsolation:true,crossStreetBothSlots:true,realProcessRestart:true,wisConsumed:true,formalPlayerAcceptance:false}));
});
