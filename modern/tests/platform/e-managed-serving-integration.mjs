import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld} from '../../scripts/dev-local-account.mjs';
import {createReservedStreetInitializer} from '../../src/platform/reserved-street-initializer.mjs';
import {createFileShopBindingStore} from '../../src/platform/file-shop-binding-store.mjs';
import {createManagedRegistrationCoordinator} from '../../src/platform/managed-registration-coordinator.mjs';

const version='standard-street-source-v1',rule='standard-street';
async function call(origin,route,body,cookie){
 const response=await fetch(origin+'/api/account/'+route,{method:body===undefined?'GET':'POST',
  headers:{...(body===undefined?{}:{origin,'content-type':'application/json'}),...(cookie?{cookie}:{})},
  ...(body===undefined?{}:{body:JSON.stringify(body)})});
 return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
}
test('E3.4 E4.3 actual D108 managed serving: two streets, signed registration, live schedule, restart and private port revocation',{timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-e-d108-')));
 const metadataDirectory=join(root,'streets'),bindingDirectory=join(root,'bindings'),worldRoot=join(root,'worlds');
 for(const dir of [metadataDirectory,bindingDirectory,worldRoot])await mkdir(dir,{mode:0o700});
 const runtimePin=await getAccountWorldRuntimePin(),admin={},request=Object.freeze({});
 const scopes=new Map(),handles=[];
 let s,store,coordinator;
 const managedRegistration={
  authorizeIntent:args=>coordinator.authorizeIntent(args),
  readClientContext:r=>{assert.equal(r,request);return {ip:'127.0.0.1',userAgent:'controlled E private admission',mobile:false};}
 };
 function open(mode){
  store=createFileShopBindingStore({directory:bindingDirectory,mode});
  s=createReservedStreetInitializer({authorizeAdministrator:x=>x===admin,metadataDirectory,metadataMode:mode,worldRoot,runtimePin,managedRegistration});
  coordinator=createManagedRegistrationCoordinator({intentStore:store,
   resolveScope:({request:r,operatingStreetId})=>r===request?scopes.get(operatingStreetId)??null:null,
   readPublisher:scope=>s.readManagedRegistrationPort(scope)});
 }
 t.after(async()=>{try{for(const handle of handles)await handle.close();s?.close();store?.close();}finally{await rm(root,{recursive:true,force:true})}});
 open('create');
 const a={operatingStreetId:'street-a'},b={operatingStreetId:'street-b'};
 for(const selection of [a,b]){
  const r=await s.openStreet(admin,{...selection,settingsVersionId:version});
  scopes.set(selection.operatingStreetId,{accountId:'account-one',...selection,worldId:r.receipt.worldId,
   ruleModuleId:rule,settingsVersionId:version,state:'active',lifecycleRevision:1});
 }
 // The active scope here is a controlled trusted input; actual persistent
 // street records are still initialization-verified, not active authority.
 const ha=await s.serveVerifiedStreet(admin,a);handles.push(ha);
 const hb=await s.serveVerifiedStreet(admin,b);handles.push(hb);
 assert.deepEqual(Object.keys(ha).sort(),['close','operatingStreetId','origin','receipt']);
 assert.notEqual(ha.origin,hb.origin);assert.notEqual(ha.receipt.worldId,hb.receipt.worldId);
 assert.equal(s.readVerifiedLiveSchedule(admin,a).generation,1);
 assert.throws(()=>s.readVerifiedLiveSchedule({},a),{code:'PLATFORM_ADMIN_REQUIRED'});
 await assert.rejects(s.readVerifiedStoppedSchedule(admin,a),{code:'PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED'});
 await assert.rejects(prepareReservedAccountWorld({directory:join(worldRoot,'street-a'),worldId:ha.receipt.worldId,runtimePin,initialize:false}),{code:'EEXIST'});
 const body={expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'};
 const direct=await call(ha.origin,'register',body);
 assert.equal(direct.status,409);assert.equal(direct.body.code,'PLATFORM_REGISTRATION_REQUIRED');
 assert.equal((await call(ha.origin,'status')).body.revision,1);
 assert.deepEqual(store.listIntents(),[]);
 await assert.rejects(coordinator.register({request:{},selection:a,body}),{code:'PLATFORM_REGISTRATION_SCOPE_DENIED'});
 const [ra,rb]=await Promise.all([a,b].map(selection=>coordinator.register({request,selection,body})));
 for(const [r,h] of [[ra,ha],[rb,hb]]){
  assert.equal(r.state,'committed');assert.equal(r.receipt.shopId,100);
  assert.equal(r.worldId,h.receipt.worldId);assert.equal(r.receipt.generation,2);assert.equal(r.receipt.revision,2);
 }
 assert.notEqual(ra.operationId,rb.operationId);assert.equal(store.listIntents().length,2);
 assert.deepEqual(await coordinator.register({request,selection:a,body}),ra);
 assert.equal((await coordinator.register({request,selection:a,body:{...body,shopName:'other shop'}})).code,'PLATFORM_REGISTRATION_CONFLICT');
 const l=await call(ha.origin,'login',{ownerName:'owner',password:'old_pw'});
 assert.equal(l.status,200);assert.ok(l.cookie);
 assert.equal((await call(ha.origin,'commerce',undefined,l.cookie)).status,200);
 assert.equal((await call(hb.origin,'commerce',undefined,l.cookie)).status,401);
 const sa=s.readVerifiedLiveSchedule(admin,a),sb=s.readVerifiedLiveSchedule(admin,b);
 assert.equal(sa.worldRevision,3);assert.equal(sa.generation,3);assert.equal(sb.worldRevision,2);assert.equal(sb.generation,2);
 const oldPort=s.readManagedRegistrationPort(scopes.get('street-a'));
 await ha.close();
 assert.throws(()=>oldPort.inspectPlatformRegistration({}),{code:'PLATFORM_LIVE_PORT_REVOKED'});
 assert.throws(()=>s.readManagedRegistrationPort(scopes.get('street-a')),{code:'D_MANAGED_REGISTRATION_UNAVAILABLE'});
 assert.deepEqual(await s.readVerifiedStoppedSchedule(admin,a),sa);
 await hb.close();
 assert.deepEqual(await s.readVerifiedStoppedSchedule(admin,b),sb);
 s.close();store.close();
 open('open');
 const restarted=await s.serveVerifiedStreet(admin,a);handles.push(restarted);
 assert.deepEqual(s.readVerifiedLiveSchedule(admin,a),sa);
 assert.deepEqual(await coordinator.reconcile({request,selection:a}),ra);
 assert.deepEqual(await coordinator.register({request,selection:a,body}),ra);
 assert.deepEqual(s.readVerifiedLiveSchedule(admin,a),sa);
 const wire=await readFile(join(bindingDirectory,'shop-bindings.json'),'utf8');
 for(const secret of ['old_pw','ownerCredentials','source shop','password','initialOwnerName'])assert.ok(!wire.includes(secret));
 await restarted.close();
});
