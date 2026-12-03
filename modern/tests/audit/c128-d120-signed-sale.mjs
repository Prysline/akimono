import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const root=resolve(process.argv[2]??'target');
const load=async p=>import(pathToFileURL(join(root,'modern/src',p)).href);
const {createStandardStreetModule}=await load('standard-street-module.mjs');
const {createPeriodMemoryWorld,createMemoryWorldAdapter,executeMemoryCommand,applyGameCommand}=await load('game-core-contract.mjs');
const {reviewOriginalPeriodBootstrap,createOriginalPeriodSeed}=await load('original-period-world-seed.mjs');
const {reviewR4SortedPreEvent,projectR4SortedInventoryPreEventTurn}=await load('original-r4-sorted-pre-event.mjs');
const {reviewR4PreEventItemOverlay}=await load('original-r4-pre-event-item-overlay.mjs');
const locations={
 itemDsl:'custom/inc-item-data.cgi',rebelDsl:'custom/inc-rebel-data.cgi',
 originalAdminInitSource:'modern/tests/original-perl/core-inc-admin-func.cgi',
 originalDataReadSource:'modern/tests/original-perl/inc-func.cgi',
 originalDataWriteSource:'modern/tests/original-perl/write.cgi',
 originalTurnSource:'modern/tests/original-perl/inc-turn.cgi',
 originalWholeSource:'modern/tests/original-perl/whole.cgi',
 originalConfigSource:'_config.cgi',
 originalCompilerSource:'modern/tests/original-perl/inc-makeitem.cgi',
 originalBuySource:'modern/tests/original-perl/buy-s.cgi',
 originalBuyItemSource:'modern/tests/original-perl/item.cgi',
 originalBuyCalcSource:'modern/tests/original-perl/calc.cgi',
 originalMarketSource:'modern/tests/original-perl/market.cgi',
 originalItemSource:'modern/tests/original-perl/item.cgi',
 originalDetailSource:'modern/tests/original-perl/core-detail.cgi',
 originalPeriodSource:'modern/tests/original-perl/period.cgi',
 originalUseSource:'modern/tests/original-perl/use.cgi',
 originalItemHelperSource:'modern/tests/original-perl/core-inc-item.cgi'
};
const pins={
 'custom/inc-item-data.cgi':'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',
 'custom/inc-rebel-data.cgi':'923634e58a05beca9ab004515fc7669d53a1ba3a',
 'modern/tests/original-perl/inc-turn.cgi':'b8a4980275f475a952846a8d6072fad45f8dff50',
 'modern/tests/original-perl/inc-func.cgi':'e7a8add7b0291901e71fe797783b664dff1568a0',
 'modern/tests/original-perl/original-r4-p3-pre-event-overlay-probe.pl':'e21213fa1b453bf542c294b44f46f51ef59a2e3d',
 'modern/tests/original-perl/OriginalR4PreEventHarness.pm':'8dac0fb2bf9869fd82e58d2d74e883652d9a9686',
 'modern/tests/original-perl/OriginalNaturalSalePlusHarness.pm':'28875c0036dd616489fc8e9dc5ca49cdb48745b3'
};
for(const [p,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,p));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,p);
}
const source=Object.fromEntries(await Promise.all(Object.entries(locations).map(async ([k,p])=>[k,await readFile(join(root,p),'utf8')])));
const street=createStandardStreetModule(source);
const reviewedR4=reviewR4SortedPreEvent({turnSource:source.originalTurnSource,detailSource:source.originalDetailSource,readSource:source.originalDataReadSource});
const reviewedDataRead=reviewR4PreEventItemOverlay({itemDsl:source.itemDsl,rebelDsl:source.rebelDsl,compilerSource:source.originalCompilerSource,turnSource:source.originalTurnSource,readSource:source.originalDataReadSource});
const item41=source.itemDsl.split(/^@@ITEM\b/m).find(b=>/^\s*no\s+41\s*$/m.test(b));
assert.ok(item41);
const unitPrice=Number(item41.match(/^\s*price\s+(\d+)\s*$/m)?.[1]);
assert.equal(unitPrice,1500);
assert.equal(street.reviewedB41.p3TurnItems.rules[41].unitPrice,unitPrice);

function fixture(){
 const period=createOriginalPeriodSeed(reviewOriginalPeriodBootstrap({
  periodSource:source.originalPeriodSource,adminSource:source.originalAdminInitSource,
  readSource:source.originalDataReadSource,writeSource:source.originalDataWriteSource,reviewedB41:street.reviewedB41
 }));
 const repository=createMemoryWorldAdapter(createPeriodMemoryWorld({
  worldId:'c128-controlled-source',streetId:'standard-street',nowSeconds:1000000,period
 }));
 const command=(kind,fields={},samples=null)=>{
  const world=repository.read(),base={kind,expectedRevision:world.revision,...fields};
  let req=base;
  if(samples!==null){
   req=null;
   for(let n=0;n<=samples.length;n++){
    const candidate={...base,...(n?{randomDraws:samples.slice(0,n)}:{})};
    if(applyGameCommand({world,streetModule:street,command:candidate}).ok){req=candidate;break;}
   }
   assert.ok(req,'source initialization draw prefix');
  }
  const result=executeMemoryCommand({repository,streetModule:street,command:req});
  assert.equal(result.ok,true,JSON.stringify(result.details));
 };
 command('initialize-source-market');
 command('open-shop',{shopId:1,ownerName:'來源工匠',shopName:'來源鍛造店'});
 command('reviewed-sparse-all-plus',{timespanSeconds:3600},Array(118).fill(0));
 const offer=street.quoteMarketOffer(repository.read(),10);
 assert.ok(offer.canBuy);
 command('market-buy',{shopId:1,itemId:10,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
 return structuredClone(repository.read());
}

function project(world,randomDraws,activeOrder){
 return projectR4SortedInventoryPreEventTurn({
  world,shopId:world.shops[0].id,minutes:60,randomDraws,reviewed:street.reviewedB41,
  reviewedAllPlus:street.reviewedAllPlus,compiled:street.reviewedGiftMapUse,
  reviewedB59Iron:street.reviewedB59Iron,reviewedB60Happy:street.reviewedB60Happy,
  reviewedB61Sword:street.reviewedB61Sword,reviewedB62Map:street.reviewedB62Map,
  reviewedB63Map:street.reviewedB63Map,reviewedNayuta:street.reviewedNayuta,
  reviewedR4,reviewedDataRead,activeOrder
 });
}

test('C128 D120 signed cash controlled source sale counts derive from actual frozen Perl stock and itemtoday, not a fixed one-sale assumption',{timeout:180000},()=>{
 const seed=fixture();
 const outcomes=[];
 for(const money of [-34748,34748]){
  for(const stock of [1,3]){
   const world=structuredClone(seed),shop=world.shops[0];
   Object.assign(shop,{money,showcase:[41],price:[Math.trunc(unitPrice/2)]});
   shop.item[40]=stock;
   const before=JSON.stringify(world),draws=[999999,...Array(120).fill(0)];
   // Original harness executes the frozen natural sale, callbacks, sort and PLUS.
   // It is a controlled projection oracle, not a legal acquisition or live Turn.
   const perl=JSON.parse(execFileSync('perl',['original-r4-p3-pre-event-overlay-probe.pl'],{
    cwd:join(root,'modern/tests/original-perl'),encoding:'utf8',timeout:30000,
    input:JSON.stringify({shop,csv:world.market.originalWholesaleCsv,span:3600,draws,events:world.period.eventState})
   }));
   const result=project(world,perl.consumed,perl.activeOrder),actual=result.shops[0];
   const sold=Number(perl.shop.itemtoday?.[41]??0)-Number(shop.itemtoday?.[41]??0);
   assert.equal(sold,stock-perl.shop.item[40],'source independent stock/sold-today reconciliation');
   assert.ok(sold>0&&sold<=stock,'non-vacuous bounded source sale');
   assert.equal(result.receipt.naturalSaleCount,sold,'receipt must represent source quantity');
   assert.equal(result.receipt.totalDraws,perl.used,'source RNG consumption');
   for(const key of ['money','rank','temprank','trush','saletoday','taxtoday','paytoday','time','point'])
    assert.equal(actual[key]??0,perl.shop[key]??0,key);
   for(const key of ['item','itemtoday','exp','job'])assert.deepEqual(actual[key]??{},perl.shop[key]??{},key);
   assert.ok(Math.abs(actual.costtoday-perl.shop.costtoday)<1e-8);
   assert.deepEqual(result.market.wholesale,perl.wholesale);
   assert.deepEqual(result.market.sparseWrittenSlots,perl.defined);
   assert.equal(result.market.originalWholesaleCsv,perl.csv);
   assert.equal(result.committable,false);assert.equal(result.nowSeconds,world.nowSeconds+3600);
   assert.equal(Object.hasOwn(result,'revision'),false);
   assert.equal(JSON.stringify(world),before);
   if(money<0)assert.ok(actual.money>money&&actual.money<0,'actual sale proceeds without clamping debt');
   const row={money,stock,sold,remaining:actual.item[40],moneyAfter:actual.money,saleDelta:actual.saletoday-shop.saletoday,taxDelta:actual.taxtoday-shop.taxtoday,draws:perl.used};
   outcomes.push(row);console.log('C128_SIGNED_SALE '+JSON.stringify(row));
  }
 }
 // Exact original failing scenario, independently derived above, must prove all 3 units sold.
 assert.deepEqual(outcomes.filter(r=>r.money<0).map(r=>r.sold),[1,3]);
});
