import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,mkdir,realpath,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {request as httpRequest} from 'node:http';
import {getAccountWorldRuntimePin} from '../../scripts/dev-local-account.mjs';
import {createPlatformService} from '../../src/platform/platform-service.mjs';
import {startPlatformHttp} from '../../src/platform/platform-http.mjs';

const publicOrigin='https://platform.example.test';
// Test-only explicit pairing selection. The existing D173 workflow keeps
// every original assertion; the independently pinned D176 job requires WIS.
const zeroPairing=process.env.E_TEST_V3_WIS==='d179';
const sweepPairing=process.env.E_TEST_V3_WIS==='d182';
const showcasePairing=process.env.E_TEST_V3_WIS==='d183';
const buyPairing=process.env.E_TEST_V3_WIS==='d178'||zeroPairing||sweepPairing||showcasePairing;
const discardPairing=process.env.E_TEST_V3_WIS==='d1771'||buyPairing;
const giftPairing=process.env.E_TEST_V3_WIS==='d184';
const giftVariantsPairing=process.env.E_TEST_V3_WIS==='d185';
const wisPairing=process.env.E_TEST_V3_WIS==='d176'||discardPairing||giftPairing||giftVariantsPairing;
if(process.env.E_TEST_V3_WIS!==undefined&&!wisPairing)throw Error('unknown E V3 WIS pairing');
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
}else test('E V3 actual HTTP master admission, same-street three owners, isolated world and fresh OS process', {timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-e-v3-process-')));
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
 let otherCookie,sweptShop,listedShop,giftStocks,giftShop,variantViews;
 const variantIds=[79,15,16,17,37,25,20,21,22,23];
 const variantStock=v=>variantIds.map(id=>v.discardOffers.find(o=>o.itemId===id)?.owned??0);
 const variantState=v=>({stock:variantStock(v),money:v.shop.money,garbage:v.shop.garbage,showcase:v.shop.showcase,prices:v.shop.prices});
 const giftIds=[79,12,9,14];
 const giftStock=v=>giftIds.map(id=>v.discardOffers.find(o=>o.itemId===id)?.owned??0);
 async function wisMenu(i,street=0,cookie=ownerCookies[i]){
  const before=await schedule(streets[street]);
  return owner(i,'/wis/menu',{expectedRevision:before.worldRevision},street,cookie);
 }
 async function expectEmpty(i,street=0,cookie=ownerCookies[i]){
  const before=await schedule(streets[street]),empty=await wisMenu(i,street,cookie);
  assert.equal(empty.status,200,JSON.stringify(empty.body));assert.equal(empty.body.code,'WIS_EMPTY');
  assert.equal(empty.body.details.mailboxPresent,false);sameSchedule(await schedule(streets[street]),before);
 }
 async function sendWis(recipientId,message){
  const before=await schedule(a),sent=await owner(0,'/wis/send',{expectedRevision:before.worldRevision,command:{kind:'send-wis',recipientId,message}});
  assert.equal(sent.status,200,JSON.stringify(sent.body));assert.equal(sent.body.code,'COMMITTED');
  assert.equal(sent.body.details.suppressMenu,true);
  const after=await schedule(a);assert.equal(after.worldRevision,before.worldRevision+1);assert.equal(after.generation,before.generation+1);
 }
 if(wisPairing){
  const form=await owner(0,'/wis/form');assert.equal(form.status,200);assert.equal(form.body.submissionAvailable,true);
  assert.deepEqual(form.body.form.recipientOptions.map(x=>x.value),[-1,100,101,102]);
  const loginB=await owner(0,'/login',{ownerName:'owner0',password:'pw_0'},1,'');
  assert.equal(loginB.status,200,JSON.stringify(loginB.body));assert.ok(loginB.cookie);otherCookie=loginB.cookie;
  const bForm=await owner(0,'/wis/form',undefined,1,otherCookie);assert.equal(bForm.status,200);
  assert.deepEqual(bForm.body.form.recipientOptions.map(x=>x.value),[-1,100]);
  const beforeB=await schedule(b);
  await sendWis(100,'same numeric id stays in street A');
  await sendWis(101,'first unread');
  await sendWis(101,'<木> & latest unread');
  const stableA=await schedule(a);
  assert.equal((await owner(0,'/wis/form',undefined,0,masterCookies[0])).status,401);
  assert.equal((await owner(0,'/wis/form',undefined,1,ownerCookies[0])).status,401);
  assert.equal((await owner(0,'/wis/menu',{expectedRevision:stableA.worldRevision,shopId:101})).status,400);
  assert.equal((await owner(0,'/wis/send',{expectedRevision:stableA.worldRevision-1,command:{kind:'send-wis',recipientId:101,message:'stale'}})).status,409);
  sameSchedule(await schedule(a),stableA);
  await expectEmpty(2);await expectEmpty(0,1,otherCookie);
  sameSchedule(await schedule(b),beforeB);
  if(giftVariantsPairing){
   const readOwner=async(i,street=0,cookie=ownerCookies[i])=>{
    const r=await owner(i,'/commerce',undefined,street,cookie);
    assert.equal(r.status,200,JSON.stringify(r.body));return r.body;
   };
   const before=await schedule(a),views=await Promise.all([0,1,2].map(i=>readOwner(i))),other=await readOwner(0,1,otherCookie);
   const ledger=await Promise.all(['masters/master-accounts.json','bindings/shop-bindings.json'].map(n=>readFile(join(root,n))));
   for(const [i,v] of views.entries()){
    assert.equal(v.shop.id,100+i);assert.equal(v.mutationsReviewed,false);
    assert.equal(v.giftMapMutationReviewed,true);assert.equal(v.giftVariantsMutationReviewed,true);
    assert.equal(variantStock(v)[0],5);
   }
   const input={expectedRevision:before.worldRevision,itemId:79,useId:3,requestedCount:1};
   for(const [payload,status] of [
    [{...input,useId:2},409],
    [{...input,expectedRevision:before.worldRevision-1},409],
    [{...input,shopId:100},400],
    [{...input,observedAtSeconds:1},400],
    [{...input,randomDraws:[]},400],
    [{...input,requestedCount:0},400],
    [{...input,useId:5},400]
   ]){const denied=await owner(1,'/gift',payload);assert.equal(denied.status,status,JSON.stringify(denied.body));}
   assert.equal((await owner(1,'/gift',input,0,masterCookies[1])).status,401);
   const cross=await owner(1,'/gift',{...input,expectedRevision:beforeB.worldRevision},1,ownerCookies[1]);
   assert.equal(cross.status,401,JSON.stringify(cross.body));assert.equal(cross.body.code,'OWNER_SESSION_DENIED');
   sameSchedule(await schedule(a),before);sameSchedule(await schedule(b),beforeB);
   for(let i=0;i<3;i++)assert.deepEqual(variantState(await readOwner(i)),variantState(views[i]));
   for(const [i,useId,cost,outputs] of [[0,1,5,[15,16,17]],[1,3,2,[37]],[2,4,1,[25]]]){
    const start=await schedule(a),old=await Promise.all([0,1,2].map(j=>readOwner(j))),actor=old[i];
    const payload={expectedRevision:start.worldRevision,itemId:79,useId,requestedCount:1};
    const result=await owner(i,'/gift',payload);assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.code,'COMMITTED');
    assert.deepEqual(result.body.details,{shopId:100+i,itemId:79,useId,effectiveCount:1,moneySpent:0,timeSpentSeconds:1800,originalAddItem:outputs.map(id=>[id,1]),originalUseItem:[[79,cost]]});
    const end=await schedule(a),updated=await readOwner(i),stock=variantStock(actor);
    assert.equal(end.worldRevision,start.worldRevision+1);assert.equal(end.generation,start.generation+1);
    stock[0]-=cost;for(const id of outputs)stock[variantIds.indexOf(id)]++;
    assert.deepEqual(variantState(updated),{...variantState(actor),stock});
    assert.equal(updated.nowSeconds,actor.nowSeconds);assert.ok(updated.shop.time>=actor.shop.time+1800);
    assert.deepEqual(updated.marketOffers.map(o=>[o.itemId,o.marketStock]),actor.marketOffers.map(o=>[o.itemId,o.marketStock]));
    for(let j=0;j<3;j++)if(j!==i){
     const peer=await readOwner(j);assert.deepEqual(peer.shop,old[j].shop);assert.deepEqual(variantStock(peer),variantStock(old[j]));
    }
    assert.deepEqual((await readOwner(0,1,otherCookie)).shop,other.shop);
    assert.deepEqual(variantStock(await readOwner(0,1,otherCookie)),variantStock(other));
    assert.equal((await owner(i,'/gift',payload)).status,409);
    sameSchedule(await schedule(a),end);sameSchedule(await schedule(b),beforeB);
   }
   const end=await schedule(a);
   assert.equal((await owner(0,'/gift',{expectedRevision:end.worldRevision,itemId:79,useId:4,requestedCount:1})).status,409);
   sameSchedule(await schedule(a),end);sameSchedule(await schedule(b),beforeB);
   variantViews=await Promise.all([0,1,2].map(async i=>variantState(await readOwner(i))));
   assert.deepEqual(variantViews.map(v=>v.stock[0]),[0,3,4]);
   assert.deepEqual(await Promise.all(['masters/master-accounts.json','bindings/shop-bindings.json'].map(n=>readFile(join(root,n)))),ledger);
  }
  if(giftPairing){
   const readOwner=async(i,street=0,cookie=ownerCookies[i])=>{
    const r=await owner(i,'/commerce',undefined,street,cookie);
    assert.equal(r.status,200,JSON.stringify(r.body));return r.body;
   };
   const actor=await readOwner(1),peer0=await readOwner(0),peer2=await readOwner(2),other=await readOwner(0,1,otherCookie);
   const before=await schedule(a),stock=giftStock(actor);
   const ledger=await Promise.all(['masters/master-accounts.json','bindings/shop-bindings.json'].map(n=>readFile(join(root,n))));
   assert.equal(actor.shop.id,101);assert.equal(actor.mutationsReviewed,false);assert.equal(actor.giftMapMutationReviewed,true);
   assert.ok(stock[0]>=2);
   const input={expectedRevision:before.worldRevision,itemId:79,useId:0,requestedCount:1};
   for(const [payload,status] of [
    [{...input,expectedRevision:before.worldRevision-1},409],
    [{...input,shopId:100},400],
    [{...input,observedAtSeconds:1},400],
    [{...input,randomDraws:[]},400],
    [{...input,requestedCount:0},400],
    [{...input,useId:1},404]
   ]){const denied=await owner(1,'/gift',payload);assert.equal(denied.status,status,JSON.stringify(denied.body));}
   assert.equal((await owner(1,'/gift',input,0,masterCookies[1])).status,401);
   const cross=await owner(0,'/gift',{...input,expectedRevision:beforeB.worldRevision},1,ownerCookies[0]);
   assert.equal(cross.status,401,JSON.stringify(cross.body));assert.equal(cross.body.code,'OWNER_SESSION_DENIED');
   sameSchedule(await schedule(a),before);sameSchedule(await schedule(b),beforeB);
   assert.deepEqual((await readOwner(1)).shop,actor.shop);assert.deepEqual(giftStock(await readOwner(1)),stock);
   const result=await owner(1,'/gift',input);assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.code,'COMMITTED');
   const {originalAddItem,originalUseItem,...receipt}=result.body.details;
   assert.deepEqual(receipt,{shopId:101,itemId:79,useId:0,effectiveCount:1,moneySpent:0,timeSpentSeconds:1800});
   assert.deepEqual(originalUseItem,[[79,2]]);
   assert.deepEqual([...originalAddItem].sort((a,b)=>a[0]-b[0]),[[9,1],[12,1],[14,1]]);
   const after=await schedule(a),updated=await readOwner(1);
   assert.equal(after.worldRevision,before.worldRevision+1);assert.equal(after.generation,before.generation+1);
   giftStocks=[stock[0]-2,stock[1]+1,stock[2]+1,stock[3]+1];giftShop=updated.shop;
   assert.deepEqual(giftStock(updated),giftStocks);
   assert.equal(updated.nowSeconds,actor.nowSeconds);assert.equal(updated.shop.money,actor.shop.money);
   assert.ok(updated.shop.time>=actor.shop.time+1800);
   assert.deepEqual(updated.shop.showcase,actor.shop.showcase);assert.deepEqual(updated.shop.prices,actor.shop.prices);
   assert.equal(updated.shop.garbage,actor.shop.garbage);
   assert.deepEqual(updated.marketOffers.map(o=>[o.itemId,o.marketStock]),actor.marketOffers.map(o=>[o.itemId,o.marketStock]));
   for(const [current,old] of [[await readOwner(0),peer0],[await readOwner(2),peer2],[await readOwner(0,1,otherCookie),other]]){
    assert.deepEqual(current.shop,old.shop);assert.deepEqual(giftStock(current),giftStock(old));
   }
   assert.equal((await owner(1,'/gift',input)).status,409);
   sameSchedule(await schedule(a),after);sameSchedule(await schedule(b),beforeB);
   assert.deepEqual(await Promise.all(['masters/master-accounts.json','bindings/shop-bindings.json'].map(n=>readFile(join(root,n)))),ledger);
  }
  if(discardPairing){
   const before=await schedule(a),peerBefore=await owner(1,'/commerce'),thirdBefore=await owner(2,'/commerce');
   for(let i=0;i<3;i++){
    const view=await owner(i,'/commerce');assert.equal(view.status,200);
    assert.equal(view.body.shop.id,100+i);assert.equal(view.body.mutationsReviewed,false);
    assert.equal(view.body.discardMutationReviewed,true);
   }
   const input={expectedRevision:before.worldRevision,itemId:9,count:99};
   assert.equal((await owner(1,'/discard',input)).status,409);
   assert.equal((await owner(1,'/discard',{...input,shopId:100})).status,400);
   assert.equal((await owner(0,'/discard',{...input,expectedRevision:before.worldRevision-1})).status,409);
   assert.equal((await owner(0,'/discard',input,0,masterCookies[0])).status,401);
   // Revision is checked before actor resolution by the D discard publisher.
   // Test stale and current target-world revisions independently; neither may commit.
   assert.notEqual(before.worldRevision,beforeB.worldRevision);
   const crossStale=await owner(0,'/discard',input,1,ownerCookies[0]);
   assert.equal(crossStale.status,409,JSON.stringify(crossStale.body));
   assert.equal(crossStale.body.code,'REVISION_CONFLICT');
   const crossCurrent=await owner(0,'/discard',{...input,expectedRevision:beforeB.worldRevision},1,ownerCookies[0]);
   assert.equal(crossCurrent.status,401,JSON.stringify(crossCurrent.body));
   assert.equal(crossCurrent.body.code,'OWNER_SESSION_DENIED');
   sameSchedule(await schedule(a),before);sameSchedule(await schedule(b),beforeB);
   const discarded=await owner(0,'/discard',input);
   assert.equal(discarded.status,200,JSON.stringify(discarded.body));assert.equal(discarded.body.code,'COMMITTED');
   assert.equal(discarded.body.details.shopId,100);assert.equal(discarded.body.details.discardedCount,1);
   assert.equal(discarded.body.details.stockAfter,0);assert.equal(discarded.body.details.garbageAdded,2000);
   assert.equal(discarded.body.details.timeSpentSeconds,0);
   const after=await schedule(a);
   assert.equal(after.worldRevision,before.worldRevision+1);assert.equal(after.generation,before.generation+1);
   assert.deepEqual((await owner(1,'/commerce')).body.shop,peerBefore.body.shop);
   assert.deepEqual((await owner(2,'/commerce')).body.shop,thirdBefore.body.shop);
   sameSchedule(await schedule(b),beforeB);
   assert.equal((await owner(0,'/discard',{...input,expectedRevision:after.worldRevision})).status,409);
   sameSchedule(await schedule(a),after);
   if(buyPairing){
    const buyer=await owner(1,'/commerce'),seller=await owner(0,'/commerce'),third=await owner(2,'/commerce');
    assert.equal(buyer.status,200);assert.equal(buyer.body.mutationsReviewed,false);assert.equal(buyer.body.buyMutationReviewed,true);
    const quote=buyer.body.marketOffers.find(o=>o.itemId===9);
    assert.ok(quote);assert.equal(quote.canBuy,true);assert.ok(quote.price>0);assert.ok(quote.marketStock>0);
    assert.equal(buyer.body.discardOffers.find(o=>o.itemId===9)?.owned??0,0);
    const buy={expectedRevision:after.worldRevision,itemId:9,requestedCount:1,marketShelf:quote.shelf,expectedPrice:quote.price};
    for(const [payload,status] of [
     [{...buy,expectedRevision:after.worldRevision-1},409],
     [{...buy,expectedPrice:quote.price+1},409],
     [{...buy,marketShelf:quote.shelf+1},409],
     [{...buy,shopId:100},400],
     [{...buy,observedAtSeconds:1},400]
    ]){const rejected=await owner(1,'/buy',payload);assert.equal(rejected.status,status,JSON.stringify(rejected.body));}
    assert.equal((await owner(1,'/buy',buy,0,masterCookies[1])).status,401);
    const cross=await owner(1,'/buy',{...buy,expectedRevision:beforeB.worldRevision},1,ownerCookies[1]);
    assert.equal(cross.status,401,JSON.stringify(cross.body));assert.equal(cross.body.code,'OWNER_SESSION_DENIED');
    sameSchedule(await schedule(a),after);sameSchedule(await schedule(b),beforeB);
    const bought=await owner(1,'/buy',buy);
    assert.equal(bought.status,200,JSON.stringify(bought.body));assert.equal(bought.body.code,'COMMITTED');
    assert.equal(bought.body.details.shopId,101);assert.equal(bought.body.details.itemId,9);
    assert.equal(bought.body.details.purchasedCount,1);assert.equal(bought.body.details.unitPrice,quote.price);
    assert.equal(bought.body.details.totalPaid,quote.price);
    const afterBuy=await schedule(a),view=await owner(1,'/commerce');
    assert.equal(afterBuy.worldRevision,after.worldRevision+1);assert.equal(afterBuy.generation,after.generation+1);
    assert.equal(view.body.shop.money,buyer.body.shop.money-quote.price);
    assert.equal(view.body.discardOffers.find(o=>o.itemId===9)?.owned,1);
    assert.deepEqual((await owner(0,'/commerce')).body.shop,seller.body.shop);
    assert.deepEqual((await owner(2,'/commerce')).body.shop,third.body.shop);
    sameSchedule(await schedule(b),beforeB);
    assert.equal((await owner(1,'/buy',buy)).status,409);
    sameSchedule(await schedule(a),afterBuy);
    if(sweepPairing){
     // Existing lawful #9 purchase, then four real buy/discard cycles.
     for(let n=0;n<5;n++){
      if(n>0){
       const v=await owner(1,'/commerce'),q=v.body.marketOffers.find(o=>o.itemId===9);
       assert.equal(v.status,200);assert.ok(q);assert.equal(q.canBuy,true);
       const r=await owner(1,'/buy',{expectedRevision:v.body.revision,itemId:9,requestedCount:1,marketShelf:q.shelf,expectedPrice:q.price});
       assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.code,'COMMITTED');
      }
      const start=await schedule(a);
      const r=await owner(1,'/discard',{expectedRevision:start.worldRevision,itemId:9,count:1});
      assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.code,'COMMITTED');
      assert.equal(r.body.details.shopId,101);assert.equal(r.body.details.garbageAdded,2000);
      const end=await schedule(a);assert.equal(end.worldRevision,start.worldRevision+1);assert.equal(end.generation,start.generation+1);
     }
     const before=await schedule(a),actor=(await owner(1,'/commerce')).body;
     const peer0=(await owner(0,'/commerce')).body.shop,peer2=(await owner(2,'/commerce')).body.shop;
     const other=(await owner(0,'/commerce',undefined,1,otherCookie)).body.shop;
     const ledger=await Promise.all(['masters/master-accounts.json','bindings/shop-bindings.json'].map(n=>readFile(join(root,n))));
     assert.equal(actor.shop.id,101);assert.equal(actor.mutationsReviewed,false);assert.equal(actor.sweepMutationReviewed,true);
     assert.equal(actor.shop.garbage,10000);assert.equal(actor.sweep.garbage,10000);assert.equal(actor.sweep.canSweep,true);
     assert.equal(actor.discardOffers.find(o=>o.itemId===9)?.owned??0,0);
     const body={expectedRevision:before.worldRevision,requestedHours:1};
     for(const [payload,status] of [
      [{...body,expectedRevision:before.worldRevision-1},409],
      [{...body,requestedHours:0},400],
      [{...body,requestedHours:1.5},400],
      [{...body,shopId:100},400],
      [{...body,observedAtSeconds:1},400]
     ]){const r=await owner(1,'/sweep',payload);assert.equal(r.status,status,JSON.stringify(r.body));}
     assert.equal((await owner(1,'/sweep',body,0,masterCookies[1])).status,401);
     const cross=await owner(0,'/sweep',{...body,expectedRevision:beforeB.worldRevision},1,ownerCookies[0]);
     assert.equal(cross.status,401,JSON.stringify(cross.body));assert.equal(cross.body.code,'OWNER_SESSION_DENIED');
     sameSchedule(await schedule(a),before);sameSchedule(await schedule(b),beforeB);
     assert.deepEqual((await owner(1,'/commerce')).body.shop,actor.shop);
     const swept=await owner(1,'/sweep',body);
     assert.equal(swept.status,200,JSON.stringify(swept.body));assert.equal(swept.body.code,'COMMITTED');
     const receipt=swept.body.details;
     assert.equal(receipt.shopId,101);assert.equal(receipt.effectiveHours,1);
     // Public HTTP intentionally projects only four reviewed sweep receipt fields.
     // Before/after garbage is asserted against authenticated commerce DTOs.
     assert.deepEqual(receipt,{shopId:101,effectiveHours:1,garbageRemoved:10000,timeSpentSeconds:1320});
     const after=await schedule(a),updated=(await owner(1,'/commerce')).body;
     assert.equal(after.worldRevision,before.worldRevision+1);assert.equal(after.generation,before.generation+1);
     assert.equal(updated.nowSeconds,actor.nowSeconds);
     assert.equal(updated.shop.garbage,0);assert.equal(updated.sweep.garbage,0);
     assert.equal(actor.shop.garbage-updated.shop.garbage,receipt.garbageRemoved);
     assert.equal(updated.shop.money,actor.shop.money);
     assert.equal(updated.discardOffers.find(o=>o.itemId===9)?.owned??0,0);
     assert.equal(updated.marketOffers.find(o=>o.itemId===9)?.marketStock,actor.marketOffers.find(o=>o.itemId===9)?.marketStock);
     assert.deepEqual((await owner(0,'/commerce')).body.shop,peer0);
     assert.deepEqual((await owner(2,'/commerce')).body.shop,peer2);
     assert.deepEqual((await owner(0,'/commerce',undefined,1,otherCookie)).body.shop,other);
     assert.equal((await owner(1,'/sweep',body)).status,409);
     sameSchedule(await schedule(a),after);sameSchedule(await schedule(b),beforeB);
     assert.deepEqual(await Promise.all(['masters/master-accounts.json','bindings/shop-bindings.json'].map(n=>readFile(join(root,n)))),ledger);
     sweptShop=updated.shop;
    }
    if(showcasePairing){
     // Separate new source action; leave the historical D182 sweep pairing intact.
     const readOwner=async(i,street=0,cookie=ownerCookies[i])=>{
      const r=await owner(i,'/commerce',undefined,street,cookie);
      assert.equal(r.status,200,JSON.stringify(r.body));return r.body;
     };
     const before=await schedule(a),actor=await readOwner(1);
     const p0=(await readOwner(0)).shop,p2=(await readOwner(2)).shop,other=(await readOwner(0,1,otherCookie)).shop;
     const ledger=await Promise.all(['masters/master-accounts.json','bindings/shop-bindings.json'].map(n=>readFile(join(root,n))));
     assert.equal(actor.shop.id,101);assert.equal(actor.mutationsReviewed,false);assert.equal(actor.showcaseMutationReviewed,true);
     assert.ok(actor.discardOffers.find(o=>o.itemId===79)?.owned>0);
     const body={expectedRevision:before.worldRevision,shelf:0,itemId:79,per:125,priceOverride:0};
     for(const [payload,status] of [
      [{...body,expectedRevision:before.worldRevision-1},409],
      [{...body,per:201},400],
      [{...body,shelf:7},409],
      [{...body,itemId:63},409],
      [{...body,shopId:100},400],
      [{...body,observedAtSeconds:1},400]
     ]){const r=await owner(1,'/showcase',payload);assert.equal(r.status,status,JSON.stringify(r.body));}
     assert.equal((await owner(2,'/showcase',{...body,itemId:9})).status,409);
     assert.equal((await owner(1,'/showcase',body,0,masterCookies[1])).status,401);
     const cross=await owner(0,'/showcase',{...body,expectedRevision:beforeB.worldRevision},1,ownerCookies[0]);
     assert.equal(cross.status,401,JSON.stringify(cross.body));assert.equal(cross.body.code,'OWNER_SESSION_DENIED');
     sameSchedule(await schedule(a),before);sameSchedule(await schedule(b),beforeB);
     assert.deepEqual((await readOwner(1)).shop,actor.shop);
     for(const [itemId,per,priceOverride,unitPrice] of [[79,125,0,12500],[79,100,12345,12345],[0,100,0,0],[79,100,12345,12345]]){
      const start=await schedule(a),old=await readOwner(1);
      const payload={expectedRevision:start.worldRevision,shelf:0,itemId,per,priceOverride};
      const result=await owner(1,'/showcase',payload);
      assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.code,'COMMITTED');
      const end=await schedule(a),now=await readOwner(1);
      assert.equal(end.worldRevision,start.worldRevision+1);assert.equal(end.generation,start.generation+1);
      assert.deepEqual(result.body.details,{shopId:101,shelf:0,displayedItemId:itemId,unitPrice,timeAfterSeconds:now.shop.time});
      const expectedShowcase=[...old.shop.showcase],expectedPrices=[...old.shop.prices];
      expectedShowcase[0]=itemId;expectedPrices[0]=unitPrice;
      assert.deepEqual(now.shop.showcase,expectedShowcase);assert.deepEqual(now.shop.prices,expectedPrices);
      assert.ok(now.shop.time>=old.shop.time+600);
      assert.equal(now.nowSeconds,old.nowSeconds);assert.equal(now.shop.money,old.shop.money);
      assert.equal(now.shop.garbage,old.shop.garbage);
      assert.equal(now.discardOffers.find(o=>o.itemId===79)?.owned,actor.discardOffers.find(o=>o.itemId===79)?.owned);
      assert.equal(now.discardOffers.find(o=>o.itemId===9)?.owned,1);
      assert.equal(now.marketOffers.find(o=>o.itemId===9)?.marketStock,old.marketOffers.find(o=>o.itemId===9)?.marketStock);
      assert.deepEqual((await readOwner(0)).shop,p0);assert.deepEqual((await readOwner(2)).shop,p2);
      assert.deepEqual((await readOwner(0,1,otherCookie)).shop,other);
      assert.equal((await owner(1,'/showcase',payload)).status,409);
      sameSchedule(await schedule(a),end);sameSchedule(await schedule(b),beforeB);
      listedShop=now.shop;
     }
     assert.deepEqual(await Promise.all(['masters/master-accounts.json','bindings/shop-bindings.json'].map(n=>readFile(join(root,n)))),ledger);
    }
    if(zeroPairing){
     const read63=async(i,street=0,cookie=ownerCookies[i])=>{
      const v=await owner(i,'/commerce',undefined,street,cookie);
      assert.equal(v.status,200,JSON.stringify(v.body));return v.body;
     };
     const held63=v=>v.discardOffers.find(o=>o.itemId===63)?.owned??0;
     const quote63=v=>v.marketOffers.find(o=>o.itemId===63);
     const isolated=await read63(0,1,otherCookie);
     assert.equal(held63(isolated),1);
     for(let i=0;i<3;i++)assert.equal(held63(await read63(i)),1);
     for(const i of [0,1]){
      const start=await schedule(a);
      const d=await owner(i,'/discard',{expectedRevision:start.worldRevision,itemId:63,count:1});
      assert.equal(d.status,200,JSON.stringify(d.body));assert.equal(d.body.code,'COMMITTED');
      assert.equal(d.body.details.shopId,100+i);assert.equal(d.body.details.discardedCount,1);
      assert.equal(d.body.details.stockAfter,0);
      const end=await schedule(a);assert.equal(end.worldRevision,start.worldRevision+1);assert.equal(end.generation,start.generation+1);
     }
     const stocked=await schedule(a),first=await read63(1),q=quote63(first);
     assert.equal(first.buyMutationReviewed,true);assert.equal(first.mutationsReviewed,false);
     assert.equal(held63(await read63(0)),0);assert.equal(held63(first),0);assert.equal(held63(await read63(2)),1);
     assert.ok(q);assert.equal(q.price,0);assert.equal(q.marketStock,2);assert.equal(q.timeSeconds,600);assert.equal(q.canBuy,true);
     assert.equal(quote63(await read63(2)).canBuy,false);
     const input63={expectedRevision:stocked.worldRevision,itemId:63,requestedCount:99,marketShelf:q.shelf,expectedPrice:0};
     for(const [i,payload,status] of [[2,input63,409],[1,{...input63,expectedPrice:1},409],
      [1,{...input63,expectedRevision:stocked.worldRevision-1},409],
      [1,{...input63,shopId:100},400],[1,{...input63,observedAtSeconds:1},400]]){
      const deny=await owner(i,'/buy',payload);assert.equal(deny.status,status,JSON.stringify(deny.body));
     }
     assert.equal((await owner(1,'/buy',input63,0,masterCookies[1])).status,401);
     const cross63=await owner(0,'/buy',{...input63,expectedRevision:beforeB.worldRevision},1,ownerCookies[0]);
     assert.equal(cross63.status,401,JSON.stringify(cross63.body));assert.equal(cross63.body.code,'OWNER_SESSION_DENIED');
     sameSchedule(await schedule(a),stocked);sameSchedule(await schedule(b),beforeB);
     let remaining=2;
     for(const i of [1,0]){
      const start=await schedule(a),actor=await read63(i),offer=quote63(actor);
      const peers=await Promise.all([0,1,2].filter(k=>k!==i).map(async k=>[k,(await read63(k)).shop]));
      assert.equal(held63(actor),0);assert.equal(offer.marketStock,remaining);assert.equal(offer.price,0);
      assert.equal(offer.canBuy,true);assert.equal(offer.timeSeconds,600);
      const request63={...input63,expectedRevision:start.worldRevision,marketShelf:offer.shelf};
      const result=await owner(i,'/buy',request63);
      assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.code,'COMMITTED');
      const receipt=result.body.details;
      assert.equal(receipt.shopId,100+i);assert.equal(receipt.itemId,63);assert.equal(receipt.purchasedCount,1);
      assert.equal(receipt.unitPrice,0);assert.equal(receipt.totalPaid,0);assert.equal(receipt.tax,0);assert.equal(receipt.timeConsumedSeconds,600);
      const end=await schedule(a),updated=await read63(i);
      assert.equal(end.worldRevision,start.worldRevision+1);assert.equal(end.generation,start.generation+1);
      assert.equal(held63(updated),1);assert.equal(updated.shop.money,actor.shop.money);
      remaining--;assert.equal(quote63(updated)?.marketStock??0,remaining);
      for(const [k,shop] of peers)assert.deepEqual((await read63(k)).shop,shop);
      assert.equal((await owner(i,'/buy',request63)).status,409);
      sameSchedule(await schedule(a),end);sameSchedule(await schedule(b),beforeB);
     }
     for(let i=0;i<3;i++)assert.equal(held63(await read63(i)),1);
     assert.deepEqual((await read63(0,1,otherCookie)).shop,isolated.shop);
     sameSchedule(await schedule(b),beforeB);
    }
   }
  }
 }
 const beforeRestart=await Promise.all(streets.map(schedule));
 const masterBytes=await readFile(join(root,'masters','master-accounts.json')),bindingBytes=await readFile(join(root,'bindings','shop-bindings.json'));
 const firstPid=p.pid;await p.close();p=await start('open');
 assert.notEqual(p.pid,firstPid);
 assert.deepEqual(await Promise.all(streets.map(schedule)),beforeRestart);
 assert.deepEqual(await readFile(join(root,'masters','master-accounts.json')),masterBytes);
 assert.deepEqual(await readFile(join(root,'bindings','shop-bindings.json')),bindingBytes);
 for(let i=0;i<3;i++){
  assert.equal((await master(i,'/master')).status,401);assert.equal((await owner(i,'/commerce')).status,401);
  masterCookies[i]=undefined;ownerCookies[i]=undefined;
  const login=await master(i,'/master/login',creds(i));assert.equal(login.status,200);assert.equal(login.body.accountId,ids[i]);masterCookies[i]=login.cookie;
  assert.deepEqual((await master(i,'/shop/reconcile',a)).body,bindings[i]);
  assert.equal((await master(i,'/street/select',a)).body.binding.shopId,100+i);
  const fresh=await owner(i,'/login',{ownerName:'owner'+i,password:'pw_'+i});assert.equal(fresh.status,200,JSON.stringify(fresh.body));ownerCookies[i]=fresh.cookie;
  assert.equal((await owner(i,'/commerce')).body.shop.id,100+i);
 }
 assert.deepEqual((await master(0,'/shop/reconcile',b)).body,rb.body);
 if(wisPairing){
  assert.equal((await owner(0,'/wis/form',undefined,1,otherCookie)).status,401);
  const freshB=await owner(0,'/login',{ownerName:'owner0',password:'pw_0'},1,'');
  assert.equal(freshB.status,200);assert.ok(freshB.cookie);otherCookie=freshB.cookie;
  await expectEmpty(0,1,otherCookie);await expectEmpty(2);
  const beforeA=await schedule(a),beforeB=await schedule(b);
  if(discardPairing){
   const view=await owner(0,'/commerce');assert.equal(view.status,200);assert.equal(view.body.discardMutationReviewed,true);
   assert.equal((await owner(0,'/discard',{expectedRevision:beforeA.worldRevision,itemId:9,count:1})).status,409);
   sameSchedule(await schedule(a),beforeA);sameSchedule(await schedule(b),beforeB);
   if(buyPairing){
    const buyer=await owner(1,'/commerce');assert.equal(buyer.status,200);
    assert.equal(buyer.body.buyMutationReviewed,true);
    if(sweepPairing){
     assert.equal(buyer.body.discardOffers.find(o=>o.itemId===9)?.owned??0,0);
     assert.equal(buyer.body.sweepMutationReviewed,true);assert.equal(buyer.body.mutationsReviewed,false);
     assert.equal(buyer.body.shop.garbage,sweptShop.garbage);assert.equal(buyer.body.shop.money,sweptShop.money);
    }else assert.equal(buyer.body.discardOffers.find(o=>o.itemId===9)?.owned,1);
    if(showcasePairing){
     assert.equal(buyer.body.showcaseMutationReviewed,true);assert.equal(buyer.body.mutationsReviewed,false);
     assert.deepEqual(buyer.body.shop.showcase,listedShop.showcase);assert.deepEqual(buyer.body.shop.prices,listedShop.prices);
     assert.equal(buyer.body.shop.money,listedShop.money);assert.equal(buyer.body.shop.showcase[0],79);assert.equal(buyer.body.shop.prices[0],12345);
    }
    const other=await owner(0,'/commerce',undefined,1,otherCookie);
    assert.equal(other.status,200);assert.equal(other.body.discardOffers.find(o=>o.itemId===9)?.owned??0,0);
    if(zeroPairing){
     for(let i=0;i<3;i++){
      const v=await owner(i,'/commerce');assert.equal(v.status,200);
      assert.equal(v.body.discardOffers.find(o=>o.itemId===63)?.owned,1);
      assert.equal(v.body.marketOffers.find(o=>o.itemId===63)?.marketStock??0,0);
     }
     assert.equal(other.body.discardOffers.find(o=>o.itemId===63)?.owned,1);
    }
    sameSchedule(await schedule(a),beforeA);sameSchedule(await schedule(b),beforeB);
   }
  }
  if(giftPairing){
   const v=await owner(1,'/commerce');assert.equal(v.status,200);assert.equal(v.body.giftMapMutationReviewed,true);
   assert.equal(v.body.mutationsReviewed,false);assert.deepEqual(giftStock(v.body),giftStocks);
   assert.equal(v.body.shop.money,giftShop.money);assert.deepEqual(v.body.shop.showcase,giftShop.showcase);
   sameSchedule(await schedule(a),beforeA);sameSchedule(await schedule(b),beforeB);
  }
  if(giftVariantsPairing){
   for(let i=0;i<3;i++){
    const v=await owner(i,'/commerce');assert.equal(v.status,200);assert.equal(v.body.giftVariantsMutationReviewed,true);
    assert.equal(v.body.mutationsReviewed,false);assert.deepEqual(variantState(v.body),variantViews[i]);
   }
   sameSchedule(await schedule(a),beforeA);sameSchedule(await schedule(b),beforeB);
  }
  const peer=await wisMenu(1);
  assert.equal(peer.status,200,JSON.stringify(peer.body));
  assert.deepEqual(peer.body.details,{shopId:101,mailboxPresent:true,display:{kind:'wis',sender:'owner0',text:'<木> & latest unread'}});
  await expectEmpty(1);
  const own=await wisMenu(0);
  assert.equal(own.status,200,JSON.stringify(own.body));
  assert.deepEqual(own.body.details,{shopId:100,mailboxPresent:true,display:{kind:'wis',sender:'owner0',text:'same numeric id stays in street A'}});
  await expectEmpty(0);
  const cleared=await schedule(a);assert.equal(cleared.worldRevision,beforeA.worldRevision+2);assert.equal(cleared.generation,beforeA.generation+2);
  sameSchedule(await schedule(b),beforeB);
  for(let i=0;i<3;i++)assert.deepEqual((await master(i,'/shop/reconcile',a)).body,bindings[i]);
  assert.deepEqual((await master(0,'/shop/reconcile',b)).body,rb.body);
  assert.deepEqual(await readFile(join(root,'masters','master-accounts.json')),masterBytes);
  assert.deepEqual(await readFile(join(root,'bindings','shop-bindings.json')),bindingBytes);
  if(giftVariantsPairing)t.diagnostic('E_D185_GIFT_VARIANTS_PAIRING: lawful three-owner E admission, native USE1/3/4 and insufficient USE2 denial, exact public receipts and stocks, peer/market isolation, fresh OS restart and WIS, unchanged E ledgers');
  else if(giftPairing)t.diagnostic('E_D184_GIFT_PAIRING: actual E master admission, lawful multi-owner first gift, two vouchers and three original maps, narrow owner authorization and cross-world denial, peer/market isolation, fresh OS restart and WIS consumption, unchanged E ledgers');
  else if(showcasePairing)t.diagnostic('E_D183_SHOWCASE_PAIRING: actual E master admission, lawful initial stock, percentage/fixed listing, removal and relisting, stale/forged/master/cross-world denial, peer/market isolation, fresh OS restart and WIS consumption, unchanged E ledgers');
  else if(sweepPairing)t.diagnostic('E_D182_SWEEP_PAIRING: actual E master admission, lawful positive buy/discard garbage, narrow owner sweep, stale/forged/master/cross-world denial, peer/market isolation, fresh OS restart and WIS consumption, unchanged E ledgers');
  else if(zeroPairing)t.diagnostic('E_D179_ZERO_BUY_PAIRING: actual E master admission, positive predecessor, two lawful zero-price tool discards and clipped repurchases, full-owner denial, target-world session isolation, fresh OS process and WIS consumption, unchanged E ledgers');
  else if(buyPairing)t.diagnostic('E_D178_BUY_DISCARD_WIS_PAIRING: actual E master admission, lawful gift and discard supply, three-owner positive wholesale purchase, target-world session denial, fresh OS process and WIS consumption, unchanged E ledgers');
  else if(discardPairing)t.diagnostic('E_D1771_DISCARD_WIS_PAIRING: actual E master admission, lawful single-owner gift, three same-street owners, narrow authenticated discard, same-id cross-street isolation, fresh OS process and WIS consumption, unchanged E ledgers');
  else t.diagnostic('E_D176_WIS_PAIRING: actual E master admission, D owner sessions, same-id cross-street isolation, unread overwrite and consumption after fresh OS process, unchanged E ledgers');
 }
 await p.close();
 t.diagnostic('E master HTTP, actual distinct loopback socket IPs, D V3 owner HTTP, two worlds, three same-street shops, committed binding/reconciliation and OS restart; controlled native CI, not production TLS or human acceptance');
});
