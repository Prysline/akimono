/** Server-private E/D103 integration. No activation, HTTP, session or asset authority. */
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {prepareReservedAccountWorld} from '../../scripts/dev-local-account.mjs';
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
 return Object.freeze({prepare:coordinator.prepare,openStreet,listOpeningIntents,close:intentStore.close});
}
