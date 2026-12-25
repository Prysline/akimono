/** E3 server-private scope and committed metadata resolver.
 * readMasterIdentity MUST be the actual trusted master authentication
 * authority (future D integration); this module does not issue credentials,
 * authenticate passwords, infer identity by name or create sessions.
 */
import {isStreetRulePair} from './street-rule-profiles.mjs';
const fail=code=>{throw Object.assign(Error(code),{code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const account=s=>typeof s==='string'&&/^account-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const street=s=>typeof s==='string'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
const scopeKeys=['operatingStreetId','worldId','ruleModuleId','settingsVersionId','state','lifecycleRevision'];
const same=(a,b,keys)=>a&&b&&keys.every(k=>a[k]===b[k]);
export function createPlatformOwnerBindingResolver({readMasterIdentity,readActiveStreet,intentStore}={}){
 if(typeof readMasterIdentity!=='function'||typeof readActiveStreet!=='function'||typeof intentStore?.listIntents!=='function')
  throw new TypeError('trusted master identity, durable active catalog and binding readers required');
 function resolveScope({request,operatingStreetId}={}){
  if(!street(operatingStreetId))return null;
  const master=readMasterIdentity(request);
  if(!exact(master,['accountId'])||!account(master.accountId))return null;
  const st=readActiveStreet(operatingStreetId);
  if(st===null)return null;
  if(!exact(st,scopeKeys)||st.operatingStreetId!==operatingStreetId||!uuid(st.worldId)||
     !isStreetRulePair(st.ruleModuleId,st.settingsVersionId)||
     st.state!=='active'||!Number.isSafeInteger(st.lifecycleRevision)||st.lifecycleRevision<1)fail('PLATFORM_ACTIVE_SCOPE_INVALID');
  return Object.freeze({accountId:master.accountId,...st});
 }
 // Immutable first binding revision. No rebind/closure policy is inferred.
 // This is E metadata, not reusable D Session/actor/CAS authorization.
 function readAuthenticatedBinding(args){
  const s=resolveScope(args);if(!s)return null;
  const find=()=>intentStore.listIntents().find(r=>r.accountId===s.accountId&&r.operatingStreetId===s.operatingStreetId);
  const row=find();
  if(!row)return null;
  if(row.worldId!==s.worldId)fail('PLATFORM_BINDING_SCOPE_CONFLICT');
  if(row.state!=='committed')return null;
  if(!row.receipt||row.receipt.worldId!==s.worldId||row.receipt.operationId!==row.operationId||
     !Number.isSafeInteger(row.receipt.shopId)||row.receipt.shopId<100)fail('PLATFORM_BINDING_RECEIPT_INVALID');
  const after=resolveScope(args);
  if(!same(s,after,['accountId',...scopeKeys])||JSON.stringify(find())!==JSON.stringify(row))fail('PLATFORM_SCOPE_CHANGED');
  return Object.freeze({accountId:s.accountId,operatingStreetId:s.operatingStreetId,worldId:s.worldId,
   shopId:row.receipt.shopId,bindingRevision:1});
 }
 return Object.freeze({resolveScope,readAuthenticatedBinding});
}
