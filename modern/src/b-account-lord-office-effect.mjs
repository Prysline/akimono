/** Source-backed stable owner office effect. No publisher, authentication,
 * CAS, file writes, clock or independent fiscal ledger. */
import {reviewLordInside,projectLordInside} from './original-r4-lord-inside.mjs';
import {reviewLordGuard,describeLordGuard,projectLordGuard} from './original-r4-lord-guard.mjs';
import {reviewLordTaxPolicy,projectLordTaxPolicyForActiveStreet} from './original-r4-lord-tax-policy.mjs';
const reviews=new WeakMap();
const fail=m=>{throw new RangeError('Account lord office: '+m)};
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=n=>Number.isSafeInteger(n)&&n>=0,pos=n=>nat(n)&&n>0;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const fields=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x[k]]));
const townKeys=['leader','money','in','out','develop','devem','safety','safem','army','robina','robinb'];
const modes=['normal','free','double'];
const msg=(key,...args)=>({key,args});
const military=['lord-outside','lord-outdel','lord-expose'];
export function reviewAccountLordOffice(sources){
 if(!exact(sources,['view','command','calc','config']))fail('exact frozen sources required');
 const review=Object.freeze({committable:false});
 reviews.set(review,{inside:reviewLordInside(sources.command),guard:reviewLordGuard(sources),policy:reviewLordTaxPolicy(sources.command)});
 return review;
}
export function parseAccountLordOfficeCommand(body){
 if(!exact(body,['expectedRevision','command'])||!nat(body.expectedRevision)||!plain(body.command))fail('request envelope');
 const c=body.command;
 switch(c.kind){
  case 'lord-inside':
   if(!exact(c,['kind','taxrate','devem','safem'])||
      ![c.taxrate,c.devem,c.safem].every(v=>typeof v==='string'&&/^[0-9]+$/.test(v)))fail('inside fields');
   break;
  case 'lord-tax-side':
   if(!exact(c,['kind','targetShopId','mode'])||!pos(c.targetShopId)||!modes.includes(c.mode))fail('tax side fields');
   break;
  case 'lord-tax-reset':
   if(!exact(c,['kind']))fail('reset fields');
   break;
  case 'lord-outside':case 'lord-outdel':
   if(!exact(c,['kind','cnt1','cnt2'])||!nat(c.cnt1)||!nat(c.cnt2))fail('guard quantity fields');
   break;
  case 'lord-expose':
   if(!exact(c,['kind','targetShopId'])||!pos(c.targetShopId))fail('expose fields');
   break;
  default:fail('unknown lord command');
 }
 return structuredClone(body);
}
function context({review,world,actor,taxRate}){
 const r=reviews.get(review);
 if(!r||world?.schema!=='akimono.memory-world.v2'||world.events!==null||
    !nat(world.revision)||!pos(world.nowSeconds)||!Array.isArray(world.shops)||!world.shops.length||
    world.shops.some(s=>!plain(s)||!pos(s.id)||!nat(s.status))||
    new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('full committed street required');
 if(!actor||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.revision!==world.revision||
    !nat(actor.shopId)||actor.shopId<100||typeof actor.ownerName!=='string')fail('authenticated stable owner required');
 const active=world.shops.filter(s=>s.status===1),shop=active.find(s=>s.id===actor.shopId&&s.name===actor.ownerName);
 const t=world.period?.town,events=world.period?.eventState;
 // taxRate is the D-decoded committed play header, not request data.
 // If a fiscal disk rate is also represented, it must agree.
 const disk=world.period?.disk;
 if(!plain(t)||townKeys.some(k=>!Object.hasOwn(t,k)||!Number.isSafeInteger(t[k])||(!['money','out','develop','safety'].includes(k)&&t[k]<0))||
    !plain(events)||Object.values(events).some(n=>!nat(n))||!nat(taxRate)||taxRate>40||
    (disk&&Object.hasOwn(disk,'lordTaxRate')&&disk.lordTaxRate!==taxRate))fail('committed town, event and tax context required');
 if(!shop||t.leader!==shop.id)fail('current lord required');
 const town=fields(t,townKeys),eventState=events.rebel?{rebel:events.rebel}:{};
 return {r,active,shop,town,eventState,guardFixture:{revision:world.revision,lasttime:world.nowSeconds,
   taxRate,actorId:shop.id,town,eventState:events,shops:active.map(s=>fields(s,['id','name','shopname','rank','taxtoday']))}};
}
export function describeAccountLordOffice(input){
 const {r,guardFixture,shop,active}=context(input);
 const view=describeLordGuard({reviewed:r.guard,fixture:guardFixture});
 return {ok:true,code:'LORD_OFFICE_VIEW',revision:input.world.revision,shopId:shop.id,
  ...view,targetShops:active.map(s=>({shopId:s.id,shopName:s.shopname,taxMode:s.taxmode??'',canExpose:view.canExpose&&s.rank>=2000})),
  submissionAvailable:false};
}
export function materializeAccountLordOfficeEffect(input={}){
 const {expectedRevision,command}=parseAccountLordOfficeCommand(input.body);
 if(expectedRevision!==input.world?.revision)fail('exact revision required');
 const {r,active,shop,town,eventState,guardFixture}=context(input),world=input.world;
 const {kind}=command;let taxRate=input.taxRate,nextTown=town,changes=new Map(),logCalls=[];
 if(kind==='lord-inside'){
   const x=projectLordInside({reviewed:r.inside,fixture:{revision:expectedRevision,taxRate,town,
    actor:fields(shop,['id','name','money','time']),eventState},command:{...command,expectedRevision,actorId:shop.id}});
   nextTown=x.fixture.town;taxRate=x.fixture.taxRate;
   if(x.receipt.logs.length)logCalls=[[2,0,msg('領主%1は街の税率を%2%に%3。',shop.name,taxRate,msg(input.taxRate>taxRate?'引き下げました':'引き上げました'))]];
 }else if(military.includes(kind)){
   const q=describeLordGuard({reviewed:r.guard,fixture:guardFixture});
   if(!(kind==='lord-expose'?q.canExpose:kind==='lord-outside'?q.canHire:q.canFire))fail('original office view gate');
   const target=kind==='lord-expose'?active.find(s=>s.id===command.targetShopId):null;
   const x=projectLordGuard({reviewed:r.guard,fixture:guardFixture,command:{kind:kind.slice(5),expectedRevision,actorId:shop.id,
     ...(kind==='lord-expose'?{targetId:command.targetShopId}:{cnt1:command.cnt1,cnt2:command.cnt2})}});
   if(!x.ok)fail('original guard refusal '+x.reason);
   nextTown=x.fixture.town;
   if(kind==='lord-expose'){
    changes.set(target.id,{rank:x.fixture.shops.find(s=>s.id===target.id).rank});
    logCalls=[[2,0,msg('領主%1は%2に対して取り締まりを行いました。',shop.name,target.shopname)]];
   }
 }else{
   const fiscalRows=active.map(s=>({...fields(s,['id','name','shopname']),...(Object.hasOwn(s,'taxmode')?{taxmode:s.taxmode}:{})}));
   const x=projectLordTaxPolicyForActiveStreet({reviewed:r.policy,fixture:{revision:expectedRevision,leader:town.leader,actorId:shop.id,taxRate,shops:fiscalRows,eventState},
     command:{kind,expectedRevision,actorId:shop.id,...(kind==='lord-tax-side'?{targetId:command.targetShopId,mode:command.mode}:{})}});
   for(const s of x.fixture.shops)changes.set(s.id,{taxmode:s.taxmode});
   // taxside's raw PushLog takes extra args; original log sink ignores
   // them, unlike l() calls. Preserve exact arity, not a translated guess.
   logCalls=kind==='lord-tax-reset'?[[2,0,msg('領主%1は倍税や免税をすべて取りやめました。',shop.name)]]:x.logs;
 }
 const shops=world.shops.map(s=>{
  const copy=structuredClone(s),patch=changes.get(s.id);
  if(patch)for(const [key,value] of Object.entries(patch)){if(value===undefined)delete copy[key];else copy[key]=value}
  return copy;
 });
 return {committable:false,expectedRevision,expectedTaxRate:input.taxRate,expectedTown:structuredClone(world.period.town),
  shops,town:{...structuredClone(world.period.town),...nextTown},taxRate,dataWrite:true,logCalls,
  receipt:{action:kind,shopId:shop.id,taxRateBefore:input.taxRate,taxRateAfter:taxRate},
  stages:[...logCalls.map(()=> 'push-log'),'renew-log','data-write','commit-request','unlock']};
}
