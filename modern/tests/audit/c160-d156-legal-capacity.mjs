import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const root=resolve(process.env.C160_TARGET),version='D156';
const pins={
  "_config.cgi": "87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0",
  "modern/src/game-core-contract.mjs": "980bb83fade3e5700e915ac2ccd950477244e304",
  "modern/src/original-r4-account-registration-command.mjs": "795ba84f878b09926678021fa1a342e8a0122907",
  "modern/src/original-r4-independent-world-disk.mjs": "5a3c76ee08c58cea5335a80c18902d31113fc30c",
  "modern/src/original-r4-owner-login.mjs": "481e1f4741505bf73fc5bb4cfcd3337d9c388c7a",
  "modern/src/r4-owner-credential-record.mjs": "1522f41196f3ce923e1abc1504b44963468f9352",
  "modern/src/standard-street-module.mjs": "232eff16b9c73f7ab458f5c0b825029bafd3e32c",
  "modern/tests/support/r4-source-inputs.mjs": "58e5ddb21716bb6a88ad672b9a393fdc529ad946",
  "modern/src/local-world-save-store.mjs": "0729183190674412c28c2848b38d4f03adee88cd",
  "modern/src/r4-independent-period-disk-store.mjs": "623ceb9b905c1cab2c496e8f9d029c082926248b",
  "modern/src/reviewed-world-time-history.mjs": "a08616cc7d10604ca3638bc809cb52697ef346e8",
  "modern/src/reviewed-history-checkpoint-store.mjs": "9ac8c4cadc840b62ba49bfdf41769cc72790d42e",
  "modern/tests/r4-account-registration-publication.test.mjs": "f59c6a874f63f8719007ebe71c2177610f16e040",
  "modern/src/original-r4-lifecycle-header.mjs": "86e7e5f370eb344c10c5265ff7b749f0b257b5f3",
  "modern/src/original-r4-registration-state.mjs": "93c8fdc05828d0c7d860e7a460e1a5d74f91779a"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C160_PINS '+JSON.stringify(pins));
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

// Independent source capacity audit. Use valid fixtures, never remove source
// forbidden-name rules. No live HTTP, second-store publisher admission,
// or wall-clock acceptance. Only selected generations are saved.
test('C160 D156 legal 49/50/51 source registration and durable replay',{timeout:480000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c160-capacity-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const p=policy(),{streetModule}=p;
 const checkpointStore=createReviewedHistoryCheckpointStore({directory,sourceFingerprint:'e'.repeat(64),interpreter:'controlled-multi-save',crossPeriod:true});
 const periodDiskStore=createIndependentPeriodDiskStore({directory});
 const open=()=>{const pol=policy();return createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore,periodDiskStore,verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...pol})}})};
 const store=open(),repository=createSourceReviewedMemoryWorldAdapter({initialWorld:p.createInitialWorld({worldId:'c160-capacity',nowSeconds:base}),streetModule});
 const initial=executeMemoryCommand({repository,streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});assert.equal(initial.ok,true);
 let proof=beginReviewedWorldHistory(initial.world),credentials=[],directoryRows=[],generation=0;
 const forbidden=source.configSource.match(/@NG_SHOP_NAME\s*=\s*qw\(([^)]+)\);/)?.[1].trim().split(/\s+/);
 assert.ok(forbidden?.includes('11')&&forbidden.includes('12'));
 assert.match(source.configSource,/\$MAX_USER\s*=\s*50;/);
 const letters='bcdefghijklmnopqrstuvwxyz';
 const suffix=i=>letters[Math.floor(i/letters.length)]+letters[i%letters.length];
 const bodyFor=(world,i)=>({expectedRevision:world.revision,ownerName:'owner'+suffix(i),shopName:'source shop '+suffix(i),icon:3,password:'pw_'+i,confirmation:'pw_'+i});
 const bodies=Array.from({length:51},(_,i)=>bodyFor(initial.world,i));
 assert.equal(new Set(bodies.map(b=>b.ownerName)).size,51);
 assert.equal(new Set(bodies.map(b=>b.shopName)).size,51);
 for(const b of bodies){
  assert.ok([...b.ownerName].length<=12&&[...b.shopName].length>=4&&[...b.shopName].length<=20);
  assert.ok(!forbidden.some(x=>b.ownerName.includes(x)||b.shopName.includes(x)),JSON.stringify(b));
  assert.match(b.password,/^[-A-Za-z0-9_]{1,12}$/);
 }
 function plan(world,i,body=bodyFor(world,i)){
  const sourceIp='192.0.2.'+(i+10);
  return planPrivateOwnerRegistration({reviewed:registrationReview,world,ownerCredentials:credentials,ownerDirectory:directoryRows,body,sourceIp,
   sourceIpToken:checkpointStore.accountAddressToken({worldId:world.worldId,streetId:world.streetId,ip:sourceIp}),observedAtSeconds:base+i*61,readReviewedLifecycleHeader:w=>streetModule.readReviewedLifecycleHeader(w)});
 }
 async function save(world,stage){
  const saved=store.save(world,{expectedGeneration:generation,careerProof:proof,ownerCredentials:credentials,ownerDirectory:directoryRows});
  generation++;assert.equal(saved.generation,generation);assert.equal(saved.revision,world.revision);
  const reloaded=open().loadCommittedAccountState();assert.equal(reloaded.generation,generation);
  assert.equal(encodeMemorySnapshot(reloaded.world),encodeMemorySnapshot(world));
  assert.deepEqual(reloaded.ownerCredentials,credentials);assert.deepEqual(reloaded.ownerDirectory,directoryRows);
  const dir=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(world));
  for(const [name,file] of files(world)){assert.deepEqual(await readFile(join(dir,name)),Buffer.from(file.bytes));assert.equal(Math.floor((await stat(join(dir,name))).mtimeMs/1000),file.mtime,name);}
  console.log('C160_RELOADED '+JSON.stringify({stage,generation,revision:world.revision,shops:world.shops.length,nextId:streetModule.readReviewedLifecycleHeader(world).nextid,dtLasttime:world.nowSeconds,physicalFiles:files(world).length,credentials:credentials.length,directoryRows:directoryRows.length}));
 }
 await save(initial.world,'initialize');
 for(let i=0;i<50;i++){
  const before=repository.read(),wire=encodeMemorySnapshot(before),header=streetModule.readReviewedLifecycleHeader(before);
  assert.equal(header.nextid,100+i);assert.equal(header.lasttime,base);
  if(i===11||i===12){
   const bad={...bodyFor(before,i),ownerName:'owner'+i,shopName:'source shop '+i};
   assert.equal(plan(before,i,bad).code,'REGISTRATION_REJECTED');
   assert.equal(encodeMemorySnapshot(repository.read()),wire);
   console.log('C160_FROZEN_NAME_REJECTED '+JSON.stringify({i,ownerName:bad.ownerName,shopName:bad.shopName,revision:before.revision}));
  }
  const body=bodyFor(before,i),planned=plan(before,i,body);
  assert.equal(planned.ok,true,JSON.stringify({i,planned,owner:body.ownerName,shop:body.shopName}));
  assert.equal(planned.command.shopId,100+i);
  const binding={worldId:before.worldId,streetId:before.streetId,shopId:100+i,ownerName:body.ownerName};
  const record=await createOwnerCredentialRecord({newSource:source.newSource,binding,password:body.password});
  assert.equal(await verifyOwnerCredential({record,binding,password:body.password}),true);
  const result=executeMemoryCommand({repository,streetModule,command:planned.command});
  assert.equal(result.ok,true,JSON.stringify({i,details:result.details}));
  assert.deepEqual(result.world.shops.slice(0,-1),before.shops);
  assert.equal(result.world.shops.length,i+1);assert.equal(result.world.nowSeconds,base);
  assert.equal(result.world.shops.at(-1).foundation,base+i*61);
  credentials=[...credentials,record];proof=appendReviewedWorldHistory({proof,before,command:planned.command,result,...p});
  if(i===0||i===1){
   await save(result.world,'register-'+i);
   const login=planPrivateOwnerLogin({reviewed:loginReview,world:result.world,ownerDirectory:directoryRows,actor:{...binding,revision:result.world.revision},client:{ip:'192.0.2.'+(i+10),userAgent:'C160 source owner '+i,mobile:false}});
   assert.equal(login.ok,true);
   const command={kind:'owner-login',expectedRevision:result.world.revision,shopId:binding.shopId};
   const logged=executeMemoryCommand({repository,streetModule,command});assert.equal(logged.ok,true);
   assert.equal(encodeMemorySnapshot(logged.world),encodeMemorySnapshot({...result.world,revision:result.world.revision+1}));
   directoryRows=login.ownerDirectory;proof=appendReviewedWorldHistory({proof,before:result.world,command,result:logged,...p});
   await save(logged.world,'login-'+i);
  }else if(i>=48){await save(result.world,'register-'+i);}
  console.log('C160_REGISTER '+JSON.stringify({i,shopId:100+i,revision:repository.read().revision,shops:i+1}));
 }
 const full=repository.read(),wire=encodeMemorySnapshot(full),slots=await slotHashes(directory);
 assert.equal(full.shops.length,50);assert.equal(streetModule.readReviewedLifecycleHeader(full).nextid,150);
 const rejection=plan(full,50);
 assert.deepEqual(rejection,{ok:false,code:'REGISTRATION_CAPACITY_FULL'});
 const body=bodyFor(full,50);
 const overflow={kind:'register-owner',expectedRevision:full.revision,shopId:150,ownerName:body.ownerName,shopName:body.shopName,icon:3,sourceIpToken:checkpointStore.accountAddressToken({worldId:full.worldId,streetId:full.streetId,ip:'192.0.2.60'}),observedAtSeconds:base+50*61};
 assert.equal(executeMemoryCommand({repository,streetModule,command:overflow}).ok,false);
 assert.equal(encodeMemorySnapshot(repository.read()),wire);assert.deepEqual(await slotHashes(directory),slots);
 const loaded=open().loadCommittedAccountState();assert.equal(loaded.generation,generation);assert.equal(encodeMemorySnapshot(loaded.world),wire);
 assert.deepEqual(loaded.ownerCredentials,credentials);assert.deepEqual(loaded.ownerDirectory,directoryRows);
 assert.equal(generation,7);assert.equal(credentials.length,50);
 console.log('C160_CAPACITY '+JSON.stringify({shops:50,revision:full.revision,generation,nextId:150,overflowDenied:true,forbiddenNameGatePreserved:true,slotsUnchanged:true,controlled:true,http:false,formalAdmission:false}));
});
