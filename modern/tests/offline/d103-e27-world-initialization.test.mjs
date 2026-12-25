import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld,readReservedAccountWorldSchedule} from '../../scripts/dev-local-account.mjs';

test('D103 exact E2.7 durable coordinator initializes two actual D worlds and resumes pending receipt',{timeout:240000},async t=>{
 const checkout=process.env.AKIMONO_E27_CHECKOUT;
 assert.ok(checkout,'exact E2.7 checkout required; never skip');
 const load=name=>import(pathToFileURL(join(checkout,'modern/src/platform',name)).href);
 const [{createPlatformRegistry},{createFileStreetIntentStore},{createStreetInitializationCoordinator},{createDueStreetPlanner}]=await Promise.all(
  ['registry.mjs','file-street-intent-store.mjs','street-initialization.mjs','due-street-planner.mjs'].map(load));
 const root=await mkdtemp(join(tmpdir(),'akimono-d103-e27-'));
 const metadata=join(root,'metadata'),worlds=join(root,'worlds');
 await mkdir(metadata,{mode:0o700});await mkdir(worlds,{mode:0o700});
 let store;
 t.after(async()=>{store?.close();await rm(root,{recursive:true,force:true});});
 const admin={},registry=createPlatformRegistry({authorizeAdministrator:x=>x===admin});
 const a={operatingStreetId:'street-a',settingsVersionId:'standard-street-source-v1',worldId:'11111111-1111-4111-8111-111111111111'};
 const b={...a,operatingStreetId:'street-b',worldId:'22222222-2222-4222-8222-222222222222'};
 const pin=await getAccountWorldRuntimePin();
 // Test-only trusted namespace map; production adapter belongs to E.
 // Both ports invoke the real D authority; no fixture world or clock.
 const names=new Map([[a.operatingStreetId,join(worlds,'a')],[b.operatingStreetId,join(worlds,'b')]]);
 let writes=0,interrupt=true;
 const input=(identity,initialize)=>{
  assert.equal(identity.settingsVersionId,pin.settingsVersionId);assert.equal(identity.ruleModuleId,pin.ruleModuleId);
  const directory=names.get(identity.operatingStreetId);assert.ok(directory);
  return {directory,worldId:identity.worldId,runtimePin:pin,initialize};
 };
 const worldAdapter={
  async inspect(identity){
   const result=await prepareReservedAccountWorld(input(identity,false));
   return result===null?{state:'absent'}:{...result,operatingStreetId:identity.operatingStreetId,state:'committed'};
  },
  async initialize(identity){
   writes++;
   await prepareReservedAccountWorld(input(identity,true));
   if(interrupt){interrupt=false;throw Error('test-only interruption after D commit before E receipt');}
  }
 };
 const coordinator=()=>createStreetInitializationCoordinator({registry,intentStore:store,worldAdapter});
 store=createFileStreetIntentStore({directory:metadata,mode:'create'});
 await assert.rejects(coordinator().prepare({},a),{code:'PLATFORM_ADMIN_REQUIRED'});
 assert.equal(writes,0);assert.deepEqual(await readdir(worlds),[]);
 await assert.rejects(coordinator().prepare(admin,a),/test-only interruption/);
 assert.equal(writes,1);
 assert.equal(store.listIntents()[0].state,'pending');
 const slot=join(names.get(a.operatingStreetId),'world-b.json'),before=await readFile(slot);
 const wire=JSON.parse(JSON.parse(before).world);
 assert.equal(wire.worldId,a.worldId);assert.deepEqual(wire.shops,[]);assert.ok(wire.market);
 store.close();store=undefined;
 store=createFileStreetIntentStore({directory:metadata,mode:'open'});
 const verified=await coordinator().prepare(admin,a);
 assert.deepEqual(verified,{state:'initialization-verified',receipt:{...a,ruleModuleId:'standard-street',generation:1,revision:1}});
 assert.equal(writes,1);assert.deepEqual(await readFile(slot),before);
 assert.deepEqual(await coordinator().prepare(admin,a),verified);assert.equal(writes,1);
 const other=await coordinator().prepare(admin,b);
 assert.equal(other.receipt.worldId,b.worldId);assert.equal(writes,2);
 const second=join(names.get(b.operatingStreetId),'world-b.json'),secondBytes=await readFile(second);
 assert.equal(JSON.parse(JSON.parse(secondBytes).world).worldId,b.worldId);
 assert.deepEqual(await readFile(slot),before);
 const aSchedule=await readReservedAccountWorldSchedule(input({...a,ruleModuleId:pin.ruleModuleId},false));
 const bSchedule=await readReservedAccountWorldSchedule(input({...b,ruleModuleId:pin.ruleModuleId},false));
 assert.equal(aSchedule.worldId,a.worldId);assert.equal(aSchedule.generation,1);assert.equal(aSchedule.worldRevision,1);
 assert.equal(aSchedule.nextSourceCheckAtSeconds,wire.nowSeconds+301);
 assert.equal(aSchedule.settledCount,0);assert.equal(aSchedule.lastSettledBoundarySeconds,null);
 assert.equal(bSchedule.worldId,b.worldId);
 const schedules=new Map([[a.worldId,aSchedule],[b.worldId,bSchedule]]);
 const rows=[a,b].map(x=>({operatingStreetId:x.operatingStreetId,worldId:x.worldId,
  ruleModuleId:pin.ruleModuleId,state:'active',lifecycleRevision:1}));
 // Active rows here are planner inputs only, not platform activation.
 let observed=aSchedule.nextSourceCheckAtSeconds-1;
 const planner=createDueStreetPlanner({readStreets:()=>rows,readSchedule:s=>schedules.get(s.worldId),clock:()=>observed});
 assert.ok(planner.plan().deferred.some(s=>s.worldId===a.worldId));
 observed++;
 assert.ok(planner.plan().due.some(s=>s.worldId===a.worldId&&s.expectedWorldRevision===1&&s.expectedGeneration===1));
 assert.deepEqual(await readFile(slot),before);assert.deepEqual(await readFile(second),secondBytes);
 const meta=await readFile(join(metadata,'street-intents.json'));
 await assert.rejects(coordinator().prepare(admin,{...a,worldId:b.worldId}),{code:'STREET_INTENT_CONFLICT'});
 assert.equal(writes,2);assert.deepEqual(await readFile(join(metadata,'street-intents.json')),meta);
 await writeFile(slot,'{"damaged":true}\n');
 const damaged=await readFile(slot);
 await assert.rejects(coordinator().prepare(admin,a),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 await assert.rejects(readReservedAccountWorldSchedule(input({...a,ruleModuleId:pin.ruleModuleId},false)),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.equal(writes,2);assert.deepEqual(await readFile(slot),damaged);
 assert.deepEqual(await readFile(second),secondBytes);
 assert.deepEqual(await readFile(join(metadata,'street-intents.json')),meta);
});
