import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,readdir,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld} from '../../scripts/dev-local-account.mjs';
import {createReservedStreetInitializer} from '../../src/platform/reserved-street-initializer.mjs';
import {createFileShopBindingStore} from '../../src/platform/file-shop-binding-store.mjs';
import {createManagedRegistrationCoordinator} from '../../src/platform/managed-registration-coordinator.mjs';
import {createPlatformOwnerBindingResolver} from '../../src/platform/owner-binding-resolver.mjs';

const version='standard-street-source-v1',rule='standard-street';
// Explicit exact-candidate CI expectation; never discover a production capability from test output.
const expectFirstClock=process.env.E_EXPECT_FIRST_REGISTRATION_CLOCK==='1';
const expectD126NewsIsolation=process.env.E_EXPECT_D126_NEWS_ISOLATION==='1';
async function assertFirstClock(directory,priorSchedule,currentSchedule,receipt,lower,upper){
 const prior=JSON.parse(await readFile(join(directory,'world-b.json'),'utf8'));
 const saved=JSON.parse(await readFile(join(directory,'world-a.json'),'utf8'));
 assert.equal(prior.generation,1);assert.equal(saved.generation,receipt.generation);
 const old=JSON.parse(prior.world),w=JSON.parse(saved.world);
 assert.equal(w.worldId,receipt.worldId);assert.equal(w.revision,receipt.revision);
 assert.equal(w.shops.length,1);const shop=w.shops[0];
 assert.ok(w.nowSeconds>old.nowSeconds,'first registration resets source DTlasttime');
 assert.ok(w.nowSeconds>=lower&&w.nowSeconds<=upper,'server request time is bounded by actual E call');
 assert.equal(shop.foundation,w.nowSeconds);assert.equal(shop.lastlogin,w.nowSeconds);
 assert.equal(shop.time,w.nowSeconds-43200);
 assert.equal(w.period.disk.live['play.cgi'].mtime,w.nowSeconds);
 assert.equal(w.period.disk.live['lasttime.cgi'].mtime,w.nowSeconds);
 assert.equal(Number(w.period.disk.live['play.cgi'].bytes.split('\n')[0].split(',')[0]),w.nowSeconds);
 assert.deepEqual(w.market,old.market);
 assert.equal(w.period.settledCount,old.period.settledCount);
 assert.equal(w.period.lastSettledBoundarySeconds,old.period.lastSettledBoundarySeconds);
 assert.ok(w.nowSeconds+301>priorSchedule.nextSourceCheckAtSeconds);
 assert.deepEqual(currentSchedule,{...priorSchedule,generation:receipt.generation,worldRevision:receipt.revision,
  nextSourceCheckAtSeconds:w.nowSeconds+301,nextSettlementAtSeconds:w.nowSeconds+129600-((w.nowSeconds+10800)%129600)});
}
async function call(origin,route,body,cookie){
 const response=await fetch(origin+'/api/account/'+route,{method:body===undefined?'GET':'POST',
  headers:{...(body===undefined?{}:{origin,'content-type':'application/json'}),...(cookie?{cookie}:{})},
  ...(body===undefined?{}:{body:JSON.stringify(body)})});
 return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
}
// Byte-level comparison of actual live world directories; E binding metadata
// is deliberately checked separately (a denied request retains its intent).
async function snapshot(dir){
 const out={};
 for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const p=join(dir,entry.name);
  out[entry.name]=entry.isDirectory()?await snapshot(p):await readFile(p);
 }
 return out;
}
test('E2.12 E3.5 E4.4 actual reviewed D managed capability: durable active catalog, signed registration, live schedule planning, restart and revocation',{timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-e-d108-')));
 const metadataDirectory=join(root,'streets'),bindingDirectory=join(root,'bindings'),worldRoot=join(root,'worlds');
 for(const dir of [metadataDirectory,bindingDirectory,worldRoot])await mkdir(dir,{mode:0o700});
 const runtimePin=await getAccountWorldRuntimePin(),admin={},request=Object.freeze({});
 const handles=[],otherMaster=Object.freeze({});
 let s,store,coordinator,resolver;
 const managedRegistration={
  authorizeIntent:args=>coordinator.authorizeIntent(args),
  readClientContext:r=>{assert.ok(r===request||r===otherMaster);return {ip:r===request?'127.0.0.1':'127.0.0.2',userAgent:'controlled E private admission',mobile:false};}
 };
 function open(mode){
  store=createFileShopBindingStore({directory:bindingDirectory,mode});
  s=createReservedStreetInitializer({authorizeAdministrator:x=>x===admin,metadataDirectory,metadataMode:mode,worldRoot,runtimePin,managedRegistration});
  resolver=createPlatformOwnerBindingResolver({intentStore:store,readActiveStreet:s.readActiveStreet,
   // Controlled D master identity boundary ONLY. Actual active rows and
   // committed E bindings are read from disk, not supplied by the fixture.
   readMasterIdentity:r=>r===request?{accountId:'account-one'}:r===otherMaster?{accountId:'account-other'}:null});
  coordinator=createManagedRegistrationCoordinator({intentStore:store,
   resolveScope:resolver.resolveScope,readPublisher:scope=>s.readManagedRegistrationPort(scope)});
 }
 t.after(async()=>{try{for(const handle of handles)await handle.close();s?.close();store?.close();}finally{await rm(root,{recursive:true,force:true})}});
 open('create');
 const a={operatingStreetId:'street-a'},b={operatingStreetId:'street-b'};
 for(const selection of [a,b])await s.openStreet(admin,{...selection,settingsVersionId:version});
 assert.deepEqual(s.listActiveStreets(admin),[]);
 assert.equal(s.readActiveStreet('street-a'),null);
 await assert.rejects(s.activateStreet(admin,a),{code:'D_MANAGED_SERVER_PORTS_UNAVAILABLE'});
 // Launch alone does not activate the catalog or permit E registration.
 const ha=await s.serveVerifiedStreet(admin,a);handles.push(ha);
 const hb=await s.serveVerifiedStreet(admin,b);handles.push(hb);
 assert.deepEqual(Object.keys(ha).sort(),['close','operatingStreetId','origin','receipt']);
 assert.notEqual(ha.origin,hb.origin);assert.notEqual(ha.receipt.worldId,hb.receipt.worldId);
 assert.equal(s.readVerifiedLiveSchedule(admin,a).generation,1);
 assert.equal(s.readActiveStreet('street-a'),null);
 assert.throws(()=>s.readManagedRegistrationPort({accountId:'account-one',...a,worldId:ha.receipt.worldId,
  ruleModuleId:rule,settingsVersionId:version,state:'active',lifecycleRevision:1}),{code:'STREET_NOT_ACTIVE'});
 await assert.rejects(s.activateStreet({},a),{code:'PLATFORM_ADMIN_REQUIRED'});
 const activeA=await s.activateStreet(admin,a),activeB=await s.activateStreet(admin,b);
 assert.equal(activeA.state,'active');assert.equal(activeA.lifecycleRevision,1);
 assert.deepEqual(activeA.receipt,activeA.activationReceipt);
 assert.deepEqual(await s.activateStreet(admin,a),activeA);
 assert.deepEqual(await s.openStreet(admin,{...a,settingsVersionId:version}),activeA);
 assert.equal(s.listActiveStreets(admin).length,2);
 assert.equal(resolver.readAuthenticatedBinding({request,operatingStreetId:'street-a'}),null);
 assert.equal(resolver.resolveScope({request:{},operatingStreetId:'street-a'}),null);
 assert.equal(s.readActiveStreet('street-b').worldId,hb.receipt.worldId);
 const plan=s.planDueStreets(admin);
 assert.equal(plan.due.length+plan.deferred.length,2);assert.deepEqual(plan.blocked,[]);
 for(const row of [...plan.due,...plan.deferred])assert.equal(row.sourceCheckDue,plan.observedAtSeconds>=row.nextSourceCheckAtSeconds);
 assert.throws(()=>s.planDueStreets({}),{code:'PLATFORM_ADMIN_REQUIRED'});
 assert.throws(()=>s.readVerifiedLiveSchedule({},a),{code:'PLATFORM_ADMIN_REQUIRED'});
 await assert.rejects(s.readVerifiedStoppedSchedule(admin,a),{code:'PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED'});
 await assert.rejects(prepareReservedAccountWorld({directory:join(worldRoot,'street-a'),worldId:ha.receipt.worldId,runtimePin,initialize:false}),{code:'EEXIST'});
 const body={expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'};
 const direct=await call(ha.origin,'register',body);
 assert.equal(direct.status,409);assert.equal(direct.body.code,'PLATFORM_REGISTRATION_REQUIRED');
 assert.equal((await call(ha.origin,'status')).body.revision,1);
 assert.deepEqual(store.listIntents(),[]);
 await assert.rejects(coordinator.register({request:{},selection:a,body}),{code:'PLATFORM_REGISTRATION_SCOPE_DENIED'});
 const priorSchedules=[a,b].map(selection=>s.readVerifiedLiveSchedule(admin,selection));
 if(expectFirstClock)await new Promise(resolve=>setTimeout(resolve,1100));
 const lower=Math.floor(Date.now()/1000);
 const [ra,rb]=await Promise.all([a,b].map(selection=>coordinator.register({request,selection,body})));
 const upper=Math.floor(Date.now()/1000);
 for(const [r,h] of [[ra,ha],[rb,hb]]){
  assert.equal(r.state,'committed');assert.equal(r.receipt.shopId,100);
  assert.equal(r.worldId,h.receipt.worldId);assert.equal(r.receipt.generation,2);assert.equal(r.receipt.revision,2);
 }
 if(expectFirstClock){
  for(const [i,selection,registration] of [[0,a,ra],[1,b,rb]]){
   const schedule=s.readVerifiedLiveSchedule(admin,selection);
   await assertFirstClock(join(worldRoot,selection.operatingStreetId),priorSchedules[i],schedule,registration.receipt,lower,upper);
  }
  const committedBytes=await snapshot(worldRoot);
  const repeats=await Promise.all([a,b,a,b].map(selection=>coordinator.register({request,selection,body})));
  assert.deepEqual(repeats,[ra,rb,ra,rb]);
  assert.deepEqual(await snapshot(worldRoot),committedBytes);
  t.diagnostic('Exact clock-capable D candidate: both server-clock first registrations, committed schedules and parallel receipt replays verified');
 }
 assert.notEqual(ra.operationId,rb.operationId);assert.equal(store.listIntents().length,2);
 assert.deepEqual(resolver.readAuthenticatedBinding({request,operatingStreetId:'street-a'}),
  {accountId:'account-one',operatingStreetId:'street-a',worldId:ra.worldId,shopId:100,bindingRevision:1});
 assert.deepEqual(resolver.readAuthenticatedBinding({request,operatingStreetId:'street-b'}),
  {accountId:'account-one',operatingStreetId:'street-b',worldId:rb.worldId,shopId:100,bindingRevision:1});
 assert.equal(resolver.readAuthenticatedBinding({request:otherMaster,operatingStreetId:'street-a'}),null);
 assert.deepEqual(await coordinator.register({request,selection:a,body}),ra);
 assert.equal((await coordinator.register({request,selection:a,body:{...body,shopName:'other shop'}})).code,'PLATFORM_REGISTRATION_CONFLICT');
 // A different authenticated master is not a second game owner merely
 // because the E scope is active. Use a current CAS, distinct names and
 // distinct trusted client IP so the D first-shop-only gate is exercised.
 const beforeDenied=await snapshot(worldRoot);
 const secondBody={expectedRevision:2,ownerName:'secondowner',shopName:'second shop',icon:3,password:'other_pw',confirmation:'other_pw'};
 const otherArgs={request:otherMaster,selection:a,body:secondBody};
 await assert.rejects(coordinator.register({...otherArgs,body:{...secondBody,observedAtSeconds:2000000}}),{code:'INVALID_PLATFORM_REGISTRATION_BODY'});
 assert.equal(store.listIntents().length,2);
 const denied=await coordinator.register(otherArgs);
 assert.equal(denied.state,'denied');assert.equal(denied.code,'REGISTRATION_CAPACITY_NOT_REVIEWED');
 const pending=store.listIntents().find(r=>r.accountId==='account-other'&&r.operatingStreetId==='street-a');
 assert.equal(pending.state,'pending');assert.equal(pending.operationId,denied.operationId);
 assert.notEqual(pending.operationId,ra.operationId);
 assert.equal(resolver.readAuthenticatedBinding({request:otherMaster,operatingStreetId:'street-a'}),null);
 assert.deepEqual(await coordinator.reconcile({request:otherMaster,selection:a}),{state:'pending',operationId:denied.operationId});
 assert.deepEqual(await coordinator.register(otherArgs),denied);
 assert.equal(store.listIntents().length,3);
 assert.equal(resolver.readAuthenticatedBinding({request:otherMaster,operatingStreetId:'street-b'}),null);
 assert.ok(!store.listIntents().some(r=>r.accountId==='account-other'&&r.operatingStreetId==='street-b'));
 assert.deepEqual(await snapshot(worldRoot),beforeDenied);
 assert.equal(s.readVerifiedLiveSchedule(admin,a).generation,2);
 assert.equal(s.readVerifiedLiveSchedule(admin,b).generation,2);
 assert.deepEqual(await coordinator.register({request,selection:a,body}),ra);
 const l=await call(ha.origin,'login',{ownerName:'owner',password:'old_pw'});
 assert.equal(l.status,200);assert.ok(l.cookie);
 assert.equal((await call(ha.origin,'commerce',undefined,l.cookie)).status,200);
 assert.equal((await call(hb.origin,'commerce',undefined,l.cookie)).status,401);
 // D126 adds committed newspaper reads. This exact-candidate assertion
 // checks the platform's two independent live worlds, not new game rules.
 if(expectD126NewsIsolation){
  const beforeNews=await snapshot(worldRoot);
  const ownerNews=await call(ha.origin,'news',undefined,l.cookie);
  assert.equal(ownerNews.status,200);assert.equal(ownerNews.body.revision,3);assert.equal(ownerNews.body.news.guest,false);
  const guestNews=await call(hb.origin,'news/public');
  assert.equal(guestNews.status,200);assert.equal(guestNews.body.revision,2);assert.equal(guestNews.body.news.guest,true);
  assert.ok(guestNews.body.news.rows.every(row=>row.private===false));
  assert.equal((await call(hb.origin,'news',undefined,l.cookie)).status,401);
  assert.equal((await call(hb.origin,'news/topic',undefined,l.cookie)).status,401);
  assert.equal((await call(hb.origin,'news/public',undefined,l.cookie)).status,401);
  assert.deepEqual(await snapshot(worldRoot),beforeNews);
  t.diagnostic('D126 exact two managed streets: committed newspaper read, cross-street cookie denial and unchanged world bytes');
 }
 const sa=s.readVerifiedLiveSchedule(admin,a),sb=s.readVerifiedLiveSchedule(admin,b);
 assert.equal(sa.worldRevision,3);assert.equal(sa.generation,3);assert.equal(sb.worldRevision,2);assert.equal(sb.generation,2);
 const oldPort=s.readManagedRegistrationPort(resolver.resolveScope({request,operatingStreetId:'street-a'}));
 await ha.close();
 assert.throws(()=>oldPort.inspectPlatformRegistration({}),{code:'PLATFORM_LIVE_PORT_REVOKED'});
 assert.throws(()=>s.readManagedRegistrationPort(resolver.resolveScope({request,operatingStreetId:'street-a'})),{code:'D_MANAGED_REGISTRATION_UNAVAILABLE'});
 assert.equal(s.readActiveStreet('street-a').state,'active');
 assert.deepEqual(s.planDueStreets(admin).blocked,[{operatingStreetId:'street-a',worldId:ra.worldId,reason:'SOURCE_SCHEDULE_UNAVAILABLE'}]);
 assert.deepEqual(await s.readVerifiedStoppedSchedule(admin,a),sa);
 await hb.close();
 assert.deepEqual(await s.readVerifiedStoppedSchedule(admin,b),sb);
 s.close();store.close();
 // An active catalog cannot be relaunched using the standalone factory.
 const unmanaged=createReservedStreetInitializer({authorizeAdministrator:x=>x===admin,metadataDirectory,metadataMode:'open',worldRoot,runtimePin});
 try{await assert.rejects(unmanaged.serveVerifiedStreet(admin,a),{code:'PLATFORM_MANAGED_REGISTRATION_REQUIRED'});}
 finally{unmanaged.close();}
 const stoppedWorldBytes=await snapshot(worldRoot);
 // D owns this process lease: mkdir at open, rmdir at clean close. Compare
 // the entire tree against explicit lifecycle expectations, never filter paths.
 const lockName='.account-server-lock';
 for(const street of ['street-a','street-b'])assert.ok(!Object.hasOwn(stoppedWorldBytes[street],lockName));
 const liveA={...stoppedWorldBytes['street-a'],[lockName]:{}};
 const liveB={...stoppedWorldBytes['street-b'],[lockName]:{}};
 const bothLiveBytes={...stoppedWorldBytes,'street-a':liveA,'street-b':liveB};
 const onlyALiveBytes={...stoppedWorldBytes,'street-a':liveA};
 open('open');
 assert.equal(s.listActiveStreets(admin).length,2);
 assert.deepEqual(await s.openStreet(admin,{...a,settingsVersionId:version}),activeA);
 assert.deepEqual(await s.openStreet(admin,{...b,settingsVersionId:version}),activeB);
 const restarted=await s.serveVerifiedStreet(admin,a);handles.push(restarted);
 assert.deepEqual(s.readVerifiedLiveSchedule(admin,a),sa);
 assert.deepEqual(await s.activateStreet(admin,a),activeA);
 assert.deepEqual(await coordinator.reconcile({request,selection:a}),ra);
 assert.deepEqual(await coordinator.reconcile({request:otherMaster,selection:a}),{state:'pending',operationId:denied.operationId});
 assert.equal(resolver.readAuthenticatedBinding({request:otherMaster,operatingStreetId:'street-a'}),null);
 assert.deepEqual(await coordinator.register({request,selection:a,body}),ra);
 assert.deepEqual(s.readVerifiedLiveSchedule(admin,a),sa);
 // Both streets must independently recover their own committed registration and schedule.
 const restartedB=await s.serveVerifiedStreet(admin,b);handles.push(restartedB);
 assert.deepEqual(s.readVerifiedLiveSchedule(admin,b),sb);
 assert.deepEqual(await s.activateStreet(admin,b),activeB);
 assert.deepEqual(await coordinator.reconcile({request,selection:b}),rb);
 const replayed=await Promise.all([a,b,b,a].map(selection=>coordinator.register({request,selection,body})));
 assert.deepEqual(replayed,[ra,rb,rb,ra]);
 assert.equal(store.listIntents().length,3);
 assert.deepEqual(store.listIntents().find(r=>r.accountId==='account-other'&&r.operatingStreetId==='street-a'),pending);
 assert.equal(resolver.readAuthenticatedBinding({request:otherMaster,operatingStreetId:'street-b'}),null);
 assert.ok(!store.listIntents().some(r=>r.accountId==='account-other'&&r.operatingStreetId==='street-b'));
 assert.deepEqual(resolver.readAuthenticatedBinding({request,operatingStreetId:'street-a'}),
  {accountId:'account-one',operatingStreetId:'street-a',worldId:ra.worldId,shopId:100,bindingRevision:1});
 assert.deepEqual(resolver.readAuthenticatedBinding({request,operatingStreetId:'street-b'}),
  {accountId:'account-one',operatingStreetId:'street-b',worldId:rb.worldId,shopId:100,bindingRevision:1});
 const restartedPlan=s.planDueStreets(admin);
 assert.deepEqual(restartedPlan.blocked,[]);
 assert.equal(restartedPlan.due.length+restartedPlan.deferred.length,2);
 for(const row of [...restartedPlan.due,...restartedPlan.deferred]){
  const expected=row.operatingStreetId==='street-a'?sa:sb;
  assert.ok(['street-a','street-b'].includes(row.operatingStreetId));
  assert.equal(row.worldId,expected.worldId);
  assert.equal(row.nextSourceCheckAtSeconds,expected.nextSourceCheckAtSeconds);
  assert.equal(row.nextSettlementAtSeconds,expected.nextSettlementAtSeconds);
  assert.equal(row.sourceCheckDue,restartedPlan.observedAtSeconds>=row.nextSourceCheckAtSeconds);
 }
 assert.deepEqual(await snapshot(worldRoot),bothLiveBytes);
 await restartedB.close();
 assert.deepEqual(await s.readVerifiedStoppedSchedule(admin,b),sb);
 assert.deepEqual(s.planDueStreets(admin).blocked,[{operatingStreetId:'street-b',worldId:rb.worldId,reason:'SOURCE_SCHEDULE_UNAVAILABLE'}]);
 assert.deepEqual(s.readVerifiedLiveSchedule(admin,a),sa);
 assert.deepEqual(await snapshot(worldRoot),onlyALiveBytes);
 t.diagnostic('both restarted streets: original receipts, per-street schedule observation, stopped-street isolation and unchanged signed world bytes verified');
 const wire=await readFile(join(bindingDirectory,'shop-bindings.json'),'utf8');
 for(const secret of ['old_pw','other_pw','secondowner','second shop','ownerCredentials','source shop','password','initialOwnerName'])assert.ok(!wire.includes(secret));
 await restarted.close();
 assert.deepEqual(await snapshot(worldRoot),stoppedWorldBytes);
 t.diagnostic('D account-server locks: both live, only street-a live, both stopped; complete world tree unchanged after clean shutdown');
});
