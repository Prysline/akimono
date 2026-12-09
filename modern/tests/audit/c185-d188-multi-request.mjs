import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,stat} from 'node:fs/promises';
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

// Independent C multi-owner request board, private reviewed D188 admission and clock.
// No injected assets, no live data, no public HTTP or formal player acceptance.
const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
const read=async p=>normalizeLocalSourceText(await readFile(new URL('./original-perl/'+p,import.meta.url),'utf8'));
const [membershipSource,loginSource,ipSource,mainSource,nameSource,bride,request,brideEdit,requestSubmit]=await Promise.all(['pinned-membership-user.cgi','pinned-login.cgi','pinned-ip.cgi','core-main.cgi','core-name.cgi','pinned-bride.cgi','pinned-inc-req.cgi','pinned-inc-html-bride-edit.cgi','pinned-req-s.cgi'].map(read));
const localFileSources={bride,request,brideEdit,requestSubmit};
const requestSources={handler:requestSubmit,reader:request,detail:await read('pinned-req-l.cgi'),list:await read('pinned-req.cgi'),form:await read('pinned-req-f.cgi'),calc:await read('calc.cgi'),config:sources.originalConfigSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,action:normalizeLocalSourceText(await readFile(new URL('../../action.cgi',import.meta.url),'utf8'))};
const opts={...sources,localFileSources,requestSources,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,originalMembershipSource:membershipSource,originalLoginSource:loginSource,originalIpSource:ipSource,originalLoginMainSource:mainSource,originalNameSource:nameSource};
const source={mainSource,configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,compilerSource:sources.originalCompilerSource,detailSource:sources.originalDetailSource,customSource:sources.originalCustomSource,newSource:sources.originalNewSource,loginSource,ipSource,membershipSource,nameSource};
const absent={'bride.cgi':{status:'absent'},'request.cgi':{status:'absent'}};
const worldId='11111111-1111-4111-8111-111111111111';
const epoch=1000000;
const isOrdinary=(streetModule)=>c=>isReviewedOrdinaryCommand(c,streetModule);
test('C185 D188 independent interleaved requests and exact signed generations',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c185-request-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const streetModule=createStandardStreetModule(opts);
 const reviewed=reviewOriginalPeriodBootstrap({periodSource:sources.originalPeriodSource,adminSource:sources.originalAdminInitSource,readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,reviewedB41:streetModule.reviewedB41});
 const createInitialWorld=({worldId,nowSeconds})=>createPeriodMemoryWorld({worldId,streetId:streetModule.id,nowSeconds,period:createOriginalPeriodSeed(reviewed)});
 const historyPolicy={streetModule,createInitialWorld,isOrdinaryCommand:isOrdinary(streetModule),verifyOrdinaryDraws:(_w,c)=>!Object.hasOwn(c,'randomDraws')};
 const checkpointStore=createReviewedHistoryCheckpointStore({directory,sourceFingerprint:'a'.repeat(64),interpreter:'c185-controlled-source',crossPeriod:true});
 const openStore=()=>createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore,periodDiskStore:createIndependentPeriodDiskStore({directory}),verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...historyPolicy})}});
 const repo=createSourceReviewedMemoryWorldAdapter({initialWorld:createInitialWorld({worldId,nowSeconds:epoch}),streetModule});
 const init=executeMemoryCommand({repository:repo,streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});assert.equal(init.ok,true);
 let store=openStore();store.save(init.world,{expectedGeneration:0,careerProof:beginReviewedWorldHistory(init.world),ownerCredentials:[],ownerDirectory:[]});
 let observedNow=epoch+61,publisher;
 const admin={},reader=createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>publisher.readCommittedSnapshot()});
 const makeSessions=()=>createStableOwnerSessions({configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,loginSource,readWorld:()=>publisher.read(),authenticateOwner:createCredentialOwnerAuthenticator({readCredentialRecord:reader,readCredentials:r=>r.credentials}),readSessionToken:r=>r.token,publishAuthenticatedLogin:ticket=>publisher.publishAuthenticatedLogin(ticket),clock:()=>observedNow});
 let sessions=makeSessions();
 const options={streetModule,historyPolicy,checkpointStore,ownerLogin:{...source,readClientContext:r=>r.client},registration:source,registrationClock:()=>observedNow,enableReviewedMultiOwnerLifecycle:true,platformRegistration:{operatingStreetId:'street-alpha',settingsVersionId:'standard-street-source-v1',authorizeIntent:({context})=>context===admin}};
 const makePublisher=()=>createAccountWorldPublisher({...options,saveStore:store,passwordChange:{membershipSource,readSource:sources.originalDataReadSource,itemDsl:sources.itemDsl,sessions}});
 publisher=makePublisher();
 const client=i=>({ip:'192.0.2.'+(10+i),userAgent:'C185 owner '+i,mobile:false});
 for(let i=0;i<3;i++){
  observedNow+=61;
  const result=await publisher.registerPlatformOwner({context:admin,intent:{operatingStreetId:'street-alpha',accountId:'account-owner-'+i,worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',operationId:'22222222-2222-4222-8222-22222222222'+i},request:{client:client(i)},body:{expectedRevision:publisher.status().revision,ownerName:'owner'+i,shopName:'source shop '+i,icon:3,password:'pw_'+i,confirmation:'pw_'+i}});
  assert.equal(result.ok,true,JSON.stringify(result));
 }
 const tokens=[];
 async function login(i){const before=publisher.status();tokens[i]=(await sessions.issue({client:client(i),credentials:{ownerName:'owner'+i,password:'pw_'+i}})).token;assert.equal(publisher.status().revision,before.revision+1);}
 for(let i=0;i<3;i++)await login(i);
 const req=i=>({token:tokens[i],client:client(i)});
 const bytes=()=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n))));
 const start=store.loadCommittedSourceFileState(),scope={worldId,ruleModuleId:'standard-street'},receipts=[];
 assert.deepEqual(start.world.period.disk.streetLocalFiles,absent);
 assert.equal(publisher.readCommittedStreetFileScope(scope).playHeader.taxRate,0);
 const create=(amount)=>({kind:'new',itemno:-1,num:amount,prn:1,pr:1,unit:false});
 const end=no=>({kind:'end',no});
 const cmd=(i,command,revision=publisher.status().revision)=>publisher.mutateOwnerRequestBoard({request:req(i),body:{expectedRevision:revision,command}});
 async function denied(i,command,revision=publisher.status().revision){
  const before=await bytes(),status=publisher.status(),world=publisher.read();
  assert.equal(cmd(i,command,revision).ok,false);
  assert.deepEqual(await bytes(),before);assert.deepEqual(publisher.status(),status);assert.deepEqual(publisher.read(),world);
 }
 async function apply(i,command,no,delta,paid,expectedBytes){
  const old=store.loadCommittedSourceFileState(),slots=await bytes();
  const result=cmd(i,command,old.world.revision);assert.equal(result.ok,true,JSON.stringify(result));
  const next=store.loadCommittedSourceFileState(),w=next.world,b=old.world;
  assert.deepEqual(result.details,{action:'request-board-write',shopId:100+i,kind:command.kind,no,tax:0});
  assert.equal(next.generation,old.generation+1);assert.equal(w.revision,b.revision+1);
  // Frozen inc-func.cgi GetDTPoint derives point from paytoday, not only rank.
  const expectedShops=b.shops.map(s=>{
   if(s.id!==100+i)return s;
   const row={...s,money:s.money+delta,paytoday:s.paytoday+paid,lastlogin:observedNow};
   let p=(row.profitstock*3+row.saletoday-row.taxtoday-row.paytoday)/500000+1;
   const rankFactor=0.5+5/(row.rankingcount+10);
   if(p>10)p=15-50/p;if(p<1)p=1/(2-p);
   return {...row,point:Math.trunc(row.rank*rankFactor*p)};
  });
  assert.deepEqual(w.shops,expectedShops);
  assert.equal(w.nowSeconds,b.nowSeconds);assert.deepEqual(w.market,b.market);
  assert.deepEqual(w.period.disk.backup,b.period.disk.backup);assert.deepEqual(w.period.disk.generations,b.period.disk.generations);
  const {['play.cgi']:play,...rest}=w.period.disk.live,{['play.cgi']:previousPlay,...previousRest}=b.period.disk.live;
  assert.deepEqual(rest,previousRest);assert.equal(play.mtime,observedNow);
  const file={status:'present',bytes:expectedBytes,mtime:observedNow};
  assert.deepEqual(w.period.disk.streetLocalFiles,{'bride.cgi':{status:'absent'},'request.cgi':file});
  const physical=join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(w));
  for(const [n,row] of [['play.cgi',play],['request.cgi',file]]){
   assert.equal(await readFile(join(physical,n),'utf8'),row.bytes);assert.equal(Math.floor((await stat(join(physical,n))).mtimeMs/1000),row.mtime);
  }
  assert.deepEqual(next.careerProof.commands.at(-1),{kind:'request-board-write',expectedRevision:b.revision,shopId:100+i,observedAtSeconds:observedNow,request:command});
  const after=await bytes();assert.deepEqual(after[old.generation%2],slots[old.generation%2]);
  assert.deepEqual(publisher.readCommittedStreetFileScope(scope).requestFile,{worldId,streetId:'standard-street',revision:w.revision,generation:next.generation,observedAtSeconds:observedNow,sourceName:'request.cgi',file});
  receipts.push({shopId:100+i,kind:command.kind,no,delta,paid,generation:next.generation});return next;
 }
 observedNow+=1;const t1=observedNow,row1='1,'+(t1+172800)+',100,-1,50,1,1,0\n';
 await apply(0,create(50),1,-50,50,row1);
 await denied(0,create(50)); // one request per owner
 observedNow+=1;const t2=observedNow,row2='2,'+(t2+172800)+',101,-1,50,1,1,0\n';
 await apply(1,create(50),2,-50,50,row2+row1);
 await denied(2,end(2));await denied(0,end(2));await denied(1,end(1));await denied(0,end(1),publisher.status().revision-1);
 observedNow+=1;await apply(0,end(1),1,50,0,row2);
 const beforeReload=store.loadCommittedSourceFileState(),savedBytes=await bytes();
 store=openStore();sessions=makeSessions();publisher=makePublisher();
 assert.deepEqual(store.loadCommittedSourceFileState(),beforeReload);assert.deepEqual(await bytes(),savedBytes);
 await denied(1,end(2)); // prior session is not accepted after authority reconstruction
 await login(1);
 observedNow+=1;await apply(1,end(2),2,50,0,'');
 const cleared=store.loadCommittedSourceFileState();assert.equal(cleared.world.period.disk.streetLocalFiles['request.cgi'].status,'present');
 await login(2);observedNow+=1;const row3='1,'+(observedNow+172800)+',102,-1,50,1,1,0\n';
 await apply(2,create(50),1,-50,50,row3); // original numbering resets for empty board
 const final=store.loadCommittedSourceFileState();
 assert.deepEqual(final.world.shops.map(s=>s.money),start.world.shops.map((s,i)=>s.money-(i===2?50:0)));
 assert.deepEqual(final.world.shops.map(s=>s.paytoday),start.world.shops.map(s=>s.paytoday+50));
 t.diagnostic('C185_MULTI_REQUEST '+JSON.stringify({receipts,initialGeneration:start.generation,finalGeneration:final.generation,emptyPresent:true,numberReset:true,peerIsolation:true,sourceBytesAndMtime:true,reconstructedAuthority:true,formalPlayerAcceptance:false}));
});
