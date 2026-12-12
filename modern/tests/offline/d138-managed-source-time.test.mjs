import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,realpath,readdir,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld,startManagedReservedAccountServerV1,startManagedReservedAccountServerV2,readReservedAccountWorldSchedule} from '../../scripts/dev-local-account.mjs';

// Real native entrypoint, real wall clock, no injected time or direct disk
// mutations. E's lease callback is a controlled trusted supervisor fixture.
test('D138 native managed V2 time submission uses real wall time, signed reload and private lease',{timeout:420000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-managed-time-')));
 const handles=[];
 t.after(async()=>{for(const h of handles)await h.close();await rm(root,{recursive:true,force:true});});
 const worldId='b0ed6849-e110-4cbb-9c63-09ae326adb77',directory=join(root,'street-a');
 const runtimePin=await getAccountWorldRuntimePin();
 const reservation={directory,worldId,runtimePin};
 const context={},lease={},registrationContext={};let active=true;
 const scope={operatingStreetId:'street-a',worldId,ruleModuleId:'standard-street'};
 const platformRegistration={operatingStreetId:scope.operatingStreetId,settingsVersionId:'standard-street-source-v1',
  authorizeIntent:({context})=>context===registrationContext};
 const platformTime={authorizeLease:({context:c,lease:l,scope:s})=>
  active&&c===context&&l===lease&&s.operatingStreetId===scope.operatingStreetId&&s.worldId===worldId&&s.ruleModuleId===scope.ruleModuleId};
 const start=async options=>{const h=await startManagedReservedAccountServerV2({...reservation,platformRegistration,...options});handles.push(h);return h;};
 for(const invalid of [undefined,null,{}, {...platformTime,nowSeconds:123}, {get authorizeLease(){throw Error('getter must not run');}}])
  await assert.rejects(start({platformTime:invalid}),{code:'PLATFORM_MANAGED_TIME_REQUIRED'});
 assert.deepEqual(await readdir(root),[]);
 await prepareReservedAccountWorld({...reservation,initialize:true});
 const old=await startManagedReservedAccountServerV1({...reservation,platformRegistration});handles.push(old);
 assert.equal(old.submitPlatformSourceTime,undefined);await old.close();
 const h=await start({platformTime}),schedule=()=>h.readCommittedSchedule({worldId,ruleModuleId:scope.ruleModuleId});
 assert.equal(h.refreshMainSourceTime,undefined);
 const intent={...scope,accountId:'account-owner',settingsVersionId:'standard-street-source-v1',operationId:'22222222-2222-4222-8222-222222222222'};
 const reg=await h.registerPlatformOwner({context:registrationContext,intent,request:{client:{ip:'127.0.0.1',userAgent:'controlled supervisor',mobile:false}},
  body:{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'}});
 assert.equal(reg.ok,true,JSON.stringify(reg));assert.equal(reg.receipt.generation,2);
 const login=await fetch(h.origin+'/api/account/login',{method:'POST',headers:{origin:h.origin,'content-type':'application/json'},
  body:JSON.stringify({ownerName:'owner',password:'old_pw'})});
 assert.equal(login.status,200,await login.clone().text());
 const cookie=login.headers.get('set-cookie').split(';')[0];
 const before=schedule();assert.equal(before.worldRevision,3);assert.equal(before.generation,3);
 const args={context,lease,...scope,expectedRevision:before.worldRevision,expectedGeneration:before.generation};
 const slots=['world-a.json','world-b.json'].map(n=>join(directory,n)),bytes=()=>Promise.all(slots.map(p=>readFile(p)));
 const original=await bytes();
 assert.deepEqual(h.submitPlatformSourceTime(args),{ok:false,code:'SOURCE_TURN_NOT_DUE'});
 assert.deepEqual(schedule(),before);
 assert.deepEqual(await bytes(),original);
 assert.equal(h.submitPlatformSourceTime({...args,nowSeconds:before.nextSourceCheckAtSeconds}).code,'PLATFORM_TIME_DENIED');
 const deadline=before.nextSourceCheckAtSeconds+1,remaining=deadline-Math.floor(Date.now()/1000);
 assert.ok(remaining>0&&remaining<=303);
 await sleep(remaining*1000+250);
 const lower=Math.floor(Date.now()/1000);assert.ok(lower>=deadline);
 const commerce=await fetch(h.origin+'/api/account/commerce',{headers:{cookie}});
 assert.equal(commerce.status,200);assert.equal((await commerce.json()).revision,before.worldRevision);
 const route=await fetch(h.origin+'/api/account/submit-platform-source-time',{method:'POST',headers:{cookie,origin:h.origin,'content-type':'application/json'},body:'{}'});
 assert.equal(route.status,404);
 assert.deepEqual(schedule(),before);assert.deepEqual(await bytes(),original);
 active=false;assert.equal(h.submitPlatformSourceTime(args).code,'PLATFORM_TIME_DENIED');active=true;
 assert.equal(h.submitPlatformSourceTime({...args,expectedGeneration:2}).code,'REVISION_CONFLICT');
 const result=h.submitPlatformSourceTime(args),upper=Math.floor(Date.now()/1000);
 assert.deepEqual(result,{ok:true,code:'SOURCE_TURN_COMMITTED',receipt:{...scope,revision:4,generation:4,reloadVerified:true}});
 const after=schedule(),observed=after.nextSourceCheckAtSeconds-301;
 assert.ok(observed>=lower&&observed<=upper);
 assert.equal(after.worldRevision,4);assert.equal(after.generation,4);
 assert.notDeepEqual(await bytes(),original);assert.equal(h.submitPlatformSourceTime(args).code,'REVISION_CONFLICT');
 t.diagnostic(JSON.stringify({before,after,observed,lower,upper,receipt:result.receipt}));
 await h.close();assert.throws(()=>h.submitPlatformSourceTime(args),{code:'ACCOUNT_SERVER_CLOSING'});
 assert.deepEqual(await readReservedAccountWorldSchedule(reservation),after);
 const restarted=await start({platformTime});assert.deepEqual(restarted.readCommittedSchedule({worldId,ruleModuleId:scope.ruleModuleId}),after);
 assert.deepEqual(restarted.inspectPlatformRegistration({context:registrationContext,intent}),reg.receipt);
 await restarted.close();
});
