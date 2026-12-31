import {STANDARD_STREET_PROFILE} from './platform/street-rule-profiles.mjs';
import {reviewR4StreetLord} from './original-r4-street-lord.mjs';
import {isReviewedMultiGiftCommand} from './original-r4-stable-gift-use.mjs';
import {isReviewedMultiShowcaseCommand} from './original-r4-showcase-log.mjs';
import {isReviewedMultiSweepCommand} from './original-r4-sweep.mjs';
import {isReviewedMultiOwnerActionCommand} from './original-r4-owner-actions.mjs';
import {isReviewedMultiMarketBuyCommand} from './market-buy-core.mjs';
import {createHash} from 'node:crypto';
import {REQUEST_PUBLICATION_KIND,isReviewedRequestPublicationCommand,reviewRequestPublication,projectReviewedRequestPublication} from './r4-reviewed-request-publication.mjs';
import {reviewAccountWis,describeAccountWisForm} from './b-account-wis.mjs';
import {readStreetFiles} from './street-local-files.mjs';
import {isWisKind,projectReviewedWisCommand,validateWisSubdata} from './r4-reviewed-wis-subdata.mjs';
import {isReviewedMultiDiscardCommand} from './original-r4-discard.mjs';
import {firstRegistrationClock,registrationCommandClock} from './original-r4-account-registration-command.mjs';
import {isStableOwnerUseCommand} from './original-r4-stable-showcase-resize-use.mjs';
import {isReviewedHistoryCheckpointStore} from './reviewed-history-checkpoint-store.mjs';
/** Opt-in source-reviewed local normal-time command and exact CAS reviewer.
 * No crossing settlement, external special EVENT context, arbitrary draw or
 * caller ordering. The original legacy/fixture StreetModule remains separate.
 */
import {projectR4CrossPeriodCandidate,projectR4SettledPeriodCandidate,R4_CROSS_PERIOD_CANDIDATE} from './original-r4-cross-period-candidate.mjs';
import {projectOriginalR4TimeSlices} from './original-r4-time-slices.mjs';
import {reviewOriginalSoloPeriodPhaseChain} from './original-period-solo-chain.mjs';
import {reviewR4CloseArchiveHash} from './original-r4-close-archive-hash.mjs';
import {loadStandardStreetModel} from './standard-street-model.mjs';
import {projectR4StreetTurnCandidate,reviewR4StreetPrizes,reviewR4StreetArena,isArenaPayments,R4_STREET_TURN_SOURCE} from './original-r4-street-turn.mjs';
import {reviewR4StreetGuild,isGuildTurnInput,isGuildCode,EMPTY_GUILD_FILE} from './original-r4-street-guild.mjs';
import {createIndependentDiskProjection,hasClosedShopArchive,independentCandidateWorld,R4_SETTLED_STATE} from './original-r4-independent-world-disk.mjs';
import {applyGameCommand,encodeMemorySnapshot,PERIOD_WORLD_SCHEMA} from './game-core-contract.mjs';
import {reviewR4SortedPreEvent} from './original-r4-sorted-pre-event.mjs';
import {reviewOriginalSoloSort} from './original-period-solo-sort.mjs';
import {reviewR4PreEventItemOverlay,validateR4PreEventPeriod} from './original-r4-pre-event-item-overlay.mjs';
import {reviewR4HashPolicy} from './original-r4-perl-hash-replay.mjs';
import {reviewOriginalR4DeclarativeEventCycle} from './original-r4-declarative-event-cycle.mjs';
import {reviewOriginalR4MultiEventFixture} from './original-r4-multi-event-order-fixture.mjs';
import {reviewOriginalSupportEventCallbacks} from './original-b57-support-event-callbacks.mjs';
import {reviewOriginalInstantEventCallbacks} from './original-instant-event-callbacks.mjs';
import {reviewOriginalLotoStartfunc} from './original-b58-loto-startfunc.mjs';
import {reviewOriginalB60HappyEvent} from './original-b60-happy-event-nowfunc.mjs';
import {sourceTimeDuration} from './r4-source-time-duration.mjs';
import {reviewOriginalR4TurnTrigger,projectOriginalR4TurnTrigger} from './original-r4-turn-trigger.mjs';
import {projectR4NormalTurnCandidate,R4_NORMAL_TURN_PROJECTION} from './original-r4-normal-turn-candidate.mjs';
import {validateP3Inventory} from './original-b41-playable-sale.mjs';
import {validateSourceSparseMarket} from './original-admin-world-bootstrap.mjs';
export const REVIEWED_WORLD_TIME_COMMAND='advance-reviewed-world-time';
const fail=s=>{throw new RangeError('R4 reviewed local world time: '+s)};
const keys=(o)=>Object.keys(o).sort().join(',');
export function isReviewedWorldTimeCommand(command){
  if(command===null||typeof command!=='object'||Array.isArray(command)||
    command.kind!==REVIEWED_WORLD_TIME_COMMAND||!Number.isSafeInteger(command.expectedRevision)||command.expectedRevision<0||
    !['expectedRevision,kind,minutes','exactSeconds,expectedRevision,kind','arena,exactSeconds,expectedRevision,kind','exactSeconds,expectedRevision,guild,kind','arena,exactSeconds,expectedRevision,guild,kind'].includes(keys(command).replace(/^(arena,)?closing,(?=exactSeconds,)/,'$1'))||
    Object.hasOwn(command,'closing')&&command.closing!==true||
    Object.hasOwn(command,'guild')&&!isGuildTurnInput(command.guild)||
    Object.hasOwn(command,'arena')&&!isArenaPayments(command.arena))return false;
  try{sourceTimeDuration(command);return true;}catch{return false;}
}
const same=(a,b)=>encodeMemorySnapshot(a)===encodeMemorySnapshot(b);
const STANDARD_JOBS=['drug','tool','weapon','armor','material','book','peddle','cow'];
const ordinaryKinds=['initialize-source-market','open-shop','edit-showcase','market-buy','use-item','discard-item','sweep-shop','change-owner-password','owner-login','register-owner'];
export function attachR4ReviewedTimeController({street,sources,reviewedDataRead=null,enableReviewedCrossPeriod=false,enableReviewedStableSourceTime=false,wisSources=null,localFileSources=null,requestSources=null,streetKit=null}){
  // A street with its own kit always runs the street-wide Turn with its rules.
  const rules=streetKit?.turnRules??null,profile=rules?.profile??STANDARD_STREET_PROFILE,jobs=rules?profile.jobs:STANDARD_JOBS;
  if(rules){if(!street?.reviewedEventCatalog||!enableReviewedStableSourceTime)fail('street rules need the stable street time');}
  else if(!street?.reviewedB41||!street.reviewedAllPlus||!street.reviewedNayuta||!street.reviewedEventCatalog||!street.reviewedLoto||!street.reviewedB59Iron||!street.reviewedB60Happy||!street.reviewedB61Sword||!street.reviewedSupportEventCallbacks||!street.reviewedInstantEventCallbacks)fail('all normal source dependencies required');
  const data=reviewedDataRead??reviewR4PreEventItemOverlay(sources,rules);
  const stableAccount=street.reviewedAccountRegistration===true;
  if(wisSources!==null&&(!stableAccount||!enableReviewedCrossPeriod))fail('WIS needs account disk');
  const wisReview=wisSources===null?null:reviewAccountWis(wisSources);
  if(localFileSources!==null&&(!stableAccount||!enableReviewedCrossPeriod))fail('fresh local files need account disk');
  if(requestSources!==null&&localFileSources===null)fail('request publication needs fresh local file coverage');
  const requestReview=requestSources===null?null:reviewRequestPublication(requestSources,sources.writeSource);
  if(requestSources!==null&&Object.hasOwn(requestSources,'enableCompletion')&&typeof requestSources.enableCompletion!=='boolean')fail('explicit request completion mode');
  const requestCompletion=requestReview!==null&&requestSources.enableCompletion===true;
  // Stable exact-second replay is shared by account open/inspect paths.
  // Live admission remains gated by the publisher and its private composition.
  if(typeof enableReviewedStableSourceTime!=='boolean'||
    enableReviewedStableSourceTime&&(!stableAccount||!enableReviewedCrossPeriod))fail('stable source time requires independent account disk');
  const stableTime=enableReviewedStableSourceTime;
  // Without the frozen user/error sources an absent owner still fails closed.
  const closable=stableTime&&sources.errorSource!==undefined;
  const stableTrigger=stableTime?reviewOriginalR4TurnTrigger(sources):null;
  const options={stableSingleSource:stableTime};
  const sorted=reviewR4SortedPreEvent(sources,options);
  const hash=reviewR4HashPolicy(sources,profile);
  const seven=rules?null:reviewOriginalR4DeclarativeEventCycle({
    compiledCatalog:street.reviewedEventCatalog,reviewedParams:data.params,itemDsl:sources.itemDsl,turnSource:sources.turnSource,readSource:sources.readSource});
  const eventSources={...sources,compiledCatalog:street.reviewedEventCatalog};
  const support=rules?null:stableTime?reviewOriginalSupportEventCallbacks(eventSources,options):street.reviewedSupportEventCallbacks;
  const instant=rules?null:stableTime?reviewOriginalInstantEventCallbacks(eventSources,options):street.reviewedInstantEventCallbacks;
  const loto=rules?null:stableTime?reviewOriginalLotoStartfunc({...eventSources,reviewedMarket11:street.reviewedMarketBuy11,reviewedSupportCallbacks:support},options):street.reviewedLoto;
  const happy=rules?null:stableTime?reviewOriginalB60HappyEvent(eventSources,options):street.reviewedB60Happy;
  const events=rules?null:reviewOriginalR4MultiEventFixture({
    compiledCatalog:street.reviewedEventCatalog,reviewedSeven:seven,turnSource:sources.turnSource,readSource:sources.readSource,
    reviewedSupportCallbacks:support,reviewedInstantCallbacks:instant,
    reviewedLotoCallbacks:loto,reviewedHappyEvent:happy,reviewedIronEvent:street.reviewedB59Iron,reviewedSwordEvent:street.reviewedB61Sword,reviewedManualEvents:data.manual},options);
  const enabledKinds=stableAccount?['initialize-source-market','register-owner','owner-login','change-owner-password',...(street.reviewedDiscard===true?['discard-item']:[]),...(street.reviewedSweep===true?['sweep-shop']:[]),...(street.reviewedOwnerActions??[]),...(street.reviewedStableMarketBuy===true?['market-buy']:[]),...(street.reviewedStableShowcase===true?['edit-showcase']:[]),...((street.reviewedStableGiftUse===true||street.reviewedStableShowcaseResize===true||street.reviewedStableBookWork===true||street.reviewedStableCareerChange===true)?['use-item']:[])]:ordinaryKinds;
  const disk=enableReviewedCrossPeriod?createIndependentDiskProjection({sources,sort:stableAccount?reviewOriginalSoloSort(sources,{stableSingleSource:true}):sorted.sort,street,
    enableReviewedWisSubdata:wisReview!==null,localFileSources,enableReviewedRequestPublication:requestReview!==null,enableReviewedRequestCompletion:requestCompletion,verifyCommittedMultiWorld(world){validate(world);requireProvenance(world);}}):null;
  const reviewedPeriod=enableReviewedCrossPeriod?reviewOriginalSoloPeriodPhaseChain({...sources,model:rules?.model??loadStandardStreetModel(sources.itemDsl,sources.rebelDsl),bootstrapMeta:'500000,100,,0,0:0:0:0:5001:0:5001:0:0:2000:0',compiledLimits:street.reviewedGiftMapUse.limits.map(x=>x.limit),includeReviewedDignity:true,includeReviewedShopExpiry:true,includeReviewedActualCloseShop:closable,includeReviewedSaleTax:true},options,profile):null;
  const reviewedCloseHash=reviewedPeriod&&closable?reviewR4CloseArchiveHash(sources,profile):null;
  // A structurally valid settled snapshot is NOT an acquisition proof.
  // Only exact derived successors or an authenticated replay anchor may
  // initialize the crossing CAS adapter. Retain bounded canonical digests.
  const reviewedPrizes=reviewedCloseHash&&!rules?reviewR4StreetPrizes({itemDsl:sources.itemDsl,limits:street.reviewedGiftMapUse.limits}):null;
  // One source Turn over several shops, only in the stable account scope.
  const streetTime=stableAccount&&reviewedCloseHash!==null;
  if(rules&&!streetTime)fail('street rules need closures');
  const reviewedArena=streetTime?reviewR4StreetArena({periodSource:sources.periodSource,funcSource:sources.readSource}):null;
  const reviewedGuild=streetTime&&sources.guildSource!==undefined?reviewR4StreetGuild(sources):null;
  const reviewedLord=streetTime&&localFileSources!==null?reviewR4StreetLord({compiledCatalog:rules?rules.eventCatalog:street.reviewedEventCatalog,rebelDsl:sources.rebelDsl,turnSource:sources.turnSource,
    periodSource:sources.periodSource,detailSource:sources.detailSource,configSource:sources.configSource},street.profile):null;
  // A lord, a tax or a rebellion: only the street-wide Turn computes these.
  const lordOf=world=>{
    if(reviewedLord===null||!world.period.disk||world.revision===0)return null;
    const taxRate=disk.readPlayTaxRate(world),army=world.period.disk.streetLocalFiles['army.cgi'];
    if(!world.period.town.leader&&!world.period.eventState.rebel&&!taxRate&&!world.shops.some(s=>s.taxmode))return null;
    return {taxRate,armyBytes:army?.status==='present'?army.bytes:null};
  };
  const guildFilesOf=world=>{const live=world.period.disk.live;return {definitions:live['guild.cgi'].bytes,ledger:live['guildbal.cgi'].bytes};};
  const guildStreet=world=>reviewedGuild!==null&&Boolean(world.period.disk)&&(world.shops.some(s=>s.guild)||guildFilesOf(world).definitions!==EMPTY_GUILD_FILE||guildFilesOf(world).ledger!=='');
  const approved=new Set();
  const identity=w=>createHash('sha256').update(encodeMemorySnapshot(w)).digest('hex');
  function remember(w){if(!disk)return;const key=identity(w);approved.delete(key);approved.add(key);if(approved.size>4096)approved.delete(approved.values().next().value);}
  function requireProvenance(w){if(disk&&w.revision!==0&&!approved.has(identity(w)))fail('crossing world has no verified command provenance');}
  // Multi-store registration is reviewed through exact successor replay,
  // never through a caller-selected upper bound for disk mtimes.
  const multiRegistration=world=>world.shops.length>1;
  const multiDiscard=stableAccount&&disk!==null&&street.reviewedDiscard===true;
  const multiBuy=stableAccount&&disk!==null&&street.marketBuy?.reviewedMultiMarketBuy===true;
  const multiSweep=stableAccount&&disk!==null&&street.reviewedSweep===true;
  const multiOwnerActions=stableAccount&&disk!==null&&Boolean(street.reviewedOwnerActions?.length);
  const multiShowcase=stableAccount&&disk!==null&&street.reviewedStableShowcase===true;
  const multiGift=stableAccount&&disk!==null&&street.reviewedStableGiftUse===true;
  const reviewedMultiCommand=command=>command?.kind==='register-owner'||
    (streetTime&&isReviewedWorldTimeCommand(command))||
    (stableAccount&&street.reviewedOwnerLogin===true&&command?.kind==='owner-login')||
    (stableAccount&&street.reviewedAccountPasswordChange===true&&command?.kind==='change-owner-password')||
    (wisReview!==null&&isWisKind(command?.kind))||
    (requestReview!==null&&isReviewedRequestPublicationCommand(command,requestCompletion))||
    (multiDiscard&&isReviewedMultiDiscardCommand(command))||
    (multiBuy&&isReviewedMultiMarketBuyCommand(command))||
    (multiSweep&&isReviewedMultiSweepCommand(command))||
    (multiOwnerActions&&isReviewedMultiOwnerActionCommand(command,street))||
    (multiShowcase&&isReviewedMultiShowcaseCommand(command))||
    (multiGift&&isReviewedMultiGiftCommand(command,street));
  function requireReviewedMultiCommand(world,command){
    if(multiRegistration(world)&&!reviewedMultiCommand(command))
      fail('multi-shop ordinary command not reviewed');
  }
  function validateShape(world){
    if(world?.schema!==PERIOD_WORLD_SCHEMA||world.streetId!==street.id||world.events!==null||
       world.shops.length>(stableAccount&&disk?50:1))fail('reviewed local one-shop v2 world required');
    const period=disk?independentCandidateWorld(world).period:world.period;
    if(disk){
      if(world.revision===0&&(world.market!==null||world.shops.length!==0||period.settledCount!==0||world.period.disk!==undefined))fail('revision zero requires fresh source seed');
      if(period.settledCount>0&&world.period.state!==R4_SETTLED_STATE)fail('committed settlement state required');
      // Without a shop period.cgi does not run, so only a street that once
      // closed its last shop (and so keeps its archive) may lag behind.
      const boundary=Math.floor((world.nowSeconds+10800)/129600)*129600-10800,last=period.lastSettledBoundarySeconds;
      if(period.settledCount>0&&last!==boundary&&!(hasClosedShopArchive(world.period.disk)&&last<boundary&&(last+10800)%129600===0))fail('settled clock lineage');
      if(!multiRegistration(world))disk.validate(world);
      if(world.period.disk&&Object.hasOwn(world.period.disk,'streetLocalFiles')!==(localFileSources!==null))fail('fresh local file coverage mismatch');
      if(world.period.disk&&Object.hasOwn(world.period.disk,'subdata')){
        if(!wisReview)fail('unreviewed WIS disk');
        validateWisSubdata(world.period.disk,world.shops,world.streetId);
      }
    }
    validateR4PreEventPeriod({reviewed:data,period,activeOrder:Object.keys(period.eventState??{}),candidateSettled:Boolean(disk)});
    if(world.market===null){
      if(world.revision!==0||world.shops.length!==0||Object.keys(world.period.eventState).length!==0)fail('only fresh source market anchor');
    }else if(!validateSourceSparseMarket(world.market))fail('reviewed market');
    for(const shop of world.shops){
      if((stableAccount?(!Number.isSafeInteger(shop.id)||shop.id<100):shop.id!==1)||shop.status!==1||![undefined,null,0,'',false].includes(shop.guild)&&!(reviewedGuild!==null&&isGuildCode(shop.guild)))fail('single independent active shop required');
      // Ordinary commerce/save scope is not the much narrower normal-turn
      // projection scope. No unreviewed time passage is granted here.
      const limits=street.reviewedGiftMapUse.limits;
      if(!Array.isArray(shop.item)||shop.item.length!==profile.itemCount||
         shop.item.some((n,i)=>!Number.isSafeInteger(n)||n<0||
           !Number.isSafeInteger(limits[i]?.limit)||n>limits[i].limit)||
         !Number.isSafeInteger(shop.showcasecount)||shop.showcasecount<1||shop.showcasecount>8||
         shop.showcase?.length!==shop.showcasecount||shop.price?.length!==shop.showcasecount||
         !jobs.includes(shop.job??'')&&(shop.job??'')!=='')
        fail('ordinary source stock, career or shelf shape');
      const exp=shop.exp??{};
      if(typeof exp!=='object'||Array.isArray(exp)||Object.entries(exp).some(([id,n])=>
        !/^[1-9][0-9]*$/.test(id)||Number(id)>profile.itemCount||
        !Number.isSafeInteger(n)||n<0||n>1000)||Object.values(exp).reduce((a,b)=>a+b,0)>3600)
        fail('ordinary source EXP bounds');
    }
    return true;
  }
  function validate(world){
    validateShape(world);
    // The existing canonical digest covers the complete disk envelope,
    // including every preserved/rotated/copied file and its mtime.
    // Multi-shop digests are remembered only after exact command replay.
    if(multiRegistration(world))requireProvenance(world);
    return true;
  }
  function propose(world,command){
    if(stableAccount&&!stableTime)fail('stable account gameplay time not yet reviewed');
    if(!isReviewedWorldTimeCommand(command)||command.expectedRevision!==world.revision||
      stableTime!==Object.hasOwn(command,'exactSeconds'))fail('exact reviewed time command and revision');
    const duration=sourceTimeDuration(command);
    const durationFields=stableTime?{exactSeconds:command.exactSeconds}:{minutes:command.minutes};
    validate(world);
    if(world.shops.length!==1&&!(streetTime&&multiRegistration(world)))fail('reviewed time requires one shop');
    if(stableTime){
      // Replay checks the same source gate, not merely a claimed duration.
      // The current disk contract verifies lasttime.cgi and play's clock.
      const locked=disk.readLifecycleHeader(world).lasttime;
      // The one exception is marked in the command: the street catches up
      // before the owner of one of its last two shops closes.
      const {due}=projectOriginalR4TurnTrigger({reviewed:stableTrigger,
        nowSeconds:locked+duration.seconds,lasttimeMtime:world.period.disk.live['lasttime.cgi'].mtime});
      if(locked!==world.nowSeconds||(command.closing?due||world.shops.length!==2:!due))
        fail('source Turn gate not due');
    }
    // A shop with an arena account uses the street coordinator, also alone.
    if(rules||multiRegistration(world)||lordOf(world)!==null||command.arena||command.guild||guildStreet(world)||streetTime&&world.shops[0].drmoney)return proposeStreetTurn(world,command,duration);
    validateP3Inventory(world.shops[0],street.reviewedGiftMapUse,street.reviewedB41);
    const input=disk?independentCandidateWorld(world):world;
    const args={world:input,...durationFields,street,reviewedR4:sorted,reviewedDataRead:data,reviewedHash:hash,reviewedEvents:events,reviewedPeriod,reviewedCloseHash,sessionFileNames:Object.keys(world.period.disk?.subdata??{})};
    const crossing=disk&&projectOriginalR4TimeSlices({reviewed:street.reviewedB41.turnSlices,lastSeconds:world.nowSeconds,nowSeconds:world.nowSeconds+duration.seconds}).crossesSettlement;
    if(disk&&(crossing||world.period.settledCount>0)){
      const candidate=(world.period.settledCount>0?projectR4SettledPeriodCandidate:projectR4CrossPeriodCandidate)(args);
      const {shops,market,period,nowSeconds,evidence,closure=null}=candidate;
      if(candidate.source!==R4_CROSS_PERIOD_CANDIDATE||candidate.committable!==false||nowSeconds!==world.nowSeconds+duration.seconds||(shops.length===0)!==Boolean(closure))fail('complete crossing source candidate required');
      if(!closure)validateP3Inventory(shops[0],street.reviewedGiftMapUse,street.reviewedB41);
      const trace={drawPolicy:evidence.drawPolicy,hashPolicy:evidence.hashPolicy,seed:evidence.seed,interpreter:evidence.interpreter,slices:evidence.slices.map(s=>({dateupdate:s.dateupdate,spanSeconds:s.spanSeconds,activeOrder:s.activeOrder,eventOrder:s.eventOrder,nowOrder:s.nowOrder,preEventDraws:s.preEventDraws,eventDrawRanges:s.eventDrawRanges,eventSamples:s.eventSamples,logs:s.eventLogs})),...(closure?{closedShopIds:[closure.shopId]}:{})};
      // Compact source-derived receipts for actual player acceptance. These
      // are derived from the same reviewed candidate, not a second formula.
      const itemTurnAffectedSlices=evidence.slices.reduce((n,s)=>n+s.preEvent.receipt.itemCallbackStage.itemTurnAffectedShops,0);
      const boundary=evidence.slices.find(s=>s.dateupdate===1)?.preEvent;
      const settled=boundary?.settlement.shop??boundary?.settlement.closedShop;
      const settlementReceipt=boundary?{prize:boundary.settlement.prize,maintenance:boundary.settlement.maintenance,
        naturalSaleCount:boundary.receipt.naturalSaleCount,soldItemId:boundary.receipt.soldItemId,
        cashBeforeLedger:boundary.periodLogInput.shop.money,cashAfterLedger:settled.money,
        saleBeforeLedger:boundary.periodLogInput.shop.saletoday,payBeforeLedger:boundary.periodLogInput.shop.paytoday,
        taxBeforeLedger:boundary.periodLogInput.shop.taxtoday,rankingCount:settled.rankingcount,
        expAfterLedger:settled.exp,cityTaxIn:boundary.settlement.town.in}:null;
      return disk.finalize({before:world,command,applied:{shops,market,period,nowSeconds,receipt:{action:REVIEWED_WORLD_TIME_COMMAND,source:R4_CROSS_PERIOD_CANDIDATE,...durationFields,elapsedSeconds:duration.seconds,naturalSaleCount:evidence.slices.reduce((n,s)=>n+s.preEvent.receipt.naturalSaleCount,0),itemTurnAffectedSlices,settlementReceipt,sourceTrace:trace,preEventDrawCount:evidence.slices.reduce((n,s)=>n+s.preEventDraws.length,0),totalDraws:evidence.drawsUsed,scope:'reviewed independent local world crossing and subsequent source time'}},logRows:disk.crossLogs(candidate),closures:closure?[closure]:[]});
    }
    const candidate=projectR4NormalTurnCandidate(args);
    if(candidate.source!==R4_NORMAL_TURN_PROJECTION||candidate.committable!==false||
       candidate.evidence.eventOrder.length!==17||candidate.evidence.preEventReceipt.originalSortApplied!==true||
       candidate.evidence.eventDrawRanges.length!==candidate.evidence.eventSamples.length||
       candidate.nowSeconds!==world.nowSeconds+duration.seconds)fail('incomplete reviewed normal phases');
    const {shops,market,period,nowSeconds,evidence}=candidate;
    // Separate reviewed command adapter owns the complete successor and
    // exact CAS recheck. Never pass a partial noncommittable proposal to Core.
    if(!disk)validate({...world,shops,market,period,nowSeconds,revision:world.revision+1});
    validateP3Inventory(shops[0],street.reviewedGiftMapUse,street.reviewedB41);
    const {preEventReceipt,...trace}=evidence;
    const applied={shops,market,period,nowSeconds,receipt:{
      action:REVIEWED_WORLD_TIME_COMMAND,source:R4_NORMAL_TURN_PROJECTION,
      ...durationFields,elapsedSeconds:duration.seconds,
      naturalSaleCount:preEventReceipt.naturalSaleCount,
      itemTurnAffectedSlices:preEventReceipt.itemCallbackStage.itemTurnAffectedShops,settlementReceipt:null,
      sourceTrace:trace,preEventDrawCount:evidence.preEventDraws.length,
      totalDraws:evidence.preEventDraws.length+evidence.eventSamples.length,
      scope:'source-reviewed local single-shop nonsettling normal time; no external special EVENT or 36h settlement',
    }};
    return disk?disk.finalize({before:world,command,applied,logRows:disk.normalLogs(trace.logs,nowSeconds)}):applied;
  }
  function proposeStreetTurn(world,command,duration){
    const withGuild=Boolean(command.guild)||guildStreet(world),lord=lordOf(world);
    const candidate=projectR4StreetTurnCandidate({rules,world:independentCandidateWorld(world),exactSeconds:command.exactSeconds,street,reviewedR4:sorted,
      reviewedDataRead:data,reviewedHash:hash,reviewedEvents:events,reviewedPeriod,reviewedPrizes,reviewedArena,...(command.arena?{arena:command.arena}:{}),...(lord?{reviewedLord,lord}:{}),
      ...(withGuild?{reviewedGuild,guildFiles:guildFilesOf(world),guild:command.guild??null}:{}),reviewedCloseHash,...(rules?.afterSettlement?{streetFiles:readStreetFiles(world)}:{}),sessionFileNames:Object.keys(world.period.disk?.subdata??{})});
    const {shops,market,period,nowSeconds,evidence,closures}=candidate;
    if(candidate.source!==R4_STREET_TURN_SOURCE||candidate.committable!==false||nowSeconds!==world.nowSeconds+duration.seconds||
       shops.length+closures.length!==world.shops.length)fail('complete street source candidate required');
    const sourceTrace={drawPolicy:evidence.drawPolicy,hashPolicy:evidence.hashPolicy,seed:evidence.seed,interpreter:evidence.interpreter,
      slices:evidence.slices.map(s=>({dateupdate:s.dateupdate,spanSeconds:s.spanSeconds,activeOrder:s.activeOrder,eventOrder:s.eventOrder,nowOrder:s.nowOrder,
        draws:s.draws,ranges:s.ranges,logs:s.eventLogs})),...(closures.length?{closedShopIds:closures.map(c=>c.shopId)}:{})};
    return disk.finalize({before:world,command,streetTurn:true,closures,...(withGuild?{guildFiles:candidate.guild.files}:{}),...(lord?{lord:candidate.lord}:{}),...(candidate.streetFiles?{streetFiles:candidate.streetFiles}:{}),logRows:disk.streetLogs(candidate),
      applied:{shops,market,period,nowSeconds,receipt:{action:REVIEWED_WORLD_TIME_COMMAND,source:R4_STREET_TURN_SOURCE,exactSeconds:command.exactSeconds,
        elapsedSeconds:duration.seconds,naturalSaleCount:evidence.slices.reduce((n,s)=>n+s.naturalSaleCount,0),
        itemTurnAffectedSlices:evidence.slices.reduce((n,s)=>n+s.itemTurnAffectedShops,0),settlementReceipt:null,
        streetSettlements:evidence.slices.filter(s=>s.settlement).map(s=>s.settlement.receipts),sourceTrace,totalDraws:evidence.drawsUsed,
        ...(candidate.guild?.dissolved.length?{dissolvedGuilds:candidate.guild.dissolved}:{}),scope:'reviewed independent local street with several shops'}}});
  }
  function proposeRequest(world,command){
    validate(world);requireProvenance(world);
    const effect=projectReviewedRequestPublication({review:requestReview,world,command,taxRate:disk.readPlayTaxRate(world),completion:requestCompletion});
    return disk.finalizeRequest({before:world,command,effect});
  }
  const wrapped=Object.freeze({...street,
    capabilities:Object.freeze([...street.capabilities.filter(k=>enabledKinds.includes(k)),...(stableAccount&&!stableTime?[]:[REVIEWED_WORLD_TIME_COMMAND]),...(wisReview?['send-wis','consume-wis']:[]),...(requestReview?[REQUEST_PUBLICATION_KIND]:[])]),
    ...(wisReview?{reviewedWisSubdata:true,
      describeReviewedWisForm(input){validate(input.world);requireProvenance(input.world);return describeAccountWisForm({...input,review:wisReview});},
      previewReviewedWisCommand(world,command){validate(world);requireProvenance(world);return projectReviewedWisCommand({review:wisReview,world,command});}
    }:{}),
    ...(localFileSources!==null?{reviewedFreshStreetFiles:true}:{}),
    ...(requestReview?{reviewedRequestPublication:true,reviewedRequestCompletion:requestCompletion}:{}),
    ...(multiDiscard?{reviewedMultiDiscard:true}:{}),
    ...(multiBuy?{reviewedMultiMarketBuy:true}:{}),
    ...(multiSweep?{reviewedMultiSweep:true}:{}),
    ...(multiOwnerActions?{reviewedMultiOwnerActions:true}:{}),
    ...(multiShowcase?{reviewedMultiShowcase:true}:{}),
    ...(multiGift?{reviewedMultiGift:true}:{}),
    reviewedNormalTime:true,
    reviewedStableSourceTime:stableTime,
    ...(streetTime?{reviewedStreetTime:true,
      // Arena payments wait for a settlement and take part in only one.
      planArenaTurn({world,exactSeconds}){
        const slices=projectOriginalR4TimeSlices({reviewed:rules?.turnSlices??street.reviewedB41.turnSlices,lastSeconds:world.nowSeconds,nowSeconds:world.nowSeconds+exactSeconds}).effectiveSlices;
        const settlements=slices.filter(s=>s.dateupdate===1);
        return {settles:settlements.length>0,exactSeconds:settlements.length>1?settlements[0].timespanSeconds+settlements[1].timespanSeconds-1:exactSeconds};
      }}:{}),
    reviewedCrossPeriod:Boolean(disk),
    reviewedRegistrationRequestClock:stableAccount&&Boolean(disk),
    ...(disk?{finalizeReviewedTransition({before,command,applied}){
      validate(before);
      requireReviewedMultiCommand(before,command);
      if(command.kind===REVIEWED_WORLD_TIME_COMMAND)return applied;
      if(wisReview&&isWisKind(command.kind))return applied;
      if(requestReview&&command.kind===REQUEST_PUBLICATION_KIND)return applied;
      if(!enabledKinds.includes(command.kind)||command.kind==='reviewed-sparse-all-plus'||(stableAccount&&command.kind==='use-item'&&!isStableOwnerUseCommand(command,street)&&!(multiGift&&isReviewedMultiGiftCommand(command,street))))fail('unreviewed independent ordinary command');
      return disk.finalize({before,command,applied});
    }}:{}),
    validateReviewedWorldTimeState:validate,
    ...(disk?{readReviewedLifecycleHeader(world){
      validate(world);requireProvenance(world);
      return disk.readLifecycleHeader(world);
    },readReviewedPlayTaxRate(world){
      validate(world);requireProvenance(world);
      return disk.readPlayTaxRate(world);
    },readReviewedStreetFileAbsence(world){
      validate(world);requireProvenance(world);
      return disk.readStreetFileAbsence(world);
    }}:{}),
    ...(disk?{authorizeVerifiedCheckpoint({world,proof,checkpointStore,generation}){
      if(!isReviewedHistoryCheckpointStore(checkpointStore)||proof.anchor!==encodeMemorySnapshot(world))fail('authenticated checkpoint anchor required');
      checkpointStore.verifyChain(proof,generation);
      // A multi-store anchor is not admitted by a signature alone. The
      // history verifier must replay the retained source command prefix.
      validate(world);remember(world);
    }}:{}),
    apply({world,command}){
      if(command.kind===REVIEWED_WORLD_TIME_COMMAND)return propose(world,command);
      if(requestReview&&command.kind===REQUEST_PUBLICATION_KIND)return proposeRequest(world,command);
      if(wisReview&&isWisKind(command.kind)){
        validate(world);requireProvenance(world);
        const p=projectReviewedWisCommand({review:wisReview,world,command});
        if(!p.changed)fail('absent WIS needs no publication');
        return p.applied;
      }
      if(!enabledKinds.includes(command.kind))fail('legacy or internal fixture cannot enter reviewed normal-time runtime');
      validate(world);
      requireReviewedMultiCommand(world,command);
      if(disk&&command.kind==='reviewed-sparse-all-plus')fail('isolated PLUS fixture cannot enter crossing runtime');
      return street.apply({world,command});
    },
    reviewPeriodTransition({before,after,command=null,initial=false}){
      validate(before);requireProvenance(before);
      if(before.worldId!==after.worldId||before.streetId!==after.streetId||after.revision!==before.revision+1)fail('identity/revision transition');
      if(initial){
        if(command!==null||!same({...before,revision:after.revision},after))fail('initial validation must not alter source state');
        return true;
      }
      requireReviewedMultiCommand(before,command);
      if(multiRegistration(after)){
        if(!disk||!stableAccount||!reviewedMultiCommand(command))fail('unreviewed multi-shop successor');
        // Only structural validation here. The exact disk projection and
        // full successor comparison below are the sole new provenance path.
        validateShape(after);
      }else validate(after);
      if(requestReview&&command?.kind===REQUEST_PUBLICATION_KIND){
        const p=proposeRequest(before,command);
        if(!same({...before,shops:p.shops,period:p.period,revision:before.revision+1},after))fail('request publication CAS replay mismatch');
        remember(after);return true;
      }
      if(wisReview&&isWisKind(command?.kind)){
        const p=projectReviewedWisCommand({review:wisReview,world:before,command});
        if(!p.changed||!same({...before,period:p.applied.period,revision:before.revision+1},after))fail('WIS CAS replay mismatch');
        remember(after);return true;
      }
      if(command?.kind===REVIEWED_WORLD_TIME_COMMAND){
        const p=propose(before,command);
        const expected={...before,shops:p.shops,market:p.market,period:p.period,nowSeconds:p.nowSeconds,revision:before.revision+1};
        if(!same(expected,after))fail('CAS successor differs from exact source normal-time replay');
        remember(after);return true;
      }
      if(disk){
        if(!enabledKinds.includes(command?.kind)||command.kind==='reviewed-sparse-all-plus'||(stableAccount&&command.kind==='use-item'&&!isStableOwnerUseCommand(command,street)&&!(multiGift&&isReviewedMultiGiftCommand(command,street))))fail('unreviewed independent ordinary transition');
        const clock=command.kind==='register-owner'&&before.shops.length>0?
          registrationCommandClock({world:before,command}).lasttimeSeconds:firstRegistrationClock({world:before,command});
        if(after.nowSeconds!==clock)fail('unreviewed independent ordinary transition');
        const result=applyGameCommand({world:before,command,streetModule:street});
        if(!result.ok)fail('source ordinary replay rejected');
        const p=disk.finalize({before,command,applied:{shops:result.world.shops,market:result.world.market,period:result.world.period,receipt:result.details}});
        if(!same({...before,shops:p.shops,market:p.market,period:p.period,nowSeconds:p.nowSeconds??before.nowSeconds,revision:before.revision+1},after))fail('independent ordinary CAS replay mismatch');
        remember(after);return true;
      }
      if(!enabledKinds.includes(command?.kind)||before.nowSeconds!==after.nowSeconds||
         JSON.stringify(before.period)!==JSON.stringify(after.period))fail('unreviewed clock, EVENT or command transition');
      // Normal commerce still goes through the same GameCore registry;
      // direct CAS cannot invent assets or EXP. No recursion: ordinary
      // commands in this path cannot change the clock or period.
      const applied=applyGameCommand({world:before,command,streetModule:wrapped});
      if(!applied.ok||!same(applied.world,after))fail('CAS ordinary command replay mismatch');
      return true;
    }
  });
  return wrapped;
}
