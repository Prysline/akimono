import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,readdir,readFile,writeFile,realpath} from 'node:fs/promises';
import {join} from 'node:path';
import * as runtime from '../../scripts/dev-local-account.mjs';
import {createReservedStreetInitializer} from '../../src/platform/reserved-street-initializer.mjs';
import {createFileShopBindingStore} from '../../src/platform/file-shop-binding-store.mjs';
import {createPlatformOwnerBindingResolver} from '../../src/platform/owner-binding-resolver.mjs';
import {createManagedRegistrationCoordinator} from '../../src/platform/managed-registration-coordinator.mjs';

// CI-only cross-process test. Neither runtime is modified or re-signed.
// The shared directory is disposable and never a production save.
const phase=process.env.E_PIN_TEST_PHASE;
// Historical D108 remains the default; the additional exact D111 seed/recover
// job must explicitly assert the versioned factory instead.
const seedFactory=process.env.E_PIN_TEST_SEED_FACTORY??'legacy';
assert.ok(['legacy','versioned'].includes(seedFactory));
const expectedSeedFactoryType=seedFactory==='legacy'?'undefined':'function';
assert.ok(['seed','reject','recover'].includes(phase));
assert.ok(process.env.E_PIN_TEST_ROOT);
const root=await realpath(process.env.E_PIN_TEST_ROOT);
const metadataDirectory=join(root,'streets'),bindingDirectory=join(root,'bindings'),worldRoot=join(root,'worlds');
const proofPath=join(root,'test-proof.json');
const admin={},request=Object.freeze({}),selection={operatingStreetId:'street-a'};
const settingsVersionId='standard-street-source-v1';
const body={expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'test_pw',confirmation:'test_pw'};

async function snapshot(dir){
 const out={};
 for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const p=join(dir,entry.name);
  out[entry.name]=entry.isDirectory()?await snapshot(p):await readFile(p);
 }
 return out;
}
const snapshotAll=()=>Promise.all([metadataDirectory,bindingDirectory,worldRoot].map(snapshot));
function composition(mode,runtimePin){
 const store=createFileShopBindingStore({directory:bindingDirectory,mode});
 let service,coordinator;
 try{
  service=createReservedStreetInitializer({authorizeAdministrator:c=>c===admin,
   metadataDirectory,metadataMode:mode,worldRoot,runtimePin,managedRegistration:{
    authorizeIntent:args=>coordinator.authorizeIntent(args),
    readClientContext:r=>{assert.equal(r,request);return {ip:'127.0.0.1',userAgent:'controlled runtime-pin comparison',mobile:false};}
   }});
  const resolver=createPlatformOwnerBindingResolver({intentStore:store,readActiveStreet:service.readActiveStreet,
   readMasterIdentity:r=>r===request?{accountId:'account-pin-test'}:null});
  coordinator=createManagedRegistrationCoordinator({intentStore:store,resolveScope:resolver.resolveScope,
   readPublisher:scope=>service.readManagedRegistrationPort(scope)});
  return {service,coordinator,close(){service.close();store.close()}};
 }catch(error){service?.close();store.close();throw error}
}

test('E managed runtime pin compatibility: '+phase,{timeout:240000},async()=>{
 const actualPin=await runtime.getAccountWorldRuntimePin();
 if(phase==='seed'){
  assert.equal(typeof runtime.startManagedReservedAccountServerV1,expectedSeedFactoryType);
  for(const dir of [metadataDirectory,bindingDirectory,worldRoot])await mkdir(dir,{mode:0o700});
  const c=composition('create',actualPin);
  let h;
  try{
   await c.service.openStreet(admin,{...selection,settingsVersionId});
   h=await c.service.serveVerifiedStreet(admin,selection);
   const active=await c.service.activateStreet(admin,selection);
   const binding=await c.coordinator.register({request,selection,body});
   assert.equal(binding.state,'committed');
   assert.equal(binding.receipt.shopId,100);
   assert.equal(binding.receipt.generation,2);
   assert.equal(binding.receipt.revision,2);
   const schedule=c.service.readVerifiedLiveSchedule(admin,selection);
   assert.equal(schedule.generation,2);assert.equal(schedule.worldRevision,2);
   await h.close();h=null;
   assert.deepEqual(await c.service.readVerifiedStoppedSchedule(admin,selection),schedule);
   // Only controlled test evidence, not a new authority or a deployment pin.
   await writeFile(proofPath,JSON.stringify({pin:actualPin,active,binding,schedule}),{flag:'wx',mode:0o600});
  }finally{try{await h?.close()}finally{c.close()}}
  return;
 }
 const proof=JSON.parse(await readFile(proofPath,'utf8'));
 const before=await snapshotAll();
 if(phase==='reject'){
  assert.equal(typeof runtime.startManagedReservedAccountServerV1,'function');
  assert.notEqual(actualPin.sourceFingerprint,proof.pin.sourceFingerprint);
  // Test both the historical deployment pin and the new runtime's own pin.
  // Neither may silently adopt an existing authenticated old generation.
  for(const [pin,expected] of [[proof.pin,/ACCOUNT_WORLD_SOURCE_PIN_MISMATCH/],[actualPin,{code:'ACCOUNT_RECOVERY_REQUIRED'}]]){
   const c=composition('open',pin);
   let h;
   try{
    assert.equal(c.service.readActiveStreet(selection.operatingStreetId).state,'active');
    await assert.rejects(async()=>{h=await c.service.serveVerifiedStreet(admin,selection)},expected);
    assert.deepEqual(c.service.planDueStreets(admin).blocked,[{...selection,worldId:proof.binding.worldId,reason:'SOURCE_SCHEDULE_UNAVAILABLE'}]);
    assert.deepEqual(await c.service.openStreet(admin,{...selection,settingsVersionId}),proof.active);
   }finally{try{await h?.close()}finally{c.close()}}
   assert.deepEqual(await snapshotAll(),before);
  }
  return;
 }
 assert.deepEqual(actualPin,proof.pin);
 assert.equal(typeof runtime.startManagedReservedAccountServerV1,expectedSeedFactoryType);
 const c=composition('open',actualPin);
 let h;
 try{
  h=await c.service.serveVerifiedStreet(admin,selection);
  assert.equal(h.receipt.generation,2);
  assert.deepEqual(c.service.readVerifiedLiveSchedule(admin,selection),proof.schedule);
  assert.deepEqual(await c.service.activateStreet(admin,selection),proof.active);
  assert.deepEqual(await c.coordinator.reconcile({request,selection}),proof.binding);
  assert.deepEqual(await c.coordinator.register({request,selection,body}),proof.binding);
  assert.deepEqual(c.service.readVerifiedLiveSchedule(admin,selection),proof.schedule);
  await h.close();h=null;
  assert.deepEqual(await c.service.readVerifiedStoppedSchedule(admin,selection),proof.schedule);
 }finally{try{await h?.close()}finally{c.close()}}
 assert.deepEqual(await snapshotAll(),before);
});
