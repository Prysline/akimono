/** D194 private composition of the reviewed E source identity with D's
 * sole common box publisher. E's identity is not a CAS or a lease.
 * No HTTP, session issuance, global directory file reader or second store. */
import {isDeepStrictEqual} from 'node:util';
import {createSourceStreetIdentityReader,readSourceStreetConfiguration} from './platform/source-street-identity.mjs';
import {createCommonBoxPublisher} from './r4-common-box-publisher.mjs';
import {createPhysicalPostalDirectoryReader} from './r4-physical-postal-directory.mjs';

const fail=()=>{throw new Error('D194 COMMON_SOURCE_IDENTITY_MISMATCH')};
export function createIdentityBoundCommonBoxPublisher(options={}){
 return compose(options,null);
}

// Explicit private physical-file path; no fallback to supplied projections.
export function createPhysicalDirectoryCommonBoxPublisher({directoryBindings,loginSource,...options}={}){
 const readDirectory=createPhysicalPostalDirectoryReader({bindings:directoryBindings,helperSource:options.sources?.helper,loginSource});
 return compose(options,readDirectory);
}
function compose({
 sourceConfigurationFile,operatingStreetId,readActiveStreet,readContext,...options
}={},readDirectory){
 // This path is a private anchored composition only. Existing unbound
 // candidates and offline recovery keep their original contracts.
 if(!options.anchor||options.recovery!=null||typeof readContext!=='function')fail();
 const reader=createSourceStreetIdentityReader({
  ...readSourceStreetConfiguration(sourceConfigurationFile),readActiveStreet
 });
 const selection={operatingStreetId};
 const observe=()=>reader.readDirectoryIdentity(selection);
 observe(); // refuse unavailable deployment identity before creating a root
 let running=false,first=null;
 const publisher=createCommonBoxPublisher({...options,readContext(scope){
  if(!running)fail();
  const before=observe();
  if(first===null)first=before;
  else if(!isDeepStrictEqual(first,before))fail();
  const ctx=structuredClone(readContext(scope));
  if(readDirectory){
   if(!ctx||Object.hasOwn(ctx,'directory'))fail();
   ctx.directory=readDirectory({identity:before,namespace:scope.namespace,version:scope.version});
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
 }});
 return Object.freeze({
  readCommitted:publisher.readCommitted,
  runPostal(input){
   if(running)fail();
   running=true;first=null;
   try{return publisher.runPostal(input);}
   finally{first=null;running=false;}
  }
 });
}
