import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,realpath,readFile,writeFile,chmod,access,rm} from 'node:fs/promises';
import {constants} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {getAccountWorldRuntimePin} from '../../scripts/dev-local-account.mjs';
import {createPlatformService} from '../../src/platform/platform-service.mjs';
import {startPlatformHttp} from '../../src/platform/platform-http.mjs';
import {request as httpRequest} from 'node:http';
test('E managed V2 lease submits actual D source time, isolates stopped street and reloads', {timeout:420000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-e-v2-')));
 const [masterDirectory,bindingDirectory,metadataDirectory,worldRoot]=['masters','bindings','streets','worlds'].map(n=>join(root,n));
 for(const dir of [masterDirectory,bindingDirectory,metadataDirectory,worldRoot])await mkdir(dir,{mode:0o700});
 const admin=Object.freeze({}),runtimePin=await getAccountWorldRuntimePin(),handles=[];
 const options={authorizeAdministrator:c=>c===admin,masterDirectory,bindingDirectory,metadataDirectory,worldRoot,runtimePin,enableManagedTime:true};
 const open=mode=>createPlatformService({...options,masterMode:mode,bindingMode:mode,metadataMode:mode});
 let platform=open('create');
 t.after(async()=>{try{for(const h of handles)await h.close();platform.close()}finally{await rm(root,{recursive:true,force:true})}});
 const a={operatingStreetId:'street-a'},b={operatingStreetId:'street-b'},c={operatingStreetId:'street-c'};
 for(const s of [a,b,c]){
  await platform.openStreet(admin,{...s,settingsVersionId:'standard-street-source-v1'});
  handles.push(await platform.serveStreet(admin,s));
  await platform.activateStreet(admin,s);
 }
 const credentials={loginName:'masterone',password:'controlled master password 123'};
 await platform.registerMaster(credentials);
 const login=await platform.loginMaster(credentials);
 const peer=await platform.registerMaster({loginName:'masterpeer',password:'controlled peer password 456'});
 const peerLogin=await platform.loginMaster({loginName:'masterpeer',password:'controlled peer password 456'});
 const registration={expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'};
 const r=await platform.registerShop(login.token,a,registration,{ip:'127.0.0.1',userAgent:'controlled E supervisor',mobile:false});
 assert.equal(r.state,'committed');
 const rC=await platform.registerShop(login.token,c,registration,{ip:'127.0.0.1',userAgent:'controlled E supervisor',mobile:false});
 assert.equal(rC.state,'committed');
 const dLogin=await fetch(handles[0].origin+'/api/account/login',{method:'POST',headers:{origin:handles[0].origin,'content-type':'application/json'},body:JSON.stringify({ownerName:'owner',password:'old_pw'})});
 assert.equal(dLogin.status,200,await dLogin.clone().text());
 const dLoginC=await fetch(handles[2].origin+'/api/account/login',{method:'POST',headers:{origin:handles[2].origin,'content-type':'application/json'},body:JSON.stringify({ownerName:'owner',password:'old_pw'})});
 assert.equal(dLoginC.status,200,await dLoginC.clone().text());
 const before=platform.readLiveSchedule(admin,a),other=platform.readLiveSchedule(admin,b),beforeC=platform.readLiveSchedule(admin,c);
 const argsC={...c,expectedRevision:beforeC.worldRevision,expectedGeneration:beforeC.generation};
 const bytesC=()=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(worldRoot,'street-c',n))));
 const originalC=await bytesC();
 const args={...a,expectedRevision:before.worldRevision,expectedGeneration:before.generation};
 const bytes=()=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(worldRoot,'street-a',n))));
 const original=await bytes();
 const transport=await startPlatformHttp({platform,publicOrigin:'https://platform.example.test',resolveAdministrator:id=>id===login.accountId?admin:null});
 t.after(()=>transport.close());
 function wire(method,path,{session=login.token,data,csrf='1'}={}){
  return new Promise((resolve,reject)=>{
   const payload=data===undefined?null:JSON.stringify(data);
   const req=httpRequest(transport.origin+path,{method,headers:{Host:'platform.example.test',Origin:'https://platform.example.test',
    'X-Akimono-Csrf':csrf,Cookie:'__Host-akimono-master='+session,
    ...(payload?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload)}:{})}},res=>{
    const chunks=[];res.on('data',c=>chunks.push(c));res.on('error',reject);
    res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(Buffer.concat(chunks))}));
   });req.on('error',reject);req.end(payload);
  });
 }
 const route='/api/platform/admin/street/source-time';
 assert.equal(peerLogin.accountId,peer.accountId);
 assert.equal((await wire('POST',route,{session:peerLogin.token,data:args})).status,403);
 assert.equal((await wire('POST',route,{data:args,csrf:'0'})).status,403);
 assert.equal((await wire('POST',route,{data:{...args,nowSeconds:123}})).status,400);
 assert.deepEqual(await wire('POST',route,{data:args}),{status:200,body:{ok:false,code:'SOURCE_TURN_NOT_DUE'}});
 const runtime=await wire('GET','/api/platform/admin/runtime');
 assert.equal(runtime.status,200);
 assert.deepEqual(runtime.body.find(row=>row.operatingStreetId===a.operatingStreetId),{...a,state:'active',lifecycleRevision:1,runtimeState:'serving',sourceTimeAvailable:true,ownedByEndpoint:false});
 await assert.rejects(platform.submitStreetSourceTime(login.token,args),{code:'PLATFORM_ADMIN_REQUIRED'});
 await assert.rejects(platform.submitStreetSourceTime(admin,{...args,nowSeconds:123}),{code:'INVALID_STREET_TIME_REQUEST'});
 assert.deepEqual(await platform.submitStreetSourceTime(admin,args),{ok:false,code:'SOURCE_TURN_NOT_DUE'});
 // The lease yields even when uncontended. Mutating a retained private
 // request after dispatch must not replace either reviewed CAS value.
 for(const key of ['expectedRevision','expectedGeneration']){
  const stale={...args,[key]:args[key]+1};
  const pending=platform.submitStreetSourceTime(admin,stale);
  stale[key]=args[key];
  assert.deepEqual(await pending,{ok:false,code:'REVISION_CONFLICT'});
  const valid={...args};
  const observed=platform.submitStreetSourceTime(admin,valid);
  valid[key]++;
  assert.deepEqual(await observed,{ok:false,code:'SOURCE_TURN_NOT_DUE'});
 }
 assert.deepEqual(await bytes(),original);
 assert.deepEqual(platform.readLiveSchedule(admin,a),before);
 assert.deepEqual(await wire('POST',route,{data:argsC}),{status:200,body:{ok:false,code:'SOURCE_TURN_NOT_DUE'}});
 assert.deepEqual(await bytesC(),originalC);
 assert.deepEqual(platform.readLiveSchedule(admin,c),beforeC);
 await handles[1].close();
 await assert.rejects(platform.submitStreetSourceTime(admin,{...b,expectedRevision:other.worldRevision,expectedGeneration:other.generation}),{code:'D_MANAGED_TIME_UNAVAILABLE'});
 const deadline=Math.max(before.nextSourceCheckAtSeconds,beforeC.nextSourceCheckAtSeconds)+1,remaining=deadline-Math.floor(Date.now()/1000);
 assert.ok(remaining>0&&remaining<=303);
 await sleep(remaining*1000+250);
 const plan=platform.planDueStreets(admin);
 assert.ok(plan.due.some(s=>s.operatingStreetId===a.operatingStreetId));
 assert.ok(plan.blocked.some(s=>s.operatingStreetId===b.operatingStreetId));
 assert.ok(plan.due.some(s=>s.operatingStreetId===c.operatingStreetId));
 assert.deepEqual(await bytesC(),originalC);
 assert.deepEqual(await bytes(),original);
 // Real filesystem denial in the disposable C namespace, not a mocked
 // handle or replacement publisher. The CI runs as an unprivileged user.
 const cDir=join(worldRoot,'street-c');
 assert.ok(typeof process.getuid==='function'&&process.getuid()!==0);
 let results;
 await chmod(cDir,0o500);
 try{
  await assert.rejects(access(cDir,constants.W_OK),{code:'EACCES'});
  assert.deepEqual(await wire('POST',route,{data:argsC}),{status:200,body:{ok:false,code:'PERSISTENCE_REJECTED'}});
  assert.deepEqual(await bytesC(),originalC);
  assert.deepEqual(platform.readLiveSchedule(admin,c),beforeC);
  const queued={...args};
  const first=platform.submitStreetSourceTime(admin,args),second=platform.submitStreetSourceTime(admin,queued);
  // Retarget the second request to the anticipated next CAS tuple and peer
  // after dispatch; its original same-street CAS must still reject.
  queued.expectedRevision++;queued.expectedGeneration++;queued.operatingStreetId=c.operatingStreetId;
  results=await Promise.all([first,second]);
  assert.deepEqual(await bytesC(),originalC);
 }finally{await chmod(cDir,0o700)}
 assert.deepEqual(results[0],{ok:true,code:'SOURCE_TURN_COMMITTED',receipt:{...a,worldId:before.worldId,ruleModuleId:before.ruleModuleId,revision:before.worldRevision+1,generation:before.generation+1,reloadVerified:true}});
 assert.deepEqual(results[1],{ok:false,code:'REVISION_CONFLICT'});
 assert.deepEqual(await wire('POST',route,{data:args}),{status:200,body:{ok:false,code:'REVISION_CONFLICT'}});
 const after=platform.readLiveSchedule(admin,a);
 assert.equal(after.worldRevision,before.worldRevision+1);assert.equal(after.generation,before.generation+1);
 assert.notDeepEqual(await bytes(),original);
 assert.deepEqual(await platform.readStoppedSchedule(admin,b),other);
 // Preserve the original same-street direct lease race above; independently
 // exercise the actual HTTP success on another legally registered street.
 const committedA=await bytes();
 assert.deepEqual(await bytesC(),originalC);
 const httpCommit=await wire('POST',route,{data:argsC});
 assert.deepEqual(httpCommit,{status:200,body:{ok:true,code:'SOURCE_TURN_COMMITTED',receipt:{...c,worldId:beforeC.worldId,ruleModuleId:beforeC.ruleModuleId,revision:beforeC.worldRevision+1,generation:beforeC.generation+1,reloadVerified:true}}});
 const afterC=platform.readLiveSchedule(admin,c),committedC=await bytesC();
 assert.equal(afterC.worldRevision,beforeC.worldRevision+1);assert.equal(afterC.generation,beforeC.generation+1);
 assert.notDeepEqual(committedC,originalC);
 assert.deepEqual(await wire('POST',route,{data:argsC}),{status:200,body:{ok:false,code:'REVISION_CONFLICT'}});
 assert.deepEqual(await bytesC(),committedC);assert.deepEqual(await bytes(),committedA);
 assert.deepEqual(platform.readLiveSchedule(admin,a),after);
 assert.deepEqual(await platform.readStoppedSchedule(admin,b),other);
 // Corrupt actual signed save bytes, not an injected D method. Restore the
 // original test bytes only after proving fencing; never re-sign a slot.
 const slot=join(worldRoot,'street-a','world-a.json'),savedSlot=await readFile(slot);
 try{
  await writeFile(slot,'{');
  const damaged=await bytes();
  const freshA={...a,expectedRevision:after.worldRevision,expectedGeneration:after.generation};
  const recovery={status:503,body:{ok:false,code:'ACCOUNT_RECOVERY_REQUIRED',retryable:false}};
  assert.deepEqual(await wire('POST',route,{data:freshA}),recovery);
  assert.deepEqual(await wire('POST',route,{data:freshA}),recovery);
  const observed=await wire('GET','/api/platform/admin/runtime');
  assert.equal(observed.status,200);
  assert.deepEqual(observed.body.find(row=>row.operatingStreetId==='street-a'),{...a,state:'active',lifecycleRevision:1,runtimeState:'recovery-required',sourceTimeAvailable:false,ownedByEndpoint:false});
  assert.equal(observed.body.find(row=>row.operatingStreetId==='street-c').runtimeState,'serving');
  assert.deepEqual(await wire('POST',route,{data:argsC}),{status:200,body:{ok:false,code:'REVISION_CONFLICT'}});
  assert.deepEqual(await bytes(),damaged);assert.deepEqual(await bytesC(),committedC);
  assert.deepEqual(platform.readLiveSchedule(admin,c),afterC);
 }finally{await writeFile(slot,savedSlot)}
 assert.deepEqual(await bytes(),committedA);
 await transport.close();
 await handles[2].close();
 await handles[0].close();platform.close();platform=open('open');
 assert.deepEqual(await platform.readStoppedSchedule(admin,a),after);
 assert.deepEqual(await platform.readStoppedSchedule(admin,b),other);
 assert.deepEqual(await platform.readStoppedSchedule(admin,c),afterC);
 assert.deepEqual(await bytesC(),committedC);
 handles.push(await platform.serveStreet(admin,c));
 assert.deepEqual(platform.readLiveSchedule(admin,c),afterC);
 handles.push(await platform.serveStreet(admin,a));
 assert.deepEqual(platform.readLiveSchedule(admin,a),after);
 const fresh=await platform.loginMaster(credentials);
 assert.deepEqual(await platform.reconcileShop(fresh.token,a),r);
 assert.deepEqual(await platform.reconcileShop(fresh.token,c),rC);
 // Independent activation-first corruption path after reviewed restart. Do
 // not replace the earlier source-time-first recovery test on street A.
 const cSlot=join(worldRoot,'street-c','world-a.json'),savedC=await readFile(cSlot);
 const beforeActivation=platform.listOpeningIntents(admin);
 try{
  await writeFile(cSlot,'{');
  const damagedC=await bytesC();
  await assert.rejects(platform.activateStreet(admin,c),{code:'ACCOUNT_RECOVERY_REQUIRED'});
  const status=platform.listStreetRuntimeStatus(admin);
  assert.deepEqual(status.find(row=>row.operatingStreetId==='street-c'),{...c,state:'active',lifecycleRevision:1,runtimeState:'recovery-required',sourceTimeAvailable:false});
  assert.equal(status.find(row=>row.operatingStreetId==='street-a').runtimeState,'serving');
  assert.deepEqual(platform.listOpeningIntents(admin),beforeActivation);
  await assert.rejects(platform.activateStreet(admin,c),{code:'ACCOUNT_RECOVERY_REQUIRED'});
  assert.deepEqual(await bytesC(),damagedC);assert.deepEqual(await bytes(),committedA);
  assert.deepEqual(platform.readLiveSchedule(admin,a),after);
 }finally{await writeFile(cSlot,savedC)}
 assert.deepEqual(await bytesC(),committedC);
 t.diagnostic('F197_E49_ACTIVATION_FENCE '+JSON.stringify({activationFirst:true,recoveryObserved:true,durableIntentUnchanged:true,damagedBytesUnchanged:true,healthyPeerAvailable:true,formalPlayerAcceptance:false}));
 // Reopen C only after the prior activation-first case has finished and
 // its test-owned bytes are restored. Observe a separate registration-first
 // fault on A without probing A's schedule or submitting its source time.
 await handles.at(-2).close();handles.push(await platform.serveStreet(admin,c));
 assert.deepEqual(await platform.reconcileShop(fresh.token,c),rC);
 const savedA=await readFile(slot),bindingBefore=platform.selectStreet(fresh.token,a);
 try{
  await writeFile(slot,'{');const damagedA=await bytes();
  await assert.rejects(platform.reconcileShop(fresh.token,a),{code:'ACCOUNT_RECOVERY_REQUIRED'});
  const status=platform.listStreetRuntimeStatus(admin);
  assert.deepEqual(status.find(row=>row.operatingStreetId==='street-a'),{...a,state:'active',lifecycleRevision:1,runtimeState:'recovery-required',sourceTimeAvailable:false});
  assert.equal(status.find(row=>row.operatingStreetId==='street-c').runtimeState,'serving');
  await assert.rejects(platform.registerShop(fresh.token,a,registration,{ip:'127.0.0.1',userAgent:'controlled E supervisor',mobile:false}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
  assert.deepEqual(platform.selectStreet(fresh.token,a),bindingBefore);
  assert.deepEqual(await bytes(),damagedA);assert.deepEqual(await bytesC(),committedC);
  assert.deepEqual(await platform.reconcileShop(fresh.token,c),rC);
  assert.deepEqual(platform.readLiveSchedule(admin,c),afterC);
 }finally{await writeFile(slot,savedA)}
 assert.deepEqual(await bytes(),committedA);
 t.diagnostic('F199_E50_REGISTRATION_FENCE '+JSON.stringify({reconcileFirst:true,recoveryObserved:true,retryRejected:true,bindingUnchanged:true,damagedBytesUnchanged:true,healthyPeerAvailable:true,asyncPostKdfFaultIndependentlyProven:false,formalPlayerAcceptance:false}));
 await handles.at(-1).close();await handles.at(-2).close();
 t.diagnostic(JSON.stringify({before,after,other,results,beforeC,afterC,httpCommit}));
 t.diagnostic('F196_E48_CAS_CAPTURE '+JSON.stringify({staleToCurrentRejected:true,currentToStaleRetainsOriginal:true,bothCasFields:true,queuedPeerRetargetRejected:true,actualDueCommit:true,independentHttpCommit:true,physicalDenial:true,recoveryAndRestart:true,formalPlayerAcceptance:false}));
});

// A genuine D close failure: D's own rmdir of its nonempty lock fails.
// The disposable marker is never part of production recovery policy.
test('E native D lock release failure retains uncertain street and isolates healthy street',{timeout:30000},async()=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-e-native-close-')));
 const [masterDirectory,bindingDirectory,metadataDirectory,worldRoot]=['masters','bindings','streets','worlds'].map(n=>join(root,n));
 for(const dir of [masterDirectory,bindingDirectory,metadataDirectory,worldRoot])await mkdir(dir,{mode:0o700});
 const admin=Object.freeze({}),runtimePin=await getAccountWorldRuntimePin();
 const platform=createPlatformService({authorizeAdministrator:c=>c===admin,masterDirectory,bindingDirectory,metadataDirectory,worldRoot,runtimePin,enableManagedTime:true,masterMode:'create',bindingMode:'create',metadataMode:'create'});
 const credentials={loginName:'closeadmin',password:'controlled close password 123'};
 await platform.registerMaster(credentials);const login=await platform.loginMaster(credentials);
 const publicOrigin='https://platform.example.test';
 const transport=await startPlatformHttp({platform,publicOrigin,resolveAdministrator:id=>id===login.accountId?admin:null});
 const a={operatingStreetId:'street-a'},b={operatingStreetId:'street-b'};
 const lock=join(worldRoot,'street-a','.account-server-lock'),marker=join(lock,'controlled-close-obstruction');
 function wire(method,route,data){return new Promise((resolve,reject)=>{
  const payload=data===undefined?null:JSON.stringify(data);
  const req=httpRequest(transport.origin+'/api/platform/admin/'+route,{method,headers:{Host:'platform.example.test',Origin:publicOrigin,'X-Akimono-Csrf':'1',Cookie:'__Host-akimono-master='+login.token,...(payload?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload)}:{})}},res=>{
   const chunks=[];res.on('data',c=>chunks.push(c));res.on('error',reject);res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(Buffer.concat(chunks))}));
  });req.on('error',reject);req.end(payload);
 })}
 try{
  for(const s of [a,b]){
   assert.equal((await wire('POST','street/open',{...s,settingsVersionId:'standard-street-source-v1'})).status,200);
   assert.deepEqual(await wire('POST','street/serve',s),{status:200,body:{...s,serving:true}});
   assert.deepEqual(await wire('POST','street/activate',s),{status:200,body:{...s,state:'active',lifecycleRevision:1}});
  }
  const beforeB=platform.readLiveSchedule(admin,b);
  await writeFile(marker,'controlled native lock release obstruction',{mode:0o600});
  assert.deepEqual(await wire('POST','street/stop',a),{status:500,body:{code:'PLATFORM_REQUEST_FAILED'}});
  const state=await wire('GET','runtime');assert.equal(state.status,200);
  assert.deepEqual(state.body.find(row=>row.operatingStreetId==='street-a'),{...a,state:'active',lifecycleRevision:1,runtimeState:'close-uncertain',sourceTimeAvailable:false,ownedByEndpoint:true});
  assert.equal(state.body.find(row=>row.operatingStreetId==='street-b').runtimeState,'serving');
  assert.equal(await readFile(marker,'utf8'),'controlled native lock release obstruction');
  assert.deepEqual(await wire('POST','street/stop',b),{status:200,body:{...b,serving:false}});
  assert.deepEqual(await platform.readStoppedSchedule(admin,b),beforeB);
  assert.deepEqual(await wire('POST','street/serve',b),{status:200,body:{...b,serving:true}});
  assert.deepEqual(platform.readLiveSchedule(admin,b),beforeB);
  assert.deepEqual(await wire('POST','street/stop',b),{status:200,body:{...b,serving:false}});
  assert.equal((await wire('POST','street/serve',a)).status,409);
  const closing=transport.close();await assert.rejects(closing,error=>error instanceof AggregateError&&error.errors.some(e=>e.code==='ENOTEMPTY'));
  assert.equal(transport.close(),closing);
  assert.throws(()=>platform.close(),{code:'PLATFORM_STREETS_SERVING'});
  assert.equal(await readFile(marker,'utf8'),'controlled native lock release obstruction');
 }finally{
  await transport.close().catch(()=>{});
  // This test owns the whole temporary namespace. Deleting it here is test
  // cleanup after assertions, never a runtime unlock/recovery operation.
  await rm(root,{recursive:true,force:true});
 }
});
