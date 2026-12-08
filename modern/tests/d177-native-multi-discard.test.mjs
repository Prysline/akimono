import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,realpath,rm,readFile,stat,readdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {independentPeriodDiskDigest,PERIOD_DISK_DIRECTORY} from '../src/r4-independent-period-disk-store.mjs';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld,startManagedReservedAccountServerV2,startManagedReservedAccountServerV3} from '../scripts/dev-local-account.mjs';

test('D177 V3 native multi-owner discard through source stock cap, WIS preservation and signed reload',{timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-discard-v3-')));
 const handles=[];
 t.after(async()=>{for(const h of handles)await h.close();await rm(root,{recursive:true,force:true});});
 const worldId='b0ed6849-e110-4cbb-9c63-09ae326adb77',directory=join(root,'street-a');
 const runtimePin=await getAccountWorldRuntimePin(),reservation={directory,worldId,runtimePin};
 const scope={operatingStreetId:'street-a',worldId,ruleModuleId:'standard-street'},context={},lease={};
 const platformRegistration={operatingStreetId:scope.operatingStreetId,settingsVersionId:'standard-street-source-v1',authorizeIntent:({context:c})=>c===context};
 const platformTime={authorizeLease:({context:c,lease:l,scope:s})=>c===context&&l===lease&&s.operatingStreetId===scope.operatingStreetId&&s.worldId===worldId&&s.ruleModuleId===scope.ruleModuleId};
 const options={...reservation,platformRegistration,platformTime};
 await prepareReservedAccountWorld({...reservation,initialize:true});
 const start=async factory=>{const h=await factory(options);handles.push(h);return h;};
 let h=await start(startManagedReservedAccountServerV3);
 const schedule=()=>h.readCommittedSchedule({worldId,ruleModuleId:scope.ruleModuleId});
 const cookies=['',''];
 async function call(i,path,body,extra={}){
  const headers={'user-agent':'D177 controlled owner '+i,...(cookies[i]?{cookie:cookies[i]}:{}),...(body===undefined?{}:{origin:h.origin,'content-type':'application/json'}),...extra};
  const response=await fetch(h.origin+'/api/account'+path,{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:JSON.stringify(body)})});
  const cookie=response.headers.get('set-cookie');if(cookie)cookies[i]=cookie.includes('Max-Age=0')?'':cookie.split(';')[0];
  const json=await response.json();assert.equal(response.headers.get('cache-control'),'no-store');
  for(const privateKey of ['ownerCredentials','careerProof','checkpointAuth','subdataName','period'])assert.equal(Object.hasOwn(json,privateKey),false,privateKey);
  return {status:response.status,json};
 }
 async function login(i){const x=await call(i,'/login',{ownerName:'owner'+i,password:'pw_'+i});assert.equal(x.status,200,JSON.stringify(x.json));}
 async function admit(i){
  const args={context,intent:{...scope,accountId:'account-owner-'+i,settingsVersionId:'standard-street-source-v1',operationId:'22222222-2222-4222-8222-22222222222'+i},
   request:{client:{ip:'192.0.2.'+(10+i),userAgent:'controlled trusted supervisor',mobile:false}},
   body:{expectedRevision:schedule().worldRevision,ownerName:'owner'+i,shopName:'source shop '+i,icon:3,password:'pw_'+i,confirmation:'pw_'+i}};
  const result=await h.registerPlatformOwner(args);assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.receipt.shopId,100+i);assert.equal(result.receipt.reloadVerified,true);
  return {args,receipt:result.receipt};
 }
 async function saved(){
  const slots=await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(directory,n),'utf8'))));
  const newest=slots.sort((a,b)=>b.generation-a.generation)[0];
  assert.equal(newest.format,'akimono.local-world-save.v2');assert.match(newest.checkpointAuth,/^[a-f0-9]{64}$/);
  return {generation:newest.generation,world:JSON.parse(newest.world),proof:JSON.parse(newest.careerProof)};
 }
 function filePath(s,id){return join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(s.world),'subdata',id+'-wis.cgi');}
 async function checkFile(s,id,bytes){
  const row=s.world.period.disk.subdata[id+'-wis.cgi'];
  assert.equal(row.bytes,bytes);assert.equal(await readFile(filePath(s,id),'utf8'),bytes);
  assert.equal(Math.floor((await stat(filePath(s,id))).mtimeMs/1000),row.mtime);
 }
 await admit(0);await login(0);
 // Acquire #9 through the existing lawful gift route before opening store 2.
 const gift=await call(0,'/gift',{expectedRevision:schedule().worldRevision,itemId:79,useId:0,requestedCount:1});
 assert.equal(gift.status,200,JSON.stringify(gift.json));
 assert.equal((await saved()).world.shops[0].item[8],1);
 await admit(1);await login(1);
 const view=await call(1,'/commerce');
 assert.equal(view.json.shop.id,101);assert.equal(view.json.mutationsReviewed,false);assert.equal(view.json.discardMutationReviewed,true);
 const wis=await call(0,'/wis/send',{expectedRevision:schedule().worldRevision,command:{kind:'send-wis',recipientId:101,message:'pending across discard'}});
 assert.equal(wis.status,200,JSON.stringify(wis.json));
 const pending=await saved();await checkFile(pending,101,'<SPAN>owner0</SPAN> > <b>pending across discard</b>');
 const rev=schedule().worldRevision;
 for(const [owner,body,headers,status] of [
  [1,{expectedRevision:rev-1,itemId:63,count:1},{},409],
  [1,{expectedRevision:rev,itemId:63,count:1,shopId:100},{},400],
  [1,{expectedRevision:rev,itemId:63,count:1,observedAtSeconds:1},{},400],
  [1,{expectedRevision:rev,itemId:63,count:1},{cookie:''},401],
  [1,{expectedRevision:rev,itemId:63,count:1},{origin:'https://invalid.example'},403],
  [1,{expectedRevision:rev,itemId:9,count:1},{},409]
 ]){const x=await call(owner,'/discard',body,headers);assert.equal(x.status,status,JSON.stringify(x.json));}
 assert.deepEqual(await saved(),pending);
 async function discard(owner,itemId,requested,price,limit){
  const a=await saved(),i=itemId-1,actor=a.world.shops.find(s=>s.id===100+owner);
  const count=Math.min(actor.item[i],requested);assert.ok(count>0);
  const x=await call(owner,'/discard',{expectedRevision:a.world.revision,itemId,count:requested});
  assert.equal(x.status,200,JSON.stringify(x.json));assert.equal(x.json.code,'COMMITTED');
  const b=await saved(),next=b.world.shops.find(s=>s.id===actor.id),cmd=b.proof.commands.at(-1);
  assert.equal(b.generation,a.generation+1);assert.equal(b.world.revision,a.world.revision+1);
  assert.equal(b.world.nowSeconds,a.world.nowSeconds);
  assert.equal(cmd.kind,'discard-item');assert.equal(cmd.shopId,actor.id);assert.equal(cmd.expectedRevision,a.world.revision);
  assert.ok(cmd.observedAtSeconds>=a.world.nowSeconds);assert.equal(next.lastlogin,cmd.observedAtSeconds);
  const item=[...actor.item];item[i]-=count;
  assert.deepEqual(next,{...actor,item,trush:actor.trush+Math.trunc(price*count/5),lastlogin:cmd.observedAtSeconds});
  assert.deepEqual(b.world.shops.filter(s=>s.id!==actor.id),a.world.shops.filter(s=>s.id!==actor.id));
  const total=b.world.shops.reduce((n,s)=>n+s.item[i],0);
  const cap=limit<0?-limit:Math.trunc(limit*b.world.shops.length);
  assert.equal(b.world.market.wholesale[i],Math.max(0,Math.min(a.world.market.wholesale[i]+count,cap-total)));
  assert.equal(x.json.details.shopId,actor.id);assert.equal(x.json.details.discardedCount,count);
  assert.equal(x.json.details.stockAfter,item[i]);assert.equal(x.json.details.garbageAdded,Math.trunc(price*count/5));
  assert.equal(x.json.details.timeSpentSeconds,0);
  const d=b.world.period.disk,dir=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(b.world));
  assert.equal(d.live['play.cgi'].mtime,cmd.observedAtSeconds);
  assert.equal(d.live['lasttime.cgi'].mtime,a.world.nowSeconds);
  assert.ok(d.live['log0.cgi'].bytes.startsWith(cmd.observedAtSeconds+'\t0\t'+actor.id+'\t'));
  for(const name of ['play.cgi','log0.cgi','lasttime.cgi']){
   assert.equal(await readFile(join(dir,name),'utf8'),d.live[name].bytes);
   assert.equal(Math.floor((await stat(join(dir,name))).mtimeMs/1000),d.live[name].mtime);
  }
  assert.deepEqual(d.subdata,a.world.period.disk.subdata);
  await checkFile(b,101,'<SPAN>owner0</SPAN> > <b>pending across discard</b>');
  const {disk:oldDisk,...oldPeriod}=a.world.period,{disk:newDisk,...newPeriod}=b.world.period;
  assert.deepEqual(newPeriod,oldPeriod);
  return b;
 }
 await discard(1,63,99,0,1); // other owner still holds one of the street-wide cap
 await discard(1,79,1,10000,0); // positive garbage, zero wholesale limit
 const final=await discard(0,9,99,10000,3);
 await h.close();h=await start(startManagedReservedAccountServerV3);
 assert.deepEqual(await saved(),final);
 await login(0);await login(1);
 const consumed=await call(1,'/wis/menu',{expectedRevision:schedule().worldRevision});
 assert.equal(consumed.status,200,JSON.stringify(consumed.json));
 assert.equal(consumed.json.details.display.text,'pending across discard');
 assert.equal((await call(1,'/commerce')).json.shop.id,101);
});
