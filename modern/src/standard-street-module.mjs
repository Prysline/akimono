import {STANDARD_STREET_PROFILE,MAX_STREET_SHOPS} from './platform/street-rule-profiles.mjs';
import {wholeStoreShape} from './platform/street-rule-profiles.mjs';
import {ownerActionKeepsPeriod} from './original-r4-owner-actions.mjs';
import {isAbsentGuild,isGuildCode,readStreetGuildFiles} from './original-r4-street-guild.mjs';
import {isReviewedMultiShowcaseCommand} from './original-r4-showcase-log.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {isReviewedMultiGiftCommand,reviewStableGiftUseSources} from './original-r4-stable-gift-use.mjs';
import {reviewStableShowcaseResizeUses} from './original-r4-stable-showcase-resize-use.mjs';
import {reviewStableCareerUses} from './original-r4-stable-career-use.mjs';
import {reviewStableBookWorkUses} from './original-r4-stable-book-work-use.mjs';
import {reviewOriginalSweep,describeOriginalSweep,projectOriginalSweep} from './original-r4-sweep.mjs';
import {streetStockShops} from './market-buy-core.mjs';
import {reviewTargetUses,needsTargetShop,OWNER_USE_KIND,UNKNOWN_USE,reviewOwnerUse,isOwnUseRule,describeOwnerUse,projectOwnerUse} from './original-r4-owner-use.mjs';
import {OWNER_PEER_BUY_KIND,reviewOwnerPeerBuy,refuseOwnerPeerBuy,projectOwnerPeerBuy,readOwnerPeerOffer} from './original-r4-owner-peer-buy.mjs';
import {OWNER_GUILD_KIND,reviewOwnerGuild,planOwnerGuild,projectOwnerGuild} from './original-r4-owner-guild.mjs';
import {OWNER_HOUSE_KIND,reviewOriginalOwnerHouse,refuseOwnerHouse,projectOwnerHouse,readOwnerHouse,readChurchCouples} from './original-r4-owner-house.mjs';
import {SHOP_RESTRICTION_KIND,projectShopRestriction} from './original-r4-shop-restriction.mjs';
import {OWNER_DOCK_KIND,reviewOwnerDock,refuseOwnerDock,projectOwnerDock,readOwnerDock,readTradeHouse,fleetsAtSea} from './original-r4-owner-dock.mjs';
import {OWNER_DWARF_KIND,reviewOriginalOwnerDwarf,refuseOwnerDwarf,projectOwnerDwarf,readOwnerDwarf} from './original-r4-owner-dwarf.mjs';
import {OWNER_REBELLION_KIND,OWNER_LORD_KIND,reviewOriginalOwnerLord,readOwnerRebellion,refuseOwnerRebellion,projectOwnerRebellion,readOwnerLord,refuseOwnerLord,projectOwnerLord,committedTownTaxRate} from './original-r4-owner-lord.mjs';
import {streetSaleTaxRate} from './original-r4-street-lord.mjs';
import {OWNER_ARMY_KIND,reviewOriginalOwnerArmy,refuseOwnerArmy,projectOwnerArmy,readOwnerArmy} from './original-r4-owner-army.mjs';
import {OWNER_REQUEST_KIND,reviewOriginalOwnerRequests,refuseOwnerRequest,projectOwnerRequest,readOwnerRequests} from './original-r4-owner-requests.mjs';
import {OWNER_PALACE_KIND,reviewOriginalOwnerPalace,refuseOwnerPalace,projectOwnerPalace} from './original-r4-owner-palace.mjs';
import {OWNER_PROFILE_KIND,reviewOriginalOwnerProfile,planOwnerProfile,projectOwnerClosure,projectOwnerProfile} from './original-r4-owner-profile.mjs';
import {reviewOriginalDiscard,listOriginalDiscardOffers,projectOriginalDiscard} from './original-r4-discard.mjs';
import {reviewOriginalAccountPasswordChange,projectOriginalAccountPasswordChange} from './original-r4-account-password-command.mjs';
import {reviewOriginalOwnerLogin,projectOriginalOwnerLoginCommand} from './original-r4-owner-login.mjs';
import {reviewOriginalRegistrationCommand,projectOriginalRegistrationCommand} from './original-r4-account-registration-command.mjs';
import {reviewOriginalBuyDetail,describeOriginalBuyDetail} from './original-r4-buy-detail.mjs';
import {reviewOriginalBuyForm,describeOriginalBuyForm} from './original-r4-buy-form.mjs';
import {reviewNormalCommerceItems} from './reviewed-normal-commerce-items.mjs';
import {reviewOriginalBalanceView,describeOriginalBalance,describeOriginalOwnerBalance} from './original-r4-balance-view.mjs';
import {reviewOriginalSoloSort,projectOriginalSoloSort} from './original-period-solo-sort.mjs';
import {reviewOriginalWarehouse,describeOriginalWarehouse,reviewOriginalMarketSurvey,describeOriginalOwnerWarehouse,describeOriginalMarketSurvey} from './original-r4-warehouse-view.mjs';
import {reviewOriginalShowcaseView,describeOriginalShowcase,describeOriginalOwnerShowcase} from './original-r4-showcase-view.mjs';
import {reviewOriginalWholesaleVoucher,runReviewedWholesaleVoucher} from './original-r4-wholesale-voucher.mjs';
import {independentCandidateWorld} from './original-r4-independent-world-disk.mjs';
/**
 * Standard Street source-reviewed module (B-31 baseline through R2-A).
 * Supplies DSL/source-backed item rules, market ordering/wire format, shop
 * creation and showcase constraints to the shared GameCore.
 * R2-A: common market-buy accounting runs in market-buy-core.mjs, NOT here.
 * Standard Street @@FUNCBUY voucher threshold is source-reviewed; buyers
 * above the threshold fail closed until its actual effect is implemented.
 * R2-B: compiled ordinary market rules come from source ITEM data.
 * R2-C: source buying has one formal command and one GameCore engine; no legacy projections.
 * Original Perl is never evaluated by live Node game commands.
 * Full generic USE, natural sales, period settlement, auth, and CGI are NOT
 * established by R2-A; B-xx reviewed portions remain source-bounded.
 */
import {parseDsl} from './parse-dsl.mjs';
import {compileStandardStreetMarketBuyRegistry}
  from './standard-street-market-buy-registry.mjs';
import {compileReviewedGiftMapUse}
  from './reviewed-gift-map-use.mjs';
import {compileReviewedGiftUseVariants}
  from './reviewed-gift-use-variants.mjs';
import {compileReviewedDeclarativeUses}
  from './reviewed-declarative-use-compiler.mjs';
import {compileReviewedGatheringMapUses}
  from './reviewed-gathering-map-uses.mjs';
import {reviewOriginalSparseWorldBootstrap,createOriginalSparseMarket,
  validateSourceSparseMarket,ORIGINAL_SPARSE_MARKET_SOURCE,
  traceOriginalSparseGiftWholesale}
  from './original-admin-world-bootstrap.mjs';
import {reviewOriginalSparsePlusTurn,projectOriginalSparsePlusTurn}
  from './original-sparse-wholesale-plus.mjs';
import {reviewOriginalSparseMultiPlus,projectOriginalSparseMultiPlus}
  from './original-sparse-multi-plus.mjs';
import {reviewOriginalSparseAllPlus,projectOriginalSparseAllPlus}
  from './original-sparse-all-plus.mjs';
import {reviewOriginalNaturalSalePlus,projectOriginalNaturalSalePlus}
  from './original-natural-sale-plus.mjs';
import {reviewOriginalNayutaFuncturn,projectOriginalNayutaFuncturn}
  from './original-nayuta-functurn.mjs';
import {reviewOriginalMarketBuy10}
  from './original-market-buy10.mjs';
import {reviewB41Sale,projectB41Sale} from './original-b41-playable-sale.mjs';
import {reviewOriginalCompiledEventCatalog}
  from './original-event-compiled-catalog.mjs';
import {reviewOriginalInstantEventCallbacks,projectOriginalInstantEventCallback}
  from './original-instant-event-callbacks.mjs';
import {reviewB56EventSlice,projectB56EventSlice}
  from './original-b56-event-time-slice.mjs';
import {reviewOriginalSupportEventCallbacks}
  from './original-b57-support-event-callbacks.mjs';
import {reviewOriginalMarketBuy11}
  from './original-market-buy11.mjs';
import {reviewOriginalLotoStartfunc}
  from './original-b58-loto-startfunc.mjs';
import {reviewOriginalB59IronEvent}
  from './original-b59-iron-event-lifecycle.mjs';
import {reviewOriginalB60HappyEvent}
  from './original-b60-happy-event-nowfunc.mjs';
import {reviewOriginalB61SwordDemand}
  from './original-b61-sword-demand-event.mjs';
import {reviewR4PreEventItemOverlay,validateR4OrdinaryEventContext,projectR4CommerceReadItems,isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {attachR4ReviewedTimeController} from './original-r4-reviewed-world-time.mjs';
import {reviewR4WorldTransitionGate,allowR4UnsettledWorldTransition}
  from './original-r4-world-transition-gate.mjs';
import {reviewOriginalB62SwordMap}
  from './original-b62-sword-map-acquisition.mjs';
import {reviewOriginalB63SwordMapOutcomes}
  from './original-b63-sword-map-all-outcomes.mjs';
import {PERIOD_WORLD_SCHEMA}
  from './game-core-contract.mjs';
import {SOURCE_STANDARD_STREET_MAX_MONEY}
  from './shared-showcase-price.mjs';
import {originalSourceUseClock} from './shared-use-experience.mjs';
import {reviewOriginalUseJobFallback} from './reviewed-use-job-fallback.mjs';
import {reviewUseExpHash,resolveR4UseExpOrder} from './original-r4-use-exp-hash-replay.mjs';
import {compileReviewedShowcaseResizeUses}
  from './reviewed-showcase-resize-use.mjs';
import {compileReviewedSelfAdvertiseUse}
  from './reviewed-self-advertise-use.mjs';
import {projectOriginalSelfAdvertisement}
  from './original-inline-self-advertise-model.mjs';
import {compileReviewedTargetAdvertiseUse,projectOriginalTargetAdvertisement}
  from './reviewed-target-advertise-use.mjs';
import {compileReviewedPartyUse}
  from './reviewed-party-use.mjs';
import {projectOriginalPartyPopup}
  from './original-inline-party-popup-model.mjs';
import {compileReviewedCareerChangeUses}
  from './reviewed-career-change-uses.mjs';
import {projectOriginalCareerChange}
  from './original-inline-career-change-model.mjs';
import {compileReviewedBookWorkUses}
  from './reviewed-book-work-uses.mjs';
import {projectOriginalBookWorkCallback}
  from './original-inline-work-showcase-model.mjs';
import {compileReviewedDairyInlineUses}
  from './reviewed-dairy-inline-uses.mjs';
import {projectOriginalDairyInlineCallback}
  from './original-inline-dairy-callback-model.mjs';
import {projectOriginalShowcaseResizeCallback}
  from './original-inline-work-showcase-model.mjs';
import {
  loadStandardStreetModel,
  createStandardStreetShop,
  editShowcase,
} from './standard-street-model.mjs';

export const STANDARD_STREET_ID='standard-street';
const actions=Object.freeze(['open-shop','edit-showcase','discard-item']);
function bad(message){throw new RangeError('B-31 Standard Street: '+message);}
function ownKeysExact(command,required,optional=[]){
  const allowed=new Set(['kind','expectedRevision',...required,...optional]);
  for(const key of Object.keys(command)){
    if(!allowed.has(key))bad('unsupported action field '+key);
  }
  for(const key of required){
    if(!Object.hasOwn(command,key))bad('missing '+key);
  }
}
function integer(n,name,min=0){
  if(!Number.isSafeInteger(n)||n<min)bad(name);
  return n;
}
function name(v,key){
  if(typeof v!=='string'||!v.trim()||v.length>200)bad(key);
  return v;
}

/**
 * Structured SOURCE METADATA only. Item/USE/EVENT fields are raw original
 * DSL entries, NOT compiled/evaluated behaviors or executable actions.
 */
function structuralCatalog(itemDsl,rebelDsl,model){
  const blocks=[
    parseDsl(itemDsl,'custom/inc-item-data.cgi'),
    parseDsl(rebelDsl,'custom/inc-rebel-data.cgi'),
  ].flatMap(p=>p.blocks);
  const records=kind=>Object.freeze(blocks.filter(x=>x.kind===kind).map(x=>
    Object.freeze({
      kind,sourceFile:x.file,sourceLine:x.startLine,
      ownerItemLine:x.ownerItemLine,
      sourceFields:Object.freeze(Object.fromEntries(
        Object.entries(x.fields).map(([name,rows])=>[
          name,Object.freeze(rows.map(row=>Object.freeze({
            raw:row.value,line:row.line,
          }))),
        ]))),
      runtimeSupported:false,
      sourceMode:'raw-nonexecuting-dsl',
    })));
  // An item without a unit of its own is counted in the unit of its street.
  const scale=blocks.find(b=>b.kind==='DEFINE')?.fields.scale?.[0]?.value??null;
  return Object.freeze({
    items:Object.freeze(model.items.map(x=>{
      const block=blocks.find(b=>b.kind==='ITEM'&&
        b.file===x.source&&b.startLine===x.line);
      const raw=key=>block?.fields?.[key]?.[0]?.value??null;
      return Object.freeze({
        id:x.id,name:x.name,code:x.code,
        priceRaw:x.priceRaw,limitRaw:x.limitRaw,flagRaw:x.flagRaw,
        typeRaw:raw('type'),costRaw:raw('cost'),
        infoRaw:raw('info'),scaleRaw:raw('scale')??scale,
        source:x.source,line:x.line,
        runtimeSupported:false,
      });
    })),
    uses:records('USE'),
    events:records('EVENT'),
  });
}

/** Reviews that hold for the standard street only: its first single-shop turns,
 * purchases and events. A street with its own kit uses none of them. */
function reviewStandardStreetCore({itemDsl,rebelDsl,model,giftMap,reviewedBootstrap,originalBuyCalcSource,originalBuyItemSource,originalBuySource,originalCompilerSource,originalConfigSource,originalDataReadSource,originalDetailSource,originalItemHelperSource,originalItemSource,originalMarketSource,originalTurnSource,originalUseSource,originalWholeSource}){
  const plusInputs=[originalTurnSource,originalWholeSource,originalConfigSource];
  if(plusInputs.some(x=>x!==null)&&plusInputs.some(x=>x===null))
    bad('incomplete frozen original PLUS sources');
  if(plusInputs.some(x=>x!==null)&&!reviewedBootstrap)
    bad('source PLUS needs reviewed B-34 original bootstrap');
  const reviewedSparsePlus=originalTurnSource===null?null:
    reviewOriginalSparsePlusTurn({
      turnSource:originalTurnSource,wholeSource:originalWholeSource,
      configSource:originalConfigSource,model,compiled:giftMap,
    });
  const reviewedMultiPlus=reviewedSparsePlus?
    reviewOriginalSparseMultiPlus({
      turnSource:originalTurnSource,wholeSource:originalWholeSource,
      configSource:originalConfigSource,model,compiled:giftMap,
    }):null;
  if(originalCompilerSource!==null&&!reviewedMultiPlus)
    bad('B-37 compiler source requires full reviewed bootstrap and turn sources');
  const reviewedAllPlus=originalCompilerSource===null?null:
    reviewOriginalSparseAllPlus({
      turnSource:originalTurnSource,wholeSource:originalWholeSource,
      configSource:originalConfigSource,compilerSource:originalCompilerSource,
      model,compiled:giftMap,
    });
  const naturalInputs=[originalMarketSource,originalItemSource,originalDetailSource];
  if(naturalInputs.some(x=>x!==null)&&naturalInputs.some(x=>x===null))
    bad('incomplete frozen B-38 natural-sale sources');
  if(naturalInputs.some(x=>x!==null)&&!reviewedAllPlus)
    bad('original natural-sale requires reviewed all-item PLUS and compiler sources');
  const reviewedNaturalPlus=originalMarketSource===null?null:
    reviewOriginalNaturalSalePlus({
      turnSource:originalTurnSource,marketSource:originalMarketSource,
      itemSource:originalItemSource,detailSource:originalDetailSource,
      configSource:originalConfigSource,compilerSource:originalCompilerSource,
      itemDsl,reviewedAllPlus,
    });
  const reviewedNayuta=reviewedNaturalPlus===null?null:
    reviewOriginalNayutaFuncturn({
      itemDsl,turnSource:originalTurnSource,compilerSource:originalCompilerSource,
      reviewedNaturalPlus,reviewedAllPlus,
    });
  const buySources=[originalBuySource,originalBuyItemSource,originalBuyCalcSource];
  if(buySources.some(x=>x!==null)&&buySources.some(x=>x===null))
    bad('incomplete frozen original B-40 buy sources');
  if(originalBuySource!==null&&(!reviewedAllPlus||!originalWholeSource||
      !originalCompilerSource))
    bad('B-40 buy requires source-verified sparse market and full PLUS inputs');
  const reviewedMarketBuy10=originalBuySource===null?null:
    reviewOriginalMarketBuy10({
      buySource:originalBuySource,wholeSource:originalWholeSource,
      itemSource:originalBuyItemSource,calcSource:originalBuyCalcSource,
      compilerSource:originalCompilerSource,model,compiled:giftMap,
    });
  const reviewedEventCatalog=originalCompilerSource&&originalTurnSource?
    reviewOriginalCompiledEventCatalog({
      itemDsl,rebelDsl,compilerSource:originalCompilerSource,
      turnSource:originalTurnSource,
    }):null;
  const reviewedInstantEventCallbacks=reviewedEventCatalog?
    reviewOriginalInstantEventCallbacks({
      itemDsl,turnSource:originalTurnSource,
      compilerSource:originalCompilerSource,
      compiledCatalog:reviewedEventCatalog,
    }):null;
  const reviewedMarketBuy11=reviewedMarketBuy10?
    reviewOriginalMarketBuy11({
      reviewedBuy10:reviewedMarketBuy10,model,compiled:giftMap,itemDsl,
    }):null;
  const reviewedB59Iron=reviewedEventCatalog&&reviewedAllPlus&&
    originalDataReadSource?
    reviewOriginalB59IronEvent({
      itemDsl,turnSource:originalTurnSource,
      compilerSource:originalCompilerSource,
      readSource:originalDataReadSource,
      compiledCatalog:reviewedEventCatalog,reviewedAllPlus,model,
    }):null;
  const reviewedB60Happy=reviewedEventCatalog&&originalDataReadSource?
    reviewOriginalB60HappyEvent({
      itemDsl,turnSource:originalTurnSource,
      compilerSource:originalCompilerSource,
      readSource:originalDataReadSource,
      compiledCatalog:reviewedEventCatalog,
    }):null;
  const reviewedB61Sword=reviewedEventCatalog&&originalDataReadSource?
    reviewOriginalB61SwordDemand({
      itemDsl,turnSource:originalTurnSource,
      compilerSource:originalCompilerSource,
      readSource:originalDataReadSource,
      compiledCatalog:reviewedEventCatalog,model,
    }):null;
  const reviewedB62Map=reviewedMarketBuy10&&originalBuySource&&
    originalDataReadSource&&originalUseSource?
    reviewOriginalB62SwordMap({
      itemDsl,model,compiled:giftMap,
      reviewedMarket10:reviewedMarketBuy10,
      buySource:originalBuySource,wholeSource:originalWholeSource,
      calcSource:originalBuyCalcSource,
      itemSource:originalBuyItemSource,
      compilerSource:originalCompilerSource,
      useSource:originalUseSource,
      readSource:originalDataReadSource,
    }):null;
  const reviewedB63Map=reviewedB62Map&&originalItemHelperSource?
    reviewOriginalB63SwordMapOutcomes({
      reviewedB62Map,itemDsl,
      originalUseSource,originalHelperSource:originalItemHelperSource,
      originalCalcSource:originalBuyCalcSource,
      originalWholeSource,
    }):null;
  return {reviewedSparsePlus,reviewedMultiPlus,reviewedAllPlus,reviewedNaturalPlus,reviewedNayuta,reviewedMarketBuy10,reviewedEventCatalog,reviewedInstantEventCallbacks,reviewedMarketBuy11,reviewedB59Iron,reviewedB60Happy,reviewedB61Sword,reviewedB62Map,reviewedB63Map};
}

/** Any goods number of a command, also inside a request, parcel or storage. */
function namesUnknownGoods(value,itemCount){
  return value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).some(([k,v])=>
    ['itemId','marketShelf','itemno','prn','item'].includes(k)&&Number.isSafeInteger(v)?v>itemCount:namesUnknownGoods(v,itemCount));
}
/** Only trusted locally supplied original DSL strings; no web fetch. */
export function createStandardStreetModule({itemDsl,rebelDsl,
  originalAdminInitSource=null,originalDataReadSource=null,
  originalDataWriteSource=null,
  originalTurnSource=null,originalWholeSource=null,originalConfigSource=null,
  originalCompilerSource=null,
  originalMarketSource=null,originalItemSource=null,originalDetailSource=null,
  originalBuySource=null,originalBuyItemSource=null,originalBuyCalcSource=null,originalBuyFormSource=null,originalMarketListSource=null,originalMarketPageSource=null,
  originalUseSource=null,originalItemHelperSource=null,originalUseSubmitSource=null,
  originalPeriodSource=null,originalNewSource=null,originalCustomSource=null,originalLogSource=null,originalShowcaseSource=null,
  coreLocaleSource=null,localLocaleSource=null,localeLoaderSource=null,
  originalSweepFormSource=null,originalSweepSubmitSource=null,originalStockViewSource=null,
  originalMarketSurveySource=null,originalItemDetailViewSource=null,originalShowcaseViewSource=null,
  originalWholesalePageSource=null,originalWholesaleLocaleSource=null,
  originalBalanceViewSource=null,originalInfoViewSource=null,enableReviewedOwnerInformation=false,
  originalDiscardFormSource=null,originalDiscardSubmitSource=null,
  enableReviewedDiscard=false,enableReviewedSweep=false,enableReviewedOwnerProfile=false,enableReviewedOwnerUse=false,ownerProfileSources=null,ownerPalaceSources=null,ownerRequestSources=null,ownerArmySources=null,ownerLordSources=null,ownerDwarfSources=null,ownerHouseSources=null,ownerGuildSources=null,peerBuyFormSource=null,
  enableReviewedAccountPasswordChange=false,originalMembershipSource=null,originalUserSource=null,originalErrorSource=null,originalGuildSource=null,originalGuildsubSource=null,
  enableReviewedOwnerLogin=false,originalLoginSource=null,originalIpSource=null,originalLoginMainSource=null,
  enableReviewedAccountRegistration=false,originalNameSource=null,enableReviewedStableGiftVariants=false,enableReviewedStableShowcaseResize=false,enableReviewedStableBookWork=false,enableReviewedStableCareerChange=false,
  enableReviewedNormalTime=false,enableReviewedCrossPeriod=false,enableReviewedMarketCommerce=false,enableReviewedStableSourceTime=false,expectedNativeInterpreter=null,wisSources=null,localFileSources=null,requestSources=null,
  streetKit=null,
}){
  const profile=streetKit?.profile??STANDARD_STREET_PROFILE;
  if(streetKit&&!(enableReviewedStableSourceTime&&enableReviewedOwnerUse))bad('this street needs the full account rules');
  if(typeof itemDsl!=='string'||typeof rebelDsl!=='string')
    bad('original DSL source text');
  if(typeof enableReviewedOwnerInformation!=='boolean'||enableReviewedOwnerInformation&&!enableReviewedAccountRegistration)bad('owner information requires reviewed account registration');
  if(typeof enableReviewedNormalTime!=='boolean')bad('explicit reviewed time mode');
  if(wisSources!==null&&(!enableReviewedNormalTime||!enableReviewedCrossPeriod||!enableReviewedAccountRegistration))bad('WIS requires reviewed account disk');
  if(localFileSources!==null&&(!enableReviewedNormalTime||!enableReviewedCrossPeriod||!enableReviewedAccountRegistration))bad('fresh local files require reviewed account disk');
  if(requestSources!==null&&localFileSources===null)bad('request publication requires fresh local files');
  if(typeof enableReviewedCrossPeriod!=='boolean'||enableReviewedCrossPeriod&&!enableReviewedNormalTime)bad('cross period requires reviewed normal time');
  if(typeof enableReviewedStableSourceTime!=='boolean'||enableReviewedStableSourceTime&&(!enableReviewedAccountRegistration||!enableReviewedCrossPeriod))bad('controlled stable source time requires account and crossing review');
  // D9 market-only staging capability. Live use needs the same crossing
  // history/disk authority; isolated source differential tests may use base.
  if(typeof enableReviewedMarketCommerce!=='boolean'||enableReviewedMarketCommerce&&enableReviewedNormalTime&&!enableReviewedCrossPeriod)bad('market commerce requires reviewed crossing');
  if(typeof enableReviewedSweep!=='boolean'||enableReviewedSweep&&!enableReviewedNormalTime)bad('sweep requires reviewed normal time');
  if(typeof enableReviewedAccountPasswordChange!=='boolean'||enableReviewedAccountPasswordChange&&!enableReviewedCrossPeriod)
    bad('account password change requires reviewed crossing');
  if(typeof enableReviewedOwnerLogin!=='boolean'||enableReviewedOwnerLogin&&!enableReviewedCrossPeriod)bad('account login requires reviewed crossing');
  const loginReview=enableReviewedOwnerLogin?reviewOriginalOwnerLogin({mainSource:originalLoginMainSource,configSource:originalConfigSource,readSource:originalDataReadSource,itemDsl,newSource:originalNewSource,loginSource:originalLoginSource,ipSource:originalIpSource,membershipSource:originalMembershipSource},profile):null;
  const passwordChangeReview=enableReviewedAccountPasswordChange?reviewOriginalAccountPasswordChange({membershipSource:originalMembershipSource,readSource:originalDataReadSource,itemDsl},profile):null;
  const sweepReview=enableReviewedSweep?reviewOriginalSweep({formSource:originalSweepFormSource,submitSource:originalSweepSubmitSource,stockViewSource:originalStockViewSource,calcSource:originalBuyCalcSource,itemSource:originalBuyItemSource,itemDsl,compilerSource:originalCompilerSource,configSource:originalConfigSource,readSource:originalDataReadSource,writeSource:originalDataWriteSource,customSource:originalCustomSource},{stableSingleSource:enableReviewedAccountRegistration===true,profile}):null;
  const r4Sources={membershipSource:originalMembershipSource,...(originalErrorSource!==null?{userSource:originalUserSource,errorSource:originalErrorSource}:{}),...(originalGuildSource!==null?{guildSource:originalGuildSource,guildsubSource:originalGuildsubSource}:{}),itemDsl,rebelDsl,compilerSource:originalCompilerSource,turnSource:originalTurnSource,readSource:originalDataReadSource,writeSource:originalDataWriteSource,detailSource:originalDetailSource,periodSource:originalPeriodSource,configSource:originalConfigSource,adminSource:originalAdminInitSource,originalAddItemSource:originalUseSource,newSource:originalNewSource,customSource:originalCustomSource,logSource:originalLogSource,showcaseSource:originalShowcaseSource,buySubmitSource:originalBuySource,wholeSource:originalWholeSource,coreLocaleSource,localLocaleSource,localeLoaderSource};
  if(typeof enableReviewedAccountRegistration!=='boolean'||enableReviewedAccountRegistration&&(!enableReviewedOwnerLogin||!enableReviewedAccountPasswordChange||!enableReviewedCrossPeriod))bad('registration requires stable account lifecycle review');
  const registrationReview=enableReviewedAccountRegistration?reviewOriginalRegistrationCommand({...r4Sources,membershipSource:originalMembershipSource,loginSource:originalLoginSource,ipSource:originalIpSource,nameSource:originalNameSource},profile):null;
  if(typeof enableReviewedOwnerProfile!=='boolean'||enableReviewedOwnerProfile&&!registrationReview)bad('owner settings require reviewed account registration');
  if(ownerRequestSources!==null&&(!registrationReview||localFileSources===null))bad('request board requires registration and fresh local files');
  const ownerRequestReview=ownerRequestSources===null?null:reviewOriginalOwnerRequests({board:ownerRequestSources,readSource:originalDataReadSource,writeSource:originalDataWriteSource,
    customSource:originalCustomSource,detailSource:originalDetailSource,configSource:originalConfigSource});
  if((ownerArmySources!==null||ownerDwarfSources!==null||ownerHouseSources!==null)&&ownerRequestReview===null)bad('barracks, parcels and houses require the complete street files');
  const ownerDockReview=streetKit?.dockSources?reviewOwnerDock(streetKit.dockSources,profile):null;
  const streetItemNames=ownerDockReview?Array.from({length:profile.itemCount},(_,i)=>streetKit.model.items.find(x=>x.id===i+1).name):null;
  const ownerArmyReview=ownerArmySources===null?null:reviewOriginalOwnerArmy(ownerArmySources);
  // A rebellion or an elected lord needs the street-wide Turn afterwards.
  if(ownerLordSources!==null&&(ownerArmyReview===null||enableReviewedCrossPeriod!==true))bad('a lord requires the barracks and street time');
  const ownerLordReview=ownerLordSources===null?null:reviewOriginalOwnerLord(ownerLordSources);
  const playTaxRate=world=>committedTownTaxRate({reviewed:ownerLordReview,world});
  // GetUserTaxRate: what this shop pays on a sale right now.
  const shopTaxRate=(world,ownerId)=>ownerLordReview===null||!world.period?.disk?0:streetSaleTaxRate({shop:selectOriginalOwnerReadShop({world,ownerId}),taxRate:playTaxRate(world),rebel:Boolean(world.period.eventState?.rebel)});
  if(ownerGuildSources!==null&&!registrationReview)bad('guild commands require reviewed account registration');
  const ownerGuildReview=ownerGuildSources===null?null:reviewOwnerGuild(ownerGuildSources);
  const ownerHouseReview=ownerHouseSources===null?null:reviewOriginalOwnerHouse(ownerHouseSources);
  const ownerDwarfReview=ownerDwarfSources===null?null:reviewOriginalOwnerDwarf({dwarf:ownerDwarfSources,readSource:originalDataReadSource,writeSource:originalDataWriteSource,
    customSource:originalCustomSource,detailSource:originalDetailSource,configSource:originalConfigSource});
  if(ownerPalaceSources!==null&&!registrationReview)bad('palace missions require reviewed account registration');
  const ownerPalaceReview=ownerPalaceSources===null?null:reviewOriginalOwnerPalace({...ownerPalaceSources,readSource:originalDataReadSource,writeSource:originalDataWriteSource,
    customSource:originalCustomSource,detailSource:originalDetailSource,configSource:originalConfigSource});
  const profileReview=enableReviewedOwnerProfile?reviewOriginalOwnerProfile({...ownerProfileSources,submitSource:originalMembershipSource,nameSource:originalNameSource,configSource:originalConfigSource,
    readSource:originalDataReadSource,writeSource:originalDataWriteSource,logSource:originalLogSource,loginSource:originalLoginSource,newSource:originalNewSource,
    itemDsl,compilerSource:originalCompilerSource,userSource:originalUserSource,detailSource:originalDetailSource}):null;
  const ordinaryEventReview=enableReviewedNormalTime?reviewR4PreEventItemOverlay(r4Sources,streetKit?.turnRules??null):null;
  const knownOrdinaryEvents=world=>ordinaryEventReview!==null&&validateR4OrdinaryEventContext({reviewed:ordinaryEventReview,world:enableReviewedCrossPeriod?independentCandidateWorld(world):world,candidateSettled:enableReviewedCrossPeriod});
  const model=loadStandardStreetModel(itemDsl,rebelDsl,profile);
  if(model.maxMoney!==SOURCE_STANDARD_STREET_MAX_MONEY)
    bad('original MaxMoney declaration changed; review direct price cap');
  const catalog=structuralCatalog(itemDsl,rebelDsl,model);
  const giftMap=streetKit?Object.freeze({limits:streetKit.limits}):compileReviewedGiftMapUse({itemDsl,rebelDsl,model});
  if(typeof enableReviewedDiscard!=='boolean'||enableReviewedDiscard&&!enableReviewedNormalTime)bad('discard requires reviewed normal time');
  const reviewedDiscard=enableReviewedDiscard?reviewOriginalDiscard({...r4Sources,formSource:originalDiscardFormSource,submitSource:originalDiscardSubmitSource,calcSource:originalBuyCalcSource,catalog,limits:giftMap.limits},{stableSingleSource:registrationReview!==null}):null;
  const sources=[originalAdminInitSource,originalDataReadSource,originalDataWriteSource];
  if(sources.some(x=>x!==null)&&sources.some(x=>x===null))
    bad('incomplete frozen original bootstrap sources');
  const reviewedBootstrap=originalAdminInitSource===null?null:
    reviewOriginalSparseWorldBootstrap({
      adminSource:originalAdminInitSource,
      readSource:originalDataReadSource,
      writeSource:originalDataWriteSource,maxItem:profile.itemCount,
    });
  const {reviewedSparsePlus,reviewedMultiPlus,reviewedAllPlus,reviewedNaturalPlus,reviewedNayuta,reviewedMarketBuy10,reviewedEventCatalog,reviewedInstantEventCallbacks,reviewedMarketBuy11,reviewedB59Iron,reviewedB60Happy,reviewedB61Sword,reviewedB62Map,reviewedB63Map}=streetKit?Object.fromEntries('reviewedSparsePlus reviewedMultiPlus reviewedAllPlus reviewedNaturalPlus reviewedNayuta reviewedMarketBuy10 reviewedEventCatalog reviewedInstantEventCallbacks reviewedMarketBuy11 reviewedB59Iron reviewedB60Happy reviewedB61Sword reviewedB62Map reviewedB63Map'.split(' ').map(n=>[n,null])):reviewStandardStreetCore({itemDsl,rebelDsl,model,giftMap,reviewedBootstrap,originalBuyCalcSource,originalBuyItemSource,originalBuySource,originalCompilerSource,originalConfigSource,originalDataReadSource,originalDetailSource,originalItemHelperSource,originalItemSource,originalMarketSource,originalTurnSource,originalUseSource,originalWholeSource});
  // R2-A: The real Standard Street @@FUNCBUY is NOT empty. Its source
  // awards gift vouchers at int(wholesale-spend/500000), and only when
  // the buying seller is the virtual market. Current three reviewed item
  // limits keep total spend below this threshold: source-verified no-op.
  // Do not silently skip this globally executable callback for future items.
  const globalBuyBlocks=parseDsl(itemDsl,'custom/inc-item-data.cgi')
    .blocks.filter(block=>block.kind==='FUNCBUY');
  let reviewedGlobalBuyCallback=null;
  if(reviewedMarketBuy10){
    const block=globalBuyBlocks[0];
    if(globalBuyBlocks.length!==1||!block||
       !block.raw.includes('if($BUY->{whole})')||
       !block.raw.includes('my $price=$BUY->{num}*$BUY->{price};')||
       !block.raw.includes('my $count=int $price/500000;')||
       !block.raw.includes('AddItemSub(@@ITEMNO"禮物卷",$count,$BUY->{dt}) if $count;')||
       !block.raw.includes('WriteLog(0,$BUY->{dt}{id},')||
       !originalBuySource.includes('require "$ITEM_DIR/funcbuy.cgi" if $DEFINE_FUNCBUY;')||
       !originalBuySource.includes('SetWholeStore($DTS) if $id==0;'))
      bad('unreviewed original @@FUNCBUY global voucher effect');
    reviewedGlobalBuyCallback=Object.freeze({
      key:'standard-street-global-wholesale-voucher',
      source:'custom/inc-item-data.cgi:'+block.startLine,
      minTotal:500000,
    });
  }
  // R2-B: all source ITEMs, including original BASE dynamic prices,
  // use the same compiled Registry and one shared GameCore transaction.
  // The legacy R2-A oracle's missing BASE is only a historical test fixture.
  const streetVoucher=streetKit?reviewOriginalWholesaleVoucher({itemDsl,buySource:originalBuySource,helperSource:originalItemHelperSource},profile):null;
  if(streetVoucher)reviewedGlobalBuyCallback=Object.freeze({key:streetVoucher.key,source:streetVoucher.source,minTotal:streetVoucher.minTotal});
  const buyRegistry=reviewedMarketBuy10||streetKit?
    compileStandardStreetMarketBuyRegistry({
      itemDsl,rebelDsl,model,compiled:giftMap,
      compilerSource:originalCompilerSource,
      buySource:originalBuySource,wholeSource:originalWholeSource,
      itemSource:originalBuyItemSource,
      globalBuyCallback:reviewedGlobalBuyCallback,includeReviewedShowcaseTool:enableReviewedMarketCommerce,profile,
    }):null;
  if(enableReviewedMarketCommerce&&(!buyRegistry||originalItemHelperSource===null))bad('market commerce requires frozen voucher sources');
  // Read-only form uses the same quote and never grants purchase authority.
  const reviewedBuyForm=enableReviewedMarketCommerce&&originalBuyFormSource!==null?
    reviewOriginalBuyForm({formSource:originalBuyFormSource,submitSource:originalBuySource,
      calcSource:originalBuyCalcSource,itemSource:originalBuyItemSource,configSource:originalConfigSource,
      marketListSource:originalMarketListSource,pageSource:originalMarketPageSource}):null;
  if(peerBuyFormSource!==null&&(!registrationReview||originalBuySource===null||originalGuildSource===null))bad('purchases between shops require account registration, the buy command and the guild rule');
  if(typeof enableReviewedOwnerUse!=='boolean'||enableReviewedOwnerUse&&(!registrationReview||originalUseSubmitSource===null||!enableReviewedCrossPeriod))bad('owner item use requires account registration, the USE sources and the source disk');
  const ownerUseReview=enableReviewedOwnerUse?reviewOwnerUse({submitSource:originalUseSubmitSource,useSource:originalUseSource,itemDsl},profile):null;
  const ownerPeerReview=peerBuyFormSource===null?null:reviewOwnerPeerBuy({buyForm:peerBuyFormSource,buy:originalBuySource,calc:originalBuyCalcSource,item:originalBuyItemSource,detail:originalDetailSource,guild:originalGuildSource,itemDsl,rebelDsl,
    readSource:originalDataReadSource,writeSource:originalDataWriteSource,customSource:originalCustomSource,configSource:originalConfigSource});
  const reviewedVoucher=streetVoucher??(enableReviewedMarketCommerce?reviewOriginalWholesaleVoucher({itemDsl,buySource:originalBuySource,helperSource:originalItemHelperSource}):null);
  const voucherLimit=giftMap.limits[profile.wholesaleVoucher.itemId-1];
  if(reviewedVoucher&&(voucherLimit?.limit!==reviewedVoucher.limit||voucherLimit?.wslimit!==0))bad('reviewed voucher capacity');
  const marketBuy=Object.freeze({
    ...(reviewedVoucher?{reviewedVoucher,runBuyCallback:args=>runReviewedWholesaleVoucher({...args,review:reviewedVoucher})}:{}),
    reviewedSignedCash:enableReviewedMarketCommerce,
    reviewedMultiMarketBuy:Boolean(registrationReview&&reviewedVoucher&&enableReviewedCrossPeriod),
    globalBuyCallback:reviewedGlobalBuyCallback,
    order:buyRegistry?.order??Object.freeze([]),
    getRule(itemId){return buyRegistry?.getRule(itemId)??null;},
    describe(itemId){return buyRegistry?.describe(itemId)??null;},
    quote({rule,marketStock,shop=null,shopCount=1}){
      return buyRegistry?.quote({rule,marketStock,shop,shopCount})??null;
    },
    validateWorld(world){
      // Original DataRead may load EVENT overlays and guild effects before
      // source buy-s.cgi. This standalone market-buy slice has neither a
      // reviewed event-overlaid ITEM compiler nor a guild transaction hook.
      // An empty source eventState is evidence; null/active is not.
      const eventState=world?.period?.eventState;
      const reviewedEvents=world?.period===undefined||
        (eventState!==null&&eventState!==undefined&&
         typeof eventState==='object'&&!Array.isArray(eventState)&&
         Object.keys(eventState).length===0)||knownOrdinaryEvents(world);
      const guild=world?.shops?.[0]?.guild;
      const noGuild=guild===undefined||guild===null||guild===0||
        guild===''||guild===false||registrationReview!==null&&isGuildCode(guild);
      const multi=world?.shops?.length>1;
      if(multi)return Boolean(registrationReview&&reviewedVoucher&&enableReviewedCrossPeriod&&isOrdinaryEventState(eventState??null)&&world.events===null&&selectOriginalOwnerReadShop({world,ownerId:world.shops[0].id})&&validateSourceSparseMarket(world.market));
      return reviewedEvents&&noGuild&&
        world?.events===null&&world.shops?.length===1&&
        validateSourceSparseMarket(world.market);
    },
    writeMarket({market,wholesale,wholesaleIndex}){
      if(!validateSourceSparseMarket(market)||
         !Array.isArray(wholesale)||wholesale.length!==model.items.length)
        bad('original wholesale wire shape');
      const positions=wholesale.map((n,i)=>
        n>0||i===wholesaleIndex?i:-1).filter(i=>i>=0);
      const present=new Set(positions);
      const originalWholesaleCsv=Array.from({length:wholesale.length},(_,i)=>
        present.has(i)?String(wholesale[i]):'').join(',');
      const next={...market,wholesale,sparseWrittenSlots:positions,
        originalWholesaleCsv,sourceWriteShape:wholeStoreShape(wholesale)};
      if(!validateSourceSparseMarket(next))
        bad('original SetWholeStore write inconsistency');
      return next;
    },
    // Original @@FUNCBUY voucher crosses 500000G only with a reviewed
    // handler. Shared GameCore refuses an unknown nonzero callback effect.
  });

  // R2-D: StreetModule compiles source-approved USE recipes and callbacks.
  // All use-item accounting, material clipping, MakeAmount and EXP happen
  // once inside GameCore. Unknown USEs are described but not executable.
  const giftUseVariants=streetKit?[]:compileReviewedGiftUseVariants({
    itemDsl,model,giftMap,
  });
  // Correct the original CheckUseItem clock on existing reviewed runtime
  // rules; source-only legacy adapters retain their prior restricted contract.
  // No new USE handler, acquisition permission or EXP redistribution is added.
  const jobFallback=!streetKit&&enableReviewedNormalTime&&originalUseSource!==null?
    reviewOriginalUseJobFallback({itemDsl,useSource:originalUseSource,compilerSource:originalCompilerSource}):null;
  const declarativeUses=streetKit?[]:compileReviewedDeclarativeUses({
    itemDsl,model,limits:giftMap.limits,jobFallback,
  });
  const gatheringUses=streetKit?[]:compileReviewedGatheringMapUses({
    itemDsl,model,limits:giftMap.limits,jobFallback,
  });
  const showcaseResizeUses=streetKit?[]:compileReviewedShowcaseResizeUses({
    itemDsl,model,limits:giftMap.limits,
  });
  const dairyInlineUses=streetKit?[]:compileReviewedDairyInlineUses({
    itemDsl,model,limits:giftMap.limits,
  });
  const bookWorkUses=streetKit?[]:compileReviewedBookWorkUses({
    itemDsl,model,limits:giftMap.limits,
  });
  const careerChangeUses=streetKit?[]:compileReviewedCareerChangeUses({
    itemDsl,model,limits:giftMap.limits,
  });
  const partyUse=streetKit?null:compileReviewedPartyUse({
    itemDsl,model,limits:giftMap.limits,
  });
  const selfAdvertiseUse=streetKit?null:compileReviewedSelfAdvertiseUse({
    itemDsl,model,limits:giftMap.limits,
  });
  const targetAdvertiseUse=streetKit?null:compileReviewedTargetAdvertiseUse({
    itemDsl,model,limits:giftMap.limits,jobFallback,
  });
  const declarativeUseIndex=new Map([
    ...declarativeUses,...gatheringUses,...dairyInlineUses,
    ...bookWorkUses,...careerChangeUses,partyUse,selfAdvertiseUse,
    targetAdvertiseUse,...(streetKit?.uses??[]),
  ].filter(Boolean).map(rule=>[
    rule.itemId+':'+rule.useId,rule,
  ]));
  const giftUseRule=streetKit?null:Object.freeze({
    supported:true,itemId:giftMap.itemId,useId:giftMap.useNo,
    source:'reviewed-original-gift-use',sourceFile:giftMap.sourceFile,
    sourceLine:giftMap.sourceLine,name:giftMap.name,
    uses:giftMap.use,creates:giftMap.create,limits:giftMap.limits,
    time:giftMap.time,exptime:giftMap.exptime,money:giftMap.money,
    resultOk:giftMap.resultOk,marketCodec:'gift',
    scope:giftMap.limitations,
  });
  if(typeof enableReviewedStableGiftVariants!=='boolean'||enableReviewedStableGiftVariants&&(!registrationReview||originalUseSubmitSource===null))bad('stable gift variants require exact account USE sources');
  const stableGiftUse=!streetKit&&registrationReview&&originalUseSubmitSource!==null?reviewStableGiftUseSources({submitSource:originalUseSubmitSource,useSource:originalUseSource,wholeSource:originalWholeSource,itemDsl,rule:giftUseRule,variants:enableReviewedStableGiftVariants?giftUseVariants:null}):false;
  if(typeof enableReviewedStableShowcaseResize!=='boolean'||enableReviewedStableShowcaseResize&&!stableGiftUse)bad('stable showcase resize requires exact account USE sources');
  const stableShowcaseResize=enableReviewedStableShowcaseResize&&reviewStableShowcaseResizeUses({rules:showcaseResizeUses,itemDsl,submitSource:originalUseSubmitSource,useSource:originalUseSource,wholeSource:originalWholeSource,helperSource:originalItemHelperSource,logSource:originalLogSource,configSource:originalConfigSource});
  if(typeof enableReviewedStableBookWork!=='boolean'||enableReviewedStableBookWork&&!stableGiftUse)bad('stable book work requires exact account USE sources');
  const stableBookWork=enableReviewedStableBookWork&&reviewStableBookWorkUses({rules:bookWorkUses,itemDsl,submitSource:originalUseSubmitSource,useSource:originalUseSource,wholeSource:originalWholeSource,helperSource:originalItemHelperSource,logSource:originalLogSource,configSource:originalConfigSource});
  if(typeof enableReviewedStableCareerChange!=='boolean'||enableReviewedStableCareerChange&&(!stableGiftUse||!enableReviewedCrossPeriod))bad('stable career requires reviewed account USE and disk');
  const stableCareer=enableReviewedStableCareerChange&&reviewStableCareerUses({rules:careerChangeUses,itemDsl,submitSource:originalUseSubmitSource,useSource:originalUseSource,wholeSource:originalWholeSource,helperSource:originalItemHelperSource,logSource:originalLogSource,configSource:originalConfigSource});
  const swordUseRule=reviewedB62Map?Object.freeze({
    supported:true,itemId:reviewedB62Map.mapItemId,useId:0,
    source:reviewedB63Map?.source??reviewedB62Map.source,
    sourceFile:'custom/inc-item-data.cgi',sourceLine:null,
    name:'去劍的市場收購',uses:Object.freeze([]),
    creates:Object.freeze(reviewedB62Map.outputs.map(x=>Object.freeze({
      itemId:x.itemId,countPerUse:x.count,
      probabilityPermille:x.probabilityPermille,
    }))),
    limits:giftMap.limits,time:reviewedB62Map.mapUseTimeSeconds,
    exptime:3600,money:reviewedB62Map.mapUsePrice,
    jobTimeModifier:Object.freeze({job:'peddle',numerator:2,denominator:3}),
    requiresOwnedItem:true,
    ownedMaximum:reviewedB62Map.mapStockLimit,
    outputAllowlist:reviewedB63Map?null:Object.freeze([40]),
    marketCodec:'source-sparse',
    beforeCallback:Object.freeze({
      kind:'double-create',threshold:100,
      allowDouble:Boolean(reviewedB63Map),
      resultOk:'這次我們收穫的比平時多。',
    }),
    afterCallback:Object.freeze({
      kind:'lostbook',threshold:100,consumedCount:1,
      allowLoss:Boolean(reviewedB63Map),
      message:'到劍市的地圖已經破爛到看不懂，就扔掉了。',
    }),
    experienceCallback:Object.freeze({kind:'gain-fixed-exp',points:20}),
    outputMessages:Object.freeze({
      40:'',41:'',42:'',
      43:'秘銀劍很便宜',44:'發現便宜的奧利哈鋼劍了!',
    }),
    scope:reviewedB63Map?.scope??reviewedB62Map.scope,
  }):null;
  // Native equal-EXP redistribution belongs to the existing reviewed
  // normal command and replay authority; never accept a player permutation.
  const expHashReview=enableReviewedNormalTime&&originalUseSource!==null&&originalDataReadSource!==null?
    reviewUseExpHash({useSource:originalUseSource,readSource:originalDataReadSource}):null;
  const useItem=Object.freeze({
    ...(stableGiftUse&&enableReviewedCrossPeriod?{reviewRequestClock({world,command,rule,shop}){
      return Boolean(isReviewedMultiGiftCommand(command,{reviewedStableGiftUse:stableGiftUse,reviewedStableGiftVariants:enableReviewedStableGiftVariants})&&
        (rule===giftUseRule||(enableReviewedStableGiftVariants&&giftUseVariants.includes(rule)&&rule.useId===command.useId))&&
        world.shops.length>1&&world.shops.length<=MAX_STREET_SHOPS&&command.expectedRevision===world.revision&&world.events===null&&
        isOrdinaryEventState(world.period?.eventState??null)&&validateSourceSparseMarket(world.market)&&
        selectOriginalOwnerReadShop({world,ownerId:command.shopId})===shop&&Number.isSafeInteger(shop.lastlogin)&&
        command.observedAtSeconds>=shop.lastlogin&&originalOwnerReadNow({world,shop,observedAtSeconds:command.observedAtSeconds})===command.observedAtSeconds);
    }}:{}),
    ...(stableShowcaseResize?{reviewedSourceLogs:true}:{}),
    ...(expHashReview?{resolveExperienceOrder:args=>resolveR4UseExpOrder({
      ...args,review:expHashReview,expectedInterpreter:expectedNativeInterpreter,
    })}:{}),
    ...(streetKit?{runStreetCallback:streetKit.runUse}:{}),...(streetKit?.prepareUse?{prepareStreetUse:streetKit.prepareUse}:{}),
    getRule(itemId,useId){
      if(streetKit)return declarativeUseIndex.get(itemId+':'+useId)??null;
      if(itemId===giftUseRule.itemId)
        return useId===0?giftUseRule:
          giftUseVariants.find(x=>x.useId===useId)??null;
      if(itemId===63)return showcaseResizeUses[useId]??null;
      if(itemId===swordUseRule?.itemId&&useId===0)return swordUseRule;
      return declarativeUseIndex.get(itemId+':'+useId)??null;
    },
    describe(itemId,useId){
      if(!Number.isSafeInteger(itemId)||itemId<1||
         !Number.isSafeInteger(useId)||useId<0)
        return 'invalid source USE id';
      const sourceItem=model.items.find(x=>x.id===itemId);
      if(!sourceItem)return 'unknown original ITEM';
      const sourceUse=catalog.uses.filter(x=>x.ownerItemLine===
        catalog.items.find(v=>v.id===itemId)?.line)?.[useId];
      return sourceUse?
        'original USE effects/callbacks not reviewed at '+
          sourceUse.sourceFile+':'+sourceUse.sourceLine:
        'original ITEM has no reviewed USE #'+useId;
    },
    runInlineCallback({rule,shop,count,random,targetShop}){
      if(rule===targetAdvertiseUse){
        if(rule.inlineCallback?.kind!=='advertise-other'||count!==1)
          bad('unreviewed original target advertisement');
        return projectOriginalTargetAdvertisement({
          rule,shop,target:targetShop,count,
        });
      }
      if(rule===selfAdvertiseUse){
        if(rule.inlineCallback?.kind!=='advertise-self'||count!==1)
          bad('unreviewed self-advertising callback');
        return projectOriginalSelfAdvertisement({rule,shop,count,random});
      }
      if(rule===partyUse){
        if(rule.inlineCallback?.kind!=='party-popularity'||count!==1)
          bad('unreviewed original party popup');
        return projectOriginalPartyPopup({rule,shop,count});
      }
      if(careerChangeUses.includes(rule)){
        if(rule.inlineCallback?.kind!=='career-change'||count!==1)
          bad('unreviewed career source callback');
        return projectOriginalCareerChange({
          rule,shop,
          sourceItemNames:Array.from({length:model.maxItem},(_,i)=>
            model.items.find(x=>x.id===i+1)?.name),
        });
      }
      if(bookWorkUses.includes(rule)){
        const amount=rule.inlineCallback?.param;
        if(rule.itemId!==13||
           rule.inlineCallback?.kind!=='book-work'||
           amount!==(rule.useId===0?3000:10000)||
           !Number.isSafeInteger(count)||count<1)
          bad('unreviewed source work callback');
        return projectOriginalBookWorkCallback({
          money:shop.money,param1:amount,count,
          shopId:shop.id,shopName:shop.shopname,
          moneyPrefix:stableBookWork?.moneyPrefix??'¥',moneySuffix:'',
        });
      }
      if(dairyInlineUses.includes(rule)){
        if(!['milk-cow','drink-milk'].includes(rule.inlineCallback?.kind))
          bad('unsupported dairy source callback');
        return projectOriginalDairyInlineCallback({
          kind:rule.inlineCallback.kind,level:rule.inlineCallback.level,
          shop:{...shop},count,random,limits:rule.limits,
        });
      }
      if(rule?.itemId!==63||rule.inlineCallback?.kind!=='showcase-resize'||
        !Number.isSafeInteger(rule.inlineCallback.newCount)||
        rule.inlineCallback.newCount<1||rule.inlineCallback.newCount>8||
        !showcaseResizeUses.includes(rule)||
        !Number.isSafeInteger(shop?.showcasecount)||
        !Array.isArray(shop.showcase)||!Array.isArray(shop.price)||
        shop.showcase.length!==shop.showcasecount||
        shop.price.length!==shop.showcasecount)
        bad('unsupported inline showcase callback');
      return projectOriginalShowcaseResizeCallback({
        showcaseCount:shop.showcasecount,showcase:shop.showcase,
        prices:shop.price,newCount:rule.inlineCallback.newCount,
        shopId:shop.id,shopName:shop.shopname,
      });
    },
    ...(enableReviewedNormalTime?{validateEventState:({world})=>knownOrdinaryEvents(world)}:{}),
    validateWorld({world,rule}){
      const market=world?.market;
      if(rule?.marketCodec==='gift'&&
         market?.source==='explicit-b33-test-fixture')
        return Array.isArray(market.wholesale)&&
          market.wholesale.length===giftMap.limits.length;
      return validateSourceSparseMarket(market)&&
        (rule?.marketCodec==='gift'||rule?.marketCodec==='source-sparse')&&
        (rule.marketCodec!=='source-sparse'||world.shops.length===1||streetKit!==null&&registrationReview!==null||
          (rule===targetAdvertiseUse&&world.shops.length===2));
    },
    writeMarket({world,rule,original}){
      if(rule.marketCodec==='gift'){
        if(world.market.source===ORIGINAL_SPARSE_MARKET_SOURCE)
          return traceOriginalSparseGiftWholesale({
            world,compiled:giftMap,original,
          });
        return {...world.market,wholesale:[...original.wholesale]};
      }
      if(rule.marketCodec==='source-sparse'&&
         world.market.source===ORIGINAL_SPARSE_MARKET_SOURCE){
        // Frozen CheckWholeStore may leave both numeric wholesale AND sparse
        // wire untouched. Preserve that existing source wire exactly so R3
        // does not mistake a no-op USE for a fresh wholesale market write.
        if(original.multiItem.discarded.length===0&&
           original.wholesale.every((n,i)=>
             n===world.market.wholesale[i]))
          return world.market;
        // Original overflow creates a defined wholesale slot even when a
        // later CheckWholeStore reduces its numeric value to zero.
        return traceOriginalSparseGiftWholesale({
          world,compiled:giftMap,original,
        });
      }
      bad('unreviewed USE market write/overflow branch');
    },
  });
  // D9 live market time requires A's pinned ITEM compiler metadata.
  if(enableReviewedMarketCommerce&&enableReviewedNormalTime&&originalShowcaseSource===null)
    bad('reviewed market time requires frozen showcase source');
  const reviewedMarketToolMetadata=streetKit?streetKit.goods:enableReviewedMarketCommerce&&originalShowcaseSource!==null?
    reviewNormalCommerceItems({itemDsl,compilerSource:originalCompilerSource,
      showcaseSource:originalShowcaseSource,turnSource:originalTurnSource}):null;
  if(!streetKit&&reviewedMarketToolMetadata!==null&&
     (marketBuy?.getRule(63)?.zeroPriceReviewed!==true||giftMap.limits[62]?.limit!==1||giftMap.limits[62]?.wslimit!==1))
    bad('reviewed market tool holding and buy contract');
  const reviewedBuyDetail=reviewedBuyForm&&reviewedMarketToolMetadata&&ordinaryEventReview?
    reviewOriginalBuyDetail({buyFormSource:originalBuyFormSource,wholeSource:originalWholeSource,
      compilerSource:originalCompilerSource,itemDsl},profile):null;
  const ownerTargetUses=ownerUseReview&&targetAdvertiseUse?reviewTargetUses({sources:{itemDsl,rebelDsl,compilerSource:originalCompilerSource,showcaseSource:originalShowcaseSource,
    turnSource:originalTurnSource,readSource:originalDataReadSource,configSource:originalConfigSource},advertisement:targetAdvertiseUse,limits:giftMap.limits}):null;
  const warehouseReview=reviewedMarketToolMetadata&&ordinaryEventReview&&originalStockViewSource!==null?
    reviewOriginalWarehouse({stockViewSource:originalStockViewSource,marketSource:originalMarketSource,itemDsl,configSource:originalConfigSource,marketSurveySource:originalMarketSurveySource,itemDetailViewSource:originalItemDetailViewSource},profile):null;
  // F86: exact A52 source review for native account entry only. Existing
  // local/controlled callers without the pinned locale and page retain their contract.
  const ownerWarehouseReview=registrationReview&&warehouseReview?.itemDetailReviewed&&warehouseReview.surveyReviewed&&originalWholesalePageSource!==null&&originalWholesaleLocaleSource!==null?
    reviewOriginalMarketSurvey({stockViewSource:originalStockViewSource,marketSource:originalMarketSource,itemDsl,configSource:originalConfigSource,marketSurveySource:originalMarketSurveySource,itemDetailViewSource:originalItemDetailViewSource,compilerSource:originalCompilerSource,localeSource:originalWholesaleLocaleSource,pageSource:originalWholesalePageSource},profile):null;
  const showcaseViewReview=reviewedMarketToolMetadata&&ordinaryEventReview&&originalShowcaseViewSource!==null?
    reviewOriginalShowcaseView({showcaseViewSource:originalShowcaseViewSource,saleTaxSource:originalBuyItemSource,detailSource:originalDetailSource,configSource:originalConfigSource}):null;
  const balanceReview=reviewedMarketToolMetadata&&ordinaryEventReview&&originalBalanceViewSource!==null?
    reviewOriginalBalanceView({...r4Sources,balanceViewSource:originalBalanceViewSource,infoViewSource:originalInfoViewSource},profile):null;
  if(enableReviewedOwnerInformation&&(!balanceReview||!showcaseViewReview||!registrationReview))bad('owner information source reviews required');
  const ownerInformationSort=enableReviewedOwnerInformation?reviewOriginalSoloSort({detailSource:originalDetailSource,readSource:originalDataReadSource},{stableSingleSource:true}):null;
  function commerceReadItems(world,ownerId=null){
    const shop=selectOriginalOwnerReadShop({world,ownerId}),multi=world?.shops?.length>1;
    if(!reviewedMarketToolMetadata||!ordinaryEventReview||!world?.period?.eventState||!shop||
       (registrationReview?(!Number.isSafeInteger(shop.id)||shop.id<100):shop.id!==1)||shop.status!==1||shop.guild&&!(registrationReview&&isGuildCode(shop.guild))||
       (multi?!registrationReview||ownerId===null:!knownOrdinaryEvents(world)))return null;
    const input=enableReviewedCrossPeriod?independentCandidateWorld(world):world;
    return projectR4CommerceReadItems({reviewed:ordinaryEventReview,world:input,normalCommerce:reviewedMarketToolMetadata,
      plusReview:streetKit??reviewedAllPlus,candidateSettled:enableReviewedCrossPeriod,ownerId});
  }
  function buyDetailItems(world,ownerId=null){return reviewedBuyDetail?commerceReadItems(world,ownerId):null;}
  function addBuyDetail(offer,items){
    if(!items)return offer;
    const item=items[offer.itemId-1];
    const detail=describeOriginalBuyDetail({reviewed:reviewedBuyDetail,offer,item,popular:item.popular});
    return detail?Object.freeze({...offer,detail}):offer;
  }
  const reviewedB41=reviewedMarketBuy10&&reviewedNaturalPlus?
    reviewB41Sale({reviewedNatural:reviewedNaturalPlus,
       itemDsl,rebelDsl,turnSource:originalTurnSource,
        reviewedBuy:reviewedMarketBuy10,reviewedAllPlus,
      configSource:originalConfigSource,
      reviewedMarket11:reviewedMarketBuy11,
      reviewedB59Iron,reviewedB60Happy,reviewedB61Sword,
      reviewedB62Map,reviewedB63Map,reviewedMarketToolMetadata}):null;
  const reviewedSupportEventCallbacks=reviewedEventCatalog?
    reviewOriginalSupportEventCallbacks({
      itemDsl,turnSource:originalTurnSource,
      compilerSource:originalCompilerSource,
      compiledCatalog:reviewedEventCatalog,
    }):null;
  const reviewedLoto=reviewedEventCatalog&&reviewedMarketBuy11&&
    reviewedSupportEventCallbacks?
    reviewOriginalLotoStartfunc({
      itemDsl,turnSource:originalTurnSource,
      compiledCatalog:reviewedEventCatalog,
      reviewedMarket11:reviewedMarketBuy11,
      reviewedSupportCallbacks:reviewedSupportEventCallbacks,
    }):null;
  const reviewedR4Transition=originalTurnSource&&originalConfigSource?
    reviewR4WorldTransitionGate({
      turnSource:originalTurnSource,configSource:originalConfigSource,
    }):null;
  const reviewedB56=reviewedB41&&reviewedInstantEventCallbacks?
    reviewB56EventSlice({turnSource:originalTurnSource,
      reviewedB41,reviewedCatalog:reviewedEventCatalog,
      reviewedCallbacks:reviewedInstantEventCallbacks,
      reviewedSupportCallbacks:reviewedSupportEventCallbacks,
      reviewedLoto,reviewedB59Iron,reviewedB60Happy,
      reviewedB61Sword,reviewedB62Map,reviewedB63Map}):null;
  const metadata=Object.freeze({
    source:'custom/inc-item-data.cgi + custom/inc-rebel-data.cgi',
    compiler:'reviewed-declarative-subset; NO full Perl compiler',
    itemCount:model.items.length,
    modelSourceMode:model.sourceMode,
    opaqueCallbacks:true,
    unsupported:Object.freeze([...model.unsupported,
      'other item-use actions', 'market sales', 'period settlement', 'multiworld runtime']),
  });
  const base=Object.freeze({
    id:profile.ruleModuleId,
    profile,
    capabilities:Object.freeze([...actions,
      ...(registrationReview?['register-owner']:[]),
      ...(sweepReview?['sweep-shop']:[]),
      ...(profileReview?[OWNER_PROFILE_KIND,SHOP_RESTRICTION_KIND]:[]),
      ...(ownerPalaceReview?[OWNER_PALACE_KIND]:[]),
      ...(ownerRequestReview?[OWNER_REQUEST_KIND]:[]),
      ...(ownerArmyReview?[OWNER_ARMY_KIND]:[]),
      ...(ownerDwarfReview?[OWNER_DWARF_KIND]:[]),
      ...(ownerDockReview?[OWNER_DOCK_KIND]:[]),
      ...(ownerHouseReview?[OWNER_HOUSE_KIND]:[]),
      ...(ownerGuildReview?[OWNER_GUILD_KIND]:[]),
      ...(ownerPeerReview?[OWNER_PEER_BUY_KIND]:[]),
      ...(ownerUseReview?[OWNER_USE_KIND]:[]),
      ...(ownerLordReview?[OWNER_REBELLION_KIND,OWNER_LORD_KIND]:[]),
      ...(passwordChangeReview?['change-owner-password']:[]),
      ...(loginReview?['owner-login']:[]),
      ...(reviewedBootstrap?['initialize-source-market']:[]),
      ...(reviewedSparsePlus?['reviewed-sparse-plus']:[]),
      ...(reviewedMultiPlus?['reviewed-sparse-multi-plus']:[]),
      ...(reviewedAllPlus?['reviewed-sparse-all-plus']:[]),
      ...(reviewedNaturalPlus?['reviewed-natural-sale-plus']:[]),
      ...(reviewedNayuta?['reviewed-nayuta-functurn']:[]),
      ...(buyRegistry?['market-buy']:[]),
      'use-item',
      ...(reviewedB41?['advance-source-time']:[]),
      ...(reviewedB56?['advance-source-time-reviewed-events']:[]),
      ...(reviewedInstantEventCallbacks?[
        'reviewed-instant-event-callback-fixture']:[]),
    ]),
    metadata,
    // Read-only value parsed from source @@DEFINE TimeEditShowcase (10m).
    showcaseEditTimeSeconds:model.showcaseEditTime,
    sourceMaxShowcasePrice:model.maxMoney,
    catalog,
    reviewedGiftMapUse:giftMap,
    reviewedBootstrap,
    reviewedSparsePlus,
    reviewedMultiPlus,
    reviewedAllPlus,
    reviewedNaturalPlus,
    reviewedNayuta,
    reviewedMarketBuy10,
    reviewedMarketBuy11,
    reviewedB41,
    reviewedEventCatalog:streetKit?streetKit.turnRules.eventCatalog:reviewedEventCatalog,
    reviewedInstantEventCallbacks,
    reviewedSupportEventCallbacks,
    reviewedLoto,
    reviewedB59Iron,
    reviewedB60Happy,
    reviewedB61Sword,
    reviewedB62Map,
    reviewedB63Map,
    reviewedB56,
    reviewedR4Transition,
    reviewPeriodTransition({before,after,command=null}){
      if(!reviewedR4Transition)
        bad('unreviewed Standard Street v2 original period transition');
      // The proposal itself was just computed from the frozen handlers; time
      // stands still and only the town may differ.
      if(ownerLordReview&&[OWNER_REBELLION_KIND,OWNER_LORD_KIND].includes(command?.kind)||ownerTargetUses&&command?.kind===OWNER_USE_KIND)
        return before.nowSeconds===after.nowSeconds&&ownerActionKeepsPeriod({command,before:before.period,after:after.period});
      return allowR4UnsettledWorldTransition({
        reviewed:reviewedR4Transition,before,after,
      });
    },
    ...(profileReview||ownerPalaceReview||ownerRequestReview?{reviewedOwnerActions:Object.freeze([...(profileReview?[OWNER_PROFILE_KIND,SHOP_RESTRICTION_KIND]:[]),...(ownerDockReview?[OWNER_DOCK_KIND]:[]),...(ownerPalaceReview?[OWNER_PALACE_KIND]:[]),...(ownerUseReview?[OWNER_USE_KIND]:[]),...(ownerRequestReview?[OWNER_REQUEST_KIND]:[]),...(ownerArmyReview?[OWNER_ARMY_KIND]:[]),...(ownerDwarfReview?[OWNER_DWARF_KIND]:[]),...(ownerHouseReview?[OWNER_HOUSE_KIND]:[]),...(ownerGuildReview?[OWNER_GUILD_KIND]:[]),...(ownerPeerReview?[OWNER_PEER_BUY_KIND]:[]),...(ownerLordReview?[OWNER_REBELLION_KIND,OWNER_LORD_KIND]:[])])}:{}),
    ...(ownerLordReview?{readOwnerRebellion:input=>readOwnerRebellion({...input,reviewed:ownerLordReview}),refuseOwnerRebellion:input=>refuseOwnerRebellion({...input,reviewed:ownerLordReview}),
      readOwnerLord:input=>readOwnerLord({...input,reviewed:ownerLordReview,taxRate:playTaxRate(input.world)}),refuseOwnerLord:input=>refuseOwnerLord({...input,reviewed:ownerLordReview,taxRate:playTaxRate(input.world)})}:{}),
    ...(ownerPeerReview?{refuseOwnerPeerBuy:input=>refuseOwnerPeerBuy({...input,reviewed:ownerPeerReview}),readOwnerPeerOffer:input=>readOwnerPeerOffer({...input,reviewed:ownerPeerReview})}:{}),
    ...(ownerGuildReview?{planOwnerGuild:input=>planOwnerGuild({...input,reviewed:ownerGuildReview})}:{}),
    ...(ownerHouseReview?{refuseOwnerHouse:input=>refuseOwnerHouse({...input,reviewed:ownerHouseReview}),readOwnerHouse:input=>readOwnerHouse({...input,reviewed:ownerHouseReview}),readChurchCouples:input=>readChurchCouples({...input,reviewed:ownerHouseReview})}:{}),
    ...(ownerDockReview?{refuseOwnerDock,readOwnerDock:input=>readOwnerDock({...input,reviewed:ownerDockReview,itemNames:streetItemNames}),
      readTradeHouse:input=>readTradeHouse({...input,reviewed:ownerDockReview,model}),fleetsAtSea}:{}),
    ...(ownerDwarfReview?{refuseOwnerDwarf:input=>refuseOwnerDwarf({...input,reviewed:ownerDwarfReview}),readOwnerDwarf:input=>readOwnerDwarf({...input,reviewed:ownerDwarfReview})}:{}),
    ...(ownerArmyReview?{refuseOwnerArmy:input=>refuseOwnerArmy({...input,reviewed:ownerArmyReview}),readOwnerArmy:input=>readOwnerArmy({...input,reviewed:ownerArmyReview})}:{}),
    ...(ownerRequestReview?{refuseOwnerRequest:input=>refuseOwnerRequest({...input,reviewed:ownerRequestReview}),readOwnerRequests:input=>readOwnerRequests({...input,reviewed:ownerRequestReview})}:{}),
    ...(ownerPalaceReview?{refuseOwnerPalace:input=>refuseOwnerPalace({...input,reviewed:ownerPalaceReview})}:{}),
    ...(profileReview?{reviewedOwnerProfile:true,ownerProfileRules:profileReview,planOwnerProfile:input=>planOwnerProfile({...input,reviewed:profileReview}),projectOwnerClosure:input=>projectOwnerClosure({...input,reviewed:profileReview})}:{}),
    ...(sweepReview?{reviewedSweep:true,describeSweep:(world,{ownerId=null,observedAtSeconds=null}={})=>describeOriginalSweep({reviewed:sweepReview,world,ownerId,observedAtSeconds})}:{}),
    ...(reviewedDiscard?{reviewedDiscard:true,listDiscardOffers:(world,{ownerId=null}={})=>listOriginalDiscardOffers({reviewed:reviewedDiscard,world,ownerId})}:{}),
    ...(warehouseReview?{describeWarehouse(world,{ownerId=null}={}){
      const items=commerceReadItems(world,ownerId);if(!items)return null;
      // The read overlay is derived from the existing source ITEM review;
      // never register these read-only values as a transaction overlay.
      const overlay={saleRules:Object.fromEntries(items.map(item=>[item.id,{popularSeconds:item.popular}]))};
      if(ownerWarehouseReview)return describeOriginalOwnerWarehouse({reviewed:ownerWarehouseReview,shops:world.shops,ownerId:selectOriginalOwnerReadShop({world,ownerId}).id,normalCommerce:reviewedMarketToolMetadata,overlay,population:world.period.dtPeople,limits:giftMap.limits});
      return describeOriginalWarehouse({reviewed:warehouseReview,world,normalCommerce:reviewedMarketToolMetadata,overlay,order:buyRegistry.entries.map(e=>e.itemId),limits:giftMap.limits,ownerId});
    }}:{}),
    ...(ownerWarehouseReview?{describeMarketSurvey(world,{viewerId=null,page=0,tp=0,itn=0,senditem=0}={}){
      if(!world?.period?.eventState||!Array.isArray(world.shops))return null;
      const multi=world.shops.length>1;
      // The effective ITEM overlay belongs to the street, not to the reader:
      // a guest, whom the original also serves, reads it through any shop.
      // Empty committed bootstrap and the single-shop validator are unchanged.
      const readerId=viewerId??world.shops[0]?.id??null;
      if(multi){
        if(!registrationReview||!selectOriginalOwnerReadShop({world,ownerId:readerId}))return null;
      }else if(!world.shops.length){
        if(viewerId!==null||Object.keys(world.period.eventState).length!==0||world.period.settledCount!==0||world.events!==null)return null;
      }else if(!knownOrdinaryEvents(world))return null;
      const items=world.shops.length?commerceReadItems(world,multi?readerId:null):null;
      if(world.shops.length&&!items)return null;
      // Empty street has no displayed shelves; no EVENT-derived price can be emitted.
      const overlay={saleRules:items?Object.fromEntries(items.map(item=>[item.id,{popularSeconds:item.popular}])):reviewedMarketToolMetadata.saleRules};
      return describeOriginalMarketSurvey({reviewed:ownerWarehouseReview,shops:world.shops,viewerId,normalCommerce:reviewedMarketToolMetadata,overlay,population:world.period.dtPeople,page,tp,itn,senditem,mobile:false});
    }}:{}),
    ...(balanceReview?{describeBalance(world,{ownerId=null,observedAtSeconds=null}={}){
      if(!commerceReadItems(world,ownerId))return null;
      return describeOriginalBalance({reviewed:balanceReview,world,ownerId,observedAtSeconds,effectiveTaxRate:shopTaxRate(world,ownerId)});
    }}:{}),
    ...(showcaseViewReview?{describeShowcase(world,{ownerId=null}={}){
      if(!commerceReadItems(world,ownerId))return null;
      return describeOriginalShowcase({reviewed:showcaseViewReview,world,normalCommerce:reviewedMarketToolMetadata,ownerId,effectiveTaxRate:shopTaxRate(world,ownerId)});
    }}:{}),
    ...(ownerInformationSort?{describeOwnerInformation(world,shop,{observedAtSeconds=null}={}){
      // Server-private read-only hook: exact same committed owner object; no caller IDs, tax, time or mutation.
      const multi=world.shops.length>1,ownerId=multi?shop.id:null;
      if(!commerceReadItems(world,ownerId)||selectOriginalOwnerReadShop({world,ownerId})!==shop)return null;
      const {baseTaxRate}=describeOriginalBalance({reviewed:balanceReview,world,ownerId,observedAtSeconds,effectiveTaxRate:shopTaxRate(world,shop.id)});
      // DataRead keeps the shops in the order of the last sort, and RANK is the
      // place in that order. One shop alone still goes through its own sort.
      const rankPosition=(multi?world.shops.indexOf(shop):projectOriginalSoloSort({reviewed:ownerInformationSort,shop}).idToIndex[shop.id])+1;
      const nowSeconds=multi?originalOwnerReadNow({world,shop,observedAtSeconds}):world.nowSeconds;
      return Object.freeze({balance:describeOriginalOwnerBalance({reviewed:balanceReview,shop,nowSeconds,rankPosition,effectiveTaxRate:baseTaxRate,guildFeeRate:shop.guild?readStreetGuildFiles(world).guilds.get(shop.guild)?.feerate??null:null,mobile:false}),
        showcase:describeOriginalOwnerShowcase({reviewed:showcaseViewReview,shop,normalCommerce:reviewedMarketToolMetadata,effectiveTaxRate:baseTaxRate,mobile:false})});
    }}:{}),
    ...(passwordChangeReview?{reviewedAccountPasswordChange:true}:{}),
    ...(loginReview?{reviewedOwnerLogin:true}:{}),
    ...(registrationReview?{reviewedAccountRegistration:true}:{}),
    ...(registrationReview&&reviewedVoucher?{reviewedStableMarketBuy:true,reviewedStableShowcase:true}:{}),
    ...(stableGiftUse?{reviewedStableGiftUse:true}:{}),
    ...(enableReviewedStableGiftVariants?{reviewedStableGiftVariants:true}:{}),
    ...(stableShowcaseResize?{reviewedStableShowcaseResize:true}:{}),
    ...(stableBookWork?{reviewedStableBookWork:true}:{}),
    ...(stableCareer?{reviewedStableCareerChange:true}:{}),
    marketBuy:buyRegistry?marketBuy:null,
    marketBuyRegistry:buyRegistry,
    ...(reviewedBuyForm?.pageRows?{marketPageRows:reviewedBuyForm.pageRows}:{}),
    useItem,
    // R2-E: read-only view of the SAME source-reviewed USE registry that
    // GameCore executes. This is UI affordance, never a second USE preflight.
    listUseOffers(world,{ownerId=null,observedAtSeconds=null}={}){
      const multi=world?.shops?.length>1;
      if((multi||ownerId!==null)&&(!registrationReview||ownerId===null))return Object.freeze([]);
      const shop=selectOriginalOwnerReadShop({world,ownerId});
      if(ownerId!==null&&!shop)return Object.freeze([]);
      const now=multi?originalOwnerReadNow({world,shop,observedAtSeconds}):world?.nowSeconds;
      const eventState=world?.period?.eventState;
      const safeEvents=world?.events===null&&
        (world?.period===undefined||
          (eventState!==null&&eventState!==undefined&&
           typeof eventState==='object'&&!Array.isArray(eventState)&&
           Object.keys(eventState).length===0)||(multi?isOrdinaryEventState(eventState??null):knownOrdinaryEvents(world)));
      return Object.freeze([giftUseRule,...giftUseVariants,swordUseRule,
        ...showcaseResizeUses,...declarativeUses,...gatheringUses,
        ...dairyInlineUses,...bookWorkUses,
        ...careerChangeUses,partyUse,selfAdvertiseUse,...(ownerTargetUses?.rules??[]),...(streetKit?.uses??[])].filter(Boolean)
        // funcb: what this shop may do now, and with which supplies.
        .map(rule=>rule.streetBefore?(shop&&streetKit.prepareUse({rule,world,shop})):rule).filter(Boolean)
        .filter(rule=>ownerUseReview?isOwnUseRule(rule)&&(shop?.item?.[rule.itemId-1]??0)>0:!registrationReview||(stableGiftUse&&rule.itemId===79&&(rule.useId===0||enableReviewedStableGiftVariants))||(stableShowcaseResize&&rule.itemId===63)||(stableBookWork&&rule.itemId===13)||(stableCareer&&rule.itemId===78))
        .map(rule=>{
          const owned=shop?.item?.[rule.itemId-1]??0;
          const sourceName=model.items.find(x=>x.id===rule.itemId)?.name;
          const page=ownerUseReview?describeOwnerUse({reviewed:ownerUseReview,rule,item:shop.item}):null;
          // As on item.cgi: neither the name nor what it would take.
          if(page&&!page.known)return Object.freeze({itemId:rule.itemId,useId:rule.useId,itemName:sourceName,useName:UNKNOWN_USE,
            owned,materials:[],materialRoutes:[],moneyPerUse:0,timePerUseSeconds:0,maxUseCount:0,singleUseOnly:Boolean(rule.singleUseOnly),
            unknown:true,supported:true,canUse:false,reason:'材料不足'});
          const materials=rule.uses.length?
            rule.uses.map(x=>({itemId:x.itemId,count:x.countPerUse})):
            (rule.requiresOwnedItem?[{itemId:rule.itemId,count:1}]:[]);
          // Read-only source-backed acquisition hints; never synthesize
          // inventory, wholesale stock, or a new player transaction.
          // A positive PLUS is a replenishment possibility, not a promise
          // of an in-stock purchase or sufficient funds.
          const materialRoutes=Object.freeze(materials.map(row=>{
            const sourceItem=model.items.find(item=>item.id===row.itemId);
            const ownedCount=shop?.item?.[row.itemId-1]??0;
            const missingCount=Math.max(0,row.count-ownedCount);
            const marketStock=world?.market?.wholesale?.[row.itemId-1]??0;
            const buyRule=buyRegistry?.getRule(row.itemId)??null;
            const plus=sourceItem?.plusRaw??'';
            const replenishes=Boolean(buyRule&&
              /^[1-9][0-9]*(?:\.[0-9]+)?[mhd]$/.test(plus));
            const providers=[giftUseRule,...giftUseVariants,
              swordUseRule,...declarativeUses,...gatheringUses,
              ...dairyInlineUses,...bookWorkUses,
              ...careerChangeUses,partyUse,
              selfAdvertiseUse,...(streetKit?.uses??[])].filter(provider=>
                provider?.creates?.some(output=>
                  output.itemId===row.itemId&&output.countPerUse>0)||
                (row.itemId===26&&provider?.itemId===25&&
                 provider.inlineCallback?.kind==='milk-cow'))
              .filter(provider=>!registrationReview||ownerUseReview!==null||(stableGiftUse&&provider.itemId===79&&(provider.useId===0||enableReviewedStableGiftVariants)));
            const availableProvider=providers.find(provider=>
              provider.uses.every(input=>
                (shop?.item?.[input.itemId-1]??0)>=input.countPerUse)&&
              (!provider.requiresOwnedItem||
                (shop?.item?.[provider.itemId-1]??0)>=1));
            const kind=missingCount===0?'owned':
              buyRule&&marketStock>=missingCount?'market-stock':
              availableProvider?'registered-use':
              replenishes?'source-plus':
              providers.length?'upstream-use-not-ready':
              'source-acquisition-not-implemented';
            return Object.freeze({
              itemId:row.itemId,name:sourceItem?.name??'未知商品',
              required:row.count,owned:ownedCount,missing:missingCount,
              marketStock,kind,sourcePlus:replenishes?plus:null,
              provider:kind==='registered-use'?Object.freeze({
                itemId:availableProvider.itemId,useId:availableProvider.useId,
              }):null,
              providerCandidates:providers.map(p=>Object.freeze({
                itemId:p.itemId,useId:p.useId,
              })),
            });
          }));
          const priorExp=shop?.exp;
          const invalidExp=priorExp!==undefined&&
            (priorExp===null||typeof priorExp!=='object'||
             Array.isArray(priorExp)||Object.entries(priorExp).some(
               ([id,value])=>!/^[1-9]\d*$/.test(id)||Number(id)>profile.itemCount||
                 !Number.isSafeInteger(value)||value<0||value>1000));
          const exp=invalidExp?0:(priorExp?.[String(rule.itemId)]??0);
          const actualTime=originalSourceUseClock({
            rule,job:shop?.job??'',experience:exp,
          }).seconds;
          const missing=materials.find(row=>
            (shop?.item?.[row.itemId-1]??0)<row.count);
          const validMarket=world?.market&&
            useItem.validateWorld({world:ownerUseReview?{...world,shops:[shop]}:world,rule});
          // Display-only original CheckUseItem count ceiling. Actual server
          // request still runs the shared preflight and may be clipped.
          const timeMaximum=shop&&actualTime>0?
            Math.max(0,Math.floor((now-shop.time)/actualTime)):0;
          const moneyMaximum=shop&&rule.money>0?
            Math.floor(shop.money/rule.money):Number.MAX_SAFE_INTEGER;
          const materialsMaximum=shop?rule.uses.reduce((maximum,input)=>{
            const available=shop.item[input.itemId-1]??0;
            // NEED/proba=0 is a holding requirement, not consumption per use.
            return input.probabilityPermille===0?
              (available>=input.countPerUse?maximum:0):
              Math.min(maximum,Math.floor(available/input.countPerUse));
          },rule.requiresOwnedItem&&owned<1?0:Number.MAX_SAFE_INTEGER):0;
          const sourceGate=rule.firstUseOnly&&exp!==0?'僅限首次使用':
            exp<(rule.needExperience??0)?'熟練度不足：需要 '+((rule.needExperience??0)/10)+'%':
            rule.needJob&&(shop?.job??'')!==rule.needJob?'職業條件不足':
            (shop?.point??0)<(rule.needPoint??0)?'點數不足':
            (shop?.rank??0)<(rule.needPopularity??0)?'人氣不足':null;
          const policyMaximum=sourceGate?0:rule.firstUseOnly||rule.singleUseOnly?
            1:Number.MAX_SAFE_INTEGER;
          const constraints=[
            {label:'材料最大',maximum:materialsMaximum},
            {label:'時間最大',maximum:timeMaximum},
            {label:'資金最大',maximum:moneyMaximum},
            {label:sourceGate??'使用次數限制',maximum:policyMaximum},
          ];
          const maxUseCount=Math.max(0,Math.min(
            ...constraints.map(limit=>limit.maximum)));
          const maxUseCountReason=constraints.find(limit=>
            limit.maximum===maxUseCount)?.label??'可執行上限';
          const reason=!shop?'請先開店':
            registrationReview&&(!Number.isSafeInteger(shop.id)||shop.id<100)?'尚未審閱的商店身分':
            !safeEvents?'尚未審閱的 EVENT 世界狀態':
            shop.status!==1?'尚未審閱的商店狀態':
            !isAbsentGuild(shop.guild)&&!(registrationReview&&isGuildCode(shop.guild))?
              '尚未審閱的公會效果':
            !validMarket?'來源市場尚未驗證':
            invalidExp?'熟練度紀錄不合法':
            rule.requiresOwnedItem&&owned<1?'尚未持有使用此功能的商品':
            sourceGate?sourceGate:
            missing?'材料不足：'+
              (model.items.find(item=>item.id===missing.itemId)?.name??
                '未知材料')+'需要 '+missing.count+' 件':
            rule.money>0&&shop.money<rule.money?'資金不足':
            shop.time+actualTime>now?'可用行動時間不足':
            multi&&!ownerUseReview?'尚未審閱的多店交易':null;
          return Object.freeze({
            itemId:rule.itemId,useId:rule.useId,
            itemName:sourceName,useName:rule.name,
            ...(page&&(rule.streetCallback?.messageLimit)?{messageLimit:rule.streetCallback.messageLimit}:{}),...(page&&rule.selectOptions?{choices:rule.selectOptions}:{}),...(page&&(streetKit?rule.streetCallback?.needsTarget:needsTargetShop(rule,profile))?{targets:world.shops.map(s=>({id:s.id,shopName:s.shopname}))}:{}),
            ...(page?{info:page.info,scale:page.scale,action:page.action,consumption:materials.map((_,i)=>rule.uses.length?rule.uses[i].probabilityPermille:0)}:{}),
            owned,materials,materialRoutes,moneyPerUse:rule.money,
            timePerUseSeconds:actualTime,
            proficiency:exp,requiredProficiency:rule.needExperience??0,maxUseCount,maxUseCountReason,
            missingMaterialId:missing?.itemId??null,
            firstUseOnly:Boolean(rule.firstUseOnly),
            singleUseOnly:Boolean(rule.singleUseOnly),
            randomSampleRequired:Boolean(rule.beforeCallback)||
               Boolean(rule.inlineCallback&&
                 !['showcase-resize','book-work'].includes(rule.inlineCallback.kind))||
               [...rule.uses,...rule.creates].some(x=>
                 x.probabilityPermille>0&&x.probabilityPermille<1000),
            supported:true,canUse:reason===null,reason,
            source:rule.source,sourceFile:rule.sourceFile,
          });
        }));
    },
    // R2-C read-only common wholesale offer projection: identical Registry,
    // source sorting and live pricing as the GameCore transaction.
    quoteMarketOffer(world,itemId,{ownerId=null,observedAtSeconds=null}={}){
      const multi=world?.shops?.length>1;
      if((multi||ownerId!==null)&&(!registrationReview||ownerId===null))bad('explicit stable owner market scope required');
      const shop=selectOriginalOwnerReadShop({world,ownerId});
      if(ownerId!==null&&!shop)bad('unknown stable owner market scope');
      const now=multi?originalOwnerReadNow({world,shop,observedAtSeconds}):world?.nowSeconds;
      const entry=buyRegistry?.describe(itemId);
      if(!entry||!validateSourceSparseMarket(world?.market))
        bad('source-backed wholesale offer unavailable');
      const marketStock=world.market.wholesale[entry.wholesaleIndex];
      if(!Number.isSafeInteger(marketStock)||marketStock<0)
        bad('invalid original wholesale stock');
      const rule=buyRegistry.getRule(itemId);
      const shelf=marketStock>0?buyRegistry.order.slice(0,entry.sort)
        .filter(row=>world.market.wholesale[row.wholesaleIndex]>0).length:null;
      const quote=rule&&marketStock>0?
        buyRegistry.quote({rule,marketStock,shop,shopCount:streetStockShops(world)}):null;
      const validZeroStock=rule?.zeroPriceReviewed!==true||world.shops.reduce((sum,s)=>sum+s.item[entry.shopIndex],0)+marketStock<=rule.wholesaleLimit*streetStockShops(world);
      const canBuy=Boolean(quote&&validZeroStock&&marketBuy.validateWorld(world)&&
        (registrationReview&&reviewedVoucher?Number.isSafeInteger(shop?.id)&&shop.id>=100:shop?.id===1)&&shop.status===1&&
        shop.item[entry.shopIndex]<entry.stockLimit);
      const offer={
        itemId,name:entry.itemName,itemCode:entry.itemCode,
        price:quote?.price??null,timeSeconds:quote?.timeSeconds??null,
        basePrice:entry.basePrice,marketStock,shelf,
        owned:shop?.item?.[entry.shopIndex]??0,limit:entry.stockLimit,
        classification:entry.classification,source:entry.source,
        reason:entry.reason??(rule?null:'unsupported original source semantics'),
        canBuy,
      };
      return Object.freeze(reviewedBuyForm?{...offer,form:describeOriginalBuyForm({
        reviewed:reviewedBuyForm,offer,shop,nowSeconds:now,
      })}:offer);
    },
    listMarketOffers(world,scope={}){
      const {ownerId=null}=scope;
      if((world?.shops?.length>1||ownerId!==null)&&(!registrationReview||ownerId===null||!selectOriginalOwnerReadShop({world,ownerId})))return Object.freeze([]);
      if(!buyRegistry||!validateSourceSparseMarket(world?.market))
        return Object.freeze([]);
      // Frozen whole.cgi::GetWholeStore first greps nonzero wholesale stock,
      // then sorts that subset by ITEM declaration order. The full Registry
      // is a product catalog, never the original market's visible shelves.
      return Object.freeze(buyRegistry.entries
        .filter(e=>world.market.wholesale[e.wholesaleIndex]>0)
        .map(e=>this.quoteMarketOffer(world,e.itemId,scope)));
    },
    apply({world,command}){
      // Shared shape checks allow the largest street; each street its own goods.
      if(namesUnknownGoods(command,profile.itemCount))bad('unknown goods');
      if(world.streetId!==profile.ruleModuleId)bad('street mismatch');
      if(command.kind==='register-owner'&&registrationReview)return projectOriginalRegistrationCommand({reviewed:registrationReview,world,command});
      if(command.kind==='owner-login'&&loginReview)return projectOriginalOwnerLoginCommand({reviewed:loginReview,world,command});
      if(command.kind==='change-owner-password'&&passwordChangeReview)
        return projectOriginalAccountPasswordChange({reviewed:passwordChangeReview,world,command});
      if(command.kind==='open-shop'){
        ownKeysExact(command,['shopId','ownerName','shopName'],['icon']);
        integer(command.shopId,'shopId',1);
        name(command.ownerName,'ownerName');
        name(command.shopName,'shopName');
        if(command.icon!==undefined)integer(command.icon,'icon');
        if(world.shops.some(s=>s.id===command.shopId))bad('duplicate shop id');
        const created=createStandardStreetShop(model,{
          now:world.nowSeconds,id:command.shopId,name:command.ownerName,
          shopname:command.shopName,icon:command.icon,
        });
        return {
          shops:[...world.shops,created],
          receipt:{
            action:'open-shop',shopId:created.id,
            money:created.money,remainingTimeSeconds:world.nowSeconds-created.time,
            source:'fixed Core new.cgi + reviewed Standard Street FUNCNEW subset',
          },
        };
      }
      if(command.kind==='initialize-source-market'&&reviewedBootstrap){
        ownKeysExact(command,[]);
        if(world.revision!==0||world.shops.length!==0||
           world.market!==null||world.events!==null)
          bad('original first-world bootstrap requires fresh empty revision-zero world');
        return {
          shops:world.shops,
          market:createOriginalSparseMarket(reviewedBootstrap),
          receipt:{
            action:'initialize-source-market',source:reviewedBootstrap.source,
            originalWholesaleCsv:'',originalSuppliedSlots:0,
            scope:'source-verified first-time admin init in memory; not CGI, not actual install or live world import',
          },
        };
      }
      if(command.kind==='reviewed-sparse-plus'&&reviewedSparsePlus){
        ownKeysExact(command,['timespanSeconds','randomDraws']);
        return projectOriginalSparsePlusTurn({
          world,reviewed:reviewedSparsePlus,compiled:giftMap,
          timespanSeconds:command.timespanSeconds,randomDraws:command.randomDraws,
        });
      }
      if(command.kind==='reviewed-sparse-multi-plus'&&reviewedMultiPlus){
        ownKeysExact(command,['timespanSeconds','randomDraws']);
        return projectOriginalSparseMultiPlus({
          world,reviewed:reviewedMultiPlus,compiled:giftMap,
          timespanSeconds:command.timespanSeconds,randomDraws:command.randomDraws,
        });
      }
      if(command.kind==='reviewed-sparse-all-plus'&&reviewedAllPlus){
        ownKeysExact(command,['timespanSeconds','randomDraws']);
        return projectOriginalSparseAllPlus({
          world,reviewed:reviewedAllPlus,compiled:giftMap,
          timespanSeconds:command.timespanSeconds,randomDraws:command.randomDraws,
        });
      }
      if(command.kind==='reviewed-natural-sale-plus'&&reviewedNaturalPlus){
        ownKeysExact(command,['randomDraws']);
        return projectOriginalNaturalSalePlus({
          world,reviewed:reviewedNaturalPlus,reviewedAllPlus,
          compiled:giftMap,randomDraws:command.randomDraws,
        });
      }
      if(command.kind==='reviewed-nayuta-functurn'&&reviewedNayuta){
        ownKeysExact(command,['randomDraws']);
        return projectOriginalNayutaFuncturn({
          world,reviewed:reviewedNayuta,reviewedAllPlus,
          compiled:giftMap,randomDraws:command.randomDraws,
        });
      }
      if(command.kind==='advance-source-time'&&reviewedB41){
        ownKeysExact(command,['shopId','minutes','randomDraws']);
        return projectB41Sale({world,reviewed:reviewedB41,
          reviewedAllPlus,compiled:giftMap,shopId:command.shopId,
          minutes:command.minutes,randomDraws:command.randomDraws,
          reviewedB59Iron,reviewedB60Happy,reviewedB61Sword,
          reviewedB62Map,reviewedB63Map});
      }
      if(command.kind==='advance-source-time-reviewed-events'&&reviewedB56){
        ownKeysExact(command,['shopId','minutes','saleDraws',
          'eventDraws','eventHashOrderFixture']);
        // Internal only; caller's order is not certified Perl hash iteration.
        return projectB56EventSlice({
          world,reviewed:reviewedB56,reviewedB41,reviewedAllPlus,
          compiled:giftMap,reviewedCatalog:reviewedEventCatalog,
          reviewedCallbacks:reviewedInstantEventCallbacks,
          reviewedSupportCallbacks:reviewedSupportEventCallbacks,
          reviewedLoto,reviewedB59Iron,reviewedB60Happy,
          reviewedB61Sword,reviewedB62Map,reviewedB63Map,
          shopId:command.shopId,minutes:command.minutes,
          saleDraws:command.saleDraws,eventDraws:command.eventDraws,
          eventHashOrderFixture:command.eventHashOrderFixture,
        });
      }
      if(command.kind==='reviewed-instant-event-callback-fixture'&&
         reviewedInstantEventCallbacks){
        ownKeysExact(command,['eventCode','randomDraws']);
        // INTERNAL development/proof action only. Never expose as HTTP
        // gameplay: full source EVENT selection/hash/callback order is absent.
        if(world.schema!==PERIOD_WORLD_SCHEMA||
           world.period?.eventState!==null||
           world.events!==null||world.shops.length!==1)
          bad('event callback fixture requires a v2 source shop after unreviewed EVENT time');
        const effect=projectOriginalInstantEventCallback({
          reviewed:reviewedInstantEventCallbacks,shop:world.shops[0],
          eventCode:command.eventCode,randomDraws:command.randomDraws,
        });
        return {
          shops:[effect.shop],
          receipt:{
            action:'reviewed-instant-event-callback-fixture',
            source:effect.source,eventCode:effect.eventCode,
            returnCode:effect.returnCode,message:effect.message,
            changed:effect.changed,randomDrawsUsed:effect.randomDrawsUsed,
            naturalEventTriggered:false,
            scope:effect.scope,
          },
        };
      }
      if(command.kind===OWNER_USE_KIND&&ownerUseReview)return projectOwnerUse({reviewed:ownerUseReview,useItem,targets:ownerTargetUses,world,command,profile});
      if(command.kind===OWNER_PEER_BUY_KIND&&ownerPeerReview)return projectOwnerPeerBuy({reviewed:ownerPeerReview,world,command});
      if(command.kind===OWNER_GUILD_KIND&&ownerGuildReview)return projectOwnerGuild({reviewed:ownerGuildReview,world,command});
      if(command.kind===OWNER_HOUSE_KIND&&ownerHouseReview)return projectOwnerHouse({reviewed:ownerHouseReview,world,command});
      if(command.kind===SHOP_RESTRICTION_KIND&&profileReview)return projectShopRestriction({world,command});
      if(command.kind===OWNER_DOCK_KIND&&ownerDockReview)return projectOwnerDock({reviewed:ownerDockReview,world,command});
      if(command.kind===OWNER_DWARF_KIND&&ownerDwarfReview)return projectOwnerDwarf({reviewed:ownerDwarfReview,world,command});
      if(command.kind===OWNER_REBELLION_KIND&&ownerLordReview)return projectOwnerRebellion({reviewed:ownerLordReview,world,command});
      if(command.kind===OWNER_LORD_KIND&&ownerLordReview)return projectOwnerLord({reviewed:ownerLordReview,world,command,taxRate:playTaxRate(world)});
      if(command.kind===OWNER_ARMY_KIND&&ownerArmyReview)return projectOwnerArmy({reviewed:ownerArmyReview,world,command});
      if(command.kind===OWNER_REQUEST_KIND&&ownerRequestReview)return projectOwnerRequest({reviewed:ownerRequestReview,world,command});
      if(command.kind===OWNER_PALACE_KIND&&ownerPalaceReview)return projectOwnerPalace({reviewed:ownerPalaceReview,world,command});
      if(command.kind===OWNER_PROFILE_KIND&&profileReview)return projectOwnerProfile({reviewed:profileReview,world,command});
      if(command.kind==='sweep-shop'&&sweepReview){
        ownKeysExact(command,['shopId','requestedHours'],['observedAtSeconds']);
        return projectOriginalSweep({reviewed:sweepReview,world,command});
      }
      if(command.kind==='discard-item'){
        ownKeysExact(command,['shopId','itemId','count'],reviewedDiscard?['observedAtSeconds']:[]);
        integer(command.shopId,'shopId',1);
        integer(command.itemId,'itemId',1);
        integer(command.count,'count',1);
        if(reviewedDiscard)return projectOriginalDiscard({reviewed:reviewedDiscard,world,command});
        const idx=world.shops.findIndex(s=>s.id===command.shopId);
        if(idx<0)bad('unknown shop');
        const shop=world.shops[idx];
        const item=model.items.find(x=>x.id===command.itemId);
        if(shop.status!==1||!item||item.flagRaw.split('|').includes('notrash')||
          !Number.isSafeInteger(shop.item?.[command.itemId-1])||
          shop.item[command.itemId-1]<command.count)
          bad('source discard not permitted or stock insufficient');
        // Source item-detail.cgi permits discard unless the t/notrash flag
        // is present; original player screen specifies NO action-time cost.
        // Do not mutate price, wholesale, money, time or showcase locations.
        const next={...shop,item:[...shop.item]};
        next.item[command.itemId-1]-=command.count;
        const shops=[...world.shops];shops[idx]=next;
        return {shops,receipt:{
          action:'discard-item',shopId:shop.id,
          itemId:command.itemId,discardedCount:command.count,
          stockAfter:next.item[command.itemId-1],
          timeSpentSeconds:0,
          source:'original item-detail discard gate; bounded local no-time discard',
        }};
      }
      if(command.kind==='edit-showcase'){
        ownKeysExact(command,['shopId','shelf','itemId'],
          ['per','priceOverride','observedAtSeconds']);
        integer(command.shopId,'shopId',1);
        integer(command.shelf,'shelf');
        integer(command.itemId,'itemId');
        const idx=world.shops.findIndex(s=>s.id===command.shopId);
        if(idx<0)bad('unknown shop');
        const before=world.shops[idx],multi=world.shops.length>1;
        let now=world.nowSeconds;
        if(multi){
          if(!registrationReview||!reviewedVoucher||!enableReviewedCrossPeriod||!isReviewedMultiShowcaseCommand(command)||
             command.expectedRevision!==world.revision||world.events!==null||!isOrdinaryEventState(world.period?.eventState??null)||
             selectOriginalOwnerReadShop({world,ownerId:command.shopId})!==before||
             !Number.isSafeInteger(before.lastlogin)||command.observedAtSeconds<before.lastlogin)bad('independent multi-owner showcase scope');
          now=originalOwnerReadNow({world,shop:before,observedAtSeconds:command.observedAtSeconds});
        }else if(Object.hasOwn(command,'observedAtSeconds'))bad('single-owner showcase clock');
        const edited=editShowcase(model,before,{
          now,shelf:command.shelf,
          itemId:command.itemId,per:command.per,
          priceOverride:command.priceOverride,
        });
        const shops=[...world.shops];
        shops[idx]=multi?{...edited,lastlogin:now}:edited;
        return {
          shops,
          receipt:{
            action:'edit-showcase',shopId:edited.id,
            shelf:command.shelf,displayedItemId:edited.showcase[command.shelf],
            unitPrice:edited.price[command.shelf],
            timeAfterSeconds:edited.time,
            source:'fixed Core sc-s.cgi + reviewed Standard Street item projection',
          },
        };
      }
      bad('unreviewed Standard Street action '+command.kind);
    },
  });
  // Read projections share the authoritative Registry; no change to command application.
  const withDetails=reviewedBuyDetail?Object.freeze({...base,
    quoteMarketOffer(world,itemId,scope={}){return addBuyDetail(base.quoteMarketOffer(world,itemId,scope),buyDetailItems(world,scope.ownerId??null));},
    listMarketOffers(world,scope={}){
      const offers=base.listMarketOffers(world,scope);
      if(!offers.length)return offers;
      const items=buyDetailItems(world,scope.ownerId??null);
      return items?Object.freeze(offers.map(offer=>addBuyDetail(offer,items))):offers;
    },
  }):base;
  return enableReviewedNormalTime?attachR4ReviewedTimeController({street:withDetails,sources:r4Sources,reviewedDataRead:ordinaryEventReview,enableReviewedCrossPeriod,enableReviewedStableSourceTime,wisSources,localFileSources,requestSources,streetKit}):withDetails;
}
