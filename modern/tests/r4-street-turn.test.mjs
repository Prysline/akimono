// A street with several shops: one source Turn compared with native Perl.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {createStandardStreetModule} from '../src/standard-street-module.mjs';
import {createPeriodMemoryWorld,createMemoryWorldAdapter,executeMemoryCommand} from '../src/game-core-contract.mjs';
import {reviewOriginalPeriodBootstrap,createOriginalPeriodSeed} from '../src/original-period-world-seed.mjs';
import {reviewR4SortedPreEvent} from '../src/original-r4-sorted-pre-event.mjs';
import {reviewR4PreEventItemOverlay} from '../src/original-r4-pre-event-item-overlay.mjs';
import {reviewR4HashPolicy} from '../src/original-r4-perl-hash-replay.mjs';
import {reviewOriginalR4DeclarativeEventCycle} from '../src/original-r4-declarative-event-cycle.mjs';
import {reviewOriginalR4MultiEventFixture} from '../src/original-r4-multi-event-order-fixture.mjs';
import {reviewOriginalSoloPeriodPhaseChain} from '../src/original-period-solo-chain.mjs';
import {loadStandardStreetModel} from '../src/standard-street-model.mjs';
import {reviewOriginalSupportEventCallbacks} from '../src/original-b57-support-event-callbacks.mjs';
import {reviewOriginalInstantEventCallbacks} from '../src/original-instant-event-callbacks.mjs';
import {reviewOriginalLotoStartfunc,LOTO_RANGE} from '../src/original-b58-loto-startfunc.mjs';
import {reviewOriginalB60HappyEvent} from '../src/original-b60-happy-event-nowfunc.mjs';
import {reviewR4CloseArchiveHash} from '../src/original-r4-close-archive-hash.mjs';
import {reviewNormalCommerceItems} from '../src/reviewed-normal-commerce-items.mjs';
import {reviewPeriodPlay,serializePeriodPlay} from '../src/original-r4-period-play-file.mjs';
import {reviewTownFiles} from '../src/original-r4-town-files.mjs';
import {projectR4StreetTurnCandidate,reviewR4StreetPrizes,reviewR4StreetArena} from '../src/original-r4-street-turn.mjs';
import {reviewR4StreetGuild,writeGuildFile,writeGuildLedger,parseGuildLedger} from '../src/original-r4-street-guild.mjs';
import {reviewPeriodLog,projectStreetTurnLogRows,localizeSettlementMessage} from '../src/original-r4-period-log-disk.mjs';
import {reviewR4StreetLord,EMPTY_ARMY_FILE} from '../src/original-r4-street-lord.mjs';
import {parseArmyFile} from '../src/original-r4-army-files.mjs';
import {projectR4CrossPeriodCandidate} from '../src/original-r4-cross-period-candidate.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),perlDir=path.join(root,'modern/tests/original-perl');
const perl=name=>readFile(path.join(perlDir,name),'utf8');
const [itemDsl,rebelDsl,configSource]=await Promise.all(['custom/inc-item-data.cgi','custom/inc-rebel-data.cgi','_config.cgi'].map(p=>readFile(path.join(root,p),'utf8')));
const [adminSource,readSource,writeSource,turnSource,wholeSource,compilerSource,buySource,itemSource,calcSource,marketSource,detailSource,periodSource,useSource,helperSource,showcaseSource,userSource,customSource]=
  await Promise.all(['core-inc-admin-func.cgi','inc-func.cgi','write.cgi','inc-turn.cgi','whole.cgi','inc-makeitem.cgi','buy-s.cgi','item.cgi','calc.cgi','market.cgi','core-detail.cgi','period.cgi','use.cgi','core-inc-item.cgi','sc-s.cgi','pinned-user.cgi','pinned-custom.cgi'].map(perl));
const street=createStandardStreetModule({itemDsl,rebelDsl,originalAdminInitSource:adminSource,originalDataReadSource:readSource,originalDataWriteSource:writeSource,
  originalTurnSource:turnSource,originalWholeSource:wholeSource,originalConfigSource:configSource,originalCompilerSource:compilerSource,originalBuySource:buySource,
  originalBuyItemSource:itemSource,originalBuyCalcSource:calcSource,originalMarketSource:marketSource,originalItemSource:itemSource,originalDetailSource:detailSource,
  originalPeriodSource:periodSource,originalUseSource:useSource,originalItemHelperSource:helperSource,originalShowcaseSource:showcaseSource,enableReviewedMarketCommerce:true});
const src={itemDsl,rebelDsl,turnSource,compilerSource,readSource,writeSource,detailSource,compiledCatalog:street.reviewedEventCatalog},stable={stableSingleSource:true};
const reviewedDataRead=reviewR4PreEventItemOverlay(src),support=reviewOriginalSupportEventCallbacks(src,stable);
const common={street,reviewedDataRead,reviewedHash:reviewR4HashPolicy(src),reviewedR4:reviewR4SortedPreEvent(src,stable),
  reviewedEvents:reviewOriginalR4MultiEventFixture({...src,reviewedSeven:reviewOriginalR4DeclarativeEventCycle({...src,reviewedParams:reviewedDataRead.params}),
    reviewedSupportCallbacks:support,reviewedInstantCallbacks:reviewOriginalInstantEventCallbacks(src,stable),
    reviewedLotoCallbacks:reviewOriginalLotoStartfunc({...src,reviewedMarket11:street.reviewedMarketBuy11,reviewedSupportCallbacks:support},stable),
    reviewedHappyEvent:reviewOriginalB60HappyEvent(src,stable),reviewedIronEvent:street.reviewedB59Iron,reviewedSwordEvent:street.reviewedB61Sword,reviewedManualEvents:reviewedDataRead.manual},stable),
  reviewedPeriod:reviewOriginalSoloPeriodPhaseChain({periodSource,configSource,itemDsl,model:loadStandardStreetModel(itemDsl,rebelDsl),compilerSource,
    originalAddItemSource:useSource,detailSource,readSource,writeSource,adminSource,bootstrapMeta:'500000,100,,0,0:0:0:0:5001:0:5001:0:0:2000:0',
    compiledLimits:street.reviewedGiftMapUse.limits.map(x=>x.limit),includeReviewedDignity:true,includeReviewedShopExpiry:true,includeReviewedSaleTax:true,includeReviewedActualCloseShop:true},stable),
  reviewedCloseHash:reviewR4CloseArchiveHash({readSource,turnSource,writeSource,userSource}),
  reviewedPrizes:reviewR4StreetPrizes({itemDsl,limits:street.reviewedGiftMapUse.limits})};
const metadata=reviewNormalCommerceItems({itemDsl,compilerSource,turnSource,showcaseSource}),rules=metadata.saleRules;
const codec={reviewed:reviewPeriodPlay({writeSource,incFuncSource:readSource,detailSource,configSource},{crossPeriod:true,ordinaryMultiShelf:true,stableMultiSource:true,signedCash:true}),
  townReview:reviewTownFiles({custom:customSource,read:readSource,write:writeSource})};
const logReview=reviewPeriodLog({log:await perl('pinned-log.cgi'),period:periodSource,dsl:itemDsl,config:configSource},stable);
const wire=state=>Object.entries(state).flat().join(',');

const template=(()=>{
  const repository=createMemoryWorldAdapter(createPeriodMemoryWorld({worldId:'street-turn',streetId:'standard-street',nowSeconds:1000000,
    period:createOriginalPeriodSeed(reviewOriginalPeriodBootstrap({periodSource,adminSource,readSource,writeSource,reviewedB41:street.reviewedB41}))}));
  for(const command of [{kind:'initialize-source-market'},{kind:'open-shop',shopId:1,ownerName:'a',shopName:'a'},{kind:'reviewed-sparse-all-plus',timespanSeconds:3600,randomDraws:Array(59).fill(0)}]){
    let result;
    for(let n=command.randomDraws?59:0;n<=118;n++){
      result=executeMemoryCommand({repository,streetModule:street,command:{...command,expectedRevision:repository.read().revision,...(command.randomDraws?{randomDraws:Array(n).fill(0)}:{})}});
      if(result.ok||!command.randomDraws)break;
    }
    assert.equal(result.ok,true,JSON.stringify(result.details));
  }
  return repository.read();
})();
const start=template.nowSeconds;
// shelves: [ITEM, price rate, stock]
function shop(i,shelves=[],fields={},items={}){
  const item=Array(79).fill(0);item[62]=1;item[78]=5;
  for(const [id,,stock] of shelves)item[id-1]=stock;
  for(const [id,n] of Object.entries(items))item[id-1]=n;
  const count=Math.max(1,shelves.length);
  return {...structuredClone(template.shops[0]),id:100+i,name:'owner'+i,shopname:'第'+i+'商店',item,showcasecount:count,
    showcase:Array.from({length:count},(_,n)=>shelves[n]?.[0]??0),price:Array.from({length:count},(_,n)=>shelves[n]?Math.trunc(rules[shelves[n][0]].unitPrice*shelves[n][1]):0),
    pass:'',comment:'',remoteaddr:'',dignity:0,rankingcount:0,rankingyesterday:0,profitstock:0,taxmode:0,drmoney:0,trush:0,guild:'',blocklogin:'',nocheckip:'',job:'',
    exp:{},user:{},itemtoday:{},itemyesterday:{},...fields};
}
const world=(shops,events={},fields={})=>({...structuredClone(template),shops,period:{...structuredClone(template.period),eventState:events},...fields});
const native=(input,seed)=>new Promise((resolve,reject)=>{
  const child=execFile('perl',['original-r4-mixed-support-gate-probe.pl','--cross-period-turn'],{cwd:perlDir,encoding:'utf8',maxBuffer:64*1024*1024,
    env:{...process.env,PERL_HASH_SEED:seed,PERL_PERTURB_KEYS:'0'}},(error,stdout,stderr)=>error?reject(new Error(stderr||error.message)):resolve(JSON.parse(stdout)));
  child.stdin.end(JSON.stringify(input));
});
function sameShops(actual,expected,label){
  assert.deepEqual(actual.map(s=>s.id),expected.map(s=>s.id),label+' order');
  for(const [i,shop] of actual.entries())for(const [key,value] of Object.entries(shop)){
    if(key==='costtoday')assert.ok(Math.abs(value-expected[i][key])<1e-6,label+' '+key);
    else assert.deepEqual(value,expected[i][key],label+' shop '+shop.id+' '+key);
  }
}
const arenaReview={reviewedArena:reviewR4StreetArena({periodSource,funcSource:readSource})};
// The probe's money label is the bare number; the label is compared in b82.
const bare2=row=>[...row.slice(0,-1),bare(row.at(-1))];
const bare=text=>text.startsWith('賽龍收支')||text.endsWith('分配給居民了。')?text.replace(/[\\,]/g,''):text;
const guildReview={reviewedGuild:reviewR4StreetGuild({guildSource:await perl('pinned-guild.cgi'),guildsubSource:await perl('pinned-guildsub.cgi'),periodSource})};
const guildDefinition=([,shortname,dealrate,feerate])=>'name=正式'+shortname+'\nshortname='+shortname+'\ndealrate='+dealrate+'\nfeerate='+feerate+'\nmember=會員\n';
const lordReview={reviewedLord:reviewR4StreetLord({...src,periodSource,configSource})};
const armyOf=(bytes,ids)=>parseArmyFile(bytes,ids);
async function compare(w,exactSeconds,{subdata=[],arena=null,guild=null,lord=null}={}){
  const extra={...(lord?{...lordReview,lord}:{}),...(arena?{...arenaReview,arena}:w.shops.some(s=>s.drmoney)?arenaReview:{}),...(guild?{...guildReview,guildFiles:guild.files,guild:guild.input}:{})};
  const before=JSON.stringify(w),result=projectR4StreetTurnCandidate({world:w,exactSeconds,...common,...extra,sessionFileNames:subdata}),slices=result.evidence.slices;
  const translations={'%1%2が不穏な動きを見せています。':'%1%2已經開始出現不穩定的跡象了。','%1%2が街に攻め込み，反乱を起こしました！':'%1%2入侵了街道，叛亂發生了！','%1%2が攻める時機をうかがっているようです。':'%1%2似乎在等待合適的攻擊時機。','ドラゴンレースの収支':'賽龍收支','経営者不在':'沒有上線','%1が経営者不在のため閉店しました。':'%1因為沒有上線所以店鋪被關閉了。','ギルド「%1」は滅びました。':'商會「%1」已被消滅。','ギルド「%1」が結成されました。':'商會「%1」被建立了。'};
  // The street says when a rumour about a trade is over; the original forgets to.
  const rumour=new Set(Object.values(reviewedDataRead.manual.endMessages)),spoken=logs=>logs.filter(l=>!rumour.has(l[2]));
  const samples=slices.flatMap(s=>s.draws.map((n,i)=>s.ranges[i]===LOTO_RANGE?{range:LOTO_RANGE,result:n}:n));
  const initialPlay=serializePeriodPlay({...codec,world:{lasttime:w.nowSeconds,people:w.period.dtPeople,nextid:200,blockip:'',taxRate:0,state:w.period.town,town:{},
    events:w.period.eventState,wholesale:w.market.wholesale,wholesaleCsv:w.market.originalWholesaleCsv,shops:w.shops}});
  const n=await native({eventWire:wire(w.period.eventState),startSeconds:w.nowSeconds,shops:w.shops,csv:w.market.originalWholesaleCsv,itemTypes:metadata.items.map(x=>x.type),
    translations,...(slices[0].dateupdate?{}:{postSettlement:1}),settlement:{town:w.period.town,dtPeople:w.period.dtPeople,commandNowSeconds:result.nowSeconds,closure:true,subdata,...(lord?{lord:{taxRate:lord.taxRate,armyBytes:lord.armyBytes??EMPTY_ARMY_FILE}}:{}),...(arena?{arena:arena.map(r=>r.join('\t')+'\n').join('')}:{}),...(guild?{guild:{...guild.files,rebuild:guild.input?.rebuild??false,common:Object.fromEntries(guild.common.map(r=>[r[0],guildDefinition(r)]))}}:{})},
    slices:slices.map(s=>({spanSeconds:s.spanSeconds,dateupdate:s.dateupdate})),samples,disk:{initialPlay,nextid:200}},result.evidence.seed);
  for(const [i,s] of slices.entries()){
    const p=n.slices[i];
    assert.equal(p.preEvent.preEventDrawCount,s.preEventDraws,'draws '+i);
    assert.deepEqual(p.preEvent.wholesale,s.market.wholesale,'market '+i);assert.equal(p.preEvent.csv,s.market.originalWholesaleCsv);
    sameShops(s.preEventShops,p.preEvent.shops,'pre '+i);
    if(s.settlement){
      assert.deepEqual(p.preEvent.town,s.settlement.town);assert.equal(p.preEvent.dtPeople,s.settlement.dtPeople);
      assert.deepEqual(p.preEvent.preEventLogs.map(l=>[l[0],l[1],l.length===3||l[3]===1?l[2]:l[3]]),s.settlement.logs.map(([a,b,m])=>[a,b,bare(m)]),'settlement logs '+i);
    }
    assert.deepEqual(p.logs.map(l=>[l[0],l[1],l.length===3?l[2]:l[2]]),spoken(s.eventLogs).map(([a,b,m])=>[a,b,bare(m)]),'event logs '+i);assert.deepEqual(p.eventState,s.eventState);
    sameShops(s.shops,p.shops,'end '+i);
    if(lord)for(const [k,v] of Object.entries(s.town))assert.equal(Number(p.town[k]??0),v,'town '+k+' '+i);
  }
  assert.equal(n.nowSeconds,result.nowSeconds);assert.equal(JSON.stringify(w),before,'input unchanged');
  assert.deepEqual(projectR4StreetTurnCandidate({world:w,exactSeconds,...common,...extra,sessionFileNames:subdata}),result);
  assert.equal(n.disk.shops,result.shops.length);
  if(lord){
    const ids=result.shops.map(s=>s.id);assert.equal(n.disk.lord.taxRate,result.lord.taxRate,'tax rate');
    assert.deepEqual(armyOf(result.lord.armyBytes??lord.armyBytes??EMPTY_ARMY_FILE,ids),armyOf(n.disk.lord.army,ids),'army.cgi');
    if(slices.at(-1).town)for(const k of Object.keys(result.period.town))assert.equal(result.period.town[k],slices.at(-1).town[k],k);
  }
  if(guild){
    const rows=text=>text.split(/(?<=\],)/).map(r=>r.replace(/^.*%GUILD=\(|\);1;$/gs,'')).filter(Boolean).sort();
    const ledger=Object.fromEntries(n.disk.live['guildbal.cgi'].split('\n').filter(Boolean).map(l=>{const [c,...p]=l.split('\t'),o={};for(let i=0;i<p.length-1;i+=2)o[p[i]]=Number(p[i+1]);return [c,o];}));
    assert.deepEqual(Object.fromEntries(parseGuildLedger(result.guild.files.ledger)),ledger,'guildbal.cgi');
    assert.deepEqual(rows(result.guild.files.definitions??guild.files.definitions),rows(n.disk.live['guild.cgi']),'guild.cgi');
    assert.deepEqual(n.disk.common,guild.common.map(r=>r[0]).filter(c=>!result.guild.dissolved.includes(c)),'shared definitions');
    for(const s of result.shops)assert.deepEqual(n.disk.members[s.id],[s.guild,s.user._so_e??null]);
  }
  const {rows}=n.disk;
  const local=spoken(projectStreetTurnLogRows({reviewed:logReview,candidate:result}).map(r=>bare2(r.trimEnd().split('\t').slice(1))));
  // The harness logger reads a fourth argument that the lottery opening does
  // not pass, so its text is taken from the EVENT comparison above.
  assert.deepEqual(rows.slice(0,local.length).map(r=>r.trimEnd().split('\t').slice(1)).map(r=>r.length===2?[...r,'抽獎卷的開獎開始了']:[...r.slice(0,-1),localizeSettlementMessage(r.at(-1))]),local,'log file rows');for(const c of result.closures)assert.ok(rows.some(r=>r.includes(w.shops.find(s=>s.id===c.shopId).shopname+'因為沒有上線')));
  return {result,native:n,slices};
}
const lively=()=>[
  shop(0,[[10,1,20]],{rank:6000,rankingyesterday:1},{11:3}),
  shop(1,[[10,0.8,15],[40,1.2,30]],{rank:3000,rankingyesterday:2,money:-4000},{64:1}),
  shop(2,[[1,1,100],[2,0.9,80],[3,1,50]],{rank:90}),
  shop(3,[[70,1,1]],{rank:9900,dignity:30,exp:{10:200}},{11:2}),
  shop(4,[],{rank:50}),
];
test('several shops share demand, market caps and one original EVENT loop like native Perl',async()=>{
  const spans=[301,60,3600,25999];
  await Promise.all(spans.map(async span=>{
    const {slices}=await compare(world(lively(),span===301?{}:{'plusup-tetu':start+900000,happy:start+1000}),span);
    assert.equal(slices.length,1);
  }));
});
test('time goes on in a street without any popularity, where native Perl divides by zero',async()=>{
  const shops=[0,1].map(i=>shop(i,[[10,1,20],[40,1,30]],{rank:0,rankingyesterday:i+1})),w=world(shops);
  await assert.rejects(compare(w,301),/Illegal division by zero/);
  const result=projectR4StreetTurnCandidate({world:w,exactSeconds:301,...common});
  assert.equal(result.nowSeconds,start+301);assert.ok(result.shops.some(s=>s.rank>0));
  // The next turn is an ordinary one again.
  await compare(world(result.shops.map((s,i)=>({...s,rankingyesterday:i+1}))),301);
});
test('a rumour about a trade costs its sellers popularity for its time like native Perl',async()=>{
  const {rules:points,endMessages}=reviewedDataRead.manual,sellers=()=>Object.values(points).map((rows,i)=>
    shop(i,rows.slice(0,3).map((r,n)=>[r.itemId,1,40+n*20]),{rank:3000+i*2000,rankingyesterday:i+1}));
  const all=Object.fromEntries(Object.keys(points).map((code,i)=>[code,start+1000+i*3000]));
  const [quiet,loud,ended]=await Promise.all([compare(world(sellers()),3600),compare(world(sellers(),{...all,happy:start+90000,'ken-sale':start+80000}),3600),compare(world(sellers(),all),200000)]);
  const ranks=r=>r.result.shops.reduce((n,s)=>n+s.rank,0);assert.ok(ranks(loud)<ranks(quiet));
  assert.deepEqual(loud.slices[0].eventLogs.map(l=>l[2]).filter(m=>Object.values(endMessages).includes(m)),[endMessages['kill-ken']]);
  assert.deepEqual(Object.keys(all).filter(code=>Object.hasOwn(loud.result.period.eventState,code)).sort(),['kill-tate','kill-tue','kill-yoroi']);
  assert.ok(Object.keys(all).every(code=>!Object.hasOwn(ended.result.period.eventState,code)));
});
test('a street settlement ranks, awards, taxes and decays every shop like native Perl',async()=>{
  const lots=Array.from({length:23},(_,i)=>shop(i,i%3?[[i%2?10:40,1,i%2?i%20:5+i]]:[],{rank:100*i,rankingyesterday:i%5?23-i:0,dignity:i%4*9,profitstock:i*30000}));
  const [first,,wide]=await Promise.all([compare(world(lively()),26000),compare(world(lively(),{happy:start+300000}),200000),compare(world(lots),26001)]);
  assert.equal(first.result.shops.length,5);
  assert.deepEqual(first.result.shops.map(s=>s.rankingyesterday).sort(),[1,2,3,4,5]);
  assert.equal(first.slices[0].settlement.receipts.length,5);
  assert.equal(wide.slices[0].settlement.logs.filter(l=>l[2].startsWith('作為特別獎')&&l[0]===2).length,2);
});
test('one, several or all absent owners lose their shops in the same settlement like native Perl',async()=>{
  const gone={lastlogin:start-604800,foundation:1},stay={lastlogin:start+200000-604800,foundation:1};
  const row=(i,fields)=>shop(i,[[10,1,5+i]],{rank:1000*i,...fields});
  const subdata=['100-wis.cgi','101-wis.cgi','102-wis.cgi','1001-wis.cgi'];
  const [some,all]=await Promise.all([
    compare(world([row(0,gone),row(1,stay),row(2,gone),row(3,{lastlogin:start,foundation:1})]),200000,{subdata}),
    compare(world([row(0,gone),row(1,gone)],{'plusup-tetu':start+25990}),160000,{subdata}),
  ]);
  assert.deepEqual(some.result.closures.map(c=>c.shopId).sort(),[100,102]);assert.deepEqual(some.result.shops.map(s=>s.id).sort(),[101,103]);
  assert.deepEqual(some.native.disk.subdata,['1001-wis.cgi','101-wis.cgi']);
  assert.deepEqual(all.result.shops,[]);assert.equal(all.result.period.settledCount,1);
});
test('long several-shop Turns match native Perl through every per-shop EVENT callback',async()=>{
  const seen=new Set(),at=start+1209600;
  const runs=await Promise.all(['a','b','c','d'].map(name=>compare({...world(lively().map(s=>({...s,lastlogin:at})),{'ken-sale':start+500000}),worldId:'street-turn-'+name},1209600)));
  for(const {slices} of runs)for(const s of slices)for(const [,,m] of s.eventLogs)
    for(const [key,text] of [['loto','抽獎卷的開獎'],['win','抽中了'],['theft','被偷了'],['guard','被制止了'],['robbery','被搶了'],['fund','補助金'],['fame','雜誌上介紹']])if(m.includes(text))seen.add(key);
  assert.equal(runs[0].slices.length,11);
  for(const key of ['loto','theft','robbery','fund','fame'])assert.ok(seen.has(key),key+' of '+[...seen]);
});
test('arena wins and purchases reach each shop at the settlement like native Perl',async()=>{
  const at=start,rows=()=>[shop(0,[[10,1,20]],{rank:6000,rankingyesterday:1,drmoney:-700000}),shop(1,[[10,1,5]],{rank:3000}),shop(2,[],{rank:20,money:1000,lastlogin:at})];
  const arena=[[100,-1000000],[101,2500000],[101,-500000],[102,-500000],[149,900000]];
  const gone=rows().map(s=>s.id===101?{...s,lastlogin:start-604800,foundation:1}:s);
  const [many,closed,alone,after]=await Promise.all([compare(world(rows()),26000,{arena}),compare(world(gone),26000,{arena}),
    compare(world([rows()[0]]),26000,{arena:[[100,30000]]}),compare(world(rows()),26000)]);
  assert.deepEqual(Object.fromEntries(many.result.shops.map(s=>[s.id,s.drmoney])),{100:-1700000,101:2000000,102:-500000});
  assert.ok(many.result.shops.every(s=>!Object.hasOwn(s,'dragon')));assert.ok(many.result.shops.find(s=>s.id===102).money<0);
  assert.deepEqual(closed.result.closures.map(c=>c.shopId),[101]);assert.equal(alone.result.shops[0].drmoney,-670000);assert.equal(after.result.shops.find(s=>s.id===100).drmoney,-700000);
  // Without a settlement, or with two, the payments stay in the shared file.
  for(const seconds of [301,200000])assert.throws(()=>projectR4StreetTurnCandidate({world:world(rows()),exactSeconds:seconds,...common,...arenaReview,arena}),/one settlement/);
  assert.throws(()=>projectR4StreetTurnCandidate({world:world(rows()),exactSeconds:26000,...common}),/stable street/);
});
test('guild fees, decay, dissolution and founding follow native Perl',async()=>{
  const A=['aka','紅之會',300,30],B=['ao','青之會',100,500],C=['shin','新會',10,10],map=rows=>new Map(rows.map(([c,shortname,dealrate,feerate])=>[c,{shortname,dealrate,feerate}]));
  const files=(rows,data)=>({definitions:writeGuildFile(map(rows)),ledger:writeGuildLedger(new Map(Object.entries(data)),rows.map(r=>r[0]))});
  const rows=()=>[shop(0,[[10,1,20]],{rank:6000,rankingyesterday:1,guild:'aka',user:{_so_e:'軍師'},saletoday:7654321}),shop(1,[[10,1,5]],{rank:3000,guild:'ao',saletoday:999,user:{_so_e:'團長'}}),
    shop(2,[],{rank:20,guild:'aka',saletoday:90000000,dignity:30}),shop(3,[],{rank:10}),shop(4,[],{rank:5,guild:'shin',saletoday:500000})];
  const data={aka:{money:50000,in:7,out:8,atk:990,def:980},ao:{money:-5,in:1,out:2,atk:3}};
  const live=[A,B],both=files(live,data);
  const [settle,two,founded,plain,ended,closed]=await Promise.all([
    compare(world(rows()),26000,{guild:{files:both,common:live,input:{rows:live,rebuild:false}}}),
    compare(world(rows()),160000,{guild:{files:both,common:live,input:{rows:live,rebuild:false}}}),
    compare(world(rows()),301,{guild:{files:both,common:[...live,C],input:{rows:[...live,C],rebuild:true}}}),
    compare(world(rows()),301,{guild:{files:both,common:live,input:null}}),
    compare(world(rows()),26000,{guild:{files:both,common:[A,C],input:{rows:[A,C],rebuild:true}}}),
    compare(world(rows().map(s=>s.id===100?{...s,lastlogin:start-604800,foundation:1}:s)),26000,{guild:{files:files(live,{}),common:live,input:{rows:live,rebuild:false}}}),
  ]);
  // The definition goes at once, the members learn at the next list refresh.
  assert.deepEqual(settle.result.guild.dissolved,['ao']);assert.equal(settle.result.shops.find(s=>s.id===101).guild,'ao');
  assert.ok(parseGuildLedger(settle.result.guild.files.ledger).get('aka').money>2900000);assert.equal(two.result.guild.dissolved.length,1);
  assert.deepEqual(founded.result.guild.logs,[[1,0,'商會「新會」被建立了。']]);assert.equal(plain.result.guild.files.definitions,null);
  assert.equal(ended.result.shops.find(s=>s.id===101).guild,'');assert.deepEqual(closed.result.closures.map(c=>c.shopId),[100]);
  for(const extra of [{},{...guildReview},{...guildReview,guildFiles:both,guild:null}])
    assert.throws(()=>projectR4StreetTurnCandidate({world:world(rows()),exactSeconds:26000,...common,...extra}),/guild|stable street/);
});
const ruled=(shops,fields,events={},extra={})=>{const w=world(shops,events);return {...w,...extra,period:{...w.period,town:{...w.period.town,...fields}}}};
test('a lord taxes sales, keeps the army and faces unrest like native Perl',async()=>{
  const calm={leader:101,money:90000000,develop:9000,safety:9000,devem:5000000,safem:4000000,army:12000,robina:300};
  const taxed=()=>lively().map((s,i)=>({...s,lastlogin:start+200000,taxmode:[0,1,2,0,2][i]}));
  const seen=new Set(),note=r=>{for(const s of r.slices)for(const [,,m] of s.settlement?.logs??[])for(const k of ['不穩定','叛亂發生了','合適的攻擊時機','給料'])if(m.includes(k))seen.add(k);return r};
  const [short,settled,poor,gone]=(await Promise.all([
    compare(ruled(taxed(),calm),3600,{lord:{taxRate:40,armyBytes:null}}),
    compare(ruled(taxed(),calm),200000,{lord:{taxRate:13,armyBytes:'100,700\n\n'}}),
    compare(ruled(taxed(),{...calm,money:1000,army:60000}),26000,{lord:{taxRate:5,armyBytes:null}}),
    compare(ruled(taxed().map(s=>s.id===101?{...s,lastlogin:start-604800,foundation:1}:s),calm),26000,{lord:{taxRate:20,armyBytes:null}}),
    ...['a','b','c','d','e','f','g','h'].map((n,i)=>compare(ruled(taxed(),{...calm,money:i<3?46500000:0,develop:i<3?7000:1000,safety:i<3?7000:1000,devem:0,safem:0},{},{worldId:'lord-'+n}),26000,{lord:{taxRate:20,armyBytes:null}})),
  ])).map(note);
  assert.ok(short.result.shops.find(s=>s.id===104).taxtoday>=0);assert.ok(settled.slices.some(s=>s.settlement&&s.settlement.town.robina===0&&s.settlement.town.army===12300));
  assert.ok(settled.slices.some(s=>s.settlement?.town.in>0));assert.ok(poor.result.period.town.army<=20100);assert.equal(gone.result.period.town.army,0);assert.equal(gone.result.period.town.leader,101);
  for(const k of ['不穩定','叛亂發生了','合適的攻擊時機','給料'])assert.ok(seen.has(k),k+' of '+[...seen]);
});
test('a rebellion fights, ends and crowns a lord like native Perl',async()=>{
  const base={leader:104,money:7654321,develop:6000,safety:6000,army:9000,robina:500},until={rebel:start+259200};
  const rows=()=>lively().map((s,i)=>({...s,lastlogin:start+400000,taxmode:i%3}));
  const run=(fields,army,seconds,events=until,shops=rows(),name='r')=>compare(ruled(shops,{...base,...fields},events,{worldId:'rebel-'+name}),seconds,{lord:{taxRate:30,armyBytes:army}});
  const [fight,happy,crushed,won,tie,own,npc,alone,extended,expired,missing]=await Promise.all([
    run({},'100,4000,102,3000,103,900,199,55\n100,102,199\n',3600),
    run({army:20000,robinb:8000},'100,4000\n100\n',3600,{...until,happy:start+300000,'ken-sale':start+200000}),
    run({},'100,900,103,5000\n100\n',3600),
    run({army:100,robina:200},'100,9000,102,3000\n102,100\n',3600),
    run({army:300,robina:0},'100,3000,102,3000\n102,100\n',3600),
    run({army:300,robina:0},'100,3000,104,9000\n104,100\n',3600),
    run({army:300,robina:0,robinb:10000},'100,3000\n100\n',3600),
    run({leader:100,army:300,robina:0},'100,9000\n100\n',3600,until,[rows()[0]]),
    run({army:500000,money:900000000},'100,90000,102,80000\n100,102\n',200000),
    run({army:500000},'100,90000\n100\n',1200,{rebel:start+600}),
    run({robinb:9000},'103,20\n100,103\n',3600),
  ]);
  const lead=r=>r.result.period.town.leader,on=r=>Boolean(r.result.period.eventState.rebel);
  assert.deepEqual([fight,happy,crushed,won,tie,own,npc,alone].map(on),[true,true,false,false,false,false,false,false]);
  assert.deepEqual([crushed,won,tie,own,npc,alone].map(lead),[104,100,lead(tie),100,0,0]);assert.ok([100,102].includes(lead(tie)));
  assert.equal(npc.result.lord.taxRate,0);assert.equal(won.result.lord.taxRate,30);
  assert.ok(extended.result.period.eventState.rebel>start+259200);assert.equal(on(expired),false);assert.equal(expired.result.lord.armyBytes,null);assert.ok(on(missing));
  for(const args of [{lord:{taxRate:0,armyBytes:null}},{...lordReview,lord:{taxRate:41,armyBytes:null}},{}])
    assert.throws(()=>projectR4StreetTurnCandidate({world:ruled(rows(),base,until),exactSeconds:3600,...common,...args}),/R4/);
});
test('one shop gives the same street result as the reviewed single-shop projector',()=>{
  const w=world([lively()[1]]),{reviewedPrizes,...single}=common;
  const a=projectR4StreetTurnCandidate({world:w,exactSeconds:26000,...common});
  assert.throws(()=>projectR4StreetTurnCandidate({world:{...w,shops:[{...w.shops[0],id:1}]},exactSeconds:301,...common}),/stable street/);
  assert.equal(projectR4CrossPeriodCandidate({world:w,exactSeconds:26000,...single}).shops[0].id,a.shops[0].id);
  // A rumour runs in a street of one shop as well, and ends there.
  const {rules,endMessages}=reviewedDataRead.manual,sword=rules['kill-ken'][2].itemId,lone=world([shop(0,[[sword,1,90]],{rank:5000})],{'kill-ken':start+9000});
  const calm=projectR4CrossPeriodCandidate({world:world(lone.shops),exactSeconds:26000,...single}),loud=projectR4CrossPeriodCandidate({world:lone,exactSeconds:26000,...single});
  assert.equal(Object.hasOwn(loud.period.eventState,'kill-ken'),false);assert.ok(loud.shops[0].rank<=calm.shops[0].rank);
  assert.ok(JSON.stringify(loud.evidence??loud).includes(endMessages['kill-ken']));
});
