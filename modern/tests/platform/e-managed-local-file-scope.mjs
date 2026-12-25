import test from 'node:test';
import http from 'node:http';
import {once} from 'node:events';
import {createAccountHttpHandler} from '../../src/r4-account-http.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,utimes,writeFile,readdir} from 'node:fs/promises';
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

// Controlled E coordinator + D187 signed account store. The active catalog and
// client context are test fixtures, not production startup or a global read set.
for(const freshLocalFiles of [false,true])test('E D187 private local-file observation through E registration recovery ('+(freshLocalFiles?'fresh':'legacy')+')',{timeout:240000},async t=>{
 const platformMode=true,sourceTimeHttp=false,exactTime=false,stableWork=false,stableDiscard=true,stableHttp=false,
 stableSweep=false,stableRead=false,stablePaidBuy=false,stableVariants=false,stableBuy=false,stableShelf=false,stableGift=false;
 const directory=await mkdtemp(join(tmpdir(),'akimono-register-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
 const read=async p=>normalizeLocalSourceText(await readFile(new URL(p,new URL('../',import.meta.url)),'utf8'));
 const membershipSource=await read('./original-perl/pinned-membership-user.cgi'),loginSource=await read('./original-perl/pinned-login.cgi'),ipSource=await read('./original-perl/pinned-ip.cgi'),mainSource=await read('./original-perl/core-main.cgi'),nameSource=await read('./original-perl/core-name.cgi');
 const localFileSources=freshLocalFiles?{bride:await read('./original-perl/pinned-bride.cgi'),request:await read('./original-perl/pinned-inc-req.cgi'),brideEdit:await read('./original-perl/pinned-inc-html-bride-edit.cgi'),requestSubmit:await read('./original-perl/pinned-req-s.cgi')}:null;
 const opts={...sources,localFileSources,...(stableRead?{originalStockViewSource:await read('./original-perl/core-stock.cgi'),originalMarketSurveySource:await read('./original-perl/core-shop-c.cgi'),originalItemDetailViewSource:await read('./original-perl/core-item-detail.cgi'),originalShowcaseViewSource:await read('./original-perl/core-inc-sc.cgi'),originalBalanceViewSource:await read('./original-perl/core-balance.cgi'),originalInfoViewSource:await read('./original-perl/core-inc-info.cgi')}:{}) ,...((stableGift||stableVariants)?{originalUseSubmitSource:await read('./original-perl/core-item-s.cgi')}:{}) ,enableReviewedStableGiftVariants:stableVariants||stableHttp,enableReviewedStableBookWork:stableWork,enableReviewedStableSourceTime:exactTime,enableReviewedMarketCommerce:stableBuy,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,originalMembershipSource:membershipSource,originalLoginSource:loginSource,originalIpSource:ipSource,originalLoginMainSource:mainSource,originalNameSource:nameSource,...(stableDiscard?{enableReviewedDiscard:true,originalDiscardFormSource:await read('./original-perl/core-inc-item-throw.cgi'),originalDiscardSubmitSource:await read('./original-perl/core-item-t.cgi')}:{}) ,...(stableSweep?{enableReviewedSweep:true,originalSweepFormSource:await read('./original-perl/core-sweep.cgi'),originalSweepSubmitSource:await read('./original-perl/core-sweep-s.cgi'),originalStockViewSource:await read('./original-perl/core-stock.cgi')}:{})};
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
 const sessions=createStableOwnerSessions({configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,loginSource,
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

 const metadata=await mkdtemp(join(tmpdir(),'akimono-e-bind-'));t.after(()=>rm(metadata,{recursive:true,force:true}));
 let intentStore=createFileShopBindingStore({directory:metadata,mode:'create'});
 let lost=true,enabled=true,coordinator;
 const request=Object.freeze({}),selection={operatingStreetId:'street-alpha'};
 const scope={accountId:'account-owner',operatingStreetId:'street-alpha',worldId:initial.world.worldId,
  ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',state:'active',lifecycleRevision:1};
 const makeCoordinator=()=>createManagedRegistrationCoordinator({
  intentStore:Object.freeze({...intentStore,recordCommitted(...args){
   if(lost){lost=false;throw Error('controlled E response/write interruption before metadata commit')}
   return intentStore.recordCommitted(...args);
  }}),
  resolveScope:({request:r,operatingStreetId})=>enabled&&r===request&&operatingStreetId===scope.operatingStreetId?scope:null,
  readPublisher:()=>publisher
 });
 coordinator=makeCoordinator();
 const platformRegistration={operatingStreetId:scope.operatingStreetId,settingsVersionId:scope.settingsVersionId,
  authorizeIntent:args=>coordinator.authorizeIntent(args)};
 const publisherOptions={streetModule,historyPolicy,checkpointStore,ownerLogin:{...source,readClientContext:()=>client},registration:source,registrationClock:()=>observedNow,enableReviewedMultiOwnerLifecycle:true,
  passwordChange:{membershipSource,readSource:sources.originalDataReadSource,itemDsl:sources.itemDsl,sessions},platformRegistration};
 publisher=createAccountWorldPublisher({saveStore:store,...publisherOptions});
 const active={operatingStreetId:scope.operatingStreetId,worldId:scope.worldId,ruleModuleId:scope.ruleModuleId,settingsVersionId:scope.settingsVersionId,state:'active',lifecycleRevision:scope.lifecycleRevision};
 const identity=createSourceStreetIdentityReader({bindings:[{operatingStreetId:scope.operatingStreetId,worldId:scope.worldId,scriptName:'/cgi/Standard/main.cgi'}],
   otherDirs:[{operatingStreetId:scope.operatingStreetId,otherDir:['Standard']}],readActiveStreet:id=>id===scope.operatingStreetId?active:null});
 const statusExpected=freshLocalFiles?'absent':'unknown';
 async function observe(){
   const topology=identity.readDirectoryIdentity(selection);
   assert.equal(topology.committable,false);
   assert.deepEqual(topology.otherDir,['Standard']);
   assert.equal(topology.source.worldId,scope.worldId);
   assert.equal(topology.source.sourceStreetCode,'Standard');
   const current=publisher.read(),version=publisher.status(),before=await readFile(join(metadata,'shop-bindings.json'));
   const input={worldId:topology.source.worldId,ruleModuleId:topology.source.ruleModuleId};
   const result=publisher.readCommittedStreetFileScope(input);
   const same={worldId:current.worldId,streetId:current.streetId,revision:version.revision,generation:version.generation,observedAtSeconds:observedNow};
   const taxRate=Number(current.period.disk.live['play.cgi'].bytes.split('\n')[1].split(',')[3]);
   assert.deepEqual(result,{playHeader:{...same,sourceName:'play.cgi',taxRate},bride:{...same,sourceName:'bride.cgi',file:{status:statusExpected}},requestFile:{...same,sourceName:'request.cgi',file:{status:statusExpected}}});
   assert.deepEqual(publisher.status(),version);
   assert.deepEqual(publisher.read(),current);
   assert.deepEqual(await readFile(join(metadata,'shop-bindings.json')),before);
   return result;
 }
 const body={expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'};
 const args={request,selection,body};
 await assert.rejects(coordinator.register({...args,request:{}}),{code:'PLATFORM_REGISTRATION_SCOPE_DENIED'});
 await assert.rejects(coordinator.register({...args,selection:{...selection,accountId:'account-other'}}),{code:'INVALID_STREET_SELECTION'});
 assert.deepEqual(intentStore.listIntents(),[]);
 assert.equal(coordinator.authorizeIntent({context:{},intent:{}}),false);
 client={...client,ip:'192.0.2.5'};
 const denied=await coordinator.register({...args,body:{...body,shopName:'xx'}});assert.equal(denied.code,'REGISTRATION_REJECTED');
 const pending=intentStore.listIntents()[0];assert.equal(pending.state,'pending');
 assert.deepEqual(publisher.status(),{generation:1,revision:1});
 assert.deepEqual(await coordinator.reconcile({request,selection}),{state:'pending',operationId:pending.operationId});
 client={...client,ip:'192.0.2.6'};
 await assert.rejects(coordinator.register(args),/controlled E response/);
 assert.deepEqual(intentStore.listIntents(),[pending]);
 const committed=openStore().loadCommittedAccountState();
 assert.equal(committed.generation,2);assert.equal(committed.world.revision,2);
 assert.equal(committed.world.shops.length,1);assert.equal(committed.world.shops[0].money,100000);
 assert.equal(committed.ownerCredentials[0].platformBinding.operationId,pending.operationId);
 const beforeRestart=await observe();
 assert.equal(beforeRestart.playHeader.generation,2);
 assert.equal(beforeRestart.playHeader.revision,2);
 intentStore.close();intentStore=createFileShopBindingStore({directory:metadata,mode:'open'});
 coordinator=makeCoordinator();publisher=createAccountWorldPublisher({saveStore:openStore(),...publisherOptions});
 const conflict=await coordinator.register({...args,body:{...body,shopName:'different shop'}});
 assert.equal(conflict.code,'PLATFORM_REGISTRATION_CONFLICT');
 assert.deepEqual(intentStore.listIntents(),[pending]);
 enabled=false;
 await assert.rejects(coordinator.reconcile({request,selection}),{code:'PLATFORM_REGISTRATION_SCOPE_DENIED'});
 enabled=true;
 const bound=await coordinator.reconcile({request,selection});
 assert.equal(bound.operationId,pending.operationId);assert.equal(bound.state,'committed');
 assert.deepEqual(bound.receipt,{operationId:pending.operationId,worldId:scope.worldId,shopId:100,generation:2,revision:2});
 assert.deepEqual(await coordinator.register(args),bound);
 assert.deepEqual(await coordinator.reconcile({request,selection}),bound);
 assert.deepEqual(publisher.status(),{generation:2,revision:2});
 assert.deepEqual(openStore().loadCommittedAccountState(),committed);
 assert.deepEqual(await observe(),beforeRestart);
 assert.throws(()=>publisher.readCommittedStreetFileScope({worldId:'33333333-3333-4333-8333-333333333333',ruleModuleId:scope.ruleModuleId}),/trusted account authority/);
 assert.throws(()=>publisher.readCommittedStreetFileScope({worldId:scope.worldId,ruleModuleId:'foreign-rule'}),/trusted account authority/);
 assert.throws(()=>identity.readDirectoryIdentity({operatingStreetId:'street-other'}));
 const savedClock=observedNow;observedNow=publisher.read().nowSeconds-1;
 assert.throws(()=>publisher.readCommittedStreetFileScope({worldId:scope.worldId,ruleModuleId:scope.ruleModuleId}),/trusted account authority/);
 observedNow=savedClock;
 assert.deepEqual(await observe(),beforeRestart);
 const wire=await readFile(join(metadata,'shop-bindings.json'),'utf8');
 for(const secret of ['old_pw','ownerCredentials','source shop','password','initialOwnerName'])assert.ok(!wire.includes(secret));
 const world=publisher.read(),physical=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(world));
 const names=await readdir(physical);assert.ok(!names.includes('bride.cgi')&&!names.includes('request.cgi'));
 if(freshLocalFiles)await writeFile(join(physical,'request.cgi'),''); // empty is not absent
 else{const play=world.period.disk.live['play.cgi'];await utimes(join(physical,'play.cgi'),play.mtime+1,play.mtime+1);}
 assert.throws(()=>publisher.readCommittedStreetFileScope({worldId:scope.worldId,ruleModuleId:scope.ruleModuleId}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.throws(()=>publisher.read(),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 // E retains identity and its own ledger, not a replacement file authority.
 assert.equal(identity.readDirectoryIdentity(selection).committable,false);
 assert.equal(await readFile(join(metadata,'shop-bindings.json'),'utf8'),wire);
 t.diagnostic('E_D187_LOCAL_SCOPE_'+(freshLocalFiles?'FRESH':'LEGACY')+': E receipt reconciliation, exact D generation and revision, '+statusExpected+', recovery fence, identity only');
 intentStore.close();
});
