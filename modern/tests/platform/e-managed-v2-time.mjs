import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,realpath,readFile,rm} from 'node:fs/promises';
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
 const a={operatingStreetId:'street-a'},b={operatingStreetId:'street-b'};
 for(const s of [a,b]){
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
 const dLogin=await fetch(handles[0].origin+'/api/account/login',{method:'POST',headers:{origin:handles[0].origin,'content-type':'application/json'},body:JSON.stringify({ownerName:'owner',password:'old_pw'})});
 assert.equal(dLogin.status,200,await dLogin.clone().text());
 const before=platform.readLiveSchedule(admin,a),other=platform.readLiveSchedule(admin,b);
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
 assert.deepEqual(await bytes(),original);
 await handles[1].close();
 await assert.rejects(platform.submitStreetSourceTime(admin,{...b,expectedRevision:other.worldRevision,expectedGeneration:other.generation}),{code:'D_MANAGED_TIME_UNAVAILABLE'});
 const deadline=before.nextSourceCheckAtSeconds+1,remaining=deadline-Math.floor(Date.now()/1000);
 assert.ok(remaining>0&&remaining<=303);
 await sleep(remaining*1000+250);
 const plan=platform.planDueStreets(admin);
 assert.ok(plan.due.some(s=>s.operatingStreetId===a.operatingStreetId));
 assert.ok(plan.blocked.some(s=>s.operatingStreetId===b.operatingStreetId));
 assert.deepEqual(await bytes(),original);
 const results=await Promise.all([platform.submitStreetSourceTime(admin,args),platform.submitStreetSourceTime(admin,args)]);
 assert.deepEqual(results[0],{ok:true,code:'SOURCE_TURN_COMMITTED',receipt:{...a,worldId:before.worldId,ruleModuleId:before.ruleModuleId,revision:before.worldRevision+1,generation:before.generation+1,reloadVerified:true}});
 assert.deepEqual(results[1],{ok:false,code:'REVISION_CONFLICT'});
 assert.deepEqual(await wire('POST',route,{data:args}),{status:200,body:{ok:false,code:'REVISION_CONFLICT'}});
 const after=platform.readLiveSchedule(admin,a);
 assert.equal(after.worldRevision,before.worldRevision+1);assert.equal(after.generation,before.generation+1);
 assert.notDeepEqual(await bytes(),original);
 assert.deepEqual(await platform.readStoppedSchedule(admin,b),other);
 await transport.close();
 await handles[0].close();platform.close();platform=open('open');
 assert.deepEqual(await platform.readStoppedSchedule(admin,a),after);
 assert.deepEqual(await platform.readStoppedSchedule(admin,b),other);
 handles.push(await platform.serveStreet(admin,a));
 assert.deepEqual(platform.readLiveSchedule(admin,a),after);
 const fresh=await platform.loginMaster(credentials);
 assert.deepEqual(await platform.reconcileShop(fresh.token,a),r);
 await handles.at(-1).close();
 t.diagnostic(JSON.stringify({before,after,other,results}));
});
