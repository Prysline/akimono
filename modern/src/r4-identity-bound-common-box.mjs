/** D194 private composition of the reviewed E source identity with D's
 * sole common box publisher. E's identity is not a CAS or a lease.
 * No HTTP, session issuance or second store. */
import {isDeepStrictEqual} from 'node:util';
import {createSourceStreetIdentityReader,readSourceStreetConfiguration} from './platform/source-street-identity.mjs';
import {createCommonBoxPublisher} from './r4-common-box-publisher.mjs';
import {createPhysicalPostalDirectoryReader} from './r4-physical-postal-directory.mjs';
import {createCommonNamespaceObservationReader} from './platform/common-namespace-observation.mjs';
import {reviewVersionedPostal} from './b-account-postal-scope.mjs';
import {projectObservedPostalRead} from './b-observed-postal-read.mjs';

const fail=()=>{throw new Error('D194 COMMON_SOURCE_IDENTITY_MISMATCH')};
export function createIdentityBoundCommonBoxPublisher(options={}){
 return compose(options,null);
}

// Explicit private physical-file path; no fallback to supplied projections.
export function createPhysicalDirectoryCommonBoxPublisher({directoryBindings,loginSource,...options}={}){
 const readDirectory=createPhysicalPostalDirectoryReader({bindings:directoryBindings,helperSource:options.sources?.helper,loginSource});
 return compose(options,readDirectory);
}
// D196 adds independently reloaded signed account-directory row evidence.
// It neither authenticates raw legacy file bytes by itself nor creates them.
export function createSignedDirectoryCommonBoxPublisher({directoryBindings,loginSource,readCommittedDirectory,...options}={}){
 if(typeof readCommittedDirectory!=='function')failSigned();
 const readDirectory=createPhysicalPostalDirectoryReader({bindings:directoryBindings,helperSource:options.sources?.helper,loginSource});
 return compose(options,readDirectory,readCommittedDirectory);
}
const failSigned=()=>{throw new Error('D196 SIGNED_POSTAL_DIRECTORY_MISMATCH')};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const nat=n=>Number.isSafeInteger(n)&&n>=0;
function signedDirectory(identity,ctx,readCommittedDirectory){
 return identity.streets.map(member=>{
  const scope=readCommittedDirectory(Object.freeze({...member}));
  if(!exact(scope,['worldId','streetId','ruleModuleId','generation','revision','shops'])||
     scope.worldId!==member.worldId||scope.ruleModuleId!==member.ruleModuleId||
     typeof scope.streetId!=='string'||!scope.streetId||!nat(scope.generation)||!nat(scope.revision)||
     !Array.isArray(scope.shops)||Array.from(scope.shops).some(s=>!exact(s,['id','name'])||!nat(s.id)||s.id===0||typeof s.name!=='string')||
     new Set(scope.shops.map(s=>s.id)).size!==scope.shops.length)failSigned();
  if(member.operatingStreetId===identity.source.operatingStreetId&&
     (scope.worldId!==ctx.world?.worldId||scope.streetId!==ctx.world?.streetId||scope.revision!==ctx.world?.revision))failSigned();
  return structuredClone(scope);
 });
}
function compose({
 sourceConfigurationFile,operatingStreetId,readActiveStreet,readContext,...options
}={},readDirectory,readCommittedDirectory=null){
 // This path is a private anchored composition only. Existing unbound
 // candidates and offline recovery keep their original contracts.
 if(!options.anchor||options.recovery!=null||typeof readContext!=='function')fail();
 // Same startup-contract semantics as E38. No hot reload: a reviewed
 // mapping is retained for this instance, and observed drift is sticky.
 const configuration=readSourceStreetConfiguration(sourceConfigurationFile);
 let configurationFenced=false;
 const failConfiguration=()=>{throw new Error('D197 SOURCE_STREET_CONFIGURATION_CHANGED')};
 function checkConfiguration(){
  if(configurationFenced)failConfiguration();
  try{
   if(isDeepStrictEqual(readSourceStreetConfiguration(sourceConfigurationFile),configuration))return;
  }catch{/* missing, malformed and unsafe are also observed drift */}
  configurationFenced=true;failConfiguration();
 }
 function guarded(action){
  checkConfiguration();
  try{return action();}finally{checkConfiguration();}
 }
 const reader=createSourceStreetIdentityReader({...configuration,readActiveStreet});
 const selection={operatingStreetId};
 const observe=()=>guarded(()=>reader.readDirectoryIdentity(selection));
 observe(); // refuse unavailable deployment identity before creating a root
 let running=false,first=null,firstSigned=null;
 const localize=options.localize;
 if(typeof localize!=='function')fail();
 function checkedContext(scope,unreadOnly=false){
  if(!running)fail();
  const before=observe();
  if(first===null)first=before;
  else if(!isDeepStrictEqual(first,before))fail();
  const ctx=guarded(()=>structuredClone(readContext(scope)));
  if(readDirectory){
   if(!ctx||Object.hasOwn(ctx,'directory'))fail();
   const signed=readCommittedDirectory?guarded(()=>signedDirectory(before,ctx,readCommittedDirectory)):null;
   if(unreadOnly){
    // Frozen ReadLetter computes NeverR from the box and the current
    // owner's source town/id. ReadLetterName is a separate operation.
    // Keep signed scopes, local active membership and all observation
    // fences; do not require or infer any physical name-directory rows.
    if(!signed||!Array.isArray(ctx.world?.shops))failSigned();
    const local=signed[before.streets.findIndex(m=>m.operatingStreetId===before.source.operatingStreetId)];
    const active=ctx.world.shops.filter(s=>s?.status===1);
    if(!local||local.shops.length!==active.length||
       active.some(s=>!local.shops.some(x=>x.id===s.id&&x.name===s.shopname)))failSigned();
    ctx.directory={status:'unknown'};
   }else ctx.directory=guarded(()=>readDirectory({identity:before,namespace:scope.namespace,version:scope.version}));
   if(signed){
    const confirmed=guarded(()=>signedDirectory(before,ctx,readCommittedDirectory));
    if(!isDeepStrictEqual(signed,confirmed)||
       (!unreadOnly&&signed.some((s,i)=>!isDeepStrictEqual(s.shops,ctx.directory.entries[i].file.shops)))||
       (firstSigned!==null&&!isDeepStrictEqual(firstSigned,signed)))failSigned();
    firstSigned=signed;
   }
  }
  const after=observe();
  if(!isDeepStrictEqual(before,after)||before.committable!==false||
     ctx?.world?.worldId!==before.source.worldId||
     ctx?.actor?.worldId!==before.source.worldId||
     ctx?.sourceStreetCode!==before.source.sourceStreetCode)fail();
  // Unknown/missing directory evidence is not synthesized. The original
  // postal adapter still rejects it. Present evidence must have the exact
  // reviewed order; it is still the caller's duty to authenticate bytes.
  if(ctx.directory?.status==='present'&&
     !isDeepStrictEqual(ctx.directory.otherDir,before.otherDir))fail();
  return ctx;
 }
 const publisher=createCommonBoxPublisher({...options,assertCurrentContext:checkConfiguration,localize:k=>guarded(()=>localize(k)),readContext:checkedContext});
 // B94 native private read path, only on the already signed-directory
 // composition. E contributes its bounded observation algorithm, never
 // a second box, anchor, directory writer or publication authority.
 const observation=readCommittedDirectory?createCommonNamespaceObservationReader({
  configuration:{namespace:options.namespace,readCommitted:()=>guarded(()=>publisher.readCommitted())},
  readDirectoryIdentity:()=>observe(),
 }):null;
 const postalReview=observation?reviewVersionedPostal(options.sources):null;
 const failRead=()=>{throw new Error('D208 STALE_OR_UNREVIEWED_POSTAL_READ')};
 function readObservedPostal(input){
  if(running||!exact(input,['expectedVersion','body'])||!nat(input.expectedVersion)||
     !exact(input.body,['expectedRevision','command'])||!nat(input.body.expectedRevision))failRead();
  const command=input.body.command;
  if(!['unread','sent','compose','confirm'].includes(command?.kind)||
     !exact(command,['unread','sent'].includes(command.kind)?['kind']:['kind','selection','title','msg']))failRead();
  const {expectedVersion,body}=structuredClone(input);
  checkConfiguration();
  running=true;first=null;firstSigned=null;
  try{
   const before=observation.read(selection);
   if(before.point.version!==expectedVersion)failRead();
   const scope={namespace:before.point.namespace,version:expectedVersion};
   first=before.directory;
   const unreadOnly=body.command.kind==='unread';
   const ctx=checkedContext({...scope,phase:'observed-read'},unreadOnly);
   const committedBox=guarded(()=>publisher.readCommitted());
   const confirmed=checkedContext({...scope,phase:'observed-confirm'},unreadOnly);
   if(!isDeepStrictEqual(ctx,confirmed))failRead();
   const after=observation.read(selection);
   // All observations are bounded comparisons, not a joint snapshot or
   // lock. No mutating inbox or write-capable adapter runs on this path.
   return projectObservedPostalRead({review:postalReview,world:ctx.world,actor:ctx.actor,
    body,before,after,committedBox,directory:ctx.directory});
  }finally{first=null;firstSigned=null;running=false;}
 }
 return Object.freeze({
  ...(observation?{readObservedPostal}:{}),
  readCommitted(){return guarded(()=>publisher.readCommitted());},
  runPostal(input){
   if(running)fail();
   checkConfiguration();
   running=true;first=null;firstSigned=null;
   try{return publisher.runPostal(input);}
   finally{first=null;firstSigned=null;running=false;}
  }
 });
}
