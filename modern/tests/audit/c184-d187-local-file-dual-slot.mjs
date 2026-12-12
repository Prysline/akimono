import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,readdir,symlink,lstat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStandardStreetModule} from '../src/standard-street-module.mjs';
import {createPeriodMemoryWorld,createSourceReviewedMemoryWorldAdapter,executeMemoryCommand,encodeMemorySnapshot} from '../src/game-core-contract.mjs';
import {reviewOriginalPeriodBootstrap,createOriginalPeriodSeed} from '../src/original-period-world-seed.mjs';
import {beginReviewedWorldHistory,verifyReviewedWorldHistory} from '../src/reviewed-world-time-history.mjs';
import {createReviewedHistoryCheckpointStore} from '../src/reviewed-history-checkpoint-store.mjs';
import {isReviewedOrdinaryCommand} from '../src/reviewed-ordinary-command-policy.mjs';
import {createLocalWorldSaveStore} from '../src/local-world-save-store.mjs';
import {createIndependentPeriodDiskStore,independentPeriodDiskDigest,PERIOD_DISK_DIRECTORY} from '../src/r4-independent-period-disk-store.mjs';
import {createCommittedOwnerCredentialReader,createCredentialOwnerAuthenticator} from '../src/r4-owner-credential-record.mjs';
import {createStableOwnerSessions} from '../src/r4-stable-owner-sessions.mjs';
import {createAccountWorldPublisher} from '../src/r4-account-world-publisher.mjs';
import {loadNormalCommerceAuditSources} from './support/r4-source-inputs.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';

// Independent C checks of D187 private source observation. Controlled private
// registration admission; not E admission, ordinary player or live corruption.
const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
const read=async p=>normalizeLocalSourceText(await readFile(new URL('./original-perl/'+p,import.meta.url),'utf8'));
const [membershipSource,loginSource,ipSource,mainSource,nameSource,bride,request,brideEdit,requestSubmit]=await Promise.all(['pinned-membership-user.cgi','pinned-login.cgi','pinned-ip.cgi','core-main.cgi','core-name.cgi','pinned-bride.cgi','pinned-inc-req.cgi','pinned-inc-html-bride-edit.cgi','pinned-req-s.cgi'].map(read));
const localFileSources={bride,request,brideEdit,requestSubmit};
const opts={...sources,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,originalMembershipSource:membershipSource,originalLoginSource:loginSource,originalIpSource:ipSource,originalLoginMainSource:mainSource,originalNameSource:nameSource};
const source={mainSource,configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,compilerSource:sources.originalCompilerSource,detailSource:sources.originalDetailSource,customSource:sources.originalCustomSource,newSource:sources.originalNewSource,loginSource,ipSource,membershipSource,nameSource};
const absent={'bride.cgi':{status:'absent'},'request.cgi':{status:'absent'}};
const worldId='11111111-1111-4111-8111-111111111111';
const epoch=1000000;
const isOrdinary=(streetModule)=>c=>isReviewedOrdinaryCommand(c,streetModule);
for(const scenario of ['legacy','older-empty-bride','latest-symlink-request'])test('C184 D187 independent '+scenario,async t=>{
 const fresh=scenario!=='legacy',directory=await mkdtemp(join(tmpdir(),'c184-local-files-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const streetModule=createStandardStreetModule({...opts,localFileSources:fresh?localFileSources:null});
 const otherModule=createStandardStreetModule({...opts,localFileSources:fresh?null:localFileSources});
 const reviewed=reviewOriginalPeriodBootstrap({periodSource:sources.originalPeriodSource,adminSource:sources.originalAdminInitSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,reviewedB41:streetModule.reviewedB41});
 const createInitialWorld=({worldId,nowSeconds})=>createPeriodMemoryWorld({worldId,streetId:streetModule.id,nowSeconds,period:createOriginalPeriodSeed(reviewed)});
 const historyPolicy={streetModule,createInitialWorld,isOrdinaryCommand:isOrdinary(streetModule),verifyOrdinaryDraws:(_w,c)=>!Object.hasOwn(c,'randomDraws')};
 const checkpointStore=createReviewedHistoryCheckpointStore({directory,sourceFingerprint:'a'.repeat(64),interpreter:'c184-controlled-source',crossPeriod:true});
 const openStore=()=>createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore,periodDiskStore:createIndependentPeriodDiskStore({directory}),verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...historyPolicy})}});
 const repo=createSourceReviewedMemoryWorldAdapter({initialWorld:createInitialWorld({worldId,nowSeconds:epoch}),streetModule});
 const init=executeMemoryCommand({repository:repo,streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});assert.equal(init.ok,true);
 const store=openStore();store.save(init.world,{expectedGeneration:0,careerProof:beginReviewedWorldHistory(init.world),ownerCredentials:[],ownerDirectory:[]});
 const first=store.loadCommittedSourceFileState();assert.equal(first.generation,1);
 assert.throws(()=>otherModule.validateReviewedWorldTimeState(first.world));
 let observedNow=epoch+61,publisher;
 const admin={},reader=createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>publisher.readCommittedSnapshot()});
 const sessions=createStableOwnerSessions({configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,loginSource,readWorld:()=>publisher.read(),authenticateOwner:createCredentialOwnerAuthenticator({readCredentialRecord:reader,readCredentials:r=>r.credentials}),readSessionToken:r=>r.token,publishAuthenticatedLogin:ticket=>publisher.publishAuthenticatedLogin(ticket),clock:()=>observedNow});
 const publisherOptions={streetModule,historyPolicy,checkpointStore,ownerLogin:{...source,readClientContext:r=>r.client},registration:source,registrationClock:()=>observedNow,enableReviewedMultiOwnerLifecycle:true,passwordChange:{membershipSource,readSource:sources.originalDataReadSource,itemDsl:sources.itemDsl,sessions},platformRegistration:{operatingStreetId:'street-alpha',settingsVersionId:'standard-street-source-v1',authorizeIntent:({context})=>context===admin}};
 publisher=createAccountWorldPublisher({...publisherOptions,saveStore:store});
 const args={context:admin,intent:{operatingStreetId:'street-alpha',accountId:'account-owner-0',worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',operationId:'22222222-2222-4222-8222-222222222220'},request:{client:{ip:'192.0.2.10',userAgent:'C184 controlled',mobile:false}},body:{expectedRevision:1,ownerName:'owner0',shopName:'source shop 0',icon:3,password:'pw_0',confirmation:'pw_0'}};
 const registration=await publisher.registerPlatformOwner(args);assert.equal(registration.ok,true,JSON.stringify(registration));
 const latest=store.loadCommittedSourceFileState();assert.equal(latest.generation,2);assert.equal(latest.world.revision,2);assert.equal(latest.world.shops.length,1);
 const scope={worldId,ruleModuleId:'standard-street'};
 const physical=w=>join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(w));
 assert.notEqual(physical(first.world),physical(latest.world));
 for(const row of [first,latest]){
   assert.equal(Object.hasOwn(row.world.period.disk,'streetLocalFiles'),fresh);
   if(fresh)assert.deepEqual(row.world.period.disk.streetLocalFiles,absent);
   const names=await readdir(physical(row.world));assert.ok(!names.includes('bride.cgi')&&!names.includes('request.cgi'));
 }
 const status=publisher.status();
 const fileStatus=fresh?'absent':'unknown';
 const attestation=publisher.readCommittedStreetFileScope(scope);
 for(const [key,sourceName] of [['bride','bride.cgi'],['requestFile','request.cgi']])assert.deepEqual(attestation[key],{worldId,streetId:'standard-street',revision:2,generation:2,observedAtSeconds:observedNow,sourceName,file:{status:fileStatus}});
 assert.deepEqual(publisher.status(),status);
 const bytes=()=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n))));
 const before=await bytes();
 assert.throws(()=>otherModule.validateReviewedWorldTimeState(latest.world));
 if(!fresh){
   // Even physically missing files in old mode must not be promoted to absent.
   assert.deepEqual(publisher.readCommittedStreetFileScope(scope),attestation);
   assert.deepEqual(await bytes(),before);
   t.diagnostic('C184_LOCAL_FILE '+JSON.stringify({scenario,generation:2,fileStatus,formalPlayerAcceptance:false}));return;
 }
 const old=scenario==='older-empty-bride',target=join(physical(old?first.world:latest.world),old?'bride.cgi':'request.cgi');
 if(old)await writeFile(target,'',{flag:'wx'});else await symlink('play.cgi',target);
 assert.equal((await lstat(target)).isSymbolicLink(),!old);
 const damaged=store.status();assert.equal(damaged.recoveryWarning,true);assert.equal(damaged.generation,old?2:1);
 assert.throws(()=>publisher.readCommittedStreetFileScope(scope),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.throws(()=>publisher.read(),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.throws(()=>createAccountWorldPublisher({...publisherOptions,saveStore:openStore()}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.deepEqual(await bytes(),before); // no replacement, retry, repair or re-sign
 assert.equal((await lstat(target)).isSymbolicLink(),!old);
 if(old)assert.equal((await readFile(target)).length,0);
 t.diagnostic('C184_LOCAL_FILE '+JSON.stringify({scenario,generation:2,verifiedFallbackGeneration:damaged.generation,recoveryWarning:true,liveAndReconstructedAuthorityFenced:true,bothSlotsUnchanged:true,formalPlayerAcceptance:false}));
});
