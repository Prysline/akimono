/** E3.1 server-private scope preflight candidate. Not an authentication,
 * account binding, activation, or mutation authority. No route calls this. */
import {isStreetRulePair} from './street-rule-profiles.mjs';
import {isStableOwnerSessionAuthority} from '../r4-stable-owner-sessions.mjs';
import {validateMemoryWorld,encodeMemorySnapshot,PERIOD_WORLD_SCHEMA} from '../game-core-contract.mjs';

const fail=code=>{throw Object.assign(new Error(code),{code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d&&d.enumerable&&Object.hasOwn(d,'value')});
const streetId=s=>typeof s==='string'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const accountId=s=>typeof s==='string'&&/^account-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const worldId=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
const int=(x,min)=>Number.isSafeInteger(x)&&x>=min;
const streetKeys=['operatingStreetId','settingsVersionId','ruleModuleId','worldId','state','lifecycleRevision'];
const bindingKeys=['accountId','operatingStreetId','worldId','shopId','bindingRevision'];
const copy=(o,keys)=>Object.freeze(Object.fromEntries(keys.map(k=>[k,o[k]])));
const same=(a,b,keys)=>keys.every(k=>a[k]===b[k]);

export function createOwnerScopePreflight({readActiveStreet,readAuthenticatedBinding,readWorldPort}={}){
 if([readActiveStreet,readAuthenticatedBinding,readWorldPort].some(fn=>typeof fn!=='function'))throw new TypeError('trusted synchronous scope readers required');
 function street(id){
  const row=readActiveStreet(id);
  // Verified initialization alone is NOT an active street.
  if(!exact(row,streetKeys)||row.operatingStreetId!==id||row.state!=='active'||
     !isStreetRulePair(row.ruleModuleId,row.settingsVersionId)||
     !worldId(row.worldId)||!int(row.lifecycleRevision,1))fail('STREET_NOT_ACTIVE');
  return copy(row,streetKeys);
 }
 function binding(request,st){
  // This future trusted reader must resolve master identity from the request and
  // the committed unique active account/street binding, never from user fields.
  const row=readAuthenticatedBinding({request,operatingStreetId:st.operatingStreetId});
  if(!exact(row,bindingKeys)||!accountId(row.accountId)||row.operatingStreetId!==st.operatingStreetId||
     row.worldId!==st.worldId||!int(row.shopId,100)||!int(row.bindingRevision,1))fail('PLATFORM_BINDING_DENIED');
  return copy(row,bindingKeys);
 }
 function resolve({request,selection}={}){
  // The client may select a street, not an account, shop, path, or World ID.
  if(!exact(selection,['operatingStreetId'])||!streetId(selection.operatingStreetId))fail('INVALID_STREET_SELECTION');
  const st=street(selection.operatingStreetId),owner=binding(request,st);
  const port=readWorldPort(st);
  if(!port||typeof port.readWorld!=='function'||!isStableOwnerSessionAuthority(port.sessions))fail('D_SCOPE_UNAVAILABLE');
  const world=validateMemoryWorld(port.readWorld());
  if(world.schema!==PERIOD_WORLD_SCHEMA||world.worldId!==st.worldId||world.streetId!==st.ruleModuleId)fail('D_WORLD_SCOPE_MISMATCH');
  let actor;
  try{actor=port.sessions.resolveAuthenticatedActor({request,world})}catch{fail('D_OWNER_SESSION_DENIED')}
  if(actor.worldId!==st.worldId||actor.streetId!==st.ruleModuleId||actor.shopId!==owner.shopId||
     actor.revision!==world.revision||!world.shops.some(s=>s.id===owner.shopId&&s.name===actor.ownerName&&s.status===1))fail('D_OWNER_SCOPE_MISMATCH');
  const afterStreet=street(st.operatingStreetId),afterOwner=binding(request,afterStreet);
  if(!same(st,afterStreet,streetKeys)||!same(owner,afterOwner,bindingKeys)||
     encodeMemorySnapshot(port.readWorld())!==encodeMemorySnapshot(world))fail('PLATFORM_SCOPE_CHANGED');
  // Evidence of a preflight only, not a reusable capability or CAS authorization.
  // D must independently recheck the actual session and current world on every operation.
  return Object.freeze({accountId:owner.accountId,operatingStreetId:st.operatingStreetId,
    worldId:st.worldId,ruleModuleId:st.ruleModuleId,shopId:owner.shopId,
    worldRevision:world.revision,lifecycleRevision:st.lifecycleRevision,bindingRevision:owner.bindingRevision});
 }
 return Object.freeze({resolve});
}
