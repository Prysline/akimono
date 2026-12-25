/** HTTP DTO boundary after D's existing origin, cookie and body guards.
 * Existing /army, /palace and /lord public/read routes remain unchanged.
 * No local world read, authentication, random draw, retry or publication. */
import {MAX_GOODS_ID} from './platform/street-rule-profiles.mjs';
import {parseAccountArmyPersonnelCommand} from './original-r4-army-personnel.mjs';
import {parseAccountArmyConflictCommand} from './original-r4-army-conflict.mjs';
import {parseAccountPalaceMissionCommand} from './original-r4-palace-mission.mjs';
import {parseAccountLordOfficeCommand} from './b-account-lord-office-effect.mjs';
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=n=>Number.isSafeInteger(n)&&n>=0,pos=n=>nat(n)&&n>0,signed=Number.isSafeInteger,str=x=>typeof x==='string',bool=x=>typeof x==='boolean';
const id=n=>nat(n)&&n>=100;
const fields=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x[k]]));
const fail=()=>{throw new RangeError('Account external office HTTP: invalid DTO')};
const unavailable=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
const denied=()=>({ok:false,code:'OWNER_SESSION_DENIED'});
const bad=()=>({ok:false,code:'BAD_REQUEST'});
const refusal=r=>{if(!plain(r)||r.ok!==false||!str(r.code))fail();return {ok:false,code:r.code}};
const personnel=['hire-army','fire-army'],conflict=['start-rebellion','join-rebellion','dispatch-guard'];
const lord=['lord-inside','lord-tax-side','lord-tax-reset','lord-outside','lord-outdel','lord-expose'];
function options(x){
 if(!Array.isArray(x))fail();
 let last=0;
 return x.map(o=>{if(!plain(o)||!pos(o.count)||o.count<=last||!str(o.label))fail();last=o.count;return fields(o,['count','label'])});
}
export function projectAccountLordOfficeHttpResult(r){
 if(!plain(r)||r.ok!==true||r.code!=='LORD_OFFICE_VIEW'||!nat(r.revision)||!id(r.shopId)||
    !bool(r.submissionAvailable)||!nat(r.taxForecast)||!signed(r.money)||!nat(r.taxRate)||r.taxRate>40||
    ![r.devem,r.safem,r.army,r.regularArmy,r.volunteerArmy].every(nat)||
    r.army!==r.regularArmy+r.volunteerArmy||!str(r.sourceArmyHeadline)||!signed(r.unitUpkeep)||!signed(r.upkeep)||
    ![r.canHire,r.canFire,r.canExpose].every(bool)||!(r.exposeReason===null||['army','funds','rebellion'].includes(r.exposeReason))||
    r.canExpose!==(r.exposeReason===null)||!Array.isArray(r.targets)||!r.targets.every(id)||
    new Set(r.targets).size!==r.targets.length||!r.targets.includes(r.shopId)||!Array.isArray(r.targetShops)||
    r.targetShops.length!==r.targets.length)fail();
 const targetShops=r.targetShops.map((s,i)=>{
  if(!plain(s)||s.shopId!==r.targets[i]||!str(s.shopName)||!['',0,1,2].includes(s.taxMode)||!bool(s.canExpose)||(!r.canExpose&&s.canExpose))fail();
  return fields(s,['shopId','shopName','taxMode','canExpose']);
 });
 const hireOptions=options(r.hireOptions),fireOptions=options(r.fireOptions);
 if((!r.canHire&&hireOptions.length)||(!r.canFire&&fireOptions.length))fail();
 // Public target names and fiscal form state only; never expose authority,
 // session, complete rows, file bytes or private rank/stock/credentials.
 return {...fields(r,['ok','code','revision','shopId','submissionAvailable','taxForecast','money','taxRate','devem','safem',
  'army','regularArmy','volunteerArmy','sourceArmyHeadline','unitUpkeep','upkeep','canHire','canFire','canExpose','exposeReason']),
  targets:[...r.targets],targetShops,hireOptions,fireOptions};
}
export function projectAccountExternalCommit(r,body){
 // D's true publisher returns the same COMMITTED result envelope as the
 // existing owner commerce methods. Never serialize r.world or raw details.
 if(!plain(r)||r.ok!==true||r.code!=='COMMITTED'||!nat(r.world?.revision)||
    r.world.revision!==body.expectedRevision+1||!plain(r.details)||!id(r.details.shopId)||
    r.details.action!==body.command.kind)fail();
 const d=r.details,k=body.command.kind;
 let detail;
 if(personnel.includes(k)){
  if(!pos(d.count)||!nat(d.unitPrice)||!nat(d.cost)||!nat(d.armyBefore)||!nat(d.armyAfter)||
     d.timeSeconds!==(k==='hire-army'?2400:600)||
     (k==='hire-army'?(![1000,1500].includes(d.unitPrice)||d.cost!==d.count*d.unitPrice||d.armyAfter!==d.armyBefore+d.count):
      (d.unitPrice!==0||d.cost!==0||d.armyAfter!==d.armyBefore-d.count)))fail();
  detail=fields(d,['action','shopId','count','unitPrice','cost','timeSeconds','armyBefore','armyAfter']);
 }else if(conflict.includes(k)){
  if(!pos(d.armyBefore)||!nat(d.armyAfter)||d.timeSeconds!==(k==='start-rebellion'?1800:1200)||
     d.armyAfter!==(k==='dispatch-guard'?0:d.armyBefore))fail();
  detail=fields(d,['action','shopId','timeSeconds','armyBefore','armyAfter']);
 }else if(k==='complete-palace-mission'){
  if(!nat(d.point)||d.point<20000||![d.missionIndex,d.nextMissionIndex].every(n=>nat(n)&&n<=5)||
     !pos(d.itemId)||d.itemId>MAX_GOODS_ID||!pos(d.consumedCount)||!nat(d.dignityBefore)||d.dignityAfter!==d.dignityBefore+1)fail();
  detail=fields(d,['action','shopId','point','missionIndex','nextMissionIndex','itemId','consumedCount','dignityBefore','dignityAfter']);
 }else if(lord.includes(k)){
  if(![d.taxRateBefore,d.taxRateAfter].every(n=>nat(n)&&n<=40)||(k!=='lord-inside'&&d.taxRateBefore!==d.taxRateAfter))fail();
  detail=fields(d,['action','shopId','taxRateBefore','taxRateAfter']);
 }else fail();
 return {ok:true,code:'COMMITTED',revision:r.world.revision,details:detail};
}
export async function dispatchAccountExternalOfficeHttp({method,path,publisher,request,body}={}){
 const routes=new Map([['/army/mutate','mutateOwnerArmy'],['/palace/mutate','mutateOwnerPalace'],['/lord/office/mutate','mutateOwnerLordOffice']]);
 if(path!=='/lord/office'&&!routes.has(path))return null;
 if(path==='/lord/office'){
  if(method!=='GET'||typeof publisher?.readLordOffice!=='function')return unavailable();
  if(!request||typeof request.token!=='string'||!request.token)return denied();
  const r=await publisher.readLordOffice({request});
  return r?.ok===false?refusal(r):projectAccountLordOfficeHttpResult(r);
 }
 const name=routes.get(path);
 if(method!=='POST'||typeof publisher?.[name]!=='function')return unavailable();
 if(!request||typeof request.token!=='string'||!request.token)return denied();
 let decoded;
 try{
  decoded=path==='/army/mutate'?(personnel.includes(body?.command?.kind)?parseAccountArmyPersonnelCommand(body):parseAccountArmyConflictCommand(body)):
   path==='/palace/mutate'?parseAccountPalaceMissionCommand(body):parseAccountLordOfficeCommand(body);
 }catch{return bad()}
 // Exactly one publisher call. Propagate publication uncertainty/recovery
 // exceptions to the existing D handler; no retry or re-read on failure.
 const r=await publisher[name]({request,body:decoded});
 return r?.ok===false?refusal(r):projectAccountExternalCommit(r,decoded);
}
