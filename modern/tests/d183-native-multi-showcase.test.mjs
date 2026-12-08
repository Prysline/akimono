import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,realpath,rm,readFile,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {independentPeriodDiskDigest,PERIOD_DISK_DIRECTORY} from '../src/r4-independent-period-disk-store.mjs';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld,startManagedReservedAccountServerV3} from '../scripts/dev-local-account.mjs';

test('D183 V3 native multi-owner source showcase, WIS preservation and signed reload',{timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-showcase-v3-')));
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
  const headers={'user-agent':'D183 controlled owner '+i,...(cookies[i]?{cookie:cookies[i]}:{}),...(body===undefined?{}:{origin:h.origin,'content-type':'application/json'}),...extra};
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
 await admit(1);await login(1);
 const wis=await call(0,'/wis/send',{expectedRevision:schedule().worldRevision,command:{kind:'send-wis',recipientId:101,message:'pending across showcase'}});
 assert.equal(wis.status,200,JSON.stringify(wis.json));
 const a=await saved(),actor=a.world.shops.find(s=>s.id===101),view=await call(1,'/commerce');
 assert.ok(actor.item[78]>0,'lawfully registered owner gift');assert.equal(view.json.shop.id,101);
 assert.equal(view.json.mutationsReviewed,false);assert.equal(view.json.showcaseMutationReviewed,true);
 const body={expectedRevision:a.world.revision,shelf:0,itemId:79,per:125,priceOverride:0};
 for(const [payload,headers,status] of [
  [{...body,expectedRevision:body.expectedRevision-1},{},409],
  [{...body,per:201},{},400],
  [{...body,shelf:7},{},409],
  [{...body,itemId:63},{},409],
  [{...body,itemId:9},{},409],
  [{...body,shopId:100},{},400],
  [{...body,observedAtSeconds:1},{},400],
  [body,{cookie:''},401],
  [body,{origin:'https://invalid.example'},403]
 ]){const x=await call(1,'/showcase',payload,headers);assert.equal(x.status,status,JSON.stringify(x.json));}
 assert.deepEqual(await saved(),a);
 async function edit(fields,expectedPrice){
  const before=await saved(),old=before.world.shops.find(s=>s.id===101);
  const request={expectedRevision:before.world.revision,shelf:0,...fields};
  const r=await call(1,'/showcase',request);assert.equal(r.status,200,JSON.stringify(r.json));
  const z=await saved(),cmd=z.proof.commands.at(-1),next=z.world.shops.find(s=>s.id===101);
  assert.equal(z.generation,before.generation+1);assert.equal(z.world.revision,before.world.revision+1);
  assert.equal(z.world.nowSeconds,before.world.nowSeconds);
  assert.deepEqual(cmd,{kind:'edit-showcase',...request,shopId:101,observedAtSeconds:cmd.observedAtSeconds});
  assert.ok(cmd.observedAtSeconds>=before.world.nowSeconds);
  const showcase=[...old.showcase],price=[...old.price];
  showcase[0]=expectedPrice?fields.itemId:0;price[0]=expectedPrice;
  assert.deepEqual(next,{...old,showcase,price,time:Math.max(old.time,cmd.observedAtSeconds-259200)+600,lastlogin:cmd.observedAtSeconds});
  assert.equal(r.json.details.shopId,101);assert.equal(r.json.details.displayedItemId,showcase[0]);assert.equal(r.json.details.unitPrice,expectedPrice);
  assert.deepEqual(z.world.shops.filter(s=>s.id!==101),before.world.shops.filter(s=>s.id!==101));
  assert.deepEqual(z.world.market,before.world.market);
  const {disk:oldDisk,...oldPeriod}=before.world.period,{disk:newDisk,...newPeriod}=z.world.period;
  assert.deepEqual(newPeriod,oldPeriod);assert.deepEqual(newDisk.subdata,oldDisk.subdata);
  assert.equal(newDisk.live['play.cgi'].mtime,cmd.observedAtSeconds);
  assert.equal(newDisk.live['lasttime.cgi'].mtime,before.world.nowSeconds);
  assert.ok(newDisk.live['log0.cgi'].bytes.startsWith(cmd.observedAtSeconds+'\t0\t101\t'));
  const first=newDisk.live['log0.cgi'].bytes.split('\n')[0];
  assert.ok(first.endsWith(expectedPrice?'陳列在展示架1上了。':'從展示架1下架了。'),first);
  const dir=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(z.world));
  for(const name of ['play.cgi','lasttime.cgi','log0.cgi']){
    assert.equal(await readFile(join(dir,name),'utf8'),newDisk.live[name].bytes);
    assert.equal(Math.floor((await stat(join(dir,name))).mtimeMs/1000),newDisk.live[name].mtime);
  }
  await checkFile(z,101,'<SPAN>owner0</SPAN> > <b>pending across showcase</b>');
  assert.equal((await call(1,'/showcase',request)).status,409);
  assert.deepEqual(await saved(),z);return z;
 }
 await edit({itemId:79,per:125,priceOverride:0},12500);
 await edit({itemId:79,per:100,priceOverride:12345},12345);
 const final=await edit({itemId:0,per:100,priceOverride:0},0);
 await h.close();h=await start(startManagedReservedAccountServerV3);
 assert.deepEqual(await saved(),final);await login(1);
 const consumed=await call(1,'/wis/menu',{expectedRevision:schedule().worldRevision});
 assert.equal(consumed.status,200,JSON.stringify(consumed.json));assert.equal(consumed.json.details.display.text,'pending across showcase');
});
