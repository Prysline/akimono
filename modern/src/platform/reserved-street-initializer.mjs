/** Server-private E/D103 integration. No activation, HTTP, session or asset authority. */
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import * as accountRuntime from '../../scripts/dev-local-account.mjs';
const {prepareReservedAccountWorld}=accountRuntime;
import {createPlatformRegistry} from './registry.mjs';
import {createFileStreetIntentStore} from './file-street-intent-store.mjs';
import {createStreetInitializationCoordinator} from './street-initialization.mjs';
import {createDueStreetPlanner} from './due-street-planner.mjs';
import {isStreetRulePair} from './street-rule-profiles.mjs';

const fail=code=>{throw Object.assign(new Error(code),{code})};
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
// Prefer D111's explicit server-private versioned capability. The only
// legacy managed compatibility path is the exact reviewed D108 entrypoint.
// A legacy factory from any other revision may ignore platformRegistration;
// never fall back to it. The D startup independently verifies runtimePin.
const d108ManagedEntrypointBlob='15075739bc555c6670cd680eef817a46d5521394';
function requireManagedFactory(){
 if(typeof accountRuntime.readReservedAccountWorldSchedule!=='function')
  fail('D_MANAGED_SERVER_UNAVAILABLE');
 if(typeof accountRuntime.startManagedReservedAccountServerV1==='function')
  return accountRuntime.startManagedReservedAccountServerV1;
 const bytes=fs.readFileSync(new URL('../../scripts/dev-local-account.mjs',import.meta.url));
 const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(blob!==d108ManagedEntrypointBlob||typeof accountRuntime.startReservedAccountServer!=='function')
  fail('D_MANAGED_SERVER_UNAVAILABLE');
 return accountRuntime.startReservedAccountServer;
}

// All constructor arguments are trusted deployment configuration. In particular,
// the pin is supplied from a reviewed fixed settings release, not auto-adopted
// from the running code on every request or selected by the client.
export function createReservedStreetInitializer({authorizeAdministrator,metadataDirectory,metadataMode,worldRoot,runtimePin,managedRegistration=null,enableManagedTime=false,enableManagedMultiOwnerLifecycle=false,reportFault=()=>{},commonStore=null}={}){
 if(commonStore!==null&&!enableManagedMultiOwnerLifecycle)fail('PLATFORM_MANAGED_MULTI_OWNER_REQUIRED');
 if(typeof enableManagedTime!=='boolean'||(enableManagedTime&&managedRegistration===null))fail('PLATFORM_MANAGED_TIME_REQUIRED');
 if(typeof enableManagedMultiOwnerLifecycle!=='boolean'||(enableManagedMultiOwnerLifecycle&&!enableManagedTime))
  fail('PLATFORM_MANAGED_MULTI_OWNER_REQUIRED');
 if(enableManagedMultiOwnerLifecycle&&typeof accountRuntime.startManagedReservedAccountServerV3!=='function')
  fail('D_MANAGED_MULTI_OWNER_UNAVAILABLE');
 if(enableManagedTime&&!enableManagedMultiOwnerLifecycle&&typeof accountRuntime.startManagedReservedAccountServerV2!=='function')fail('D_MANAGED_TIME_UNAVAILABLE');
 if(managedRegistration!==null&&(!exact(managedRegistration,['authorizeIntent','readClientContext'])||
    typeof managedRegistration.authorizeIntent!=='function'||typeof managedRegistration.readClientContext!=='function'))fail('PLATFORM_MANAGED_REGISTRATION_REQUIRED');
 const managed=managedRegistration===null?null:Object.freeze({...managedRegistration});
 // One pin, or one for each street rule this platform runs. A street whose
 // rule has no pin here can neither be opened nor served.
 const pins=new Map();
 for(const p of Array.isArray(runtimePin)?runtimePin:[runtimePin]){
  if(!exact(p,keys)||!isStreetRulePair(p.ruleModuleId,p.settingsVersionId)||pins.has(p.ruleModuleId)||
     typeof p.sourceFingerprint!=='string'||!/^[a-f0-9]{64}$/.test(p.sourceFingerprint)||
     typeof p.interpreter!=='string'||!p.interpreter)fail('PLATFORM_WORLD_RUNTIME_PIN_REQUIRED');
  pins.set(p.ruleModuleId,Object.freeze({...p}));
 }
 if(!pins.size)fail('PLATFORM_WORLD_RUNTIME_PIN_REQUIRED');
 const pinOf=ruleModuleId=>pins.get(ruleModuleId)??fail('PLATFORM_WORLD_RUNTIME_PIN_REQUIRED');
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
  const result=await prepareReservedAccountWorld({directory,worldId:identity.worldId,runtimePin:pinOf(identity.ruleModuleId),initialize});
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
  pinOf(registry.validateStreetRequest(context,proposal).ruleModuleId);
  const identity=await intentStore.withStreetLease(operatingStreetId,()=>{
   const candidate=registry.validateStreetRequest(context,proposal);
   const prior=intentStore.listIntents().find(row=>row.operatingStreetId===operatingStreetId);
   const chosen=prior?registry.validateStreetRequest(context,{operatingStreetId,settingsVersionId,worldId:prior.worldId}):candidate;
   return intentStore.reserve(chosen);
  });
  if(identity.state==='active'){
   registry.listStreets(context);
   const current=verifiedRow(operatingStreetId);
   if(current.state!=='active'||JSON.stringify(current)!==JSON.stringify(identity))fail('STREET_INTENT_CONFLICT');
   return activeResult(current);
  }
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
 const serving=new Map(),livePorts=new Map(),timeLeases=new Map(),starting=new Set(),closingStates=new Map(),observedFaults=new Map();
 // A typed D fence is an observation of the existing authority, not E's
 // own persistence or recovery decision. Keep it until this handle closes.
 function observeDLiveFault(id,live,error){
  reportFault(id,error);
  if(livePorts.get(id)!==live)return;
  if(error?.code==='ACCOUNT_PUBLICATION_UNCERTAIN')observedFaults.set(id,'publication-uncertain');
  if(error?.code==='ACCOUNT_RECOVERY_REQUIRED'&&!observedFaults.has(id))observedFaults.set(id,'recovery-required');
 }
 // What one street may do with the files all streets share. Its own code is
 // fixed here; the other streets are those open for play at this moment.
 const streetCode=id=>id.replaceAll('-','_');
 function commonPort(id){
  const streets=()=>intentStore.listIntents().filter(row=>row.state==='active').flatMap(row=>{
   const live=livePorts.get(row.operatingStreetId);
   if(!live)return [];
   try{return [{code:streetCode(row.operatingStreetId),label:row.operatingStreetId,shops:live.opened.readShopNames()}]}
   catch(error){if(row.operatingStreetId===id)throw error;return []}
  });
  return Object.freeze({streetCode:streetCode(id),label:id,streets,read:name=>commonStore.read(name),write:(name,file)=>commonStore.write(name,file),replace:changes=>commonStore.replace(changes)});
 }
 // This remains a trusted server-private capability. The exact D103.1
 // initialization build does not have the separately reviewed launch export.
 async function serveVerifiedStreet(context,request){
  registry.listStreets(context);
  if(!exact(request,['operatingStreetId']))fail('INVALID_STREET_SERVE_REQUEST');
  // V3 is an explicit trusted composition option only; never infer it
  // from export presence, request data, or silently fall back to V2.
  const factory=enableManagedMultiOwnerLifecycle?accountRuntime.startManagedReservedAccountServerV3:
   enableManagedTime?accountRuntime.startManagedReservedAccountServerV2:managed===null?accountRuntime.startReservedAccountServer:requireManagedFactory();
  if(typeof factory!=='function')fail('D_RESERVED_SERVER_UNAVAILABLE');
  const id=request.operatingStreetId;
  return intentStore.withStreetLease(id,async()=>{
   registry.listStreets(context);
   const row=intentStore.listIntents().find(r=>r.operatingStreetId===id);
   if(!row||!['verified','active'].includes(row.state))fail('STREET_INITIALIZATION_REQUIRED');
   if(row.state==='active'&&managed===null)fail('PLATFORM_MANAGED_REGISTRATION_REQUIRED');
   if(serving.has(id))fail('PLATFORM_STREET_ALREADY_SERVING');
   checkRoot();
   // Each V2 handle receives its own synchronous lease authorizer. It
   // accepts only the ephemeral ticket installed while E holds the street lease.
   const authorizeLease=({context:caller,lease,scope}={})=>{
    const ticket=timeLeases.get(id);
    if(!ticket||ticket.context!==caller||ticket.lease!==lease||ticket.opened!==serving.get(id)||
       livePorts.get(id)?.opened!==ticket.opened||!exact(scope,['operatingStreetId','worldId','ruleModuleId','expectedRevision','expectedGeneration'])||
       Object.keys(ticket.scope).some(k=>ticket.scope[k]!==scope[k]))return false;
    registry.listStreets(caller);
    const current=verifiedRow(id);
    return current.state==='active'&&JSON.stringify(current)===ticket.row;
   };
   let opened;
   starting.add(id);
   try{opened=await factory({directory:path.join(worldRoot,id),worldId:row.worldId,runtimePin:pinOf(row.ruleModuleId),
     ...(managed===null?{}:{platformRegistration:Object.freeze({operatingStreetId:id,
       settingsVersionId:row.settingsVersionId,authorizeIntent:managed.authorizeIntent})}),
     ...(enableManagedTime?{platformTime:{authorizeLease}}:{}),
     ...(commonStore===null?{}:{platformCommon:commonPort(id)})});
   }finally{starting.delete(id)}
   serving.set(id,opened);
   let stopping;
   const close=()=>{
    if(!stopping)stopping=(async()=>{
     // Revoke E access to private ports before waiting for D to drain.
     livePorts.delete(id);
     closingStates.set(id,'closing');
     try{await opened.close()}catch(error){closingStates.set(id,'close-uncertain');throw error}
     if(serving.get(id)===opened)serving.delete(id);
     closingStates.delete(id);observedFaults.delete(id);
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
    if(managed!==null&&['readCommittedSchedule','inspectPlatformRegistration','registerPlatformOwner'].some(k=>typeof opened[k]!=='function'))
     fail('D_MANAGED_SERVER_PORTS_UNAVAILABLE');
    if(enableManagedTime&&typeof opened.submitPlatformSourceTime!=='function')fail('D_MANAGED_TIME_UNAVAILABLE');
    function requireLive(){
     if(livePorts.get(id)?.opened!==opened)fail('PLATFORM_LIVE_PORT_REVOKED');
     const current=verifiedRow(id);
     if(current.state!=='active'||!sameInitial(current,row))fail('STREET_NOT_ACTIVE');
    }
    // Do not publish private ports in the externally usable serving handle.
    livePorts.set(id,Object.freeze({opened,
     handleOwnerRequest:managed===null||typeof opened.handlePlatformOwnerRequest!=='function'?null:async ({req,res,entry})=>{
      requireLive();const live=livePorts.get(id);
      return opened.handlePlatformOwnerRequest({req,res,entry:Object.freeze({...entry,
       readShopId:()=>{requireLive();return entry.readShopId()},
       observeFault:error=>observeDLiveFault(id,live,error)})});
     },
     registration:managed===null?null:Object.freeze({
      inspectPlatformRegistration:args=>{
       requireLive();const live=livePorts.get(id);
       try{return opened.inspectPlatformRegistration(args)}
       catch(error){observeDLiveFault(id,live,error);throw error}
      },
      registerPlatformOwner:async ({context,intent,request,body}={})=>{
       requireLive();
       // The server composition derives the trusted client context. A browser
       // cannot select an IP via registration body or a supplied request.client.
       const client=managed.readClientContext(request);
       const live=livePorts.get(id);
       try{return await opened.registerPlatformOwner({context,intent,request:{client},body})}
       catch(error){observeDLiveFault(id,live,error);throw error}
      }
     })}));
    return Object.freeze({operatingStreetId:id,origin:opened.origin,receipt,close});
   }catch(error){
    // Failed close retains the live handle and prevents a second launch or
    // metadata shutdown. No false success or unsafe lock removal.
    await close();
    throw error;
   }
  });
 }

 const identityKeys=['operatingStreetId','settingsVersionId','ruleModuleId','worldId'];
 const identityOf=row=>Object.freeze(Object.fromEntries(identityKeys.map(k=>[k,row[k]])));
 const sameInitial=(a,b)=>identityKeys.every(k=>a[k]===b[k])&&JSON.stringify(a.receipt)===JSON.stringify(b.receipt);
 const activeResult=row=>Object.freeze({state:'active',receipt:row.receipt,activationReceipt:row.activationReceipt,lifecycleRevision:row.lifecycleRevision});
 // First explicit activation is a durable E metadata CAS only after the
 // exact managed D process has proved its original committed initialization.
 // Running, verified, and active are deliberately distinct.
 async function activateStreet(context,request){
  registry.listStreets(context);
  if(!exact(request,['operatingStreetId']))fail('INVALID_STREET_ACTIVATION_REQUEST');
  const id=request.operatingStreetId;
  return intentStore.withStreetLease(id,()=>{
   registry.listStreets(context);
   const row=verifiedRow(id),live=livePorts.get(id);
   if(!live?.registration||typeof live.opened.readCommittedSchedule!=='function')fail('D_MANAGED_SERVER_PORTS_UNAVAILABLE');
   // Activation also reads the actual signed D authority. Use the same
   // observation/fault fence as schedule planning and source-time execution.
   const v=readVerifiedLiveSchedule(context,{operatingStreetId:id});
   registry.listStreets(context);
   if(livePorts.get(id)!==live||JSON.stringify(verifiedRow(id))!==JSON.stringify(row))fail('STREET_INTENT_CONFLICT');
   const identity=identityOf(row);
   const activated=intentStore.activate(identity,{...identity,generation:v.generation,revision:v.worldRevision});
   return activeResult(activated);
  });
 }
 // Administrator observation for F. Durable lifecycle is not runtime
 // attachment. No D origin, receipt, token, path or independent game state.
 function listStreetRuntimeStatus(context){
  registry.listStreets(context);checkRoot();
  return Object.freeze(intentStore.listIntents().map(row=>{
   const id=row.operatingStreetId,live=livePorts.get(id);
   const runtimeState=closingStates.get(id)??(starting.has(id)?'starting':live?(observedFaults.get(id)??'serving'):serving.has(id)?'unverified':'not-attached');
   return Object.freeze({operatingStreetId:id,state:row.state,
    lifecycleRevision:row.lifecycleRevision??null,runtimeState,
    sourceTimeAvailable:row.state==='active'&&runtimeState==='serving'&&enableManagedTime&&typeof live?.opened.submitPlatformSourceTime==='function'});
  }));
 }
 // Server-private catalog reads, not a user authentication API. A persisted
 // active row can be stopped; operation execution still requires a live D port.
 function readActiveStreet(id){
  if(typeof id!=='string'||!/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(id))fail('INVALID_OPERATING_STREET_ID');
  checkRoot();
  const row=intentStore.listIntents().find(r=>r.operatingStreetId===id);
  return row?.state==='active'?Object.freeze({...identityOf(row),state:'active',lifecycleRevision:row.lifecycleRevision}):null;
 }
 function listActiveStreets(context){
  registry.listStreets(context);checkRoot();
  return Object.freeze(intentStore.listIntents().filter(r=>r.state==='active').map(r=>Object.freeze({
   operatingStreetId:r.operatingStreetId,worldId:r.worldId,ruleModuleId:r.ruleModuleId,state:'active',lifecycleRevision:r.lifecycleRevision
  })));
 }
 // Read-only actual live scheduling projection. This wall-clock observation
 // never advances game time; D must independently recheck its source gate
 // and CAS at any future execution. Stopped active rows are blocked.
 function planDueStreets(context){
  registry.listStreets(context);
  const planner=createDueStreetPlanner({clock:()=>Math.floor(Date.now()/1000),
   readStreets:()=>listActiveStreets(context),
   readSchedule:st=>readVerifiedLiveSchedule(context,{operatingStreetId:st.operatingStreetId})});
  return planner.plan();
 }
 function checkedSchedule(row,v){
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
 }
 function verifiedRow(id){
  checkRoot();
  const row=intentStore.listIntents().find(r=>r.operatingStreetId===id);
  if(!row||!['verified','active'].includes(row.state))fail('STREET_INITIALIZATION_REQUIRED');
  return row;
 }
 // Trusted E coordinator port only; the coordinator separately authenticates
 // current master/active lifecycle scope and authorizes every durable intent.
 function readManagedRegistrationPort(scope){
  if(!exact(scope,['accountId','operatingStreetId','worldId','ruleModuleId','settingsVersionId','state','lifecycleRevision'])||
     scope.state!=='active'||!Number.isSafeInteger(scope.lifecycleRevision)||scope.lifecycleRevision<1)
   fail('PLATFORM_REGISTRATION_SCOPE_DENIED');
  const row=verifiedRow(scope.operatingStreetId),live=livePorts.get(row.operatingStreetId);
  if(row.state!=='active'||row.lifecycleRevision!==scope.lifecycleRevision)fail('STREET_NOT_ACTIVE');
  if(row.worldId!==scope.worldId||row.ruleModuleId!==scope.ruleModuleId||row.settingsVersionId!==scope.settingsVersionId||
     !live?.registration)fail('D_MANAGED_REGISTRATION_UNAVAILABLE');
  return live.registration;
 }
 // Server-private owner entry. The platform service proves the master
 // account and committed binding; D still authenticates the owner password.
 function readOwnerEntryPort(id){
  const row=verifiedRow(id);
  if(row.state!=='active')fail('STREET_NOT_ACTIVE');
  const port=livePorts.get(id)?.handleOwnerRequest;
  if(typeof port!=='function')fail('PLATFORM_OWNER_ENTRY_UNAVAILABLE');
  return port;
 }
 // D alone knows whether a source Turn closed the shop of a committed
 // binding. A stopped street gives no answer and changes nothing.
 function isStreetShopClosed({operatingStreetId:id,worldId,shopId}){
  const row=verifiedRow(id),live=livePorts.get(id);
  if(row.worldId!==worldId)fail('PLATFORM_BINDING_SCOPE_CONFLICT');
  if(typeof live?.opened.isPlatformShopClosed!=='function')return false;
  try{return live.opened.isPlatformShopClosed({worldId,ruleModuleId:row.ruleModuleId,shopId})===true}
  catch(error){observeDLiveFault(id,live,error);throw error}
 }
 // Administrator observation of the shops of one street that is being served.
 function readStreetMembers(context,request){
  registry.listStreets(context);
  if(!exact(request,['operatingStreetId']))fail('INVALID_STREET_SELECTION');
  const row=verifiedRow(request.operatingStreetId),live=livePorts.get(row.operatingStreetId);
  if(typeof live?.opened.readStreetMembers!=='function')fail('PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED');
  return live.opened.readStreetMembers();
 }
 // For the account's own list of streets: a street that cannot answer right
 // now, or an older core, simply shows no state.
 function readShopGlance({operatingStreetId,shopId}){
  const live=livePorts.get(operatingStreetId);
  if(typeof live?.opened.readShopGlance!=='function')return null;
  try{return live.opened.readShopGlance({shopId})}catch(error){observeDLiveFault(operatingStreetId,live,error);return null}
 }
 // Asked of the paired core: an older one knows no restrictions.
 const isShopRestriction=value=>accountRuntime.isShopRestriction?.(value)===true;
 function restrictShop(context,request){
  registry.listStreets(context);
  if(!exact(request,['operatingStreetId','shopId','restriction']))fail('INVALID_STREET_SELECTION');
  const row=verifiedRow(request.operatingStreetId),live=livePorts.get(row.operatingStreetId);
  if(typeof live?.opened.restrictShop!=='function')fail('PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED');
  return live.opened.restrictShop({shopId:request.shopId,restriction:request.restriction});
 }
 function resetOwnerPassword(context,request){
  registry.listStreets(context);
  if(!exact(request,['operatingStreetId','shopId']))fail('INVALID_STREET_SELECTION');
  const row=verifiedRow(request.operatingStreetId),live=livePorts.get(row.operatingStreetId);
  if(typeof live?.opened.resetOwnerPassword!=='function')fail('PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED');
  return live.opened.resetOwnerPassword({shopId:request.shopId});
 }
 // Explicit execution, never called by the read-only due planner. The
 // caller supplies the observed revision/generation, not a timestamp.
 async function submitStreetSourceTime(context,request){
  registry.listStreets(context);
  if(!exact(request,['operatingStreetId','expectedRevision','expectedGeneration'])||
     !Number.isSafeInteger(request.expectedRevision)||request.expectedRevision<1||
     !Number.isSafeInteger(request.expectedGeneration)||request.expectedGeneration<1)fail('INVALID_STREET_TIME_REQUEST');
  if(!enableManagedTime)fail('D_MANAGED_TIME_UNAVAILABLE');
  // Capture the reviewed CAS tuple before the asynchronous street lease.
  // A caller retaining its request object cannot retarget a queued command.
  const {operatingStreetId:id,expectedRevision,expectedGeneration}=request;
  return intentStore.withStreetLease(id,()=>{
   registry.listStreets(context);
   const row=verifiedRow(id),live=livePorts.get(id);
   if(row.state!=='active')fail('STREET_NOT_ACTIVE');
   if(typeof live?.opened.submitPlatformSourceTime!=='function')fail('D_MANAGED_TIME_UNAVAILABLE');
   const schedule=readVerifiedLiveSchedule(context,{operatingStreetId:id});
   if(schedule.worldRevision!==expectedRevision||schedule.generation!==expectedGeneration)
    return Object.freeze({ok:false,code:'REVISION_CONFLICT'});
   const scope=Object.freeze({operatingStreetId:id,worldId:row.worldId,ruleModuleId:row.ruleModuleId,
    expectedRevision,expectedGeneration});
   const lease=Object.freeze({});
   timeLeases.set(id,{context,lease,scope,opened:live.opened,row:JSON.stringify(row)});
   try{
    // D alone obtains source clock, checks due, executes and reloads signed authority.
    const result=live.opened.submitPlatformSourceTime({context,lease,...scope});
    // A managed denial is not a receipt. D140 returns an exact no-op
    // denial rather than D138's unchanged verified receipt.
    function verifyUnchangedSchedule(){
     const current=readVerifiedLiveSchedule(context,{operatingStreetId:id});
     if(Object.keys(schedule).some(key=>current[key]!==schedule[key]))
      fail('D_MANAGED_TIME_RECEIPT_UNVERIFIED');
    }
    if(result?.ok===false){
     if(!exact(result,['ok','code'])||typeof result.code!=='string'||!result.code||
        result.code==='SOURCE_TURN_COMMITTED')
      fail('D_MANAGED_TIME_RECEIPT_UNVERIFIED');
     if(result.code==='SOURCE_TURN_NOT_DUE')verifyUnchangedSchedule();
     return Object.freeze({ok:false,code:result.code});
    }
    const receipt=result?.receipt;
    if(result?.ok!==true||
       !exact(receipt,['operatingStreetId','worldId','ruleModuleId','revision','generation','reloadVerified'])||
       receipt.operatingStreetId!==id||receipt.worldId!==row.worldId||receipt.ruleModuleId!==row.ruleModuleId||
       receipt.reloadVerified!==true)
     fail('D_MANAGED_TIME_RECEIPT_UNVERIFIED');
    // D138 uses a verified unchanged receipt for a successful observation
    // with no Turn due. E must not report that observation as a commit.
    if(result.code==='SOURCE_TURN_NOT_DUE'){
     if(receipt.revision!==scope.expectedRevision||receipt.generation!==scope.expectedGeneration)
      fail('D_MANAGED_TIME_RECEIPT_UNVERIFIED');
     verifyUnchangedSchedule();
     return Object.freeze({ok:false,code:result.code});
    }
    if(result.code!=='SOURCE_TURN_COMMITTED'||receipt.revision!==scope.expectedRevision+1||
       receipt.generation!==scope.expectedGeneration+1)
     fail('D_MANAGED_TIME_RECEIPT_UNVERIFIED');
    return Object.freeze({ok:true,code:result.code,receipt:Object.freeze({...receipt})});
   }catch(error){observeDLiveFault(id,live,error);throw error}
   finally{timeLeases.delete(id)}
  });
 }
 // Read using the already-held D lock; never reopen a live world separately.
 function readVerifiedLiveSchedule(context,request){
  registry.listStreets(context);
  if(!exact(request,['operatingStreetId']))fail('INVALID_STREET_SCHEDULE_REQUEST');
  const row=verifiedRow(request.operatingStreetId),live=livePorts.get(row.operatingStreetId);
  if(typeof live?.opened.readCommittedSchedule!=='function')fail('PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED');
  let schedule;
  try{schedule=live.opened.readCommittedSchedule({worldId:row.worldId,ruleModuleId:row.ruleModuleId})}
  catch(error){observeDLiveFault(row.operatingStreetId,live,error);throw error}
  registry.listStreets(context);
  if(livePorts.get(row.operatingStreetId)!==live||JSON.stringify(verifiedRow(row.operatingStreetId))!==JSON.stringify(row))
   fail('STREET_INTENT_CONFLICT');
  return checkedSchedule(row,schedule);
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
   if(!row||!['verified','active'].includes(row.state))fail('STREET_INITIALIZATION_REQUIRED');
   if(serving.has(id))fail('PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED');
   checkRoot();
   const v=await accountRuntime.readReservedAccountWorldSchedule({directory:path.join(worldRoot,id),worldId:row.worldId,runtimePin:pinOf(row.ruleModuleId)});
   checkRoot();registry.listStreets(context);
   const current=intentStore.listIntents().find(r=>r.operatingStreetId===id);
   if(!current||JSON.stringify(current)!==JSON.stringify(row))fail('STREET_INTENT_CONFLICT');
   return checkedSchedule(row,v);
  });
 }
 function close(){
  if(serving.size)fail('PLATFORM_STREETS_SERVING');
  intentStore.close();
 }
 return Object.freeze({prepare:coordinator.prepare,openStreet,listOpeningIntents,serveVerifiedStreet,activateStreet,isStreetShopClosed,readActiveStreet,listActiveStreets,listStreetRuntimeStatus,readStreetMembers,readShopGlance,resetOwnerPassword,restrictShop,isShopRestriction,planDueStreets,readVerifiedStoppedSchedule,readVerifiedLiveSchedule,readManagedRegistrationPort,readOwnerEntryPort,submitStreetSourceTime,close});
}
