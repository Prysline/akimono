import {reviewR4CloseArchiveHash} from '../src/original-r4-close-archive-hash.mjs';
import {reviewR4CloseShopArchiveSource,projectR4CloseShopArchiveGeneration} from '../src/original-r4-close-shop-archive-file.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {reviewNormalCommerceItems} from '../src/reviewed-normal-commerce-items.mjs';
import {createStandardStreetModule} from '../src/standard-street-module.mjs';
import {createPeriodMemoryWorld,createMemoryWorldAdapter,
  executeMemoryCommand,applyGameCommand,createSourceReviewedMemoryWorldAdapter} from '../src/game-core-contract.mjs';
import {reviewOriginalPeriodBootstrap,createOriginalPeriodSeed}
  from '../src/original-period-world-seed.mjs';
import {projectB41Sale,projectP3PreEventTurn} from '../src/original-b41-playable-sale.mjs';

import {reviewR4SortedPreEvent,projectR4SortedInventoryPreEventTurn} from '../src/original-r4-sorted-pre-event.mjs';
import {reviewR4PreEventItemOverlay,projectR4PreEventItemOverlay,projectR4CommerceReadItems} from '../src/original-r4-pre-event-item-overlay.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const locations=[
 ['itemDsl','custom/inc-item-data.cgi'],
 ['rebelDsl','custom/inc-rebel-data.cgi'],
 ['originalAdminInitSource','modern/tests/original-perl/core-inc-admin-func.cgi'],
 ['originalDataReadSource','modern/tests/original-perl/inc-func.cgi'],
 ['originalDataWriteSource','modern/tests/original-perl/write.cgi'],
 ['originalTurnSource','modern/tests/original-perl/inc-turn.cgi'],
 ['originalWholeSource','modern/tests/original-perl/whole.cgi'],
 ['originalConfigSource','_config.cgi'],
 ['originalCompilerSource','modern/tests/original-perl/inc-makeitem.cgi'],
 ['originalBuySource','modern/tests/original-perl/buy-s.cgi'],
 ['originalBuyItemSource','modern/tests/original-perl/item.cgi'],
 ['originalBuyCalcSource','modern/tests/original-perl/calc.cgi'],
 ['originalMarketSource','modern/tests/original-perl/market.cgi'],
 ['originalItemSource','modern/tests/original-perl/item.cgi'],
 ['originalDetailSource','modern/tests/original-perl/core-detail.cgi'],
 ['originalPeriodSource','modern/tests/original-perl/period.cgi'],
 ['originalUseSource','modern/tests/original-perl/use.cgi'],
 ['originalItemHelperSource','modern/tests/original-perl/core-inc-item.cgi'],
];
const source=Object.fromEntries(await Promise.all(locations.map(
 async ([k,p])=>[k,await readFile(path.join(root,p),'utf8')])));
const street=createStandardStreetModule(source);
const reviewedR4=reviewR4SortedPreEvent({turnSource:source.originalTurnSource,detailSource:source.originalDetailSource,readSource:source.originalDataReadSource});
const reviewedDataRead=reviewR4PreEventItemOverlay({itemDsl:source.itemDsl,rebelDsl:source.rebelDsl,compilerSource:source.originalCompilerSource,turnSource:source.originalTurnSource,readSource:source.originalDataReadSource});

function fresh(fullMarket=false,seedPlus=true){
  const period=createOriginalPeriodSeed(reviewOriginalPeriodBootstrap({
    periodSource:source.originalPeriodSource,
    adminSource:source.originalAdminInitSource,
    readSource:source.originalDataReadSource,
    writeSource:source.originalDataWriteSource,
    reviewedB41:street.reviewedB41,
  }));
  const repository=createMemoryWorldAdapter(createPeriodMemoryWorld({
    worldId:'p3-real-source',streetId:'standard-street',nowSeconds:1000000,period,
  }));
  const command=(kind,fields={},samples=null)=>{
    const world=repository.read();
    const base={kind,expectedRevision:world.revision,...fields};
    let request=base;
    if(samples!==null){
      let found=false;
      for(let n=0;n<=samples.length;n++){
        const candidate={...base,...(n?{randomDraws:samples.slice(0,n)}:{})};
        if(applyGameCommand({world,streetModule:street,command:candidate}).ok){
          request=candidate;found=true;break;
        }
      }
      assert.ok(found,'source draw prefix for '+kind+' '+JSON.stringify(fields));
    }
    const result=executeMemoryCommand({repository,streetModule:street,command:request});
    assert.equal(result.ok,true,JSON.stringify(result.details));
    return result;
  };
  command('initialize-source-market');
  command('open-shop',{shopId:1,ownerName:'來源工匠',shopName:'來源鍛造店'});
  if(seedPlus)command('reviewed-sparse-all-plus',{timespanSeconds:3600},Array(118).fill(0));
  if(fullMarket){
    const offer=street.quoteMarketOffer(repository.read(),10);
    assert.ok(offer.canBuy);
    command('market-buy',{shopId:1,itemId:10,requestedCount:1,
      marketShelf:offer.shelf,expectedPrice:offer.price});
  }
  return {repository,command};
}
function args(world,minutes,randomDraws,scope=street){
  return {world,shopId:world.shops[0].id,minutes,randomDraws,reviewed:scope.reviewedB41,
    reviewedAllPlus:scope.reviewedAllPlus,compiled:scope.reviewedGiftMapUse,
    reviewedB59Iron:scope.reviewedB59Iron,reviewedB60Happy:scope.reviewedB60Happy,
    reviewedB61Sword:scope.reviewedB61Sword,reviewedB62Map:scope.reviewedB62Map,
    reviewedB63Map:scope.reviewedB63Map,reviewedNayuta:scope.reviewedNayuta};
}
function compare(world,minutes,draws=Array(121).fill(0),scope=street,sortReview=reviewedR4){
  const prior=JSON.stringify(world);
  const perl=JSON.parse(execFileSync('perl',['original-r4-p3-pre-event-overlay-probe.pl'],{
    cwd:path.join(root,'modern/tests/original-perl'),encoding:'utf8',
    input:JSON.stringify({shop:world.shops[0],csv:world.market.originalWholesaleCsv,
      span:minutes*60,draws,events:world.period.eventState}),
  }));
  const result=projectR4SortedInventoryPreEventTurn({...args(world,minutes,perl.consumed,scope),reviewedR4:sortReview,reviewedDataRead,activeOrder:perl.activeOrder});
  const overlay=projectR4PreEventItemOverlay({reviewed:reviewedDataRead,world,activeOrder:perl.activeOrder,saleReview:scope.reviewedB41,plusReview:scope.reviewedAllPlus});
  assert.deepEqual(overlay.plusSeconds,perl.plus);
  assert.equal(result.committable,false);assert.equal(result.receipt.originalSortApplied,true);
  assert.equal(JSON.stringify(world),prior,'pure stage cannot mutate input');
  assert.equal(Object.hasOwn(result,'period'),false,'no EVENT successor claimed');
  assert.equal(Object.hasOwn(result,'revision'),false,'not a committed WorldState');
  assert.equal(result.nowSeconds,world.nowSeconds+minutes*60);
  const shop=result.shops[0];
  for(const key of ['money','rank','temprank','trush','saletoday','taxtoday','paytoday','time','point'])
    assert.equal(shop[key]??0,perl.shop[key]??0,key);
  assert.ok(Math.abs(shop.costtoday-perl.shop.costtoday)<1e-8);
  for(const key of ['item','itemtoday','exp','job'])
    assert.deepEqual(shop[key]??{},perl.shop[key]??{},key);
  assert.equal(shop._sale_count_,undefined);
  assert.deepEqual(result.market.wholesale,perl.wholesale);
  assert.deepEqual(result.market.sparseWrittenSlots,perl.defined);
  assert.equal(result.market.originalWholesaleCsv,perl.csv);
  assert.equal(result.receipt.totalDraws,perl.used);
  return result;
}

test('R4 common P3 inventory stage handles all P3 source costs and source sale/callback after old EVENT overlay; not acquisition evidence',()=>{
  const {repository}=fresh(true),world=structuredClone(repository.read()),shop=world.shops[0];
  for(const id of Object.keys(street.reviewedB41.p3TurnItems.costs).map(Number))shop.item[id-1]=1;
  shop.item[78]=2;shop.exp={'9':180,'20':600,'21':400,'22':200,'23':700,'25':100,'37':250,'66':500};shop.job='cow';
  const rules=street.reviewedB41.p3TurnItems.rules;
  const groups=new Set(),events={};
  for(const e of reviewedDataRead.catalog.compiled){
    if(!reviewedDataRead.params.rules[e.code].length&&e.code!=='happy')continue;
    if(groups.has(e.group))continue;
    groups.add(e.group);events[e.code]=world.nowSeconds+100000;
  }
  for(const id of [0,25,26,30,31,32,33,34,35,36,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,67,68,69,70]){
    const candidate=structuredClone(world);candidate.period.eventState={...events};
    candidate.shops[0].showcase=[id];candidate.shops[0].price=[id?rules[id].unitPrice:0];
    const result=compare(candidate,1);
    if(id===70)assert.equal(result.receipt.itemCallbackStage.itemTurnAffectedShops,1);
    if([41,47,58,67,70].includes(id)){
      candidate.shops[0].price=[Math.trunc(rules[id].unitPrice/2)];
      const sold=compare(candidate,60,[999999,...Array(120).fill(0)]);
      assert.equal(sold.receipt.naturalSaleCount,1);
      if(id===70)assert.equal(sold.receipt.itemCallbackStage.itemTurnAffectedShops,0);
    }
  }
});
test('R4 each of the nine compiled active ITEM overlays is consumed by actual source pre-EVENT stage, expiry does not remove it early',()=>{
  const {repository}=fresh(true),world=structuredClone(repository.read());
  for(const e of reviewedDataRead.catalog.compiled.filter(e=>reviewedDataRead.params.rules[e.code].length)){
    const candidate=structuredClone(world);
    candidate.period.eventState={[e.code]:world.nowSeconds+1};
    const id=reviewedDataRead.params.rules[e.code].find(r=>Object.hasOwn(street.reviewedB41.p3TurnItems.rules,r.itemId))?.itemId;
    if(id){
      candidate.shops[0].item[id-1]=3;
      candidate.shops[0].showcase=[id];candidate.shops[0].price=[street.reviewedB41.p3TurnItems.rules[id].unitPrice];
    }
    compare(candidate,60,Array(121).fill(500000));
  }
});
test('R4 actual legal market buy/open source state works and legacy P3/R3 guards remain distinct',()=>{
  const {repository}=fresh(true),world=repository.read();
  const pre=compare(world,1),samples=Array(121).fill(0);
  assert.equal(pre.nowSeconds,world.nowSeconds+60);assert.deepEqual(repository.read(),world);
  for(const state of [null,{rebel:1000001},{guildbattle:1000001},{madeup:1000001}]){
    const w=structuredClone(world);w.period.eventState=state;
    assert.throws(()=>projectR4SortedInventoryPreEventTurn({...args(w,1,samples),reviewedR4,reviewedDataRead,activeOrder:Object.keys(state??{})}),/EVENT/);
  }
  const w=structuredClone(world);w.period.eventState={'ken-sale':1000001};
  assert.throws(()=>projectR4SortedInventoryPreEventTurn({...args(w,1,samples),reviewedR4,reviewedDataRead,activeOrder:[]}),/EVENT order/);
  assert.throws(()=>projectP3PreEventTurn(args(w,1,samples)),/EVENT/);
  const bad=structuredClone(world);bad.shops[0].exp={'20':1001};
  assert.throws(()=>projectR4SortedInventoryPreEventTurn({...args(bad,1,samples),reviewedR4,reviewedDataRead,activeOrder:[]}),/LIMIT_EXP/);
  const crossing=structuredClone(world);crossing.nowSeconds=1025980;
  assert.throws(()=>projectR4SortedInventoryPreEventTurn({...args(crossing,1,samples),reviewedR4,reviewedDataRead,activeOrder:[]}),/period settlement/);
});


// Candidate composition: no HTTP/CAS/persistence authority. Source oracle
// receives only the exact sampled tape from the server-owned policy.
import {reviewR4HashPolicy} from '../src/original-r4-perl-hash-replay.mjs';
import {reviewOriginalR4DeclarativeEventCycle} from '../src/original-r4-declarative-event-cycle.mjs';
import {reviewOriginalR4MultiEventFixture} from '../src/original-r4-multi-event-order-fixture.mjs';
import {projectR4NormalTurnCandidate} from '../src/original-r4-normal-turn-candidate.mjs';
const hashReview=reviewR4HashPolicy({
  itemDsl:source.itemDsl,rebelDsl:source.rebelDsl,compilerSource:source.originalCompilerSource,
  turnSource:source.originalTurnSource,readSource:source.originalDataReadSource,writeSource:source.originalDataWriteSource});
const seven=reviewOriginalR4DeclarativeEventCycle({
  compiledCatalog:street.reviewedEventCatalog,reviewedParams:reviewedDataRead.params,
  itemDsl:source.itemDsl,turnSource:source.originalTurnSource,readSource:source.originalDataReadSource});
const eventReview=reviewOriginalR4MultiEventFixture({
  compiledCatalog:street.reviewedEventCatalog,reviewedSeven:seven,turnSource:source.originalTurnSource,
  readSource:source.originalDataReadSource,reviewedSupportCallbacks:street.reviewedSupportEventCallbacks,
  reviewedInstantCallbacks:street.reviewedInstantEventCallbacks,reviewedLotoCallbacks:street.reviewedLoto,
  reviewedHappyEvent:street.reviewedB60Happy,reviewedIronEvent:street.reviewedB59Iron,
  reviewedSwordEvent:street.reviewedB61Sword});
const project=(world,minutes)=>projectR4NormalTurnCandidate({world,minutes,street,reviewedR4,reviewedDataRead,reviewedHash:hashReview,reviewedEvents:eventReview});
const wire=state=>Object.entries(state).flat().join(',');
function compareNormal(world,minutes,projector=project,spanSeconds=minutes*60){
  const candidate=projector(world,minutes),e=candidate.evidence;
  const env={...process.env,PERL_HASH_SEED:e.seed,PERL_PERTURB_KEYS:'0'};
  const run=(script,input,argv=[])=>JSON.parse(execFileSync('perl',[script,...argv],{
    cwd:path.join(root,'modern/tests/original-perl'),encoding:'utf8',env,input:JSON.stringify(input)
  }));
  const pre=run('original-r4-p3-pre-event-overlay-probe.pl',{
    shop:world.shops[0],csv:world.market.originalWholesaleCsv,span:spanSeconds,
    draws:e.preEventDraws,events:world.period.eventState,eventWire:wire(world.period.eventState)});
  assert.deepEqual(pre.activeOrder,e.activeOrder);
  assert.equal(pre.used,e.preEventDraws.length);
  assert.deepEqual(candidate.market.wholesale,pre.wholesale);
  assert.equal(candidate.market.originalWholesaleCsv,pre.csv);
  const after=run('original-r4-mixed-support-gate-probe.pl',{
    shop:pre.shop,eventWire:wire(world.period.eventState),startSeconds:world.nowSeconds,
    spanSeconds,samples:e.eventSamples},['--normal-turn']);
  assert.deepEqual(after.activeOrder,e.activeOrder);
  assert.deepEqual(after.eventOrder,e.eventOrder);
  assert.deepEqual(after.nowOrder,e.nowOrder);
  assert.deepEqual(after.ranges,e.eventDrawRanges);
  assert.deepEqual(after.logs,e.logs);
  assert.equal(wire(candidate.period.eventState),after.eventWire);
  assert.deepEqual(candidate.period.eventState,after.eventState);
  for(const [key,value] of Object.entries(candidate.shops[0])){
    if(key==='costtoday'){assert.ok(Math.abs(value-after.shop[key])<1e-8);continue;}
    if(key==='exp'&&value===undefined)continue;
    assert.deepEqual(value,after.shop[key],key);
  }
  assert.equal(candidate.committable,false);
  assert.deepEqual(candidate,projector(world,minutes),'same world/command is restart replayable');
  return candidate;
}
test('R4 normal turn candidate shares one deterministic trace and actual Perl pre-EVENT and EVENT successor across source world',()=>{
  const {repository}=fresh(true);let world=structuredClone(repository.read());
  const initial=structuredClone(world);
  const first=compareNormal(world,1);
  assert.deepEqual(world,initial);
  world={...world,shops:first.shops,market:first.market,period:first.period,nowSeconds:first.nowSeconds,revision:world.revision+1};
  compareNormal(world,60);
  assert.throws(()=>project({...world,nowSeconds:1025980},1),/period settlement/);
  assert.throws(()=>project({...world,period:{...world.period,eventState:null}},1),/known/);
});
test('R4 candidate executes normal EVENT callbacks on reviewed P3-shaped stock, not initial-only B55 inventory',()=>{
  const {repository}=fresh(true);let world=structuredClone(repository.read());
  const shop=world.shops[0];shop.item[46]=40;shop.item[10]=10;shop.item[17]=1;shop.item[19]=1;
  shop.exp={'20':200,'37':300};shop.job='tool';
  shop.showcase=[47];shop.price=[street.reviewedB41.p3TurnItems.rules[47].unitPrice];
  // Deterministic source-seed coverage, not an acquisition or player command.
  // Active happy and ore expire or persist while every normal gate is run.
  world.period.eventState={'happy':1000001,'plusup-tetu':1007200};
  const actual=compareNormal(world,60);
  assert.equal(actual.shops[0].job,'tool');
  assert.deepEqual(actual.shops[0].exp,shop.exp);
});

test('R4 reviewed normal-time opt-in uses exact GameCore CAS replay, not a fixture or editable clock',()=>{
  const reviewedStreet=createStandardStreetModule({...source,enableReviewedNormalTime:true});
  const period=createOriginalPeriodSeed(reviewOriginalPeriodBootstrap({
    periodSource:source.originalPeriodSource,adminSource:source.originalAdminInitSource,
    readSource:source.originalDataReadSource,writeSource:source.originalDataWriteSource,reviewedB41:reviewedStreet.reviewedB41}));
  const repository=createSourceReviewedMemoryWorldAdapter({
    initialWorld:createPeriodMemoryWorld({worldId:'r4-normal-legal',streetId:'standard-street',nowSeconds:1000000,period}),
    streetModule:reviewedStreet});
  const commit=(kind,args={})=>{
    const result=executeMemoryCommand({repository,streetModule:reviewedStreet,command:{kind,expectedRevision:repository.read().revision,...args}});
    assert.equal(result.ok,true,JSON.stringify(result.details));return result;
  };
  commit('initialize-source-market');
  commit('open-shop',{shopId:1,ownerName:'合法店主',shopName:'合法商店'});
  const before=repository.read();
  const time=commit('advance-reviewed-world-time',{minutes:60});
  assert.equal(time.world.nowSeconds,before.nowSeconds+3600);
  assert.equal(time.world.revision,before.revision+1);
  assert.notEqual(time.world.period.eventState,null);
  assert.equal(time.details.sourceTrace.eventOrder.length,17);
  assert.equal(time.details.sourceTrace.eventSamples.length,time.details.sourceTrace.eventDrawRanges.length);
  const current=repository.read();
  const next=applyGameCommand({world:current,streetModule:reviewedStreet,
    command:{kind:'advance-reviewed-world-time',expectedRevision:current.revision,minutes:1}});
  assert.equal(next.ok,true,JSON.stringify(next.details));
  const forged=structuredClone(next.world);forged.shops[0].money++;
  assert.equal(repository.compareAndSwap({expectedRevision:current.revision,nextWorld:forged,advanceSeconds:60,
    command:{kind:'advance-reviewed-world-time',expectedRevision:current.revision,minutes:1}}).ok,false);
  assert.equal(repository.compareAndSwap({expectedRevision:current.revision,nextWorld:next.world,advanceSeconds:60}).ok,false);
  assert.deepEqual(repository.read(),current);
  for(const fields of [{randomDraws:[0]},{nowSeconds:1001000},{eventState:{}},{minutes:0}]){
    assert.equal(executeMemoryCommand({repository,streetModule:reviewedStreet,
      command:{kind:'advance-reviewed-world-time',expectedRevision:current.revision,minutes:1,...fields}}).ok,false);
  }
  assert.deepEqual(repository.read(),current);
  assert.equal(executeMemoryCommand({repository,streetModule:reviewedStreet,
    command:{kind:'advance-reviewed-world-time',expectedRevision:current.revision-1,minutes:1}}).code,'REVISION_CONFLICT');
  assert.equal(executeMemoryCommand({repository,streetModule:reviewedStreet,
    command:{kind:'advance-source-time',expectedRevision:current.revision,shopId:1,minutes:1,randomDraws:[]}}).ok,false);
  assert.equal(repository.compareAndSwap({expectedRevision:current.revision,nextWorld:{...current,revision:current.revision+1,nowSeconds:current.nowSeconds+60},advanceSeconds:60}).ok,false);
  const gift=commit('use-item',{shopId:1,itemId:79,useId:0,requestedCount:1});
  assert.equal(gift.world.nowSeconds,current.nowSeconds);
  assert.ok(gift.world.shops[0].item[78]<current.shops[0].item[78]);
  const continued=commit('advance-reviewed-world-time',{minutes:60});
  assert.equal(continued.world.nowSeconds,gift.world.nowSeconds+3600);
  assert.equal(continued.world.shops[0].time,gift.world.shops[0].time);
});

 
// Source-only boundary composition: actual frozen period prefix executes
// between SortDT and PLUS, with one uninterrupted source draw tape.
// No runtime commit, EVENT successor or disk effects are claimed here.
import {projectR4BoundaryPreEventCandidate,projectR4ResidualPreEventCandidate} from '../src/original-b41-playable-sale.mjs';
import {reviewOriginalSoloPeriodPhaseChain} from '../src/original-period-solo-chain.mjs';
import {loadStandardStreetModel} from '../src/standard-street-model.mjs';
const boundarySources={
  periodSource:source.originalPeriodSource,configSource:source.originalConfigSource,
  itemDsl:source.itemDsl,model:loadStandardStreetModel(source.itemDsl,source.rebelDsl),
  compilerSource:source.originalCompilerSource,originalAddItemSource:source.originalUseSource,
  detailSource:source.originalDetailSource,readSource:source.originalDataReadSource,
  adminSource:source.originalAdminInitSource,
  bootstrapMeta:'500000,100,,0,0:0:0:0:5001:0:5001:0:0:2000:0',
  compiledLimits:street.reviewedGiftMapUse.limits.map(x=>x.limit),
  includeReviewedDignity:true,includeReviewedShopExpiry:true,
};
const reviewedBoundaryPeriod=reviewOriginalSoloPeriodPhaseChain(boundarySources);
const reviewedTaxPeriod=reviewOriginalSoloPeriodPhaseChain({...boundarySources,includeReviewedSaleTax:true});
test('R4 source boundary prefix runs settlement before dynamic-population PLUS with exact residual seconds',()=>{
  for(const [start,minutes,span,active,dignity] of [
    [1025940,1,60,{},0],
    [1025980,1,20,{'plusup-tetu':1030000},12],
  ]){
    const {repository}=fresh(true),world=structuredClone(repository.read());
    world.nowSeconds=start;world.period.eventState=active;
    // Original play wire materializes an empty blocklogin column; the
    // modern initial shop projection has not yet acquired that field.
    // Explicit source fixture only, not a live-history acquisition proof.
    world.shops[0].blocklogin='';
    world.shops[0].dignity=dignity;
    const before=JSON.stringify(world);
    const draws=Array.from({length:125},(_,i)=>(i*7919+170000)%1000000);
    const oracle=JSON.parse(execFileSync('perl',['original-r4-p3-pre-event-overlay-probe.pl'],{
      cwd:path.join(root,'modern/tests/original-perl'),encoding:'utf8',
      input:JSON.stringify({shop:world.shops[0],csv:world.market.originalWholesaleCsv,
        span,draws,events:active,settlement:{town:world.period.town,
          dtPeople:world.period.dtPeople,commandNowSeconds:start+minutes*60}}),
    }));
    const input={...args(world,minutes,oracle.consumed),reviewedPeriod:reviewedBoundaryPeriod,
      r4ReviewedSort:reviewedR4.sort,r4DataRead:{reviewed:reviewedDataRead,activeOrder:oracle.activeOrder}};
    const got=projectR4BoundaryPreEventCandidate(input);
    assert.equal(got.committable,false);assert.equal(got.worldStateWritten,false);
    assert.equal(got.nowSeconds,1026000);assert.equal(got.plan.nowAfter,start+minutes*60);
    assert.equal(got.plan.effectiveSlices[0].timespanSeconds,span);
    assert.equal(got.receipt.periodDraws,dignity?4:3);
    assert.equal(got.receipt.totalDraws,oracle.used);
    assert.equal(got.receipt.plusPopulation,oracle.dtPeople);
    assert.notEqual(oracle.dtPeople,world.period.dtPeople);
    assert.deepEqual(got.settlement.town,oracle.town);
    assert.deepEqual(got.market.wholesale,oracle.wholesale);
    assert.equal(got.market.originalWholesaleCsv,oracle.csv);
    for(const [key,value] of Object.entries(got.shops[0])){
      if(key==='costtoday'){assert.ok(Math.abs(value-oracle.shop[key])<1e-8);continue;}
      assert.deepEqual(value,oracle.shop[key],key);
    }
    assert.equal(JSON.stringify(world),before);
    assert.throws(()=>projectR4BoundaryPreEventCandidate({...input,randomDraws:oracle.consumed.slice(0,-1)}),/missing/);
    assert.throws(()=>projectR4SortedInventoryPreEventTurn({...args(world,minutes,draws.slice(0,121)),reviewedR4,reviewedDataRead,activeOrder:oracle.activeOrder}),/period settlement/);
  }
});

import {projectR4CrossPeriodCandidate,continueR4CrossPeriodCandidate} from '../src/original-r4-cross-period-candidate.mjs';
test('R4 candidate preserves original DataRead overlay and native EVENT hash across both boundary slices',()=>{
  const {repository}=fresh(true),world=structuredClone(repository.read());
  world.nowSeconds=1025980;
  world.period.eventState={'plusup-tetu':1025990,'happy':1030000};
  world.shops[0].blocklogin='';world.shops[0].dignity=0;
  const before=JSON.stringify(world);
  const result=projectR4CrossPeriodCandidate({world,minutes:1,street,reviewedR4,reviewedDataRead,
    reviewedHash:hashReview,reviewedEvents:eventReview,reviewedPeriod:reviewedBoundaryPeriod});
  assert.equal(result.committable,false);assert.equal(result.worldStateWritten,false);
  assert.equal(result.nowSeconds,1026040);
  assert.equal(result.period.settledCount,1);assert.equal(result.period.lastSettledBoundarySeconds,1026000);
  assert.deepEqual(result.evidence.slices.map(s=>[s.dateupdate,s.spanSeconds]),[[1,20],[0,40]]);
  assert.equal(result.evidence.plusSeconds[4],720);
  const env={...process.env,PERL_HASH_SEED:result.evidence.seed,PERL_PERTURB_KEYS:'0'};
  const run=(script,input,argv=[])=>JSON.parse(execFileSync('perl',[script,...argv],{
    cwd:path.join(root,'modern/tests/original-perl'),encoding:'utf8',env,input:JSON.stringify(input)
  }));
  const wire=Object.entries(world.period.eventState).flat().join(',');
  const e=result.evidence.slices;
  const actual=run('original-r4-mixed-support-gate-probe.pl',{
    eventWire:wire,startSeconds:world.nowSeconds,shop:world.shops[0],
    csv:world.market.originalWholesaleCsv,
    settlement:{town:world.period.town,dtPeople:world.period.dtPeople,commandNowSeconds:result.nowSeconds},
    slices:e.map(s=>({spanSeconds:s.spanSeconds,dateupdate:s.dateupdate})),
    samples:e.flatMap(s=>[...s.preEventDraws,...s.eventSamples]),
  },['--cross-period-turn']);
  assert.equal(actual.nowSeconds,result.nowSeconds);
  assert.deepEqual(actual.dataReadOrder,result.evidence.dataReadOrder);
  const events=actual.slices;
  for(const [i,s] of e.entries()){
    const pre=events[i].preEvent;
    assert.equal(pre.preEventDrawCount,s.preEventDraws.length);
    assert.deepEqual(pre.wholesale,s.preEvent.market.wholesale);
    assert.equal(pre.csv,s.preEvent.market.originalWholesaleCsv);
    assert.deepEqual(pre.plus,result.evidence.plusSeconds);
    assert.equal(pre.dtPeople,result.period.dtPeople);
    assert.deepEqual(pre.town,result.period.town);
    for(const [key,value] of Object.entries(s.preEvent.shops[0])){
      if(key==='costtoday'){assert.ok(Math.abs(value-pre.shop[key])<1e-8);continue;}
      assert.deepEqual(value,pre.shop[key],key+' pre-EVENT slice '+i);
    }
  }
  for(const [i,s] of e.entries()){
    assert.deepEqual(events[i].activeOrder,s.activeOrder);
    assert.deepEqual(events[i].eventOrder,s.eventOrder);
    assert.deepEqual(events[i].nowOrder,s.nowOrder);
    assert.deepEqual(events[i].eventState,s.eventState);
    assert.deepEqual(events[i].ranges,s.eventDrawRanges);
    assert.deepEqual(events[i].logs,s.eventLogs);
    for(const [key,value] of Object.entries(s.shop)){
      if(key==='costtoday'){assert.ok(Math.abs(value-events[i].shop[key])<1e-8);continue;}
      assert.deepEqual(value,events[i].shop[key],key);
    }
  }
  // The original DataRead overlay remains in effect AFTER the ore event
  // expires in slice 1. Residual natural sale and PLUS see the new people.
  const residual=run('original-r4-p3-pre-event-overlay-probe.pl',{
    shop:e[0].shop,csv:e[0].preEvent.market.originalWholesaleCsv,
    span:e[1].spanSeconds,draws:e[1].preEventDraws,eventWire:wire,
    dtPeople:result.period.dtPeople});
  assert.equal(residual.plus[4],720);
  assert.deepEqual(e[1].preEvent.market.wholesale,residual.wholesale);
  assert.equal(e[1].preEvent.market.originalWholesaleCsv,residual.csv);
  assert.equal(e[1].preEvent.receipt.totalDraws,residual.used);
  for(const [key,value] of Object.entries(e[1].preEvent.shops[0])){
    if(key==='costtoday'){assert.ok(Math.abs(value-residual.shop[key])<1e-8);continue;}
    assert.deepEqual(value,residual.shop[key],key);
  }
  assert.equal(JSON.stringify(world),before);
  assert.equal(e[0].eventDrawRanges.includes(0),true,'subminute happy consumes one source rand(0)');
  assert.equal(execFileSync('perl',['-e','print int(rand(0))'],{encoding:'utf8'}),'0');
  assert.deepEqual(result,projectR4CrossPeriodCandidate({world,minutes:1,street,reviewedR4,reviewedDataRead,
    reviewedHash:hashReview,reviewedEvents:eventReview,reviewedPeriod:reviewedBoundaryPeriod}));
  // A new command reloads the final EVENT wire, not the expired overlay.
  const next=continueR4CrossPeriodCandidate({previous:result,minutes:1});
  assert.equal(next.nowSeconds,result.nowSeconds+60);
  assert.equal(next.period.settledCount,1);
  assert.equal(next.period.dtPeople,result.period.dtPeople);
  assert.deepEqual(next.period.town,result.period.town);
  const n=next.evidence.slices[0];
  assert.equal(n.dateupdate,0);
  assert.equal(n.preEvent.receipt.plusPopulation,result.period.dtPeople);
  const restarted=JSON.parse(execFileSync('perl',['original-r4-mixed-support-gate-probe.pl','--cross-period-turn'],{
    cwd:path.join(root,'modern/tests/original-perl'),encoding:'utf8',
    env:{...process.env,PERL_HASH_SEED:next.evidence.seed,PERL_PERTURB_KEYS:'0'},
    input:JSON.stringify({postSettlement:true,eventWire:Object.entries(result.period.eventState).flat().join(','),
      startSeconds:result.nowSeconds,shop:result.shops[0],csv:result.market.originalWholesaleCsv,
      settlement:{town:result.period.town,dtPeople:result.period.dtPeople,commandNowSeconds:next.nowSeconds},
      slices:[{spanSeconds:60,dateupdate:0}],samples:[...n.preEventDraws,...n.eventSamples]})
  })).slices[0];
  assert.deepEqual(restarted.preEvent.wholesale,next.market.wholesale);
  assert.equal(restarted.preEvent.csv,next.market.originalWholesaleCsv);
  assert.deepEqual(restarted.eventState,next.period.eventState);
  assert.deepEqual(restarted.ranges,n.eventDrawRanges);
  for(const [key,value] of Object.entries(next.shops[0])){
    if(key==='costtoday'){assert.ok(Math.abs(value-restarted.shop[key])<1e-8);continue;}
    assert.deepEqual(value,restarted.shop[key],key);
  }
  assert.throws(()=>continueR4CrossPeriodCandidate({previous:structuredClone(result),minutes:1}),/lineage/);
  assert.throws(()=>project({...world,period:result.period,shops:result.shops,market:result.market,nowSeconds:result.nowSeconds},1),/known/);
  const expected=structuredClone(next);
  result.shops[0]={...result.shops[0],money:result.shops[0].money+12345};
  assert.deepEqual(continueR4CrossPeriodCandidate({previous:result,minutes:1}),expected,'public candidate mutation cannot alter private lineage');
});


test('R4 boundary source tax history becomes exact town income before PLUS, without weakening the old zero-tax scope',()=>{
  const {repository}=fresh(true),world=structuredClone(repository.read());
  world.nowSeconds=1025940;
  // Source ledger fixture, not a claim that this sum was acquired by HTTP.
  world.shops[0].blocklogin='';world.shops[0].dignity=0;world.shops[0].taxtoday=321;
  world.shops[0].saletoday=1000;
  const before=JSON.stringify(world);
  const draws=Array.from({length:125},(_,i)=>(i*7919+170000)%1000000);
  const oracle=JSON.parse(execFileSync('perl',['original-r4-p3-pre-event-overlay-probe.pl'],{
    cwd:path.join(root,'modern/tests/original-perl'),encoding:'utf8',
    input:JSON.stringify({shop:world.shops[0],csv:world.market.originalWholesaleCsv,
      span:60,draws,events:{},settlement:{town:world.period.town,
        dtPeople:world.period.dtPeople,commandNowSeconds:1026000}}),
  }));
  const input={...args(world,1,oracle.consumed),reviewedPeriod:reviewedTaxPeriod,
    r4ReviewedSort:reviewedR4.sort,r4DataRead:{reviewed:reviewedDataRead,activeOrder:oracle.activeOrder}};
  const got=projectR4BoundaryPreEventCandidate(input);
  assert.equal(got.committable,false);
  assert.equal(got.shops[0].taxyesterday,321);assert.equal(got.shops[0].taxtoday,0);
  assert.equal(got.settlement.town.in,321);assert.equal(got.settlement.town.money,321);
  assert.deepEqual(got.settlement.town,oracle.town);
  assert.deepEqual(got.market.wholesale,oracle.wholesale);
  assert.equal(got.market.originalWholesaleCsv,oracle.csv);
  for(const [key,value] of Object.entries(got.shops[0])){
    if(key==='costtoday'){assert.ok(Math.abs(value-oracle.shop[key])<1e-8);continue;}
    assert.deepEqual(value,oracle.shop[key],key);
  }
  assert.equal(JSON.stringify(world),before);
  assert.throws(()=>projectR4BoundaryPreEventCandidate({...input,reviewedPeriod:reviewedBoundaryPeriod}),/reviewed-tax/);
});

import {writeFile,mkdir,mkdtemp,rm,utimes,readdir,stat} from 'node:fs/promises';
import os from 'node:os';
import {reviewPeriodPlay,serializePeriodPlay,parsePeriodPlay,readPeriodPlay} from '../src/original-r4-period-play-file.mjs';
import {reviewTownFiles} from '../src/original-r4-town-files.mjs';
import {reviewBackupDisk} from '../src/original-r4-backup-disk.mjs';
import {reviewPeriodLog,localizeSettlementMessage} from '../src/original-r4-period-log-disk.mjs';
import {reviewGuildFiles} from '../src/original-r4-guild-files.mjs';
import {reviewExternalFiles} from '../src/original-r4-external-files-sandbox.mjs';
import {stageR4CrossPeriodDisk} from '../src/original-r4-cross-period-disk.mjs';
import {commitB50PeriodDisk} from '../src/original-r4-b50-period-disk.mjs';
const perlDir=path.join(root,'modern/tests/original-perl');
const readPerl=n=>readFile(path.join(perlDir,n),'utf8');
const diskGuildSources=Object.fromEntries(await Promise.all(['guildsub','config','sub','guild','write','turn','period'].map(async k=>[k,await readPerl(k==='turn'?'inc-turn.cgi':['write','period'].includes(k)?k+'.cgi':'pinned-'+k+'.cgi')])));
const diskReviews={
  play:reviewPeriodPlay({writeSource:source.originalDataWriteSource,incFuncSource:source.originalDataReadSource,detailSource:source.originalDetailSource,configSource:source.originalConfigSource},{crossPeriod:true}),
  town:reviewTownFiles({custom:await readPerl('pinned-custom.cgi'),read:source.originalDataReadSource,write:source.originalDataWriteSource}),
  backup:reviewBackupDisk({period:source.originalPeriodSource,write:source.originalDataWriteSource,config:source.originalConfigSource}),
  log:reviewPeriodLog({log:await readPerl('pinned-log.cgi'),period:source.originalPeriodSource,dsl:source.itemDsl,config:source.originalConfigSource}),
  guild:reviewGuildFiles(diskGuildSources),
  external:reviewExternalFiles({write:source.originalDataWriteSource,guild:diskGuildSources.guild,turn:source.originalTurnSource})
};
test('R4 actual crossing and residual EVENT feed four-file source commit, backup generations, sessions and original DataRead',async()=>{
  const {repository}=fresh(true),world=structuredClone(repository.read());
  world.nowSeconds=1025980;
  world.period.eventState={'plusup-tetu':1025990,'happy':1030000};
  // Explicit source disk fixture, NOT player acquisition or production login.
  Object.assign(world.shops[0],{pass:'',comment:'',remoteaddr:'',dignity:0,rankingcount:0,
    profitstock:0,taxmode:0,drmoney:0,trush:0,guild:'',blocklogin:'',nocheckip:'',
    job:'weapon',exp:{14:20,37:200},user:{first:'a',second:'b'},
    itemtoday:{10:1,40:2},itemyesterday:{41:1,42:2},saletoday:1000,taxtoday:321});
  const initial={lasttime:world.nowSeconds,people:world.period.dtPeople,nextid:100,blockip:'',taxRate:0,
    state:world.period.town,town:{},events:world.period.eventState,wholesale:world.market.wholesale,
    wholesaleCsv:world.market.originalWholesaleCsv,shops:world.shops};
  const codec={reviewed:diskReviews.play,townReview:diskReviews.town};
  const initialPlay=serializePeriodPlay({...codec,world:initial});
  const commandArgs={world,minutes:1,street,reviewedR4,reviewedDataRead,reviewedHash:hashReview,
    reviewedEvents:eventReview,reviewedPeriod:reviewedTaxPeriod};
  const result=projectR4CrossPeriodCandidate(commandArgs);
  const e=result.evidence.slices;
  const sourceDisk=JSON.parse(execFileSync('perl',['original-r4-mixed-support-gate-probe.pl','--cross-period-turn'],{
    cwd:perlDir,encoding:'utf8',maxBuffer:8*1024*1024,
    env:{...process.env,PERL_HASH_SEED:result.evidence.seed,PERL_PERTURB_KEYS:'0'},
    input:JSON.stringify({eventWire:wire(world.period.eventState),startSeconds:world.nowSeconds,shop:world.shops[0],
      csv:world.market.originalWholesaleCsv,settlement:{town:world.period.town,dtPeople:world.period.dtPeople,commandNowSeconds:result.nowSeconds},
      slices:e.map(s=>({spanSeconds:s.spanSeconds,dateupdate:s.dateupdate})),
      samples:e.flatMap(s=>[...s.preEventDraws,...s.eventSamples]),disk:{initialPlay,nextid:100}})
  })).disk;
  assert.ok(sourceDisk);
  // The native harness keeps message ids; the published files have their wording.
  const worded=bytes=>bytes.split('\n').map(l=>{const at=l.lastIndexOf('\t')+1;return l.slice(0,at)+localizeSettlementMessage(l.slice(at))}).join('\n');
  for(const files of [sourceDisk.live,sourceDisk.stage,sourceDisk.backup])for(const n of Object.keys(files))if(n.startsWith('log'))files[n]=worded(files[n]);
  const directory=await mkdtemp(path.join(os.tmpdir(),'akimono-r4-period-disk-'));
  const put=(n,v)=>writeFile(path.join(directory,n),v);
  const get=n=>readFile(path.join(directory,n),'utf8');
  const backupNames=['log0.cgi','log1.cgi','log2.cgi','guildbal.cgi','play.cgi'];
  try{
    for(const n of ['stage','backup','backup1','backup2','backup3','common','session'])await mkdir(path.join(directory,n));
    await put('play.cgi',initialPlay);
    await put('guild.cgi',"use utf8;\n$GUILDIDX_name=0;$GUILDIDX_dealrate=1;$GUILDIDX_feerate=2;%GUILD=();1;");
    await put('guildbal.cgi','');await put('lasttime.cgi','clock');
    for(let i=0;i<3;i++)await put('log'+i+'.cgi','live-'+i+'\n');
    for(const g of ['',1,2,3])for(const n of backupNames)await put('backup'+g+'/'+n,'prior-'+g+'/'+n+'\n');
    await utimes(path.join(directory,'backup/play.cgi'),world.nowSeconds-7200,world.nowSeconds-7200);
    await utimes(path.join(directory,'log1.cgi'),world.nowSeconds-129600,world.nowSeconds-129600);
    for(const n of ['old.cgi','edge.cgi','keep.txt']){
      await put('session/'+n,'source session');
      const time=result.nowSeconds-604800-(n==='old.cgi'?1:0);
      await utimes(path.join(directory,'session',n),time,time);
    }
    const wrong=structuredClone(world);wrong.shops[0].money++;
    await assert.rejects(stageR4CrossPeriodDisk({directory,reviews:diskReviews,commandArgs:{...commandArgs,world:wrong}}),/differs from live/);
    await assert.rejects(stat(path.join(directory,'period-attempt')),{code:'ENOENT'});
    // Independently compare the actual runtime disk projection with the
    // same frozen Perl result, rather than only testing the isolated writer.
    const {createIndependentDiskProjection,R4_INDEPENDENT_DISK}=await import('../src/original-r4-independent-world-disk.mjs');
    const projection=createIndependentDiskProjection({sources:{itemDsl:source.itemDsl,
      writeSource:source.originalDataWriteSource,readSource:source.originalDataReadSource,
      detailSource:source.originalDetailSource,configSource:source.originalConfigSource,
      periodSource:source.originalPeriodSource,newSource:await readPerl('new.cgi'),
      customSource:await readPerl('pinned-custom.cgi'),logSource:await readPerl('pinned-log.cgi')},sort:reviewedR4.sort,street});
    const liveFiles={};
    for(const n of [...backupNames,'guild.cgi','lasttime.cgi'])
      liveFiles[n]={bytes:n==='lasttime.cgi'?'':await get(n),mtime:n==='log1.cgi'?world.nowSeconds-129600:world.nowSeconds};
    const runtimeBefore={...world,period:{...world.period,disk:{source:R4_INDEPENDENT_DISK,live:liveFiles,
      backup:Object.fromEntries(backupNames.map(n=>[n,{bytes:liveFiles[n].bytes,mtime:world.nowSeconds-7200}])),
      generations:[null,null,null]}}};
    projection.validate(runtimeBefore);
    const finalized=projection.finalize({before:runtimeBefore,command:{kind:'advance-reviewed-world-time'},
      applied:{shops:result.shops,market:result.market,period:result.period,nowSeconds:result.nowSeconds,receipt:{}},
      logRows:projection.crossLogs(result)});
    const projected=finalized.period.disk;
    for(const n of ['guild.cgi','guildbal.cgi','log0.cgi','log1.cgi','log2.cgi'])
      assert.equal(projected.live[n].bytes,sourceDisk.live[n],'runtime '+n);
    for(const n of backupNames){
      assert.equal(projected.generations[0][n].bytes,sourceDisk.generations[0][n],'runtime newest backup '+n);
      assert.equal(projected.backup[n].bytes,sourceDisk.backup[n],'runtime regular backup '+n);
    }
    const runtimePlay=parsePeriodPlay({...codec,bytes:projected.live['play.cgi'].bytes});
    const actualPlay=parsePeriodPlay({...codec,bytes:sourceDisk.live['play.cgi']});
    assert.ok(Math.abs(runtimePlay.shops[0].costtoday-actualPlay.shops[0].costtoday)<1e-8);
    runtimePlay.shops[0].costtoday=actualPlay.shops[0].costtoday;
    assert.deepEqual(runtimePlay,actualPlay);
    assert.equal(projected.live['lasttime.cgi'].mtime,sourceDisk.lasttimeMtime);
    const stage=await stageR4CrossPeriodDisk({directory,reviews:diskReviews,commandArgs});
    assert.equal(stage.committable,false);assert.equal(stage.worldStateWritten,false);
    const parse=bytes=>parsePeriodPlay({...codec,bytes});
    const node=parse(stage.play.bytes),perl=parse(sourceDisk.stage['play.cgi']);
    const cost=node.shops[0].costtoday;
    assert.ok(Math.abs(cost-perl.shops[0].costtoday)<1e-8);
    node.shops[0].costtoday=perl.shops[0].costtoday;
    assert.deepEqual(node,perl);
    assert.equal(stage.play.bytes.split('\n')[3],sourceDisk.stage['play.cgi'].split('\n')[3],'actual native EVENT wire order');
    assert.equal(node.people,sourceDisk.reloaded.people);
    assert.equal(node.lasttime,sourceDisk.reloaded.lasttime);
    assert.equal(node.wholesaleCsv,sourceDisk.reloaded.csv);
    assert.deepEqual(node.state,sourceDisk.reloaded.state);
    assert.deepEqual(node.events,sourceDisk.reloaded.events);
    for(const k of ['item','exp','itemtoday','itemyesterday','user'])assert.deepEqual(node.shops[0][k],sourceDisk.reloaded[k]);
    for(const n of ['guild.cgi','guildbal.cgi','log0.cgi'])assert.equal(await get('stage/'+n),sourceDisk.stage[n],n);
    for(const [i,g] of sourceDisk.generations.entries())for(const n of backupNames)assert.equal(await get('backup'+(i+1)+'/'+n),g[n]);
    for(const n of backupNames)assert.equal(await get('backup/'+n),sourceDisk.backup[n]);
    assert.equal(Math.floor((await stat(path.join(directory,'lasttime.cgi'))).mtimeMs/1000),sourceDisk.lasttimeMtime);
    assert.deepEqual((await readdir(path.join(directory,'session'))).sort(),sourceDisk.sessions);
    assert.deepEqual(sourceDisk.sessions,['edge.cgi','keep.txt']);
    assert.equal(await get('play.cgi'),initialPlay);
    // Failure during the last rename must preserve the verified stage and
    // cannot redo the period, rotate backups or consume another prize.
    const live=path.join(directory,'play.cgi');await rm(live);await mkdir(live);
    await assert.rejects(commitB50PeriodDisk({directory,reviewed:diskReviews.external}));
    await assert.rejects(stageR4CrossPeriodDisk({directory,reviews:diskReviews,commandArgs}),/prior attempt/);
    await assert.rejects(readPeriodPlay({...codec,directory}),/pending commit/);
    await rm(live,{recursive:true});
    await commitB50PeriodDisk({directory,reviewed:diskReviews.external,recover:true});
    const loaded=await readPeriodPlay({...codec,directory});
    assert.equal(loaded.shops[0].costtoday,cost);
    loaded.shops[0].costtoday=perl.shops[0].costtoday;
    assert.deepEqual(loaded,perl);
    for(const n of ['guild.cgi','guildbal.cgi','log0.cgi','log1.cgi','log2.cgi'])assert.equal(await get(n),sourceDisk.live[n]);
    for(const [i,g] of sourceDisk.generations.entries())for(const n of backupNames)assert.equal(await get('backup'+(i+1)+'/'+n),g[n]);
    assert.deepEqual(await readdir(path.join(directory,'stage')),[]);
    await assert.rejects(stat(path.join(directory,'commit.cgi')),{code:'ENOENT'});
  }finally{await rm(directory,{recursive:true,force:true});}
});

test('R4 reviewed CAS settles two consecutive source boundaries from legal opening and rejects fabricated settled initial state',async()=>{
  const crossStreet=createStandardStreetModule({...source,originalNewSource:await readPerl('new.cgi'),
    originalCustomSource:await readPerl('pinned-custom.cgi'),originalLogSource:await readPerl('pinned-log.cgi'),
    enableReviewedNormalTime:true,enableReviewedCrossPeriod:true});
  const seed=createOriginalPeriodSeed(reviewOriginalPeriodBootstrap({
    periodSource:source.originalPeriodSource,adminSource:source.originalAdminInitSource,
    readSource:source.originalDataReadSource,writeSource:source.originalDataWriteSource,reviewedB41:crossStreet.reviewedB41}));
  const repository=createSourceReviewedMemoryWorldAdapter({initialWorld:createPeriodMemoryWorld({
    worldId:'r4-real-two-periods',streetId:crossStreet.id,nowSeconds:1025980,period:seed}),streetModule:crossStreet});
  function command(kind,fields={}){
    const result=executeMemoryCommand({repository,streetModule:crossStreet,command:{kind,expectedRevision:repository.read().revision,...fields}});
    assert.equal(result.ok,true,JSON.stringify(result.details));return result;
  }
  command('initialize-source-market');
  command('open-shop',{shopId:1,ownerName:'跨期來源',shopName:'連續結算'});
  const initial=repository.read();
  command('advance-reviewed-world-time',{minutes:1});
  const first=repository.read();
  assert.equal(first.period.settledCount,1);
  assert.equal(first.period.disk.generations[0]['play.cgi'].bytes,initial.period.disk.live['play.cgi'].bytes);
  const forgedZero={...structuredClone(first),revision:0};
  assert.throws(()=>createSourceReviewedMemoryWorldAdapter({initialWorld:forgedZero,streetModule:crossStreet}),/revision zero/);
  const forged=structuredClone(first);forged.period.disk.live['log0.cgi'].bytes+='forged\n';
  assert.throws(()=>createSourceReviewedMemoryWorldAdapter({initialWorld:forged,streetModule:crossStreet}),/provenance/);
  const rejected=applyGameCommand({world:forged,streetModule:crossStreet,command:{kind:'advance-reviewed-world-time',expectedRevision:forged.revision,minutes:1}});
  assert.equal(rejected.ok,false);
  let beforeSecond;
  for(let i=0;i<36;i++){
    beforeSecond=repository.read();
    command('advance-reviewed-world-time',{minutes:60});
  }
  const second=repository.read();
  assert.equal(second.nowSeconds,1155640);
  assert.equal(second.period.settledCount,2);
  assert.equal(second.period.lastSettledBoundarySeconds,1155600);
  assert.equal(second.period.disk.generations[0]['play.cgi'].bytes,beforeSecond.period.disk.live['play.cgi'].bytes);
  assert.equal(second.period.disk.generations[1]['play.cgi'].bytes,initial.period.disk.live['play.cgi'].bytes);
  assert.notEqual(second.period.dtPeople,first.period.dtPeople);
  assert.ok(second.shops[0].rankingcount>=2);
  const final=command('advance-reviewed-world-time',{minutes:1});
  assert.equal(final.world.period.settledCount,2);
});

test('D13 source compiler matches all 79 A metadata rows and admits reviewed market tool absence in P3 time',async()=>{
  const originalShowcaseSource=await readFile(path.join(root,'modern/tests/original-perl/sc-s.cgi'),'utf8');
  const inputs={itemDsl:source.itemDsl,compilerSource:source.originalCompilerSource,
    showcaseSource:originalShowcaseSource,turnSource:source.originalTurnSource};
  const review=reviewNormalCommerceItems(inputs);
  const oracle=JSON.parse(execFileSync('perl',['original-normal-commerce-item-compiler.pl'],{
    cwd:path.join(root,'modern/tests/original-perl'),encoding:'utf8'}));
  assert.deepEqual(review.items,oracle);
  assert.equal(Object.keys(review.upkeepCosts).length,79);
  assert.equal(Object.keys(review.saleRules).length,67);
  assert.equal(review.upkeepCosts[63],0);
  assert.equal(review.saleRules[63],undefined);
  for(const k of Object.keys(inputs))assert.throws(()=>reviewNormalCommerceItems({...inputs,[k]:inputs[k]+'\n'}),/source drift/);
  const marketStreet=createStandardStreetModule({...source,originalShowcaseSource,enableReviewedMarketCommerce:true});
  const {repository,command}=fresh(false);
  assert.equal(repository.read().shops[0].item[62],1);
  command('discard-item',{shopId:1,itemId:63,count:1});
  const world=repository.read();
  assert.equal(world.shops[0].item[62],0);
  assert.throws(()=>projectR4SortedInventoryPreEventTurn({...args(world,1,Array(121).fill(0)),reviewedR4,reviewedDataRead,activeOrder:[]}),/inventory\/shelf supported/);
  for(const [minutes,draw] of [[1,0],[60,500000]]){
    const result=compare(world,minutes,Array(121).fill(draw),marketStreet);
    assert.equal(result.shops[0].item[62],0);
  }
  const forged=structuredClone(world);forged.shops[0].item[62]=2;
  assert.throws(()=>projectR4SortedInventoryPreEventTurn({...args(forged,1,Array(121).fill(0),marketStreet),reviewedR4,reviewedDataRead,activeOrder:[]}),/holding cap/);
  const fake={...marketStreet,reviewedB41:{...marketStreet.reviewedB41}};
  assert.throws(()=>projectR4SortedInventoryPreEventTurn({...args(world,1,Array(121).fill(0),fake),reviewedR4,reviewedDataRead,activeOrder:[]}),/inventory\/shelf supported/);
});


test('D24 read-only full ITEM projection uses source POP overlay without expanding P3 sale authority',async()=>{
  const {repository}=fresh(true),world=structuredClone(repository.read());
  const metadata=reviewNormalCommerceItems({itemDsl:source.itemDsl,compilerSource:source.originalCompilerSource,
    turnSource:source.originalTurnSource,showcaseSource:await readFile(path.join(root,'modern/tests/original-perl/sc-s.cgi'),'utf8')});
  const input={reviewed:reviewedDataRead,world,normalCommerce:metadata,plusReview:street.reviewedAllPlus};
  const baseline=projectR4CommerceReadItems(input);
  assert.deepEqual(baseline,metadata.items);
  world.period.eventState={'boom-posyon':world.nowSeconds+1000};
  const before=structuredClone(world),projected=projectR4CommerceReadItems(input);
  for(const id of [1,30,31,32,33,34])assert.equal(projected[id-1].popular,Math.trunc(metadata.items[id-1].popular/1.5));
  assert.equal(projected[62].popular,metadata.items[62].popular);
  assert.deepEqual(world,before);
  assert.throws(()=>projectR4CommerceReadItems({...input,normalCommerce:{...metadata}}),/reviewed read-only ITEM context/);
  world.period.eventState={guildbattle:world.nowSeconds+1000};
  assert.throws(()=>projectR4CommerceReadItems(input),/reviewed read-only ITEM context/);
});


test('D70 A42 reviewed market crossing retains source demand within command only',async()=>{
  const originalShowcaseSource=await readPerl('sc-s.cgi');
  const marketStreet=createStandardStreetModule({...source,originalShowcaseSource,enableReviewedMarketCommerce:true});
  const {repository}=fresh(true),world=structuredClone(repository.read());
  world.nowSeconds=1025980;world.period.eventState={};
  Object.assign(world.shops[0],{pass:'',comment:'',remoteaddr:'',dignity:0,rankingcount:0,
    profitstock:0,taxmode:0,drmoney:0,trush:0,guild:'',blocklogin:'',nocheckip:'',
    job:'weapon',exp:{14:20,37:200},user:{},money:100000,
    itemtoday:{},itemyesterday:{},saletoday:0,taxtoday:0,
    showcasecount:1,showcase:[40],price:[1200]});
  world.shops[0].item[39]=100;
  const before=JSON.stringify(world);
  const input={world,minutes:1,street:marketStreet,reviewedR4,reviewedDataRead,
    reviewedHash:hashReview,reviewedEvents:eventReview,reviewedPeriod:reviewedTaxPeriod};
  const got=projectR4CrossPeriodCandidate(input);
  assert.equal(got.committable,false);assert.equal(got.worldStateWritten,false);
  assert.deepEqual(got.evidence.slices.map(s=>[s.dateupdate,s.spanSeconds]),[[1,20],[0,40]]);
  assert.deepEqual(got.evidence.slices.map(s=>s.preEvent.sourceDemandBase),[{40:1},{40:2}]);
  assert.ok(got.evidence.slices.every(s=>Object.isFrozen(s.preEvent.sourceDemandBase)&&s.shop.item[39]>0));
  assert.equal(JSON.stringify(world),before);
  assert.deepEqual(projectR4CrossPeriodCandidate(input),got);
  const next=continueR4CrossPeriodCandidate({previous:got,minutes:1});
  assert.deepEqual(next.evidence.slices[0].preEvent.sourceDemandBase,{40:1});
  assert.deepEqual(continueR4CrossPeriodCandidate({previous:got,minutes:1}),next);
  for(const candidate of [got,next]){
    const {shops,market,period}=candidate;
    assert.ok(!JSON.stringify({shops,market,period}).includes('sourceDemandBase'));
    assert.ok(candidate.evidence.slices.every(s=>!Object.hasOwn(s.preEvent.receipt,'sourceDemandBase')));
  }
  const legacy=projectR4CrossPeriodCandidate({...input,street});
  assert.ok(legacy.evidence.slices.every(s=>!Object.hasOwn(s.preEvent,'sourceDemandBase')));
});

// D84: controlled identity fixture, not a registered player's acquisition,
// full EVENT successor, or permission to commit time to an account world.
test('D84 stable ID100 source pre-EVENT SortDT and PLUS match actual Perl from empty market',()=>{
  const {repository}=fresh(false,false),world=structuredClone(repository.read());
  world.shops[0].id=100;
  assert.equal(world.market.wholesale[12],0);
  const stable=reviewR4SortedPreEvent({turnSource:source.originalTurnSource,detailSource:source.originalDetailSource,readSource:source.originalDataReadSource},{stableSingleSource:true});
  const original=JSON.stringify(world);
  const actual=compare(world,60,Array(121).fill(0),street,stable);
  assert.equal(actual.shops[0].id,100);
  assert.equal(actual.market.wholesale[12],1);
  assert.equal(actual.shops[0].item[12],0);
  assert.equal(actual.committable,false);
  assert.equal(JSON.stringify(world),original);
  const input={...args(world,60,Array(121).fill(0)),reviewedDataRead,activeOrder:[]};
  assert.throws(()=>projectR4SortedInventoryPreEventTurn({...input,reviewedR4}),/only one original active named shop/);
  const idOne=structuredClone(world);idOne.shops[0].id=1;
  assert.throws(()=>projectR4SortedInventoryPreEventTurn({...input,world:idOne,shopId:1,reviewedR4:stable}),/one stable active source shop required/);
  assert.equal(JSON.stringify(world),original);
});


import {reviewOriginalSupportEventCallbacks} from '../src/original-b57-support-event-callbacks.mjs';
import {reviewOriginalInstantEventCallbacks} from '../src/original-instant-event-callbacks.mjs';
import {reviewOriginalLotoStartfunc} from '../src/original-b58-loto-startfunc.mjs';
import {reviewOriginalB60HappyEvent} from '../src/original-b60-happy-event-nowfunc.mjs';
function stableTimeReviews(){
 const options={stableSingleSource:true};
 const src={itemDsl:source.itemDsl,turnSource:source.originalTurnSource,compilerSource:source.originalCompilerSource,readSource:source.originalDataReadSource,compiledCatalog:street.reviewedEventCatalog};
 const support=reviewOriginalSupportEventCallbacks(src,options);
 const instant=reviewOriginalInstantEventCallbacks(src,options);
 const loto=reviewOriginalLotoStartfunc({...src,reviewedMarket11:street.reviewedMarketBuy11,reviewedSupportCallbacks:support},options);
 const happy=reviewOriginalB60HappyEvent(src,options);
 const stableSort=reviewR4SortedPreEvent({...src,detailSource:source.originalDetailSource},options);
 const stableEvents=reviewOriginalR4MultiEventFixture({...src,reviewedSeven:seven,
  reviewedSupportCallbacks:support,reviewedInstantCallbacks:instant,reviewedLotoCallbacks:loto,
  reviewedHappyEvent:happy,reviewedIronEvent:street.reviewedB59Iron,reviewedSwordEvent:street.reviewedB61Sword},options);
 return {reviewedR4:stableSort,reviewedEvents:stableEvents};
}
test('D87 controlled stable ID100 composed normal time matches source pre-EVENT and native Perl EVENT trace',()=>{
 const {repository}=fresh(false,false),world=structuredClone(repository.read());
 world.shops[0].id=100;
 const args={world,minutes:60,street,reviewedDataRead,reviewedHash:hashReview,...stableTimeReviews()};
 const run=(w,minutes)=>projectR4NormalTurnCandidate({...args,world:w,minutes});
 const original=JSON.stringify(world);
 const first=compareNormal(world,60,run);
 assert.equal(first.shops[0].id,100);
 assert.equal(first.committable,false);
 assert.equal(JSON.stringify(world),original);
 const next={...world,shops:first.shops,market:first.market,period:first.period,nowSeconds:first.nowSeconds,revision:world.revision+1};
 const second=compareNormal(next,60,run);
 assert.equal(second.shops[0].id,100);
 assert.throws(()=>projectR4NormalTurnCandidate({...args,reviewedR4}),/matching source identity/);
 assert.throws(()=>projectR4NormalTurnCandidate({...args,reviewedEvents:eventReview}),/matching source identity/);
 assert.throws(()=>run({...world,nowSeconds:1025980},1),/period settlement/);
 assert.equal(JSON.stringify(world),original);
});


import {projectCrossPeriodLogRows} from '../src/original-r4-period-log-disk.mjs';
test('D89 stable ID100 source boundary and residual, private prize log identity and actual Perl',async()=>{
 const {repository}=fresh(true),world=structuredClone(repository.read());
 world.nowSeconds=1025980;
 world.period.eventState={'plusup-tetu':1025990,'happy':1030000};
 Object.assign(world.shops[0],{id:100,blocklogin:'',dignity:0});
 const options={stableSingleSource:true};
 const reviewedPeriod=reviewOriginalSoloPeriodPhaseChain({...boundarySources,includeReviewedSaleTax:true},options);
 const input={world,minutes:1,street,reviewedDataRead,reviewedHash:hashReview,reviewedPeriod,...stableTimeReviews()};
 const original=JSON.stringify(world);
 const result=projectR4CrossPeriodCandidate(input);
 assert.equal(result.committable,false);assert.equal(result.worldStateWritten,false);
 assert.equal(result.period.settledCount,1);
 assert.equal(result.shops[0].id,100);
 assert.deepEqual(result.evidence.slices.map(s=>[s.dateupdate,s.spanSeconds]),[[1,20],[0,40]]);
 const e=result.evidence.slices;
 const actual=JSON.parse(execFileSync('perl',['original-r4-mixed-support-gate-probe.pl','--cross-period-turn'],{
  cwd:perlDir,encoding:'utf8',env:{...process.env,PERL_HASH_SEED:result.evidence.seed,PERL_PERTURB_KEYS:'0'},
  input:JSON.stringify({eventWire:wire(world.period.eventState),startSeconds:world.nowSeconds,shop:world.shops[0],
   csv:world.market.originalWholesaleCsv,settlement:{town:world.period.town,dtPeople:world.period.dtPeople,commandNowSeconds:result.nowSeconds},
   slices:e.map(s=>({spanSeconds:s.spanSeconds,dateupdate:s.dateupdate})),samples:e.flatMap(s=>[...s.preEventDraws,...s.eventSamples])})
 }));
 assert.equal(actual.nowSeconds,result.nowSeconds);
 for(const [i,s] of e.entries()){
   const a=actual.slices[i],pre=a.preEvent;
   assert.equal(pre.preEventDrawCount,s.preEventDraws.length);
   assert.deepEqual(pre.wholesale,s.preEvent.market.wholesale);
   assert.equal(pre.csv,s.preEvent.market.originalWholesaleCsv);
   assert.deepEqual(pre.town,result.period.town);
   assert.equal(pre.dtPeople,result.period.dtPeople);
   assert.deepEqual(a.ranges,s.eventDrawRanges);assert.deepEqual(a.logs,s.eventLogs);
   assert.deepEqual(a.eventState,s.eventState);
   for(const [key,value] of Object.entries(s.shop)){
     if(key==='costtoday'){assert.ok(Math.abs(value-a.shop[key])<1e-8);continue;}
     assert.deepEqual(value,a.shop[key],key);
   }
 }
 const logReview=reviewPeriodLog({log:await readPerl('pinned-log.cgi'),period:source.originalPeriodSource,dsl:source.itemDsl,config:source.originalConfigSource},options);
 const rows=projectCrossPeriodLogRows({reviewed:logReview,candidate:result});
 const privateRows=rows.filter(r=>r.split('\t')[1]==='0');
 assert.ok(privateRows.some(r=>r.startsWith(result.nowSeconds+'\t0\t100\t本次優勝')));
 assert.ok(privateRows.every(r=>r.split('\t')[2]==='100'));
 assert.throws(()=>projectCrossPeriodLogRows({reviewed:diskReviews.log,candidate:result}),/reviewed B50 state/);
 assert.throws(()=>projectR4CrossPeriodCandidate({...input,reviewedPeriod:reviewedTaxPeriod}),/matching crossing source identity/);
 assert.equal(JSON.stringify(world),original);
 assert.deepEqual(projectR4CrossPeriodCandidate(input),result);
 const next=continueR4CrossPeriodCandidate({previous:result,minutes:1});
 assert.equal(next.shops[0].id,100);assert.equal(next.period.settledCount,1);
});

test('D98 stable source normal Turn consumes exact 301 seconds with native Perl parity',()=>{
 const {repository}=fresh(false,false),world=structuredClone(repository.read());
 world.shops[0].id=100;
 const input={world,street,reviewedDataRead,reviewedHash:hashReview,...stableTimeReviews()};
 const before=JSON.stringify(world);
 const result=compareNormal(world,undefined,w=>projectR4NormalTurnCandidate({...input,world:w,exactSeconds:301}),301);
 assert.equal(result.nowSeconds,world.nowSeconds+301);
 assert.equal(result.evidence.preEventReceipt.elapsedSeconds,301);
 assert.equal(result.committable,false);
 assert.equal(JSON.stringify(world),before);
 const minute=projectR4NormalTurnCandidate({...input,minutes:5});
 const seconds=projectR4NormalTurnCandidate({...input,exactSeconds:300});
 assert.equal(minute.evidence.seed,seconds.evidence.seed);
 assert.deepEqual(minute.evidence.preEventDraws,seconds.evidence.preEventDraws);
 assert.deepEqual(minute.evidence.eventSamples,seconds.evidence.eventSamples);
 assert.deepEqual(minute.shops,seconds.shops);
 for(const extra of [{exactSeconds:0},{exactSeconds:1209601},{exactSeconds:1.5},{minutes:5,exactSeconds:300}]){
   assert.throws(()=>projectR4NormalTurnCandidate({...input,...extra}),/bounded/);
 }
 const legacy=structuredClone(world);legacy.shops[0].id=1;
 assert.throws(()=>projectR4NormalTurnCandidate({...input,world:legacy,reviewedR4,reviewedEvents:eventReview,exactSeconds:301}),/stable source candidate/);
});

test('D98 stable exact-second crossing retains one native hash and draw sequence',()=>{
 const {repository}=fresh(true),world=structuredClone(repository.read());
 world.nowSeconds=1025700;
 world.period.eventState={'plusup-tetu':1025990,'happy':1030000};
 Object.assign(world.shops[0],{id:100,blocklogin:'',dignity:0});
 const reviewedPeriod=reviewOriginalSoloPeriodPhaseChain({...boundarySources,includeReviewedSaleTax:true},{stableSingleSource:true});
 const input={world,exactSeconds:301,street,reviewedDataRead,reviewedHash:hashReview,reviewedPeriod,...stableTimeReviews()};
 const before=JSON.stringify(world),result=projectR4CrossPeriodCandidate(input),e=result.evidence.slices;
 assert.deepEqual(e.map(s=>[s.dateupdate,s.spanSeconds]),[[1,300],[0,1]]);
 assert.equal(result.nowSeconds,1026001);
 const actual=JSON.parse(execFileSync('perl',['original-r4-mixed-support-gate-probe.pl','--cross-period-turn'],{
   cwd:perlDir,encoding:'utf8',env:{...process.env,PERL_HASH_SEED:result.evidence.seed,PERL_PERTURB_KEYS:'0'},
   input:JSON.stringify({eventWire:wire(world.period.eventState),startSeconds:world.nowSeconds,shop:world.shops[0],
     csv:world.market.originalWholesaleCsv,settlement:{town:world.period.town,dtPeople:world.period.dtPeople,commandNowSeconds:result.nowSeconds},
     slices:e.map(s=>({spanSeconds:s.spanSeconds,dateupdate:s.dateupdate})),samples:e.flatMap(s=>[...s.preEventDraws,...s.eventSamples])})
 }));
 assert.equal(actual.nowSeconds,result.nowSeconds);
 for(const [i,s] of e.entries()){
   const a=actual.slices[i];
   assert.equal(a.preEvent.preEventDrawCount,s.preEventDraws.length);
   assert.deepEqual(a.preEvent.wholesale,s.preEvent.market.wholesale);
   assert.deepEqual(a.ranges,s.eventDrawRanges);
   assert.deepEqual(a.logs,s.eventLogs);
   assert.deepEqual(a.eventState,s.eventState);
   for(const [key,value] of Object.entries(s.shop)){
     if(key==='costtoday'){assert.ok(Math.abs(value-a.shop[key])<1e-8);continue;}
     assert.deepEqual(value,a.shop[key],key);
   }
 }
 assert.equal(result.committable,false);assert.equal(result.worldStateWritten,false);
 assert.equal(JSON.stringify(world),before);
 assert.deepEqual(projectR4CrossPeriodCandidate(input),result);
 const next=continueR4CrossPeriodCandidate({previous:result,exactSeconds:301});
 assert.equal(next.nowSeconds,result.nowSeconds+301);
 assert.equal(next.period.settledCount,1);
});

// D117: reconstruct the reported financial boundary, NOT the original
// historical random world identity or a genuine player's save. First
// prove the native settlement and residual separately. Empty EVENT input
// isolates cash. D117 historical rejection is preserved in its exact commit;
// D118 now requires native signed continuation, not expected failure.
test('D117 D118 controlled D113-shaped settlement debt native residual differential',()=>{
 const {repository}=fresh(true),world=structuredClone(repository.read());
 world.revision=68;world.nowSeconds=1023661;world.period.eventState={};
 const shop=world.shops[0],item=Array(79).fill(0);
 for(const [id,n] of [[5,303],[6,38],[7,33],[9,1],[12,1],[14,1],[18,1],[19,1],[63,1],[66,1],[79,1]])item[id-1]=n;
 Object.assign(shop,{id:1,status:1,showcasecount:1,showcase:[0],price:[0],item,
  exp:{9:360,37:100},time:958861,money:6754,rank:3960,trush:40701,
  paytoday:93246,costtoday:40725.27777777778,saletoday:0,taxtoday:0,taxmode:0,
  blocklogin:'',dignity:0});
 const prior=JSON.stringify(world);
 const draws=Array(125).fill(999999);
 const oracle=(s,csv,span,settlement,dtPeople)=>JSON.parse(execFileSync('perl',['original-r4-p3-pre-event-overlay-probe.pl'],{
   cwd:perlDir,encoding:'utf8',input:JSON.stringify({shop:s,csv,span,draws,events:{},...(settlement?{settlement}:{dtPeople})})
 }));
 const first=oracle(shop,world.market.originalWholesaleCsv,2339,{
   town:world.period.town,dtPeople:world.period.dtPeople,commandNowSeconds:1027261});
 const got=projectR4BoundaryPreEventCandidate({...args(world,60,first.consumed),reviewedPeriod:reviewedTaxPeriod,
   r4ReviewedSort:reviewedR4.sort,r4DataRead:{reviewed:reviewedDataRead,activeOrder:first.activeOrder}});
 assert.equal(got.nowSeconds,1026000);
 assert.equal(got.shops[0].money,first.shop.money);
 assert.ok(first.shop.money<0,'original settlement subtracts maintenance even when cash is insufficient');
 assert.deepEqual(got.market.wholesale,first.wholesale);
 assert.equal(got.market.originalWholesaleCsv,first.csv);
 const residual=oracle(first.shop,first.csv,1261,null,first.dtPeople);
 assert.equal(residual.shop.money,first.shop.money,'original empty showcase residual keeps debt');
 assert.ok(residual.used>=0);
 const cursor={...world,nowSeconds:got.nowSeconds,shops:got.shops,market:got.market,
   period:{...world.period,town:got.settlement.town,dtPeople:got.settlement.dtPeople,
    settledCount:1,lastSettledBoundarySeconds:got.nowSeconds,state:'source-cross-period-candidate-not-committed'}};
 const beforeCursor=JSON.stringify(cursor);
 const input={...args(cursor,60,residual.consumed),originWorld:world,reviewedPeriod:reviewedTaxPeriod,
   r4ReviewedSort:reviewedR4.sort,r4DataRead:{reviewed:reviewedDataRead,activeOrder:[]}};
 const actual=projectR4ResidualPreEventCandidate(input);
 assert.equal(actual.shops[0].money,residual.shop.money);
 assert.equal(actual.nowSeconds,1027261);
 assert.equal(actual.receipt.totalDraws,residual.used);
 assert.deepEqual(actual.market.wholesale,residual.wholesale);
 assert.equal(actual.market.originalWholesaleCsv,residual.csv);
 for(const [key,value] of Object.entries(actual.shops[0])){
   if(key==='costtoday'){assert.ok(Math.abs(value-residual.shop[key])<1e-8);continue;}
   assert.deepEqual(value,residual.shop[key],key);
 }
 assert.throws(()=>projectR4ResidualPreEventCandidate({...input,reviewed:{...street.reviewedB41}}),/B-41 original sale boundary/);
 assert.throws(()=>projectB41Sale(args(cursor,1,[])),/B-41 original sale boundary/);
 // Preserve the cash-only counterfactual as a separate pure comparison.
 const nonnegative=structuredClone(cursor);nonnegative.shops[0].money=0;
 assert.equal(projectR4ResidualPreEventCandidate({...input,world:nonnegative}).shops[0].money,0);
 assert.equal(JSON.stringify(cursor),beforeCursor);
 assert.equal(JSON.stringify(world),prior);
 console.log('D117 debt diagnostic',JSON.stringify({sourceFirstCash:first.shop.money,sourceResidualCash:residual.shop.money,
  actualBoundaryCash:got.shops[0].money,firstSpan:2339,residualSpan:1261}));
});

test('D118 native full crossing debt, EVENT order, signed play wire and next source Turn',async t=>{
 const {repository}=fresh(true),world=structuredClone(repository.read());
 world.nowSeconds=1023661;world.period.eventState={};
 Object.assign(world.shops[0],{money:6754,costtoday:2000000,pass:'',comment:'',remoteaddr:'',
  dignity:0,rankingcount:0,profitstock:0,taxmode:0,drmoney:0,trush:0,guild:'',
  blocklogin:'',nocheckip:'',job:'',exp:{},user:{}});
 const before=JSON.stringify(world);
 const input={world,minutes:60,street,reviewedR4,reviewedDataRead,reviewedHash:hashReview,
  reviewedEvents:eventReview,reviewedPeriod:reviewedTaxPeriod};
 const result=projectR4CrossPeriodCandidate(input),slices=result.evidence.slices;
 assert.deepEqual(slices.map(s=>[s.dateupdate,s.spanSeconds]),[[1,2339],[0,1261]]);
 assert.ok(slices[0].preEvent.shops[0].money<0);
 assert.ok(slices[1].preEvent.shops[0].money<0);
 assert.ok(result.shops[0].money<0);
 const codec={reviewed:reviewPeriodPlay({writeSource:source.originalDataWriteSource,
  incFuncSource:source.originalDataReadSource,detailSource:source.originalDetailSource,
  configSource:source.originalConfigSource},{crossPeriod:true,signedCash:true}),townReview:diskReviews.town};
 const play=w=>({lasttime:w.nowSeconds,people:w.period.dtPeople,nextid:100,blockip:'',taxRate:0,
  state:w.period.town,town:{},events:w.period.eventState,wholesale:w.market.wholesale,
  wholesaleCsv:w.market.originalWholesaleCsv,shops:w.shops});
 const initialPlay=serializePeriodPlay({...codec,world:play(world)});
 const actual=JSON.parse(execFileSync('perl',['original-r4-mixed-support-gate-probe.pl','--cross-period-turn'],{
   cwd:perlDir,encoding:'utf8',maxBuffer:8*1024*1024,
   env:{...process.env,PERL_HASH_SEED:result.evidence.seed,PERL_PERTURB_KEYS:'0'},
   input:JSON.stringify({eventWire:'',startSeconds:world.nowSeconds,shop:world.shops[0],
    csv:world.market.originalWholesaleCsv,settlement:{town:world.period.town,dtPeople:world.period.dtPeople,commandNowSeconds:result.nowSeconds},
    slices:slices.map(s=>({spanSeconds:s.spanSeconds,dateupdate:s.dateupdate})),
    samples:slices.flatMap(s=>[...s.preEventDraws,...s.eventSamples]),disk:{initialPlay,nextid:100}})
 }));
 assert.equal(actual.nowSeconds,result.nowSeconds);
 for(const [i,s] of slices.entries()){
   const a=actual.slices[i];
   assert.equal(a.preEvent.preEventDrawCount,s.preEventDraws.length);
   assert.equal(a.preEvent.csv,s.preEvent.market.originalWholesaleCsv);
   assert.equal(a.preEvent.dtPeople,result.period.dtPeople);
   assert.deepEqual(a.preEvent.town,result.period.town);
   assert.deepEqual(a.ranges,s.eventDrawRanges);
   assert.deepEqual(a.logs,s.eventLogs);
   assert.deepEqual(a.eventState,s.eventState);
   for(const [key,value] of Object.entries(s.shop)){
     if(key==='costtoday'){assert.ok(Math.abs(value-a.shop[key])<1e-8);continue;}
     assert.deepEqual(value,a.shop[key],key);
   }
 }
 const bytes=serializePeriodPlay({...codec,world:play(result)});
 const js=parsePeriodPlay({...codec,bytes});
 const perl=parsePeriodPlay({...codec,bytes:actual.disk.live['play.cgi']});
 assert.equal(js.shops[0].money,result.shops[0].money);
 assert.ok(Math.abs(js.shops[0].costtoday-perl.shops[0].costtoday)<1e-8);
 js.shops[0].costtoday=perl.shops[0].costtoday;
 assert.deepEqual(js,perl);
 assert.throws(()=>serializePeriodPlay({reviewed:diskReviews.play,townReview:diskReviews.town,world:play(result)}),/money/);
 assert.throws(()=>parsePeriodPlay({reviewed:diskReviews.play,townReview:diskReviews.town,bytes}),/money/);
 const next=continueR4CrossPeriodCandidate({previous:result,minutes:1});
 assert.equal(next.nowSeconds,result.nowSeconds+60);
 assert.equal(next.period.settledCount,1);
 assert.ok(next.shops[0].money<0);
 assert.deepEqual(projectR4CrossPeriodCandidate(input),result);
 assert.equal(JSON.stringify(world),before);
 // Reuse actual original settlement output, not a newly chosen debt value.
 // The separate Perl two-shop writer/reader receives it only as a controlled
 // wire fixture. This is not a multi-owner Turn or production CAS proof.
 await t.test('D132 signed stable-multi wire matches native SortDT, DataWrite and two reloads',async()=>{
   const nativeDebt=perl.shops[0].money;
   assert.ok(Number.isSafeInteger(nativeDebt)&&nativeDebt<0);
   const sources={writeSource:source.originalDataWriteSource,incFuncSource:source.originalDataReadSource,
     detailSource:source.originalDetailSource,configSource:source.originalConfigSource};
   const scope={crossPeriod:true,ordinaryMultiShelf:true,stableMultiSource:true};
   const multi=reviewPeriodPlay(sources,{...scope,signedCash:true});
   const strict=reviewPeriodPlay(sources,scope);
   assert.equal(multi.committable,false);
   assert.equal(multi.signedCash,true);
   assert.equal(multi.stableMultiSource,true);
   assert.equal(strict.signedCash,undefined);
   const observation=JSON.parse(execFileSync('perl',['original-r4-data-write-files-probe.pl','--stable-multi-signed'],{
     cwd:perlDir,encoding:'utf8',maxBuffer:8*1024*1024,input:JSON.stringify({sourceDebtCash:nativeDebt})
   }));
   assert.equal(observation.cases.length,2);
   const {reviewStableRegistrationPlay,projectStableRegistrationPlay}=await import('../src/original-r4-stable-registration-play.mjs');
   const registrationSources={read:source.originalDataReadSource,write:source.originalDataWriteSource,
     register:await readFile(path.join(perlDir,'new.cgi'),'utf8'),
     membership:await readFile(path.join(perlDir,'pinned-membership-user.cgi'),'utf8'),
     compiler:source.originalCompilerSource,detail:source.originalDetailSource,dsl:source.itemDsl,rebel:source.rebelDsl,
     config:source.originalConfigSource,custom:await readFile(path.join(perlDir,'pinned-custom.cgi'),'utf8')};
   const signedRegistration=reviewStableRegistrationPlay(registrationSources,{signedCash:true});
   const unsignedRegistration=reviewStableRegistrationPlay(registrationSources);
   for(const [i,c] of observation.cases.entries()){
     assert.equal(c.staged,c.live);
     assert.equal(c.commitMarkerGone,true);
     assert.equal(c.stagedMoved,true);
     const original=structuredClone(c.input);
     const multiWorld={...c.input,wholesale:c.input.wholesale.map(Number),wholesaleCsv:c.live.split('\n')[2]};
     const write=world=>serializePeriodPlay({reviewed:multi,townReview:diskReviews.town,world});
     const read=bytes=>parsePeriodPlay({reviewed:multi,townReview:diskReviews.town,bytes});
     assert.equal(write(multiWorld),c.live);
     const loaded=read(c.live);
     assert.deepEqual(loaded.shops.map(s=>s.id),i===0?[101,100]:[100,101]);
     assert.equal(loaded.shops.find(s=>s.id===100).money,nativeDebt);
     assert.equal(loaded.shops.find(s=>s.id===101).money,23000);
     assert.equal(loaded.shops.find(s=>s.id===101).item[78],2);
     assert.equal(loaded.shops.find(s=>s.id===100).showcasecount,2);
     assert.equal(loaded.nextid,102);
     assert.equal(loaded.events.happy,2000000);
     assert.equal(write(loaded),c.live);
     // D139: reuse the actual signed native wire, not a hand-edited cash
     // field, for an isolated later registration projection.
     const registerArgs={reviewed:signedRegistration,beforeBytes:c.live,
       observedAtSeconds:1000000+61,identity:{name:'newowner',shopname:'new shop',icon:3,sourceIp:'192.0.2.42'}};
     const registration=projectStableRegistrationPlay(registerArgs);
     const registered=read(registration.afterBytes);
     assert.equal(registration.committable,false);assert.equal(registration.worldStateWritten,false);
     assert.equal(registration.allocatedId,102);
     assert.equal(registered.lasttime,loaded.lasttime);
     assert.equal(registered.nextid,103);
     for(const oldShop of loaded.shops)assert.deepEqual(registered.shops.find(s=>s.id===oldShop.id),oldShop);
     const newShop=registered.shops.find(s=>s.id===102);
     assert.equal(newShop.foundation,registerArgs.observedAtSeconds);
     assert.equal(newShop.lastlogin,registerArgs.observedAtSeconds);
     assert.equal(newShop.time,registerArgs.observedAtSeconds-43200);
     assert.equal(registered.shops.find(s=>s.id===100).money,nativeDebt);
     assert.equal(write(registered),registration.afterBytes);
     assert.throws(()=>projectStableRegistrationPlay({...registerArgs,reviewed:unsignedRegistration}),/money/);
     assert.deepEqual(c.input,original);
     assert.throws(()=>serializePeriodPlay({reviewed:strict,townReview:diskReviews.town,world:multiWorld}),/money/);
     assert.throws(()=>parsePeriodPlay({reviewed:strict,townReview:diskReviews.town,bytes:c.live}),/money/);
     const single=reviewPeriodPlay(sources,{crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true,signedCash:true});
     assert.throws(()=>parsePeriodPlay({reviewed:single,townReview:diskReviews.town,bytes:c.live}),/play layout/);
   }
   assert.throws(()=>reviewPeriodPlay(sources,{stableMultiSource:true,signedCash:true}),/signed settlement/);
   assert.throws(()=>reviewPeriodPlay(sources,{...scope,stableSingleSource:true,signedCash:true}),/isolated stable multi/);
 });
});

test('D118 signed natural sale still uses original stock, tax and RNG, not a debt clamp',()=>{
 const {repository}=fresh(true),world=structuredClone(repository.read());
 Object.assign(world.shops[0],{money:-34748});
 const shop=world.shops[0];shop.item[40]=3;shop.showcase=[41];
 shop.price=[Math.trunc(street.reviewedB41.p3TurnItems.rules[41].unitPrice/2)];
 const result=compare(world,60,[999999,...Array(120).fill(0)]);
 // With three available units and this full-hour draw tape the source
 // sells all three. compare() independently checks native Perl item,
 // itemtoday, money, tax, market and exact draw consumption.
 assert.equal(result.receipt.stockBefore,3);
 assert.equal(result.receipt.stockAfter,0);
 assert.equal(result.shops[0].item[40],0);
 assert.equal(result.receipt.naturalSaleCount,3);
 assert.equal(result.receipt.naturalSaleCount,shop.item[40]-result.shops[0].item[40]);
 assert.ok(result.shops[0].money>shop.money&&result.shops[0].money<0);
});

// Long Turns: a street left alone for hours or days is caught up by the next
// source Turn, one slice per 36h settlement, all from a single DataRead.
async function longTurnContext(){
  const marketStreet=createStandardStreetModule({...source,originalShowcaseSource:await readPerl('sc-s.cgi'),enableReviewedMarketCommerce:true});
  const metadata=reviewNormalCommerceItems({itemDsl:source.itemDsl,compilerSource:source.originalCompilerSource,
    turnSource:source.originalTurnSource,showcaseSource:await readPerl('sc-s.cgi')});
  const reviewedPeriod=reviewOriginalSoloPeriodPhaseChain({...boundarySources,includeReviewedSaleTax:true},{stableSingleSource:true});
  const common={street:marketStreet,reviewedDataRead,reviewedHash:hashReview,...stableTimeReviews()};
  const world=(fields={},events={})=>{
    const w=structuredClone(fresh(true).repository.read());
    w.period.eventState=events;
    Object.assign(w.shops[0],{id:100,pass:'',comment:'',remoteaddr:'',dignity:0,rankingcount:0,profitstock:0,
      taxmode:0,drmoney:0,trush:0,guild:'',blocklogin:'',nocheckip:'',job:'',exp:{},user:{},...fields});
    return w;
  };
  return {marketStreet,metadata,reviewedPeriod,common,world,itemTypes:metadata.items.map(item=>item.type)};
}
const longPerl=(script,input,seed,argv=[])=>JSON.parse(execFileSync('perl',[script,...argv],{cwd:perlDir,encoding:'utf8',
  maxBuffer:16*1024*1024,env:{...process.env,PERL_HASH_SEED:seed,PERL_PERTURB_KEYS:'0'},input:JSON.stringify(input)}));
const sameShop=(actual,native)=>{
  for(const [key,value] of Object.entries(actual)){
    if(key==='costtoday'){assert.ok(Math.abs(value-native[key])<1e-6,key);continue;}
    if(key==='exp'&&value===undefined)continue;
    assert.deepEqual(value,native[key],key);
  }
};
function compareLongCrossing(ctx,world,exactSeconds){
  const input={world,exactSeconds,...ctx.common,reviewedPeriod:ctx.reviewedPeriod};
  const before=JSON.stringify(world),result=projectR4CrossPeriodCandidate(input),slices=result.evidence.slices;
  const codec={reviewed:reviewPeriodPlay({writeSource:source.originalDataWriteSource,incFuncSource:source.originalDataReadSource,
    detailSource:source.originalDetailSource,configSource:source.originalConfigSource},
    {crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true,signedCash:true}),townReview:diskReviews.town};
  const play=w=>({lasttime:w.nowSeconds,people:w.period.dtPeople,nextid:101,blockip:'',taxRate:0,state:w.period.town,town:{},
    events:w.period.eventState,wholesale:w.market.wholesale,wholesaleCsv:w.market.originalWholesaleCsv,shops:w.shops});
  const initialPlay=serializePeriodPlay({...codec,world:play(world)});
  const native=longPerl('original-r4-mixed-support-gate-probe.pl',{eventWire:wire(world.period.eventState),startSeconds:world.nowSeconds,
    shop:world.shops[0],csv:world.market.originalWholesaleCsv,itemTypes:ctx.itemTypes,
    settlement:{town:world.period.town,dtPeople:world.period.dtPeople,commandNowSeconds:result.nowSeconds},
    slices:slices.map(s=>({spanSeconds:s.spanSeconds,dateupdate:s.dateupdate})),
    samples:slices.flatMap(s=>[...s.preEventDraws,...s.eventSamples]),disk:{initialPlay,nextid:101}},result.evidence.seed,['--cross-period-turn']);
  assert.equal(result.nowSeconds,world.nowSeconds+exactSeconds);assert.equal(native.nowSeconds,result.nowSeconds);
  for(const [i,s] of slices.entries()){
    const n=native.slices[i];
    assert.equal(n.preEvent.preEventDrawCount,s.preEventDraws.length,'draws '+i);
    assert.deepEqual(n.preEvent.wholesale,s.preEvent.market.wholesale);
    assert.equal(n.preEvent.csv,s.preEvent.market.originalWholesaleCsv);
    assert.deepEqual(n.ranges,s.eventDrawRanges);assert.deepEqual(n.logs,s.eventLogs);assert.deepEqual(n.eventState,s.eventState);
    sameShop(s.shop,n.shop);
  }
  assert.deepEqual(native.slices.at(-1).preEvent.town,result.period.town);
  assert.equal(native.slices.at(-1).preEvent.dtPeople,result.period.dtPeople);
  assert.equal(JSON.stringify(world),before);assert.deepEqual(projectR4CrossPeriodCandidate(input),result);
  const settlements=slices.filter(s=>s.dateupdate===1).length;
  assert.equal(result.period.settledCount,settlements);
  // The original rotates its three generations at every settlement.
  for(const [i,generation] of native.disk.generations.entries())
    assert.equal(generation['play.cgi']??null,i<settlements?initialPlay:generation['play.cgi']??null,'generation '+i);
  return {result,native,slices};
}
test('long source Turn without settlement matches native Perl for every span up to the boundary',async()=>{
  const ctx=await longTurnContext(),world=ctx.world({},{'plusup-tetu':1003000,happy:1090000});
  for(const span of [3601,8641,25999]){
    const got=projectR4NormalTurnCandidate({...ctx.common,world,exactSeconds:span}),e=got.evidence;
    const pre=longPerl('original-r4-p3-pre-event-overlay-probe.pl',{shop:world.shops[0],csv:world.market.originalWholesaleCsv,span,
      draws:e.preEventDraws,events:world.period.eventState,eventWire:wire(world.period.eventState),itemTypes:ctx.itemTypes},e.seed);
    assert.equal(pre.used,e.preEventDraws.length);assert.deepEqual(got.market.wholesale,pre.wholesale);
    const after=longPerl('original-r4-mixed-support-gate-probe.pl',{shop:pre.shop,eventWire:wire(world.period.eventState),
      startSeconds:world.nowSeconds,spanSeconds:span,samples:e.eventSamples},e.seed,['--normal-turn']);
    assert.deepEqual(after.ranges,e.eventDrawRanges);assert.deepEqual(after.logs,e.logs);
    assert.deepEqual(got.period.eventState,after.eventState);sameShop(got.shops[0],after.shop);
  }
  assert.throws(()=>projectR4NormalTurnCandidate({...ctx.common,world,exactSeconds:26000}),/period settlement/);
});
test('long source Turn settles once per elapsed period and matches native Perl including backup generations',async()=>{
  const ctx=await longTurnContext();
  const shape=(world,seconds)=>compareLongCrossing(ctx,world,seconds).slices.map(s=>[s.dateupdate,s.spanSeconds]);
  assert.deepEqual(shape(ctx.world({},{'plusup-tetu':1025990}),129600),[[1,26000],[0,103600]]);
  assert.deepEqual(shape(ctx.world(),26000+129600),[[1,26000],[1,129600]]);
  assert.deepEqual(shape(ctx.world({},{happy:1090000}),604800),[[1,26000],...Array(4).fill([1,129600]),[0,60400]]);
  assert.throws(()=>projectR4CrossPeriodCandidate({world:ctx.world(),exactSeconds:1209601,...ctx.common,reviewedPeriod:ctx.reviewedPeriod}),/bounded/);
});
test('an owner absent for more than seven days loses the shop exactly as in native Perl',async()=>{
  const ctx=await longTurnContext();
  const reviewedPeriod=reviewOriginalSoloPeriodPhaseChain({...boundarySources,readSource:source.originalDataReadSource,writeSource:source.originalDataWriteSource,configSource:source.originalConfigSource,includeReviewedSaleTax:true,includeReviewedActualCloseShop:true},{stableSingleSource:true});
  const reviewedCloseHash=reviewR4CloseArchiveHash({readSource:source.originalDataReadSource,turnSource:source.originalTurnSource,
    writeSource:source.originalDataWriteSource,userSource:await readPerl('pinned-user.cgi')});
  const reviewedArchive=reviewR4CloseShopArchiveSource({errorSource:await readPerl('pinned-error.cgi'),userSource:await readPerl('pinned-user.cgi')});
  const subdata=['100-wis.cgi','1001-wis.cgi','200-wis.cgi'],translations={'経営者不在':'沒有上線','%1が経営者不在のため閉店しました。':'%1因為沒有上線所以店鋪被關閉了。'};
  const project=(world,exactSeconds)=>projectR4CrossPeriodCandidate({world,exactSeconds,...ctx.common,reviewedPeriod,reviewedCloseHash,sessionFileNames:subdata});
  const codec={reviewed:reviewPeriodPlay({writeSource:source.originalDataWriteSource,incFuncSource:source.originalDataReadSource,
    detailSource:source.originalDetailSource,configSource:source.originalConfigSource},{crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true,signedCash:true}),townReview:diskReviews.town};
  const compare=(world,exactSeconds)=>{
    const before=JSON.stringify(world),result=project(world,exactSeconds),slices=result.evidence.slices;
    const initialPlay=serializePeriodPlay({...codec,world:{lasttime:world.nowSeconds,people:world.period.dtPeople,nextid:101,blockip:'',taxRate:0,state:world.period.town,town:{},
      events:world.period.eventState,wholesale:world.market.wholesale,wholesaleCsv:world.market.originalWholesaleCsv,shops:world.shops}});
    const native=longPerl('original-r4-mixed-support-gate-probe.pl',{eventWire:wire(world.period.eventState),startSeconds:world.nowSeconds,
      shop:world.shops[0],csv:world.market.originalWholesaleCsv,itemTypes:ctx.itemTypes,translations,
      settlement:{town:world.period.town,dtPeople:world.period.dtPeople,commandNowSeconds:result.nowSeconds,closure:true,subdata},
      slices:slices.map(s=>({spanSeconds:s.spanSeconds,dateupdate:s.dateupdate})),
      samples:slices.flatMap(s=>[...s.preEventDraws,...s.eventSamples]),disk:{initialPlay,nextid:101}},result.evidence.seed,['--cross-period-turn']);
    for(const [i,s] of slices.entries()){
      const n=native.slices[i];
      assert.equal(n.preEvent.preEventDrawCount,s.preEventDraws.length,'draws '+i);
      assert.deepEqual(n.preEvent.wholesale,s.preEvent.market.wholesale,'market '+i);assert.equal(n.preEvent.csv,s.preEvent.market.originalWholesaleCsv);
      assert.deepEqual(n.ranges,s.eventDrawRanges);assert.deepEqual(n.logs,s.eventLogs);assert.deepEqual(n.eventState,s.eventState);
      assert.equal(s.shop,null);assert.equal(n.shop,null);
    }
    assert.deepEqual(native.slices.at(-1).preEvent.town,result.period.town);
    assert.equal(native.slices.at(-1).preEvent.dtPeople,result.period.dtPeople);
    assert.deepEqual(result.shops,[]);assert.equal(native.disk.shops,0);assert.equal(result.period.settledCount,1);
    assert.equal(result.closure.shopId,100);assert.deepEqual(native.disk.subdata,['1001-wis.cgi','200-wis.cgi']);
    assert.deepEqual([...result.closure.effect.deletedSessions],['100-wis.cgi']);
    const archived=projectR4CloseShopArchiveGeneration({reviewed:reviewedArchive,effect:result.closure.effect,nowSeconds:result.nowSeconds,
      scriptName:'',remoteAddress:'',remoteHost:'',trueIp:'',user:''});
    assert.deepEqual(native.disk.archive,{'delete.cgi':archived.live.bytes});
    assert.ok(native.disk.rows.some(r=>r.includes('因為沒有上線所以店鋪被關閉了。')));
    // Only the one real settlement rotated a backup generation.
    assert.equal(native.disk.generations[0]['play.cgi'],initialPlay);assert.match(native.disk.generations[1]['play.cgi'],/^prior-/);
    assert.equal(JSON.stringify(world),before);assert.deepEqual(project(world,exactSeconds),result);
    return slices.map(s=>[s.dateupdate,s.spanSeconds]);
  };
  const absent=(fields={},events={})=>{const w=ctx.world({lastlogin:w0-604800,foundation:1,...fields},events);return w;};
  const w0=ctx.world().nowSeconds;
  assert.deepEqual(compare(absent(),26000),[[1,26000]]);
  assert.deepEqual(compare(absent({exp:{10:5},user:{},itemtoday:{10:3},itemyesterday:{10:1}},{'plusup-tetu':w0+25990}),200000),[[1,26000],[1,129600],[0,44400]]);
  assert.deepEqual(compare(absent({lastlogin:w0},{happy:w0+300000}),700000).length,7);
  assert.equal(compare(absent({lastlogin:w0}),1209600).length,11);
  // Exactly seven days, or a shop opened within twelve hours, stays open.
  assert.equal(project(absent({lastlogin:w0+26000-604800}),26000).shops.length,1);
  assert.equal(project(absent({foundation:w0-1000}),26000).shops.length,1);
  assert.equal(project(absent({lastlogin:w0+26000-604801}),26000).shops.length,0);
});
test('full source catalog and several shelves pass time, active EVENT and settlement like native Perl',async()=>{
  const ctx=await longTurnContext(),rules=ctx.metadata.saleRules,limits=ctx.marketStreet.reviewedGiftMapUse.limits;
  const stock=ids=>Array.from({length:79},(_,i)=>ids.includes(i+1)?Math.min(10,limits[i].limit):0);
  const shelves=(ids,extra={})=>({item:stock(ids),showcasecount:ids.length,showcase:ids,price:ids.map(id=>rules[id].unitPrice),...extra});
  // Every displayable item, four shelves at a time, crosses a settlement.
  const ids=Object.keys(rules).map(Number);
  for(let i=0;i<ids.length;i+=4){
    const world=ctx.world(shelves(ids.slice(i,i+4)));world.nowSeconds=1025000;
    compareLongCrossing(ctx,world,2000);
  }
  const mixed=ctx.world(shelves([79,10,1,40]),{'ken-sale':1200000,'boom-posyon':1030000});
  compareLongCrossing(ctx,mixed,90000);
  const same=ctx.world({...shelves([40,41]),showcasecount:3,showcase:[40,40,41],price:[1200,1300,1500]});
  compareLongCrossing(ctx,same,200000);
  const empty=ctx.world({...shelves([10]),showcasecount:2,showcase:[0,10],price:[0,5000]});
  compareLongCrossing(ctx,empty,30000);
  const legacy=ctx.world(shelves([79,10]));legacy.shops[0].id=1;
  assert.throws(()=>projectR4SortedInventoryPreEventTurn({...args(legacy,1,Array(121).fill(0),ctx.marketStreet),reviewedR4,reviewedDataRead,activeOrder:[]}));
});
