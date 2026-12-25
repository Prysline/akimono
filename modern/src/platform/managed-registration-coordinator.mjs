/** E3.3 trusted server composition with D106 managed publisher.
 * No route, master credential issuer, active lifecycle authority or D save write.
 * resolveScope MUST authenticate the request and read the current active street.
 */
import {isStreetRulePair} from './street-rule-profiles.mjs';
const fail=code=>{throw Object.assign(new Error(code),{code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
const street=s=>typeof s==='string'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const account=s=>typeof s==='string'&&/^account-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const scopeKeys=['accountId','operatingStreetId','worldId','ruleModuleId','settingsVersionId','state','lifecycleRevision'];
const identityKeys=['accountId','operatingStreetId','worldId','operationId'];
const intentKeys=[...identityKeys,'ruleModuleId','settingsVersionId'];
const bodyKeys=['expectedRevision','ownerName','shopName','icon','password','confirmation'];
const same=(a,b,keys)=>a&&b&&keys.every(k=>a[k]===b[k]);
const pick=(o,keys)=>Object.freeze(Object.fromEntries(keys.map(k=>[k,o[k]])));
const receiptKeys=[...intentKeys,'shopId','generation','revision','state','reloadVerified'];
const metadataReceiptKeys=['operationId','worldId','shopId','generation','revision'];
function checkedReceipt(v,intent){
 if(!exact(v,receiptKeys)||!same(v,intent,intentKeys)||v.state!=='committed'||v.reloadVerified!==true||
    !Number.isSafeInteger(v.shopId)||v.shopId<100||!positive(v.generation)||!positive(v.revision))
  fail('D_PLATFORM_RECEIPT_UNVERIFIED');
 return pick(v,receiptKeys);
}
export function createManagedRegistrationCoordinator({intentStore,resolveScope,readPublisher}={}){
 if(!intentStore||['withBindingLease','reserve','listIntents','recordCommitted'].some(k=>typeof intentStore[k]!=='function')||
    typeof resolveScope!=='function'||typeof readPublisher!=='function')throw new TypeError('trusted registration ports required');
 const calls=new WeakMap();
 function scope(request,id){
  const s=resolveScope({request,operatingStreetId:id});
  if(!exact(s,scopeKeys)||s.operatingStreetId!==id||!account(s.accountId)||!uuid(s.worldId)||
     !isStreetRulePair(s.ruleModuleId,s.settingsVersionId)||
     s.state!=='active'||!positive(s.lifecycleRevision))fail('PLATFORM_REGISTRATION_SCOPE_DENIED');
  return pick(s,scopeKeys);
 }
 function current(c){
  if(!same(scope(c.request,c.scope.operatingStreetId),c.scope,scopeKeys)||
     readPublisher(c.scope)!==c.publisher)fail('PLATFORM_REGISTRATION_SCOPE_CHANGED');
  const row=intentStore.listIntents().find(r=>same(r,c.intent,identityKeys));
  if(!row)fail('PLATFORM_REGISTRATION_INTENT_LOST');
  return row;
 }
 // D receives only an opaque, temporary server context. Recheck the actual
 // authenticated scope and durable intent on every D authorization callback,
 // including after KDF. It cannot be obtained from a browser field.
 function authorizeIntent({context,intent}={}){
  const c=context&&calls.get(context);
  if(!c||!exact(intent,intentKeys)||!same(c.intent,intent,intentKeys))return false;
  try{current(c);return true}catch{return false}
 }
 async function run({request,selection,body},recover){
  if(!exact(selection,['operatingStreetId'])||!street(selection.operatingStreetId))fail('INVALID_STREET_SELECTION');
  if(!recover&&!exact(body,bodyKeys))fail('INVALID_PLATFORM_REGISTRATION_BODY');
  // Snapshot only for this invocation; no password, name or submission is
  // persisted by E. D validates the source request and immutable committed submission.
  const submission=recover?null:pick(body,bodyKeys);
  const first=scope(request,selection.operatingStreetId);
  return intentStore.withBindingLease(first.accountId,first.operatingStreetId,async()=>{
   const s=scope(request,first.operatingStreetId);
   if(!same(first,s,scopeKeys))fail('PLATFORM_REGISTRATION_SCOPE_CHANGED');
   const publisher=readPublisher(s);
   if(!publisher||typeof publisher.inspectPlatformRegistration!=='function'||
      typeof publisher.registerPlatformOwner!=='function')fail('D_MANAGED_REGISTRATION_UNAVAILABLE');
   const identity=pick(s,['accountId','operatingStreetId','worldId']);
   const row=recover?intentStore.listIntents().find(r=>same(r,identity,Object.keys(identity))):intentStore.reserve(identity);
   if(!row)fail('PLATFORM_REGISTRATION_INTENT_MISSING');
   const intent=Object.freeze({...pick(row,identityKeys),ruleModuleId:s.ruleModuleId,settingsVersionId:s.settingsVersionId});
   const context=Object.freeze({}),c={request,scope:s,publisher,intent};
   calls.set(context,c);
   try{
    current(c);
    const before=publisher.inspectPlatformRegistration({context,intent});
    if(before===null&&row.state==='committed')fail('D_PLATFORM_RECEIPT_MISSING');
    const prior=before===null?null:checkedReceipt(before,intent);
    if(prior&&row.state==='committed'&&!same(row.receipt,prior,metadataReceiptKeys))fail('D_PLATFORM_RECEIPT_CONFLICT');
    if(recover){
     if(prior===null)return Object.freeze({state:'pending',operationId:intent.operationId});
     current(c);
     return intentStore.recordCommitted(pick(intent,identityKeys),pick(prior,metadataReceiptKeys));
    }
    // D checks the original submission on committed retry; it never resets
    // credentials or issues resources. No retry loop on uncertain outcomes.
    const result=await publisher.registerPlatformOwner({context,intent,request,body:submission});
    current(c);
    if(result?.ok===false){
     if(typeof result.code!=='string'||!/^[A-Z_]+$/.test(result.code))fail('D_PLATFORM_RESULT_INVALID');
     return Object.freeze({state:'denied',code:result.code,operationId:intent.operationId});
    }
    if(result?.ok!==true||!['COMMITTED','PLATFORM_REGISTRATION_ALREADY_COMMITTED'].includes(result.code))fail('D_PLATFORM_RESULT_INVALID');
    const returned=checkedReceipt(result.receipt,intent);
    if(prior&&!same(prior,returned,receiptKeys))fail('D_PLATFORM_RECEIPT_CONFLICT');
    // Independently reload D's signed receipt; an HTTP success or a return
    // value alone cannot create a binding in E.
    const committed=checkedReceipt(publisher.inspectPlatformRegistration({context,intent}),intent);
    if(!same(returned,committed,receiptKeys))fail('D_PLATFORM_RECEIPT_CONFLICT');
    current(c);
    return intentStore.recordCommitted(pick(intent,identityKeys),pick(committed,metadataReceiptKeys));
   }finally{calls.delete(context)}
  });
 }
 // Server-private read of an already committed E binding and the same D
 // durable receipt. No reservation, reconciliation, credential or session
 // issuance. The opaque context exists only for the synchronous D inspection.
 async function observeCommitted({request,selection}={}){
  if(!exact(selection,['operatingStreetId'])||!street(selection.operatingStreetId))fail('INVALID_STREET_SELECTION');
  const first=scope(request,selection.operatingStreetId);
  return intentStore.withBindingLease(first.accountId,first.operatingStreetId,()=>{
   const s=scope(request,first.operatingStreetId);
   if(!same(first,s,scopeKeys))fail('PLATFORM_REGISTRATION_SCOPE_CHANGED');
   const row=intentStore.listIntents().find(r=>r.accountId===s.accountId&&r.operatingStreetId===s.operatingStreetId);
   if(!row||row.state!=='committed')fail('PLATFORM_COMMITTED_BINDING_REQUIRED');
   if(row.worldId!==s.worldId)fail('PLATFORM_BINDING_SCOPE_CONFLICT');
   const publisher=readPublisher(s);
   if(!publisher||typeof publisher.inspectPlatformRegistration!=='function')fail('D_MANAGED_REGISTRATION_UNAVAILABLE');
   const intent=Object.freeze({...pick(row,identityKeys),ruleModuleId:s.ruleModuleId,settingsVersionId:s.settingsVersionId});
   const context=Object.freeze({}),c={request,scope:s,publisher,intent};
   calls.set(context,c);
   try{
    current(c);
    const found=publisher.inspectPlatformRegistration({context,intent});
    if(found===null)fail('D_PLATFORM_RECEIPT_MISSING');
    const receipt=checkedReceipt(found,intent),after=current(c);
    if(after.state!=='committed'||!same(row.receipt,receipt,metadataReceiptKeys)||
       !same(after.receipt,receipt,metadataReceiptKeys))fail('D_PLATFORM_RECEIPT_CONFLICT');
    return Object.freeze({accountId:s.accountId,operatingStreetId:s.operatingStreetId,worldId:s.worldId,
     settingsVersionId:s.settingsVersionId,lifecycleRevision:s.lifecycleRevision,shopId:receipt.shopId,
     bindingRevision:1});
   }finally{calls.delete(context)}
  });
 }
 return Object.freeze({authorizeIntent,register:args=>run(args??{},false),reconcile:args=>run(args??{},true),observeCommitted});
}
