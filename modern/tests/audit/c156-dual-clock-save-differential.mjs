import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const root=resolve(process.env.C156_TARGET),version=process.env.C156_VERSION;
const sharedPins={
 'modern/src/game-core-contract.mjs':'980bb83fade3e5700e915ac2ccd950477244e304',
 'modern/src/original-r4-account-registration-command.mjs':'795ba84f878b09926678021fa1a342e8a0122907',
 'modern/src/original-r4-independent-world-disk.mjs':'5a3c76ee08c58cea5335a80c18902d31113fc30c',
 'modern/src/original-r4-owner-login.mjs':'481e1f4741505bf73fc5bb4cfcd3337d9c388c7a',
 'modern/src/r4-owner-credential-record.mjs':'1522f41196f3ce923e1abc1504b44963468f9352',
 'modern/src/standard-street-module.mjs':'232eff16b9c73f7ab458f5c0b825029bafd3e32c',
 'modern/tests/support/r4-source-inputs.mjs':'58e5ddb21716bb6a88ad672b9a393fdc529ad946'
};
const versions={
 D154:{'modern/src/local-world-save-store.mjs':'e94a15363a7cee7ae547ab5fa0952fe2ac1c23b2','modern/src/r4-independent-period-disk-store.mjs':'eee2b72f3e07540bef405355e022701242875d21','modern/src/reviewed-world-time-history.mjs':'9f8aa53b26d68ef4a039ac9ec04aaccf23a2e175'},
 D155:{'modern/src/local-world-save-store.mjs':'f389494f5d656f92599380244271dcb43353a4de','modern/src/r4-independent-period-disk-store.mjs':'623ceb9b905c1cab2c496e8f9d029c082926248b','modern/src/reviewed-world-time-history.mjs':'a08616cc7d10604ca3638bc809cb52697ef346e8'}
};
assert.ok(Object.hasOwn(versions,version));
for(const [path,sha] of Object.entries({...sharedPins,...versions[version]})){
 const bytes=await readFile(join(root,path));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
const load=path=>import(pathToFileURL(join(root,'modern',path)).href);
const {createStandardStreetModule}=await load('src/standard-street-module.mjs');
const {createPeriodMemoryWorld,createSourceReviewedMemoryWorldAdapter,executeMemoryCommand,encodeMemorySnapshot}=await load('src/game-core-contract.mjs');
const {reviewOriginalPeriodBootstrap,createOriginalPeriodSeed}=await load('src/original-period-world-seed.mjs');
const {beginReviewedWorldHistory,appendReviewedWorldHistory,verifyReviewedWorldHistory}=await load('src/reviewed-world-time-history.mjs');
const {createReviewedHistoryCheckpointStore}=await load('src/reviewed-history-checkpoint-store.mjs');
const {isReviewedOrdinaryCommand}=await load('src/reviewed-ordinary-command-policy.mjs');
const {createLocalWorldSaveStore}=await load('src/local-world-save-store.mjs');
const {createIndependentPeriodDiskStore,independentPeriodDiskDigest,PERIOD_DISK_DIRECTORY}=await load('src/r4-independent-period-disk-store.mjs');
const {createOwnerCredentialRecord,verifyOwnerCredential}=await load('src/r4-owner-credential-record.mjs');
const {loadNormalCommerceAuditSources}=await load('tests/support/r4-source-inputs.mjs');
const {normalizeLocalSourceText}=await load('src/local-source-text.mjs');
const {reviewOriginalRegistrationCommand,planPrivateOwnerRegistration}=await load('src/original-r4-account-registration-command.mjs');
const {reviewOriginalOwnerLogin,planPrivateOwnerLogin}=await load('src/original-r4-owner-login.mjs');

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
for(const delay of [0,61])test('C156 '+version+' controlled second registration delay='+delay,{timeout:90000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c156-clock-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const p=policy(),{streetModule}=p;
 const checkpointStore=createReviewedHistoryCheckpointStore({directory,sourceFingerprint:'e'.repeat(64),interpreter:'controlled-multi-save',crossPeriod:true});
 const periodDiskStore=createIndependentPeriodDiskStore({directory});
 const open=()=>{const pol=policy();return createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore,periodDiskStore,verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...pol})}})};
 const store=open(),repository=createSourceReviewedMemoryWorldAdapter({initialWorld:p.createInitialWorld({worldId:'c156-clock-'+delay,nowSeconds:base}),streetModule});
 const initial=executeMemoryCommand({repository,streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});assert.equal(initial.ok,true);
 let proof=beginReviewedWorldHistory(initial.world),credentials=[],directoryRows=[],generation=0;
 const options=()=>({expectedGeneration:generation,careerProof:proof,ownerCredentials:credentials,ownerDirectory:directoryRows});
 async function save(world,stage){
  const old=generation>=2?{state:open().loadCommittedAccountState(),slots:await slotHashes(directory)}:null;
  console.log('C156_BEFORE '+JSON.stringify({version,delay,stage,generation,...describe(world)}));
  let result;
  try{result=store.save(world,options());}
  catch(error){
   let retained;
   try{const now=open().loadCommittedAccountState();retained={generation:now.generation,revision:now.world.revision,unchanged:old!==null&&now.generation===old.state.generation&&encodeMemorySnapshot(now.world)===encodeMemorySnapshot(old.state.world)&&JSON.stringify(await slotHashes(directory))===JSON.stringify(old.slots)};}
   catch(e){retained={reloadError:e.message};}
   console.log('C156_SAVE_REJECTED '+JSON.stringify({version,delay,stage,generation,error:error.message,retained}));
   throw error;
  }
  generation++;assert.equal(result.generation,generation);assert.equal(result.revision,world.revision);
  const loaded=open().loadCommittedAccountState();assert.equal(loaded.generation,generation);assert.equal(encodeMemorySnapshot(loaded.world),encodeMemorySnapshot(world));assert.deepEqual(loaded.ownerCredentials,credentials);assert.deepEqual(loaded.ownerDirectory,directoryRows);
  const dir=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(world));
  for(const [name,f] of files(world)){const file=join(dir,name);assert.deepEqual(await readFile(file),Buffer.from(f.bytes));assert.equal(Math.floor((await stat(file)).mtimeMs/1000),f.mtime,name);}
  console.log('C156_RELOADED '+JSON.stringify({version,delay,stage,generation,...describe(loaded.world),actualFilesChecked:files(world).length,credentialsAndDirectoryMatch:true}));
 }
 await save(initial.world,'initialize');
 for(let i=0;i<2;i++){
  const before=repository.read(),observedAtSeconds=base+(i===1?delay:0),sourceIp='192.0.2.'+(i+20),password='c156_pw_'+i;
  const body={expectedRevision:before.revision,ownerName:'c156owner'+i,shopName:'c156 shop '+i,icon:3,password,confirmation:password};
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
  if(i===1&&version==='D155'){
   const priorSlots=await slotHashes(directory);
   const clone=structuredClone(result.world);
   assert.throws(()=>periodDiskStore.stage(clone),/verified multi-shop history required/);
   assert.throws(()=>periodDiskStore.verify(clone),/verified multi-shop history required/);
   clone.period.disk.backup['play.cgi'].mtime++;
   assert.throws(()=>store.preflight(clone,options()),/full replayed WorldState/);
   assert.deepEqual(await slotHashes(directory),priorSlots);
   assert.equal(open().loadCommittedAccountState().generation,generation);
   console.log('C156_FORGED_DENIED '+JSON.stringify({version,delay,generation,cloneStage:true,cloneVerify:true,changedBackupClock:true,slotsUnchanged:true}));
  }
  await save(result.world,'register-'+i);
  const login=planPrivateOwnerLogin({reviewed:loginReview,world:result.world,ownerDirectory:directoryRows,actor:{...binding,revision:result.world.revision},client:{ip:sourceIp,userAgent:'c156 owner '+i,mobile:false}});assert.equal(login.ok,true);
  const command={kind:'owner-login',expectedRevision:result.world.revision,shopId:binding.shopId};
  const logged=executeMemoryCommand({repository,streetModule,command});assert.equal(logged.ok,true,JSON.stringify(logged.details));
  assert.equal(encodeMemorySnapshot(logged.world),encodeMemorySnapshot({...result.world,revision:result.world.revision+1}));
  directoryRows=login.ownerDirectory;proof=appendReviewedWorldHistory({proof,before:result.world,command,result:logged,...p});
  await save(logged.world,'login-'+i);
 }
 const final=open().loadCommittedAccountState();assert.equal(final.generation,5);assert.equal(final.world.shops.length,2);
 assert.deepEqual(final.ownerDirectory.map(r=>r.shopId),[100,101]);
 console.log('C156_PASS '+JSON.stringify({version,delay,generation,dtLasttime:base,actorIds:[100,101],controlled:true,formalPublisher:false,http:false}));
});
