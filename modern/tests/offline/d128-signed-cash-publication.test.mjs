import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStandardStreetModule} from '../../src/standard-street-module.mjs';
import {createPeriodMemoryWorld,createSourceReviewedMemoryWorldAdapter,executeMemoryCommand,encodeMemorySnapshot,applyGameCommand} from '../../src/game-core-contract.mjs';
import {reviewOriginalPeriodBootstrap,createOriginalPeriodSeed} from '../../src/original-period-world-seed.mjs';
import {beginReviewedWorldHistory,appendReviewedWorldHistory,verifyReviewedWorldHistory} from '../../src/reviewed-world-time-history.mjs';
import {createReviewedHistoryCheckpointStore} from '../../src/reviewed-history-checkpoint-store.mjs';
import {isReviewedOrdinaryCommand} from '../../src/reviewed-ordinary-command-policy.mjs';
import {createLocalWorldSaveStore} from '../../src/local-world-save-store.mjs';
import {createIndependentPeriodDiskStore,independentPeriodDiskDigest,PERIOD_DISK_DIRECTORY} from '../../src/r4-independent-period-disk-store.mjs';
import {createOwnerCredentialRecord,createCommittedOwnerCredentialReader,createCredentialOwnerAuthenticator,verifyOwnerCredential} from '../../src/r4-owner-credential-record.mjs';
import {createStableOwnerSessions} from '../../src/r4-stable-owner-sessions.mjs';
import {createAccountWorldPublisher} from '../../src/r4-account-world-publisher.mjs';
import {loadNormalCommerceAuditSources} from '../support/r4-source-inputs.mjs';
import {normalizeLocalSourceText} from '../../src/local-source-text.mjs';

// D128: real reviewed account publisher and signed disk, controlled clock.
// No fabricated shop cash, inventory, checkpoint, random tape or replay anchor.
// The fixed test world must succeed as-is; any source boundary failure remains red.
test('D128 legal purchases, settlement debt, authenticated recovery and subsequent committed Turn', {timeout: 1200000}, async t=>{
 const platformMode=false,sourceTimeHttp=true,exactTime=true,stableWork=false,stableDiscard=true,stableHttp=false,stableSweep=false,stableRead=true,stableVariants=true,stableBuy=true,stableGift=true;
 const directory=await mkdtemp(join(tmpdir(),'akimono-register-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
 const read=async p=>normalizeLocalSourceText(await readFile(new URL(p,import.meta.url),'utf8'));
 const membershipSource=await read('../original-perl/pinned-membership-user.cgi'),loginSource=await read('../original-perl/pinned-login.cgi'),ipSource=await read('../original-perl/pinned-ip.cgi'),mainSource=await read('../original-perl/core-main.cgi'),nameSource=await read('../original-perl/core-name.cgi');
 const opts={...sources,...(stableRead?{originalStockViewSource:await read('../original-perl/core-stock.cgi'),originalMarketSurveySource:await read('../original-perl/core-shop-c.cgi'),originalItemDetailViewSource:await read('../original-perl/core-item-detail.cgi'),originalShowcaseViewSource:await read('../original-perl/core-inc-sc.cgi'),originalBalanceViewSource:await read('../original-perl/core-balance.cgi'),originalInfoViewSource:await read('../original-perl/core-inc-info.cgi')}:{}) ,...((stableGift||stableVariants)?{originalUseSubmitSource:await read('../original-perl/core-item-s.cgi')}:{}) ,enableReviewedStableGiftVariants:stableVariants||stableHttp,enableReviewedStableBookWork:stableWork,enableReviewedStableSourceTime:exactTime,enableReviewedMarketCommerce:stableBuy,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,originalMembershipSource:membershipSource,originalLoginSource:loginSource,originalIpSource:ipSource,originalLoginMainSource:mainSource,originalNameSource:nameSource,...(stableDiscard?{enableReviewedDiscard:true,originalDiscardFormSource:await read('../original-perl/core-inc-item-throw.cgi'),originalDiscardSubmitSource:await read('../original-perl/core-item-t.cgi')}:{}) ,...(stableSweep?{enableReviewedSweep:true,originalSweepFormSource:await read('../original-perl/core-sweep.cgi'),originalSweepSubmitSource:await read('../original-perl/core-sweep-s.cgi'),originalStockViewSource:await read('../original-perl/core-stock.cgi')}:{})};
 const streetModule=createStandardStreetModule(opts);
 assert.equal(streetModule.capabilities.includes('advance-reviewed-world-time'),exactTime);
 assert.equal(streetModule.capabilities.includes('open-shop'),false);assert.equal(streetModule.capabilities.includes('market-buy'),stableBuy);assert.equal(streetModule.capabilities.includes('edit-showcase'),stableBuy);assert.equal(streetModule.capabilities.includes('use-item'),stableGift||stableVariants);
 const reviewed=reviewOriginalPeriodBootstrap({periodSource:sources.originalPeriodSource,adminSource:sources.originalAdminInitSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,reviewedB41:streetModule.reviewedB41});
 const createInitialWorld=({worldId,nowSeconds})=>createPeriodMemoryWorld({worldId,streetId:streetModule.id,nowSeconds,period:createOriginalPeriodSeed(reviewed)});
 const historyPolicy={streetModule,createInitialWorld,isOrdinaryCommand:c=>isReviewedOrdinaryCommand(c,streetModule),verifyOrdinaryDraws:(_world,c)=>!Object.hasOwn(c,'randomDraws')};
 const checkpointStore=createReviewedHistoryCheckpointStore({directory,sourceFingerprint:'a'.repeat(64),interpreter:'controlled-registration-source',crossPeriod:true});
 const periodDiskStore=createIndependentPeriodDiskStore({directory});
 const openStore=()=>createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore,periodDiskStore,verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...historyPolicy})}});
 const repo=createSourceReviewedMemoryWorldAdapter({initialWorld:createInitialWorld({worldId:platformMode?'11111111-1111-4111-8111-111111111111':'d128-signed-cash-fixture',nowSeconds:982801}),streetModule});
 const initial=executeMemoryCommand({repository:repo,streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});assert.equal(initial.ok,true,JSON.stringify(initial.details));
 const store=openStore();
 store.save(initial.world,{expectedGeneration:0,careerProof:beginReviewedWorldHistory(initial.world),ownerCredentials:[],ownerDirectory:[]});
 let observedNow=982801;
 let publisher,client={ip:'192.0.2.6',userAgent:'controlled fixture',mobile:false};
 const reader=createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>publisher.readCommittedSnapshot()});
 const sessions=createStableOwnerSessions({configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,loginSource,
  readWorld:()=>publisher.read(),authenticateOwner:createCredentialOwnerAuthenticator({readCredentialRecord:reader,readCredentials:r=>r.credentials}),readSessionToken:r=>r.token,
  publishAuthenticatedLogin:ticket=>publisher.publishAuthenticatedLogin(ticket),clock:()=>observedNow});
 const source={mainSource,configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,compilerSource:sources.originalCompilerSource,detailSource:sources.originalDetailSource,customSource:sources.originalCustomSource,newSource:sources.originalNewSource,loginSource,ipSource,membershipSource,nameSource};
 const routePaths={index:'../../../index.cgi',main:'../original-perl/core-main.cgi',item:'../original-perl/core-item-detail.cgi',
   stock:'../original-perl/core-stock.cgi',balance:'../original-perl/core-balance.cgi',sweep:'../original-perl/core-sweep.cgi',
   'sweep-s':'../original-perl/core-sweep-s.cgi',buy:'../original-perl/core-buy-view.cgi','buy-s':'../original-perl/buy-s.cgi',
   'item-m':'../original-perl/core-item-form.cgi','item-s':'../original-perl/core-item-submit.cgi','sc-s':'../original-perl/sc-s.cgi',new:'../original-perl/new.cgi'};
 const sourceTurn=sourceTimeHttp?{clock:()=>observedNow,sources:{readSource:sources.originalDataReadSource,
   writeSource:sources.originalDataWriteSource,configSource:sources.originalConfigSource,turnSource:sources.originalTurnSource,
   actionSource:await read('../../../action.cgi'),routeSources:Object.fromEntries(await Promise.all(Object.entries(routePaths).map(async ([k,v])=>[k,await read(v)])))}}:null;
 const admin={},platformRegistration=platformMode?{operatingStreetId:'street-alpha',settingsVersionId:'standard-street-source-v1',
   authorizeIntent:({context})=>context===admin}:null;
 const publisherOptions={streetModule,historyPolicy,checkpointStore,sourceTurn,sourceSchedule:sourceTimeHttp?sourceTurn.sources:null,
   ownerLogin:{...source,readClientContext:()=>client},registration:source,registrationClock:()=>observedNow,
   passwordChange:{membershipSource,readSource:sources.originalDataReadSource,itemDsl:sources.itemDsl,sessions},platformRegistration};
 publisher=createAccountWorldPublisher({saveStore:store,...publisherOptions});
 const body={expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'};
 const requireCommitted=(result,label)=>{
   assert.equal(result.ok,true,label+' '+JSON.stringify({code:result.code,details:result.details}));
   assert.equal(result.code,'COMMITTED',label);
   return result;
 };
 const reg=await publisher.registerOwner({body});
 requireCommitted(reg,'registration');
 assert.equal(publisher.read().shops[0].money,100000);
 let request=await sessions.issue({credentials:{ownerName:'owner',password:'old_pw'}});
 const mutate=(method,fields)=>requireCommitted(publisher[method]({request,body:{expectedRevision:publisher.read().revision,...fields}}),method);
 mutate('useOwnerGiftMap',{itemId:79,useId:0,requestedCount:3});
 function buy(offer,count){
   assert.ok(offer.canBuy&&offer.price>0&&count>0);
   return mutate('buyOwnerMarket',{itemId:offer.itemId,requestedCount:count,marketShelf:offer.shelf,expectedPrice:offer.price});
 }
 // Exact D76 source path, extended to the other two legally exchanged maps.
 for(const itemId of [9,12,14]){
   assert.equal(publisher.read().shops[0].item[itemId-1],2);
   mutate('discardOwnerItem',{itemId,count:2});
   const offer=streetModule.quoteMarketOffer(publisher.read(),itemId);
   assert.equal(offer.marketStock,2);
   assert.equal(offer.price,14705);
   assert.equal(buy(offer,2).details.totalPaid,29410);
 }
 assert.equal(publisher.read().shops[0].money,11770);
 // B19 exact D128 overlay reached the first settlement with cash 1770
 // and maintenance 1596, leaving 174. Keep the original economic path
 // and use the last legitimately owned gift for source #79/4 (one #25).
 // ITEM #25 maintenance is 1000/day; never put it in the showcase.
 assert.equal(publisher.read().shops[0].item[78],1);
 assert.equal(publisher.read().shops[0].item[24],0);
 assert.equal(streetModule.reviewedB41.p3TurnItems.costs[25],1000);
 mutate('exchangeOwnerGift',{itemId:79,useId:4,requestedCount:1});
 assert.equal(publisher.read().shops[0].item[78],0);
 assert.equal(publisher.read().shops[0].item[24],1);
 assert.equal(publisher.read().shops[0].money,11770);
 assert.equal(publisher.read().shops[0].showcase[0],0);
 function advance(seconds){
   const before=publisher.status();
   observedNow+=seconds;
   const result=publisher.refreshMainSourceTime();
   assert.equal(result.ok,true,JSON.stringify({phase:'Turn',observedNow,code:result.code}));
   assert.equal(publisher.status().revision,before.revision+1);
   assert.equal(publisher.status().generation,before.generation+1);
   assert.equal(publisher.read().nowSeconds,observedNow);
 }
 // Buy only stock actually replenished by a committed source Turn.
 // A deterministic order and bounded loop, not selection of a lucky world.
 function spendAvailable(){
   for(const itemId of [10,11,5,6,7]){
     if(!Object.hasOwn(streetModule.reviewedB41.p3TurnItems.costs,itemId))continue;
     const world=publisher.read(),shop=world.shops[0],offer=streetModule.quoteMarketOffer(world,itemId);
     if(!offer.canBuy||!(offer.price>0))continue;
     const count=Math.min(offer.marketStock,offer.limit-offer.owned,Math.floor(shop.money/offer.price));
     if(count>0)buy(offer,count);
   }
 }
 for(let i=0;i<11;i++){
   advance(3600);
   // Source session timeout is 3600s; authenticate again on the trusted path.
   request=await sessions.issue({credentials:{ownerName:'owner',password:'old_pw'}});
   spendAvailable();
 }
 const pre=publisher.read();
 t.diagnostic(JSON.stringify({stage:'pre-settlement',cash:pre.shops[0].money,costtoday:pre.shops[0].costtoday,now:pre.nowSeconds,stock:pre.shops[0].item}));
 assert.equal(pre.period.settledCount,0);
 assert.equal(pre.shops[0].item[24],1);
 assert.equal(pre.shops[0].showcase[0],0);
 assert.ok(pre.shops[0].money>=0);
 advance(3600);
 const debt=publisher.read(),shop=debt.shops[0];
 t.diagnostic(JSON.stringify({stage:'settlement',cash:shop.money,costyesterday:shop.costyesterday,now:debt.nowSeconds}));
 assert.equal(debt.period.settledCount,1);
 assert.ok(shop.costyesterday>0);
 assert.ok(shop.money<0,'legal economy must yield actual negative cash');
 const saved=openStore().loadCommittedAccountState();
 assert.equal(encodeMemorySnapshot(saved.world),encodeMemorySnapshot(debt));
 assert.equal(saved.generation,publisher.status().generation);
 const file=join(directory,saved.generation%2?'world-b.json':'world-a.json');
 const original=await readFile(file);
 const envelope=JSON.parse(original);
 checkpointStore.verifyAccountRecord(envelope);
 verifyReviewedWorldHistory({world:saved.world,proof:saved.careerProof,generation:saved.generation,checkpointStore,...historyPolicy});
 // Fault injection only: tamper the MAC, not the world or history. No signing.
 const corrupt={...envelope,checkpointAuth:(envelope.checkpointAuth[0]==='0'?'1':'0')+envelope.checkpointAuth.slice(1)};
 try{
   await writeFile(file,JSON.stringify(corrupt));
   assert.equal(openStore().status().recoveryWarning,true);
   assert.throws(()=>createAccountWorldPublisher({saveStore:openStore(),...publisherOptions}),/Account recovery required/);
 }finally{await writeFile(file,original);}
 assert.deepEqual(await readFile(file),original);
 publisher=createAccountWorldPublisher({saveStore:openStore(),...publisherOptions});
 assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(debt));
 const denied=publisher.discardOwnerItem({body:{expectedRevision:debt.revision,itemId:9,count:1}});
 assert.equal(denied.code,'OWNER_SESSION_DENIED');
 assert.deepEqual(await readFile(file),original);
 advance(301);
 const next=openStore().loadCommittedAccountState();
 assert.equal(next.generation,saved.generation+1);
 assert.equal(encodeMemorySnapshot(next.world),encodeMemorySnapshot(publisher.read()));
 assert.equal(next.world.period.settledCount,1);
 verifyReviewedWorldHistory({world:next.world,proof:next.careerProof,generation:next.generation,checkpointStore,...historyPolicy});
 t.diagnostic(JSON.stringify({stage:'next-committed-turn',cash:next.world.shops[0].money,generation:next.generation,revision:next.world.revision}));
});
