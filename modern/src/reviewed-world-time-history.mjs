import {MAX_HISTORY_BYTES,MAX_WORLD_BYTES} from './world-size-limits.mjs';
import {STANDARD_STREET_PROFILE,isEventCount} from './platform/street-rule-profiles.mjs';
import {MAX_SOURCE_TURN_SLICES,SOURCE_PERIOD_SECONDS} from './r4-source-time-duration.mjs';
import {isReviewedMultiGiftCommand} from './original-r4-stable-gift-use.mjs';
import {isReviewedMultiShowcaseCommand} from './original-r4-showcase-log.mjs';
import {isReviewedMultiSweepCommand} from './original-r4-sweep.mjs';
import {isOwnerActionKind,isReviewedMultiOwnerActionCommand,ownerActionCloses,ownerActionKeepsPeer,ownerActionRemaining,ownerActionStampsActor} from './original-r4-owner-actions.mjs';
import {isReviewedMultiMarketBuyCommand} from './market-buy-core.mjs';
/** Shared bounded world-time history for B-43 / P3.
 * Ordinary command/recipe policy is injected by its owning street, never
 * copied here. Fresh anchors are regenerated; old development anchors are
 * not accepted. A continuation requires a verified prefix and
 * server-authenticated checkpoint; never a new arbitrary fresh anchor.
 */
import {createHash} from 'node:crypto';
import {REQUEST_PUBLICATION_KIND,isReviewedRequestPublicationCommand} from './r4-reviewed-request-publication.mjs';
import {isReviewedWisCommand,isWisKind} from './r4-reviewed-wis-subdata.mjs';
import {isReviewedMultiDiscardCommand} from './original-r4-discard.mjs';
import {firstRegistrationClock,isRegistrationCommand} from './original-r4-account-registration-command.mjs';
import {isRenewingLogin} from './original-r4-owner-login.mjs';
import {isPasswordChangeCommand,passwordChangeCommandClock} from './original-r4-account-password-command.mjs';
import {projectRegistrationClock} from './original-r4-lifecycle-header.mjs';
import {applyGameCommand,executeMemoryCommand,encodeMemorySnapshot,decodeMemorySnapshot,createSourceReviewedMemoryWorldAdapter} from './game-core-contract.mjs';
import {isReviewedWorldTimeCommand,REVIEWED_WORLD_TIME_COMMAND} from './original-r4-reviewed-world-time.mjs';
import {R4_HASH_POLICY,R4_COMMAND_HASH_POLICY} from './original-r4-perl-hash-replay.mjs';
import {MAX_STREET_DRAWS_PER_SHOP,R4_STREET_DRAW_POLICY,R4_TIME_DRAW_POLICY,R4_CROSS_PERIOD_DRAW_POLICY} from './r4-time-command-draws.mjs';
import {R4_MANUAL_COMMERCE_EVENT_CODES} from './original-r4-manual-commerce-events.mjs';
import {LOTO_RANGE} from './original-b58-loto-startfunc.mjs';
export const MAX_REVIEWED_HISTORY_COMMANDS=128;
export const MAX_REVIEWED_HISTORY_WIRE_BYTES=MAX_HISTORY_BYTES;
// A separate resource ceiling for exact multi-store retained replay. This
// is not a source clock rule or permission to trust a signed multi-store
// anchor alone. Publication remains gated until long-chain review closes.
export const MAX_MULTI_RETAINED_SEGMENTS=128;
const fail=s=>{throw new RangeError('R4 B43 time history: '+s)};
const digest=s=>createHash('sha256').update(s,'utf8').digest('hex');
const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===keys.split(',').sort().join(',');
const integer=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const arr=(a,min,max,f)=>Array.isArray(a)&&a.length>=min&&a.length<=max&&a.every(f);
const codes=a=>arr(a,0,21,k=>typeof k==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(k))&&new Set(a).size===a.length;
// A rumour about a trade is active without standing in the EVENT table.
const known=(k,order)=>order.includes(k)||R4_MANUAL_COMMERCE_EVENT_CODES.includes(k);
const unit=n=>integer(n,0,999999);
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
function traceFrom(result){
  const t=result?.details?.sourceTrace;
  if(t?.drawPolicy===R4_STREET_DRAW_POLICY){
    // Fifty shops draw far more samples than one: keep digests of them.
    const trace={drawPolicy:t.drawPolicy,hashPolicy:t.hashPolicy,seed:t.seed,interpreter:t.interpreter,
      slices:t.slices.map(s=>({dateupdate:s.dateupdate,spanSeconds:s.spanSeconds,activeOrder:s.activeOrder,eventOrder:s.eventOrder,nowOrder:s.nowOrder,
        drawCount:s.draws.length,drawsSha256:digest(JSON.stringify([s.ranges,s.draws])),effectsSha256:digest(JSON.stringify(s.logs))})),
      afterSha256:digest(encodeMemorySnapshot(result.world)),...(t.closedShopIds?{closedShopIds:[...t.closedShopIds]}:{})};
    if(!validTrace(trace))fail('invalid street source trace');return trace;
  }
  if(t?.drawPolicy===R4_CROSS_PERIOD_DRAW_POLICY){
    const trace={drawPolicy:t.drawPolicy,hashPolicy:t.hashPolicy,seed:t.seed,interpreter:t.interpreter,
      slices:t.slices.map(s=>({dateupdate:s.dateupdate,spanSeconds:s.spanSeconds,activeOrder:s.activeOrder,eventOrder:s.eventOrder,nowOrder:s.nowOrder,preEventDraws:s.preEventDraws,eventDrawRanges:s.eventDrawRanges,eventSamples:s.eventSamples.map((n,i)=>s.eventDrawRanges[i]===LOTO_RANGE?n?.result:n),effectsSha256:digest(JSON.stringify(s.logs))})),afterSha256:digest(encodeMemorySnapshot(result.world)),...(t.closedShopIds?{closedShopIds:[...t.closedShopIds]}:{})};
    if(!validTrace(trace))fail('invalid crossing source trace');return trace;
  }
  if(!t||!Array.isArray(t.eventSamples)||!Array.isArray(t.eventDrawRanges)||t.eventSamples.length!==t.eventDrawRanges.length)fail('missing source time trace');
  // Retain actual order and all RNG results compactly. Lottery entries are
  // typed by their matching range rather than repeating a JSON object.
  const trace={drawPolicy:t.drawPolicy,hashPolicy:t.hashPolicy,seed:t.seed,interpreter:t.interpreter,
    activeOrder:[...t.activeOrder],eventOrder:[...t.eventOrder],nowOrder:[...t.nowOrder],
    preEventDraws:[...t.preEventDraws],eventDrawRanges:[...t.eventDrawRanges],
    eventSamples:t.eventSamples.map((n,i)=>t.eventDrawRanges[i]===LOTO_RANGE?
      (n?.range===LOTO_RANGE?n.result:null):n),
    afterSha256:digest(encodeMemorySnapshot(result.world)),
    effectsSha256:digest(JSON.stringify([t.started,t.expired,t.zeroStartTransient,t.logs]))};
  if(!validTrace(trace))fail('invalid source trace');
  return trace;
}
function validTrace(t){
  if(t?.drawPolicy===R4_STREET_DRAW_POLICY)return exact(t,'drawPolicy,hashPolicy,seed,interpreter,slices,afterSha256'+(Object.hasOwn(t,'closedShopIds')?',closedShopIds':''))&&
    (!Object.hasOwn(t,'closedShopIds')||arr(t.closedShopIds,1,50,n=>integer(n,100))&&new Set(t.closedShopIds).size===t.closedShopIds.length)&&
    t.hashPolicy===R4_COMMAND_HASH_POLICY&&typeof t.seed==='string'&&/^0x[a-f0-9]{32}$/.test(t.seed)&&
    typeof t.interpreter==='string'&&t.interpreter.length>=1&&t.interpreter.length<=120&&sha(t.afterSha256)&&
    arr(t.slices,1,MAX_SOURCE_TURN_SLICES,s=>exact(s,'dateupdate,spanSeconds,activeOrder,eventOrder,nowOrder,drawCount,drawsSha256,effectsSha256')&&
      [0,1].includes(s.dateupdate)&&integer(s.spanSeconds,1,SOURCE_PERIOD_SECONDS)&&codes(s.activeOrder)&&codes(s.eventOrder)&&isEventCount(s.eventOrder.length)&&codes(s.nowOrder)&&
      s.activeOrder.every(x=>known(x,s.eventOrder))&&s.nowOrder.every(x=>known(x,s.eventOrder))&&integer(s.drawCount,0,50*MAX_STREET_DRAWS_PER_SHOP+400)&&sha(s.drawsSha256)&&sha(s.effectsSha256))&&
    t.slices.slice(0,-1).every(s=>s.dateupdate===1);
  if(t?.drawPolicy===R4_CROSS_PERIOD_DRAW_POLICY)return exact(t,'drawPolicy,hashPolicy,seed,interpreter,slices,afterSha256'+(Object.hasOwn(t,'closedShopIds')?',closedShopIds':''))&&(!Object.hasOwn(t,'closedShopIds')||arr(t.closedShopIds,1,50,n=>integer(n,100))&&new Set(t.closedShopIds).size===t.closedShopIds.length)&&t.hashPolicy===R4_COMMAND_HASH_POLICY&&typeof t.seed==='string'&&/^0x[a-f0-9]{32}$/.test(t.seed)&&typeof t.interpreter==='string'&&t.interpreter.length>=1&&t.interpreter.length<=120&&sha(t.afterSha256)&&arr(t.slices,1,MAX_SOURCE_TURN_SLICES,(s)=>exact(s,'dateupdate,spanSeconds,activeOrder,eventOrder,nowOrder,preEventDraws,eventDrawRanges,eventSamples,effectsSha256')&&[0,1].includes(s.dateupdate)&&integer(s.spanSeconds,1,SOURCE_PERIOD_SECONDS)&&codes(s.activeOrder)&&codes(s.eventOrder)&&isEventCount(s.eventOrder.length)&&codes(s.nowOrder)&&s.activeOrder.every(x=>known(x,s.eventOrder))&&s.nowOrder.every(x=>known(x,s.eventOrder))&&arr(s.preEventDraws,0,125,unit)&&arr(s.eventDrawRanges,0,100,n=>integer(n,0,LOTO_RANGE))&&Array.isArray(s.eventSamples)&&s.eventSamples.length===s.eventDrawRanges.length&&s.eventSamples.every((n,i)=>s.eventDrawRanges[i]===LOTO_RANGE?integer(n,0,LOTO_RANGE-1):unit(n))&&sha(s.effectsSha256))&&t.slices.slice(0,-1).every(s=>s.dateupdate===1);
  return exact(t,'drawPolicy,hashPolicy,seed,interpreter,activeOrder,eventOrder,nowOrder,preEventDraws,eventDrawRanges,eventSamples,afterSha256,effectsSha256')&&
    t.drawPolicy===R4_TIME_DRAW_POLICY&&t.hashPolicy===R4_HASH_POLICY&&
    typeof t.seed==='string'&&/^0x[a-f0-9]{32}$/.test(t.seed)&&
    typeof t.interpreter==='string'&&t.interpreter.length>=1&&t.interpreter.length<=120&&
    codes(t.activeOrder)&&codes(t.eventOrder)&&isEventCount(t.eventOrder.length)&&codes(t.nowOrder)&&
    t.activeOrder.every(k=>known(k,t.eventOrder))&&t.nowOrder.every(k=>known(k,t.eventOrder))&&
    arr(t.preEventDraws,0,121,unit)&&arr(t.eventDrawRanges,0,100,n=>integer(n,0,LOTO_RANGE))&&
    Array.isArray(t.eventSamples)&&t.eventSamples.length===t.eventDrawRanges.length&&
    t.eventSamples.every((n,i)=>t.eventDrawRanges[i]===LOTO_RANGE?integer(n,0,LOTO_RANGE-1):unit(n))&&
    sha(t.afterSha256)&&sha(t.effectsSha256);
}
export function isReviewedTimeHistoryEntry(entry){
  if(entry===null||typeof entry!=='object')return false;
  const {closing,...plain}=entry;
  if(!exact(plain,'kind,expectedRevision,minutes,trace')&&!exact(plain,'kind,expectedRevision,exactSeconds,trace')&&!exact(plain,'kind,expectedRevision,exactSeconds,arena,trace')&&
    !exact(plain,'kind,expectedRevision,exactSeconds,guild,trace')&&!exact(plain,'kind,expectedRevision,exactSeconds,arena,guild,trace'))return false;
  const {trace,...command}=entry;
  return isReviewedWorldTimeCommand(command)&&validTrace(trace)&&(!trace.slices||trace.slices.reduce((n,s)=>n+s.spanSeconds,0)===(command.exactSeconds??command.minutes*60));
}
export function makeReviewedTimeHistoryEntry({before,command,result}){
  if(!isReviewedWorldTimeCommand(command)||command.expectedRevision!==before.revision||!result?.ok||
     result.details?.action!==REVIEWED_WORLD_TIME_COMMAND||result.world.revision!==before.revision+1||
     result.world.worldId!==before.worldId||result.world.nowSeconds!==before.nowSeconds+(command.exactSeconds??command.minutes*60))
    fail('source-approved time successor required');
  return {...command,trace:traceFrom(result)};
}
export function replayReviewedTimeHistoryEntry({repository,streetModule,entry}){
  if(!isReviewedTimeHistoryEntry(entry)||streetModule.reviewedNormalTime!==true)fail('exact reviewed time history entry required');
  const {trace,...command}=entry,before=repository.read();
  const preview=applyGameCommand({world:before,command,streetModule});
  if(!preview.ok)fail('source time replay rejected: '+(preview.details?.reason??preview.code));
  const expected=makeReviewedTimeHistoryEntry({before,command,result:preview});
  if(JSON.stringify(expected.trace)!==JSON.stringify(trace))fail('source clock/RNG/EVENT trace or successor mismatch');
  const result=executeMemoryCommand({repository,streetModule,command});
  if(!result.ok||encodeMemorySnapshot(result.world)!==encodeMemorySnapshot(preview.world))fail('source CAS replay mismatch');
  return result.world;
}
function withinBounds(proof){
  const checkpoint=proof?.anchorKind==='checkpoint';
  if(!exact(proof,checkpoint?'anchorKind,anchor,commands,checkpoint':'anchorKind,anchor,commands')||!['fresh','checkpoint'].includes(proof.anchorKind)||
     typeof proof.anchor!=='string'||Buffer.byteLength(proof.anchor)>MAX_WORLD_BYTES||
     !Array.isArray(proof.commands)||proof.commands.length>MAX_REVIEWED_HISTORY_COMMANDS||
     Buffer.byteLength(JSON.stringify(proof))>MAX_REVIEWED_HISTORY_WIRE_BYTES)fail('bounded source history exhausted or invalid');
}
export function beginReviewedWorldHistory(world){
  const proof={anchorKind:'fresh',anchor:encodeMemorySnapshot(world),commands:[]};
  withinBounds(proof);return proof;
}
// Add-only registration history: a later registration never advances the
// simulation clock. The source nextid/header, admission and signed publication
// are still validated by their owning command/disk/publisher, not this check.
function laterRegistrationClock({clock,activeIds,command,streetModule}){
  if(!isRegistrationCommand(command)||activeIds.size===0||activeIds.size>=50||
     [...activeIds].some(id=>!integer(id,100)||id>=command.shopId))fail('invalid registration shop lineage');
  if(streetModule?.reviewedAccountRegistration!==true||streetModule?.reviewedRegistrationRequestClock!==true||
     !Object.hasOwn(command,'observedAtSeconds')||command.observedAtSeconds<clock)fail('unreviewed registration clock lineage');
  return projectRegistrationClock({lasttime:clock,activeShopCount:activeIds.size,observedAtSeconds:command.observedAtSeconds}).lasttimeSeconds;
}
function ordinaryHistoryClock({before,command,after,streetModule}){
  if(command.kind===REQUEST_PUBLICATION_KIND){
    if(streetModule?.reviewedRequestPublication!==true||!isReviewedRequestPublicationCommand(command,streetModule.reviewedRequestCompletion===true)||before.shops.length<2||command.observedAtSeconds<before.nowSeconds||
      after.shops.find(s=>s.id===command.shopId)?.lastlogin!==command.observedAtSeconds||before.shops.length!==after.shops.length||before.shops.some((s,i)=>s.id!==after.shops[i]?.id||s.id!==command.shopId&&JSON.stringify(s)!==JSON.stringify(after.shops[i])))fail('request actor or source clock');
    return before.nowSeconds;
  }
  if(command.kind==='owner-login'&&before.shops.length>1){
    if(streetModule?.reviewedOwnerLogin!==true||!before.shops.some(s=>s.id===command.shopId&&s.status===1)||
       (isRenewingLogin(command)?command.observedAtSeconds<before.nowSeconds||JSON.stringify(after.shops)!==JSON.stringify(before.shops.map(s=>s.id===command.shopId?{...s,lastlogin:command.observedAtSeconds}:s)):
        encodeMemorySnapshot({...before,revision:after.revision})!==encodeMemorySnapshot(after)))fail('multi-shop login must preserve source state');
    return before.nowSeconds;
  }
  if(command.kind==='change-owner-password'&&before.shops.length>1){
    const clock=passwordChangeCommandClock({world:before,command});
    if(streetModule?.reviewedAccountPasswordChange!==true||
       JSON.stringify(after.shops)!==JSON.stringify(before.shops.map(s=>s.id===command.shopId?{...s,lastlogin:clock.observedAtSeconds}:s)))fail('multi-shop repass must preserve other shops');
    return clock.lasttimeSeconds;
  }
  if((['discard-item','market-buy','sweep-shop','edit-showcase','use-item'].includes(command.kind)||isOwnerActionKind(command.kind))&&before.shops.length>1){
    const actor=after.shops.find(row=>row.id===command.shopId),kept=ownerActionRemaining({command,shops:before.shops});
    if(!(isOwnerActionKind(command.kind)?streetModule?.reviewedMultiOwnerActions===true&&isReviewedMultiOwnerActionCommand(command,streetModule):command.kind==='market-buy'?streetModule?.reviewedMultiMarketBuy===true&&isReviewedMultiMarketBuyCommand(command):command.kind==='sweep-shop'?streetModule?.reviewedMultiSweep===true&&isReviewedMultiSweepCommand(command):command.kind==='edit-showcase'?streetModule?.reviewedMultiShowcase===true&&isReviewedMultiShowcaseCommand(command):command.kind==='use-item'?streetModule?.reviewedMultiGift===true&&isReviewedMultiGiftCommand(command,streetModule):streetModule?.reviewedMultiDiscard===true&&isReviewedMultiDiscardCommand(command))||
       command.observedAtSeconds<before.nowSeconds||
       !ownerActionStampsActor({command,before:before.shops.find(row=>row.id===command.shopId),after:actor,nowSeconds:command.observedAtSeconds})||
       kept.length!==after.shops.length||kept.some((row,i)=>row.id!==after.shops[i]?.id||
          row.id!==command.shopId&&!ownerActionKeepsPeer({command,before:row,after:after.shops[i],profile:streetModule.profile??null})))fail('multi-shop ordinary actor or source clock');
    return before.nowSeconds;
  }
  if(command.kind!=='register-owner'||before.shops.length===0)return firstRegistrationClock({world:before,command});
  const activeIds=new Set(before.shops.map(s=>s.id));
  if(activeIds.size!==before.shops.length||before.shops.some(s=>s.status!==1))fail('invalid active shop lineage');
  const clock=laterRegistrationClock({clock:before.nowSeconds,activeIds,command,streetModule});
  if(!Array.isArray(after.shops)||after.shops.length!==before.shops.length+1||
     new Set(after.shops.map(s=>s.id)).size!==after.shops.length||
     before.shops.some(old=>JSON.stringify(after.shops.find(s=>s.id===old.id))!==JSON.stringify(old)))
    fail('registration successor changed prior shops');
  const shop=after.shops.find(s=>s.id===command.shopId);
  if(!shop||shop.status!==1||shop.name!==command.ownerName||shop.shopname!==command.shopName||
     shop.icon!==command.icon||shop.remoteaddr!==command.sourceIpToken||shop.pass!==''||
     shop.foundation!==command.observedAtSeconds||shop.lastlogin!==command.observedAtSeconds||
     shop.time!==command.observedAtSeconds-(streetModule.profile??STANDARD_STREET_PROFILE).openingSeconds)fail('registration successor identity or request clock');
  return clock;
}
export function appendReviewedWorldHistory({proof,before,command,result,isOrdinaryCommand,verifyOrdinaryDraws,streetModule=null,continuation=null}){
  withinBounds(proof);
  if(!result?.ok||result.world.revision!==before.revision+1||command.expectedRevision!==before.revision||result.world.worldId!==before.worldId)
    fail('successful next source revision required');
  const entry=command.kind===REVIEWED_WORLD_TIME_COMMAND?
    makeReviewedTimeHistoryEntry({before,command,result}):
    (isOrdinaryCommand(command)&&verifyOrdinaryDraws(before,command)&&result.world.nowSeconds===ordinaryHistoryClock({before,command,after:result.world,streetModule})?
      structuredClone(command):fail('ordinary source command/draw or clock not reviewed'));
  let next={...proof,commands:[...proof.commands,entry]};
  if(continuation&&(next.commands.length>MAX_REVIEWED_HISTORY_COMMANDS||Buffer.byteLength(JSON.stringify(next))>MAX_REVIEWED_HISTORY_WIRE_BYTES)){
    const {checkpointStore,generation,...policy}=continuation;
    if(!checkpointStore||!proof.commands.length)fail('checkpoint continuation unavailable');
    // Full source replay of the entire retained segment BEFORE any signature.
    verifyReviewedWorldHistory({world:before,proof,...policy,isOrdinaryCommand,verifyOrdinaryDraws,checkpointStore});
    const compact=checkpointStore.sealVerified({world:before,anchor:encodeMemorySnapshot(before),proof,generation});
    next={...compact,commands:[entry]};
  }
  withinBounds(next);return next;
}
// Structural preflight only: source clock and shop identity lineage, not
// admission, credential validation, a CAS or an authenticated replay.
// Ordinary commands only add shops; a source Turn or the owner closes one.
export function preflightReviewedHistoryLineage({anchor,commands,streetModule,isOrdinaryCommand}){
  let clock=anchor.nowSeconds;
  if(!integer(clock)||!Array.isArray(anchor.shops)||!Array.isArray(commands))fail('invalid source clock lineage');
  const activeIds=new Set();
  for(const shop of anchor.shops){
    if(!integer(shop.id,1)||activeIds.has(shop.id))fail('invalid active shop lineage');
    if(streetModule.reviewedAccountRegistration===true&&shop.status!==1)fail('invalid active shop lineage');
    activeIds.add(shop.id);
  }
  for(const entry of commands){
    if(streetModule.reviewedAccountRegistration===true&&activeIds.size>1&&entry?.kind!=='register-owner'&&
       !(streetModule.reviewedStreetTime===true&&entry?.kind===REVIEWED_WORLD_TIME_COMMAND)&&
       !(streetModule.reviewedOwnerLogin===true&&entry?.kind==='owner-login'&&(!Object.hasOwn(entry,'observedAtSeconds')||isRenewingLogin(entry)&&entry.observedAtSeconds>=clock)&&activeIds.has(entry.shopId))&&
       !(streetModule.reviewedAccountPasswordChange===true&&isPasswordChangeCommand(entry)&&Object.hasOwn(entry,'observedAtSeconds')&&entry.observedAtSeconds>=clock&&activeIds.has(entry.shopId))&&
       !(streetModule.reviewedRequestPublication===true&&isReviewedRequestPublicationCommand(entry,streetModule.reviewedRequestCompletion===true)&&entry.observedAtSeconds>=clock&&activeIds.has(entry.shopId))&&
       !(streetModule.reviewedWisSubdata===true&&isReviewedWisCommand(entry)&&entry.observedAtSeconds>=clock&&activeIds.has(entry.shopId)&&(entry.kind!=='send-wis'||activeIds.has(entry.recipientId)))&&
       !(streetModule.reviewedMultiDiscard===true&&isReviewedMultiDiscardCommand(entry)&&entry.observedAtSeconds>=clock&&activeIds.has(entry.shopId))&&
       !(streetModule.reviewedMultiMarketBuy===true&&isReviewedMultiMarketBuyCommand(entry)&&entry.observedAtSeconds>=clock&&activeIds.has(entry.shopId))&&
       !(streetModule.reviewedMultiSweep===true&&isReviewedMultiSweepCommand(entry)&&entry.observedAtSeconds>=clock&&activeIds.has(entry.shopId))&&
       !(streetModule.reviewedMultiOwnerActions===true&&isReviewedMultiOwnerActionCommand(entry,streetModule)&&entry.observedAtSeconds>=clock&&activeIds.has(entry.shopId))&&
       !(streetModule.reviewedMultiShowcase===true&&isReviewedMultiShowcaseCommand(entry)&&entry.observedAtSeconds>=clock&&activeIds.has(entry.shopId))&&
       !(streetModule.reviewedMultiGift===true&&isReviewedMultiGiftCommand(entry,streetModule)&&entry.observedAtSeconds>=clock&&activeIds.has(entry.shopId)))
      fail('multi-shop ordinary history not reviewed');
    if(entry?.kind===REVIEWED_WORLD_TIME_COMMAND){
      if(!isReviewedTimeHistoryEntry(entry))fail('invalid source time history entry');
      clock+=entry.exactSeconds??entry.minutes*60;
      // Which shops a Turn closed is confirmed by its exact source replay.
      for(const id of entry.trace.closedShopIds??[])if(!activeIds.delete(id))fail('invalid closed shop lineage');
    }else{
      if(!isOrdinaryCommand(entry))fail('unreviewed ordinary history command');
      if(entry.kind==='register-owner'){
        if(!isRegistrationCommand(entry)||activeIds.has(entry.shopId)||activeIds.size>=50)fail('invalid registration shop lineage');
        if(activeIds.size>0){
          clock=laterRegistrationClock({clock,activeIds,command:entry,streetModule});
        }else if(Object.hasOwn(entry,'observedAtSeconds')){
          if(streetModule.reviewedRegistrationRequestClock!==true||entry.observedAtSeconds<clock)fail('unreviewed registration clock lineage');
          clock=projectRegistrationClock({lasttime:clock,activeShopCount:0,observedAtSeconds:entry.observedAtSeconds}).lasttimeSeconds;
        }
        activeIds.add(entry.shopId);
      }else if(entry.kind==='open-shop'){
        if(!integer(entry.shopId,1)||activeIds.has(entry.shopId))fail('invalid active shop lineage');
        activeIds.add(entry.shopId);
      }else if(ownerActionCloses(entry)&&!activeIds.delete(entry.shopId))fail('invalid closed shop lineage');
    }
    if(!integer(clock))fail('invalid source clock lineage');
  }
  return Object.freeze({nowSeconds:clock,activeShopIds:Object.freeze([...activeIds].sort((a,b)=>a-b))});
}
// Ephemeral evidence for the exact object returned by complete source replay.
// Not a save authority, a caller-selected clock ceiling, or a persisted flag.
const replayVerifiedMultiWorlds=new WeakMap();
export function hasReplayVerifiedMultiWorld(world){
  const wire=replayVerifiedMultiWorlds.get(world);
  return wire!==undefined&&wire===digest(encodeMemorySnapshot(world));
}
export function verifyReviewedWorldHistory(args){
  const world=verifyReviewedHistorySegment(args);
  if(args.streetModule.reviewedAccountRegistration===true&&args.streetModule.reviewedCrossPeriod===true&&(world.shops.length>1||args.streetModule.reviewedWisSubdata===true&&Object.hasOwn(world.period.disk??{},'subdata')||args.streetModule.reviewedFreshStreetFiles===true&&Object.hasOwn(world.period.disk??{},'streetLocalFiles')))
    replayVerifiedMultiWorlds.set(world,digest(encodeMemorySnapshot(world)));
  return world;
}
// Walk decreasing authenticated revisions before replaying forward. Same
// shop count is permitted only for the reviewed login and repass commands.
// The private ready flag is never accepted through the public verifier.
function verifyMultiShopAnchor({anchor,proof,streetModule,createInitialWorld,isOrdinaryCommand,verifyOrdinaryDraws,checkpointStore,generation}){
  // Authenticate every segment as it is opened, before replaying it.
  // The base single-store/fresh segment still uses its existing verifier.
  const segments=[];
  let cursor=proof,target=anchor,ceiling=generation;
  while(cursor.anchorKind==='checkpoint'&&target.shops.length>1){
    if(segments.length>=MAX_MULTI_RETAINED_SEGMENTS)fail('bounded multi-shop retained history exhausted');
    const prefix=checkpointStore.openPrefix(cursor,ceiling);
    withinBounds(prefix);
    if(prefix.anchorKind==='checkpoint'&&prefix.checkpoint?.generation>cursor.checkpoint.generation)fail('retained checkpoint generation order');
    const prior=decodeMemorySnapshot(prefix.anchor);
    // A source Turn or an owner may close shops; the replay below proves which.
    const turned=streetModule.reviewedStreetTime===true&&prefix.commands.some(c=>c.kind===REVIEWED_WORLD_TIME_COMMAND)||
      streetModule.reviewedMultiOwnerActions===true&&prefix.commands.some(ownerActionCloses);
    if(!turned&&(prior.shops.length>target.shops.length||
       (prior.shops.length===target.shops.length&&prefix.commands.some(c=>!['owner-login','change-owner-password'].includes(c.kind)&&!(streetModule.reviewedRequestPublication===true&&isReviewedRequestPublicationCommand(c,streetModule.reviewedRequestCompletion===true))&&!(streetModule.reviewedWisSubdata===true&&isWisKind(c.kind))&&!(streetModule.reviewedMultiDiscard===true&&isReviewedMultiDiscardCommand(c))&&!(streetModule.reviewedMultiMarketBuy===true&&isReviewedMultiMarketBuyCommand(c))&&!(streetModule.reviewedMultiSweep===true&&isReviewedMultiSweepCommand(c))&&!(streetModule.reviewedMultiOwnerActions===true&&isReviewedMultiOwnerActionCommand(c,streetModule))&&!(streetModule.reviewedMultiShowcase===true&&isReviewedMultiShowcaseCommand(c))&&!(streetModule.reviewedMultiGift===true&&isReviewedMultiGiftCommand(c,streetModule))))))fail('unreviewed multi-shop checkpoint lineage');
    segments.push({world:target,proof:prefix});
    cursor=prefix;target=prior;ceiling=null;
  }
  for(let i=segments.length-1;i>=0;i--){
    verifyReviewedHistorySegment({...segments[i],streetModule,createInitialWorld,isOrdinaryCommand,verifyOrdinaryDraws,checkpointStore},i!==segments.length-1);
  }
}
// Replay is deterministic, so a prefix this process has already replayed in
// full need not be replayed again: continue from its verified successor. The
// key covers the anchor, checkpoint and every command; signatures, physical
// files and the final world comparison are still checked on every call, and a
// new process always replays from the anchor. Nothing here is persisted.
const REPLAYED_PREFIX_LIMIT=64;
const replayedPrefixes=new WeakMap();
function prefixKeys(proof){
  let key=digest(JSON.stringify([proof.anchorKind,proof.anchor,proof.checkpoint??null]));
  return [key,...proof.commands.map(entry=>key=digest(key+JSON.stringify(entry)))];
}
function replayedPrefixStore(streetModule,isOrdinaryCommand,verifyOrdinaryDraws){
  let store=replayedPrefixes.get(streetModule);
  if(!store||store.isOrdinaryCommand!==isOrdinaryCommand||store.verifyOrdinaryDraws!==verifyOrdinaryDraws)
    replayedPrefixes.set(streetModule,store={isOrdinaryCommand,verifyOrdinaryDraws,worlds:new Map()});
  return store.worlds;
}
function verifyReviewedHistorySegment({world,proof,streetModule,createInitialWorld,isOrdinaryCommand,verifyOrdinaryDraws,checkpointStore=null,generation=null},verifiedMultiAnchor=false){
  withinBounds(proof);
  if(streetModule.reviewedNormalTime!==true)fail('reviewed runtime state required');
  const multi=streetModule.reviewedAccountRegistration===true&&streetModule.reviewedCrossPeriod===true&&world.shops.length>1;
  // Multi-store disk provenance is established by the exact replay below,
  // rather than assuming that an untrusted target snapshot is approved.
  if(!multi&&streetModule.validateReviewedWorldTimeState(world)!==true)fail('reviewed runtime state required');
  const anchor=decodeMemorySnapshot(proof.anchor);
  if(encodeMemorySnapshot(anchor)!==proof.anchor||anchor.worldId!==world.worldId||
     anchor.streetId!==world.streetId||anchor.revision+proof.commands.length!==world.revision)
    fail('anchor identity, canonical wire or revision lineage');
  const lineage=preflightReviewedHistoryLineage({anchor,commands:proof.commands,streetModule,isOrdinaryCommand});
  if(lineage.nowSeconds!==world.nowSeconds)fail('forged elapsed clock lineage');
  if(streetModule.reviewedAccountRegistration===true&&JSON.stringify(lineage.activeShopIds)!==JSON.stringify(world.shops.map(s=>s.id).sort((a,b)=>a-b)))fail('forged active shop lineage');
  if(proof.anchorKind==='fresh'){
    if(anchor.revision!==1||anchor.shops.length!==0)fail('fresh anchor shape');
    const seed=createSourceReviewedMemoryWorldAdapter({initialWorld:createInitialWorld({worldId:anchor.worldId,nowSeconds:anchor.nowSeconds}),streetModule});
    const initialized=executeMemoryCommand({repository:seed,streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});
    if(!initialized.ok||encodeMemorySnapshot(initialized.world)!==proof.anchor)fail('fresh source anchor mismatch');
  }else{
    if(!checkpointStore)fail('authenticated checkpoint verifier required');
    if(streetModule.reviewedCrossPeriod===true&&streetModule.reviewedAccountRegistration===true&&anchor.shops.length>1){
      // No signature-only admission for a multi-store anchor. The inner
      // verifier may skip duplicate traversal only after exact prior replay
      // by the enclosing authenticated walk.
      if(verifiedMultiAnchor)streetModule.validateReviewedWorldTimeState(anchor);
      else verifyMultiShopAnchor({anchor,proof,streetModule,createInitialWorld,isOrdinaryCommand,verifyOrdinaryDraws,checkpointStore,generation});
    }else if(streetModule.reviewedCrossPeriod===true)streetModule.authorizeVerifiedCheckpoint({world:anchor,proof,checkpointStore,generation});
    else checkpointStore.verifyChain(proof,generation);
  }
  const replayed=replayedPrefixStore(streetModule,isOrdinaryCommand,verifyOrdinaryDraws),keys=prefixKeys(proof);
  let start=keys.length-1;
  while(start>0&&!replayed.has(keys[start]))start--;
  const repository=createSourceReviewedMemoryWorldAdapter({streetModule,
    initialWorld:start>0?decodeMemorySnapshot(replayed.get(keys[start])):anchor});
  for(const entry of proof.commands.slice(start)){
    if(entry.kind===REVIEWED_WORLD_TIME_COMMAND)replayReviewedTimeHistoryEntry({repository,streetModule,entry});
    else{
      const before=repository.read();
      if(!verifyOrdinaryDraws(before,entry))fail('ordinary source RNG mismatch');
      const result=executeMemoryCommand({repository,streetModule,command:entry});
      if(!result.ok||result.world.nowSeconds!==ordinaryHistoryClock({before,command:entry,after:result.world,streetModule}))fail('ordinary source replay rejected or changed clock');
    }
  }
  if(encodeMemorySnapshot(repository.read())!==encodeMemorySnapshot(world))fail('full replayed WorldState differs from saved checkpoint');
  if(keys.length>1){
    const last=keys.at(-1);
    replayed.delete(last);replayed.set(last,encodeMemorySnapshot(world));
    if(replayed.size>REPLAYED_PREFIX_LIMIT)replayed.delete(replayed.keys().next().value);
  }
  if(multi&&streetModule.validateReviewedWorldTimeState(world)!==true)fail('reviewed multi-shop runtime state required');
  return world;
}
export function reviewedHistoryLineageCompatible(older,newer,checkpointStore=null){
  if(!older.proof||!newer.proof||older.world.worldId!==newer.world.worldId||older.world.revision>newer.world.revision)return false;
  // Both candidate slots have already been source verified. For a compacted
  // prefix, follow authenticated retained segments only as far as necessary.
  // Each step strictly decreases revision; never trust a free-standing hash.
  try{
    let proof=newer.proof;
    while(proof){
      if(older.proof){
        if(older.proof.anchorKind===proof.anchorKind&&older.proof.anchor===proof.anchor&&
           JSON.stringify(older.proof.checkpoint??null)===JSON.stringify(proof.checkpoint??null))
          return JSON.stringify(older.proof.commands)===JSON.stringify(proof.commands.slice(0,older.proof.commands.length));
      }
      if(proof.anchorKind!=='checkpoint'||!checkpointStore)return false;
      proof=checkpointStore.openPrefix(proof);
    }
  }catch{return false;}
  return false;
}
