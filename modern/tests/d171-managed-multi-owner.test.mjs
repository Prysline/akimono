import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,realpath,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld,startManagedReservedAccountServerV2,startManagedReservedAccountServerV3} from '../scripts/dev-local-account.mjs';

test('D171 native V3 managed three-owner lifecycle and signed restart, V2 default gate preserved',{timeout:180000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-managed-v3-')));
 const handles=[];
 t.after(async()=>{for(const h of handles)await h.close();await rm(root,{recursive:true,force:true});});
 const worldId='b0ed6849-e110-4cbb-9c63-09ae326adb77',directory=join(root,'street-a');
 const runtimePin=await getAccountWorldRuntimePin(),reservation={directory,worldId,runtimePin};
 const scope={operatingStreetId:'street-a',worldId,ruleModuleId:'standard-street'};
 const context={},lease={};
 const platformRegistration={operatingStreetId:scope.operatingStreetId,settingsVersionId:'standard-street-source-v1',authorizeIntent:({context:c})=>c===context};
 const platformTime={authorizeLease:({context:c,lease:l,scope:s})=>c===context&&l===lease&&s.operatingStreetId===scope.operatingStreetId&&s.worldId===worldId&&s.ruleModuleId===scope.ruleModuleId};
 const options={...reservation,platformRegistration,platformTime};
 await assert.rejects(startManagedReservedAccountServerV3({...options,platformTime:null}),{code:'PLATFORM_MANAGED_TIME_REQUIRED'});
 await assert.rejects(startManagedReservedAccountServerV3({...options,platformRegistration:null}),{code:'PLATFORM_MANAGED_REGISTRATION_REQUIRED'});
 assert.deepEqual(await readdir(root),[]);
 await prepareReservedAccountWorld({...reservation,initialize:true});
 const start=async factory=>{const h=await factory(options);handles.push(h);return h;};
 let h=await start(startManagedReservedAccountServerV2);
 const schedule=()=>h.readCommittedSchedule({worldId,ruleModuleId:scope.ruleModuleId});
 const argsFor=i=>({context,intent:{...scope,accountId:'account-owner-'+i,settingsVersionId:'standard-street-source-v1',operationId:'22222222-2222-4222-8222-22222222222'+i},
  request:{client:{ip:'192.0.2.'+(10+i),userAgent:'controlled trusted supervisor',mobile:false}},
  body:{expectedRevision:schedule().worldRevision,ownerName:'owner'+i,shopName:'source shop '+i,icon:3,password:'pw_'+i,confirmation:'pw_'+i}});
 const attempts=[],receipts=[];
 async function admit(i){
  const args=argsFor(i),before=schedule();
  assert.equal((await h.registerPlatformOwner({...args,context:{}})).code,'PLATFORM_REGISTRATION_DENIED');
  const result=await h.registerPlatformOwner(args);
  assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.code,'COMMITTED');
  assert.equal(result.receipt.shopId,100+i);assert.equal(result.receipt.revision,before.worldRevision+1);
  assert.equal(result.receipt.generation,before.generation+1);assert.equal(result.receipt.reloadVerified,true);
  attempts.push(args);receipts.push(result.receipt);
  assert.deepEqual(h.inspectPlatformRegistration(args),result.receipt);
 }
 await admit(0);
 const beforeV3=schedule();
 assert.equal((await h.registerPlatformOwner(argsFor(1))).code,'REGISTRATION_CAPACITY_NOT_REVIEWED');
 assert.deepEqual(schedule(),beforeV3);
 await h.close();h=await start(startManagedReservedAccountServerV3);
 assert.deepEqual(schedule(),beforeV3);
 const second=argsFor(1);
 assert.equal((await h.registerPlatformOwner({...second,request:attempts[0].request})).code,'REGISTRATION_IP_DENIED');
 assert.equal((await h.registerPlatformOwner({...second,body:{...second.body,expectedRevision:beforeV3.worldRevision-1}})).code,'REVISION_CONFLICT');
 await admit(1);await admit(2);
 for(let i=0;i<3;i++)assert.deepEqual(h.inspectPlatformRegistration(attempts[i]),receipts[i]);
 const beforeLogin=schedule();
 assert.deepEqual(await h.registerPlatformOwner(attempts[1]),{ok:true,code:'PLATFORM_REGISTRATION_ALREADY_COMMITTED',receipt:receipts[1]});
 assert.deepEqual(schedule(),beforeLogin);
 const cookies=['','',''];
 async function call(i,path,body,extra={}){
  const response=await fetch(h.origin+'/api/account'+path,{method:body===undefined?'GET':'POST',headers:{'user-agent':'D173 controlled native owner '+i,...(cookies[i]?{cookie:cookies[i]}:{}),...(body===undefined?{}:{origin:h.origin,'content-type':'application/json'}),...extra},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const cookie=response.headers.get('set-cookie');if(cookie)cookies[i]=cookie.includes('Max-Age=0')?'':cookie.split(';')[0];
  return {status:response.status,json:await response.json()};
 }
 // Original CheckLogin rejects the same IP AND User-Agent, not IP alone.
 // All requests remain real loopback; separate controlled browser identities
 // exercise the source rule without forwarded IP or a production guard change.
 for(let i=0;i<3;i++){
  if(i===1){
   const prior=schedule();
   const overlap=await call(i,'/login',{ownerName:'owner1',password:'pw_1'},
    {'user-agent':'D173 controlled native owner 0','x-forwarded-for':'192.0.2.11'});
   assert.equal(overlap.status,401,JSON.stringify(overlap.json));
   assert.equal(overlap.json.code,'OWNER_LOGIN_DENIED');assert.equal(cookies[i],'');
   assert.deepEqual(schedule(),prior);
   const badPassword=await call(i,'/login',{ownerName:'owner1',password:'wrong_pw'});
   assert.equal(badPassword.status,401);assert.equal(cookies[i],'');
   assert.deepEqual(schedule(),prior);
  }
  const login=await call(i,'/login',{ownerName:'owner'+i,password:'pw_'+i});
  assert.equal(login.status,200,'owner '+i+': '+JSON.stringify(login.json));assert.ok(cookies[i]);
  const commerce=await call(i,'/commerce');assert.equal(commerce.status,200,JSON.stringify(commerce.json));
  assert.equal(commerce.json.shop.id,100+i);assert.equal(commerce.json.mutationsReviewed,false);
 }
 const before=schedule(),oldCookie=cookies[1];
 assert.equal((await call(1,'/password',{expectedRevision:before.worldRevision-1,password:'changed_pw',confirmation:'changed_pw'})).status,409);
 assert.equal((await call(1,'/password',{expectedRevision:before.worldRevision,password:'changed_pw',confirmation:'changed_pw',shopId:100})).status,400);
 assert.deepEqual(schedule(),before);
 const repass=await call(1,'/password',{expectedRevision:before.worldRevision,password:'changed_pw',confirmation:'changed_pw'});
 assert.equal(repass.status,200,JSON.stringify(repass.json));
 assert.equal(schedule().worldRevision,before.worldRevision+1);assert.equal(schedule().generation,before.generation+1);
 assert.equal((await call(1,'/commerce',undefined,{cookie:oldCookie})).status,401);
 assert.equal((await call(0,'/commerce')).status,200);assert.equal((await call(2,'/commerce')).status,200);
 assert.equal((await call(1,'/login',{ownerName:'owner1',password:'pw_1'})).status,401);
 const saved=schedule();
 assert.equal(h.submitPlatformSourceTime({context,lease,...scope,expectedRevision:saved.worldRevision-1,expectedGeneration:saved.generation}).code,'REVISION_CONFLICT');
 assert.deepEqual(schedule(),saved);
 await h.close();h=await start(startManagedReservedAccountServerV3);
 assert.deepEqual(schedule(),saved);
 for(let i=0;i<3;i++)assert.deepEqual(h.inspectPlatformRegistration(attempts[i]),receipts[i]);
 assert.equal((await call(0,'/commerce')).status,401);assert.equal((await call(2,'/commerce')).status,401);
 assert.equal((await call(1,'/login',{ownerName:'owner1',password:'changed_pw'})).status,200);
 assert.equal((await call(1,'/commerce')).json.shop.id,101);
});
