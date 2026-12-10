import test from 'node:test';
import http from 'node:http';
import {once} from 'node:events';
import {createAccountHttpHandler} from '../src/r4-account-http.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,utimes,writeFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStandardStreetModule} from '../src/standard-street-module.mjs';
import {createPeriodMemoryWorld,createSourceReviewedMemoryWorldAdapter,executeMemoryCommand,encodeMemorySnapshot,applyGameCommand} from '../src/game-core-contract.mjs';
import {reviewOriginalPeriodBootstrap,createOriginalPeriodSeed} from '../src/original-period-world-seed.mjs';
import {beginReviewedWorldHistory,appendReviewedWorldHistory,verifyReviewedWorldHistory} from '../src/reviewed-world-time-history.mjs';
import {createReviewedHistoryCheckpointStore} from '../src/reviewed-history-checkpoint-store.mjs';
import {isReviewedOrdinaryCommand} from '../src/reviewed-ordinary-command-policy.mjs';
import {createLocalWorldSaveStore} from '../src/local-world-save-store.mjs';
import {createIndependentPeriodDiskStore,independentPeriodDiskDigest,PERIOD_DISK_DIRECTORY} from '../src/r4-independent-period-disk-store.mjs';
import {createOwnerCredentialRecord,createCommittedOwnerCredentialReader,createCredentialOwnerAuthenticator,verifyOwnerCredential,changeOwnerCredentialPassword} from '../src/r4-owner-credential-record.mjs';
import {createStableOwnerSessions} from '../src/r4-stable-owner-sessions.mjs';
import {createAccountWorldPublisher} from '../src/r4-account-world-publisher.mjs';
import {loadNormalCommerceAuditSources} from './support/r4-source-inputs.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
import {projectSharedUseItem} from '../src/shared-use-item-core.mjs';
import {projectStableBookWorkLogRows} from '../src/original-r4-stable-book-work-use.mjs';
import {reviewOriginalRegistrationCommand,planPrivateOwnerRegistration} from '../src/original-r4-account-registration-command.mjs';
import {reviewOriginalOwnerLogin,planPrivateOwnerLogin} from '../src/original-r4-owner-login.mjs';
import {reviewOriginalSettlementMenu,reviewOriginalOwnerClock,describeOriginalOwnerClock} from '../src/original-r4-settlement-menu.mjs';

for(const mode of ['multi-platform-binding','multi-platform-binding-local-files'])test(mode==='multi-platform-binding-local-files'?'D187 controlled fresh local file absence signed generation and restart':mode==='multi-platform-binding'?'D169 controlled managed three-owner publication and actual loopback login/repass with signed reload':mode==='platform-time'?'D137 managed private source Turn requires exact scope and lease, commits and reloads without HTTP trigger':mode==='registration-clock'?'D115 controlled first registration request clock survives signed CAS/history/reload without running Turn':mode==='platform-binding'?'D106 managed registration commits recoverable operation receipt in the same signed owner generation':mode==='source-time-http'?'D101 controlled real HTTP main source clock gate and strict disk reload':mode==='exact-time'?'D100 controlled stable account exact seconds CAS history and durable crossing':mode==='book-work'?'D83 controlled stable owner source book work and exact callback log rows':mode==='account-http'?'D78 real loopback stable account HTTP session and durable mutation boundary':mode==='commerce-read'?'D77 stable owner read commerce exact ACL and source views':mode==='gift-market'?'D76 stable positive-price market acquisition and payment via legal gift exchange':mode.startsWith('gift-')?'D75 stable owner gift exchange '+mode:mode==='gift'?'D74 stable ID100 deterministic gift-map exchange requires owner session and emits no invented log':mode==='shelf'?'D73 stable ID100 owner listing and removal preserve source price, action time and log attribution':mode==='buy'?'D72 stable ID100 market purchase uses actual quote, source log and owner ACL':mode==='sweep'?'D69 stable ID100 source sweep consumes stored action time and replays owner-authorized discard/sweep':mode==='discard'?'D68 stable ID100 source discard requires owner session, preserves source header and replays durable history':'D67 registration uses source nextid100, private KDF and directory gates, durable replay and stable login/repass',async t=>{
 const freshLocalFiles=mode==='multi-platform-binding-local-files';
 const multiPlatformMode=mode==='multi-platform-binding'||freshLocalFiles,platformTimeMode=mode==='platform-time',platformMode=mode==='platform-binding'||platformTimeMode||multiPlatformMode,sourceTimeHttp=mode==='source-time-http',exactTime=mode==='exact-time'||sourceTimeHttp||platformTimeMode,stableWork=mode==='book-work',stableDiscard=!['registration','registration-clock'].includes(mode),stableHttp=mode==='account-http',stableSweep=mode==='sweep'||stableHttp,stableRead=mode==='commerce-read'||stableHttp||sourceTimeHttp||platformTimeMode,stablePaidBuy=mode==='gift-market',stableVariants=mode.startsWith('gift-')&&!stablePaidBuy,stableBuy=exactTime||stableWork||['buy','shelf','gift'].includes(mode)||stableVariants||stablePaidBuy||stableRead,stableShelf=mode==='shelf',stableGift=stableWork||mode==='gift'||stablePaidBuy||stableRead;
 const directory=await mkdtemp(join(tmpdir(),'akimono-register-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
 const read=async p=>normalizeLocalSourceText(await readFile(new URL(p,import.meta.url),'utf8'));
 const membershipSource=await read('./original-perl/pinned-membership-user.cgi'),loginSource=await read('./original-perl/pinned-login.cgi'),ipSource=await read('./original-perl/pinned-ip.cgi'),mainSource=await read('./original-perl/core-main.cgi'),nameSource=await read('./original-perl/core-name.cgi');
 const localFileSources=freshLocalFiles?{bride:await read('./original-perl/pinned-bride.cgi'),request:await read('./original-perl/pinned-inc-req.cgi'),brideEdit:await read('./original-perl/pinned-inc-html-bride-edit.cgi'),requestSubmit:await read('./original-perl/pinned-req-s.cgi')}:null;
 const opts={...sources,localFileSources,...(stableRead?{originalStockViewSource:await read('./original-perl/core-stock.cgi'),originalMarketSurveySource:await read('./original-perl/core-shop-c.cgi'),originalItemDetailViewSource:await read('./original-perl/core-item-detail.cgi'),originalShowcaseViewSource:await read('./original-perl/core-inc-sc.cgi'),originalBalanceViewSource:await read('./original-perl/core-balance.cgi'),originalInfoViewSource:await read('./original-perl/core-inc-info.cgi')}:{}) ,...((stableGift||stableVariants)?{originalUseSubmitSource:await read('./original-perl/core-item-s.cgi')}:{}) ,enableReviewedStableGiftVariants:stableVariants||stableHttp,enableReviewedStableBookWork:stableWork,enableReviewedStableSourceTime:exactTime,enableReviewedMarketCommerce:stableBuy,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,originalMembershipSource:membershipSource,originalLoginSource:loginSource,originalIpSource:ipSource,originalLoginMainSource:mainSource,originalNameSource:nameSource,...(stableDiscard?{enableReviewedDiscard:true,originalDiscardFormSource:await read('./original-perl/core-inc-item-throw.cgi'),originalDiscardSubmitSource:await read('./original-perl/core-item-t.cgi')}:{}) ,...(stableSweep?{enableReviewedSweep:true,originalSweepFormSource:await read('./original-perl/core-sweep.cgi'),originalSweepSubmitSource:await read('./original-perl/core-sweep-s.cgi'),originalStockViewSource:await read('./original-perl/core-stock.cgi')}:{})};
 const streetModule=createStandardStreetModule(opts);
 if(freshLocalFiles)assert.throws(()=>createStandardStreetModule({...opts,localFileSources:{...localFileSources,request:localFileSources.request+'\n'}}),/fresh local file source drift/);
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
 const absent={'bride.cgi':{status:'absent'},'request.cgi':{status:'absent'}};
 if(freshLocalFiles){
   assert.deepEqual(initial.world.period.disk.streetLocalFiles,absent);
   const physical=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(initial.world));
   const names=await readdir(physical);assert.ok(!names.includes('bride.cgi')&&!names.includes('request.cgi'));
   const forged=structuredClone(initial.world);delete forged.period.disk.streetLocalFiles;
   // A legacy-shaped forgery cannot become signed authority. Legacy
   // preflight may stage an orphan but never advances the slot pointer.
   assert.throws(()=>store.save(forged,{expectedGeneration:1,careerProof:beginReviewedWorldHistory(forged),ownerCredentials:[],ownerDirectory:stale}));
   const invalid=structuredClone(initial.world);invalid.period.disk.streetLocalFiles['request.cgi']={status:'present',bytes:'',mtime:initial.world.nowSeconds};
   assert.throws(()=>store.preflight(invalid,{expectedGeneration:1,careerProof:beginReviewedWorldHistory(invalid),ownerCredentials:[],ownerDirectory:stale}));
   assert.equal(store.status().generation,1);
   const legacy=createStandardStreetModule({...opts,localFileSources:null});
   assert.throws(()=>legacy.validateReviewedWorldTimeState(initial.world));
 }else assert.equal(Object.hasOwn(initial.world.period.disk,'streetLocalFiles'),false);
 let observedNow=exactTime?1025399:1000000;
 let publisher,client={ip:'192.0.2.6',userAgent:'controlled fixture',mobile:false};
 const reader=createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>publisher.readCommittedSnapshot()});
 const makeSessions=()=>createStableOwnerSessions({configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,loginSource,
  readWorld:()=>publisher.read(),authenticateOwner:createCredentialOwnerAuthenticator({readCredentialRecord:reader,readCredentials:r=>r.credentials}),readSessionToken:r=>r.token,
  publishAuthenticatedLogin:ticket=>publisher.publishAuthenticatedLogin(ticket),clock:()=>observedNow});
 let sessions=makeSessions();
 const source={mainSource,configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,compilerSource:sources.originalCompilerSource,detailSource:sources.originalDetailSource,customSource:sources.originalCustomSource,newSource:sources.originalNewSource,loginSource,ipSource,membershipSource,nameSource};
 const routePaths={index:'../../index.cgi',main:'original-perl/core-main.cgi',item:'original-perl/core-item-detail.cgi',
   stock:'original-perl/core-stock.cgi',balance:'original-perl/core-balance.cgi',sweep:'original-perl/core-sweep.cgi',
   'sweep-s':'original-perl/core-sweep-s.cgi',buy:'original-perl/core-buy-view.cgi','buy-s':'original-perl/buy-s.cgi',
   'item-m':'original-perl/core-item-form.cgi','item-s':'original-perl/core-item-submit.cgi','sc-s':'original-perl/sc-s.cgi',new:'original-perl/new.cgi'};
 const sourceTurn=(sourceTimeHttp||platformTimeMode)?{clock:()=>observedNow,sources:{readSource:sources.originalDataReadSource,
   writeSource:sources.originalDataWriteSource,configSource:sources.originalConfigSource,turnSource:sources.originalTurnSource,
   actionSource:await read('../../action.cgi'),routeSources:Object.fromEntries(await Promise.all(Object.entries(routePaths).map(async ([k,v])=>[k,await read(v)])))}}:null;
 const admin={},platformRegistration=platformMode?{operatingStreetId:'street-alpha',settingsVersionId:'standard-street-source-v1',
   authorizeIntent:({context})=>context===admin}:null;
 const lease={},timeContext={};let leaseActive=true;
 const platformTime=platformTimeMode?{authorizeLease:({context,lease:given,scope})=>
   leaseActive&&context===timeContext&&given===lease&&scope.operatingStreetId==='street-alpha'&&
   scope.worldId==='11111111-1111-4111-8111-111111111111'&&scope.ruleModuleId==='standard-street'}:null;
 const publisherOptions={streetModule,historyPolicy,checkpointStore,sourceTurn,sourceSchedule:sourceTurn?.sources??null,platformTime,
   ownerLogin:{...source,readClientContext:request=>(stableHttp||sourceTimeHttp||multiPlatformMode)?request.client:client},registration:source,registrationClock:mode==='registration-clock'||multiPlatformMode?()=>observedNow:null,
   enableReviewedMultiOwnerLifecycle:multiPlatformMode,
   passwordChange:{membershipSource,readSource:sources.originalDataReadSource,itemDsl:sources.itemDsl,sessions},platformRegistration};
 publisher=createAccountWorldPublisher({saveStore:store,...publisherOptions});
 const body={expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'};
 if(multiPlatformMode){
   // The managed private port is supplied controlled, distinct trusted client
   // contexts. The actual loopback HTTP guard is NOT widened and does not trust
   // forwarded addresses. This is not an E production admission/lease test.
   const argsFor=i=>({context:admin,intent:{operatingStreetId:'street-alpha',accountId:'account-owner-'+i,worldId:publisher.read().worldId,
     ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',operationId:'22222222-2222-4222-8222-22222222222'+i},
     request:{client:{ip:'192.0.2.'+(10+i),userAgent:'managed fixture '+i,mobile:false}},
     body:{expectedRevision:publisher.status().revision,ownerName:'owner'+i,shopName:'source shop '+i,icon:3,password:'pw_'+i,confirmation:'pw_'+i}});
   const attempts=[],receipts=[];
   for(let i=0;i<3;i++){
     observedNow=1000000+i*61;
     const args=argsFor(i),before=publisher.status();
     assert.equal((await publisher.registerPlatformOwner({...args,context:{}})).code,'PLATFORM_REGISTRATION_DENIED');
     if(i>0){
       assert.equal((await publisher.registerPlatformOwner({...args,body:{...args.body,expectedRevision:before.revision-1}})).code,'REVISION_CONFLICT');
       assert.equal((await publisher.registerPlatformOwner({...args,request:attempts.at(-1).request})).code,'REGISTRATION_IP_DENIED');
       assert.equal((await publisher.registerPlatformOwner({...args,body:{...args.body,ownerName:'owner0'}})).code,'OWNER_NAME_EXISTS');
     }
     assert.deepEqual(publisher.status(),before);
     const result=await publisher.registerPlatformOwner(args);
     assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.code,'COMMITTED');
     assert.equal(result.receipt.shopId,100+i);assert.equal(result.receipt.revision,before.revision+1);
     assert.equal(result.receipt.generation,before.generation+1);assert.equal(result.receipt.reloadVerified,true);
     attempts.push(args);receipts.push(result.receipt);
     const saved=openStore().loadCommittedAccountState();
     assert.equal(saved.world.nowSeconds,1000000);assert.equal(saved.world.shops.length,i+1);
     assert.equal(saved.world.shops.at(-1).foundation,observedNow);assert.equal(saved.ownerCredentials.length,i+1);
     assert.equal(saved.world.period.disk.live['play.cgi'].mtime,observedNow);
     for(let k=0;k<=i;k++)assert.deepEqual(publisher.inspectPlatformRegistration(attempts[k]),receipts[k]);
     assert.deepEqual(await publisher.registerPlatformOwner(args),{ok:true,code:'PLATFORM_REGISTRATION_ALREADY_COMMITTED',receipt:result.receipt});
     assert.equal(publisher.status().generation,before.generation+1);
   }
   assert.equal((await publisher.registerOwner({body:argsFor(3).body})).code,'PLATFORM_REGISTRATION_REQUIRED');
   const registered=encodeMemorySnapshot(publisher.read());
   const fileScope={worldId:publisher.read().worldId,ruleModuleId:streetModule.id};
   function checkLocalFiles(current,clock){
     const status=publisher.status();
     const scope={worldId:current.worldId,streetId:current.streetId,revision:status.revision,generation:status.generation,observedAtSeconds:clock};
     const taxRate=Number(current.period.disk.live['play.cgi'].bytes.split('\n')[1].split(',')[3]);
     assert.deepEqual(publisher.readCommittedStreetFileScope(fileScope),{
       playHeader:{...scope,sourceName:'play.cgi',taxRate},
       bride:{...scope,sourceName:'bride.cgi',file:{status:freshLocalFiles?'absent':'unknown'}},
       requestFile:{...scope,sourceName:'request.cgi',file:{status:freshLocalFiles?'absent':'unknown'}}});
     if(freshLocalFiles)assert.deepEqual(current.period.disk.streetLocalFiles,absent);
     assert.deepEqual(publisher.status(),status);
   }
   checkLocalFiles(publisher.read(),observedNow);
   for(const wrongDisk of [createIndependentPeriodDiskStore({directory:join(directory,'foreign-world')}),{verify:()=>true,stage:()=>true}]){
     const unbound=createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore,periodDiskStore:wrongDisk,
       verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...historyPolicy})}});
     assert.equal(typeof unbound.loadCommittedSourceFileState,'undefined');
   }
   const clockBefore=observedNow;observedNow=publisher.read().nowSeconds-1;
   assert.throws(()=>publisher.readCommittedStreetFileScope(fileScope),/trusted account authority/);
   observedNow=clockBefore;
   assert.throws(()=>publisher.readCommittedStreetFileScope({...fileScope,worldId:'foreign-world'}),/trusted account authority/);
   assert.throws(()=>publisher.readCommittedStreetFileScope({...fileScope,ruleModuleId:'foreign-rule'}),/trusted account authority/);
   let handler;
   const server=http.createServer((req,res)=>handler(req,res));
   server.listen(0,'127.0.0.1');await once(server,'listening');
   t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
   const origin='http://127.0.0.1:'+server.address().port;
   handler=createAccountHttpHandler({publisher,sessions,origin});
   const cookies=['','',''];
   async function call(i,path,payload,extra={}){
     const headers={'user-agent':'actual owner '+i,...(cookies[i]?{cookie:cookies[i]}:{}),
       ...(payload===undefined?{}:{origin,'content-type':'application/json'}),...extra};
     const response=await fetch(origin+'/api/account'+path,{method:payload===undefined?'GET':'POST',headers,
       ...(payload===undefined?{}:{body:JSON.stringify(payload)})});
     const issued=response.headers.get('set-cookie');
     if(issued)cookies[i]=issued.includes('Max-Age=0')?'':issued.split(';')[0];
     const json=await response.json();
     for(const secret of ['ownerCredentials','ownerDirectory','careerProof','remoteaddr','pw_0','pw_1','pw_2','changed_pw'])
       assert.equal(JSON.stringify(json).includes(secret),false,secret);
     assert.equal(response.headers.get('cache-control'),'no-store');
     return {status:response.status,json};
   }
   observedNow=1000200;
   for(let i=0;i<3;i++){
     const login=await call(i,'/login',{ownerName:'owner'+i,password:'pw_'+i});
     assert.equal(login.status,200,JSON.stringify(login.json));assert.ok(cookies[i]);
   }
   assert.equal((await call(0,'/readCommittedStreetFileScope')).status,404);
   assert.equal((await call(0,'/readCommittedStreetFileScope',fileScope)).status,404);
   const logged=openStore().loadCommittedAccountState();
   assert.deepEqual(logged.world.shops,JSON.parse(registered).shops);
   assert.deepEqual(logged.ownerDirectory.map(row=>row.shopId),[100,101,102]);
   assert.ok(logged.ownerDirectory.every(row=>row.ip==='127.0.0.1'));
   for(let i=0;i<3;i++){
     const dto=await call(i,'/commerce');assert.equal(dto.status,200,JSON.stringify(dto.json));
     assert.equal(dto.json.shop.id,100+i);assert.equal(dto.json.mutationsReviewed,false);
   }
   const before=publisher.status(),beforeWorld=publisher.read(),oldCookie=cookies[1];
   assert.equal((await call(1,'/password',{expectedRevision:before.revision-1,password:'changed_pw',confirmation:'changed_pw'})).status,409);
   assert.equal((await call(1,'/password',{expectedRevision:before.revision,password:'changed_pw',confirmation:'changed_pw',shopId:100})).status,400);
   assert.deepEqual(publisher.status(),before);
   observedNow=1000260;
   const repass=await call(1,'/password',{expectedRevision:before.revision,password:'changed_pw',confirmation:'changed_pw'});
   assert.equal(repass.status,200,JSON.stringify(repass.json));
   const saved=openStore().loadCommittedAccountState();
   assert.equal(saved.generation,before.generation+1);assert.equal(saved.world.revision,before.revision+1);
   assert.deepEqual(saved.world.shops,beforeWorld.shops.map(row=>row.id===101?{...row,lastlogin:observedNow}:row));
   assert.equal(saved.world.period.disk.live['play.cgi'].mtime,observedNow);
   assert.deepEqual(saved.world.period.disk.live['lasttime.cgi'],beforeWorld.period.disk.live['lasttime.cgi']);
   assert.deepEqual(saved.world.period.disk.backup,beforeWorld.period.disk.backup);
   assert.deepEqual(saved.ownerDirectory,logged.ownerDirectory);
   assert.deepEqual(saved.ownerCredentials[0],logged.ownerCredentials[0]);assert.deepEqual(saved.ownerCredentials[2],logged.ownerCredentials[2]);
   assert.notEqual(saved.ownerCredentials[1].hash,logged.ownerCredentials[1].hash);
   assert.deepEqual(saved.ownerCredentials[1].platformBinding,logged.ownerCredentials[1].platformBinding);
   assert.equal((await call(1,'/commerce',undefined,{cookie:oldCookie})).status,401);
   assert.equal((await call(0,'/commerce')).status,200);assert.equal((await call(2,'/commerce')).status,200);
   assert.equal((await call(1,'/login',{ownerName:'owner1',password:'pw_1'})).status,401);
   const freshStreet=createStandardStreetModule(opts),freshCheckpoint=createReviewedHistoryCheckpointStore({directory,sourceFingerprint:'a'.repeat(64),interpreter:'controlled-registration-source',crossPeriod:true});
   const freshPolicy={...historyPolicy,streetModule:freshStreet,isOrdinaryCommand:c=>isReviewedOrdinaryCommand(c,freshStreet)};
   const freshStore=createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore:freshCheckpoint,periodDiskStore:createIndependentPeriodDiskStore({directory}),
     verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore:freshCheckpoint,...freshPolicy})}});
   sessions=makeSessions();
   publisher=createAccountWorldPublisher({...publisherOptions,saveStore:freshStore,streetModule:freshStreet,historyPolicy:freshPolicy,checkpointStore:freshCheckpoint,passwordChange:{...publisherOptions.passwordChange,sessions}});
   handler=createAccountHttpHandler({publisher,sessions,origin});
   assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(saved.world));
   assert.equal((await call(0,'/commerce')).status,401);assert.equal((await call(2,'/commerce')).status,401);
   for(let i=0;i<3;i++)assert.deepEqual(publisher.inspectPlatformRegistration(attempts[i]),receipts[i]);
   assert.equal((await call(1,'/login',{ownerName:'owner1',password:'changed_pw'})).status,200);
   assert.equal((await call(1,'/commerce')).json.shop.id,101);
   const reloaded=freshStore.loadCommittedAccountState().world;
   assert.equal(reloaded.shops.length,3);
   checkLocalFiles(reloaded,observedNow);
   const play=reloaded.period.disk.live['play.cgi'];
   const playPath=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(reloaded),'play.cgi');
   if(freshLocalFiles){
     const physical=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(reloaded));
     const names=await readdir(physical);assert.ok(!names.includes('bride.cgi')&&!names.includes('request.cgi'));
     await writeFile(join(physical,'request.cgi'),''); // empty is not absent
   }else await utimes(playPath,play.mtime+1,play.mtime+1);
   assert.throws(()=>publisher.readCommittedStreetFileScope(fileScope),{code:'ACCOUNT_RECOVERY_REQUIRED'});
   assert.throws(()=>publisher.read(),{code:'ACCOUNT_RECOVERY_REQUIRED'});
   return;
 }
 throw new Error('selected managed local file test must take multi-platform path');
});
