import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,stat,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const root=resolve(process.env.C158_1_TARGET),version='D162';
const pins={
  "modern/src/game-core-contract.mjs": "980bb83fade3e5700e915ac2ccd950477244e304",
  "modern/src/original-r4-account-registration-command.mjs": "795ba84f878b09926678021fa1a342e8a0122907",
  "modern/src/original-r4-independent-world-disk.mjs": "5a3c76ee08c58cea5335a80c18902d31113fc30c",
  "modern/src/original-r4-owner-login.mjs": "481e1f4741505bf73fc5bb4cfcd3337d9c388c7a",
  "modern/src/r4-owner-credential-record.mjs": "1522f41196f3ce923e1abc1504b44963468f9352",
  "modern/src/standard-street-module.mjs": "1b51ffe673805cd69019b9beea06cef3adbec97f",
  "modern/tests/support/r4-source-inputs.mjs": "58e5ddb21716bb6a88ad672b9a393fdc529ad946",
  "modern/src/local-world-save-store.mjs": "0729183190674412c28c2848b38d4f03adee88cd",
  "modern/src/r4-independent-period-disk-store.mjs": "623ceb9b905c1cab2c496e8f9d029c082926248b",
  "modern/src/reviewed-world-time-history.mjs": "a08616cc7d10604ca3638bc809cb52697ef346e8",
  "modern/src/r4-account-world-publisher.mjs": "5d085ee2fcb6483433e971ded4793f4c41f69217",
  "modern/src/r4-stable-owner-sessions.mjs": "2e94fae6c8482f5e4a0805a8aa951a0bc47c323f",
  "modern/src/original-r4-owner-read-scope.mjs": "f76fd0ce27f8cad11b7906ca8c82116df21922fe",
  "modern/src/b-account-street-lists.mjs": "a85b00fa5f1d1fd717fdd4feb658bc88bb56f606",
  "modern/src/original-r4-street-shop-list.mjs": "c85c71f16eba60e63804ed5d770ba6b4858f60b7",
  "modern/src/original-r4-settlement-menu.mjs": "f61812b75ff6dca36d178f171a3a113932f77254",
  "modern/src/reviewed-history-checkpoint-store.mjs": "9ac8c4cadc840b62ba49bfdf41769cc72790d42e",
  "modern/tests/original-perl/core-buy-view.cgi": "79ec6f92d873883dddc5e6442dcb4694638515d2",
  "modern/tests/original-perl/core-item-submit.cgi": "bf895cb9c4672fe984cc9be352d52a856d3ac4e3",
  "modern/tests/original-perl/core-stock.cgi": "8465b8dd3c0d2ef8c81078b617806fcc9ed469ae",
  "modern/tests/original-perl/core-shop-c.cgi": "2cfdc8acbae1b2259cbf966d8e490b6a6329355f",
  "modern/tests/original-perl/core-item-detail.cgi": "9b4db56d6702d6b3475af0331fdcf1a27ed8d3c8",
  "modern/tests/original-perl/core-inc-sc.cgi": "2e328443f3f83bd862f56a540e1357b31917651d",
  "modern/tests/original-perl/core-balance.cgi": "718143b91788fdc0551dcb974c2ae4a8a47f06e2",
  "modern/tests/original-perl/core-inc-info.cgi": "d365aa83da571ce3029589f4c547d0940310e6f3",
  "modern/tests/original-perl/pinned-shop-a.cgi": "31bddddcfacfd91f7d778c3341b8b7f63d1aa6eb",
  "modern/tests/original-perl/pinned-shop-b.cgi": "82ee6a3794393608dd99a761f1cbe3b5d99bca33",
  "modern/tests/original-perl/pinned-street-shop-page.cgi": "aa8b04dcec124276cb5b4eeeba650137b4449779",
  "modern/tests/original-perl/pinned-core-zh_TW.po": "a512f6887cee214e66828769a382ad2b18bcd5b3",
  "modern/src/original-r4-warehouse-view.mjs": "54f25bc2149f90c0b70fe05c57fa32e231b89491",
  "modern/tests/original-perl/inc-makeitem.cgi": "1da8cce1e76ad6159325a37faec68efaa82c7f69"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C158_1_PINS '+JSON.stringify(pins));
const load=path=>import(pathToFileURL(join(root,'modern',path)).href);
const {createStandardStreetModule}=await load('src/standard-street-module.mjs');
const {createPeriodMemoryWorld,createSourceReviewedMemoryWorldAdapter,executeMemoryCommand,encodeMemorySnapshot}=await load('src/game-core-contract.mjs');
const {reviewOriginalPeriodBootstrap,createOriginalPeriodSeed}=await load('src/original-period-world-seed.mjs');
const {beginReviewedWorldHistory,appendReviewedWorldHistory,verifyReviewedWorldHistory}=await load('src/reviewed-world-time-history.mjs');
const {createReviewedHistoryCheckpointStore}=await load('src/reviewed-history-checkpoint-store.mjs');
const {isReviewedOrdinaryCommand}=await load('src/reviewed-ordinary-command-policy.mjs');
const {createLocalWorldSaveStore}=await load('src/local-world-save-store.mjs');
const {createIndependentPeriodDiskStore,independentPeriodDiskDigest,PERIOD_DISK_DIRECTORY}=await load('src/r4-independent-period-disk-store.mjs');
const {createOwnerCredentialRecord,verifyOwnerCredential,createCommittedOwnerCredentialReader,createCredentialOwnerAuthenticator}=await load('src/r4-owner-credential-record.mjs');
const {loadNormalCommerceAuditSources}=await load('tests/support/r4-source-inputs.mjs');
const {normalizeLocalSourceText}=await load('src/local-source-text.mjs');
const {reviewOriginalRegistrationCommand,planPrivateOwnerRegistration}=await load('src/original-r4-account-registration-command.mjs');
const {reviewOriginalOwnerLogin,planPrivateOwnerLogin}=await load('src/original-r4-owner-login.mjs');

const {createStableOwnerSessions}=await load('src/r4-stable-owner-sessions.mjs');
const {createAccountWorldPublisher}=await load('src/r4-account-world-publisher.mjs');
const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
const read=async path=>normalizeLocalSourceText(await readFile(join(root,'modern/tests/original-perl',path),'utf8'));
const membershipSource=await read('pinned-membership-user.cgi'),loginSource=await read('pinned-login.cgi'),ipSource=await read('pinned-ip.cgi'),mainSource=await read('core-main.cgi'),nameSource=await read('core-name.cgi');
const opts={...sources,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,originalMembershipSource:membershipSource,originalLoginSource:loginSource,originalIpSource:ipSource,originalLoginMainSource:mainSource,originalNameSource:nameSource};
const source={mainSource,configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,compilerSource:sources.originalCompilerSource,detailSource:sources.originalDetailSource,customSource:sources.originalCustomSource,newSource:sources.originalNewSource,loginSource,ipSource,membershipSource,nameSource};
const registrationReview=reviewOriginalRegistrationCommand(source),loginReview=reviewOriginalOwnerLogin(source);
const base=1000000;
function policy(){
 const streetModule=createStandardStreetModule(opts);
 const reviewed=reviewOriginalPeriodBootstrap({periodSource:sources.originalPeriodSource,adminSource:sources.originalAdminInitSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,reviewedB41:streetModule.reviewedB41});
 return {streetModule,createInitialWorld:({worldId,nowSeconds})=>createPeriodMemoryWorld({worldId,streetId:streetModule.id,nowSeconds,period:createOriginalPeriodSeed(reviewed)}),isOrdinaryCommand:c=>isReviewedOrdinaryCommand(c,streetModule),verifyOrdinaryDraws:(_world,c)=>!Object.hasOwn(c,'randomDraws')};
}
function files(world){
 const d=world.period.disk;
 return [...Object.entries(d.live),...Object.entries(d.backup).map(([k,v])=>['backup/'+k,v]),...d.generations.flatMap((g,i)=>g===null?[]:Object.entries(g).map(([k,v])=>['backup'+(i+1)+'/'+k,v]))];
}
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
function describe(world){
 return {revision:world.revision,dtLasttime:world.nowSeconds,actors:world.shops.map(s=>({id:s.id,foundation:s.foundation,lastlogin:s.lastlogin})),fileTimes:Object.fromEntries(files(world).map(([name,f])=>[name,f.mtime])),laterFiles:files(world).filter(([,f])=>f.mtime>world.nowSeconds).map(([name,f])=>({name,mtime:f.mtime})),diskDigest:independentPeriodDiskDigest(world)};
}
async function slotHashes(dir){
 return Object.fromEntries(await Promise.all(['world-a.json','world-b.json'].map(async name=>[name,digest(await readFile(join(dir,name)))])));
}

// Controlled request clocks and independent actual disk saves. The actual
// source planner/reducer/replay are used, no fake HTTP or publisher admission.
// Same-second registration is a positive control; +61s exercises distinct
// NOW_TIME and DTlasttime. Both are required to publish successfully.
for(const delay of [0,61])test('C158.1 '+version+' controlled committed actor reads delay='+delay,{timeout:90000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c158-1-clock-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const p=policy(),{streetModule}=p;
 const checkpointStore=createReviewedHistoryCheckpointStore({directory,sourceFingerprint:'e'.repeat(64),interpreter:'controlled-multi-save',crossPeriod:true});
 const periodDiskStore=createIndependentPeriodDiskStore({directory});
 const open=()=>{const pol=policy();return createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore,periodDiskStore,verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...pol})}})};
 const store=open(),repository=createSourceReviewedMemoryWorldAdapter({initialWorld:p.createInitialWorld({worldId:'c158-1-clock-'+delay,nowSeconds:base}),streetModule});
 const initial=executeMemoryCommand({repository,streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});assert.equal(initial.ok,true);
 let proof=beginReviewedWorldHistory(initial.world),credentials=[],directoryRows=[],generation=0;
 const options=()=>({expectedGeneration:generation,careerProof:proof,ownerCredentials:credentials,ownerDirectory:directoryRows});
 async function save(world,stage){
  const old=generation>=2?{state:open().loadCommittedAccountState(),slots:await slotHashes(directory)}:null;
  console.log('C158_1_BEFORE '+JSON.stringify({version,delay,stage,generation,...describe(world)}));
  let result;
  try{result=store.save(world,options());}
  catch(error){
   let retained;
   try{const now=open().loadCommittedAccountState();retained={generation:now.generation,revision:now.world.revision,unchanged:old!==null&&now.generation===old.state.generation&&encodeMemorySnapshot(now.world)===encodeMemorySnapshot(old.state.world)&&JSON.stringify(await slotHashes(directory))===JSON.stringify(old.slots)};}
   catch(e){retained={reloadError:e.message};}
   console.log('C158_1_SAVE_REJECTED '+JSON.stringify({version,delay,stage,generation,error:error.message,retained}));
   throw error;
  }
  generation++;assert.equal(result.generation,generation);assert.equal(result.revision,world.revision);
  const loaded=open().loadCommittedAccountState();assert.equal(loaded.generation,generation);assert.equal(encodeMemorySnapshot(loaded.world),encodeMemorySnapshot(world));assert.deepEqual(loaded.ownerCredentials,credentials);assert.deepEqual(loaded.ownerDirectory,directoryRows);
  const dir=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(world));
  for(const [name,f] of files(world)){const file=join(dir,name);assert.deepEqual(await readFile(file),Buffer.from(f.bytes));assert.equal(Math.floor((await stat(file)).mtimeMs/1000),f.mtime,name);}
  console.log('C158_1_RELOADED '+JSON.stringify({version,delay,stage,generation,...describe(loaded.world),actualFilesChecked:files(world).length,credentialsAndDirectoryMatch:true}));
 }
 await save(initial.world,'initialize');
 for(let i=0;i<2;i++){
  const before=repository.read(),observedAtSeconds=base+(i===1?delay:0),sourceIp='192.0.2.'+(i+20),password='c158_pw_'+i;
  const body={expectedRevision:before.revision,ownerName:'c158owner'+i,shopName:'c158 shop '+i,icon:3,password,confirmation:password};
  const plan=planPrivateOwnerRegistration({reviewed:registrationReview,world:before,ownerCredentials:credentials,ownerDirectory:directoryRows,body,sourceIp,sourceIpToken:checkpointStore.accountAddressToken({worldId:before.worldId,streetId:before.streetId,ip:sourceIp}),observedAtSeconds,readReviewedLifecycleHeader:w=>streetModule.readReviewedLifecycleHeader(w)});
  assert.equal(plan.ok,true,JSON.stringify(plan));assert.equal(plan.command.shopId,100+i);
  const binding={worldId:before.worldId,streetId:before.streetId,shopId:plan.command.shopId,ownerName:plan.command.ownerName};
  const record=await createOwnerCredentialRecord({newSource:source.newSource,binding,password});assert.equal(await verifyOwnerCredential({record,binding,password}),true);
  const result=executeMemoryCommand({repository,streetModule,command:plan.command});assert.equal(result.ok,true,JSON.stringify(result.details));
  credentials=[...credentials,record];proof=appendReviewedWorldHistory({proof,before,command:plan.command,result,...p});
  assert.equal(result.world.shops.length,i+1);assert.equal(result.world.nowSeconds,base);
  assert.equal(result.world.shops.find(s=>s.id===binding.shopId).foundation,observedAtSeconds);
  assert.equal(result.world.period.disk.live['play.cgi'].mtime,observedAtSeconds);
  assert.equal(result.world.period.disk.live['log0.cgi'].mtime,observedAtSeconds);
  assert.equal(result.world.period.disk.live['lasttime.cgi'].mtime,base);
  await save(result.world,'register-'+i);
  const login=planPrivateOwnerLogin({reviewed:loginReview,world:result.world,ownerDirectory:directoryRows,actor:{...binding,revision:result.world.revision},client:{ip:sourceIp,userAgent:'c158 owner '+i,mobile:false}});assert.equal(login.ok,true);
  const command={kind:'owner-login',expectedRevision:result.world.revision,shopId:binding.shopId};
  const logged=executeMemoryCommand({repository,streetModule,command});assert.equal(logged.ok,true,JSON.stringify(logged.details));
  assert.equal(encodeMemorySnapshot(logged.world),encodeMemorySnapshot({...result.world,revision:result.world.revision+1}));
  directoryRows=login.ownerDirectory;proof=appendReviewedWorldHistory({proof,before:result.world,command,result:logged,...p});
  await save(logged.world,'login-'+i);
 }
 const final=open().loadCommittedAccountState();assert.equal(final.generation,5);assert.equal(final.world.shops.length,2);
 assert.deepEqual(final.ownerDirectory.map(r=>r.shopId),[100,101]);
 // No target mutations or synthetic publisher admission. Read sessions below
 // authenticate actual persisted KDF records, but do not publish a login.
 const readStreet=createStandardStreetModule({...opts,enableReviewedMarketCommerce:true,
  originalBuyFormSource:await read('core-buy-view.cgi'),originalUseSubmitSource:await read('core-item-submit.cgi'),
  originalStockViewSource:await read('core-stock.cgi'),originalMarketSurveySource:await read('core-shop-c.cgi'),
  originalItemDetailViewSource:await read('core-item-detail.cgi'),originalShowcaseViewSource:await read('core-inc-sc.cgi'),
  originalBalanceViewSource:await read('core-balance.cgi'),originalInfoViewSource:await read('core-inc-info.cgi'),
  originalWholesalePageSource:await read('pinned-street-shop-page.cgi'),originalWholesaleLocaleSource:await read('pinned-core-zh_TW.po')});
 assert.equal(typeof readStreet.describeMarketSurvey,'function');
 const world=final.world, observed=base+delay+200;
 let publisher,requestNow=observed;
 const readPolicy={...p,streetModule:readStreet};
 const readStore=createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore,periodDiskStore,verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...readPolicy})}});
 const sessions=createStableOwnerSessions({configSource:source.configSource,readSource:source.readSource,loginSource,
  readWorld:()=>publisher.read(),authenticateOwner:createCredentialOwnerAuthenticator({
   readCredentialRecord:createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>publisher.readCommittedSnapshot()}),readCredentials:r=>r.credentials}),
  readSessionToken:r=>r.token,clock:()=>observed});
 publisher=createAccountWorldPublisher({saveStore:readStore,streetModule:readStreet,historyPolicy:readPolicy,checkpointStore,
  ownerLogin:{...source,readClientContext:()=>({ip:'192.0.2.20',userAgent:'C158 controlled',mobile:false})},registration:source,
  registrationClock:()=>requestNow,passwordChange:{membershipSource,readSource:source.readSource,itemDsl:source.itemDsl,sessions},
  streetListSources:{product:await read('pinned-shop-a.cgi'),shop:await read('pinned-shop-b.cgi'),page:await read('pinned-street-shop-page.cgi'),config:source.configSource,read:source.readSource}});
 async function allHashes(dir,relative=''){
  const pairs=[];
  for(const e of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
   const file=join(dir,e.name),rel=relative+e.name;
   if(e.isDirectory())pairs.push(...await allHashes(file,rel+'/'));
   else {assert.ok(e.isFile(),rel);pairs.push([rel,digest(await readFile(file)),(await stat(file)).mtimeMs]);}
  }
  return pairs;
 }
 const beforeHashes=await allHashes(directory),beforeStatus=publisher.status();
 await assert.rejects(sessions.issue({credentials:{ownerName:'c158owner1',password:'c158_pw_0'}}),/login denied/);
 const requests=await Promise.all([0,1].map(i=>sessions.issue({credentials:{ownerName:'c158owner'+i,password:'c158_pw_'+i}})));
 const filters={productPage:0,shopPage:0,tp:0,itn:0,ds:0,senditem:0},surveyFilters={itn:0,page:0,senditem:0,tp:0};
 const publicMarket=d=>d.marketOffers.map(o=>[o.itemId,o.marketStock,o.shelf,o.price]);
 const dtos=[];
 // The original fresh admin initialization writes an empty wholesale CSV.
 // No Turn, discard or purchase has occurred in this committed world.
 assert.equal(world.market.originalWholesaleCsv,'');
 assert.ok(world.market.wholesale.every(n=>n===0));
 const expectedMarketIds=readStreet.marketBuyRegistry.entries.filter(e=>world.market.wholesale[e.wholesaleIndex]>0).map(e=>e.itemId);
 for(const [i,request] of requests.entries()){
  const own=world.shops[i],other=world.shops[1-i];
  // Untrusted extra fields cannot select the other actor or clock.
  const dto=publisher.readOwnerCommerce({request:{...request,shopId:other.id,ownerId:other.id,observedAtSeconds:1}});
  assert.equal(dto.ok,true);assert.equal(dto.shop.id,own.id);assert.equal(dto.shop.ownerName,own.name);assert.equal(dto.warehouse.shopId,own.id);
  assert.equal(dto.revision,world.revision);assert.equal(dto.nowSeconds,base);assert.equal(dto.observedAtSeconds,observed);
  assert.equal(dto.shop.money,own.money);assert.equal(dto.shop.time,own.time);assert.equal(dto.mutationsReviewed,false);
  assert.equal(dto.warehouse.source,'r4-frozen-owner-warehouse.v1');
  assert.equal(dto.warehouse.marketItems.length,79);
  assert.ok(dto.warehouse.marketItems.every(r=>r.count===own.item[r.itemId-1]));
  assert.deepEqual(dto.marketOffers.map(o=>o.itemId),expectedMarketIds);assert.ok(dto.useOffers.length>0);
  const giftOffer=dto.useOffers.find(o=>o.itemId===79&&o.useId===0);
  assert.equal(giftOffer.owned,own.item[78]);assert.equal(giftOffer.materialRoutes[0].owned,own.item[78]);
  for(const offer of dto.marketOffers){
   const entry=readStreet.marketBuyRegistry.describe(offer.itemId);
   assert.equal(offer.owned,own.item[entry.shopIndex]);assert.equal(offer.marketStock,world.market.wholesale[entry.wholesaleIndex]);assert.equal(offer.canBuy,false);
  }
  for(const offer of dto.useOffers)assert.equal(offer.canUse,false);
  for(const key of ['ownerCredentials','ownerDirectory','careerProof','disk','password'])assert.equal(Object.hasOwn(dto,key),false);
  const lists=publisher.readStreetLists({request,filters});assert.equal(lists.ok,true);assert.equal(lists.revision,world.revision);
  assert.equal(lists.peerPurchaseAvailable,false);assert.deepEqual(lists.products.shopOptions.map(o=>o.id),[other.id]);
  assert.deepEqual(lists.shops.groups.map(g=>g.shopId),world.shops.map(s=>s.id));
  assert.ok(lists.products.rows.every(r=>r.buy===null));assert.ok(lists.shops.groups.every(g=>g.rows.every(r=>r.buy===null)));
  const survey=publisher.readMarketSurvey({request,filters:surveyFilters});assert.equal(survey.ok,true);
  assert.deepEqual(survey.survey.shopSearch.options.map(o=>o.shopId),[null,other.id]);
  dtos.push(dto);
 }
 assert.deepEqual(publicMarket(dtos[0]),publicMarket(dtos[1]));
 // Boundary clocks: no clock, before world time, before later shop foundation.
 for(const badClock of [undefined,base-1,...(delay?[base+delay-1]:[])]){
  requestNow=badClock;assert.equal(publisher.readOwnerCommerce({request:requests[1]}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 }
 requestNow=observed+61;
 assert.equal(publisher.readOwnerCommerce({request:requests[0]}).observedAtSeconds,observed+61);
 assert.equal(publisher.readOwnerCommerce({request:requests[0]}).nowSeconds,base);
 for(const request of [{token:'0'.repeat(64)},{token:null}]){
  assert.equal(publisher.readOwnerCommerce({request}).code,'OWNER_SESSION_DENIED');
  assert.equal(publisher.readStreetLists({request,filters}).code,'OWNER_SESSION_DENIED');
  assert.equal(publisher.readMarketSurvey({request,filters:surveyFilters}).code,'OWNER_SESSION_DENIED');
 }
 assert.equal(publisher.readStreetLists({request:{token:null},guest:true,filters}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 assert.equal(publisher.readMarketSurvey({request:{token:null},guest:true,filters:surveyFilters}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 assert.equal(sessions.revoke(requests[0]),true);
 assert.equal(publisher.readOwnerCommerce({request:requests[0]}).code,'OWNER_SESSION_DENIED');
 assert.equal(publisher.readOwnerCommerce({request:requests[1]}).shop.id,101);
 assert.deepEqual(publisher.status(),beforeStatus);assert.deepEqual(await allHashes(directory),beforeHashes);
 assert.equal(encodeMemorySnapshot(open().loadCommittedAccountState().world),encodeMemorySnapshot(world));
 console.log('C158_1_COMMITTED_READ '+JSON.stringify({delay,revision:world.revision,generation,actors:dtos.map(d=>d.shop.id),marketRows:dtos[0].marketOffers.length,useRows:dtos.map(d=>d.useOffers.length),dtLasttime:base,requestNow:observed,allFilesUnchanged:beforeHashes.length,controlledSession:true,formalLogin:false,http:false}));
 // Separate uncommitted differential. Reverse actor order to catch index-based
 // selection; give distinct private stock. Never save this detached object.
 const detached=structuredClone(world);
 detached.shops[0].item[78]=2;detached.shops[1].item[78]=5;
 detached.shops[0].item[0]=1;detached.shops[1].item[0]=3;
 detached.shops.reverse();
 // Explicit detached nonzero wholesale fixture, using the reviewed sparse
 // wire writer. Never persist it or treat it as an actual player purchase.
 const entry=readStreet.marketBuyRegistry.describe(1),wholesale=[...detached.market.wholesale];
 wholesale[entry.wholesaleIndex]=3;
 detached.market=readStreet.marketBuy.writeMarket({market:detached.market,wholesale,wholesaleIndex:entry.wholesaleIndex});
 const wire=JSON.stringify(detached);
 const scope0={ownerId:100,observedAtSeconds:observed},scope1={ownerId:101,observedAtSeconds:observed};
 const q0=readStreet.quoteMarketOffer(detached,1,scope0),q1=readStreet.quoteMarketOffer(detached,1,scope1);
 assert.deepEqual([q0.owned,q1.owned],[1,3]);assert.equal(q0.marketStock,3);assert.equal(q1.marketStock,3);assert.ok(q0.price>0);assert.equal(q0.price,q1.price);
 assert.equal(q0.canBuy,false);assert.equal(q1.canBuy,false);
 const market0=readStreet.listMarketOffers(detached,scope0),market1=readStreet.listMarketOffers(detached,scope1);
 assert.deepEqual(market0.map(o=>o.itemId),[1]);assert.deepEqual(publicMarket({marketOffers:market0}),publicMarket({marketOffers:market1}));
 assert.deepEqual([market0[0].owned,market1[0].owned],[1,3]);
 assert.deepEqual([readStreet.describeWarehouse(detached,{ownerId:100}).marketItems.find(r=>r.itemId===1).count,readStreet.describeWarehouse(detached,{ownerId:101}).marketItems.find(r=>r.itemId===1).count],[1,3]);
 const gift=scope=>readStreet.listUseOffers(detached,scope).find(o=>o.itemId===79&&o.useId===0);
 assert.deepEqual([gift(scope0).owned,gift(scope1).owned],[2,5]);
 assert.deepEqual([gift(scope0).materialRoutes[0].owned,gift(scope1).materialRoutes[0].owned],[2,5]);
 assert.equal(gift(scope0).canUse,false);assert.equal(gift(scope1).canUse,false);
 assert.deepEqual(readStreet.listMarketOffers(detached),[]);assert.deepEqual(readStreet.listUseOffers(detached,{ownerId:999,observedAtSeconds:observed}),[]);
 assert.throws(()=>readStreet.quoteMarketOffer(detached,1,{ownerId:101}),/trusted request clock/);
 assert.throws(()=>readStreet.listUseOffers(detached,{ownerId:101}),/trusted request clock/);
 assert.equal(JSON.stringify(detached),wire);assert.deepEqual(await allHashes(directory),beforeHashes);
 console.log('C158_1_DETACHED_READ '+JSON.stringify({delay,actorOrder:detached.shops.map(s=>s.id),item1:[q0.owned,q1.owned],gift:[2,5],marketStock:q0.marketStock,price:q0.price,unchanged:true,committed:false}));
 console.log('C158_1_PASS '+JSON.stringify({version,delay,generation,dtLasttime:base,actorIds:[100,101],controlled:true,formalMultiStoreAdmission:false,http:false}));
});
