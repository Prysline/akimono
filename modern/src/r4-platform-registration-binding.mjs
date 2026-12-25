/** Private E/D registration intent and immutable committed receipt.
 * No master-account authority here: E must authorize a durable intent under
 * its street/account lease. D binds it to the SAME signed credential/world
 * generation. Nothing here is a player HTTP DTO or a standalone save.
 */
import {isStreetRulePair} from './platform/street-rule-profiles.mjs';
const keys=['operatingStreetId','accountId','worldId','ruleModuleId','settingsVersionId','operationId'];
const fields=[...keys,'initialOwnerName','initialShopName','initialIcon','createdGeneration','createdRevision'];
const exact=(o,ks)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===ks.length&&ks.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
export const isOperatingStreetId=s=>typeof s==='string'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const account=s=>typeof s==='string'&&/^account-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const name=(s,max)=>typeof s==='string'&&[...s].length>0&&[...s].length<=max&&!/[,:;\t\r\n<>&\0]/u.test(s);
const pick=(o,ks)=>Object.fromEntries(ks.map(k=>[k,o[k]]));
const fail=()=>{throw new RangeError('R4 private platform registration binding invalid');};
export function validatePlatformRegistrationIntent(o){
 if(!exact(o,keys)||!isOperatingStreetId(o.operatingStreetId)||!account(o.accountId)||
    !uuid(o.worldId)||!uuid(o.operationId)||!isStreetRulePair(o.ruleModuleId,o.settingsVersionId))fail();
 return Object.freeze(pick(o,keys));
}
export function validatePlatformRegistrationBinding(o,binding){
 if(!exact(o,fields))fail();
 const intent=validatePlatformRegistrationIntent(pick(o,keys));
 if(intent.worldId!==binding?.worldId||intent.ruleModuleId!==binding?.streetId||
    !name(o.initialOwnerName,12)||!name(o.initialShopName,20)||[...o.initialShopName].length<4||
    !Number.isSafeInteger(o.initialIcon)||o.initialIcon<0||
    !positive(o.createdGeneration)||!positive(o.createdRevision))fail();
 return Object.freeze(pick(o,fields));
}
export function createPlatformRegistrationBinding({intent,credentialBinding,body,generation,revision}){
 return validatePlatformRegistrationBinding({...validatePlatformRegistrationIntent(intent),
  initialOwnerName:body.ownerName,initialShopName:body.shopName,initialIcon:body.icon,
  createdGeneration:generation,createdRevision:revision},credentialBinding);
}
export const samePlatformRegistrationIntent=(a,b)=>keys.every(k=>a?.[k]===b?.[k]);
export const samePlatformRegistrationSubmission=(record,body)=>body!==null&&typeof body==='object'&&
 record.initialOwnerName===body.ownerName&&record.initialShopName===body.shopName&&record.initialIcon===body.icon;
export function platformRegistrationReceipt(record){
 const p=validatePlatformRegistrationBinding(record.platformBinding,record.binding);
 return Object.freeze({...pick(p,keys),shopId:record.binding.shopId,
  generation:p.createdGeneration,revision:p.createdRevision,state:'committed',reloadVerified:true});
}
// Consecutive signed generations must not attach a new platform identity to
// an existing shop, drop one, or rewrite the operation receipt. An identity
// ends only together with its shop, whose removal the history lineage proves.
export function platformRegistrationLineageCompatible(older,newer){
 const before=new Map(older.ownerCredentials.map(r=>[r.binding.shopId,r]));
 const after=new Map(newer.ownerCredentials.map(r=>[r.binding.shopId,r]));
 for(const [id,r] of before){
  const next=after.get(id);
  if(r.platformBinding||next?.platformBinding){
   if(!next&&!newer.world.shops.some(s=>s.id===id))continue;
   if(!next||JSON.stringify(r.platformBinding)!==JSON.stringify(next.platformBinding))return false;
  }
 }
 for(const [id,r] of after){
  if(!before.has(id)&&r.platformBinding){
   const p=r.platformBinding;
   if(!(p.createdGeneration>older.generation&&p.createdGeneration<=newer.generation&&
        p.createdRevision>older.world.revision&&p.createdRevision<=newer.world.revision))return false;
  }
 }
 return true;
}
