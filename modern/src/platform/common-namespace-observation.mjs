/** Private E observation of a D-owned common publication point.
 * Never reads common files, creates an anchor, grants a commit, or derives
 * namespace/version from a client, street revision, or platform ledger.
 * The supplied D reader must itself verify its committed publication.
 */
import {isDeepStrictEqual} from 'node:util';
const fail=code=>{throw Object.assign(new Error(code),{code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const validNamespace=s=>typeof s==='string'&&s.length>0&&s.length<=128;
export function createCommonNamespaceObservationReader({configuration,readDirectoryIdentity}={}){
 if(!exact(configuration,['namespace','readCommitted'])||!validNamespace(configuration.namespace)||
    typeof configuration.readCommitted!=='function'||typeof readDirectoryIdentity!=='function')
  fail('INVALID_COMMON_NAMESPACE_CONFIGURATION');
 const {namespace,readCommitted}=configuration;
 function point(){
  // D192's private readCommitted shape. The box is deliberately not
  // returned or interpreted by E; only D authenticates its bytes.
  const result=readCommitted();
  if(!exact(result,['namespace','version','digest','box'])||result.namespace!==namespace||
     !Number.isSafeInteger(result.version)||result.version<0||
     typeof result.digest!=='string'||!(/^[0-9a-f]{64}$/).test(result.digest))
   fail('COMMON_NAMESPACE_OBSERVATION_CONFLICT');
  return Object.freeze({namespace,version:result.version,digest:result.digest});
 }
 function read(selection){
  if(!exact(selection,['operatingStreetId'])||typeof selection.operatingStreetId!=='string'||
     !(/^street-[a-z0-9][a-z0-9-]{0,62}$/).test(selection.operatingStreetId))
   fail('INVALID_STREET_SELECTION');
  // Hold the reviewed selection across callbacks into the D reader. The
  // caller's object is not the authority for subsequent directory reads.
  const selected=Object.freeze({operatingStreetId:selection.operatingStreetId});
  const before=point(),directory=readDirectoryIdentity(selected),after=point();
  if(!isDeepStrictEqual(before,after))fail('COMMON_NAMESPACE_OBSERVATION_CONFLICT');
  const confirmed=readDirectoryIdentity(selected);
  if(!isDeepStrictEqual(directory,confirmed))fail('COMMON_NAMESPACE_OBSERVATION_CONFLICT');
  // The confirmation itself can span a common publication or a recovery
  // fence. Check the D point once more after the last directory read.
  if(!isDeepStrictEqual(before,point()))fail('COMMON_NAMESPACE_OBSERVATION_CONFLICT');
  // This is a bounded comparison of observations, NOT a linearizable
  // joint snapshot. D must revalidate topology/version under its authority.
  return Object.freeze({point:before,directory,committable:false});
 }
 return Object.freeze({read});
}
