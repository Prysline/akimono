import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,stat,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const root=resolve(process.env.C163_TARGET),version='D167';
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
  "modern/src/r4-account-world-publisher.mjs": "5e44d67e500af810492feac101c30b860780ff87",
  "modern/src/r4-stable-owner-sessions.mjs": "2e94fae6c8482f5e4a0805a8aa951a0bc47c323f",
  "modern/src/original-r4-owner-read-scope.mjs": "f76fd0ce27f8cad11b7906ca8c82116df21922fe",
  "modern/src/reviewed-history-checkpoint-store.mjs": "9ac8c4cadc840b62ba49bfdf41769cc72790d42e",
  "modern/tests/original-perl/pinned-core-zh_TW.po": "a512f6887cee214e66828769a382ad2b18bcd5b3",
  "modern/tests/original-perl/inc-makeitem.cgi": "1da8cce1e76ad6159325a37faec68efaa82c7f69",
  "modern/src/b-account-army-read.mjs": "973be01f756d570cfa7c7531c40301f4b66d6d7c",
  "modern/src/original-r4-army-view.mjs": "f857e072c7a4e63b910eb60319672616a47680b8",
  "modern/src/original-r4-army-files.mjs": "c04fd7806b44ab8dfb802874558d7715022abe09",
  "modern/src/original-r4-period-play-file.mjs": "4397fdc24b488b18fbd87535fce256325e4a728c",
  "modern/src/original-r4-town-files.mjs": "b1b902e6e0bc94a278a92dfcd546f215ec4e19d6",
  "modern/tests/original-perl/pinned-army-view.cgi": "ed89b1213ec236eb224dac048314be4073c30566",
  "modern/tests/original-perl/pinned-army.cgi": "cd29bcbfe52bac84794c4c79426bd559d7616d85",
  "modern/tests/original-perl/calc.cgi": "586354a9a300e26d0e12a4efa512fa25760e3197",
  "modern/tests/original-perl/inc-turn.cgi": "b8a4980275f475a952846a8d6072fad45f8dff50",
  "modern/tests/original-perl/write.cgi": "203f33b37511e838800a45b84183af98fcf46e4c",
  "modern/tests/original-perl/inc-func.cgi": "e7a8add7b0291901e71fe797783b664dff1568a0",
  "modern/tests/original-perl/core-detail.cgi": "9a83d26fb29edee4032958f1e6de837a250f3384",
  "modern/tests/original-perl/pinned-custom.cgi": "93d7f77df648df0c46e5dca4763afd3d2c48654b",
  "modern/tests/original-perl/original-r4-army-view-probe.pl": "d43c164f8d9af866cc4775c31cbc365bb73aec8e",
  "_config.cgi": "87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C163_PINS '+JSON.stringify(pins));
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
for(const delay of [0,61])test('C163 '+version+' committed independent absent-army reads delay='+delay,{timeout:90000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c163-army-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const p=policy(),{streetModule}=p;
 const checkpointStore=createReviewedHistoryCheckpointStore({directory,sourceFingerprint:'e'.repeat(64),interpreter:'controlled-multi-save',crossPeriod:true});
 const periodDiskStore=createIndependentPeriodDiskStore({directory});
 const open=()=>{const pol=policy();return createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore,periodDiskStore,verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...pol})}})};
 const store=open(),repository=createSourceReviewedMemoryWorldAdapter({initialWorld:p.createInitialWorld({worldId:'c163-army-'+delay,nowSeconds:base}),streetModule});
 const initial=executeMemoryCommand({repository,streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});assert.equal(initial.ok,true);
 let proof=beginReviewedWorldHistory(initial.world),credentials=[],directoryRows=[],generation=0;
 const options=()=>({expectedGeneration:generation,careerProof:proof,ownerCredentials:credentials,ownerDirectory:directoryRows});
 async function save(world,stage){
  const old=generation>=2?{state:open().loadCommittedAccountState(),slots:await slotHashes(directory)}:null;
  console.log('C163_BEFORE '+JSON.stringify({version,delay,stage,generation,...describe(world)}));
  let result;
  try{result=store.save(world,options());}
  catch(error){
   let retained;
   try{const now=open().loadCommittedAccountState();retained={generation:now.generation,revision:now.world.revision,unchanged:old!==null&&now.generation===old.state.generation&&encodeMemorySnapshot(now.world)===encodeMemorySnapshot(old.state.world)&&JSON.stringify(await slotHashes(directory))===JSON.stringify(old.slots)};}
   catch(e){retained={reloadError:e.message};}
   console.log('C163_SAVE_REJECTED '+JSON.stringify({version,delay,stage,generation,error:error.message,retained}));
   throw error;
  }
  generation++;assert.equal(result.generation,generation);assert.equal(result.revision,world.revision);
  const loaded=open().loadCommittedAccountState();assert.equal(loaded.generation,generation);assert.equal(encodeMemorySnapshot(loaded.world),encodeMemorySnapshot(world));assert.deepEqual(loaded.ownerCredentials,credentials);assert.deepEqual(loaded.ownerDirectory,directoryRows);
  const dir=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(world));
  for(const [name,f] of files(world)){const file=join(dir,name);assert.deepEqual(await readFile(file),Buffer.from(f.bytes));assert.equal(Math.floor((await stat(file)).mtimeMs/1000),f.mtime,name);}
  console.log('C163_RELOADED '+JSON.stringify({version,delay,stage,generation,...describe(loaded.world),actualFilesChecked:files(world).length,credentialsAndDirectoryMatch:true}));
 }
 await save(initial.world,'initialize');
 for(let i=0;i<2;i++){
  const before=repository.read(),observedAtSeconds=base+(i===1?delay:0),sourceIp='192.0.2.'+(i+20),password='c163_pw_'+i;
  const body={expectedRevision:before.revision,ownerName:'c163owner'+i,shopName:'c163 shop '+i,icon:3,password,confirmation:password};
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
  const login=planPrivateOwnerLogin({reviewed:loginReview,world:result.world,ownerDirectory:directoryRows,actor:{...binding,revision:result.world.revision},client:{ip:sourceIp,userAgent:'c163 owner '+i,mobile:false}});assert.equal(login.ok,true);
  const command={kind:'owner-login',expectedRevision:result.world.revision,shopId:binding.shopId};
  const logged=executeMemoryCommand({repository,streetModule,command});assert.equal(logged.ok,true,JSON.stringify(logged.details));
  assert.equal(encodeMemorySnapshot(logged.world),encodeMemorySnapshot({...result.world,revision:result.world.revision+1}));
  directoryRows=login.ownerDirectory;proof=appendReviewedWorldHistory({proof,before:result.world,command,result:logged,...p});
  await save(logged.world,'login-'+i);
 }
 const final=open().loadCommittedAccountState();assert.equal(final.generation,5);assert.equal(final.world.shops.length,2);
 assert.deepEqual(final.ownerDirectory.map(r=>r.shopId),[100,101]);
 // Authenticate the actual persisted KDF records, without formal multi-login publication.
 const world=final.world,observed=base+delay+200;
 assert.deepEqual(Object.keys(world.period.disk.live).sort(),['guild.cgi','guildbal.cgi','lasttime.cgi','log0.cgi','log1.cgi','log2.cgi','play.cgi']);
 const armySources={view:await read('pinned-army-view.cgi'),army:await read('pinned-army.cgi'),
  calc:await read('calc.cgi'),config:source.configSource,turn:await read('inc-turn.cgi'),
  write:source.writeSource,read:source.readSource,detail:source.detailSource,custom:source.customSource};
 let publisher,requestNow=observed;
 const sessions=createStableOwnerSessions({configSource:source.configSource,readSource:source.readSource,loginSource,
  readWorld:()=>publisher.read(),authenticateOwner:createCredentialOwnerAuthenticator({
   readCredentialRecord:createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>publisher.readCommittedSnapshot()}),readCredentials:r=>r.credentials}),
  readSessionToken:r=>r.token,clock:()=>observed});
 publisher=createAccountWorldPublisher({saveStore:open(),streetModule,historyPolicy:p,checkpointStore,
  ownerLogin:{...source,readClientContext:()=>({ip:'192.0.2.20',userAgent:'C163 controlled army',mobile:false})},
  registration:source,registrationClock:()=>requestNow,
  passwordChange:{membershipSource,readSource:source.readSource,itemDsl:source.itemDsl,sessions},armySources});
 assert.equal(typeof publisher.readArmy,'function');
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
 await assert.rejects(sessions.issue({credentials:{ownerName:'c163owner1',password:'c163_pw_0'}}),/login denied/);
 const requests=await Promise.all([0,1].map(i=>sessions.issue({credentials:{ownerName:'c163owner'+i,password:'c163_pw_'+i}})));
 function compare(request,i,now){
  const own=world.shops[i],other=world.shops[1-i];
  const dto=publisher.readArmy({request:{...request,shopId:other.id,ownerId:other.id,observedAtSeconds:1}});
  assert.equal(dto.ok,true,JSON.stringify(dto));assert.equal(dto.code,'ARMY_FACILITY_VIEW');assert.equal(dto.scope,'stable-multi-independent-absent-army');
  assert.equal(dto.revision,world.revision);assert.equal(dto.shopId,own.id);assert.equal(dto.shopName,own.shopname);
  assert.equal(dto.armyFilePresent,false);assert.equal(dto.count,0);assert.equal(dto.riot,false);assert.equal(dto.rebellion,false);
  assert.equal(dto.dignity,own.dignity);assert.equal(dto.maximum,own.dignity*1000);assert.equal(dto.unitPrice,1000);
  assert.equal(dto.committable,false);assert.equal(dto.submissionAvailable,false);assert.equal(dto.militaryMutationAvailable,false);
  for(const k of ['armyBytes','shops','world','ownerCredentials','ownerDirectory','disk'])assert.equal(Object.hasOwn(dto,k),false,k);
  const oracle=JSON.parse(execFileSync('perl',[join(root,'modern/tests/original-perl/original-r4-army-view-probe.pl'),
   JSON.stringify({nowSeconds:now,dignity:own.dignity,money:own.money,time:own.time,army:0,rebel:false,riot:false})],{encoding:'utf8',timeout:10000}));
  assert.deepEqual(Object.fromEntries(Object.keys(oracle).map(k=>[k,dto[k]])),oracle);
  console.log('C163_ARMY_READ '+JSON.stringify({delay,shopId:own.id,revision:world.revision,requestNow:now,stockTimeSeconds:dto.stockTimeSeconds,canHire:dto.canHire,hireOptions:dto.hireOptions,canFire:dto.canFire,armyFilePresent:false,oracleMatch:true,mutationAvailable:false}));
  return dto;
 }
 const first=compare(requests[0],0,observed),second=compare(requests[1],1,observed);
 assert.equal(first.stockTimeSeconds-second.stockTimeSeconds,delay);
 for(const badClock of [undefined,base-1,...(delay?[base+delay-1]:[])]){
  requestNow=badClock;assert.equal(publisher.readArmy({request:requests[1]}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 }
 requestNow=observed+61;assert.equal(compare(requests[0],0,requestNow).stockTimeSeconds,first.stockTimeSeconds+61);
 for(const request of [{token:null},{token:'0'.repeat(64)}])assert.equal(publisher.readArmy({request}).code,'OWNER_SESSION_DENIED');
 assert.equal(sessions.revoke(requests[0]),true);assert.equal(publisher.readArmy({request:requests[0]}).code,'OWNER_SESSION_DENIED');
 assert.equal(publisher.readArmy({request:requests[1]}).shopId,101);
 // Detached negative controls for the projector's file authority boundary.
 // They are not persisted, passed to the publisher, or claimed as a committed world.
 const {reviewAccountArmy,projectAccountArmy}=await load('src/b-account-army-read.mjs');
 const review=reviewAccountArmy(armySources),actor=sessions.resolveAuthenticatedActor({request:requests[1],world:publisher.read()});
 for(const key of ['missing','extra']){
  const detached=structuredClone(world);
  if(key==='missing')delete detached.period.disk.live['guild.cgi'];
  else detached.period.disk.live['army.cgi']={bytes:'',mtime:base};
  const wire=JSON.stringify(detached);
  assert.equal(projectAccountArmy({review,world:detached,actor,observedAtSeconds:observed}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
  assert.equal(JSON.stringify(detached),wire);
 }
 const mismatch=structuredClone(world);mismatch.shops[0].money++;
 const wire=JSON.stringify(mismatch);
 assert.throws(()=>projectAccountArmy({review,world:mismatch,actor,observedAtSeconds:observed}),/trusted committed play wire/);
 assert.equal(JSON.stringify(mismatch),wire);
 assert.deepEqual(publisher.status(),beforeStatus);assert.deepEqual(await allHashes(directory),beforeHashes);
 assert.equal(encodeMemorySnapshot(open().loadCommittedAccountState().world),encodeMemorySnapshot(world));
 console.log('C163_PASS '+JSON.stringify({delay,generation,revision:world.revision,actorIds:[100,101],physicalLiveFiles:7,allFilesUnchanged:beforeHashes.length,perlOracle:true,detachedFileDenials:3,controlled:true,formalMultiStoreAdmission:false,http:false}));
});
