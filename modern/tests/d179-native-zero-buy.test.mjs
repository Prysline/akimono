import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,realpath,rm,readFile,stat,readdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {independentPeriodDiskDigest,PERIOD_DISK_DIRECTORY} from '../src/r4-independent-period-disk-store.mjs';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld,startManagedReservedAccountServerV2,startManagedReservedAccountServerV3} from '../scripts/dev-local-account.mjs';

test('D179 V3 native multi-owner zero-price three-owner wholesale, WIS preservation and signed reload',{timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-zero-v3-')));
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
 const cookies=['','',''];
 async function call(i,path,body,extra={}){
  const headers={'user-agent':'D179 controlled owner '+i,...(cookies[i]?{cookie:cookies[i]}:{}),...(body===undefined?{}:{origin:h.origin,'content-type':'application/json'}),...extra};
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
 for(let i=0;i<3;i++){await admit(i);await login(i);}
 const initial=await saved();
 assert.deepEqual(initial.world.shops.map(s=>s.item[62]),[1,1,1]);
 const wis=await call(0,'/wis/send',{expectedRevision:schedule().worldRevision,command:{kind:'send-wis',recipientId:101,message:'zero price preserves WIS'}});
 assert.equal(wis.status,200,JSON.stringify(wis.json));
 for(const i of [0,1]){
  const d=await call(i,'/discard',{expectedRevision:schedule().worldRevision,itemId:63,count:1});
  assert.equal(d.status,200,JSON.stringify(d.json));
 }
 const stocked=await saved();
 assert.deepEqual(stocked.world.shops.map(s=>s.item[62]),[0,0,1]);
 assert.equal(stocked.world.market.wholesale[62],2,'street cap uses three stores, not one');
 const q=(await call(1,'/commerce')).json.marketOffers.find(o=>o.itemId===63);
 assert.equal(q.price,0);assert.equal(q.marketStock,2);assert.equal(q.canBuy,true);
 const full=(await call(2,'/commerce')).json.marketOffers.find(o=>o.itemId===63);
 assert.equal(full.canBuy,false);
 const body={expectedRevision:stocked.world.revision,itemId:63,requestedCount:99,marketShelf:q.shelf,expectedPrice:0};
 for(const [owner,payload,status] of [[2,body,409],[1,{...body,expectedPrice:1},409],[1,{...body,shopId:100},400],[1,{...body,observedAtSeconds:1},400]]){
  const x=await call(owner,'/buy',payload);assert.equal(x.status,status,JSON.stringify(x.json));
 }
 assert.deepEqual(await saved(),stocked);
 for(const owner of [1,0]){
  const a=await saved(),actor=a.world.shops[owner],offer=(await call(owner,'/commerce')).json.marketOffers.find(o=>o.itemId===63);
  assert.equal(offer.canBuy,true);assert.equal(offer.price,0);assert.equal(offer.timeSeconds,600);
  const x=await call(owner,'/buy',{expectedRevision:a.world.revision,itemId:63,requestedCount:99,marketShelf:offer.shelf,expectedPrice:0});
  assert.equal(x.status,200,JSON.stringify(x.json));assert.equal(x.json.details.purchasedCount,1);
  assert.equal(x.json.details.totalPaid,0);assert.equal(x.json.details.tax,0);assert.equal(x.json.details.timeConsumedSeconds,600);
  const z=await saved(),next=z.world.shops[owner],cmd=z.proof.commands.at(-1);
  assert.equal(z.generation,a.generation+1);assert.equal(z.world.revision,a.world.revision+1);
  assert.equal(z.world.nowSeconds,a.world.nowSeconds);
  assert.equal(cmd.shopId,100+owner);assert.equal(cmd.expectedPrice,0);
  const item=[...actor.item];item[62]=1;
  assert.deepEqual(next,{...actor,item,lastlogin:cmd.observedAtSeconds,time:Math.max(actor.time,cmd.observedAtSeconds-259200)+600});
  assert.deepEqual(z.world.shops.filter(s=>s.id!==next.id),a.world.shops.filter(s=>s.id!==next.id));
  assert.equal(z.world.market.wholesale[62],a.world.market.wholesale[62]-1);
  assert.deepEqual(z.world.period.disk.subdata,a.world.period.disk.subdata);
  assert.ok(z.world.period.disk.live['log0.cgi'].bytes.startsWith(cmd.observedAtSeconds+'\t0\t'+next.id+'\t'));
  await checkFile(z,101,'<SPAN>owner0</SPAN> > <b>zero price preserves WIS</b>');
 }
 const final=await saved();assert.deepEqual(final.world.shops.map(s=>s.item[62]),[1,1,1]);
 assert.equal(final.world.market.wholesale[62],0);
 await h.close();h=await start(startManagedReservedAccountServerV3);
 assert.deepEqual(await saved(),final);
 await login(1);
 const consumed=await call(1,'/wis/menu',{expectedRevision:schedule().worldRevision});
 assert.equal(consumed.status,200,JSON.stringify(consumed.json));
 assert.equal(consumed.json.details.display.text,'zero price preserves WIS');
});
