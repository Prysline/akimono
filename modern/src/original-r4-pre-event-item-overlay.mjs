import {STANDARD_STREET_PROFILE,URON_STREET_PROFILE,streetSourcePins} from './platform/street-rule-profiles.mjs';
import {isStreetTurnRules} from './original-r4-street-turn.mjs';
import {turnSaleRules} from './original-b41-playable-sale.mjs';
import {selectOriginalOwnerReadShop} from './original-r4-owner-read-scope.mjs';
import {isReviewedNormalCommerceItems} from './reviewed-normal-commerce-items.mjs';
/** R4 DataRead overlay for the common single-shop pre-EVENT stage.
 * No EVENT transition, acquisition proof or commit authority is granted.
 */
import {createHash} from 'node:crypto';
import {reviewOriginalCompiledEventCatalog} from './original-event-compiled-catalog.mjs';
import {reviewR4EventItemParams,projectR4EventItemParams} from './original-r4-event-item-param.mjs';
import {validateOriginalPeriodSeed} from './original-period-world-seed.mjs';
import {loadStandardStreetModel} from './standard-street-model.mjs';
import {R4_MANUAL_COMMERCE_EVENT_CODES,reviewManualCommerceEvents,projectManualCommerceEventItems,reviewedManualSaleRule,isReviewedManualSaleRule} from './original-r4-manual-commerce-events.mjs';
const fail=s=>{throw new RangeError('R4 DataRead ITEM overlay: '+s)};
const reviews=new WeakSet(),overlays=new WeakSet();
const durable=['boom-posyon','ken-sale','tate-sale','yoroi-sale','tue-sale','plusdown-yakusou','plusup-tetu','plusup-misuriru','plusup-oriharukon','happy','rebel',...R4_MANUAL_COMMERCE_EVENT_CODES];
// Timed EVENTs of the udon street. Which street may have which is checked
// against its own catalog by validateR4PreEventPeriod.
const anyDurable=new Set([...durable,...URON_STREET_PROFILE.timedEvents]);
const manual=code=>R4_MANUAL_COMMERCE_EVENT_CODES.includes(code);
const pins={itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',rebelDsl:'923634e58a05beca9ab004515fc7669d53a1ba3a',compilerSource:'1da8cce1e76ad6159325a37faec68efaa82c7f69',turnSource:'b8a4980275f475a952846a8d6072fad45f8dff50',readSource:'e7a8add7b0291901e71fe797783b664dff1568a0'};
/** turnRules: the reviewed turn rules of a street other than the standard one. */
export function reviewR4PreEventItemOverlay(sources,turnRules=null){
  if(turnRules!==null&&!isStreetTurnRules(turnRules))fail('reviewed street turn rules');
  const profile=turnRules?.profile??STANDARD_STREET_PROFILE;
  for(const [k,sha] of Object.entries(streetSourcePins(pins,profile))){
    const s=sources[k];
    if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
  }
  const {itemDsl,rebelDsl,compilerSource,turnSource,readSource}=sources;
  const catalog=turnRules?.eventCatalog??reviewOriginalCompiledEventCatalog({itemDsl,rebelDsl,compilerSource,turnSource});
  const params=turnRules?.params??reviewR4EventItemParams({catalog,compilerSource,model:loadStandardStreetModel(itemDsl,rebelDsl)});
  if(!readSource.includes('foreach(keys(%DTevent)){require(GetPath($ITEM_DIR,"event",$_));}'))fail('DataRead order drift');
  const r=Object.freeze({profile,catalog,params,manual:turnRules?null:reviewManualCommerceEvents({itemDsl,rebelDsl,compilerSource,turnSource,readSource}),
    durable:Object.freeze(turnRules?catalog.compiled.filter(e=>turnRules.timed(e.code)||e.code==='rebel').map(e=>e.code):durable),committable:false});reviews.add(r);return r;
}
// Candidate-only city shape. It conveys no runtime authorization; the
// continuation coordinator keeps its own private source lineage.
function isCandidateSettledPeriod(p){
  const keys=['source','state','periodSeconds','clockShiftSeconds','settledCount','lastSettledBoundarySeconds','dtPeople','town','eventState'];
  const fields=['leader','money','in','out','develop','devem','safety','safem','army','robina','robinb','people'];
  return p?.source==='standard-street-original-period-bootstrap.v1'&&p.state==='source-cross-period-candidate-not-committed'&&Object.keys(p).length===keys.length&&keys.every(k=>Object.hasOwn(p,k))&&p.periodSeconds===129600&&p.clockShiftSeconds===10800&&Number.isSafeInteger(p.settledCount)&&p.settledCount>0&&Number.isSafeInteger(p.lastSettledBoundarySeconds)&&p.lastSettledBoundarySeconds>=0&&(p.lastSettledBoundarySeconds+10800)%129600===0&&Number.isSafeInteger(p.dtPeople)&&p.dtPeople>0&&p.town&&Object.keys(p.town).length===fields.length&&fields.every(k=>Number.isSafeInteger(p.town[k])&&(p.town[k]>=0||['out','develop','safety'].includes(k)))&&p.town.people>0;
}
// A rebellion or a lord changes the city before its first settlement too.
// Everything but those town fields must still be the original seed.
function isRuledUnsettledPeriod(p){
  const seed={leader:0,money:0,in:0,out:0,develop:5001,devem:0,safety:5001,safem:0,army:0,robina:2000,robinb:0},town=p?.town;
  return p?.settledCount===0&&Boolean(town)&&typeof town==='object'&&Object.keys(town).length===Object.keys(seed).length&&
    Object.keys(seed).every(k=>Number.isSafeInteger(town[k])&&(town[k]>=0||k==='develop'||k==='safety'))&&validateOriginalPeriodSeed({...p,town:seed,eventState:{}});
}
// Commerce runs normally while one of these EVENTs is active; they only
// change ITEM metadata that DataRead applies. Any other active EVENT refuses.
export function isOrdinaryEventState(state){
  return state!==null&&typeof state==='object'&&!Array.isArray(state)&&
    Object.entries(state).every(([code,until])=>anyDurable.has(code)&&Number.isSafeInteger(until)&&until>=0);
}
export function validateR4PreEventPeriod({reviewed,period,activeOrder,candidateSettled=false}){
  if(!reviews.has(reviewed)||!period||!period.eventState||typeof period.eventState!=='object'||Array.isArray(period.eventState)||(!validateOriginalPeriodSeed({...period,eventState:{}})&&!(candidateSettled===true&&isCandidateSettledPeriod(period))&&!isRuledUnsettledPeriod(period)))fail('known source nonsettled city and EVENT required');
  const keys=Object.keys(period.eventState);
  if(!Array.isArray(activeOrder)||activeOrder.length!==keys.length||new Set(activeOrder).size!==keys.length||activeOrder.some(k=>!Object.hasOwn(period.eventState,k)||!reviewed.durable.includes(k)||!Number.isSafeInteger(period.eventState[k])||period.eventState[k]<0))fail('complete reviewed active EVENT order required');
  // An EVENT outside %EVENT reserves no group.
  const groups=activeOrder.filter(code=>!manual(code)).map(code=>reviewed.catalog.compiled.find(e=>e.code===code)?.group);
  if(groups.some(g=>!g)||new Set(groups).size!==groups.length)fail('conflicting source EVENT groups');
  return true;
}
function applyOrdinaryItemParams(reviewed,activeOrder,items){
  for(const code of activeOrder){
    if(code==='happy'||code==='rebel')continue; // no ITEM metadata
    if(manual(code)){items=projectManualCommerceEventItems({reviewed:reviewed.manual,code,items});continue;}
    if(reviewed.params.rules[code].some(r=>!['popular','point','plus'].includes(r.field)))fail('unreviewed field overlay');
    items=projectR4EventItemParams({reviewed:reviewed.params,eventCode:code,items}).items;
  }
  return items;
}
// Read-only full ITEM metadata; never registered in the transactional overlay
// WeakSet. Current ordinary EVENT fields must be order-independent here.
export function projectR4CommerceReadItems({reviewed,world,normalCommerce,plusReview,candidateSettled=false,ownerId=null}){
  const multi=world?.shops?.length>1;
  // The global source ITEM read does not depend on an individual shop.
  // Only this read projection accepts an explicit stable multi-store owner;
  // the transactional ordinary EVENT validator below remains single-shop.
  if(multi){
    if(world.schema!=='akimono.memory-world.v2'||world.events!==null||world.streetId!==reviewed.profile.ruleModuleId||
       !selectOriginalOwnerReadShop({world,ownerId}))fail('reviewed multi-store read context required');
    validateR4PreEventPeriod({reviewed,period:world.period,activeOrder:Object.keys(world.period.eventState),candidateSettled});
  }
  if(!isReviewedNormalCommerceItems(normalCommerce)||plusReview?.plusSeconds?.length!==reviewed.profile.itemCount||
     (!multi&&!validateR4OrdinaryEventContext({reviewed,world,candidateSettled})))fail('reviewed read-only ITEM context required');
  const activeOrder=Object.keys(world.period.eventState),seen=new Map();
  for(const code of activeOrder){
    if(code==='happy'||code==='rebel')continue;
    for(const r of manual(code)?reviewed.manual.rules[code].map(r=>({...r,field:'point'})):reviewed.params.rules[code]){
      const key=r.itemId+':'+r.field;
      if(seen.has(key)&&seen.get(key)!==code)fail('read-only EVENT order not established');
      seen.set(key,code);
    }
  }
  const initial=normalCommerce.items.map((item,i)=>({itemId:item.id,popular:item.popular,point:item.point,plus:plusReview.plusSeconds[i]}));
  const items=applyOrdinaryItemParams(reviewed,activeOrder,initial);
  if(items.some(item=>!Number.isSafeInteger(item.popular)||item.popular<0))fail('invalid read-only ITEM popularity');
  return Object.freeze(items.map((item,i)=>Object.freeze({...normalCommerce.items[i],popular:item.popular,point:item.point})));
}
export function projectR4PreEventItemOverlay({reviewed,world,activeOrder,saleReview,plusReview,candidateSettled=false,rebellion=false}){
  // Only the street-wide Turn also fights the rebellion.
  if(activeOrder?.includes?.('rebel')&&rebellion!==true)fail('rebel EVENT needs the street-wide Turn');
  validateR4PreEventPeriod({reviewed,period:world?.period,activeOrder,candidateSettled});
  if(world.schema!=='akimono.memory-world.v2'||world.events!==null||!saleReview?.p3TurnItems||plusReview?.plusSeconds?.length!==79)fail('source-reviewed P3 inventory and all PLUS required');
  const rules=turnSaleRules(saleReview,world.shops?.[0]);
  // Only fields consumed by this common stage. Other source price fields
  // cannot be silently defaulted; current nine overlays only use these three.
  let items=Array.from({length:79},(_,i)=>({itemId:i+1,
    popular:rules[i+1]?.popularSeconds??0,
    point:rules[i+1]?.point??0,
    plus:plusReview.plusSeconds[i]}));
  const baseItems=Object.freeze(items.map(item=>Object.freeze({...item})));
  items=applyOrdinaryItemParams(reviewed,activeOrder,items);
  const saleRules=Object.fromEntries(Object.entries(rules).map(([id,r])=>{
    const rule={...r,popularSeconds:items[id-1].popular,point:items[id-1].point};
    return [id,rule.point<0?reviewedManualSaleRule({reviewed:reviewed.manual,rule,activeOrder}):Object.freeze(rule)];
  }));
  const plusSeconds=items.map(x=>x.plus);
  if(plusSeconds.filter(Boolean).length!==59||plusSeconds.some(n=>!Number.isSafeInteger(n))||Object.values(saleRules).some(r=>!Number.isSafeInteger(r.popularSeconds)||r.popularSeconds<(r.zeroPopularReviewed===true?0:1)||!Number.isSafeInteger(r.point)||r.point<0&&!isReviewedManualSaleRule(r)))fail('unreviewed derived ITEM values');
  const o=Object.freeze({baseItems,saleRules:Object.freeze(saleRules),plusSeconds:Object.freeze(plusSeconds),activeOrder:Object.freeze([...activeOrder]),committable:false});overlays.add(o);return o;
}
export function reviewedR4OverlayPlus(overlay,world,reviewed){
  if(!overlays.has(overlay)||overlay.committable!==false||!world?.period?.eventState||overlay.activeOrder.length!==Object.keys(world.period.eventState).length||overlay.activeOrder.some(k=>!Object.hasOwn(world.period.eventState,k))||reviewed.plusSeconds.length!==79)fail('source DataRead overlay required');
  return overlay.plusSeconds;
}

/** Ordinary buy/USE/showcase read only fields unaffected by the nine
 * reviewed normal EVENT overlays. No empty-map substitution or unknown
 * state acceptance. Source-supported recipe/market checks still run.
 */
export function validateR4OrdinaryEventContext({reviewed,world,candidateSettled=false}){
  try{
    if(world?.schema!=='akimono.memory-world.v2'||world.events!==null||world.streetId!==reviewed.profile.ruleModuleId||world.shops?.length!==1)return false;
    const order=Object.keys(world.period.eventState);
    validateR4PreEventPeriod({reviewed,period:world.period,activeOrder:order,candidateSettled});
    return order.every(code=>code==='happy'||code==='rebel'||manual(code)||reviewed.params.rules[code].every(r=>['popular','point','plus'].includes(r.field)));
  }catch{return false}
}
