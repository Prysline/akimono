import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlatformRegistry} from '../src/platform/registry.mjs';
import {createStreetInitializationCoordinator} from '../src/platform/street-initialization.mjs';

const admin=Object.freeze({});
const registry=()=>createPlatformRegistry({authorizeAdministrator:context=>context===admin});
const a=Object.freeze({operatingStreetId:'street-a',settingsVersionId:'standard-street-source-v1',worldId:'11111111-1111-4111-8111-111111111111'});
const b=Object.freeze({...a,operatingStreetId:'street-b',worldId:'22222222-2222-4222-8222-222222222222'});
const fail=code=>{throw Object.assign(Error(code),{code})};
const equalIdentity=(a,b)=>['operatingStreetId','settingsVersionId','ruleModuleId','worldId'].every(k=>a[k]===b[k]);
// Controlled adapter only: memory retained across coordinator instances is NOT durable disk or a game world.
function fixture(){
 const rows=new Map(),worlds=new Map(),leases=new Map(),calls=[];
 const faults={};
 const store={
  async withStreetLease(id,action){
   const before=leases.get(id)??Promise.resolve();
   let release;const mine=new Promise(resolve=>{release=resolve});
   leases.set(id,mine);
   await before;
   try{return await action()}finally{release();if(leases.get(id)===mine)leases.delete(id)}
  },
  async reserve(identity){
   if(faults.reserve)fail('INTENT_WRITE_FAILED');
   const existing=rows.get(identity.operatingStreetId);
   if(existing){if(!equalIdentity(existing,identity))fail('INTENT_CONFLICT');return existing}
   if([...rows.values()].some(row=>row.worldId===identity.worldId))fail('WORLD_ALREADY_RESERVED');
   const row={...identity,state:'pending',receipt:null};rows.set(identity.operatingStreetId,row);return row;
  },
  async complete(identity,receipt){
   const row=rows.get(identity.operatingStreetId);
   assert.equal(row.state,'pending');assert.ok(equalIdentity(identity,row));
   if(faults.complete==='before')fail('INTENT_COMPLETE_UNCERTAIN');
   const next={...row,state:'verified',receipt};rows.set(identity.operatingStreetId,next);
   if(faults.complete==='after')fail('INTENT_COMPLETE_UNCERTAIN');
   return next;
  }
 };
 const adapter={
  async inspect(identity){
   calls.push(['inspect',identity.operatingStreetId]);
   return faults.inspect??worlds.get(identity.operatingStreetId)??{state:'absent'};
  },
  async initialize(identity){
   calls.push(['initialize',identity.operatingStreetId]);
   assert.equal(rows.get(identity.operatingStreetId)?.state,'pending');
   assert.ok(!worlds.has(identity.operatingStreetId),'must never initialize an existing world');
   if(faults.initialize==='before')fail('INITIALIZE_UNCERTAIN');
   worlds.set(identity.operatingStreetId,{...identity,state:'committed',generation:1,revision:1,reloadVerified:true});
   if(faults.initialize==='after')fail('INITIALIZE_UNCERTAIN');
  }
 };
 return {rows,worlds,calls,faults,store,adapter,make:()=>createStreetInitializationCoordinator({registry:registry(),intentStore:store,worldAdapter:adapter})};
}
const initCount=(f,id)=>f.calls.filter(([action,street])=>action==='initialize'&&street===id).length;
test('E2 controlled adapter: two independently initialized intents, retry never duplicates initialization',async()=>{
 const f=fixture(),c=f.make();
 const results=await Promise.all([c.prepare(admin,a),c.prepare(admin,b)]);
 assert.notEqual(results[0].receipt.worldId,results[1].receipt.worldId);
 assert.equal(results[0].receipt.settingsVersionId,results[1].receipt.settingsVersionId);
 assert.equal(results[0].state,'initialization-verified');
 assert.deepEqual(await f.make().prepare(admin,a),results[0]);
 assert.equal(initCount(f,'street-a'),1);assert.equal(initCount(f,'street-b'),1);
 assert.throws(()=>{results[0].receipt.worldId=b.worldId},TypeError);
});
test('E2 controlled adapter: parallel same-street calls serialize, not double create',async()=>{
 const f=fixture();
 const [x,y]=await Promise.all([f.make().prepare(admin,a),f.make().prepare(admin,a)]);
 assert.deepEqual(x,y);assert.equal(initCount(f,'street-a'),1);
});
test('E2 controlled adapter: no privilege and failed durable reservation cause no world work',async()=>{
 const f=fixture();
 await assert.rejects(f.make().prepare({role:'admin'},a),{code:'PLATFORM_ADMIN_REQUIRED'});
 f.faults.reserve=true;
 await assert.rejects(f.make().prepare(admin,a),{code:'INTENT_WRITE_FAILED'});
 assert.deepEqual(f.calls,[]);assert.equal(f.rows.size,0);
});
test('E2 controlled adapter: lost initialization result reconciles without issuing twice',async()=>{
 const f=fixture();f.faults.initialize='after';
 await assert.rejects(f.make().prepare(admin,a),{code:'INITIALIZE_UNCERTAIN'});
 assert.equal(f.rows.get('street-a').state,'pending');
 f.faults.initialize=null;
 assert.equal((await f.make().prepare(admin,a)).state,'initialization-verified');
 assert.equal(initCount(f,'street-a'),1);
});
test('E2 controlled adapter: precommit failure retries only after fresh absence is proven',async()=>{
 const f=fixture();f.faults.initialize='before';
 await assert.rejects(f.make().prepare(admin,a),{code:'INITIALIZE_UNCERTAIN'});
 assert.equal(f.worlds.size,0);
 f.faults.initialize=null;
 await f.make().prepare(admin,a);
 assert.equal(initCount(f,'street-a'),2);assert.equal(f.worlds.size,1);
});
test('E2 controlled adapter: both lost metadata completion outcomes reconcile',async()=>{
 for(const phase of ['before','after']){
  const f=fixture();f.faults.complete=phase;
  await assert.rejects(f.make().prepare(admin,a),{code:'INTENT_COMPLETE_UNCERTAIN'});
  f.faults.complete=null;
  const result=await f.make().prepare(admin,a);
  assert.equal(result.state,'initialization-verified');
  assert.equal(initCount(f,'street-a'),1);
 }
});
test('E2 controlled adapter: reject wrong world or version, unverified reload and recovery states',async()=>{
 for(const observed of [
  {...a,worldId:b.worldId,ruleModuleId:'standard-street',state:'committed',generation:1,revision:1,reloadVerified:true},
  {...a,settingsVersionId:'wrong',ruleModuleId:'standard-street',state:'committed',generation:1,revision:1,reloadVerified:true},
  {...a,ruleModuleId:'standard-street',state:'committed',generation:1,revision:1,reloadVerified:false},
  {state:'recovery-required'}, {state:'uncertain'}, {state:'unknown'}
 ]){
  const f=fixture();f.faults.inspect=observed;
  await assert.rejects(f.make().prepare(admin,a));
  assert.equal(f.rows.get('street-a').state,'pending');
  assert.equal(initCount(f,'street-a'),0);
 }
});
test('E2 controlled adapter: store rejects duplicate world or changed reservation across coordinator restart',async()=>{
 const f=fixture();await f.make().prepare(admin,a);
 await assert.rejects(f.make().prepare(admin,{...b,worldId:a.worldId}),{code:'WORLD_ALREADY_RESERVED'});
 await assert.rejects(f.make().prepare(admin,{...a,worldId:b.worldId}),{code:'INTENT_CONFLICT'});
 assert.equal(initCount(f,'street-a'),1);assert.equal(initCount(f,'street-b'),0);
});
test('E2 controlled adapter: verified receipt cannot be recreated or silently replaced',async()=>{
 const f=fixture();await f.make().prepare(admin,a);
 const prior=f.worlds.get('street-a');
 f.worlds.set('street-a',{...prior,generation:2,revision:2});
 await assert.rejects(f.make().prepare(admin,a),{code:'STREET_RECEIPT_MISMATCH'});
 f.worlds.delete('street-a');
 await assert.rejects(f.make().prepare(admin,a),{code:'WORLD_RECOVERY_REQUIRED'});
 assert.equal(initCount(f,'street-a'),1);
});
test('E2 controlled adapter: failed durable reservation does not poison same coordinator',async()=>{
 const f=fixture(),c=f.make();f.faults.reserve=true;
 await assert.rejects(c.prepare(admin,a),{code:'INTENT_WRITE_FAILED'});
 f.faults.reserve=false;
 const result=await c.prepare(admin,{...a,worldId:b.worldId});
 assert.equal(result.receipt.worldId,b.worldId);
 assert.equal(initCount(f,'street-a'),1);
});

test('E2.4 authorization: revoked while waiting for lease cannot reserve or inspect',async()=>{
 const f=fixture();let allowed=true,enter,release;
 const started=new Promise(r=>{enter=r}),gate=new Promise(r=>{release=r});
 const store={...f.store,async withStreetLease(id,action){enter();await gate;return f.store.withStreetLease(id,action)}};
 const c=createStreetInitializationCoordinator({registry:createPlatformRegistry({authorizeAdministrator:x=>x===admin&&allowed}),intentStore:store,worldAdapter:f.adapter});
 const pending=c.prepare(admin,a);await started;allowed=false;release();
 await assert.rejects(pending,{code:'PLATFORM_ADMIN_REQUIRED'});
 assert.equal(f.rows.size,0);assert.deepEqual(f.calls,[]);
});
test('E2.4 authorization: revoked during durable intent recheck cannot initialize',async()=>{
 const f=fixture();let allowed=true,reserves=0;
 const store={...f.store,async reserve(identity){const row=await f.store.reserve(identity);if(++reserves===2)allowed=false;return row}};
 const c=createStreetInitializationCoordinator({registry:createPlatformRegistry({authorizeAdministrator:x=>x===admin&&allowed}),intentStore:store,worldAdapter:f.adapter});
 await assert.rejects(c.prepare(admin,a),{code:'PLATFORM_ADMIN_REQUIRED'});
 assert.equal(f.rows.get('street-a').state,'pending');assert.equal(initCount(f,'street-a'),0);assert.equal(f.worlds.size,0);
 allowed=true;await c.prepare(admin,a);assert.equal(initCount(f,'street-a'),1);
});
test('E2.4 authorization: revoked during receipt recheck cannot complete and authorized retry reconciles',async()=>{
 const f=fixture();let allowed=true,reserves=0;
 f.faults.initialize='after';
 await assert.rejects(f.make().prepare(admin,a),{code:'INITIALIZE_UNCERTAIN'});
 f.faults.initialize=null;
 const store={...f.store,async reserve(identity){const row=await f.store.reserve(identity);if(++reserves===2)allowed=false;return row}};
 const c=createStreetInitializationCoordinator({registry:createPlatformRegistry({authorizeAdministrator:x=>x===admin&&allowed}),intentStore:store,worldAdapter:f.adapter});
 await assert.rejects(c.prepare(admin,a),{code:'PLATFORM_ADMIN_REQUIRED'});
 assert.equal(f.rows.get('street-a').state,'pending');assert.equal(initCount(f,'street-a'),1);
 allowed=true;assert.equal((await c.prepare(admin,a)).state,'initialization-verified');assert.equal(initCount(f,'street-a'),1);
});
