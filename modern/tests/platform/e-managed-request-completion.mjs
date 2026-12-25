import test from 'node:test';
import http from 'node:http';
import {once} from 'node:events';
import {createAccountHttpHandler} from '../../src/r4-account-http.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,stat,unlink} from 'node:fs/promises';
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
import {projectSharedUseItem} from '../../src/shared-use-item-core.mjs';
import {projectStableBookWorkLogRows} from '../../src/original-r4-stable-book-work-use.mjs';

import {createFileShopBindingStore} from '../../src/platform/file-shop-binding-store.mjs';
import {createManagedRegistrationCoordinator} from '../../src/platform/managed-registration-coordinator.mjs';
import {createSourceStreetIdentityReader} from '../../src/platform/source-street-identity.mjs';

// Explicit controlled D189 opt-in; D188 historical pairing remains separate. E admission scopes are controlled; only D
// issues owner sessions and commits the request and play files. No public route.
test('E D189 signed request fulfillment and collection after E receipt recovery',{timeout:240000},async t=>{
 const freshLocalFiles=true;
 const platformMode=true,sourceTimeHttp=false,exactTime=false,stableWork=false,stableDiscard=true,stableHttp=false,
 stableSweep=false,stableRead=false,stablePaidBuy=false,stableVariants=true,stableBuy=true,stableShelf=false,stableGift=false;
 const directory=await mkdtemp(join(tmpdir(),'akimono-register-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
 const read=async p=>normalizeLocalSourceText(await readFile(new URL(p,new URL('../',import.meta.url)),'utf8'));
 const membershipSource=await read('./original-perl/pinned-membership-user.cgi'),loginSource=await read('./original-perl/pinned-login.cgi'),ipSource=await read('./original-perl/pinned-ip.cgi'),mainSource=await read('./original-perl/core-main.cgi'),nameSource=await read('./original-perl/core-name.cgi');
 const localFileSources=freshLocalFiles?{bride:await read('./original-perl/pinned-bride.cgi'),request:await read('./original-perl/pinned-inc-req.cgi'),brideEdit:await read('./original-perl/pinned-inc-html-bride-edit.cgi'),requestSubmit:await read('./original-perl/pinned-req-s.cgi')}:null;
 const requestSources={enableCompletion:true,handler:localFileSources.requestSubmit,reader:localFileSources.request,detail:await read('./original-perl/pinned-req-l.cgi'),list:await read('./original-perl/pinned-req.cgi'),form:await read('./original-perl/pinned-req-f.cgi'),calc:await read('./original-perl/calc.cgi'),config:sources.originalConfigSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,action:await read('../../action.cgi')};
 const opts={...sources,localFileSources,requestSources,...(stableRead?{originalStockViewSource:await read('./original-perl/core-stock.cgi'),originalMarketSurveySource:await read('./original-perl/core-shop-c.cgi'),originalItemDetailViewSource:await read('./original-perl/core-item-detail.cgi'),originalShowcaseViewSource:await read('./original-perl/core-inc-sc.cgi'),originalBalanceViewSource:await read('./original-perl/core-balance.cgi'),originalInfoViewSource:await read('./original-perl/core-inc-info.cgi')}:{}) ,...((stableGift||stableVariants)?{originalUseSubmitSource:await read('./original-perl/core-item-s.cgi')}:{}) ,enableReviewedStableGiftVariants:stableVariants||stableHttp,enableReviewedStableBookWork:stableWork,enableReviewedStableSourceTime:exactTime,enableReviewedMarketCommerce:stableBuy,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,originalMembershipSource:membershipSource,originalLoginSource:loginSource,originalIpSource:ipSource,originalLoginMainSource:mainSource,originalNameSource:nameSource,...(stableDiscard?{enableReviewedDiscard:true,originalDiscardFormSource:await read('./original-perl/core-inc-item-throw.cgi'),originalDiscardSubmitSource:await read('./original-perl/core-item-t.cgi')}:{}) ,...(stableSweep?{enableReviewedSweep:true,originalSweepFormSource:await read('./original-perl/core-sweep.cgi'),originalSweepSubmitSource:await read('./original-perl/core-sweep-s.cgi'),originalStockViewSource:await read('./original-perl/core-stock.cgi')}:{})};
 const streetModule=createStandardStreetModule(opts);
 assert.equal(streetModule.capabilities.includes('advance-reviewed-world-time'),exactTime);
 assert.equal(streetModule.capabilities.includes('open-shop'),false);assert.equal(streetModule.capabilities.includes('market-buy'),stableBuy);assert.equal(streetModule.capabilities.includes('edit-showcase'),stableBuy);assert.equal(streetModule.capabilities.includes('use-item'),stableGift||stableVariants);
 const reviewed=reviewOriginalPeriodBootstrap({periodSource:sources.originalPeriodSource,adminSource:sources.originalAdminInitSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,reviewedB41:streetModule.reviewedB41});
 const createInitialWorld=({worldId,nowSeconds})=>createPeriodMemoryWorld({worldId,streetId:streetModule.id,nowSeconds,period:createOriginalPeriodSeed(reviewed)});
 const historyPolicy={streetModule,createInitialWorld,isOrdinaryCommand:c=>isReviewedOrdinaryCommand(c,streetModule),verifyOrdinaryDraws:(_world,c)=>!Object.hasOwn(c,'randomDraws')};
 const checkpointStore=createReviewedHistoryCheckpointStore({directory,sourceFingerprint:'a'.repeat(64),interpreter:'controlled-registration-source',crossPeriod:true});
 const periodDiskStore=createIndependentPeriodDiskStore({directory});
 const openStore=()=>createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore,periodDiskStore,verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...historyPolicy})}});
 const repo=createSourceReviewedMemoryWorldAdapter({initialWorld:createInitialWorld({worldId:platformMode?'11111111-1111-4111-8111-111111111111':'registration-fixture',nowSeconds:exactTime?1025399:1000000}),streetModule});
 const initial=executeMemoryCommand({repository:repo,streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});assert.equal(initial.ok,true,JSON.stringify(initial.details));
 const store=openStore();
 const stale=[{ownerName:'retired',shopName:'reserved shop',shopId:99,ip:'192.0.2.5',userAgent:'old fixture'}];
 store.save(initial.world,{expectedGeneration:0,careerProof:beginReviewedWorldHistory(initial.world),ownerCredentials:[],ownerDirectory:stale});
 let observedNow=exactTime?1025399:1000000;
 let publisher,client={ip:'192.0.2.6',userAgent:'controlled fixture',mobile:false};
 const reader=createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>publisher.readCommittedSnapshot()});
 const makeSessions=()=>createStableOwnerSessions({configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,loginSource,
  readWorld:()=>publisher.read(),authenticateOwner:createCredentialOwnerAuthenticator({readCredentialRecord:reader,readCredentials:r=>r.credentials}),readSessionToken:r=>r.token,
  publishAuthenticatedLogin:ticket=>publisher.publishAuthenticatedLogin(ticket),clock:()=>observedNow});
 const source={mainSource,configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,compilerSource:sources.originalCompilerSource,detailSource:sources.originalDetailSource,customSource:sources.originalCustomSource,newSource:sources.originalNewSource,loginSource,ipSource,membershipSource,nameSource};
 const routePaths={index:'../../index.cgi',main:'original-perl/core-main.cgi',item:'original-perl/core-item-detail.cgi',
   stock:'original-perl/core-stock.cgi',balance:'original-perl/core-balance.cgi',sweep:'original-perl/core-sweep.cgi',
   'sweep-s':'original-perl/core-sweep-s.cgi',buy:'original-perl/core-buy-view.cgi','buy-s':'original-perl/buy-s.cgi',
   'item-m':'original-perl/core-item-form.cgi','item-s':'original-perl/core-item-submit.cgi','sc-s':'original-perl/sc-s.cgi',new:'original-perl/new.cgi'};
 const sourceTurn=sourceTimeHttp?{clock:()=>observedNow,sources:{readSource:sources.originalDataReadSource,
   writeSource:sources.originalDataWriteSource,configSource:sources.originalConfigSource,turnSource:sources.originalTurnSource,
   actionSource:await read('../../action.cgi'),routeSources:Object.fromEntries(await Promise.all(Object.entries(routePaths).map(async ([k,v])=>[k,await read(v)])))}}:null;

 const metadata=await mkdtemp(join(tmpdir(),'akimono-e-request-'));t.after(()=>rm(metadata,{recursive:true,force:true}));
 let intentStore=createFileShopBindingStore({directory:metadata,mode:'create'});
 const handles=[0,1,2].map(()=>Object.freeze({})),selection={operatingStreetId:'street-alpha'};
 const active={operatingStreetId:selection.operatingStreetId,worldId:initial.world.worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',state:'active',lifecycleRevision:1};
 const scopes=handles.map((_,i)=>({...active,accountId:'account-owner-'+i}));
 const makeCoordinator=()=>createManagedRegistrationCoordinator({intentStore,
  resolveScope:({request,operatingStreetId})=>operatingStreetId===active.operatingStreetId?scopes[handles.indexOf(request)]??null:null,
  readPublisher:()=>publisher});
 let coordinator=makeCoordinator(),sessions=makeSessions();
 const platformRegistration={operatingStreetId:active.operatingStreetId,settingsVersionId:active.settingsVersionId,authorizeIntent:args=>coordinator.authorizeIntent(args)};
 const publisherOptions={streetModule,historyPolicy,checkpointStore,ownerLogin:{...source,readClientContext:request=>request?.client??client},registration:source,registrationClock:()=>observedNow,enableReviewedMultiOwnerLifecycle:true,
   passwordChange:{membershipSource,readSource:sources.originalDataReadSource,itemDsl:sources.itemDsl,sessions},platformRegistration};
 publisher=createAccountWorldPublisher({saveStore:store,...publisherOptions});
 const identity=createSourceStreetIdentityReader({bindings:[{operatingStreetId:active.operatingStreetId,worldId:active.worldId,scriptName:'/cgi/Standard/main.cgi'}],
   otherDirs:[{operatingStreetId:active.operatingStreetId,otherDir:['Standard']}],readActiveStreet:id=>id===active.operatingStreetId?active:null});
 const receipts=[];
 for(let i=0;i<3;i++){
   observedNow=1000000+i*61;client={ip:'192.0.2.'+(10+i),userAgent:'managed fixture '+i,mobile:false};
   const status=publisher.status(),body={expectedRevision:status.revision,ownerName:'owner'+i,shopName:'source shop '+i,icon:3,password:'pw_'+i,confirmation:'pw_'+i};
   const bound=await coordinator.register({request:handles[i],selection,body});
   assert.equal(bound.state,'committed');assert.equal(bound.receipt.shopId,100+i);
   assert.equal(bound.receipt.revision,status.revision+1);assert.equal(bound.receipt.generation,status.generation+1);
   receipts.push(bound);
 }
 const wire=await readFile(join(metadata,'shop-bindings.json'),'utf8');
 const fileScope={worldId:active.worldId,ruleModuleId:active.ruleModuleId};
 async function observe(file){
   const topology=identity.readDirectoryIdentity(selection),world=publisher.read(),v=publisher.status();
   assert.equal(topology.committable,false);assert.equal(topology.source.worldId,fileScope.worldId);assert.deepEqual(topology.otherDir,['Standard']);
   const scope={worldId:world.worldId,streetId:world.streetId,revision:v.revision,generation:v.generation,observedAtSeconds:observedNow};
   const taxRate=Number(world.period.disk.live['play.cgi'].bytes.split('\n')[1].split(',')[3]);
   assert.deepEqual(publisher.readCommittedStreetFileScope(fileScope),{playHeader:{...scope,sourceName:'play.cgi',taxRate},
    bride:{...scope,sourceName:'bride.cgi',file:{status:'absent'}},requestFile:{...scope,sourceName:'request.cgi',file}});
   assert.deepEqual(publisher.status(),v);assert.deepEqual(publisher.read(),world);
   assert.equal(await readFile(join(metadata,'shop-bindings.json'),'utf8'),wire);
 }
 await observe({status:'absent'});
 let handler;
 const server=http.createServer((req,res)=>handler(req,res));server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
 const origin='http://127.0.0.1:'+server.address().port;
 handler=createAccountHttpHandler({publisher,sessions,origin});
 const cookies=['','',''];
 async function call(i,route,payload){
   const headers={'user-agent':'actual owner '+i,...(cookies[i]?{cookie:cookies[i]}:{}),...(payload===undefined?{}:{origin,'content-type':'application/json'})};
   const response=await fetch(origin+'/api/account'+route,{method:payload===undefined?'GET':'POST',headers,...(payload===undefined?{}:{body:JSON.stringify(payload)})});
   const issued=response.headers.get('set-cookie');if(issued)cookies[i]=issued.includes('Max-Age=0')?'':issued.split(';')[0];
   assert.equal(response.headers.get('cache-control'),'no-store');
   return {status:response.status,json:await response.json()};
 }
 const login=i=>call(i,'/login',{ownerName:'owner'+i,password:'pw_'+i});
 const privateRequest=i=>({token:cookies[i].split('=')[1],client:{ip:'127.0.0.1',userAgent:'actual owner '+i,mobile:false}});
 observedNow=1000200;for(let i=0;i<3;i++)assert.equal((await login(i)).status,200);
 observedNow=1000210;
 const old=publisher.read(),v=publisher.status(),body={expectedRevision:old.revision,command:{kind:'new',itemno:-1,num:50,prn:1,pr:1,unit:false}};
 assert.equal((await call(1,'/mutateOwnerRequestBoard',body)).status,404);
 assert.equal(publisher.mutateOwnerRequestBoard({request:handles[1],body}).code,'OWNER_SESSION_DENIED');
 assert.equal(publisher.mutateOwnerRequestBoard({request:privateRequest(1),body:{...body,taxRate:0}}).code,'BAD_REQUEST');
 assert.equal(publisher.commit({kind:'request-board-write',expectedRevision:old.revision,shopId:101,observedAtSeconds:observedNow,request:body.command}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 assert.deepEqual(publisher.read(),old);
 const result=publisher.mutateOwnerRequestBoard({request:privateRequest(1),body});assert.equal(result.ok,true,JSON.stringify(result));
 assert.deepEqual(result.details,{action:'request-board-write',shopId:101,kind:'new',no:1,tax:0});
 const created=publisher.read(),file={status:'present',bytes:'1,'+(observedNow+172800)+',101,-1,50,1,1,0\n',mtime:observedNow};
 assert.equal(created.revision,v.revision+1);assert.equal(publisher.status().generation,v.generation+1);
 assert.equal(created.shops[1].money,old.shops[1].money-50);assert.equal(created.shops[1].paytoday,old.shops[1].paytoday+50);assert.equal(created.shops[1].lastlogin,observedNow);
 assert.deepEqual(created.shops.filter(x=>x.id!==101),old.shops.filter(x=>x.id!==101));
 assert.deepEqual(created.market,old.market);assert.equal(created.nowSeconds,old.nowSeconds);
 assert.deepEqual(created.period.disk.live['lasttime.cgi'],old.period.disk.live['lasttime.cgi']);assert.deepEqual(created.period.disk.backup,old.period.disk.backup);
 assert.equal(created.period.disk.live['play.cgi'].mtime,observedNow);
 const disk=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(created),'request.cgi');
 assert.equal(await readFile(disk,'utf8'),file.bytes);assert.equal(Math.floor((await stat(disk)).mtimeMs/1000),file.mtime);
 await observe(file);
 assert.equal(publisher.mutateOwnerRequestBoard({request:privateRequest(1),body}).code,'REVISION_CONFLICT');
 assert.equal(publisher.mutateOwnerRequestBoard({request:privateRequest(0),body:{expectedRevision:created.revision,command:{kind:'end',no:1}}}).ok,false);
 assert.equal(publisher.mutateOwnerRequestBoard({request:privateRequest(0),body:{expectedRevision:created.revision,command:{kind:'plus',no:1}}}).ok,false);
 assert.deepEqual(publisher.read(),created);
 // Reconstruct both authorities from their original storage. No master token
 // becomes an owner session, and no E ledger mutation publishes source files.
 intentStore.close();intentStore=createFileShopBindingStore({directory:metadata,mode:'open'});coordinator=makeCoordinator();sessions=makeSessions();
 publisher=createAccountWorldPublisher({...publisherOptions,saveStore:openStore(),passwordChange:{...publisherOptions.passwordChange,sessions}});
 handler=createAccountHttpHandler({publisher,sessions,origin});
 assert.deepEqual(publisher.read(),created);await observe(file);
 for(let i=0;i<3;i++)assert.deepEqual(await coordinator.reconcile({request:handles[i],selection}),receipts[i]);
 assert.equal((await call(1,'/commerce')).status,401);
 observedNow=1000260;assert.equal((await login(1)).status,200);
 const prior=publisher.read(),pv=publisher.status();observedNow++;
 const ended=publisher.mutateOwnerRequestBoard({request:privateRequest(1),body:{expectedRevision:prior.revision,command:{kind:'end',no:1}}});
 assert.equal(ended.ok,true,JSON.stringify(ended));
 const withdrawn=publisher.read(),empty={status:'present',bytes:'',mtime:observedNow};
 assert.equal(withdrawn.revision,pv.revision+1);assert.equal(publisher.status().generation,pv.generation+1);
 assert.equal(withdrawn.shops[1].money,prior.shops[1].money+50);assert.equal(withdrawn.shops[1].paytoday,prior.shops[1].paytoday);
 assert.deepEqual(withdrawn.shops.filter(x=>x.id!==101),prior.shops.filter(x=>x.id!==101));
 assert.equal(withdrawn.nowSeconds,prior.nowSeconds);assert.deepEqual(openStore().loadCommittedAccountState().world,withdrawn);
 await observe(empty);

 // Native legal acquisition: two registration vouchers -> map (#9).
 assert.equal((await login(0)).status,200);
 observedNow+=10;
 const giftBefore=publisher.read(),giftStatus=publisher.status();
 const gift=publisher.exchangeOwnerGift({request:privateRequest(0),body:{expectedRevision:giftBefore.revision,itemId:79,useId:0,requestedCount:1}});
 assert.equal(gift.ok,true,JSON.stringify(gift.details));
 assert.equal(gift.world.shops[0].item[78],giftBefore.shops[0].item[78]-2);
 assert.equal(gift.world.shops[0].item[8],giftBefore.shops[0].item[8]+1);
 assert.equal(publisher.status().generation,giftStatus.generation+1);
 assert.equal(publisher.read().revision,giftBefore.revision+1);
 const publish=(i,command)=>publisher.mutateOwnerRequestBoard({request:privateRequest(i),body:{expectedRevision:publisher.status().revision,command}});
 const a=publisher.read(),g=publisher.status().generation;
 observedNow+=10;
 const request={kind:'new',itemno:-1,num:10000,prn:9,pr:1,unit:false};
 assert.equal(publisher.mutateOwnerRequestBoard({request:handles[1],body:{expectedRevision:a.revision,command:request}}).code,'OWNER_SESSION_DENIED');
 assert.equal((await call(1,'/mutateOwnerRequestBoard',{expectedRevision:a.revision,command:request})).status,404);
 const newReq=publish(1,request);assert.equal(newReq.ok,true,JSON.stringify(newReq.details));
 const b=publisher.read(),expiry=observedNow+172800;
 const pending={status:'present',bytes:'1,'+expiry+',101,-1,10000,9,1,0\n',mtime:observedNow};
 assert.equal(b.revision,a.revision+1);assert.equal(publisher.status().generation,g+1);
 assert.equal(b.shops[1].money,a.shops[1].money-10000);assert.equal(b.shops[1].paytoday,a.shops[1].paytoday+10000);
 assert.deepEqual(b.shops.filter(x=>x.id!==101),a.shops.filter(x=>x.id!==101));await observe(pending);
 assert.equal(publish(1,{kind:'plus',no:1}).ok,false);assert.equal(publish(1,{kind:'thank',no:1}).ok,false);
 assert.equal(publish(0,{kind:'thank',no:1}).ok,false);
 assert.deepEqual(publisher.read(),b);assert.equal(publisher.status().generation,g+1);
 observedNow+=10;
 const plus=publish(0,{kind:'plus',no:1});assert.equal(plus.ok,true,JSON.stringify(plus.details));
 const fulfilled=publisher.read(),f={status:'present',bytes:'1,'+expiry+',101,-1,10000,9,1,100\n',mtime:observedNow};
 assert.equal(fulfilled.revision,a.revision+2);assert.equal(publisher.status().generation,g+2);
 assert.equal(fulfilled.shops[0].item[8],b.shops[0].item[8]-1);
 assert.equal(fulfilled.shops[0].money,b.shops[0].money+10000);assert.equal(fulfilled.shops[0].saletoday,b.shops[0].saletoday+10000);
 assert.equal(fulfilled.shops[0].paytoday,b.shops[0].paytoday);assert.equal(fulfilled.shops[0].lastlogin,observedNow);
 assert.deepEqual(fulfilled.shops.slice(1),b.shops.slice(1));
 const physical=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(fulfilled),'request.cgi');
 assert.equal(await readFile(physical,'utf8'),f.bytes);assert.equal(Math.floor((await stat(physical)).mtimeMs/1000),f.mtime);
 await observe(f);
 const completed=openStore().loadCommittedAccountState();assert.deepEqual(completed.world,fulfilled);
 const oldMode=createStandardStreetModule({...opts,requestSources:{...requestSources,enableCompletion:false}});
 assert.throws(()=>verifyReviewedWorldHistory({...historyPolicy,streetModule:oldMode,isOrdinaryCommand:c=>isReviewedOrdinaryCommand(c,oldMode),world:completed.world,proof:completed.careerProof,generation:completed.generation,checkpointStore}));
 assert.equal(publish(0,{kind:'plus',no:1}).ok,false);assert.equal(publish(1,{kind:'end',no:1}).ok,false);
 assert.equal(publish(0,{kind:'thank',no:1}).ok,false);assert.deepEqual(publisher.read(),fulfilled);
 assert.equal(publisher.status().generation,g+2);
 observedNow+=10;
 const thank=publish(1,{kind:'thank',no:1});assert.equal(thank.ok,true,JSON.stringify(thank.details));
 const final=publisher.read(),collected={status:'present',bytes:'',mtime:observedNow};
 assert.equal(final.shops[1].item[8],fulfilled.shops[1].item[8]+1);assert.equal(final.shops[1].money,fulfilled.shops[1].money);
 assert.equal(final.shops[1].lastlogin,observedNow);assert.deepEqual(final.shops.filter(x=>x.id!==101),fulfilled.shops.filter(x=>x.id!==101));
 assert.equal(final.revision,a.revision+3);assert.equal(publisher.status().generation,g+3);
 assert.equal(final.nowSeconds,a.nowSeconds);assert.deepEqual(final.market,a.market);assert.deepEqual(final.period.disk.backup,a.period.disk.backup);
 assert.deepEqual(final.period.disk.live['lasttime.cgi'],a.period.disk.live['lasttime.cgi']);assert.deepEqual(final.period.disk.live['log0.cgi'],a.period.disk.live['log0.cgi']);
 assert.equal(publish(1,{kind:'thank',no:1}).ok,false);assert.deepEqual(publisher.read(),final);
 await observe(collected);
 // Reopen both authorities independently; no master receipt becomes a D session.
 intentStore.close();intentStore=createFileShopBindingStore({directory:metadata,mode:'open'});coordinator=makeCoordinator();sessions=makeSessions();
 publisher=createAccountWorldPublisher({...publisherOptions,saveStore:openStore(),passwordChange:{...publisherOptions.passwordChange,sessions}});
 handler=createAccountHttpHandler({publisher,sessions,origin});
 assert.deepEqual(publisher.read(),final);await observe(collected);
 for(let i=0;i<3;i++)assert.deepEqual(await coordinator.reconcile({request:handles[i],selection}),receipts[i]);
 assert.equal((await call(1,'/commerce')).status,401);
 const emptyPath=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(final),'request.cgi');
 assert.equal(await readFile(emptyPath,'utf8'),'');await unlink(emptyPath);
 assert.throws(()=>publisher.readCommittedStreetFileScope(fileScope),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.throws(()=>publisher.read(),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.equal(await readFile(join(metadata,'shop-bindings.json'),'utf8'),wire);
 assert.equal(identity.readDirectoryIdentity(selection).committable,false);
 t.diagnostic('E_D189_REQUEST_COMPLETION_PAIRING: three controlled E receipts, lawful USE0 map, cash10000 new/plus/thank, actor and old-mode denial, signed reconstruction, present empty and recovery fence, unchanged E ledger');
 intentStore.close();
});
