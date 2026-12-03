/** Server-private E/D103 integration. No activation, HTTP, session or asset authority. */
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import * as accountRuntime from '../../scripts/dev-local-account.mjs';
const {prepareReservedAccountWorld}=accountRuntime;
import {createPlatformRegistry} from './registry.mjs';
import {createFileStreetIntentStore} from './file-street-intent-store.mjs';
import {createStreetInitializationCoordinator} from './street-initialization.mjs';

const fail=code=>{throw Object.assign(new Error(code),{code})};
const version='standard-street-source-v1',rule='standard-street';
const keys=['settingsVersionId','ruleModuleId','sourceFingerprint','interpreter'];
const exact=(o,ks)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===ks.length&&ks.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d&&d.enumerable&&Object.hasOwn(d,'value')});
function privateDirectory(dir){
 if(typeof dir!=='string'||!path.isAbsolute(dir)||path.resolve(dir)!==dir)fail('PLATFORM_PRIVATE_DIRECTORY_REQUIRED');
 const st=fs.lstatSync(dir);
 if(!st.isDirectory()||st.isSymbolicLink()||fs.realpathSync(dir)!==dir||
    (process.platform!=='win32'&&(st.mode&0o077)!==0))fail('PLATFORM_PRIVATE_DIRECTORY_REQUIRED');
 return st;
}
const within=(a,b)=>a===b||a.startsWith(b.endsWith(path.sep)?b:b+path.sep);

// All constructor arguments are trusted deployment configuration. In particular,
// the pin is supplied from a reviewed fixed settings release, not auto-adopted
// from the running code on every request or selected by the client.
export function createReservedStreetInitializer({authorizeAdministrator,metadataDirectory,metadataMode,worldRoot,runtimePin}={}){
 if(!exact(runtimePin,keys)||runtimePin.settingsVersionId!==version||runtimePin.ruleModuleId!==rule||
    typeof runtimePin.sourceFingerprint!=='string'||!/^[a-f0-9]{64}$/.test(runtimePin.sourceFingerprint)||
    typeof runtimePin.interpreter!=='string'||!runtimePin.interpreter)fail('PLATFORM_WORLD_RUNTIME_PIN_REQUIRED');
 const pin=Object.freeze({...runtimePin});
 const rootStat=privateDirectory(worldRoot);
 privateDirectory(metadataDirectory);
 if(within(worldRoot,metadataDirectory)||within(metadataDirectory,worldRoot))fail('PLATFORM_NAMESPACES_OVERLAP');
 const registry=createPlatformRegistry({authorizeAdministrator});
 const intentStore=createFileStreetIntentStore({directory:metadataDirectory,mode:metadataMode});
 function checkRoot(){
  const current=privateDirectory(worldRoot);
  if(current.dev!==rootStat.dev||current.ino!==rootStat.ino)fail('PLATFORM_WORLD_NAMESPACE_CHANGED');
 }
 async function operate(identity,initialize){
  checkRoot();
  // The coordinator validates the identity and reserves it durably before
  // calling this port. A client cannot specify a directory, source or clock.
  const directory=path.join(worldRoot,identity.operatingStreetId);
  const result=await prepareReservedAccountWorld({directory,worldId:identity.worldId,runtimePin:pin,initialize});
  checkRoot();
  if(result===null){
   if(initialize)fail('WORLD_INITIALIZATION_NOT_VERIFIED');
   return Object.freeze({state:'absent'});
  }
  if(!exact(result,['worldId','ruleModuleId','settingsVersionId','generation','revision','reloadVerified'])||
     result.worldId!==identity.worldId||result.ruleModuleId!==identity.ruleModuleId||
     result.settingsVersionId!==identity.settingsVersionId||result.reloadVerified!==true)
   fail('WORLD_INITIALIZATION_NOT_VERIFIED');
  // This is the unopened-world initialization phase only. Never adopt an
  // already operated world as a fresh opening or change an old intent receipt.
  if(result.generation!==1||result.revision!==1)fail('WORLD_INITIALIZATION_PHASE_ENDED');
  return Object.freeze({...result,operatingStreetId:identity.operatingStreetId,state:'committed'});
 }
 const coordinator=createStreetInitializationCoordinator({registry,intentStore,worldAdapter:Object.freeze({
  inspect:identity=>operate(identity,false),initialize:identity=>operate(identity,true)
 })});
 // Administrator-facing server-private entry: the browser must never choose
 // a World ID. Reserve under the same durable street lease, then let the
 // existing coordinator acquire its lease and independently revalidate.
 // The reservation is immutable, so a concurrent retry in the gap reuses it.
 async function openStreet(context,request){
  if(!exact(request,['operatingStreetId','settingsVersionId']))fail('INVALID_STREET_OPEN_REQUEST');
  const {operatingStreetId,settingsVersionId}=request;
  const proposal={operatingStreetId,settingsVersionId,worldId:randomUUID()};
  registry.validateStreetRequest(context,proposal);
  const identity=await intentStore.withStreetLease(operatingStreetId,()=>{
   const candidate=registry.validateStreetRequest(context,proposal);
   const prior=intentStore.listIntents().find(row=>row.operatingStreetId===operatingStreetId);
   const chosen=prior?registry.validateStreetRequest(context,{operatingStreetId,settingsVersionId,worldId:prior.worldId}):candidate;
   return intentStore.reserve(chosen);
  });
  // The existing coordinator owns the real inspect/initialize/reconcile
  // sequence and repeats authorization after waiting for its lease.
  return coordinator.prepare(context,{operatingStreetId,settingsVersionId,worldId:identity.worldId});
 }
 function listOpeningIntents(context){
  // Use the existing synchronous trusted administrator gate; no world,
  // credential, filesystem path or runtime pin is returned.
  registry.listStreets(context);
  return intentStore.listIntents();
 }
 const serving=new Map();
 // This remains a trusted server-private capability. The exact D103.1
 // initialization build does not have the separately reviewed launch export.
 async function serveVerifiedStreet(context,request){
  registry.listStreets(context);
  if(!exact(request,['operatingStreetId']))fail('INVALID_STREET_SERVE_REQUEST');
  if(typeof accountRuntime.startReservedAccountServer!=='function')fail('D_RESERVED_SERVER_UNAVAILABLE');
  const id=request.operatingStreetId;
  return intentStore.withStreetLease(id,async()=>{
   registry.listStreets(context);
   const row=intentStore.listIntents().find(r=>r.operatingStreetId===id);
   if(row?.state!=='verified')fail('STREET_INITIALIZATION_REQUIRED');
   if(serving.has(id))fail('PLATFORM_STREET_ALREADY_SERVING');
   checkRoot();
   const opened=await accountRuntime.startReservedAccountServer({directory:path.join(worldRoot,id),
     worldId:row.worldId,runtimePin:pin});
   serving.set(id,opened);
   let stopping;
   const close=()=>{
    if(!stopping)stopping=(async()=>{
     await opened.close();
     if(serving.get(id)===opened)serving.delete(id);
    })();
    return stopping;
   };
   try{
    checkRoot();
    registry.listStreets(context);
    // Startup awaited D. Recheck the actual durable intent before exposing
    // its live handle. Another healthy street may have committed meanwhile;
    // compare this row rather than freezing the entire catalog revision.
    const current=intentStore.listIntents().find(r=>r.operatingStreetId===id);
    if(!current||JSON.stringify(current)!==JSON.stringify(row))fail('STREET_INTENT_CONFLICT');
    const receipt=opened.receipt;
    if(!exact(receipt,['worldId','ruleModuleId','settingsVersionId','generation','revision','reloadVerified'])||
       receipt.worldId!==row.worldId||receipt.ruleModuleId!==row.ruleModuleId||
       receipt.settingsVersionId!==row.settingsVersionId||receipt.reloadVerified!==true||
       !Number.isSafeInteger(receipt.generation)||receipt.generation<row.receipt.generation||
       !Number.isSafeInteger(receipt.revision)||receipt.revision<row.receipt.revision||
       !/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(opened.origin))fail('WORLD_SERVING_NOT_VERIFIED');
    return Object.freeze({operatingStreetId:id,origin:opened.origin,receipt,close});
   }catch(error){
    // Failed close retains the live handle and prevents a second launch or
    // metadata shutdown. No false success or unsafe lock removal.
    await close();
    throw error;
   }
  });
 }

 // D105 authenticates the stopped world under its own lock. This is only
 // an observation, not activation or permission to execute a source Turn.
 async function readVerifiedStoppedSchedule(context,request){
  registry.listStreets(context);
  if(!exact(request,['operatingStreetId']))fail('INVALID_STREET_SCHEDULE_REQUEST');
  if(typeof accountRuntime.readReservedAccountWorldSchedule!=='function')fail('D_COMMITTED_SCHEDULE_UNAVAILABLE');
  const id=request.operatingStreetId;
  return intentStore.withStreetLease(id,async()=>{
   registry.listStreets(context);
   const row=intentStore.listIntents().find(r=>r.operatingStreetId===id);
   if(row?.state!=='verified')fail('STREET_INITIALIZATION_REQUIRED');
   if(serving.has(id))fail('PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED');
   checkRoot();
   const v=await accountRuntime.readReservedAccountWorldSchedule({directory:path.join(worldRoot,id),worldId:row.worldId,runtimePin:pin});
   checkRoot();registry.listStreets(context);
   const current=intentStore.listIntents().find(r=>r.operatingStreetId===id);
   if(!current||JSON.stringify(current)!==JSON.stringify(row))fail('STREET_INTENT_CONFLICT');
   if(!exact(v,['worldId','ruleModuleId','worldRevision','generation','nextSourceCheckAtSeconds','nextSettlementAtSeconds','settledCount','lastSettledBoundarySeconds','state'])||
      v.worldId!==row.worldId||v.ruleModuleId!==row.ruleModuleId||v.state!=='verified'||
      !Number.isSafeInteger(v.generation)||v.generation<row.receipt.generation||
      !Number.isSafeInteger(v.worldRevision)||v.worldRevision<row.receipt.revision||
      !Number.isSafeInteger(v.nextSourceCheckAtSeconds)||v.nextSourceCheckAtSeconds<0||
      !Number.isSafeInteger(v.nextSettlementAtSeconds)||v.nextSettlementAtSeconds<0||
      !Number.isSafeInteger(v.settledCount)||v.settledCount<0||
      (v.settledCount===0?v.lastSettledBoundarySeconds!==null:
       !Number.isSafeInteger(v.lastSettledBoundarySeconds)||v.lastSettledBoundarySeconds<0||
       v.nextSettlementAtSeconds<=v.lastSettledBoundarySeconds))fail('D_COMMITTED_SCHEDULE_UNVERIFIED');
   return Object.freeze({...v});
  });
 }
 function close(){
  if(serving.size)fail('PLATFORM_STREETS_SERVING');
  intentStore.close();
 }
 return Object.freeze({prepare:coordinator.prepare,openStreet,listOpeningIntents,serveVerifiedStreet,readVerifiedStoppedSchedule,close});
}
