import test from 'node:test';
import http from 'node:http';
import {once} from 'node:events';
import {createAccountHttpHandler} from '../src/r4-account-http.mjs';
import {createAccountEntryStaticHandler} from '../src/r4-account-entry-static.mjs';
import {createAccountUseResultPresenter} from '../src/r4-account-use-result.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,utimes,writeFile,readdir,stat,unlink} from 'node:fs/promises';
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

for(const mode of ['registration','registration-clock','discard','sweep','buy','shelf','gift','gift-books','gift-training','gift-cow','gift-market','commerce-read','account-http','book-work','exact-time','source-time-http','platform-binding','platform-time','multi-platform-binding','multi-platform-binding-local-files','multi-platform-binding-request','multi-platform-binding-request-completion','multi-platform-binding-house-read','multi-platform-binding-house-legacy','f70-career',...(process.env.F81_PLAYWRIGHT_MODULE?['f81-career-browser']:[])])test(mode==='f81-career-browser'?'F81 controlled Chromium legal guide purchase and career change':mode==='f70-career'?'F70 controlled authentic account source market guide acquisition, career USE, ACL, CAS and durable replay':mode==='multi-platform-binding-house-read'?'D211 signed fresh house read through account publisher':mode==='multi-platform-binding-house-legacy'?'D211 legacy unknown house read through account publisher':mode==='multi-platform-binding-request-completion'?'D189 controlled signed request fulfillment and collection from lawful gift acquisition':mode==='multi-platform-binding-request'?'D188 controlled signed request new and withdrawal publication':mode==='multi-platform-binding-local-files'?'D187 controlled fresh local file absence signed generation and restart':mode==='multi-platform-binding'?'D169 controlled managed three-owner publication and actual loopback login/repass with signed reload':mode==='platform-time'?'D137 managed private source Turn requires exact scope and lease, commits and reloads without HTTP trigger':mode==='registration-clock'?'D115 controlled first registration request clock survives signed CAS/history/reload without running Turn':mode==='platform-binding'?'D106 managed registration commits recoverable operation receipt in the same signed owner generation':mode==='source-time-http'?'D101 controlled real HTTP main source clock gate and strict disk reload':mode==='exact-time'?'D100 controlled stable account exact seconds CAS history and durable crossing':mode==='book-work'?'D83 controlled stable owner source book work and exact callback log rows':mode==='account-http'?'D78 real loopback stable account HTTP session and durable mutation boundary':mode==='commerce-read'?'D77 stable owner read commerce exact ACL and source views':mode==='gift-market'?'D76 stable positive-price market acquisition and payment via legal gift exchange':mode.startsWith('gift-')?'D75 stable owner gift exchange '+mode:mode==='gift'?'D74 stable ID100 deterministic gift-map exchange requires owner session and emits no invented log':mode==='shelf'?'D73 stable ID100 owner listing and removal preserve source price, action time and log attribution':mode==='buy'?'D72 stable ID100 market purchase uses actual quote, source log and owner ACL':mode==='sweep'?'D69 stable ID100 source sweep consumes stored action time and replays owner-authorized discard/sweep':mode==='discard'?'D68 stable ID100 source discard requires owner session, preserves source header and replays durable history':'D67 registration uses source nextid100, private KDF and directory gates, durable replay and stable login/repass',async t=>{
 const requestCompletion=mode==='multi-platform-binding-request-completion';
 const requestPublication=mode==='multi-platform-binding-request'||requestCompletion;
 const houseRead=mode==='multi-platform-binding-house-read'||mode==='multi-platform-binding-house-legacy';
 const freshLocalFiles=mode==='multi-platform-binding-local-files'||mode==='multi-platform-binding-house-read'||requestPublication;
 const multiPlatformMode=mode==='multi-platform-binding'||freshLocalFiles||houseRead,platformTimeMode=mode==='platform-time',platformMode=mode==='platform-binding'||platformTimeMode||multiPlatformMode,careerBrowser=mode==='f81-career-browser',career=mode==='f70-career'||careerBrowser,sourceTimeHttp=mode==='source-time-http'||career,exactTime=mode==='exact-time'||sourceTimeHttp||platformTimeMode,stableWork=mode==='book-work',stableDiscard=!['registration','registration-clock'].includes(mode),stableHttp=mode==='account-http',stableSweep=mode==='sweep'||stableHttp,stableRead=mode==='commerce-read'||stableHttp||sourceTimeHttp||platformTimeMode,stablePaidBuy=mode==='gift-market',stableVariants=requestCompletion||mode.startsWith('gift-')&&!stablePaidBuy,stableBuy=exactTime||stableWork||['buy','shelf','gift'].includes(mode)||stableVariants||stablePaidBuy||stableRead,stableShelf=mode==='shelf',stableGift=stableWork||mode==='gift'||stablePaidBuy||stableRead;
 const directory=await mkdtemp(join(tmpdir(),'akimono-register-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
 const read=async p=>normalizeLocalSourceText(await readFile(new URL(p,import.meta.url),'utf8'));
 const membershipSource=await read('./original-perl/pinned-membership-user.cgi'),loginSource=await read('./original-perl/pinned-login.cgi'),ipSource=await read('./original-perl/pinned-ip.cgi'),mainSource=await read('./original-perl/core-main.cgi'),nameSource=await read('./original-perl/core-name.cgi');
 const localFileSources=freshLocalFiles?{bride:await read('./original-perl/pinned-bride.cgi'),request:await read('./original-perl/pinned-inc-req.cgi'),brideEdit:await read('./original-perl/pinned-inc-html-bride-edit.cgi'),requestSubmit:await read('./original-perl/pinned-req-s.cgi')}:null;
 const houseReadSources=houseRead?Object.fromEntries(await Promise.all(Object.entries({wrapper:'./original-perl/pinned-bride.cgi',town:'./original-perl/pinned-hometown.cgi',edit:'./original-perl/pinned-inc-html-bride-edit.cgi',form:'./original-perl/pinned-inc-html-bride.cgi',view:'./original-perl/pinned-inc-html-bride-list.cgi',map:'../../custom/inc-hometown.cgi',calc:'./original-perl/calc.cgi',config:'../../_config.cgi',itemDsl:'../../custom/inc-item-data.cgi',rebelDsl:'../../custom/inc-rebel-data.cgi',func:'./original-perl/inc-func.cgi',time:'./original-perl/pinned-time.cgi',detail:'./original-perl/core-detail.cgi',compiler:'./original-perl/inc-makeitem.cgi'}).map(async ([k,v])=>[k,await read(v)]))):null;
 const requestSources=requestPublication?{...(requestCompletion?{enableCompletion:true}:{}),handler:localFileSources.requestSubmit,reader:localFileSources.request,detail:await read('./original-perl/pinned-req-l.cgi'),list:await read('./original-perl/pinned-req.cgi'),form:await read('./original-perl/pinned-req-f.cgi'),calc:await read('./original-perl/calc.cgi'),config:sources.originalConfigSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,action:await read('../../action.cgi')}:null;
 const opts={...sources,localFileSources,requestSources,...(stableRead?{originalStockViewSource:await read('./original-perl/core-stock.cgi'),originalMarketSurveySource:await read('./original-perl/core-shop-c.cgi'),originalItemDetailViewSource:await read('./original-perl/core-item-detail.cgi'),originalShowcaseViewSource:await read('./original-perl/core-inc-sc.cgi'),originalBalanceViewSource:await read('./original-perl/core-balance.cgi'),originalInfoViewSource:await read('./original-perl/core-inc-info.cgi')}:{}) ,...((stableGift||stableVariants)?{originalUseSubmitSource:await read('./original-perl/core-item-s.cgi')}:{}) ,enableReviewedStableGiftVariants:stableVariants||stableHttp,enableReviewedStableBookWork:stableWork,enableReviewedStableCareerChange:career,enableReviewedStableSourceTime:exactTime,enableReviewedMarketCommerce:stableBuy,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,originalMembershipSource:membershipSource,originalLoginSource:loginSource,originalIpSource:ipSource,originalLoginMainSource:mainSource,originalNameSource:nameSource,...(stableDiscard?{enableReviewedDiscard:true,originalDiscardFormSource:await read('./original-perl/core-inc-item-throw.cgi'),originalDiscardSubmitSource:await read('./original-perl/core-item-t.cgi')}:{}) ,...(stableSweep?{enableReviewedSweep:true,originalSweepFormSource:await read('./original-perl/core-sweep.cgi'),originalSweepSubmitSource:await read('./original-perl/core-sweep-s.cgi'),originalStockViewSource:await read('./original-perl/core-stock.cgi')}:{})};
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
 const repo=createSourceReviewedMemoryWorldAdapter({initialWorld:createInitialWorld({worldId:platformMode?'11111111-1111-4111-8111-111111111111':'registration-fixture',nowSeconds:career?1000000:exactTime?1025399:1000000}),streetModule});
 const initial=executeMemoryCommand({repository:repo,streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});assert.equal(initial.ok,true,JSON.stringify(initial.details));
 const store=openStore();
 const stale=[{ownerName:'retired',shopName:'reserved shop',shopId:99,ip:'192.0.2.5',userAgent:'old fixture'}];
 store.save(initial.world,{expectedGeneration:0,careerProof:beginReviewedWorldHistory(initial.world),ownerCredentials:[],ownerDirectory:careerBrowser?[]:stale});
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
   const legacy=createStandardStreetModule({...opts,localFileSources:null,requestSources:null});
   assert.throws(()=>legacy.validateReviewedWorldTimeState(initial.world));
 }else assert.equal(Object.hasOwn(initial.world.period.disk,'streetLocalFiles'),false);
 let observedNow=career?1000000:exactTime?1025399:1000000;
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
 const ownerClockSources=careerBrowser?{menuSource:await read('../../custom/inc-menu.cgi'),configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,timeSource:await read('./original-perl/pinned-time.cgi'),incMainSource:await read('./original-perl/core-inc-main.cgi'),infoSource:opts.originalInfoViewSource}:null;
 const lease={},timeContext={};let leaseActive=true;
 const platformTime=platformTimeMode?{authorizeLease:({context,lease:given,scope})=>
   leaseActive&&context===timeContext&&given===lease&&scope.operatingStreetId==='street-alpha'&&
   scope.worldId==='11111111-1111-4111-8111-111111111111'&&scope.ruleModuleId==='standard-street'}:null;
 const publisherOptions={streetModule,historyPolicy,checkpointStore,ownerClockSources,sourceTurn,sourceSchedule:sourceTurn?.sources??null,platformTime,houseReadSources,
   ownerLogin:{...source,readClientContext:request=>(stableHttp||sourceTimeHttp||multiPlatformMode)?request.client:client},registration:source,registrationClock:mode==='registration-clock'||multiPlatformMode?()=>observedNow:null,
   enableReviewedMultiOwnerLifecycle:multiPlatformMode,
   passwordChange:{membershipSource,readSource:sources.originalDataReadSource,itemDsl:sources.itemDsl,sessions},platformRegistration};
 if(houseRead)assert.throws(()=>createAccountWorldPublisher({saveStore:store,...publisherOptions,houseReadSources:{...houseReadSources,compiler:houseReadSources.compiler+'\n'}}),/source drift/);
 publisher=createAccountWorldPublisher({saveStore:store,...publisherOptions});
 if(!houseRead)assert.equal(typeof publisher.readSharedHouse,'undefined');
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
       requestFile:{...scope,sourceName:'request.cgi',file:requestPublication?current.period.disk.streetLocalFiles['request.cgi']:{status:freshLocalFiles?'absent':'unknown'}}});
     if(freshLocalFiles&&!requestPublication)assert.deepEqual(current.period.disk.streetLocalFiles,absent);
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
   const privateRequest=i=>({token:cookies[i].split('=')[1],client:{ip:'127.0.0.1',userAgent:'actual owner '+i,mobile:false}});
   if(houseRead){
     const before=publisher.status(),wire=encodeMemorySnapshot(publisher.read()),request=privateRequest(1);
     const guest={token:null};
     assert.deepEqual(publisher.readSharedHouse({request:guest}),{ok:false,code:'OWNER_SESSION_DENIED'});
     assert.deepEqual(publisher.readSharedHouse({request,guest:true}),{ok:false,code:'OWNER_SESSION_DENIED'});
     assert.deepEqual(publisher.readSharedHouse({request:guest,guest:true,view:'town'}),{ok:false,code:'OWNER_SESSION_DENIED'});
     assert.deepEqual(publisher.readSharedHouse({request,view:'detail',no:0}),{ok:false,code:'BAD_REQUEST'});
     // Existing stable session authority binds a bearer token to a stable
     // owner, not to the request User-Agent (original CheckUserPass). Test
     // an invalid token and attempted client identity override instead.
     const wrongToken=(request.token[0]==='0'?'1':'0')+request.token.slice(1);
     assert.deepEqual(publisher.readSharedHouse({request:{...request,token:wrongToken}}),{ok:false,code:'OWNER_SESSION_DENIED'});
     const bearer=publisher.readSharedHouse({request:{...request,client:{...request.client,userAgent:'foreign'},shopId:100,ownerName:'owner0'}});
     if(freshLocalFiles){assert.equal(bearer.ok,true);assert.equal(bearer.shopId,101);}
     else assert.deepEqual(bearer,{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
     const church=publisher.readSharedHouse({request}),publicChurch=publisher.readSharedHouse({request:guest,guest:true});
     if(freshLocalFiles){
       assert.equal(church.ok,true,JSON.stringify(church));assert.equal(church.shopId,101);
       assert.equal(church.submissionAvailable,false);assert.deepEqual(church.sharedHouse.rows,[]);
       assert.deepEqual(church.sharedHouse.links,[{route:'bride',form:'pro'}]);
       assert.equal(publicChurch.ok,true,JSON.stringify(publicChurch));assert.equal(publicChurch.shopId,null);
       assert.deepEqual(publicChurch.sharedHouse.links,[]);assert.deepEqual(publicChurch.sharedHouse.forms,[]);
       const propose=publisher.readSharedHouse({request,view:'propose'});
       assert.equal(propose.ok,true,JSON.stringify(propose));assert.equal(propose.submissionAvailable,false);
       assert.deepEqual(propose.sharedHouse.forms[0].fields.find(f=>f.name==='tg').options.map(o=>o.value),[100,101,102]);
       const town=publisher.readSharedHouse({request,view:'town'});
       assert.equal(town.ok,true,JSON.stringify(town));assert.equal(town.sharedHouse.tiles.length,16);
       const detail=publisher.readSharedHouse({request,view:'detail',no:1});
       assert.equal(detail.ok,true,JSON.stringify(detail));assert.equal(detail.sharedHouse.reason,'指定された情報は存在しません');
       assert.deepEqual(publisher.readSharedHouse({request,view:'construct',no:1,place:101}),{ok:false,code:'OWNER_SESSION_DENIED'});
       for(const dto of [church,publicChurch,propose,town,detail]){
         assert.equal(dto.submissionAvailable,false);
         for(const secret of ['ownerCredentials','ownerDirectory','careerProof','pw_1','remoteaddr','bride.cgi'])assert.equal(JSON.stringify(dto).includes(secret),false,secret);
       }
     }else for(const dto of [church,publicChurch,publisher.readSharedHouse({request,view:'propose'})])assert.deepEqual(dto,{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
     assert.equal(typeof publisher.mutateOwnerSharedHouse,'undefined');
     assert.equal((await call(1,'/house')).status,404);
     assert.deepEqual(publisher.status(),before);assert.equal(encodeMemorySnapshot(publisher.read()),wire);
     // Real reload into a new publisher/session authority: old session cannot
     // authorize a private read; public church still uses the signed generation.
     sessions=makeSessions();
     publisher=createAccountWorldPublisher({...publisherOptions,saveStore:openStore(),passwordChange:{...publisherOptions.passwordChange,sessions}});
     handler=createAccountHttpHandler({publisher,sessions,origin});
     assert.deepEqual(publisher.readSharedHouse({request}),{ok:false,code:'OWNER_SESSION_DENIED'});
     assert.deepEqual(publisher.readSharedHouse({request:guest,guest:true}),publicChurch);
     assert.deepEqual(publisher.status(),before);
     const current=publisher.read();
     const physical=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(current));
     assert.ok(!(await readdir(physical)).includes('bride.cgi'));
     await writeFile(join(physical,'bride.cgi'),''); // physical empty is not signed absence
     assert.throws(()=>publisher.readSharedHouse({request:guest,guest:true}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
     assert.throws(()=>publisher.read(),{code:'ACCOUNT_RECOVERY_REQUIRED'});
     return;
   }
   let requestAfter;
   if(requestPublication){
     observedNow=1000210;
     const old=publisher.read(),status=publisher.status(),body={expectedRevision:old.revision,command:{kind:'new',itemno:-1,num:50,prn:1,pr:1,unit:false}};
     assert.equal((await call(1,'/mutateOwnerRequestBoard',body)).status,404);
     assert.equal(publisher.mutateOwnerRequestBoard({request:{token:null},body}).code,'OWNER_SESSION_DENIED');
     assert.equal(publisher.commit({kind:'request-board-write',expectedRevision:old.revision,shopId:101,observedAtSeconds:observedNow,request:body.command}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
     assert.equal(publisher.mutateOwnerRequestBoard({request:privateRequest(1),body:{...body,taxRate:0}}).code,'BAD_REQUEST');
     const result=publisher.mutateOwnerRequestBoard({request:privateRequest(1),body});assert.equal(result.ok,true,JSON.stringify(result));
     const now=publisher.read(),file=now.period.disk.streetLocalFiles['request.cgi'];
     assert.deepEqual(result.details,{action:'request-board-write',shopId:101,kind:'new',no:1,tax:0});
     assert.deepEqual(file,{status:'present',bytes:'1,'+(observedNow+172800)+',101,-1,50,1,1,0\n',mtime:observedNow});
     assert.equal(now.shops[1].money,old.shops[1].money-50);assert.equal(now.shops[1].paytoday,old.shops[1].paytoday+50);assert.equal(now.shops[1].lastlogin,observedNow);
     assert.deepEqual(now.shops.filter(s=>s.id!==101),old.shops.filter(s=>s.id!==101));
     assert.equal(now.nowSeconds,old.nowSeconds);assert.deepEqual(now.market,old.market);assert.equal(now.period.disk.live['play.cgi'].mtime,observedNow);
     assert.deepEqual(now.period.disk.backup,old.period.disk.backup);assert.equal(publisher.status().generation,status.generation+1);
     const disk=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(now),'request.cgi');
     assert.equal(await readFile(disk,'utf8'),file.bytes);assert.equal(Math.floor((await stat(disk)).mtimeMs/1000),file.mtime);
     assert.equal(publisher.mutateOwnerRequestBoard({request:privateRequest(1),body}).code,'REVISION_CONFLICT');
     assert.equal(publisher.mutateOwnerRequestBoard({request:privateRequest(0),body:{expectedRevision:now.revision,command:{kind:'end',no:1}}}).ok,false);
     const refused=publisher.mutateOwnerRequestBoard({request:privateRequest(0),body:{expectedRevision:now.revision,command:{kind:'plus',no:1}}});
     if(requestCompletion)assert.equal(refused.ok,false);else assert.equal(refused.code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
     assert.deepEqual(publisher.read(),now);checkLocalFiles(now,observedNow);requestAfter=file;
   }else assert.equal(typeof publisher.mutateOwnerRequestBoard,'undefined');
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
   if(requestPublication){
     const old=publisher.read();assert.deepEqual(old.period.disk.streetLocalFiles['request.cgi'],requestAfter);
     const status=publisher.status();observedNow+=1;
     const result=publisher.mutateOwnerRequestBoard({request:privateRequest(1),body:{expectedRevision:old.revision,command:{kind:'end',no:1}}});assert.equal(result.ok,true,JSON.stringify(result));
     const now=publisher.read();assert.equal(now.shops[1].money,old.shops[1].money+50);assert.equal(now.shops[1].paytoday,old.shops[1].paytoday);
     assert.deepEqual(now.period.disk.streetLocalFiles['request.cgi'],{status:'present',bytes:'',mtime:observedNow});
     assert.equal(publisher.status().generation,status.generation+1);assert.equal(now.nowSeconds,old.nowSeconds);
     assert.deepEqual(now.shops.filter(s=>s.id!==101),old.shops.filter(s=>s.id!==101));
     assert.deepEqual(freshStore.loadCommittedAccountState().world,now);
   }
   if(requestCompletion){
     // Actual native registration -> legal USE0 (two vouchers -> maps).
     // No seeded stock or forged save. Complete a second request after
     // the original D188 create/withdraw and publisher reconstruction.
     assert.equal((await call(0,'/login',{ownerName:'owner0',password:'pw_0'})).status,200);
     observedNow+=10;
     const giftBefore=publisher.read(),gift=publisher.exchangeOwnerGift({request:privateRequest(0),body:{expectedRevision:giftBefore.revision,itemId:79,useId:0,requestedCount:1}});
     assert.equal(gift.ok,true,JSON.stringify(gift.details));assert.equal(gift.world.shops[0].item[78],giftBefore.shops[0].item[78]-2);
     assert.equal(gift.world.shops[0].item[8],giftBefore.shops[0].item[8]+1);
     const publish=(i,command)=>publisher.mutateOwnerRequestBoard({request:privateRequest(i),body:{expectedRevision:publisher.status().revision,command}});
     const a=publisher.read(),g=publisher.status().generation;observedNow+=10;
     const newReq=publish(1,{kind:'new',itemno:-1,num:10000,prn:9,pr:1,unit:false});assert.equal(newReq.ok,true,JSON.stringify(newReq.details));
     const b=publisher.read(),expiry=observedNow+172800;
     assert.equal(b.shops[1].money,a.shops[1].money-10000);assert.equal(b.shops[1].paytoday,a.shops[1].paytoday+10000);
     assert.equal(b.period.disk.streetLocalFiles['request.cgi'].bytes,'1,'+expiry+',101,-1,10000,9,1,0\n');
     assert.equal(publish(1,{kind:'plus',no:1}).ok,false);assert.equal(publish(1,{kind:'thank',no:1}).ok,false);
     assert.equal(publish(0,{kind:'thank',no:1}).ok,false);assert.deepEqual(publisher.read(),b);
     observedNow+=10;const plus=publish(0,{kind:'plus',no:1});assert.equal(plus.ok,true,JSON.stringify(plus.details));
     const d=publisher.read(),f=d.period.disk.streetLocalFiles['request.cgi'];
     assert.equal(d.shops[0].item[8],b.shops[0].item[8]-1);
     assert.equal(d.shops[0].money,b.shops[0].money+10000);assert.equal(d.shops[0].saletoday,b.shops[0].saletoday+10000);
     assert.equal(d.shops[0].paytoday,b.shops[0].paytoday);assert.equal(d.shops[0].lastlogin,observedNow);
     assert.deepEqual(d.shops.slice(1),b.shops.slice(1));
     assert.deepEqual(f,{status:'present',bytes:'1,'+expiry+',101,-1,10000,9,1,100\n',mtime:observedNow});
     const physical=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(d),'request.cgi');
     assert.equal(await readFile(physical,'utf8'),f.bytes);assert.equal(Math.floor((await stat(physical)).mtimeMs/1000),f.mtime);
     const completed=freshStore.loadCommittedAccountState();assert.deepEqual(completed.world,d);
     const oldRequestMode=createStandardStreetModule({...opts,requestSources:{...requestSources,enableCompletion:false}});
     assert.throws(()=>verifyReviewedWorldHistory({...freshPolicy,streetModule:oldRequestMode,isOrdinaryCommand:c=>isReviewedOrdinaryCommand(c,oldRequestMode),world:completed.world,proof:completed.careerProof,generation:completed.generation,checkpointStore:freshCheckpoint}));
     assert.equal(publish(0,{kind:'plus',no:1}).ok,false);assert.equal(publish(1,{kind:'end',no:1}).ok,false);
     assert.equal(publish(0,{kind:'thank',no:1}).ok,false);assert.deepEqual(publisher.read(),d);
     observedNow+=10;const thank=publish(1,{kind:'thank',no:1});assert.equal(thank.ok,true,JSON.stringify(thank.details));
     const z=publisher.read();assert.equal(z.shops[1].item[8],d.shops[1].item[8]+1);assert.equal(z.shops[1].money,d.shops[1].money);
     assert.equal(z.shops[1].lastlogin,observedNow);assert.deepEqual(z.shops.filter(s=>s.id!==101),d.shops.filter(s=>s.id!==101));
     assert.deepEqual(z.period.disk.streetLocalFiles['request.cgi'],{status:'present',bytes:'',mtime:observedNow});
     assert.equal(z.revision,a.revision+3);assert.equal(publisher.status().generation,g+3);
     assert.equal(z.nowSeconds,a.nowSeconds);assert.deepEqual(z.market,a.market);assert.deepEqual(z.period.disk.backup,a.period.disk.backup);
     assert.deepEqual(z.period.disk.live['lasttime.cgi'],a.period.disk.live['lasttime.cgi']);assert.deepEqual(z.period.disk.live['log0.cgi'],a.period.disk.live['log0.cgi']);
     assert.deepEqual(freshStore.loadCommittedAccountState().world,z);
     assert.equal(publish(1,{kind:'thank',no:1}).ok,false);assert.deepEqual(publisher.read(),z);
     console.log('D189_REQUEST_COMPLETION '+JSON.stringify({lawfulGift:true,ownerId:101,fulfillerId:100,itemId:9,cash:10000,revisionBefore:a.revision,revisionAfter:z.revision,generationBefore:g,generationAfter:publisher.status().generation,formalPlayerAcceptance:false}));
   }
   const reloaded=freshStore.loadCommittedAccountState().world;
   assert.equal(reloaded.shops.length,3);
   checkLocalFiles(reloaded,observedNow);
   const play=reloaded.period.disk.live['play.cgi'];
   const playPath=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(reloaded),'play.cgi');
   if(requestPublication){
     const physical=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(reloaded),'request.cgi');assert.equal(await readFile(physical,'utf8'),'');await unlink(physical);
   }else if(freshLocalFiles){
     const physical=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(reloaded));
     const names=await readdir(physical);assert.ok(!names.includes('bride.cgi')&&!names.includes('request.cgi'));
     await writeFile(join(physical,'request.cgi'),''); // empty is not absent
   }else await utimes(playPath,play.mtime+1,play.mtime+1);
   assert.throws(()=>publisher.readCommittedStreetFileScope(fileScope),{code:'ACCOUNT_RECOVERY_REQUIRED'});
   assert.throws(()=>publisher.read(),{code:'ACCOUNT_RECOVERY_REQUIRED'});
   return;
 }
 if(platformMode){
   const intent={operatingStreetId:'street-alpha',accountId:'account-owner',worldId:publisher.read().worldId,
    ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',operationId:'22222222-2222-4222-8222-222222222222'};
   const args={context:admin,intent,body};
   assert.equal(publisher.inspectPlatformRegistration(args),null);
   assert.equal((await publisher.registerOwner({body})).code,'PLATFORM_REGISTRATION_REQUIRED');
   assert.equal((await publisher.registerPlatformOwner({...args,context:{}})).code,'PLATFORM_REGISTRATION_DENIED');
   assert.throws(()=>publisher.inspectPlatformRegistration({...args,context:{}}),{code:'PLATFORM_REGISTRATION_DENIED'});
   assert.equal((await publisher.registerPlatformOwner({...args,intent:{...intent,worldId:'33333333-3333-4333-8333-333333333333'}})).code,'PLATFORM_REGISTRATION_DENIED');
   client={...client,ip:'192.0.2.5'};
   assert.equal((await publisher.registerPlatformOwner(args)).code,'REGISTRATION_IP_DENIED');
   client={...client,ip:'192.0.2.6'};
   assert.deepEqual(publisher.status(),{generation:1,revision:1});
   // Both begin from the same revision; only one credential/world CAS may win.
   // This simulates two trusted retries, not spoofed network clients.
   const pair=await Promise.all([publisher.registerPlatformOwner(args),publisher.registerPlatformOwner(args)]);
   const won=pair.find(x=>x.ok);
   assert.ok(won);assert.equal(pair.filter(x=>x.code==='COMMITTED').length,1);
   assert.ok(pair.every(x=>x.ok||x.code==='REVISION_CONFLICT'));
   const receipt={...intent,shopId:100,generation:2,revision:2,state:'committed',reloadVerified:true};
   assert.deepEqual(won.receipt,receipt);
   assert.deepEqual(publisher.inspectPlatformRegistration(args),receipt);
   const committed=openStore().loadCommittedAccountState();
   assert.deepEqual(publisher.status(),{generation:2,revision:2});
   assert.equal(committed.world.shops.length,1);assert.equal(committed.world.shops[0].money,100000);
   assert.equal(committed.ownerCredentials[0].platformBinding.operationId,intent.operationId);
   assert.ok(!JSON.stringify([committed.world,committed.careerProof]).includes(intent.operationId));
   for(const secret of ['old_pw','ownerCredentials','salt','hash','careerProof'])assert.ok(!JSON.stringify(won).includes(secret));
   // Simulate E losing its completion response and D publisher restart.
   assert.throws(()=>createAccountWorldPublisher({saveStore:openStore(),...publisherOptions,platformRegistration:null}),/trusted account authority/);
   publisher=createAccountWorldPublisher({saveStore:openStore(),...publisherOptions});
   assert.deepEqual(publisher.inspectPlatformRegistration(args),receipt);
   assert.deepEqual((await publisher.registerPlatformOwner(args)),{ok:true,code:'PLATFORM_REGISTRATION_ALREADY_COMMITTED',receipt});
   assert.equal((await publisher.registerPlatformOwner({...args,body:{...body,shopName:'other shop'}})).code,'PLATFORM_REGISTRATION_CONFLICT');
   const conflict={...intent,operationId:'44444444-4444-4444-8444-444444444444'};
   assert.equal((await publisher.registerPlatformOwner({...args,intent:conflict})).code,'PLATFORM_REGISTRATION_CONFLICT');
   assert.throws(()=>publisher.inspectPlatformRegistration({...args,intent:{...intent,accountId:'account-other'}}),{code:'PLATFORM_REGISTRATION_CONFLICT'});
   assert.deepEqual(publisher.status(),{generation:2,revision:2});
   const request=await sessions.issue({credentials:{ownerName:'owner',password:'old_pw'}});
   assert.equal(sessions.resolveAuthenticatedActor({request,world:publisher.read()}).shopId,100);
   const changed=await publisher.changePassword({request,body:{expectedRevision:3,password:'new_pw',confirmation:'new_pw'}});
   assert.equal(changed.ok,true,JSON.stringify(changed.details));
   assert.deepEqual(publisher.inspectPlatformRegistration(args),receipt,'repass cannot replace operation receipt');
   const after=openStore().loadCommittedAccountState();
   assert.deepEqual(after.ownerCredentials[0].platformBinding,committed.ownerCredentials[0].platformBinding);
   assert.notEqual(after.ownerCredentials[0].hash,committed.ownerCredentials[0].hash);
   assert.equal(after.generation,4);assert.equal(after.world.revision,4);
   if(platformTimeMode){
     const scope={operatingStreetId:intent.operatingStreetId,worldId:intent.worldId,ruleModuleId:intent.ruleModuleId};
     const args={context:timeContext,lease,...scope,expectedRevision:4,expectedGeneration:4};
     const submit=input=>publisher.submitPlatformSourceTime(input);
     const schedule=()=>publisher.readCommittedSchedule({worldId:scope.worldId,ruleModuleId:scope.ruleModuleId});
     assert.equal(publisher.refreshMainSourceTime,undefined,'managed lease cannot be bypassed by legacy HTTP trigger');
     assert.equal(publisher.commit({kind:'advance-reviewed-world-time',expectedRevision:4,exactSeconds:301}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
     observedNow=1025699;
     assert.equal(schedule().nextSourceCheckAtSeconds,1025700);
     const priorSchedule=schedule(),priorWorld=encodeMemorySnapshot(publisher.read()),priorStatus=publisher.status();
     const slotPaths=['world-a.json','world-b.json'].map(n=>join(directory,n));
     const slotBytes=()=>Promise.all(slotPaths.map(p=>readFile(p)));
     const priorSlots=await slotBytes();
     const notDue=submit(args);
     assert.deepEqual(notDue,{ok:false,code:'SOURCE_TURN_NOT_DUE'});
     assert.deepEqual(publisher.status(),priorStatus);
     assert.equal(encodeMemorySnapshot(publisher.read()),priorWorld);
     assert.deepEqual(openStore().loadCommittedAccountState(),after);
     assert.deepEqual(schedule(),priorSchedule);
     assert.deepEqual(await slotBytes(),priorSlots);
     observedNow=1025700;
     for(const bad of [{...args,lease:{}},{...args,context:{}},{...args,operatingStreetId:'street-other'},
       {...args,worldId:'wrong-world'},{...args,ruleModuleId:'other'},{...args,exactSeconds:301},{...args,nowSeconds:observedNow}])
       assert.equal(submit(bad).code,'PLATFORM_TIME_DENIED');
     leaseActive=false;assert.equal(submit(args).code,'PLATFORM_TIME_DENIED');leaseActive=true;
     assert.equal(submit({...args,expectedRevision:3}).code,'REVISION_CONFLICT');
     assert.equal(submit({...args,expectedGeneration:3}).code,'REVISION_CONFLICT');
     assert.deepEqual(publisher.status(),{revision:4,generation:4});
     assert.equal(schedule().worldRevision,4,'due read did not publish');
     assert.deepEqual(submit(args),{ok:true,code:'SOURCE_TURN_COMMITTED',receipt:{...scope,revision:5,generation:5,reloadVerified:true}});
     assert.equal(publisher.read().nowSeconds,1025700);
     assert.equal(submit(args).code,'REVISION_CONFLICT');
     observedNow=1026001;
     assert.deepEqual(submit({...args,expectedRevision:5,expectedGeneration:5}),{ok:true,code:'SOURCE_TURN_COMMITTED',receipt:{...scope,revision:6,generation:6,reloadVerified:true}});
     const loaded=openStore().loadCommittedAccountState();
     assert.equal(loaded.world.period.settledCount,1);
     assert.deepEqual(loaded.careerProof.commands.slice(-2).map(c=>c.exactSeconds),[301,301]);
     assert.deepEqual(loaded.careerProof.commands.at(-1).trace.slices.map(x=>[x.dateupdate,x.spanSeconds]),[[1,300],[0,1]]);
     assert.equal(encodeMemorySnapshot(loaded.world),encodeMemorySnapshot(publisher.read()));
     publisher=createAccountWorldPublisher({saveStore:openStore(),...publisherOptions});
     assert.equal(schedule().generation,6);
     assert.deepEqual(publisher.inspectPlatformRegistration({context:admin,intent}),receipt);
     observedNow=1630802;
     // Without the frozen closure sources an absent owner's Turn is refused unchanged.
     assert.equal(submit({...args,expectedRevision:6,expectedGeneration:6}).code,'SOURCE_BOUNDARY_REJECTED');
     assert.deepEqual(publisher.status(),{revision:6,generation:6});
     const mtime=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(loaded.world),'lasttime.cgi');
     await utimes(mtime,loaded.world.nowSeconds-1,loaded.world.nowSeconds-1);
     assert.throws(()=>submit({...args,expectedRevision:6,expectedGeneration:6}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
     assert.throws(schedule,{code:'ACCOUNT_RECOVERY_REQUIRED'});
   }
   return;
 }
 if(sourceTimeHttp){
   const schedule=()=>publisher.readCommittedSchedule({worldId:'registration-fixture',ruleModuleId:'standard-street'});
   const initialSchedule={worldId:'registration-fixture',ruleModuleId:'standard-street',worldRevision:1,generation:1,
    nextSourceCheckAtSeconds:1025700,nextSettlementAtSeconds:1026000,settledCount:0,lastSettledBoundarySeconds:null,state:'verified'};
   if(!career){
   assert.deepEqual(schedule(),initialSchedule);
   assert.throws(()=>publisher.readCommittedSchedule({worldId:'wrong-world',ruleModuleId:'standard-street'}),/trusted account authority/);
   assert.throws(()=>publisher.readCommittedSchedule({worldId:'registration-fixture',ruleModuleId:'other'}),/trusted account authority/);
   assert.deepEqual(publisher.status(),{generation:1,revision:1});
   }
   let handler,cookie='';
   const server=http.createServer((req,res)=>handler(req,res));server.listen(0,'127.0.0.1');await once(server,'listening');
   t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
   const origin='http://127.0.0.1:'+server.address().port;
   const staticEntry=careerBrowser?await createAccountEntryStaticHandler({uiRoot:new URL('../local-ui/',import.meta.url)}):null;
   const useResultPresenter=careerBrowser?createAccountUseResultPresenter({submitSource:await read('./original-perl/core-item-s.cgi'),useSource:sources.originalUseSource,itemDsl:sources.itemDsl,compilerSource:sources.originalCompilerSource,calcSource:sources.originalBuyCalcSource,readSource:sources.originalDataReadSource,localeSource:await read('./original-perl/pinned-core-zh_TW.po')}):null;
   const accountHandler=createAccountHttpHandler({publisher,sessions,origin,useResultPresenter});
   handler=(req,res)=>staticEntry?.({req,res,origin})||accountHandler(req,res);
   const call=async(route,body)=>{
     const response=await fetch(origin+'/api/account/'+route,{method:body===undefined?'GET':'POST',
       headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'})},
       ...(body===undefined?{}:{body:JSON.stringify(body)})});
     const issued=response.headers.get('set-cookie');if(issued)cookie=issued.split(';')[0];
     return {status:response.status,body:await response.json()};
   };
   if(careerBrowser){
    const {chromium}=await import(process.env.F81_PLAYWRIGHT_MODULE);
    const browser=await chromium.launch({headless:true});
    try{
     for(const [route,file] of [['/','account-entry.html'],['/account-entry.js','account-entry.js'],['/account-entry-client.js','account-entry-client.js']]){
      const response=await fetch(origin+route);assert.equal(response.status,200);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile(new URL('../local-ui/'+file,import.meta.url)));
     }
     const page=await browser.newPage(),posts=[],errors=[];
     page.on('pageerror',error=>errors.push(error.message));
     page.on('request',request=>{if(request.method()==='POST')posts.push(new URL(request.url()).pathname);});
     const settled=()=>page.waitForFunction(()=>!document.getElementById('account-refresh').disabled);
     const submit=async(button,route)=>{
      const pending=page.waitForResponse(r=>r.url()===origin+'/api/account/'+route&&r.request().method()==='POST');
      await button.click();const response=await pending;
      const json=await response.json();assert.equal(response.status(),200,JSON.stringify(json));assert.equal(json.ok,true);
      await settled();return {json,request:response.request().postDataJSON()};
     };
     const dto=()=>page.evaluate(async()=>{const response=await fetch('/api/account/commerce');return {status:response.status,body:await response.json()};});
     await page.goto(origin);await page.locator('#account-guest').waitFor({state:'visible'});await settled();
     await page.locator('#account-register-open').click();
     const register=page.locator('#account-register');
     for(const name of ['ownerName','shopName','password','confirmation'])await register.locator('[name='+name+']').fill(body[name]);
     await register.locator('[name=icon]').selectOption(String(body.icon));
     assert.deepEqual((await submit(register.getByRole('button',{name:'登記',exact:true}),'register')).request,body);
     const login=page.locator('#account-login');
     await login.locator('[name=ownerName]').fill(body.ownerName);await login.locator('[name=password]').fill(body.password);
     await submit(login.getByRole('button',{name:'進入店舖',exact:true}),'login');
     await page.locator('#account-owner').waitFor({state:'visible'});
     const initial=await dto();assert.equal(initial.status,200);assert.equal(initial.body.revision,3);
     assert.deepEqual(initial.body.ownerArtwork,{shopId:100,icon:body.icon,job:''});
     const ownerArt=page.locator('#account-owner-art');await ownerArt.waitFor({state:'visible'});
     assert.deepEqual(await ownerArt.locator('img').evaluateAll(imgs=>imgs.map(img=>img.getAttribute('src'))),['/assets/image/kao/kao'+body.icon+'.png']);
     const headerJob=page.locator('#account-header-job img');assert.equal(await headerJob.getAttribute('src'),'/assets/image/job/job.gif');await headerJob.evaluate(img=>img.decode());
     assert.equal(publisher.read().nowSeconds,1000000);
     const useRow=o=>page.locator('#account-use-rows .postal-field').filter({has:page.getByText(o.itemName+'：'+o.useName+'　持有 '+o.owned+'　費用 '+o.moneyPerUse+' G／次　時間 '+o.timePerUseSeconds+' 秒／次',{exact:true})});
     const careers=initial.body.useOffers.filter(o=>o.itemId===78);assert.equal(careers.length,14);
     for(const offer of careers){assert.equal(offer.canUse,false);assert.equal(await useRow(offer).count(),1);assert.equal(await useRow(offer).getByRole('button',{name:'使用',exact:true}).count(),0);}
     // Advance only this test's private observed clock: the real source PLUS supplies the guide.
     observedNow=1003600;
     // Healthy sessions no longer show the failure-recovery control. Re-enter
     // through the actual native page, retaining the source Turn and all assertions.
     assert.equal(await page.locator('#account-refresh').isVisible(),false);
     const beforeRefreshPosts=posts.length;
     await page.reload({waitUntil:'domcontentloaded'});
     await page.locator('#account-owner').waitFor({state:'visible'});await settled();
     assert.equal(posts.length,beforeRefreshPosts);
     const supplied=await dto();assert.equal(supplied.status,200);assert.equal(supplied.body.revision,4);
     const offer=supplied.body.marketOffers.find(o=>o.itemId===78);assert.ok(offer?.canBuy&&offer.price>0);
     await page.locator('[data-account-group="trade"]').click();await page.locator('[data-account-owner-target="account-market"]').click();
     const marketRow=page.locator('#account-market-rows .account-market-table tr[data-market-item="'+offer.itemId+'"][data-market-shelf="'+offer.shelf+'"]');
     assert.equal(await marketRow.count(),1);assert.equal(await marketRow.locator('td').nth(1).innerText(),'@'+offer.price+' G');
     await marketRow.getByRole('button',{name:offer.name,exact:true}).click();
     const purchase=page.locator('#account-market-rows .account-market-detail[data-market-item="'+offer.itemId+'"][data-market-shelf="'+offer.shelf+'"]');
     assert.equal(await purchase.isVisible(),true);assert.equal(publisher.read().revision,4);
     await purchase.getByRole('textbox',{name:'自訂數量'}).fill('1');
     const bought=await submit(purchase.getByRole('button',{name:'購買',exact:true}),'buy');
     assert.deepEqual(bought.request,{expectedRevision:4,itemId:78,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
     const prior=publisher.read();assert.equal(prior.revision,5);assert.equal(prior.shops[0].item[77],1);
     const acquired=await dto();assert.equal(acquired.status,200);
     const target=acquired.body.useOffers.find(o=>o.itemId===78&&o.useId===11);assert.ok(target?.canUse);
     await page.locator('[data-account-group="self"]').click();await page.locator('[data-account-owner-target="account-use"]').click();
     assert.equal(await page.locator('#account-use').isVisible(),true);
     const row=useRow(target);assert.equal(await row.count(),1);
     await row.getByRole('button',{name:'查看用途：'+target.useName,exact:true}).click();
     assert.equal(await row.getByRole('heading',{name:target.useName,exact:true}).isVisible(),true);
     assert.equal(await page.locator('#account-use-rows .account-use-detail:visible').count(),1);
     assert.equal(publisher.read().revision,5);
     if(!target.singleUseOnly)await row.getByRole('textbox',{name:'自訂數量'}).fill('1');
     // Current CAS revision is required to isolate unauthenticated ACL denial.
     const beforeDenied=publisher.status();
     assert.deepEqual(await call('use',{expectedRevision:5,itemId:78,useId:11,requestedCount:1}),{status:401,body:{ok:false,code:'OWNER_SESSION_DENIED'}});
     assert.deepEqual(publisher.status(),beforeDenied);
     assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(prior));
     const committed=await submit(row.getByRole('button',{name:'使用',exact:true}),'use');
     assert.deepEqual(committed.request,{expectedRevision:5,itemId:78,useId:11,requestedCount:1});
     assert.equal(committed.json.revision,6);assert.equal(committed.json.details.shopId,100);assert.equal(committed.json.details.timeSpentSeconds,10800);
     assert.match(committed.json.details.originalFunctionReturn,/酪農家/);
     assert.equal(committed.json.details.useResultStatus,'available');assert.equal(committed.json.details.useResult.revision,6);
     const panel=page.locator('#account-use-result');await panel.waitFor({state:'visible'});assert.match(await panel.innerText(),/酪農家/);
     const after=publisher.read();assert.equal(after.shops[0].job,'cow');assert.equal(after.shops[0].item[77],0);
     const careerArt=await dto();assert.equal(careerArt.status,200);
     assert.deepEqual(careerArt.body.ownerArtwork,{shopId:100,icon:body.icon,job:'cow'});
     await page.locator('#account-owner-home').click();
     await ownerArt.waitFor({state:'visible'});
     assert.deepEqual(await ownerArt.locator('img').evaluateAll(imgs=>imgs.map(img=>img.getAttribute('src'))),['/assets/image/kao/kao'+body.icon+'.png']);
     assert.equal(await headerJob.getAttribute('src'),'/assets/image/job/jobcow.gif');await headerJob.evaluate(img=>img.decode());
     for(const img of await ownerArt.locator('img').all())await img.evaluate(img=>img.decode());
     assert.equal(after.shops[0].money,prior.shops[0].money);assert.equal(after.shops[0].exp['25'],0);
     assert.ok(after.period.disk.live['log0.cgi'].bytes.startsWith(after.nowSeconds+'\t0\t100\t米諾陶洛斯♀的熟練度從 0% 變成 0% 了\n'));
     // D's existing owner USE boundary checks CAS before resolving the actor.
     // Distinguish stale anonymous CAS, current anonymous ACL and stale authenticated replay.
     const committedStatus=publisher.status();
     assert.deepEqual(await call('use',committed.request),{status:409,body:{ok:false,code:'REVISION_CONFLICT'}});
     assert.deepEqual(await call('use',{...committed.request,expectedRevision:after.revision}),{status:401,body:{ok:false,code:'OWNER_SESSION_DENIED'}});
     const replay=await page.evaluate(async body=>{
      const response=await fetch('/api/account/use',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
      return {status:response.status,body:await response.json()};
     },committed.request);
     assert.deepEqual(replay,{status:409,body:{ok:false,code:'REVISION_CONFLICT'}});
     assert.deepEqual(publisher.status(),committedStatus);
     assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(after));
     const loaded=openStore().loadCommittedAccountState();assert.equal(encodeMemorySnapshot(loaded.world),encodeMemorySnapshot(after));
     assert.deepEqual(loaded.careerProof.commands.at(-1),{kind:'use-item',expectedRevision:5,shopId:100,itemId:78,useId:11,requestedCount:1});
     const reopened=createAccountWorldPublisher({saveStore:openStore(),streetModule,historyPolicy,checkpointStore});
     assert.equal(encodeMemorySnapshot(reopened.read()),encodeMemorySnapshot(after));
     assert.deepEqual(posts,['register','login','buy','use','use'].map(route=>'/api/account/'+route));assert.deepEqual(errors,[]);
     console.log('F81 actual Chromium controlled-clock legal guide acquisition, same revision USE and durable reload verified');
    }finally{await browser.close();}
    return;
   }
   assert.equal((await call('register',body)).status,200);
   assert.equal((await call('login',{ownerName:'owner',password:'old_pw'})).status,200);
   if(career){
    assert.equal(publisher.read().nowSeconds,1000000);
    const initial=await call('commerce');assert.equal(initial.status,200);
    assert.equal(initial.body.revision,3);
    assert.equal(initial.body.useOffers.filter(o=>o.itemId===78).length,14);
    assert.ok(initial.body.useOffers.filter(o=>o.itemId===78).every(o=>!o.canUse));
    const useBody={expectedRevision:3,itemId:78,useId:11,requestedCount:1};
    assert.equal((await call('use',useBody)).status,409);
    assert.equal(publisher.read().revision,3);
    // Real original PLUS, full observed-clock transaction, no injected
    // stock, funds, proficiency, RNG or direct save construction.
    observedNow=1003600;
    const supplied=await call('commerce');assert.equal(supplied.status,200,JSON.stringify(supplied.body));
    assert.equal(supplied.body.revision,4);
    const offer=supplied.body.marketOffers.find(o=>o.itemId===78);
    assert.ok(offer?.canBuy&&offer.price>0);
    const bought=await call('buy',{expectedRevision:4,itemId:78,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
    assert.equal(bought.status,200,JSON.stringify(bought.body));
    const prior=publisher.read(),snapshot=encodeMemorySnapshot(prior),saveStatus=publisher.status();
    assert.equal(prior.shops[0].item[77],1);
    const body78={expectedRevision:prior.revision,itemId:78,useId:11,requestedCount:1};
    const validCookie=cookie;cookie='';
    assert.equal((await call('use',body78)).status,401);cookie=validCookie;
    for(const body of [{...body78,shopId:100},{...body78,randomDraws:[0]},{...body78,requestedCount:2},{...body78,expectedRevision:4}]){
     const denied=await call('use',body);assert.ok([400,409].includes(denied.status),JSON.stringify(denied.body));
    }
    assert.deepEqual(publisher.status(),saveStatus);assert.equal(encodeMemorySnapshot(publisher.read()),snapshot);
    const committed=await call('use',body78);assert.equal(committed.status,200,JSON.stringify(committed.body));
    assert.equal(committed.body.revision,prior.revision+1);assert.equal(committed.body.details.shopId,100);
    assert.equal(committed.body.details.timeSpentSeconds,10800);assert.match(committed.body.details.originalFunctionReturn,/酪農家/);
    const after=publisher.read();assert.equal(after.shops[0].job,'cow');assert.equal(after.shops[0].item[77],0);
    assert.equal(after.shops[0].money,prior.shops[0].money);
    assert.equal(after.shops[0].exp['25'],0);
    assert.ok(after.period.disk.live['log0.cgi'].bytes.startsWith(after.nowSeconds+'\t0\t100\t米諾陶洛斯♀的熟練度從 0% 變成 0% 了\n'));
    assert.equal((await call('use',body78)).status,409);
    const loaded=openStore().loadCommittedAccountState();
    assert.equal(encodeMemorySnapshot(loaded.world),encodeMemorySnapshot(after));
    assert.deepEqual(loaded.careerProof.commands.at(-1),{kind:'use-item',expectedRevision:prior.revision,shopId:100,itemId:78,useId:11,requestedCount:1});
    const reopened=createAccountWorldPublisher({saveStore:openStore(),streetModule,historyPolicy,checkpointStore});
    assert.equal(encodeMemorySnapshot(reopened.read()),encodeMemorySnapshot(after));
    return;
   }
   assert.equal(publisher.read().nowSeconds,1025399);
   assert.deepEqual(schedule(),{...initialSchedule,generation:3,worldRevision:3});
   assert.equal(publisher.commit({kind:'advance-reviewed-world-time',expectedRevision:3,exactSeconds:301}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
   observedNow=1025699;
   const notDue=await call('commerce');assert.equal(notDue.status,200);assert.equal(notDue.body.revision,3);assert.equal(notDue.body.nowSeconds,1025399);
   observedNow=1025700;
   assert.equal((await call('status')).body.revision,3,'metadata status does not masquerade as a source main entry');
   assert.equal((await call('commerce?exactSeconds=301')).status,404);
   assert.equal((await call('advance-reviewed-world-time',{expectedRevision:3,exactSeconds:301})).status,404);
   const normal=await call('commerce');assert.equal(normal.status,200,JSON.stringify(normal.body));
   assert.equal(normal.body.nowSeconds,1025700);assert.equal(normal.body.revision,4);
   assert.deepEqual(schedule(),{...initialSchedule,generation:4,worldRevision:4,nextSourceCheckAtSeconds:1026001});
   assert.equal((await call('commerce')).body.revision,4);
   assert.equal((await call('buy',{expectedRevision:3,itemId:9,requestedCount:1,marketShelf:0,expectedPrice:1})).status,409);
   observedNow=1026001;
   const crossed=await call('commerce');assert.equal(crossed.status,200,JSON.stringify(crossed.body));assert.equal(crossed.body.revision,5);
   assert.equal(crossed.body.nowSeconds,1026001);
   const loaded=openStore().loadCommittedAccountState();
   assert.equal(loaded.world.period.settledCount,1);
   assert.deepEqual(schedule(),{...initialSchedule,generation:5,worldRevision:5,nextSourceCheckAtSeconds:1026302,
    nextSettlementAtSeconds:1155600,settledCount:1,lastSettledBoundarySeconds:1026000});
   assert.deepEqual(publisher.status(),{generation:5,revision:5});
   assert.deepEqual(loaded.careerProof.commands.slice(-2).map(c=>c.exactSeconds),[301,301]);
   assert.deepEqual(loaded.careerProof.commands.at(-1).trace.slices.map(x=>[x.dateupdate,x.spanSeconds]),[[1,300],[0,1]]);
   assert.equal(encodeMemorySnapshot(loaded.world),encodeMemorySnapshot(publisher.read()));
   observedNow=1630802;
   // Without the frozen closure sources an absent owner's Turn is refused unchanged.
   const tooLong=await call('commerce');assert.equal(tooLong.status,409);assert.equal(tooLong.body.code,'SOURCE_BOUNDARY_REJECTED');
   assert.equal(publisher.read().revision,5);
   const actualMtime=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(loaded.world),'lasttime.cgi');
   await utimes(actualMtime,loaded.world.nowSeconds-1,loaded.world.nowSeconds-1);
   const rejected=await call('commerce');assert.equal(rejected.status,503);assert.equal(rejected.body.code,'ACCOUNT_RECOVERY_REQUIRED');
   assert.throws(schedule,{code:'ACCOUNT_RECOVERY_REQUIRED'});
   assert.equal((await call('status')).status,503,'corrupt source authority is fenced rather than silently falling back');
   return;
 }
 if(stableHttp){
   let handler;
   const server=http.createServer((req,res)=>handler(req,res));
   server.listen(0,'127.0.0.1');await once(server,'listening');
   t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
   const origin='http://127.0.0.1:'+server.address().port;
   handler=createAccountHttpHandler({publisher,sessions,origin});
   let cookie='';
   async function call(path,body,extra={}){
     const headers={...(cookie?{cookie}:{}),...(body!==undefined?{'content-type':'application/json',origin}:{}),...extra};
     const response=await fetch(origin+'/api/account'+path,{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:JSON.stringify(body)})});
     const json=await response.json();
     assert.equal(response.headers.get('cache-control'),'no-store');
     const wire=JSON.stringify(json);
     for(const secret of ['old_pw','new_pw','ownerCredentials','ownerDirectory','remoteaddr','careerProof','log0.cgi','passwordHash'])assert.ok(!wire.includes(secret),secret);
     if(cookie)assert.ok(!wire.includes(cookie.split('=')[1]));
     return {status:response.status,json,setCookie:response.headers.get('set-cookie')};
   }
   assert.deepEqual((await call('/status')).json,{ok:true,revision:1});
   assert.equal((await call('/commerce')).status,401);
   assert.equal((await call('/register',body,{origin:'https://foreign.invalid'})).status,403);
   assert.equal((await call('/register',body,{origin:''})).status,403);
   assert.equal((await call('/register',{...body,shopId:100})).status,400);
   assert.equal((await call('/register',body)).status,200);
   assert.equal((await call('/commerce')).status,401);
   assert.equal((await call('/login',{ownerName:'owner',password:'wrong'})).status,401);
   const login=await call('/login',{ownerName:'owner',password:'old_pw'});
   assert.equal(login.status,200);assert.match(login.setCookie,/^akimono_owner=[a-f0-9]{64}; Path=\/api\/account; HttpOnly; SameSite=Strict$/);
   cookie=login.setCookie.split(';')[0];
   assert.equal((await call('/commerce',undefined,{cookie:'akimono_owner='+'0'.repeat(64)})).status,401);
   assert.equal((await call('/commerce',undefined,{cookie:cookie+'; '+cookie})).status,401);
   let dto=(await call('/commerce')).json;
   assert.equal(dto.shop.id,100);assert.equal(dto.revision,3);assert.equal(dto.useOffers.length,5);
   assert.equal((await call('/gift',{expectedRevision:3,itemId:79,useId:0,requestedCount:1,randomDraws:[]})).status,400);
   assert.equal((await call('/gift',{expectedRevision:3,itemId:79,useId:0,requestedCount:1})).status,200);
   assert.equal((await call('/discard',{expectedRevision:4,itemId:9,count:1})).status,200);
   dto=(await call('/commerce')).json;
   const offer=dto.marketOffers.find(x=>x.itemId===9);assert.ok(offer.canBuy&&offer.price>0);
   assert.equal((await call('/buy',{expectedRevision:5,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price})).status,200);
   assert.equal((await call('/showcase',{expectedRevision:6,shelf:0,itemId:79,per:125,priceOverride:0})).status,200);
   assert.equal((await call('/sweep',{expectedRevision:7,requestedHours:1})).status,200);
   assert.equal((await call('/buy',{expectedRevision:5,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price})).status,409);
   assert.equal((await call('/reset',{})).status,404);
   assert.equal((await call('/advance-reviewed-time',{expectedRevision:8})).status,404);
   assert.equal((await call('/password',{expectedRevision:8,password:'new_pw',confirmation:'new_pw'})).status,200);
   assert.equal((await call('/commerce')).status,401);
   assert.equal((await call('/login',{ownerName:'owner',password:'old_pw'})).status,401);
   const nextLogin=await call('/login',{ownerName:'owner',password:'new_pw'});
   assert.equal(nextLogin.status,200);cookie=nextLogin.setCookie.split(';')[0];
   assert.equal((await call('/commerce')).json.revision,10);
   const logout=await call('/logout',{});assert.equal(logout.status,200);assert.match(logout.setCookie,/Max-Age=0/);
   assert.equal((await call('/commerce')).status,401);
   assert.equal(openStore().loadCommittedAccountState().generation,10);
   assert.equal(encodeMemorySnapshot(openStore().loadCommittedAccountState().world),encodeMemorySnapshot(publisher.read()));
   return;
 }
 assert.equal((await publisher.registerOwner({body:{...body,shopName:'reserved shop'}})).code,'SHOP_NAME_EXISTS');
 client={...client,ip:'192.0.2.5'};assert.equal((await publisher.registerOwner({body})).code,'REGISTRATION_IP_DENIED');client={...client,ip:'192.0.2.6'};
 for(const bad of [{...body,password:'0',confirmation:'0'},{...body,ownerName:'0'},{...body,ownerName:'soldoutadmin'},{...body,shopId:100},{...body,shopName:'xx'}])assert.equal((await publisher.registerOwner({body:bad})).ok,false);
 assert.deepEqual(publisher.status(),{generation:1,revision:1});
 if(mode==='registration-clock'){
   observedNow=999999;
   assert.equal((await publisher.registerOwner({body})).code,'REGISTRATION_REJECTED');
   observedNow=1004001;
   assert.equal((await publisher.registerOwner({body:{...body,observedAtSeconds:1004002}})).ok,false);
   assert.deepEqual(publisher.status(),{generation:1,revision:1});
 }
 const result=await publisher.registerOwner({body});assert.equal(result.ok,true,JSON.stringify(result.details));
 const w=result.world,s=w.shops[0],header=streetModule.readReviewedLifecycleHeader(w);
 assert.equal(s.id,100);assert.equal(header.nextid,101);assert.equal(header.blockip,s.remoteaddr);assert.match(s.remoteaddr,/^ip-[a-f0-9]{64}$/);
 assert.equal(s.pass,'');assert.equal(s.money,100000);assert.equal(s.item[62],1);assert.equal(s.item[78],5);assert.equal(s.time,w.nowSeconds-43200);
 assert.deepEqual(publisher.readCommittedOwnerDirectory().ownerDirectory,stale);
 assert.equal(w.period.disk.live['log0.cgi'].bytes,[w.nowSeconds,1,0,'source shop開設新商店了。'].join('\t')+'\n');
 const recovered=openStore().loadCommittedAccountState();assert.equal(encodeMemorySnapshot(recovered.world),encodeMemorySnapshot(w));
 assert.equal(recovered.ownerCredentials[0].binding.shopId,100);
 assert.ok(!JSON.stringify([w,recovered.careerProof,result]).includes('old_pw')&&!JSON.stringify([w,recovered.careerProof]).includes(client.ip));
 if(mode==='registration-clock'){
   assert.equal(w.nowSeconds,1004001);assert.equal(header.lasttime,1004001);
   assert.equal(s.foundation,1004001);assert.equal(s.lastlogin,1004001);
   assert.equal(w.period.settledCount,0);assert.deepEqual(w.market,initial.world.market);
   assert.equal(w.period.disk.live['play.cgi'].mtime,1004001);
   assert.equal(w.period.disk.live['lasttime.cgi'].mtime,1004001);
   const entry=recovered.careerProof.commands.at(-1);
   assert.equal(entry.observedAtSeconds,1004001);
   const forged=structuredClone(recovered.careerProof);forged.commands.at(-1).observedAtSeconds++;
   assert.throws(()=>verifyReviewedWorldHistory({world:w,proof:forged,...historyPolicy,checkpointStore,generation:recovered.generation}));
   assert.equal(publisher.commit({...entry,expectedRevision:2}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
   publisher=createAccountWorldPublisher({saveStore:openStore(),...publisherOptions});
   assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(w));
   assert.deepEqual(publisher.status(),{generation:2,revision:2});
   assert.equal((await publisher.registerOwner({body:{...body,expectedRevision:2,ownerName:'other',shopName:'other shop'}})).ok,false);
   assert.deepEqual(publisher.status(),{generation:2,revision:2});
   return;
 }
 if(exactTime){
   let committed=recovered;
   const commandKind='advance-reviewed-world-time';
   const repository=createSourceReviewedMemoryWorldAdapter({initialWorld:committed.world,streetModule,
     beforePublish:({before,after,command})=>{
       const preview=applyGameCommand({world:before,command,streetModule});
       assert.equal(preview.ok,true,JSON.stringify(preview.details));
       assert.equal(encodeMemorySnapshot(preview.world),encodeMemorySnapshot(after));
       const proof=appendReviewedWorldHistory({proof:committed.careerProof,before,command,result:preview,...historyPolicy});
       store.save(after,{expectedGeneration:committed.generation,careerProof:proof,
         ownerCredentials:committed.ownerCredentials,ownerDirectory:committed.ownerDirectory});
       committed=openStore().loadCommittedAccountState();
     }});
   for(const [i,now] of [1025700,1026001].entries()){
     const before=repository.read(),command={kind:commandKind,expectedRevision:before.revision,exactSeconds:301};
     const prior=encodeMemorySnapshot(before);
     for(const bad of [{minutes:5},{exactSeconds:300},{exactSeconds:0},{exactSeconds:1209601},{exactSeconds:301,minutes:5},{exactSeconds:301,randomDraws:[0]}]){
       assert.equal(executeMemoryCommand({repository,streetModule,command:{kind:commandKind,expectedRevision:before.revision,...bad}}).ok,false);
     }
     assert.equal(encodeMemorySnapshot(repository.read()),prior);
     const preview=applyGameCommand({world:before,command,streetModule});
     assert.equal(preview.ok,true,JSON.stringify(preview.details));
     const forged=structuredClone(preview.world);forged.shops[0].money++;
     assert.equal(repository.compareAndSwap({expectedRevision:before.revision,nextWorld:forged,advanceSeconds:301,command}).ok,false);
     const result=executeMemoryCommand({repository,streetModule,command});
     assert.equal(result.ok,true,JSON.stringify(result.details));assert.equal(result.world.nowSeconds,now);
     assert.equal(result.world.period.settledCount,i);
     assert.equal(result.world.period.disk.live['lasttime.cgi'].mtime,now);
     assert.equal(result.world.shops[0].id,100);
     assert.equal(result.details.elapsedSeconds,301);
     assert.equal(result.details.exactSeconds,301);
     assert.equal(committed.careerProof.commands.at(-1).exactSeconds,301);
     assert.equal(encodeMemorySnapshot(committed.world),encodeMemorySnapshot(result.world));
     assert.equal(executeMemoryCommand({repository,streetModule,command}).code,'REVISION_CONFLICT');
     assert.deepEqual(openStore().loadCommittedAccountState().ownerCredentials,recovered.ownerCredentials);
     const forgedProof=structuredClone(committed.careerProof);forgedProof.commands.at(-1).exactSeconds=300;
     assert.throws(()=>verifyReviewedWorldHistory({world:committed.world,proof:forgedProof,...historyPolicy,checkpointStore,generation:committed.generation}));
     if(i===1){
       assert.deepEqual(committed.careerProof.commands.at(-1).trace.slices.map(x=>[x.dateupdate,x.spanSeconds]),[[1,300],[0,1]]);
       assert.ok(result.world.period.disk.live['log0.cgi'].bytes.includes('1026001\t0\t100\t本次優勝'));
       assert.ok(result.world.period.disk.generations[0]);
     }
   }
   return;
 }
 const request=await sessions.issue({credentials:{ownerName:'owner',password:'old_pw'}});
 assert.equal(sessions.resolveAuthenticatedActor({request,world:publisher.read()}).shopId,100);
 if(stableWork){
   const real=publisher.read(),status=publisher.status();
   assert.equal(real.shops[0].item[12],0);
   assert.equal(real.market.wholesale[12],0);
   const cmd={kind:'use-item',shopId:100,expectedRevision:real.revision,itemId:13,useId:0,requestedCount:2};
   assert.equal(publisher.useOwnerItem({request,body:{expectedRevision:real.revision,itemId:13,useId:0,requestedCount:2}}).ok,false);
   // A controlled in-memory ownership fixture is NOT a purchase, CAS or disk
   // generation. Only the shared USE core and exact log projector run on it.
   const fixture=structuredClone(real);fixture.shops[0].item[12]=1;
   const run=(world,command,effective,earned,seconds)=>{
     const prior=world.shops[0];
     const applied=projectSharedUseItem({world,command,useItem:streetModule.useItem});
     const after=applied.shops[0],receipt=applied.receipt;
     assert.equal(receipt.effectiveCount,effective);assert.equal(receipt.moneyEarned,earned);
     assert.equal(receipt.timeSpentSeconds,seconds);assert.equal(receipt.moneySpent,0);
     assert.deepEqual(receipt.originalUseItem,[]);assert.deepEqual(receipt.originalAddItem,[]);
     assert.equal(after.money,prior.money+earned);assert.equal(after.time,prior.time+seconds);
     assert.deepEqual(after.item,prior.item);assert.deepEqual(after.exp,prior.exp);
     const rows=projectStableBookWorkLogRows({street:streetModule,command,receipt,before:prior,after,nowSeconds:world.nowSeconds});
     const amount=String(earned).replace(/\B(?=(\d{3})+(?!\d))/g,',');
     assert.deepEqual(rows,[[world.nowSeconds,3,0,'source shopがバイトしたようです'].join('\t')+'\n',
       [world.nowSeconds,0,100,'バイトし、\\'+amount+'稼ぎました'].join('\t')+'\n']);
     assert.throws(()=>projectStableBookWorkLogRows({street:streetModule,command,receipt:{...receipt,moneyEarned:earned+1},before:prior,after,nowSeconds:world.nowSeconds}));
     return {...world,shops:applied.shops,market:applied.market};
   };
   let next=run(fixture,cmd,2,6000,14400);
   next=run(next,{...cmd,useId:1,requestedCount:99},2,20000,28800);
   assert.throws(()=>projectSharedUseItem({world:next,command:cmd,useItem:streetModule.useItem}));
   const peddle=structuredClone(fixture);peddle.shops[0].job='peddle';
   run(peddle,{...cmd,useId:0,requestedCount:1},1,3000,4800);
   run(peddle,{...cmd,useId:1,requestedCount:1},1,10000,9600);
   assert.deepEqual(publisher.status(),status);
   assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(real));
   assert.equal(encodeMemorySnapshot(openStore().loadCommittedAccountState().world),encodeMemorySnapshot(real));
   return;
 }
 if(stableRead){
   const before=publisher.read(),status=publisher.status();
   assert.equal(publisher.readOwnerCommerce().code,'OWNER_SESSION_DENIED');
   assert.equal(publisher.readOwnerCommerce({request:{token:'0'.repeat(64)}}).code,'OWNER_SESSION_DENIED');
   const dto=publisher.readOwnerCommerce({request});
   assert.equal(dto.ok,true);assert.equal(dto.shop.id,100);assert.equal(dto.revision,3);assert.equal(dto.shop.money,100000);
   assert.deepEqual(dto.useOffers.map(x=>[x.itemId,x.useId]),[[79,0]]);
   assert.equal(dto.useOffers[0].canUse,true);assert.equal(dto.useOffers[0].maxUseCount,2);
   assert.equal(dto.warehouse.rows.find(x=>x.itemId===79).count,5);
   assert.equal(dto.warehouse.rows.find(x=>x.itemId===63).count,1);
   assert.equal(dto.balance.source,'r4-frozen-inc-info-independent.v1');assert.equal(dto.showcase.rows.length,before.shops[0].showcasecount);
   assert.equal(dto.discardOffers.find(x=>x.itemId===63).owned,1);
   assert.equal(dto.sweep,null);
   const wire=JSON.stringify(dto);
   for(const secret of ['old_pw',client.ip,request.token,'ownerCredentials','ownerDirectory','remoteaddr','careerProof','log0.cgi','passwordHash'])assert.ok(!wire.includes(secret),secret);
   assert.deepEqual(publisher.status(),status);assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(before));
 }
 if(stableVariants)assert.deepEqual(streetModule.listUseOffers(publisher.read()).map(x=>x.useId),[0,1,2,3,4]);
 if(!stableGift&&!stableVariants)assert.deepEqual(streetModule.listUseOffers(publisher.read()),[]);
 if(stableDiscard){
   const before=publisher.read(),prior=before.shops[0],discardBody={expectedRevision:before.revision,itemId:63,count:9};
   assert.equal(streetModule.listDiscardOffers(before).find(x=>x.itemId===63).owned,1);
   assert.equal(publisher.commit({kind:'discard-item',shopId:100,...discardBody}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
   assert.equal(publisher.discardOwnerItem({body:discardBody}).code,'OWNER_SESSION_DENIED');
   assert.equal(publisher.discardOwnerItem({request,body:{...discardBody,shopId:1}}).code,'BAD_REQUEST');
   assert.equal(publisher.discardOwnerItem({request,body:{...discardBody,expectedRevision:2}}).code,'REVISION_CONFLICT');
   assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(before));
   const discarded=publisher.discardOwnerItem({request,body:discardBody});assert.equal(discarded.ok,true,JSON.stringify(discarded.details));
   const after=discarded.world,n=after.shops[0];assert.equal(n.id,100);assert.equal(n.item[62],0);
   assert.equal(discarded.details.shopId,100);assert.equal(discarded.details.discardedCount,1);assert.equal(discarded.details.timeSpentSeconds,0);
   assert.equal(n.time,prior.time);assert.equal(n.money,prior.money);assert.equal(after.nowSeconds,before.nowSeconds);
   assert.equal(n.trush,prior.trush+discarded.details.garbageAdded);assert.equal(after.market.wholesale[62],1);
   assert.equal(streetModule.readReviewedLifecycleHeader(after).nextid,101);
   assert.equal(streetModule.readReviewedLifecycleHeader(after).blockip,header.blockip);
   assert.ok(after.period.disk.live['log0.cgi'].bytes.startsWith([after.nowSeconds,0,100,discarded.details.originalMessage].join('\t')+'\n'));
   // Frozen log.cgi::ReadLog only includes rows for the real ID or zero.
   const ownerRows=after.period.disk.live['log0.cgi'].bytes.split('\n').filter(row=>/^\d+\t\d+\t(100|0)\t/.test(row));
   assert.ok(ownerRows.includes([after.nowSeconds,0,100,discarded.details.originalMessage].join('\t')));
   assert.equal(encodeMemorySnapshot(openStore().loadCommittedAccountState().world),encodeMemorySnapshot(after));
   assert.equal(publisher.discardOwnerItem({request,body:discardBody}).code,'REVISION_CONFLICT');
 }else assert.equal(publisher.discardOwnerItem,undefined);
 if(stableSweep){
   const discarded=publisher.discardOwnerItem({request,body:{expectedRevision:4,itemId:79,count:5}});assert.equal(discarded.ok,true,JSON.stringify(discarded.details));
   const before=discarded.world,old=before.shops[0];assert.equal(old.trush,10000);assert.equal(streetModule.describeSweep(before).garbage,10000);
   const sweepBody={expectedRevision:5,requestedHours:1};
   assert.equal(publisher.commit({kind:'sweep-shop',shopId:100,...sweepBody}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
   assert.equal(publisher.sweepOwnerShop({body:sweepBody}).code,'OWNER_SESSION_DENIED');
   assert.equal(publisher.sweepOwnerShop({request,body:{...sweepBody,shopId:1}}).code,'BAD_REQUEST');
   assert.equal(publisher.sweepOwnerShop({request,body:{...sweepBody,expectedRevision:4}}).code,'REVISION_CONFLICT');
   assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(before));
   const swept=publisher.sweepOwnerShop({request,body:sweepBody});assert.equal(swept.ok,true,JSON.stringify(swept.details));
   const after=swept.world,next=after.shops[0];assert.equal(next.id,100);assert.equal(next.trush,0);assert.equal(next.time,old.time+1320);
   assert.equal(swept.details.shopId,100);assert.equal(swept.details.timeSpentSeconds,1320);assert.equal(swept.details.garbageRemoved,10000);
   assert.equal(after.nowSeconds,before.nowSeconds);assert.equal(next.money,old.money);assert.deepEqual(after.market,before.market);
   assert.equal(after.period.disk.live['log0.cgi'].bytes,before.period.disk.live['log0.cgi'].bytes);
   assert.equal(streetModule.readReviewedLifecycleHeader(after).nextid,101);
   assert.equal(encodeMemorySnapshot(openStore().loadCommittedAccountState().world),encodeMemorySnapshot(after));
 }else assert.equal(publisher.sweepOwnerShop,undefined);
 if(stableBuy){
   const before=publisher.read(),s=before.shops[0],offer=streetModule.quoteMarketOffer(before,63);
   assert.equal(offer.canBuy,true);assert.equal(offer.price,0);assert.equal(offer.marketStock,1);
   const buyBody={expectedRevision:4,itemId:63,requestedCount:9,marketShelf:offer.shelf,expectedPrice:offer.price};
   assert.equal(publisher.commit({kind:'market-buy',shopId:100,...buyBody}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
   assert.equal(publisher.buyOwnerMarket({body:buyBody}).code,'OWNER_SESSION_DENIED');
   assert.equal(publisher.buyOwnerMarket({request,body:{...buyBody,shopId:1}}).code,'BAD_REQUEST');
   assert.equal(publisher.buyOwnerMarket({request,body:{...buyBody,expectedRevision:3}}).code,'REVISION_CONFLICT');
   for(const bad of [{...buyBody,expectedPrice:1},{...buyBody,marketShelf:offer.shelf+1}]){
     assert.equal(publisher.buyOwnerMarket({request,body:bad}).ok,false);
     assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(before));
   }
   const bought=publisher.buyOwnerMarket({request,body:buyBody});assert.equal(bought.ok,true,JSON.stringify(bought.details));
   const after=bought.world,n=after.shops[0],receipt=bought.details;
   assert.equal(n.id,100);assert.equal(n.item[62],1);assert.equal(after.market.wholesale[62],0);
   assert.equal(receipt.shopId,100);assert.equal(receipt.purchasedCount,1);assert.equal(receipt.totalPaid,0);
   assert.equal(n.time,s.time+offer.timeSeconds);assert.equal(n.money,s.money);assert.equal(n.paytoday,s.paytoday);
   assert.equal(after.nowSeconds,before.nowSeconds);assert.equal(n.lastlogin,after.nowSeconds);
   assert.ok(after.period.disk.live['log0.cgi'].bytes.startsWith([after.nowSeconds,0,100,'購買市場的'].join('\t')));
   assert.equal(streetModule.readReviewedLifecycleHeader(after).nextid,101);
   assert.equal(encodeMemorySnapshot(openStore().loadCommittedAccountState().world),encodeMemorySnapshot(after));
   assert.equal(publisher.buyOwnerMarket({request,body:buyBody}).code,'REVISION_CONFLICT');
 }else assert.equal(publisher.buyOwnerMarket,undefined);
 if(stableShelf){
   const before=publisher.read(),s=before.shops[0],editBody={expectedRevision:5,shelf:0,itemId:79,per:125,priceOverride:0};
   assert.equal(s.item[78],5);
   assert.equal(publisher.commit({kind:'edit-showcase',shopId:100,...editBody}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
   assert.equal(publisher.editOwnerShowcase({body:editBody}).code,'OWNER_SESSION_DENIED');
   assert.equal(publisher.editOwnerShowcase({request,body:{...editBody,shopId:1}}).code,'BAD_REQUEST');
   assert.equal(publisher.editOwnerShowcase({request,body:{...editBody,expectedRevision:4}}).code,'REVISION_CONFLICT');
   for(const bad of [{...editBody,itemId:63},{...editBody,shelf:7},{...editBody,per:201}]){
     assert.equal(publisher.editOwnerShowcase({request,body:bad}).ok,false);
     assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(before));
   }
   const listed=publisher.editOwnerShowcase({request,body:editBody});assert.equal(listed.ok,true,JSON.stringify(listed.details));
   const after=listed.world,n=after.shops[0];
   assert.equal(n.id,100);assert.equal(n.showcase[0],79);assert.equal(n.price[0],12500);
   assert.equal(n.time,s.time+600);assert.equal(n.money,s.money);assert.deepEqual(n.item,s.item);
   assert.equal(after.nowSeconds,before.nowSeconds);assert.equal(listed.details.shopId,100);
   assert.ok(after.period.disk.live['log0.cgi'].bytes.startsWith([after.nowSeconds,0,100,'將禮物卷'].join('\t')));
   assert.equal(encodeMemorySnapshot(openStore().loadCommittedAccountState().world),encodeMemorySnapshot(after));
   const removed=publisher.editOwnerShowcase({request,body:{...editBody,expectedRevision:6,itemId:0,per:100}});
   assert.equal(removed.ok,true,JSON.stringify(removed.details));assert.equal(removed.world.shops[0].showcase[0],0);
   assert.equal(removed.world.shops[0].price[0],0);assert.equal(removed.world.shops[0].time,n.time+600);
   assert.ok(removed.world.period.disk.live['log0.cgi'].bytes.startsWith([after.nowSeconds,0,100,'從展示架1下架了。'].join('\t')));
   assert.equal(encodeMemorySnapshot(openStore().loadCommittedAccountState().world),encodeMemorySnapshot(removed.world));
 }else if(!stableBuy)assert.equal(publisher.editOwnerShowcase,undefined);
 if(stableGift){
   const before=publisher.read(),s=before.shops[0],useBody={expectedRevision:5,itemId:79,useId:0,requestedCount:3};
   assert.equal(publisher.commit({kind:'use-item',shopId:100,...useBody}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
   assert.equal(publisher.useOwnerGiftMap({body:useBody}).code,'OWNER_SESSION_DENIED');
   assert.equal(publisher.useOwnerGiftMap({request,body:{...useBody,expectedRevision:4}}).code,'REVISION_CONFLICT');
   for(const bad of [{...useBody,shopId:100},{...useBody,useId:1},{...useBody,randomDraws:[]},{...useBody,targetShopId:100}]){
     assert.equal(publisher.useOwnerGiftMap({request,body:bad}).code,'BAD_REQUEST');
     assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(before));
   }
   const invalid={kind:'use-item',shopId:100,...useBody,useId:1};
   assert.equal(isReviewedOrdinaryCommand(invalid,streetModule),false);
   assert.equal(applyGameCommand({world:before,command:invalid,streetModule}).ok,false);
   const used=publisher.useOwnerGiftMap({request,body:useBody});assert.equal(used.ok,true,JSON.stringify(used.details));
   const after=used.world,n=after.shops[0];
   assert.equal(n.id,100);assert.equal(n.item[78],1);for(const id of [12,9,14])assert.equal(n.item[id-1],2);
   assert.equal(n.money,s.money);assert.equal(n.paytoday,s.paytoday);assert.equal(n.time,s.time+3600);
   assert.equal(used.details.shopId,100);assert.equal(used.details.effectiveCount,2);assert.equal(used.details.randomDrawsUsed,0);
   assert.equal(after.nowSeconds,before.nowSeconds);assert.equal(after.period.disk.live['log0.cgi'].bytes,before.period.disk.live['log0.cgi'].bytes);
   assert.equal(encodeMemorySnapshot(openStore().loadCommittedAccountState().world),encodeMemorySnapshot(after));
   assert.equal(publisher.useOwnerGiftMap({request,body:useBody}).code,'REVISION_CONFLICT');
   if(stableRead){const dto=publisher.readOwnerCommerce({request});assert.equal(dto.revision,6);assert.equal(dto.warehouse.rows.find(x=>x.itemId===79).count,1);assert.equal(dto.warehouse.rows.find(x=>x.itemId===12).count,2);assert.equal(dto.useOffers[0].canUse,false);}
 }else if(!stableVariants)assert.equal(publisher.useOwnerGiftMap,undefined);
 if(stableVariants){
   const before=publisher.read(),s=before.shops[0];
   const variant={'gift-books':{useId:1,count:5,ids:[15,16,17]},'gift-training':{useId:3,count:2,ids:[37]},'gift-cow':{useId:4,count:1,ids:[25]}}[mode];
   const body={expectedRevision:5,itemId:79,useId:variant.useId,requestedCount:1};
   assert.equal(publisher.useOwnerGiftMap({request,body}).code,'BAD_REQUEST');
   assert.equal(publisher.exchangeOwnerGift({body}).code,'OWNER_SESSION_DENIED');
   assert.equal(publisher.exchangeOwnerGift({request,body:{...body,expectedRevision:4}}).code,'REVISION_CONFLICT');
   assert.equal(publisher.commit({kind:'use-item',shopId:100,...body}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
   for(const bad of [{...body,useId:5},{...body,itemId:63},{...body,randomDraws:[]},{...body,shopId:100}]){
     assert.equal(publisher.exchangeOwnerGift({request,body:bad}).code,'BAD_REQUEST');
   }
   const advanced={kind:'use-item',shopId:100,...body,useId:2};
   assert.equal(isReviewedOrdinaryCommand(advanced,streetModule),true);
   assert.equal(publisher.exchangeOwnerGift({request,body:{...body,useId:2}}).ok,false);
   assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(before));
   const used=publisher.exchangeOwnerGift({request,body});assert.equal(used.ok,true,JSON.stringify(used.details));
   const after=used.world,n=after.shops[0];
   assert.equal(n.id,100);assert.equal(n.item[78],5-variant.count);
   for(const id of variant.ids)assert.equal(n.item[id-1],1);
   assert.equal(n.time,s.time+1800);assert.equal(n.money,s.money);assert.equal(n.paytoday,s.paytoday);
   assert.equal(used.details.useId,variant.useId);assert.equal(used.details.randomDrawsUsed,0);
   assert.equal(after.period.disk.live['log0.cgi'].bytes,before.period.disk.live['log0.cgi'].bytes);
   assert.equal(after.nowSeconds,before.nowSeconds);
   assert.equal(encodeMemorySnapshot(openStore().loadCommittedAccountState().world),encodeMemorySnapshot(after));
 }else assert.equal(publisher.exchangeOwnerGift,undefined);
 if(stablePaidBuy){
   const before=publisher.read();
   assert.equal(before.shops[0].item[8],2);
   const dropped=publisher.discardOwnerItem({request,body:{expectedRevision:6,itemId:9,count:2}});
   assert.equal(dropped.ok,true,JSON.stringify(dropped.details));
   assert.equal(dropped.world.market.wholesale[8],2);
   const old=dropped.world.shops[0],offer=streetModule.quoteMarketOffer(dropped.world,9);
   // Source #9 PRICE10000 BASE50/150, wholesale stock2.
   // GetWholeStore int(10000 / (((2-50)/150)+1)) =14705;
   // GetTimeDeal int(600*(2-14705/10000)) =317; no job/appraiser.
   assert.equal(offer.price,14705);assert.equal(offer.timeSeconds,317);assert.equal(offer.canBuy,true);
   const body={expectedRevision:7,itemId:9,requestedCount:9,marketShelf:offer.shelf,expectedPrice:14705};
   assert.equal(publisher.buyOwnerMarket({request,body:{...body,expectedPrice:14706}}).ok,false);
   assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(dropped.world));
   const bought=publisher.buyOwnerMarket({request,body});assert.equal(bought.ok,true,JSON.stringify(bought.details));
   const next=bought.world.shops[0],r=bought.details;
   assert.equal(r.shopId,100);assert.equal(r.purchasedCount,2);assert.equal(r.totalPaid,29410);
   assert.equal(r.tax,588);assert.equal(r.timeConsumedSeconds,317);
   assert.equal(next.money,old.money-29410);assert.equal(next.paytoday,old.paytoday+29410);
   assert.equal(next.time,old.time+317);assert.equal(next.item[8],2);assert.equal(bought.world.market.wholesale[8],0);
   assert.equal(next.trush,old.trush);assert.equal(next.item[78],old.item[78]);assert.equal(Object.hasOwn(r,'voucherReward'),false);
   assert.equal(bought.world.nowSeconds,dropped.world.nowSeconds);
   const log=bought.world.period.disk.live['log0.cgi'].bytes;
   assert.ok(log.startsWith([bought.world.nowSeconds,0,100,'購買市場的到附近礦山的地圖2份@'].join('\t')));
   assert.equal(encodeMemorySnapshot(openStore().loadCommittedAccountState().world),encodeMemorySnapshot(bought.world));
   assert.equal(publisher.buyOwnerMarket({request,body}).code,'REVISION_CONFLICT');
 }
 const changed=await publisher.changePassword({request,body:{expectedRevision:stablePaidBuy?8:stableGift||stableVariants?6:stableShelf?7:stableSweep?6:stableBuy?5:stableDiscard?4:3,password:'new_pw',confirmation:'new_pw'}});
 assert.equal(changed.ok,true,JSON.stringify(changed.details));assert.equal(changed.world.shops[0].id,100);
 assert.throws(()=>sessions.resolveAuthenticatedActor({request,world:publisher.read()}),/session denied/);
 if(stableRead)assert.equal(publisher.readOwnerCommerce({request}).code,'OWNER_SESSION_DENIED');
 assert.equal(openStore().loadCommittedAccountState().generation,stablePaidBuy?9:stableGift||stableVariants?7:stableShelf?8:stableSweep?7:stableBuy?6:stableDiscard?5:4);
 assert.equal(streetModule.readReviewedLifecycleHeader(publisher.read()).nextid,101);
});

test('D146 controlled registration-only GameCore CAS and authenticated retained prefix replay prove multi-store disk mtime lineage',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-multi-core-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
 const read=async p=>normalizeLocalSourceText(await readFile(new URL(p,import.meta.url),'utf8'));
 const opts={...sources,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,
   enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,
   originalMembershipSource:await read('./original-perl/pinned-membership-user.cgi'),
   originalLoginSource:await read('./original-perl/pinned-login.cgi'),originalIpSource:await read('./original-perl/pinned-ip.cgi'),
   originalLoginMainSource:await read('./original-perl/core-main.cgi'),originalNameSource:await read('./original-perl/core-name.cgi')};
 function policy(){
   const streetModule=createStandardStreetModule(opts);
   const reviewed=reviewOriginalPeriodBootstrap({periodSource:sources.originalPeriodSource,adminSource:sources.originalAdminInitSource,
     readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,reviewedB41:streetModule.reviewedB41});
   return {streetModule,createInitialWorld:({worldId,nowSeconds})=>createPeriodMemoryWorld({worldId,streetId:streetModule.id,nowSeconds,period:createOriginalPeriodSeed(reviewed)}),
     isOrdinaryCommand:c=>isReviewedOrdinaryCommand(c,streetModule),verifyOrdinaryDraws:(_world,c)=>!Object.hasOwn(c,'randomDraws')};
 }
 const p=policy(),streetModule=p.streetModule;
 const repository=createSourceReviewedMemoryWorldAdapter({initialWorld:p.createInitialWorld({worldId:'controlled-multi-registration',nowSeconds:1000000}),streetModule});
 const initialized=executeMemoryCommand({repository,streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});
 assert.equal(initialized.ok,true,JSON.stringify(initialized.details));
 let proof=beginReviewedWorldHistory(initialized.world);
 const worlds=[],commands=[];
 for(let i=0;i<3;i++){
   const before=repository.read();
   const command={kind:'register-owner',expectedRevision:before.revision,shopId:100+i,ownerName:'owner'+i,
     shopName:'source shop '+i,icon:3,sourceIpToken:'ip-'+String(i+1).repeat(64),observedAtSeconds:1000000+i*61};
   const preview=applyGameCommand({world:before,streetModule,command});
   assert.equal(preview.ok,true,JSON.stringify(preview.details));
   const altered=structuredClone(preview.world);
   altered.period.disk.live['log0.cgi'].mtime++;
   const rejected=repository.compareAndSwap({expectedRevision:before.revision,nextWorld:altered,command,advanceSeconds:0});
   assert.equal(rejected.ok,false);assert.equal(encodeMemorySnapshot(repository.read()),encodeMemorySnapshot(before));
   const result=executeMemoryCommand({repository,streetModule,command});
   assert.equal(result.ok,true,JSON.stringify(result.details));assert.equal(result.code,'COMMITTED');
   assert.equal(result.world.nowSeconds,1000000);assert.equal(result.world.shops.length,i+1);
   assert.deepEqual(result.world.shops.slice(0,-1),before.shops);
   assert.deepEqual(streetModule.readReviewedLifecycleHeader(result.world),{lasttime:1000000,nextid:101+i,blockip:command.sourceIpToken});
   assert.equal(result.world.period.disk.live['play.cgi'].mtime,command.observedAtSeconds);
   assert.equal(result.world.period.disk.live['lasttime.cgi'].mtime,1000000);
   assert.equal(result.world.period.disk.live['log0.cgi'].mtime,command.observedAtSeconds);
   assert.equal(result.world.period.disk.live['log0.cgi'].bytes,[command.observedAtSeconds,1,0,command.shopName+'開設新商店了。'].join('\t')+'\n'+before.period.disk.live['log0.cgi'].bytes);
   assert.equal(executeMemoryCommand({repository,streetModule,command}).code,'REVISION_CONFLICT');
   proof=appendReviewedWorldHistory({proof,before,command,result,...p});
   worlds.push(result.world);commands.push(command);
 }
 const world=repository.read();
 const unreviewed=executeMemoryCommand({repository,streetModule,command:{kind:'change-owner-password',expectedRevision:world.revision,shopId:100}});
 assert.equal(unreviewed.ok,false);assert.equal(encodeMemorySnapshot(repository.read()),encodeMemorySnapshot(world));
 for(const wrong of [{kind:'owner-login',expectedRevision:world.revision,shopId:999},{kind:'owner-login',expectedRevision:world.revision,shopId:101,actor:100}]){
   assert.equal(executeMemoryCommand({repository,streetModule,command:wrong}).ok,false);
   assert.equal(encodeMemorySnapshot(repository.read()),encodeMemorySnapshot(world));
 }
 assert.throws(()=>createSourceReviewedMemoryWorldAdapter({initialWorld:world,streetModule:policy().streetModule}),/provenance/);
 assert.throws(()=>policy().streetModule.readReviewedLifecycleHeader(world),/provenance/);
 assert.equal(encodeMemorySnapshot(verifyReviewedWorldHistory({world,proof,...policy()})),encodeMemorySnapshot(world));
 const forged=structuredClone(world);forged.period.disk.backup['log0.cgi'].mtime++;
 assert.throws(()=>streetModule.readReviewedLifecycleHeader(forged),/provenance/);
 const replayPolicy=policy();
 verifyReviewedWorldHistory({world,proof,...replayPolicy});
 assert.deepEqual(replayPolicy.streetModule.readReviewedLifecycleHeader(world),{lasttime:1000000,nextid:103,blockip:commands[2].sourceIpToken});
 assert.throws(()=>verifyReviewedWorldHistory({world:forged,proof,...policy()}),/full replayed WorldState/);
 const checkpointStore=createReviewedHistoryCheckpointStore({directory,sourceFingerprint:'d'.repeat(64),interpreter:'controlled-registration-lineage',crossPeriod:true});
 const prefix={...proof,commands:commands.slice(0,2)},second=worlds[1];
 verifyReviewedWorldHistory({world:second,proof:prefix,...policy(),checkpointStore});
 const compact=checkpointStore.sealVerified({world:second,anchor:encodeMemorySnapshot(second),proof:prefix,generation:3});
 const continued={...compact,commands:[commands[2]]};
 assert.equal(encodeMemorySnapshot(verifyReviewedWorldHistory({world,proof:continued,...policy(),checkpointStore,generation:4})),encodeMemorySnapshot(world));
 // Even a trusted test signer cannot substitute a different retained
 // multi-store anchor for the exact source-derived disk predecessor.
 const forgedAnchor=structuredClone(second);forgedAnchor.period.disk.backup['play.cgi'].mtime++;
 const wrong=checkpointStore.sealVerified({world:forgedAnchor,anchor:encodeMemorySnapshot(forgedAnchor),proof:prefix,generation:3});
 assert.throws(()=>verifyReviewedWorldHistory({world,proof:{...wrong,commands:[commands[2]]},...policy(),checkpointStore,generation:4}),/full replayed WorldState/);
 const invalid=structuredClone(continued);invalid.checkpoint.mac='0'.repeat(64);
 assert.throws(()=>verifyReviewedWorldHistory({world,proof:invalid,...policy(),checkpointStore,generation:4}),/authentication failed/);
 // D151: same-count authenticated history after a real read-only core
 // login. Every source file, shop, market, and clock remains unchanged.
 const thirdCompact=checkpointStore.sealVerified({world,anchor:encodeMemorySnapshot(world),proof:continued,generation:4});
 let loginProof=thirdCompact;
 for(const shopId of [101,100,102]){
   const before=repository.read(),command={kind:'owner-login',expectedRevision:before.revision,shopId};
   const result=executeMemoryCommand({repository,streetModule,command});
   assert.equal(result.ok,true,JSON.stringify(result.details));assert.equal(result.code,'COMMITTED');
   assert.deepEqual(result.details,{action:'owner-login',shopId});
   assert.equal(encodeMemorySnapshot(result.world),encodeMemorySnapshot({...before,revision:before.revision+1}));
   assert.equal(executeMemoryCommand({repository,streetModule,command}).code,'REVISION_CONFLICT');
   loginProof=appendReviewedWorldHistory({proof:loginProof,before,command,result,...p});
 }
 const logged=repository.read();
 verifyReviewedWorldHistory({world:logged,proof:loginProof,...policy(),checkpointStore,generation:7});
 const loginCompact=checkpointStore.sealVerified({world:logged,anchor:encodeMemorySnapshot(logged),proof:loginProof,generation:7});
 const nextLogin={kind:'owner-login',expectedRevision:logged.revision,shopId:101};
 const next=executeMemoryCommand({repository,streetModule,command:nextLogin});
 assert.equal(next.ok,true,JSON.stringify(next.details));
 const nextProof=appendReviewedWorldHistory({proof:loginCompact,before:logged,command:nextLogin,result:next,...p});
 verifyReviewedWorldHistory({world:next.world,proof:nextProof,...policy(),checkpointStore,generation:8});
 const nextCompact=checkpointStore.sealVerified({world:next.world,anchor:encodeMemorySnapshot(next.world),proof:nextProof,generation:8});
 assert.equal(encodeMemorySnapshot(verifyReviewedWorldHistory({world:next.world,proof:nextCompact,...policy(),checkpointStore,generation:9})),encodeMemorySnapshot(next.world));
 const fakeLoginAnchor=structuredClone(logged);fakeLoginAnchor.period.disk.backup['play.cgi'].mtime++;
 const fakeLoginCheckpoint=checkpointStore.sealVerified({world:fakeLoginAnchor,anchor:encodeMemorySnapshot(fakeLoginAnchor),proof:loginProof,generation:7});
 assert.throws(()=>verifyReviewedWorldHistory({world:fakeLoginAnchor,proof:fakeLoginCheckpoint,...policy(),checkpointStore,generation:8}),/full replayed WorldState/);
 // No account credentials/session or durable account publication is
 // manufactured by this controlled source-core/history test.
});

for(const phase of ['capacity','reads'])test('D152 controlled private multi-store admission and actual v2 save reload preserve source login directory: '+phase,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-multi-save-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
 const read=async p=>normalizeLocalSourceText(await readFile(new URL(p,import.meta.url),'utf8'));
 const membershipSource=await read('./original-perl/pinned-membership-user.cgi'),loginSource=await read('./original-perl/pinned-login.cgi'),ipSource=await read('./original-perl/pinned-ip.cgi'),mainSource=await read('./original-perl/core-main.cgi'),nameSource=await read('./original-perl/core-name.cgi');
 const opts={...sources,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,originalMembershipSource:membershipSource,originalLoginSource:loginSource,originalIpSource:ipSource,originalLoginMainSource:mainSource,originalNameSource:nameSource};
 const source={mainSource,configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,compilerSource:sources.originalCompilerSource,detailSource:sources.originalDetailSource,customSource:sources.originalCustomSource,newSource:sources.originalNewSource,loginSource,ipSource,membershipSource,nameSource};
 const registrationReview=reviewOriginalRegistrationCommand(source),loginReview=reviewOriginalOwnerLogin(source);
 function policy(){
   const streetModule=createStandardStreetModule(opts);
   const reviewed=reviewOriginalPeriodBootstrap({periodSource:sources.originalPeriodSource,adminSource:sources.originalAdminInitSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,reviewedB41:streetModule.reviewedB41});
   return {streetModule,createInitialWorld:({worldId,nowSeconds})=>createPeriodMemoryWorld({worldId,streetId:streetModule.id,nowSeconds,period:createOriginalPeriodSeed(reviewed)}),isOrdinaryCommand:c=>isReviewedOrdinaryCommand(c,streetModule),verifyOrdinaryDraws:(_world,c)=>!Object.hasOwn(c,'randomDraws')};
 }
 const p=policy(),{streetModule}=p,checkpointStore=createReviewedHistoryCheckpointStore({directory,sourceFingerprint:'e'.repeat(64),interpreter:'controlled-multi-save',crossPeriod:true}),periodDiskStore=createIndependentPeriodDiskStore({directory});
 const openStore=pol=>createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore,periodDiskStore,verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...pol})}});
 const repository=createSourceReviewedMemoryWorldAdapter({initialWorld:p.createInitialWorld({worldId:'controlled-multi-save',nowSeconds:1000000}),streetModule});
 const initialized=executeMemoryCommand({repository,streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});assert.equal(initialized.ok,true);
 let proof=beginReviewedWorldHistory(initialized.world),credentials=[],records=[],generation=0;
 const store=openStore(p);
 function save(world){const saved=store.save(world,{expectedGeneration:generation,careerProof:proof,ownerCredentials:credentials,ownerDirectory:records});generation++;assert.equal(saved.generation,generation);assert.equal(saved.revision,world.revision);
   const loaded=openStore(policy()).loadCommittedAccountState();
   assert.equal(loaded.generation,generation);assert.equal(encodeMemorySnapshot(loaded.world),encodeMemorySnapshot(world));
   assert.deepEqual(loaded.ownerCredentials,credentials);assert.deepEqual(loaded.ownerDirectory,records);
 }
 save(initialized.world);
 // Frozen CheckNGName uses literal substring matching (including 11, 12
 // and aa). Preserve the first three historical identities, then use
 // distinct alphabetic suffixes so capacity, not name rejection, is tested.
 const suffix=i=>i<3?String(i):String.fromCharCode(98+Math.floor(i/26),97+i%26);
 const bodyFor=(world,i)=>({expectedRevision:world.revision,ownerName:'owner'+suffix(i),shopName:'source shop '+suffix(i),icon:3,password:'pw_'+i,confirmation:'pw_'+i});
 function plan(world,i,extra={}){
   const sourceIp='192.0.2.'+(i+10);
   return planPrivateOwnerRegistration({reviewed:registrationReview,world,ownerCredentials:credentials,ownerDirectory:records,body:bodyFor(world,i),sourceIp,
     sourceIpToken:checkpointStore.accountAddressToken({worldId:world.worldId,streetId:world.streetId,ip:sourceIp}),observedAtSeconds:1000000+i*61,readReviewedLifecycleHeader:w=>streetModule.readReviewedLifecycleHeader(w),...extra});
 }
 for(let i=0;i<3;i++){
   const before=repository.read();
   if(i>0){
     assert.equal(plan(before,i,{readReviewedLifecycleHeader:null}).code,'REGISTRATION_CAPACITY_NOT_REVIEWED');
     assert.throws(()=>plan(before,i,{readReviewedLifecycleHeader:w=>({...streetModule.readReviewedLifecycleHeader(w),nextid:999})}),/reviewed authority/);
     assert.equal(plan(before,i,{observedAtSeconds:undefined}).code,'REGISTRATION_CAPACITY_NOT_REVIEWED');
     assert.throws(()=>plan(before,i,{observedAtSeconds:999999}),/reviewed authority/);
     assert.equal(plan(before,i,{body:{...bodyFor(before,i),ownerName:'owner0'}}).code,'OWNER_NAME_EXISTS');
     assert.equal(plan(before,i,{body:{...bodyFor(before,i),shopName:'source shop 0'}}).code,'SHOP_NAME_EXISTS');
     assert.equal(plan(before,i,{sourceIp:'192.0.2.10'}).code,'REGISTRATION_IP_DENIED');
     assert.equal(plan(before,i,{sourceIpToken:before.shops.at(-1).remoteaddr}).code,'REGISTRATION_IP_DENIED');
   }
   const planned=plan(before,i);assert.equal(planned.ok,true,JSON.stringify(planned));assert.equal(planned.command.shopId,100+i);
   const binding={worldId:before.worldId,streetId:before.streetId,shopId:planned.command.shopId,ownerName:planned.command.ownerName};
   const record=await createOwnerCredentialRecord({newSource:source.newSource,binding,password:'pw_'+i});
   assert.equal(await verifyOwnerCredential({record,binding,password:'pw_'+i}),true);
   const result=executeMemoryCommand({repository,streetModule,command:planned.command});assert.equal(result.ok,true,JSON.stringify(result.details));
   credentials=[...credentials,record];proof=appendReviewedWorldHistory({proof,before,command:planned.command,result,...p});
   if(i>0){
     assert.throws(()=>periodDiskStore.stage(structuredClone(result.world)),/verified multi-shop history required/);
     assert.throws(()=>periodDiskStore.verify(structuredClone(result.world)),/verified multi-shop history required/);
     const forged=structuredClone(result.world);forged.period.disk.backup['play.cgi'].mtime++;
     const options={expectedGeneration:generation,careerProof:proof,ownerCredentials:credentials,ownerDirectory:records};
     assert.throws(()=>store.preflight(forged,options),/full replayed WorldState/);
     assert.equal(store.loadCommittedAccountState().generation,generation);
     assert.equal(store.preflight(result.world,options),true);
   }
   save(result.world);
   const actor={...binding,revision:result.world.revision};
   const login=planPrivateOwnerLogin({reviewed:loginReview,world:result.world,ownerDirectory:records,actor,client:{ip:'192.0.2.'+(i+10),userAgent:'source owner '+i,mobile:false}});
   assert.equal(login.ok,true);const loginCommand={kind:'owner-login',expectedRevision:result.world.revision,shopId:binding.shopId};
   const logged=executeMemoryCommand({repository,streetModule,command:loginCommand});assert.equal(logged.ok,true,JSON.stringify(logged.details));
   assert.equal(encodeMemorySnapshot(logged.world),encodeMemorySnapshot({...result.world,revision:result.world.revision+1}));
   records=login.ownerDirectory;proof=appendReviewedWorldHistory({proof,before:result.world,command:loginCommand,result:logged,...p});
   save(logged.world);
 }
 // D154: source repass uses request NOW_TIME for just the actor and
 // DataWrite mtime, without advancing DTlasttime or inventing a log.
 const beforeRepass=repository.read(),oldCredential=credentials[1],newCredential=await changeOwnerCredentialPassword({membershipSource,record:oldCredential,binding:oldCredential.binding,password:'changed_pw',confirmation:'changed_pw'});
 const repass={kind:'change-owner-password',expectedRevision:beforeRepass.revision,shopId:101,observedAtSeconds:1000180};
 for(const bad of [{...repass,shopId:999},{...repass,observedAtSeconds:999999}]){assert.equal(executeMemoryCommand({repository,streetModule,command:bad}).ok,false);assert.equal(encodeMemorySnapshot(repository.read()),encodeMemorySnapshot(beforeRepass));}
 const previewRepass=applyGameCommand({world:beforeRepass,streetModule,command:repass});assert.equal(previewRepass.ok,true,JSON.stringify(previewRepass.details));
 const forgedRepass=structuredClone(previewRepass.world);forgedRepass.shops[0].lastlogin=1000180;
 assert.equal(repository.compareAndSwap({expectedRevision:beforeRepass.revision,nextWorld:forgedRepass,command:repass,advanceSeconds:0}).ok,false);
 const resultRepass=executeMemoryCommand({repository,streetModule,command:repass});assert.equal(resultRepass.ok,true,JSON.stringify(resultRepass.details));
 assert.deepEqual(resultRepass.world.shops,beforeRepass.shops.map(s=>s.id===101?{...s,lastlogin:1000180}:s));
 assert.equal(resultRepass.world.period.disk.live['play.cgi'].mtime,1000180);
 assert.deepEqual(resultRepass.world.period.disk.live['lasttime.cgi'],beforeRepass.period.disk.live['lasttime.cgi']);
 assert.deepEqual(resultRepass.world.period.disk.live['log0.cgi'],beforeRepass.period.disk.live['log0.cgi']);
 assert.deepEqual(resultRepass.world.period.disk.backup,beforeRepass.period.disk.backup);
 assert.deepEqual(resultRepass.world.period.disk.generations,beforeRepass.period.disk.generations);
 credentials=credentials.map(r=>r.binding.shopId===101?newCredential:r);
 proof=appendReviewedWorldHistory({proof,before:beforeRepass,command:repass,result:resultRepass,...p});save(resultRepass.world);
 assert.equal(await verifyOwnerCredential({record:newCredential,binding:newCredential.binding,password:'changed_pw'}),true);
 assert.equal(await verifyOwnerCredential({record:newCredential,binding:newCredential.binding,password:'pw_1'}),false);
 assert.equal(await verifyOwnerCredential({record:credentials[0],binding:credentials[0].binding,password:'pw_0'}),true);
 const world=repository.read();assert.equal(world.shops.length,3);assert.equal(world.nowSeconds,1000000);
 assert.deepEqual(records.map(r=>r.shopId),[100,101,102]);
 assert.equal(await verifyOwnerCredential({record:credentials[0],binding:credentials[1].binding,password:'pw_0'}),false);
 assert.equal(plan(world,3,{body:{...bodyFor(world,3),expectedRevision:world.revision-1}}).code,'BAD_REQUEST');
 // Each phase builds and reloads its own actual three-shop generation.
 // Capacity must run even if an unrelated read projector fails.
 if(phase==='capacity'){
  // D156: check the frozen new.cgi checkMaxUser gate (DTusercount >= MAX_USER=50)
  // with actual source registrations and real credential records, not a fake
  // row-count world. Only the 49th/50th successors are durably published here.
  for(const badName of ['11','12','aa']){
    const before=repository.read(),body=bodyFor(before,3);
    for(const bad of [{...body,ownerName:'owner'+badName},{...body,shopName:'source shop '+badName}]){
      assert.equal(plan(before,3,{body:bad}).code,'REGISTRATION_REJECTED');
      assert.equal(encodeMemorySnapshot(repository.read()),encodeMemorySnapshot(before));
    }
  }
  for(let i=3;i<50;i++){
    const before=repository.read();
    const h=streetModule.readReviewedLifecycleHeader(before);
    assert.equal(h.nextid,100+i);assert.equal(h.lasttime,1000000);
    const planned=plan(before,i);assert.equal(planned.ok,true,`capacity registration ${i+1}: ${JSON.stringify(planned)}`);assert.equal(planned.command.shopId,h.nextid);
    const binding={worldId:before.worldId,streetId:before.streetId,shopId:planned.command.shopId,ownerName:planned.command.ownerName};
    const credential=await createOwnerCredentialRecord({newSource:source.newSource,binding,password:'pw_'+i});
    const result=executeMemoryCommand({repository,streetModule,command:planned.command});assert.equal(result.ok,true,JSON.stringify(result.details));
    assert.deepEqual(result.world.shops.slice(0,-1),before.shops);assert.equal(result.world.shops.length,i+1);
    credentials=[...credentials,credential];proof=appendReviewedWorldHistory({proof,before,command:planned.command,result,...p});
    if(i>=48){
      assert.equal(streetModule.readReviewedLifecycleHeader(result.world).nextid,101+i);
      save(result.world);
    }
  }
  const full=repository.read(),fullWire=encodeMemorySnapshot(full),fullGeneration=generation;
  assert.equal(full.shops.length,50);assert.equal(streetModule.readReviewedLifecycleHeader(full).nextid,150);
  assert.equal(plan(full,50).code,'REGISTRATION_CAPACITY_FULL');
  // The Core refuses a forged 51st registration even if admission is bypassed.
  const overflow={kind:'register-owner',expectedRevision:full.revision,shopId:150,ownerName:bodyFor(full,50).ownerName,shopName:bodyFor(full,50).shopName,icon:3,sourceIpToken:checkpointStore.accountAddressToken({worldId:full.worldId,streetId:full.streetId,ip:'192.0.2.60'}),observedAtSeconds:1003050};
  assert.equal(executeMemoryCommand({repository,streetModule,command:overflow}).ok,false);
  assert.equal(encodeMemorySnapshot(repository.read()),fullWire);
  const loadedFull=openStore(policy()).loadCommittedAccountState();
  assert.equal(loadedFull.generation,fullGeneration);assert.equal(encodeMemorySnapshot(loadedFull.world),fullWire);
  assert.deepEqual(loadedFull.ownerCredentials,credentials);assert.deepEqual(loadedFull.ownerDirectory,records);
  return;
 }
 // D153 uses the real three-store WorldState and source-reviewed read
 // modules, with request NOW_TIME independent from DTlasttime.
 const infoSource=await read('./original-perl/core-inc-info.cgi');
 const ownerClock=reviewOriginalOwnerClock({reviewed:reviewOriginalSettlementMenu({menuSource:await read('../../custom/inc-menu.cgi'),configSource:source.configSource,readSource:source.readSource,timeSource:await read('./original-perl/core-time.cgi')}),incMainSource:await read('./original-perl/core-inc-main.cgi'),infoSource},{stableSingleSource:true});
 const observedAtSeconds=1000200;
 assert.equal(describeOriginalOwnerClock({reviewed:ownerClock,world}),null);
 assert.equal(describeOriginalOwnerClock({reviewed:ownerClock,world,ownerId:999,observedAtSeconds}),null);
 assert.throws(()=>describeOriginalOwnerClock({reviewed:ownerClock,world,ownerId:102}),/trusted request clock/);
 for(let i=0;i<3;i++)assert.equal(describeOriginalOwnerClock({reviewed:ownerClock,world,ownerId:100+i,observedAtSeconds}).remainingSeconds,43400-i*61);
 const readStreet=createStandardStreetModule({...opts,enableReviewedMarketCommerce:true,originalBuyFormSource:await read('./original-perl/core-buy-view.cgi'),originalUseSubmitSource:await read('./original-perl/core-item-submit.cgi'),originalStockViewSource:await read('./original-perl/core-stock.cgi'),originalMarketSurveySource:await read('./original-perl/core-shop-c.cgi'),originalWholesalePageSource:await read('./original-perl/core-page.cgi'),originalWholesaleLocaleSource:await read('./original-perl/core-news-zh_TW.po'),originalItemDetailViewSource:await read('./original-perl/core-item-detail.cgi'),originalShowcaseViewSource:await read('./original-perl/core-inc-sc.cgi'),originalBalanceViewSource:await read('./original-perl/core-balance.cgi'),originalInfoViewSource:infoSource});
 assert.equal(readStreet.describeBalance(world),null);assert.equal(readStreet.describeWarehouse(world),null);assert.equal(readStreet.describeShowcase(world),null);
 for(let i=0;i<3;i++)assert.equal(readStreet.describeBalance(world,{ownerId:100+i,observedAtSeconds}).foundedSeconds,200-i*61);
 assert.equal(readStreet.describeBalance(world,{ownerId:999,observedAtSeconds}),null);
 // Detached read-only fixture makes the per-actor row values distinguishable.
 // The real source authority above is not edited or committed by these reads.
 const detached=structuredClone(world);detached.shops[0].item[0]=2;detached.shops[1].item[0]=3;detached.shops[0].showcase[0]=1;detached.shops[0].price[0]=100;detached.shops[1].showcase[0]=1;detached.shops[1].price[0]=200;
 // D158: read-only item discard and sweep must select the actor in the
 // complete street, with request NOW_TIME used only for the latter.
 const actionReadStreet=createStandardStreetModule({...opts,enableReviewedDiscard:true,enableReviewedSweep:true,
   originalDiscardFormSource:await read('./original-perl/core-inc-item-throw.cgi'),originalDiscardSubmitSource:await read('./original-perl/core-item-t.cgi'),
   originalSweepFormSource:await read('./original-perl/core-sweep.cgi'),originalSweepSubmitSource:await read('./original-perl/core-sweep-s.cgi'),originalStockViewSource:await read('./original-perl/core-stock.cgi')});
 detached.shops[0].trush=10000;detached.shops[0].time=observedAtSeconds-3599;
 detached.shops[1].trush=300000;detached.shops[1].time=observedAtSeconds-7200;
 detached.shops[0].item[78]=2;detached.shops[1].item[78]=5;
 const detachedBefore=encodeMemorySnapshot(detached);
 // D159: shared wholesale stock/order stays global; private count, USE
 // materials and clock belong only to the selected stable actor. The
 // transaction gates are intentionally not widened by these read views.
 const scope0={ownerId:100,observedAtSeconds},scope1={ownerId:101,observedAtSeconds};
 assert.deepEqual(readStreet.listMarketOffers(detached),[]);
 assert.deepEqual(readStreet.listMarketOffers(detached,{ownerId:999,observedAtSeconds}),[]);
 assert.throws(()=>readStreet.quoteMarketOffer(detached,1),/explicit stable owner market scope/);
 assert.throws(()=>readStreet.quoteMarketOffer(detached,1,{ownerId:101}),/trusted request clock/);
 const quote0=readStreet.quoteMarketOffer(detached,1,scope0),quote1=readStreet.quoteMarketOffer(detached,1,scope1);
 assert.deepEqual([quote0.owned,quote1.owned],[2,3]);assert.equal(quote0.marketStock,quote1.marketStock);assert.equal(quote0.price,quote1.price);
 const publicMarket=offers=>offers.map(o=>[o.itemId,o.marketStock,o.shelf,o.price]);
 const market0=readStreet.listMarketOffers(detached,scope0),market1=readStreet.listMarketOffers(detached,scope1);
 assert.deepEqual(publicMarket(market0),publicMarket(market1));assert.ok([...market0,...market1].every(o=>!o.canBuy));
 assert.deepEqual(readStreet.listUseOffers(detached),[]);assert.deepEqual(readStreet.listUseOffers(detached,{ownerId:999,observedAtSeconds}),[]);
 assert.throws(()=>readStreet.listUseOffers(detached,{ownerId:101}),/trusted request clock/);
 const use0=readStreet.listUseOffers(detached,scope0).find(o=>o.itemId===79&&o.useId===0),use1=readStreet.listUseOffers(detached,scope1).find(o=>o.itemId===79&&o.useId===0);
 assert.deepEqual([use0.owned,use1.owned],[2,5]);assert.deepEqual([use0.materialRoutes[0].owned,use1.materialRoutes[0].owned],[2,5]);
 assert.deepEqual([use0.maxUseCount,use1.maxUseCount],[1,2]);assert.equal(use0.canUse,false);assert.equal(use1.canUse,false);
 assert.deepEqual(actionReadStreet.listDiscardOffers(detached),[]);
 assert.deepEqual(actionReadStreet.listDiscardOffers(detached,{ownerId:999}),[]);
 assert.equal(actionReadStreet.listDiscardOffers(detached,{ownerId:100}).find(o=>o.itemId===1).owned,2);
 assert.equal(actionReadStreet.listDiscardOffers(detached,{ownerId:101}).find(o=>o.itemId===1).owned,3);
 assert.equal(actionReadStreet.describeSweep(detached),null);
 assert.equal(actionReadStreet.describeSweep(detached,{ownerId:999,observedAtSeconds}),null);
 assert.throws(()=>actionReadStreet.describeSweep(detached,{ownerId:101}),/trusted request clock/);
 assert.throws(()=>actionReadStreet.describeSweep(detached,{ownerId:101,observedAtSeconds:999999}),/trusted request clock/);
 assert.deepEqual([actionReadStreet.describeSweep(detached,{ownerId:100,observedAtSeconds}).garbage,actionReadStreet.describeSweep(detached,{ownerId:100,observedAtSeconds}).canSweep],[10000,false]);
 assert.deepEqual([actionReadStreet.describeSweep(detached,{ownerId:101,observedAtSeconds}).garbage,actionReadStreet.describeSweep(detached,{ownerId:101,observedAtSeconds}).availableHours,actionReadStreet.describeSweep(detached,{ownerId:101,observedAtSeconds}).canSweep],[300000,2,true]);
 for(const command of [{kind:'discard-item',shopId:101,itemId:1,count:1},{kind:'sweep-shop',shopId:101,requestedHours:1}]){
   const result=applyGameCommand({world,streetModule:actionReadStreet,command:{...command,expectedRevision:world.revision}});assert.equal(result.ok,false);
 }
 const rows0=readStreet.describeWarehouse(detached,{ownerId:100}).rows,rows1=readStreet.describeWarehouse(detached,{ownerId:101}).rows;
 assert.equal(rows0.find(r=>r.itemId===1).count,2);assert.equal(rows1.find(r=>r.itemId===1).count,3);
 assert.equal(rows0.find(r=>r.itemId===1).displayedStock,5);assert.equal(rows1.find(r=>r.itemId===1).displayedStock,5);
 assert.equal(readStreet.describeShowcase(detached,{ownerId:102}).rows[0].itemId,0);
 assert.equal(readStreet.describeShowcase(detached,{ownerId:101}).rows[0].itemId,1);
 // D160: same full market, actor-specific exclusion in source shop-c.
 const survey0=readStreet.describeMarketSurvey(detached,{viewerId:100}),survey1=readStreet.describeMarketSurvey(detached,{viewerId:101});
 assert.ok(survey0&&survey1);
 assert.deepEqual(survey0.rows,survey1.rows);
 assert.deepEqual(survey0.shopSearch.options.map(o=>o.shopId),[null,101,102]);
 assert.deepEqual(survey1.shopSearch.options.map(o=>o.shopId),[null,100,102]);
 assert.deepEqual(readStreet.describeMarketSurvey(detached).shopSearch.options.map(o=>o.shopId),[null,...detached.shops.map(s=>s.id)]);
 assert.equal(readStreet.describeMarketSurvey(detached,{viewerId:999}),null);
 assert.equal(encodeMemorySnapshot(detached),detachedBefore);
 assert.equal(encodeMemorySnapshot(repository.read()),encodeMemorySnapshot(world));
 // D160: controlled publisher reads from the actual authenticated saved
 // three-shop generation. This session authority uses real KDF verification
 // but deliberately does not publish login; formal multi-login remains gated.
 let readPublisher,requestNow=observedAtSeconds;
 const readPolicy={...p,streetModule:readStreet};
 const readSessions=createStableOwnerSessions({configSource:source.configSource,readSource:source.readSource,loginSource,
   readWorld:()=>readPublisher.read(),authenticateOwner:createCredentialOwnerAuthenticator({
     readCredentialRecord:createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>readPublisher.readCommittedSnapshot()}),
     readCredentials:r=>r.credentials}),readSessionToken:r=>r.token,clock:()=>observedAtSeconds});
 readPublisher=createAccountWorldPublisher({saveStore:openStore(readPolicy),streetModule:readStreet,historyPolicy:readPolicy,checkpointStore,
   ownerLogin:{...source,readClientContext:()=>({ip:'192.0.2.10',userAgent:'controlled reader',mobile:false})},registration:source,
   registrationClock:()=>requestNow,passwordChange:{membershipSource,readSource:source.readSource,itemDsl:source.itemDsl,sessions:readSessions},
   streetListSources:{product:await read('./original-perl/pinned-shop-a.cgi'),shop:await read('./original-perl/pinned-shop-b.cgi'),
     page:await read('./original-perl/pinned-street-shop-page.cgi'),config:source.configSource,read:source.readSource},
   armySources:{view:await read('./original-perl/pinned-army-view.cgi'),army:await read('./original-perl/pinned-army.cgi'),
     calc:await read('./original-perl/calc.cgi'),config:source.configSource,turn:await read('./original-perl/inc-turn.cgi'),
     write:source.writeSource,read:source.readSource,detail:source.detailSource,custom:source.customSource},
   newsSources:{newsViewSource:await read('./original-perl/core-log-view.cgi'),newsHtmlSource:await read('./original-perl/core-inc-html-log.cgi'),
     newsPageSource:await read('./original-perl/core-page.cgi'),newsTimeSource:await read('./original-perl/core-time.cgi'),logSource:await read('./original-perl/pinned-log.cgi'),
     configSource:source.configSource,itemDsl:source.itemDsl,rebelDsl:source.rebelDsl,compilerSource:source.compilerSource,
     ownerMainSource:mainSource,readSource:source.readSource,localeSource:await read('./original-perl/core-news-zh_TW.po')},
   newsAwardSources:{newsSource:await read('./original-perl/core-log-view.cgi'),awardSource:await read('./original-perl/core-inc-html-ranking-3.cgi'),
     readSource:source.readSource,detailSource:source.detailSource,customSource:source.customSource,configSource:source.configSource,localeSource:await read('./original-perl/core-news-zh_TW.po')},
   newsRankingSources:{newsSource:await read('./original-perl/core-log-view.cgi'),awardSource:await read('./original-perl/core-inc-html-ranking-3.cgi'),
     readSource:source.readSource,detailSource:source.detailSource,customSource:source.customSource,configSource:source.configSource,localeSource:await read('./original-perl/core-news-zh_TW.po'),
     rankingSource:await read('./original-perl/core-inc-html-ranking.cgi'),topSource:await read('./original-perl/core-inc-html-top.cgi'),pageSource:await read('./original-perl/core-page.cgi'),
     timeSource:await read('./original-perl/core-time.cgi'),imageSource:await read('./original-perl/core-img.cgi'),itemDsl:source.itemDsl,compilerSource:source.compilerSource,
     showcaseSource:await read('./original-perl/sc-s.cgi'),turnSource:await read('./original-perl/inc-turn.cgi'),
     dignitySource:await read('./original-perl/core-inc-html-ranking-2.cgi'),ownerInfoSource:await read('./original-perl/core-inc-html-ownerinfo.cgi')}});
 const request0=await readSessions.issue({credentials:{ownerName:'owner0',password:'pw_0'}});
 const request1=await readSessions.issue({credentials:{ownerName:'owner1',password:'changed_pw'}});
 const readStatus=readPublisher.status();
 for(const [request,id] of [[request0,100],[request1,101]]){
   const dto=readPublisher.readOwnerCommerce({request});assert.equal(dto.ok,true);
   assert.equal(dto.shop.id,id);assert.equal(dto.warehouse.shopId,id);
   assert.equal(dto.nowSeconds,1000000);assert.equal(dto.observedAtSeconds,observedAtSeconds);
   assert.equal(dto.mutationsReviewed,false);assert.ok(dto.marketOffers.every(o=>!o.canBuy));assert.ok(dto.useOffers.every(o=>!o.canUse));
   for(const key of ['ownerCredentials','ownerDirectory','careerProof','disk','password'])assert.equal(Object.hasOwn(dto,key),false);
 }
 // D162: real committed full-street list and market survey use session actor,
 // never client-selected identity, and keep every peer buy route disabled.
 const listFilters={productPage:0,shopPage:0,tp:0,itn:0,ds:0,senditem:0};
 const surveyFilters={itn:0,page:0,senditem:0,tp:0};
 const allIds=world.shops.map(s=>s.id);
 for(const [request,id] of [[request0,100],[request1,101]]){
   const view=readPublisher.readStreetLists({request,filters:listFilters});
   assert.equal(view.ok,true);assert.equal(view.revision,world.revision);
   assert.equal(view.peerPurchaseAvailable,false);
   assert.deepEqual(view.products.shopOptions.map(o=>o.id),allIds.filter(x=>x!==id));
   assert.deepEqual(view.shops.groups.map(g=>g.shopId),allIds);
   assert.ok(view.products.rows.every(row=>row.buy===null));
   assert.ok(view.shops.groups.every(g=>g.rows.every(row=>row.buy===null)));
   const survey=readPublisher.readMarketSurvey({request,filters:surveyFilters});
   assert.equal(survey.ok,true);
   assert.deepEqual(survey.survey.shopSearch.options.map(o=>o.shopId),[null,...allIds.filter(x=>x!==id)]);
 }
 // D167: actual signed independent generation has no army authority file.
 // The read route uses the whole committed play and actor NOW_TIME, never
 // supplies a fabricated army file or enables military mutation.
 for(const [request,id] of [[request0,100],[request1,101]]){
   const army=readPublisher.readArmy({request}),shop=world.shops.find(s=>s.id===id);
   assert.equal(army.ok,true,JSON.stringify(army));
   assert.equal(army.revision,world.revision);assert.equal(army.shopId,id);
   assert.equal(army.scope,'stable-multi-independent-absent-army');
   assert.equal(army.armyFilePresent,false);assert.equal(army.count,0);
   assert.equal(army.stockTimeSeconds,Math.min(observedAtSeconds-shop.time,259200));
   assert.equal(army.submissionAvailable,false);assert.equal(army.militaryMutationAvailable,false);
   assert.equal(Object.hasOwn(army,'armyBytes'),false);assert.equal(Object.hasOwn(army,'shops'),false);
 }
 // D164: later registration logs may have timestamps newer than DTlasttime.
 // News and ranking use trusted observed request time, never advance Turn.
 const newsFilters={keyword:'',target:'',mode:0,page:0};
 for(const [request,id] of [[request0,100],[request1,101]]){
   const news=readPublisher.readStreetNews({request,filters:newsFilters});
   assert.equal(news.ok,true);assert.equal(news.revision,world.revision);
   assert.deepEqual(news.news.search.targets.map(x=>x.name),['',...world.shops.map(s=>s.shopname)]);
   assert.ok(news.news.rows.some(row=>row.timestamp===1000122));
   assert.ok(news.news.rows.every(row=>row.timestamp<=observedAtSeconds&&!Object.hasOwn(row,'wire')&&!Object.hasOwn(row,'id')));
   const ranking=readPublisher.readNewsRanking({request});
   assert.equal(ranking.ok,true);assert.equal(ranking.ownerInfo.shopId,id);
   assert.deepEqual(ranking.ranking.rows.map(row=>row.shopId),allIds);
   assert.equal(ranking.ownerInfo.money,world.shops.find(s=>s.id===id).money);
   assert.equal(readPublisher.readNewsRanking({request,kind:'dignity'}).ok,true);
   assert.equal(readPublisher.readNewsAwards({request}).ok,true);
 }
 const forgedRequest={token:'0'.repeat(64)};
 assert.equal(readPublisher.readArmy({request:forgedRequest}).code,'OWNER_SESSION_DENIED');
 assert.equal(readPublisher.readStreetNews({request:forgedRequest,filters:newsFilters}).code,'OWNER_SESSION_DENIED');
 assert.equal(readPublisher.readNewsRanking({request:forgedRequest}).code,'OWNER_SESSION_DENIED');
 assert.equal(readPublisher.readNewsAwards({request:forgedRequest}).code,'OWNER_SESSION_DENIED');
 assert.equal(readPublisher.readStreetLists({request:forgedRequest,filters:listFilters}).code,'OWNER_SESSION_DENIED');
 assert.equal(readPublisher.readMarketSurvey({request:forgedRequest,filters:surveyFilters}).code,'OWNER_SESSION_DENIED');
 // The original lets a visitor without credentials read the whole street.
 const visitor={request:{token:null},guest:true};
 const visited=readPublisher.readStreetLists({...visitor,filters:listFilters});
 assert.equal(visited.ok,true);assert.deepEqual(visited.shops.shopOptions.map(o=>o.id),allIds);
 assert.ok(visited.products.rows.every(row=>row.sourceBuyIntent===null));
 const visitedSurvey=readPublisher.readMarketSurvey({...visitor,filters:surveyFilters});
 assert.equal(visitedSurvey.ok,true);assert.deepEqual(visitedSurvey.survey.shopSearch.options.map(o=>o.shopId),[null,...allIds]);
 const visitedNews=readPublisher.readStreetNews({...visitor,filters:newsFilters});
 assert.equal(visitedNews.ok,true);assert.ok(visitedNews.news.rows.every(row=>!row.private));
 const visitedRanking=readPublisher.readNewsRanking(visitor);
 assert.equal(visitedRanking.ownerInfo,null);assert.deepEqual(visitedRanking.ranking.rows.map(row=>row.shopId),allIds);
 assert.equal(readPublisher.readNewsAwards(visitor).ok,true);
 assert.equal(readPublisher.readStreetNews({request:request0,guest:true,filters:newsFilters}).code,'OWNER_SESSION_DENIED');
 assert.equal(readPublisher.readOwnerCommerce({request:{token:'0'.repeat(64)}}).code,'OWNER_SESSION_DENIED');
 requestNow=999999;assert.equal(readPublisher.readOwnerCommerce({request:request1}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 assert.equal(readPublisher.readArmy({request:request1}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 assert.equal(readPublisher.readStreetNews({request:request1,filters:newsFilters}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 assert.equal(readPublisher.readNewsRanking({request:request1}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 assert.equal(readPublisher.readNewsRanking(visitor).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 assert.deepEqual(readPublisher.status(),readStatus);assert.equal(encodeMemorySnapshot(readPublisher.read()),encodeMemorySnapshot(world));
 // Real save adapter and HMAC are exercised above; this test is controlled
 // core/private-planner publication, not the still-guarded account publisher.
});
