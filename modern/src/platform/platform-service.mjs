/** Server-private E composition for F. No HTTP transport, D game session
 * issuance, time submission or save mutation outside existing D ports.
 */
import fs from 'node:fs';
import path from 'node:path';
import {isIP} from 'node:net';
import {isDeepStrictEqual} from 'node:util';
import {createFileMasterAccountStore} from './file-master-account-store.mjs';
import {createMasterSessions} from './master-sessions.mjs';
import {createSourceStreetIdentityReader,readSourceStreetConfiguration} from './source-street-identity.mjs';
import {createCommonNamespaceObservationReader} from './common-namespace-observation.mjs';
import {createFileCommonStore} from './file-common-store.mjs';
import {createAdminLedger} from './admin-ledger.mjs';
import {createFileShopBindingStore} from './file-shop-binding-store.mjs';
import {createReservedStreetInitializer} from './reserved-street-initializer.mjs';
import {createPlatformOwnerBindingResolver} from './owner-binding-resolver.mjs';
import {createManagedRegistrationCoordinator} from './managed-registration-coordinator.mjs';
import {isStreetRulePair} from './street-rule-profiles.mjs';
const fail=code=>{throw Object.assign(new Error(code),{code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d&&d.enumerable&&Object.hasOwn(d,'value')});
const within=(a,b)=>a===b||a.startsWith(b.endsWith(path.sep)?b:b+path.sep);
const street=s=>typeof s==='string'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
function validateDirectories(dirs){
 for(const dir of dirs){
  if(typeof dir!=='string'||!path.isAbsolute(dir)||path.resolve(dir)!==dir||fs.realpathSync(dir)!==dir)fail('PLATFORM_PRIVATE_DIRECTORY_REQUIRED');
  const s=fs.lstatSync(dir);
  if(!s.isDirectory()||s.isSymbolicLink()||(process.platform!=='win32'&&(s.mode&0o077)!==0))fail('PLATFORM_PRIVATE_DIRECTORY_REQUIRED');
 }
 for(let i=0;i<dirs.length;i++)for(let j=i+1;j<dirs.length;j++)
  if(within(dirs[i],dirs[j])||within(dirs[j],dirs[i]))fail('PLATFORM_NAMESPACES_OVERLAP');
}
function clientContext(client){
 if(!exact(client,['ip','userAgent','mobile'])||typeof client.ip!=='string'||!isIP(client.ip)||
    typeof client.userAgent!=='string'||client.userAgent.length>512||typeof client.mobile!=='boolean')fail('PLATFORM_TRUSTED_CLIENT_REQUIRED');
 return Object.freeze({...client});
}
export function createPlatformService({authorizeAdministrator,masterDirectory,masterMode,bindingDirectory,bindingMode,metadataDirectory,metadataMode,worldRoot,runtimePin,enableManagedTime=false,enableManagedMultiOwnerLifecycle=false,sourceStreetBindings,sourceStreetOtherDirs,sourceStreetConfigurationFile,commonNamespaceObservation,adminDirectory,adminMode,commonDirectory,commonMode}={}){
 if(typeof authorizeAdministrator!=='function')throw new TypeError('trusted administrator authorizer required');
 if(typeof enableManagedMultiOwnerLifecycle!=='boolean'||(enableManagedMultiOwnerLifecycle&&enableManagedTime!==true))
  fail('PLATFORM_MANAGED_MULTI_OWNER_REQUIRED');
 validateDirectories([masterDirectory,bindingDirectory,metadataDirectory,worldRoot,...[commonDirectory,adminDirectory].filter(dir=>dir!==undefined)]);
 const catalogReader=Object.freeze({}),requests=new WeakMap();
 let accounts,bindings,initializer,sessions,coordinator,resolver,common=null,ledger=null;
 let sourceConfiguration={bindings:sourceStreetBindings===undefined?[]:sourceStreetBindings,otherDirs:sourceStreetOtherDirs===undefined?[]:sourceStreetOtherDirs};
 if(sourceStreetConfigurationFile!==undefined){
  if(sourceStreetBindings!==undefined||sourceStreetOtherDirs!==undefined)fail('SOURCE_STREET_CONFIGURATION_CONFLICT');
  if(typeof sourceStreetConfigurationFile!=='string'||!path.isAbsolute(sourceStreetConfigurationFile)||path.resolve(sourceStreetConfigurationFile)!==sourceStreetConfigurationFile)fail('INVALID_SOURCE_STREET_CONFIGURATION');
  const configDir=path.dirname(sourceStreetConfigurationFile);
  for(const dir of [masterDirectory,bindingDirectory,metadataDirectory,worldRoot])
   if(within(configDir,dir)||within(dir,configDir))fail('PLATFORM_NAMESPACES_OVERLAP');
  sourceConfiguration=readSourceStreetConfiguration(sourceStreetConfigurationFile);
 }
 // The file-backed deployment configuration is a startup contract, not
 // a hot reload or a mutable source of identity. Detect observed drift
 // before and after every private source read; fence this service instance.
 let sourceConfigurationFenced=false;
 function checkSourceConfiguration(){
  if(sourceStreetConfigurationFile===undefined)return;
  if(sourceConfigurationFenced)fail('SOURCE_STREET_CONFIGURATION_CHANGED');
  try{
   if(isDeepStrictEqual(readSourceStreetConfiguration(sourceStreetConfigurationFile),sourceConfiguration))return;
  }catch{/* missing, unsafe or unreadable configuration is also a fence */}
  sourceConfigurationFenced=true;
  fail('SOURCE_STREET_CONFIGURATION_CHANGED');
 }
 function observeSourceConfiguration(action){
  checkSourceConfiguration();
  // A failing trusted callback can also change the reviewed configuration.
  // Preserve its error when unchanged; fence observed drift even on failure.
  try{return action();}finally{checkSourceConfiguration();}
 }
 const sourceIdentity=createSourceStreetIdentityReader({...sourceConfiguration,readActiveStreet:id=>initializer.readActiveStreet(id)});
 const commonObservation=commonNamespaceObservation===undefined?null:createCommonNamespaceObservationReader({configuration:commonNamespaceObservation,readDirectoryIdentity:sourceIdentity.readDirectoryIdentity});
 try{
  accounts=createFileMasterAccountStore({directory:masterDirectory,mode:masterMode});
  sessions=createMasterSessions({accounts});
  bindings=createFileShopBindingStore({directory:bindingDirectory,mode:bindingMode});
  if(adminDirectory!==undefined)ledger=createAdminLedger({directory:adminDirectory,mode:adminMode});
  if(commonDirectory!==undefined)common=createFileCommonStore({directory:commonDirectory,mode:commonMode});
  initializer=createReservedStreetInitializer({commonStore:common,reportFault:(id,error)=>ledger?.noteFault('street',id,error),
   authorizeAdministrator:context=>context===catalogReader||authorizeAdministrator(context)===true,
   metadataDirectory,metadataMode,worldRoot,runtimePin,enableManagedTime,enableManagedMultiOwnerLifecycle,
   managedRegistration:{
    authorizeIntent:args=>coordinator.authorizeIntent(args),
    readClientContext:request=>{
     const entry=requests.get(request);
     if(!entry?.client||!sessions.resolve(entry.token))fail('MASTER_SESSION_REQUIRED');
     return entry.client;
    }
   }
  });
  resolver=createPlatformOwnerBindingResolver({
   readMasterIdentity:request=>{const entry=requests.get(request);return entry?sessions.resolve(entry.token):null},
   readActiveStreet:initializer.readActiveStreet,intentStore:bindings
  });
  coordinator=createManagedRegistrationCoordinator({intentStore:bindings,resolveScope:resolver.resolveScope,readPublisher:initializer.readManagedRegistrationPort});
 }catch(error){
  // Never delete or reinitialize a partially created namespace. An uncertain
  // ledger may retain its lock for inspection under the existing protocol.
  for(const part of [initializer,common,ledger,bindings,sessions,accounts])try{part?.close()}catch{}
  throw error;
 }
 let closed=false,inflight=0,closeError;
 function ready(){if(closed)fail('PLATFORM_SERVICE_CLOSED')}
 async function run(action){ready();inflight++;try{return await action()}finally{inflight--}}
 function request(token,client=null){
  ready();
  if(!sessions.resolve(token))fail('MASTER_SESSION_REQUIRED');
  const handle=Object.freeze({});
  requests.set(handle,{token,client});return handle;
 }
 function selection(input){
  if(!exact(input,['operatingStreetId'])||!street(input.operatingStreetId))fail('INVALID_STREET_SELECTION');
  return Object.freeze({...input});
 }
 function describe(handle,input){
  const selected=selection(input),args={request:handle,...selected};
  const scope=resolver.resolveScope(args);
  if(!scope)fail('PLATFORM_REGISTRATION_SCOPE_DENIED');
  const row=bindings.listIntents().find(r=>r.accountId===scope.accountId&&r.operatingStreetId===scope.operatingStreetId);
  if(row&&row.worldId!==scope.worldId)fail('PLATFORM_BINDING_SCOPE_CONFLICT');
  const binding=resolver.readAuthenticatedBinding(args);
  if(row?.state==='committed'&&!binding)fail('PLATFORM_BINDING_SCOPE_CONFLICT');
  return Object.freeze({operatingStreetId:scope.operatingStreetId,worldId:scope.worldId,
   settingsVersionId:scope.settingsVersionId,lifecycleRevision:scope.lifecycleRevision,
   registrationState:row?.state??(bindings.listClosed().some(r=>r.accountId===scope.accountId&&
    r.operatingStreetId===scope.operatingStreetId&&r.worldId===scope.worldId)?'closed':'unbound'),binding});
 }
 // A source Turn may close a shop whose owner stayed away, and an owner may
 // close the own shop. Release exactly
 // the bindings D confirms, so those accounts can open a shop there again.
 async function releaseClosedShops(id){
  for(const row of bindings.listIntents()){
   if(row.operatingStreetId!==id||row.state!=='committed')continue;
   const {accountId,operatingStreetId,worldId,operationId}=row;
   await bindings.withBindingLease(accountId,id,()=>{
    const current=bindings.listIntents().find(r=>r.operationId===operationId);
    if(current?.state==='committed'&&initializer.isStreetShopClosed({operatingStreetId,worldId,shopId:current.receipt.shopId}))
     bindings.recordClosed({accountId,operatingStreetId,worldId,operationId});
   });
  }
 }
 // Server-private observation for the existing registration operation. A
 // lifecycle revision is not a game revision, and a stopped active street
 // must not yield a usable registration preflight. This is not admission.
 function readShopRegistrationRevision(token,input){
  const handle=request(token),selected=selection(input);
  const before=describe(handle,selected);
  if(before.registrationState==='committed')fail('PLATFORM_SHOP_ALREADY_BOUND');
  const schedule=initializer.readVerifiedLiveSchedule(catalogReader,selected);
  const after=describe(handle,selected);
  if(before.worldId!==after.worldId||before.settingsVersionId!==after.settingsVersionId||
     before.lifecycleRevision!==after.lifecycleRevision||before.registrationState!==after.registrationState||
     schedule.worldId!==after.worldId)fail('PLATFORM_REGISTRATION_SCOPE_CHANGED');
  return Object.freeze({operatingStreetId:after.operatingStreetId,worldId:after.worldId,expectedRevision:schedule.worldRevision});
 }
 // Current master account plus its committed binding on an active street.
 // Not an owner login: D still verifies the owner's own password.
 function readOwnerEntryBinding(token,input){
  const {binding}=describe(request(token),input);
  if(!binding)fail('PLATFORM_COMMITTED_BINDING_REQUIRED');
  return binding;
 }
 function close(){
  if(closed){if(closeError)throw closeError;return}
  if(inflight)fail('PLATFORM_SERVICE_BUSY');
  // Existing initializer refuses while any D handle is live.
  initializer.close();
  closed=true;sessions.close();
  // Attempt both releases even if one ledger requires operator recovery.
  let error;
  for(const part of [common,ledger,bindings,accounts])try{part?.close()}catch(e){error??=e}
  if(error){closeError=error;throw error}
 }
 const admin=context=>{ready();if(authorizeAdministrator(context)!==true)fail('PLATFORM_ADMIN_REQUIRED')};
 // Only a deployment that keeps the record of administrator actions has it.
 const administration=ledger===null?null:Object.freeze({
  isPaused:id=>{ready();return ledger.isPaused(id)},
  setPaused:(context,id,paused)=>{admin(context);ledger.setPaused(id,paused)},
  entries:context=>{admin(context);return ledger.entries()},
  /** The administrator is named by the signed-in account, never by a request. */
  record:(context,{accountId,...entry},action)=>run(()=>{
   admin(context);
   const account=accounts.readAccount(accountId);
   if(!account)fail('MASTER_SESSION_REQUIRED');
   return ledger.record({administrator:account.loginName,...entry},action);
  }),
  noteFault:(source,id,error)=>ledger.noteFault(source,id,error),
  faults:context=>{admin(context);return ledger.faults()},
  /** The shops of one street with the master account behind each of them. */
  readMembers:(context,input)=>{
   admin(context);const {operatingStreetId}=selection(input),found=initializer.readStreetMembers(context,{operatingStreetId});
   const holders=new Map(bindings.listIntents().filter(r=>r.operatingStreetId===operatingStreetId&&r.state==='committed').map(r=>[r.receipt.shopId,r.accountId]));
   return {operatingStreetId,...found,shops:found.shops.map(shop=>({...shop,loginName:accounts.readAccount(holders.get(shop.shopId))?.loginName??null}))};
  },
  /** Both give a new temporary password, once, and end the sessions it replaces. */
  resetMasterPassword:(context,accountId)=>run(async()=>{
   admin(context);const password=await accounts.resetPassword(accountId);sessions.endAccount(accountId);return password;
  }),
  isShopRestriction:value=>initializer.isShopRestriction(value),
  restrictShop:(context,input)=>run(()=>{admin(context);return initializer.restrictShop(context,input)}),
  resetOwnerPassword:(context,input)=>run(()=>{admin(context);return initializer.resetOwnerPassword(context,input)}),
  findAccount:(context,loginName)=>{admin(context);return accounts.findAccount(loginName)}
 });
 // Trusted deployment code alone receives this service. A future HTTP adapter
 // must derive client context from transport and never dispatch arbitrary
 // method names or pass request bodies as administrator context.
 return Object.freeze({
  administration,
  registerMaster:credentials=>run(()=>accounts.register(credentials)),
  loginMaster:credentials=>run(()=>sessions.login(credentials)),
  changeMasterPassword:(token,input)=>run(()=>sessions.changePassword(token,input)),
  /** Whether this is the password of the account signed in right now. */
  confirmMasterPassword:(token,password)=>run(async()=>{
   const identity=sessions.resolve(token),account=identity&&accounts.readAccount(identity.accountId);
   if(!account)fail('MASTER_SESSION_REQUIRED');
   return (await accounts.authenticate({loginName:account.loginName,password}))?.accountId===account.accountId&&sessions.resolve(token)!==null;
  }),
  logoutMaster:token=>{ready();return sessions.logout(token)},
  readMaster:token=>{ready();return sessions.resolve(token)},
  /** Signed in with a temporary password: nothing but replacing it is allowed. */
  mustChangeMasterPassword:token=>{ready();return accounts.readAccount(sessions.resolve(token)?.accountId)?.temporary===true},
  listStreets:token=>{
   const handle=request(token);
   return Object.freeze(initializer.listActiveStreets(catalogReader).map(row=>{
    // The account's own shop at a glance: chosen by its committed binding.
    const street=describe(handle,{operatingStreetId:row.operatingStreetId}),shop=street.binding&&initializer.readShopGlance({operatingStreetId:row.operatingStreetId,shopId:street.binding.shopId});
    return shop?Object.freeze({...street,shop}):street;
   }));
  },
  selectStreet:(token,input)=>describe(request(token),input),
  /** What anyone may know: which streets are open and which rules they run. */
  listPublicStreets:()=>{
   ready();
   return Object.freeze(initializer.listActiveStreets(catalogReader).map(({operatingStreetId})=>
    Object.freeze({operatingStreetId,settingsVersionId:initializer.readActiveStreet(operatingStreetId).settingsVersionId})));
  },
  readShopRegistrationRevision,
  // Trusted server composition only, never an HTTP route or a D actor grant.
  // The result is an observation; D must independently authorize any later
  // login and bind it to the same live world/shop.
  readCommittedOwnerBinding:(token,input)=>run(async()=>{
   const handle=request(token),selected=selection(input);
   const observed=await coordinator.observeCommitted({request:handle,selection:selected});
   const after=describe(handle,selected);
   if(after.registrationState!=='committed'||after.worldId!==observed.worldId||
      after.settingsVersionId!==observed.settingsVersionId||after.lifecycleRevision!==observed.lifecycleRevision||
      after.binding?.accountId!==observed.accountId||after.binding?.shopId!==observed.shopId||
      after.binding?.bindingRevision!==observed.bindingRevision)fail('PLATFORM_REGISTRATION_SCOPE_CHANGED');
   return observed;
  }),
  readOwnerEntryBinding,
  /** Which rules an open street runs; the ingress picks its page by it. */
  readStreetRule:input=>initializer.readActiveStreet(selection(input).operatingStreetId).ruleModuleId,
  // Trusted ingress only. entry carries transport facts, never a shop or
  // actor. D re-reads the binding through readShopId at every session check,
  // so master logout or a changed binding also stops an open owner session.
  handleOwnerRequest:(token,input,{req,res,url,publicOrigin,cookiePath,client}={})=>run(async()=>{
   const selected=selection(input),trusted=clientContext(client);
   readOwnerEntryBinding(token,selected);
   const port=initializer.readOwnerEntryPort(selected.operatingStreetId);
   const result=await port({req,res,entry:{url,publicOrigin,cookiePath,client:trusted,
    readShopId:()=>readOwnerEntryBinding(token,selected).shopId}});
   // Only the owner settings can close a shop. A missed release is made up
   // for at the next Turn and whenever the street is served again.
   if(req.method==='POST'&&/\/api\/account\/profile$/.test(new URL(req.url,publicOrigin).pathname))await releaseClosedShops(selected.operatingStreetId);
   return result;
  }),
  // A visitor reads what the original showed to anyone. No cookie reaches D,
  // so a session left in the browser never turns a visit into an owner read.
  handleVisitorRequest:(input,{req,res,url,publicOrigin,cookiePath,client}={})=>run(async()=>{
   const selected=selection(input),trusted=clientContext(client);
   const port=initializer.readOwnerEntryPort(selected.operatingStreetId);
   delete req.headers.cookie;
   return port({req,res,entry:{url,publicOrigin,cookiePath,client:trusted,
    readShopId:()=>fail('PLATFORM_COMMITTED_BINDING_REQUIRED')}});
  }),
  registerShop:(token,input,body,trustedClient)=>run(()=>{
   const handle=request(token,clientContext(trustedClient));
   return coordinator.register({request:handle,selection:selection(input),body});
  }),
  reconcileShop:(token,input)=>run(()=>{
   const handle=request(token);
   return coordinator.reconcile({request:handle,selection:selection(input)});
  }),
  openStreet:(context,input)=>run(()=>initializer.openStreet(context,input)),
  // Also here: a stop between a closing Turn and its release loses nothing.
  serveStreet:(context,input)=>run(async()=>{
   const serving=await initializer.serveVerifiedStreet(context,input);
   try{await releaseClosedShops(serving.operatingStreetId)}catch(error){await serving.close();throw error}
   return serving;
  }),
  activateStreet:(context,input)=>run(()=>initializer.activateStreet(context,input)),
  listOpeningIntents:context=>{ready();return initializer.listOpeningIntents(context)},
  readSourceStreetIdentity:(context,input)=>{
   ready();if(authorizeAdministrator(context)!==true)fail('PLATFORM_ADMIN_REQUIRED');
   return observeSourceConfiguration(()=>sourceIdentity.read(input));
  },
  readSourceStreetDirectoryIdentity:(context,input)=>{
   ready();if(authorizeAdministrator(context)!==true)fail('PLATFORM_ADMIN_REQUIRED');
   return observeSourceConfiguration(()=>sourceIdentity.readDirectoryIdentity(input));
  },
  // Private D composition port. Return only the actual active catalog row
  // after the reviewed E binding and current row agree. No game revision,
  // actor, clock, file evidence, common lease or mutation authority.
  readSourceStreetCatalogRow:(context,input)=>{
   ready();if(authorizeAdministrator(context)!==true)fail('PLATFORM_ADMIN_REQUIRED');
   const selected=selection(input);
   return observeSourceConfiguration(()=>{
    const identity=sourceIdentity.read(selected),row=initializer.readActiveStreet(selected.operatingStreetId);
    if(!exact(row,['operatingStreetId','worldId','ruleModuleId','settingsVersionId','state','lifecycleRevision'])||
       row.operatingStreetId!==identity.operatingStreetId||row.worldId!==identity.worldId||
       row.ruleModuleId!==identity.ruleModuleId||row.lifecycleRevision!==identity.lifecycleRevision||
       !isStreetRulePair(row.ruleModuleId,row.settingsVersionId)||row.state!=='active')
     fail('SOURCE_STREET_BINDING_CONFLICT');
    return Object.freeze({...row});
   });
  },
  readCommonNamespaceObservation:(context,input)=>{
   ready();if(authorizeAdministrator(context)!==true)fail('PLATFORM_ADMIN_REQUIRED');
   if(!commonObservation)fail('COMMON_NAMESPACE_OBSERVATION_UNAVAILABLE');
   return observeSourceConfiguration(()=>commonObservation.read(input));
  },
  listStreetRuntimeStatus:context=>{ready();return initializer.listStreetRuntimeStatus(context)},
  planDueStreets:context=>{ready();return initializer.planDueStreets(context)},
  submitStreetSourceTime:(context,input)=>run(async()=>{
   const result=await initializer.submitStreetSourceTime(context,input);
   if(result.ok||result.code==='SOURCE_STREET_VACANT')await releaseClosedShops(input.operatingStreetId);
   return result;
  }),
  readLiveSchedule:(context,input)=>{ready();return initializer.readVerifiedLiveSchedule(context,input)},
  readStoppedSchedule:(context,input)=>run(()=>initializer.readVerifiedStoppedSchedule(context,input)),
  close
 });
}
