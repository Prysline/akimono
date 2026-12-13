import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {mkdtemp,rm,readFile,readdir,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const root=resolve(process.env.C165_TARGET);
const pins={
  "modern/src/r4-platform-registration-binding.mjs": "67c229bd5f92703d42cab3f9d8a9c6979f806f0f",
  "modern/src/game-core-contract.mjs": "980bb83fade3e5700e915ac2ccd950477244e304",
  "modern/src/standard-street-module.mjs": "1b51ffe673805cd69019b9beea06cef3adbec97f",
  "modern/src/original-r4-account-registration-command.mjs": "795ba84f878b09926678021fa1a342e8a0122907",
  "modern/src/original-r4-account-password-command.mjs": "fbf1ab4c28ee2b1d2fb4f0efd00c13f97104be78",
  "modern/src/original-r4-owner-login.mjs": "481e1f4741505bf73fc5bb4cfcd3337d9c388c7a",
  "modern/src/r4-account-world-publisher.mjs": "b3aae573a8c34438707bb0641c74e842473221fc",
  "modern/src/r4-account-http.mjs": "31bab545eb8731cfcac4478c788d626a37caa97f",
  "modern/src/r4-stable-owner-sessions.mjs": "2e94fae6c8482f5e4a0805a8aa951a0bc47c323f",
  "modern/src/r4-owner-credential-record.mjs": "1522f41196f3ce923e1abc1504b44963468f9352",
  "modern/src/local-world-save-store.mjs": "0729183190674412c28c2848b38d4f03adee88cd",
  "modern/src/reviewed-world-time-history.mjs": "a08616cc7d10604ca3638bc809cb52697ef346e8",
  "modern/src/reviewed-history-checkpoint-store.mjs": "9ac8c4cadc840b62ba49bfdf41769cc72790d42e",
  "modern/src/r4-independent-period-disk-store.mjs": "623ceb9b905c1cab2c496e8f9d029c082926248b",
  "modern/src/original-r4-independent-world-disk.mjs": "5a3c76ee08c58cea5335a80c18902d31113fc30c",
  "modern/src/original-period-world-seed.mjs": "0fa17185d67894b35218c2c6e632ee54021c906e",
  "modern/src/reviewed-ordinary-command-policy.mjs": "9134b6d64cbc72ad05cead3188fef3000ff417e2",
  "modern/tests/support/r4-source-inputs.mjs": "58e5ddb21716bb6a88ad672b9a393fdc529ad946",
  "modern/tests/original-perl/pinned-membership-user.cgi": "8e817c535d4cd17e68d65f0e2f67846a344b5094",
  "modern/tests/original-perl/pinned-login.cgi": "1e5963c52a4ca82d75922b5a1ca3b3db14fef436",
  "modern/tests/original-perl/pinned-ip.cgi": "2624e31edd1966c9535b9dd43dbce003d8ffa9a7",
  "modern/tests/original-perl/core-main.cgi": "f4c899ad28eb9a38445a60d3b050048f0a40528b",
  "modern/tests/original-perl/core-name.cgi": "ae3b3a862fc78b8775795ed88d5d1911861b3d80",
  "_config.cgi": "87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0",
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "custom/inc-rebel-data.cgi": "923634e58a05beca9ab004515fc7669d53a1ba3a"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C165_PINS '+JSON.stringify(pins));
const load=path=>import(pathToFileURL(join(root,'modern',path)).href);
const {createStandardStreetModule}=await load('src/standard-street-module.mjs');
const {createPeriodMemoryWorld,createSourceReviewedMemoryWorldAdapter,executeMemoryCommand,encodeMemorySnapshot}=await load('src/game-core-contract.mjs');
const {reviewOriginalPeriodBootstrap,createOriginalPeriodSeed}=await load('src/original-period-world-seed.mjs');
const {beginReviewedWorldHistory,verifyReviewedWorldHistory}=await load('src/reviewed-world-time-history.mjs');
const {createReviewedHistoryCheckpointStore}=await load('src/reviewed-history-checkpoint-store.mjs');
const {isReviewedOrdinaryCommand}=await load('src/reviewed-ordinary-command-policy.mjs');
const {createLocalWorldSaveStore}=await load('src/local-world-save-store.mjs');
const {createIndependentPeriodDiskStore,independentPeriodDiskDigest,PERIOD_DISK_DIRECTORY}=await load('src/r4-independent-period-disk-store.mjs');
const {createCommittedOwnerCredentialReader,createCredentialOwnerAuthenticator}=await load('src/r4-owner-credential-record.mjs');
const {loadNormalCommerceAuditSources}=await load('tests/support/r4-source-inputs.mjs');
const {normalizeLocalSourceText}=await load('src/local-source-text.mjs');
const {createStableOwnerSessions}=await load('src/r4-stable-owner-sessions.mjs');
const {createAccountWorldPublisher}=await load('src/r4-account-world-publisher.mjs');
const {createAccountHttpHandler}=await load('src/r4-account-http.mjs');
const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
const read=async path=>normalizeLocalSourceText(await readFile(join(root,'modern/tests/original-perl',path),'utf8'));
const membershipSource=await read('pinned-membership-user.cgi'),loginSource=await read('pinned-login.cgi'),ipSource=await read('pinned-ip.cgi'),mainSource=await read('core-main.cgi'),nameSource=await read('core-name.cgi');
const opts={...sources,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,originalMembershipSource:membershipSource,originalLoginSource:loginSource,originalIpSource:ipSource,originalLoginMainSource:mainSource,originalNameSource:nameSource};
const source={mainSource,configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,compilerSource:sources.originalCompilerSource,detailSource:sources.originalDetailSource,customSource:sources.originalCustomSource,newSource:sources.originalNewSource,loginSource,ipSource,membershipSource,nameSource};
const base=1000000,worldId='31313131-3131-4131-8131-313131313131';
function policy(){
 const streetModule=createStandardStreetModule(opts);
 const reviewed=reviewOriginalPeriodBootstrap({periodSource:sources.originalPeriodSource,adminSource:sources.originalAdminInitSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,reviewedB41:streetModule.reviewedB41});
 return {streetModule,createInitialWorld:({worldId,nowSeconds})=>createPeriodMemoryWorld({worldId,streetId:streetModule.id,nowSeconds,period:createOriginalPeriodSeed(reviewed)}),isOrdinaryCommand:c=>isReviewedOrdinaryCommand(c,streetModule),verifyOrdinaryDraws:(_world,c)=>!Object.hasOwn(c,'randomDraws')};
}
async function fingerprint(dir,prefix=''){
 const result={};
 for(const d of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const path=join(dir,d.name),key=prefix+d.name;
  if(d.isDirectory())Object.assign(result,await fingerprint(path,key+'/'));
  else{assert.ok(d.isFile());result[key]=[createHash('sha256').update(await readFile(path)).digest('hex'),(await stat(path)).mtimeMs];}
 }
 return result;
}
// An isolated two-owner world using the reviewed managed admission port.
// This is not E's actual master-account admission and does not widen HTTP.
test('C165 D170 controlled lifecycle: default gate, two separate owners, HTTP identity and durable restart',{timeout:180000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c165-managed-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const admin={},operatingStreetId='street-alpha',settingsVersionId='standard-street-source-v1';
 const phases=[];let observed=base,publisher,sessions,handler,store;
 function assemble(enabled){
  const p=policy(),checkpointStore=createReviewedHistoryCheckpointStore({directory,sourceFingerprint:'c'.repeat(64),interpreter:'controlled-c165-lifecycle',crossPeriod:true});
  store=createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore,periodDiskStore:createIndependentPeriodDiskStore({directory}),verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...p})}});
  sessions=createStableOwnerSessions({configSource:source.configSource,readSource:source.readSource,loginSource,readWorld:()=>publisher.read(),authenticateOwner:createCredentialOwnerAuthenticator({readCredentialRecord:createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>publisher.readCommittedSnapshot()}),readCredentials:r=>r.credentials}),readSessionToken:r=>r.token,publishAuthenticatedLogin:ticket=>publisher.publishAuthenticatedLogin(ticket),clock:()=>observed});
  return {p,checkpointStore,build:()=>createAccountWorldPublisher({saveStore:store,streetModule:p.streetModule,historyPolicy:p,checkpointStore,ownerLogin:{...source,readClientContext:r=>r.client},registration:source,registrationClock:()=>observed,...(enabled?{enableReviewedMultiOwnerLifecycle:true}:{}),passwordChange:{membershipSource,readSource:source.readSource,itemDsl:source.itemDsl,sessions},platformRegistration:{operatingStreetId,settingsVersionId,authorizeIntent:({context})=>context===admin}})};
 }
 const first=assemble(false),repository=createSourceReviewedMemoryWorldAdapter({initialWorld:first.p.createInitialWorld({worldId,nowSeconds:base}),streetModule:first.p.streetModule});
 const initial=executeMemoryCommand({repository,streetModule:first.p.streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});
 assert.equal(initial.ok,true);
 store.save(initial.world,{expectedGeneration:0,careerProof:beginReviewedWorldHistory(initial.world),ownerCredentials:[],ownerDirectory:[]});
 publisher=first.build();
 async function snapshot(label){
  const saved=store.loadCommittedAccountState();
  assert.equal(saved.world.revision,publisher.status().revision);assert.equal(saved.generation,publisher.status().generation);
  assert.equal(encodeMemorySnapshot(saved.world),encodeMemorySnapshot(publisher.read()));
  const disk=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(saved.world));
  for(const [name,f] of Object.entries(saved.world.period.disk.live)){
   assert.deepEqual(await readFile(join(disk,name)),Buffer.from(f.bytes),name);
   assert.equal(Math.floor((await stat(join(disk,name))).mtimeMs/1000),f.mtime,name);
  }
  phases.push({label,generation:saved.generation,revision:saved.world.revision,owners:saved.world.shops.map(s=>({id:s.id,foundation:s.foundation,lastlogin:s.lastlogin})),dtLasttime:saved.world.nowSeconds,playMtime:saved.world.period.disk.live['play.cgi'].mtime});
  return saved;
 }
 const names=['amberowner','cedarowner'],passwords=['amber_pw','cedar_pw'];
 const args=i=>({context:admin,intent:{operatingStreetId,settingsVersionId,accountId:'account-c165-'+i,worldId,ruleModuleId:'standard-street',operationId:'31313131-3131-4131-8131-31313131313'+i},request:{client:{ip:'192.0.2.'+(40+i),userAgent:'C165 fixture '+i,mobile:false}},body:{expectedRevision:publisher.status().revision,ownerName:names[i],shopName:i?'Cedar shop':'Amber shop',icon:i?25:3,password:passwords[i],confirmation:passwords[i]}});
 const a=args(0),ra=await publisher.registerPlatformOwner(a);
 assert.equal(ra.ok,true,JSON.stringify(ra));assert.equal(ra.receipt.shopId,100);assert.equal(ra.receipt.reloadVerified,true);
 const one=await snapshot('first-default-admission');observed=base+83;
 const b=args(1),beforeDefault=await fingerprint(directory);
 const refused=await publisher.registerPlatformOwner(b);
 assert.equal(refused.code,'REGISTRATION_CAPACITY_NOT_REVIEWED');assert.deepEqual(await fingerprint(directory),beforeDefault);
 publisher=assemble(true).build();
 const beforeScope=await fingerprint(directory);
 assert.equal((await publisher.registerPlatformOwner({...b,intent:{...b.intent,operatingStreetId:'street-other'}})).code,'PLATFORM_REGISTRATION_DENIED');
 assert.equal((await publisher.registerPlatformOwner({...b,intent:{...b.intent,settingsVersionId:'other-version'}})).code,'PLATFORM_REGISTRATION_DENIED');
 assert.deepEqual(await fingerprint(directory),beforeScope);
 const rb=await publisher.registerPlatformOwner(b);
 assert.equal(rb.ok,true,JSON.stringify(rb));assert.equal(rb.receipt.shopId,101);assert.equal(rb.receipt.reloadVerified,true);
 const two=await snapshot('second-opt-in-admission');
 assert.equal(two.generation,one.generation+1);assert.equal(two.world.revision,one.world.revision+1);
 assert.equal(two.world.shops[1].foundation,observed);assert.equal(two.world.nowSeconds,base);
 assert.deepEqual(two.ownerCredentials[0],one.ownerCredentials[0]);
 const idempotentBefore=await fingerprint(directory);
 assert.deepEqual(await publisher.registerPlatformOwner(b),{ok:true,code:'PLATFORM_REGISTRATION_ALREADY_COMMITTED',receipt:rb.receipt});
 assert.deepEqual(await fingerprint(directory),idempotentBefore);
 assert.deepEqual(publisher.inspectPlatformRegistration(a),ra.receipt);
 const server=http.createServer((req,res)=>handler(req,res));server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
 const origin='http://127.0.0.1:'+server.address().port;
 const cookies=['',''];
 function connect(enabled){publisher=assemble(enabled).build();handler=createAccountHttpHandler({publisher,sessions,origin});}
 async function call(i,path,body){
  const response=await fetch(origin+'/api/account/'+path,{method:body===undefined?'GET':'POST',headers:{'user-agent':'C165 browser '+i,...(cookies[i]?{cookie:cookies[i]}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const issued=response.headers.get('set-cookie');if(issued)cookies[i]=issued.includes('Max-Age=0')?'':issued.split(';')[0];
  assert.equal(response.headers.get('cache-control'),'no-store');
  return {status:response.status,json:await response.json()};
 }
 const login=(i,password=passwords[i])=>call(i,'login',{ownerName:names[i],password});
 observed=base+160;connect(false);
 const closedBefore=await fingerprint(directory);
 const closed=await login(1);assert.equal(closed.status,401);assert.equal(cookies[1],'');assert.deepEqual(await fingerprint(directory),closedBefore);
 connect(true);
 // Reverse login order exercises distinct ownership rather than first-owner shortcut.
 for(const i of [1,0]){
  const answer=await login(i);assert.equal(answer.status,200,JSON.stringify(answer.json));assert.ok(cookies[i]);
  const read=await call(i,'commerce');assert.equal(read.status,200);assert.equal(read.json.shop.id,100+i);assert.equal(read.json.mutationsReviewed,false);
 }
 const logged=await snapshot('reverse-login');
 assert.equal(logged.generation,two.generation+2);assert.equal(logged.world.revision,two.world.revision+2);
 assert.deepEqual(logged.world.shops,two.world.shops);
 const prior=await fingerprint(directory);
 const change={expectedRevision:logged.world.revision,password:'amber_next',confirmation:'amber_next'};
 assert.equal((await call(0,'password',{...change,expectedRevision:change.expectedRevision-1})).status,409);
 assert.deepEqual(await fingerprint(directory),prior);
 observed=base+221;
 const oldCookie=cookies[0],changed=await call(0,'password',change);
 assert.equal(changed.status,200,JSON.stringify(changed.json));assert.equal(cookies[0],'');
 const saved=await snapshot('password-change');
 assert.equal(saved.generation,logged.generation+1);assert.equal(saved.world.revision,logged.world.revision+1);
 assert.deepEqual(saved.world.shops,logged.world.shops.map(s=>s.id===100?{...s,lastlogin:observed}:s));
 assert.deepEqual(saved.ownerCredentials[1],logged.ownerCredentials[1]);assert.deepEqual(saved.ownerDirectory,logged.ownerDirectory);
 assert.notEqual(saved.ownerCredentials[0].hash,logged.ownerCredentials[0].hash);
 assert.deepEqual(saved.ownerCredentials[0].platformBinding,logged.ownerCredentials[0].platformBinding);
 assert.equal(saved.world.period.disk.live['play.cgi'].mtime,observed);assert.deepEqual(saved.world.period.disk.live['lasttime.cgi'],logged.world.period.disk.live['lasttime.cgi']);
 assert.deepEqual(saved.world.period.disk.backup,logged.world.period.disk.backup);
 cookies[0]=oldCookie;assert.equal((await call(0,'commerce')).status,401);cookies[0]='';
 assert.equal((await call(1,'commerce')).json.shop.id,101);
 assert.equal((await login(0)).status,401);
 connect(true);assert.equal(encodeMemorySnapshot(publisher.read()),encodeMemorySnapshot(saved.world));
 assert.deepEqual(publisher.inspectPlatformRegistration(a),ra.receipt);assert.deepEqual(publisher.inspectPlatformRegistration(b),rb.receipt);
 assert.equal((await call(1,'commerce')).status,401);cookies[1]='';
 assert.equal((await login(0,'amber_next')).status,200);assert.equal((await call(0,'commerce')).json.shop.id,100);
 assert.equal((await login(1)).status,200);assert.equal((await call(1,'commerce')).json.shop.id,101);
 const final=await snapshot('restart-login');assert.equal(final.world.shops.length,2);assert.equal(final.generation,saved.generation+2);
 console.log('C165_LIFECYCLE '+JSON.stringify({phases,defaultAdmissionDenied:true,defaultMultiLoginDenied:true,wrongScopeDenied:true,idempotentReceipt:true,staleCasDenied:true,revokedOwnerOnly:true,restart:true,managedFixture:true,formalMasterAccount:false,formalPlayerAcceptance:false}));
});
