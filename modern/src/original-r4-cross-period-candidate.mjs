/** Source-only crossing command candidate. One DataRead overlay and
 * native hash mutation lineage; one server tape spans every source slice.
 * The B50 disk tail/commit is NOT yet included. Never publish as WorldState.
 */
import {projectR4BoundaryPreEventCandidate,projectR4ResidualPreEventCandidate,projectR4PostSettlementPreEventCandidate,projectR4VacantPreEventCandidate,validateP3Inventory,hasReviewedMarketDemandCarry} from './original-b41-playable-sale.mjs';
import {MAX_SOURCE_TURN_SLICES,sourceTimeDuration} from './r4-source-time-duration.mjs';
import {projectOriginalR4TimeSlices} from './original-r4-time-slices.mjs';
import {projectR4PreEventItemOverlay,validateR4PreEventPeriod} from './original-r4-pre-event-item-overlay.mjs';
import {projectOriginalR4MultiEventFixture,R4_MULTI_EVENT_FIXTURE_SOURCE,isStableMultiEventReview} from './original-r4-multi-event-order-fixture.mjs';
import {resolveR4CommandHashOrders} from './original-r4-perl-hash-replay.mjs';
import {createR4CrossPeriodDraws} from './r4-time-command-draws.mjs';
import {resolveR4StableCloseArchiveHashOrders} from './original-r4-close-archive-hash.mjs';
import {LOTO_RANGE} from './original-b58-loto-startfunc.mjs';
import {R4_SORTED_PRE_EVENT_SOURCE,isStableSortedPreEventReview} from './original-r4-sorted-pre-event.mjs';
import {isStableSoloPeriodReview} from './original-period-solo-chain.mjs';
export const R4_CROSS_PERIOD_CANDIDATE='r4-reviewed-cross-period-candidate.v1';
const fail=s=>{throw new RangeError('R4 cross-period candidate: '+s)};
const lineage=new WeakMap();
export function projectR4CrossPeriodCandidate(args){
  return projectCandidate(args,false);
}
// A pure successor may also be reprojected by the trusted CAS reviewer from
// its source-validated settled world. This export grants NO commit authority.
export function projectR4SettledPeriodCandidate(args){
  if(args.world?.period?.state!=='source-cross-period-candidate-not-committed')fail('settled candidate input required');
  return projectCandidate(args,true);
}
// Only the exact returned object can continue. Its mutable public payload
// is never trusted as input: use the private cloned source successor.
export function continueR4CrossPeriodCandidate({previous,minutes,exactSeconds}){
  const prior=lineage.get(previous);
  if(!prior)fail('source candidate lineage required');
  return projectCandidate({...prior,world:structuredClone(prior.world),minutes,exactSeconds},true);
}
function projectCandidate({world,minutes,exactSeconds,street,reviewedR4,reviewedDataRead,reviewedHash,reviewedEvents,reviewedPeriod,reviewedCloseHash=null,sessionFileNames=[],expectedInterpreter=null},candidateSettled){
  if(world?.schema!=='akimono.memory-world.v2'||world.events!==null||world.shops?.length!==1||
     world.streetId!=='standard-street'||reviewedR4?.source!==R4_SORTED_PRE_EVENT_SOURCE||
     reviewedR4.committable!==false||reviewedEvents?.source!==R4_MULTI_EVENT_FIXTURE_SOURCE||
     !reviewedEvents.support||!reviewedEvents.instant||!reviewedEvents.loto||!reviewedEvents.happy||
     !reviewedEvents.iron||!reviewedEvents.sword||reviewedEvents.guildbattle!==null||reviewedEvents.rebel!==null)
    fail('reviewed independent single-shop source dependencies required');
  const stable=isStableSortedPreEventReview(reviewedR4);
  if(stable!==isStableMultiEventReview(reviewedEvents)||stable!==isStableSoloPeriodReview(reviewedPeriod)||
     (stable?(!Number.isSafeInteger(world.shops[0].id)||world.shops[0].id<100):world.shops[0].id!==1))fail('matching crossing source identity reviews required');
  if(exactSeconds!==undefined&&!stable)fail('exact seconds require stable source candidate');
  const duration=sourceTimeDuration({minutes,exactSeconds});
  if(reviewedEvents.eventCodes.join(',')!==reviewedHash?.declarationOrder?.join(','))fail('EVENT catalog mismatch');
  const tape=createR4CrossPeriodDraws({world,minutes,exactSeconds});
  const plan=projectOriginalR4TimeSlices({reviewed:street.reviewedB41.turnSlices,lastSeconds:world.nowSeconds,nowSeconds:world.nowSeconds+duration.seconds});
  if(plan.effectiveSlices.length<1||plan.effectiveSlices.length>MAX_SOURCE_TURN_SLICES||(!plan.crossesSettlement&&!candidateSettled)||plan.effectiveSlices[0].dateupdate!==(plan.crossesSettlement?1:0))
    fail('actual source settlement required');
  const initialHash=resolveR4CommandHashOrders({reviewed:reviewedHash,world,minutes,exactSeconds,expectedInterpreter});
  validateR4PreEventPeriod({reviewed:reviewedDataRead,period:world.period,activeOrder:initialHash.initialOrder,candidateSettled});
  const overlay=projectR4PreEventItemOverlay({reviewed:reviewedDataRead,world,activeOrder:initialHash.initialOrder,saleReview:street.reviewedB41,plusReview:street.reviewedAllPlus,candidateSettled});
  const steps=[],slices=[];let cursor=world,hash=initialHash,used=0,settlement=null,closure=null;
  const resolveArchiveHashOrders=shop=>resolveR4StableCloseArchiveHashOrders({reviewed:reviewedCloseHash,world,minutes,exactSeconds,shop,expectedInterpreter:initialHash.interpreter}).archiveHashOrders;
  // Original inc-turn loads ITEM once per command; successful slices add
  // to buypeoplebase. Never retain it in lineage, WorldState, or the wire.
  let sourceDemandBase=hasReviewedMarketDemandCarry(street.reviewedB41)?{}:null;
  for(const [i,part] of plan.effectiveSlices.entries()){
    const vacant=cursor.shops.length===0;
    if(vacant&&!closure)fail('only a source closure empties the street');
    const args={world:cursor,minutes,exactSeconds,shopId:cursor.shops[0]?.id,reviewed:street.reviewedB41,
      reviewedAllPlus:street.reviewedAllPlus,compiled:street.reviewedGiftMapUse,
      reviewedB59Iron:street.reviewedB59Iron,reviewedB60Happy:street.reviewedB60Happy,
      reviewedB61Sword:street.reviewedB61Sword,reviewedB62Map:street.reviewedB62Map,
      reviewedB63Map:street.reviewedB63Map,reviewedNayuta:street.reviewedNayuta,
      reviewedPeriod,candidateSettled,r4ReviewedSort:reviewedR4.sort,
      ...(sourceDemandBase===null?{}:{sourceDemandBaseBefore:sourceDemandBase}),
      r4DataRead:{reviewed:reviewedDataRead,activeOrder:initialHash.initialOrder}};
    const project=vacant?a=>projectR4VacantPreEventCandidate({...a,originWorld:world,timespanSeconds:part.timespanSeconds}):
      !plan.crossesSettlement?projectR4PostSettlementPreEventCandidate:
      i===0?a=>projectR4BoundaryPreEventCandidate({...a,sessionFileNames,resolveArchiveHashOrders}):
      a=>projectR4ResidualPreEventCandidate({...a,originWorld:world});
    let pre=null;const samples=[];
    for(let n=0;n<=125;n++){
      try{pre=project({...args,randomDraws:samples});break;}
      catch(e){
        if(!/missing.*(draw|sample|rand\(1\))|requires.*random|random.*required|rand\(1\).*required|explicit.*maximum 118/.test(e.message))throw e;
        if(n===125)fail('pre-EVENT draw budget exhausted');
        samples.push(tape.unit(used+n));
      }
    }
    if(!pre||pre.receipt.totalDraws!==samples.length||pre.nowSeconds!==cursor.nowSeconds+part.timespanSeconds)
      fail('exact source slice and draw accounting');
    // Draw-prefix probes must not mutate the prior slice's carry.
    if(sourceDemandBase!==null&&!vacant){
      if(!Object.isFrozen(pre.sourceDemandBase)||!pre.sourceDemandBase)fail('missing source demand carry');
      sourceDemandBase=pre.sourceDemandBase;
    }
    used+=samples.length;
    // period.cgi runs only `if $dateupdate && scalar(@DT)`.
    const settles=part.dateupdate===1&&!vacant;
    if(settles){
      settlement=pre.settlement;
      if(settlement?.actualCloseEffect?.closed)closure={shopId:settlement.closedShop.id,effect:settlement.actualCloseEffect};
      else if(!settlement?.shop)fail('missing source settlement');
    }
    const noShop=pre.shops.length===0;
    let finalHash=null;
    const event=projectOriginalR4MultiEventFixture({
      reviewed:reviewedEvents,items:overlay.baseItems,shop:noShop?null:pre.shops[0],vacantStreet:noShop,
      startSeconds:cursor.nowSeconds,spanSeconds:part.timespanSeconds,activeUntilSeconds:cursor.period.eventState,
      activeHashOrderFixture:hash.nowOrder,eventHashOrderFixture:hash.eventOrder,
      reviewedInventory:{sale:street.reviewedB41,compiled:street.reviewedGiftMapUse},
      exactTicketDraws:true,reviewedSubminute:true,
      randomDrawProvider:(index,range)=>range===LOTO_RANGE?tape.lottery(used+index):tape.unit(used+index),
      resolveNowOrder:({expired,started,activeUntilSeconds})=>{
        const op={expired:[...expired],started:started.map(code=>[code,activeUntilSeconds[code]])};
        finalHash=resolveR4CommandHashOrders({reviewed:reviewedHash,world,minutes,exactSeconds,steps:[...steps,op],expectedInterpreter:hash.interpreter});
        if(finalHash.steps.at(-1).prior.join(',')!==hash.nowOrder.join(',')||finalHash.eventOrder.join(',')!==hash.eventOrder.join(','))fail('native command hash lineage');
        steps.push(op);return finalHash.nowOrder;
      }
    });
    if(!finalHash||Boolean(event.shop)===noShop||event.committable!==false)fail('complete source EVENT successor required');
    used+=event.drawsUsed;
    if(!noShop)validateP3Inventory(event.shop,street.reviewedGiftMapUse,street.reviewedB41);
    const period={...cursor.period,
      ...(settles?{town:settlement.town,dtPeople:settlement.dtPeople,
        settledCount:cursor.period.settledCount+1,lastSettledBoundarySeconds:pre.nowSeconds,
        state:'source-cross-period-candidate-not-committed'}:{}),
      eventState:Object.fromEntries(finalHash.nowOrder.map(code=>[code,event.activeUntilSeconds[code]]))};
    slices.push({dateupdate:part.dateupdate,spanSeconds:part.timespanSeconds,
      startSeconds:cursor.nowSeconds,nowSeconds:pre.nowSeconds,preEvent:pre,
      preEventDraws:[...samples],activeOrder:[...hash.nowOrder],eventOrder:[...hash.eventOrder],
      nowOrder:[...finalHash.nowOrder],eventDrawRanges:event.randomDrawRanges,eventSamples:event.consumedSamples,
      eventLogs:event.logs,eventState:period.eventState,shop:event.shop,...(noShop?{vacant:true}:{})});
    cursor={...cursor,shops:noShop?[]:[event.shop],market:pre.market,period,nowSeconds:pre.nowSeconds};hash=finalHash;
  }
  if(cursor.nowSeconds!==plan.nowAfter||Boolean(settlement)!==plan.crossesSettlement)fail('complete crossing command required');
  const result=Object.freeze({source:R4_CROSS_PERIOD_CANDIDATE,committable:false,worldStateWritten:false,
    shops:cursor.shops,market:cursor.market,period:cursor.period,nowSeconds:cursor.nowSeconds,...(closure?{closure}:{}),
    evidence:{drawPolicy:tape.policy,hashPolicy:hash.policy,seed:hash.seed,interpreter:hash.interpreter,
      dataReadOrder:initialHash.initialOrder,plusSeconds:overlay.plusSeconds,drawsUsed:used,slices}});
  lineage.set(result,{world:structuredClone({...cursor,revision:world.revision+1}),street,reviewedR4,reviewedDataRead,reviewedHash,reviewedEvents,reviewedPeriod,reviewedCloseHash,expectedInterpreter:hash.interpreter});
  return result;
}
