import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {getAccountWorldRuntimePin} from '../../scripts/dev-local-account.mjs';
import {startPlatformHttp,startPlatformServer,createPlatformHttpEndpoint,isPlatformHttpRequest} from '../../src/platform/platform-http.mjs';
import {createServer as createHttpsServer,request as httpsRequest} from 'node:https';
import {execFileSync} from 'node:child_process';
import {request as httpRequest} from 'node:http';
import {createPlatformService} from '../../src/platform/platform-service.mjs';
import {createSourceStreetIdentityReader,readSourceStreetConfiguration} from '../../src/platform/source-street-identity.mjs';
test('E3.7 real master credentials and D managed first registrations survive independent street restart', {timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-master-platform-')));
 const masterDirectory=join(root,'masters'),bindingDirectory=join(root,'bindings'),metadataDirectory=join(root,'streets'),worldRoot=join(root,'worlds');
 for(const dir of [masterDirectory,bindingDirectory,metadataDirectory,worldRoot])await mkdir(dir,{mode:0o700});
 const admin=Object.freeze({}),runtimePin=await getAccountWorldRuntimePin(),handles=[];
 const a={operatingStreetId:'street-a'},b={operatingStreetId:'street-b'};
 const credentials={loginName:'masterone',password:'controlled master password 123'};
 const other={loginName:'mastertwo',password:'controlled other password 456'};
 const client={ip:'127.0.0.1',userAgent:'E3.7 trusted test transport',mobile:false};
 const body={expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'};
 let sourceStreetConfigurationFile,commonNamespaceObservation;
 function open(mode){return createPlatformService({authorizeAdministrator:x=>x===admin,masterDirectory,masterMode:mode,bindingDirectory,bindingMode:mode,metadataDirectory,metadataMode:mode,worldRoot,runtimePin,sourceStreetConfigurationFile,commonNamespaceObservation})}
 let platform=open('create');
 t.after(async()=>{try{for(const h of handles)await h.close();platform.close()}finally{await rm(root,{recursive:true,force:true})}});
 const account=await platform.registerMaster(credentials),peer=await platform.registerMaster(other);
 const login=await platform.loginMaster(credentials),peerLogin=await platform.loginMaster(other);
 assert.equal(login.accountId,account.accountId);assert.equal(peerLogin.accountId,peer.accountId);
 assert.deepEqual(platform.listStreets(login.token),[]);
 assert.throws(()=>platform.listStreets(account.accountId),{code:'MASTER_SESSION_REQUIRED'});
 await assert.rejects(platform.openStreet(login.token,{...a,settingsVersionId:'standard-street-source-v1'}),{code:'PLATFORM_ADMIN_REQUIRED'});
 for(const selection of [a,b]){
  await platform.openStreet(admin,{...selection,settingsVersionId:'standard-street-source-v1'});
  handles.push(await platform.serveStreet(admin,selection));
  await platform.activateStreet(admin,selection);
 }
 assert.equal(platform.listStreets(login.token).length,2);
 assert.equal(platform.selectStreet(login.token,a).registrationState,'unbound');
 await assert.rejects(platform.readCommittedOwnerBinding(login.token,a),{code:'PLATFORM_COMMITTED_BINDING_REQUIRED'});
 await assert.rejects(platform.readCommittedOwnerBinding(account.accountId,a),{code:'MASTER_SESSION_REQUIRED'});
 // The read is scoped to a live street and an authenticated master, not an
 // admin token, arbitrary world selection or a fabricated lifecycle revision.
 for(const selection of [a,b]){
  const chosen=platform.selectStreet(login.token,selection);
  assert.deepEqual(platform.readShopRegistrationRevision(login.token,selection),
   {operatingStreetId:selection.operatingStreetId,worldId:chosen.worldId,expectedRevision:1});
 }
 assert.throws(()=>platform.readShopRegistrationRevision(account.accountId,a),{code:'MASTER_SESSION_REQUIRED'});
 assert.throws(()=>platform.readShopRegistrationRevision(admin,a),{code:'MASTER_SESSION_REQUIRED'});
 assert.throws(()=>platform.readShopRegistrationRevision(login.token,{...a,worldId:platform.selectStreet(login.token,b).worldId}),{code:'INVALID_STREET_SELECTION'});
 assert.throws(()=>platform.selectStreet(login.token,{...a,accountId:peer.accountId}),{code:'INVALID_STREET_SELECTION'});
 const [ra,rb]=await Promise.all([a,b].map(s=>platform.registerShop(login.token,s,body,client)));
 assert.equal(ra.state,'committed');assert.equal(rb.state,'committed');assert.notEqual(ra.worldId,rb.worldId);
 assert.equal(ra.receipt.shopId,100);assert.equal(rb.receipt.shopId,100);
 for(const [s,r] of [[a,ra],[b,rb]]){
  const selected=platform.selectStreet(login.token,s);
  assert.equal(selected.registrationState,'committed');
  assert.deepEqual(selected.binding,{accountId:account.accountId,operatingStreetId:s.operatingStreetId,worldId:r.worldId,shopId:100,bindingRevision:1});
  assert.equal(platform.selectStreet(peerLogin.token,s).registrationState,'unbound');
  assert.equal(platform.selectStreet(peerLogin.token,s).binding,null);
 }
 const expectedOwnerBinding=(s,r)=>Object.freeze({accountId:account.accountId,...s,worldId:r.worldId,
  settingsVersionId:'standard-street-source-v1',lifecycleRevision:1,shopId:100,bindingRevision:1});
 for(const [s,r] of [[a,ra],[b,rb]]){
  const proof=await platform.readCommittedOwnerBinding(login.token,s);
  assert.deepEqual(proof,expectedOwnerBinding(s,r));assert.ok(Object.isFrozen(proof));
  await assert.rejects(platform.readCommittedOwnerBinding(peerLogin.token,s),{code:'PLATFORM_COMMITTED_BINDING_REQUIRED'});
 }
 await assert.rejects(platform.readCommittedOwnerBinding(login.token,{...a,worldId:rb.worldId}),{code:'INVALID_STREET_SELECTION'});
 await assert.rejects(platform.readCommittedOwnerBinding(login.token,{...a,shopId:100}),{code:'INVALID_STREET_SELECTION'});
 const revoked=await platform.loginMaster(credentials);
 const queuedObservation=platform.readCommittedOwnerBinding(revoked.token,a);
 assert.equal(platform.logoutMaster(revoked.token),true);
 await assert.rejects(queuedObservation,{code:'PLATFORM_REGISTRATION_SCOPE_DENIED'});
 assert.deepEqual(await Promise.all([a,b,a,b].map(s=>platform.registerShop(login.token,s,body,client))),[ra,rb,ra,rb]);
 assert.throws(()=>platform.readShopRegistrationRevision(login.token,a),{code:'PLATFORM_SHOP_ALREADY_BOUND'});
 const observed=platform.readShopRegistrationRevision(peerLogin.token,a);
 assert.deepEqual(observed,{...a,worldId:ra.worldId,expectedRevision:2});
 assert.equal(platform.selectStreet(peerLogin.token,a).lifecycleRevision,1);
 assert.equal(platform.readShopRegistrationRevision(peerLogin.token,b).expectedRevision,2);
 const denied=await platform.registerShop(peerLogin.token,a,{...body,expectedRevision:observed.expectedRevision,ownerName:'peer',shopName:'peer shop'}, {...client,ip:'127.0.0.2'});
 assert.equal(denied.state,'denied');assert.equal(denied.code,'REGISTRATION_CAPACITY_NOT_REVIEWED');
 assert.equal(platform.selectStreet(peerLogin.token,a).registrationState,'pending');
 await assert.rejects(platform.readCommittedOwnerBinding(peerLogin.token,a),{code:'PLATFORM_COMMITTED_BINDING_REQUIRED'});
 assert.equal(platform.selectStreet(peerLogin.token,b).registrationState,'unbound');
 assert.deepEqual(platform.readShopRegistrationRevision(peerLogin.token,a),observed);
 const plan=platform.planDueStreets(admin);assert.equal(plan.due.length+plan.deferred.length,2);
 assert.equal(platform.readLiveSchedule(admin,a).generation,2);
 const rawMaster=await readFile(join(masterDirectory,'master-accounts.json'),'utf8');
 const rawBinding=await readFile(join(bindingDirectory,'shop-bindings.json'),'utf8');
 for(const secret of [credentials.password,other.password,body.password,login.token,peerLogin.token]){
  assert.ok(!rawMaster.includes(secret));assert.ok(!rawBinding.includes(secret));
 }
 for(const h of handles)await h.close();
 await assert.rejects(platform.readCommittedOwnerBinding(login.token,a),{code:'D_MANAGED_REGISTRATION_UNAVAILABLE'});
 assert.equal(await readFile(join(bindingDirectory,'shop-bindings.json'),'utf8'),rawBinding);
 assert.throws(()=>platform.readSourceStreetIdentity(admin,a),{code:'SOURCE_STREET_BINDING_UNAVAILABLE'});
 assert.throws(()=>platform.readSourceStreetCatalogRow(admin,a),{code:'SOURCE_STREET_BINDING_UNAVAILABLE'});
 assert.throws(()=>platform.readCommonNamespaceObservation(admin,a),{code:'COMMON_NAMESPACE_OBSERVATION_UNAVAILABLE'});
 platform.close();
 // Explicit reviewed fixture SCRIPT_NAME bindings, not modern IDs or URLs.
 const configDirectory=join(root,'deployment');await mkdir(configDirectory,{mode:0o700});
 sourceStreetConfigurationFile=join(configDirectory,'source-streets.json');
 const sourceConfigBytes=JSON.stringify({version:1,
  bindings:[{...a,worldId:ra.worldId,scriptName:'/game/old_a/main.cgi'},{...b,worldId:rb.worldId,scriptName:'/game/old_b/main.cgi'}],
  otherDirs:[{...a,otherDir:['old_b','old_a']},{...b,otherDir:['old_a','old_b']}]});
 await writeFile(sourceStreetConfigurationFile,sourceConfigBytes,{mode:0o600,flag:'wx'});
 const changedSourceConfig=JSON.stringify({...JSON.parse(sourceConfigBytes),otherDirs:[{...a,otherDir:['old_a','old_b']},{...b,otherDir:['old_a','old_b']}]});
 // Controlled provider shape only, not a D publisher or a production anchor.
 const commonPoint={namespace:'controlled-common',version:0,digest:'a'.repeat(64)};
 let commonReads=0,changeOnRead=null,selectionToChange=null,changeConfigurationOnRead=false,throwOnRead=null;
 commonNamespaceObservation={namespace:commonPoint.namespace,readCommitted:()=>{commonReads++;if(selectionToChange){selectionToChange.operatingStreetId=b.operatingStreetId;selectionToChange=null}if(changeConfigurationOnRead){changeConfigurationOnRead=false;writeFileSync(sourceStreetConfigurationFile,changedSourceConfig)}if(throwOnRead){const error=throwOnRead;throwOnRead=null;throw error}return {...commonPoint,...(commonReads===changeOnRead?{version:1}:{}),box:{status:'absent'}}}};
 platform=open('open');
 const commonA=platform.readCommonNamespaceObservation(admin,a),commonB=platform.readCommonNamespaceObservation(admin,b);
 assert.deepEqual(commonA.point,commonPoint);assert.deepEqual(commonB.point,commonPoint);
 assert.deepEqual(commonA.directory.otherDir,['old_b','old_a']);assert.deepEqual(commonB.directory.otherDir,['old_a','old_b']);
 assert.equal(commonA.committable,false);assert.equal(commonReads,6);
 assert.throws(()=>platform.readCommonNamespaceObservation(login.token,a),{code:'PLATFORM_ADMIN_REQUIRED'});
 assert.equal(commonReads,6);
 changeOnRead=commonReads+3;
 assert.throws(()=>platform.readCommonNamespaceObservation(admin,a),{code:'COMMON_NAMESPACE_OBSERVATION_CONFLICT'});
 assert.equal(commonReads,9);changeOnRead=null;
 const input={...a};selectionToChange=input;
 const fixedSelection=platform.readCommonNamespaceObservation(admin,input);
 assert.equal(input.operatingStreetId,b.operatingStreetId);
 assert.equal(fixedSelection.directory.source.operatingStreetId,a.operatingStreetId);
 assert.deepEqual(fixedSelection.directory.otherDir,['old_b','old_a']);assert.equal(commonReads,12);
 assert.deepEqual(platform.readSourceStreetDirectoryIdentity(admin,a),{source:platform.readSourceStreetIdentity(admin,a),otherDir:['old_b','old_a'],streets:[platform.readSourceStreetIdentity(admin,b),platform.readSourceStreetIdentity(admin,a)],committable:false});
 assert.throws(()=>platform.readSourceStreetDirectoryIdentity(login.token,a),{code:'PLATFORM_ADMIN_REQUIRED'});
 for(const [s,r,code] of [[a,ra,'old_a'],[b,rb,'old_b']]){
  assert.deepEqual(platform.readSourceStreetIdentity(admin,s),{...s,worldId:r.worldId,ruleModuleId:'standard-street',lifecycleRevision:1,sourceStreetCode:code});
  assert.throws(()=>platform.readSourceStreetIdentity(login.token,s),{code:'PLATFORM_ADMIN_REQUIRED'});
 }
 // Exercise the exact readActiveStreet(id) contract of the D private
 // composition against E's real durable catalog, not injected active rows.
 // Both consumers read the same retained fixture configuration.
 const privateCatalog=id=>platform.readSourceStreetCatalogRow(admin,{operatingStreetId:id});
 const independentIdentity=createSourceStreetIdentityReader({
  ...readSourceStreetConfiguration(sourceStreetConfigurationFile),readActiveStreet:privateCatalog
 });
 for(const [s,r] of [[a,ra],[b,rb]]){
  const row=privateCatalog(s.operatingStreetId);
  assert.deepEqual(row,{...s,worldId:r.worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',state:'active',lifecycleRevision:1});
  assert.ok(Object.isFrozen(row));
  assert.deepEqual(independentIdentity.readDirectoryIdentity(s),platform.readSourceStreetDirectoryIdentity(admin,s));
  assert.throws(()=>platform.readSourceStreetCatalogRow(login.token,s),{code:'PLATFORM_ADMIN_REQUIRED'});
 }
 assert.throws(()=>platform.readSourceStreetCatalogRow(admin,{...a,worldId:rb.worldId}),{code:'INVALID_STREET_SELECTION'});
 assert.throws(()=>privateCatalog('street-missing'),{code:'SOURCE_STREET_BINDING_UNAVAILABLE'});
 // Whitespace-only changes do not change the parsed contract. A changed
 // OtherDir order does, even though every catalog row is still identical.
 await writeFile(sourceStreetConfigurationFile,JSON.stringify(JSON.parse(sourceConfigBytes),null,2));
 assert.equal(privateCatalog(a.operatingStreetId).worldId,ra.worldId);
 await writeFile(sourceStreetConfigurationFile,changedSourceConfig);
 assert.throws(()=>privateCatalog(a.operatingStreetId),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 await writeFile(sourceStreetConfigurationFile,sourceConfigBytes);
 for(const method of ['readSourceStreetIdentity','readSourceStreetDirectoryIdentity','readSourceStreetCatalogRow','readCommonNamespaceObservation'])
  assert.throws(()=>platform[method](admin,a),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 platform.close();platform=open('open');
 assert.deepEqual(independentIdentity.readDirectoryIdentity(a),platform.readSourceStreetDirectoryIdentity(admin,a));
 // A synchronous trusted D callback changes the file after the initial
 // configuration check. The final check must reject the entire result.
 changeConfigurationOnRead=true;
 assert.throws(()=>platform.readCommonNamespaceObservation(admin,a),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 await writeFile(sourceStreetConfigurationFile,sourceConfigBytes);
 assert.throws(()=>privateCatalog(a.operatingStreetId),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 platform.close();platform=open('open');
 assert.deepEqual(independentIdentity.readDirectoryIdentity(b),platform.readSourceStreetDirectoryIdentity(admin,b));
 // A provider error alone must propagate without fencing an unchanged configuration.
 const providerError=new Error('controlled provider read failure');
 throwOnRead=providerError;
 assert.throws(()=>platform.readCommonNamespaceObservation(admin,a),error=>error===providerError);
 assert.equal(privateCatalog(a.operatingStreetId).worldId,ra.worldId);
 // If the callback changes the configuration and then throws, the final
 // check must still observe the drift; restoring bytes cannot clear the fence.
 changeConfigurationOnRead=true;throwOnRead=providerError;
 assert.throws(()=>platform.readCommonNamespaceObservation(admin,a),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 await writeFile(sourceStreetConfigurationFile,sourceConfigBytes);
 for(const method of ['readSourceStreetIdentity','readSourceStreetDirectoryIdentity','readSourceStreetCatalogRow','readCommonNamespaceObservation'])
  assert.throws(()=>platform[method](admin,a),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 platform.close();platform=open('open');
 assert.deepEqual(independentIdentity.readDirectoryIdentity(b),platform.readSourceStreetDirectoryIdentity(admin,b));
 // Missing/unsafe configuration is not a reason to use cached mappings.
 await rm(sourceStreetConfigurationFile);
 assert.throws(()=>privateCatalog(a.operatingStreetId),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 await writeFile(sourceStreetConfigurationFile,sourceConfigBytes,{mode:0o600,flag:'wx'});
 assert.throws(()=>privateCatalog(a.operatingStreetId),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 platform.close();platform=open('open');
 assert.deepEqual(independentIdentity.readDirectoryIdentity(a),platform.readSourceStreetDirectoryIdentity(admin,a));
 assert.equal(platform.readMaster(login.token),null);assert.equal(platform.readMaster(peerLogin.token),null);
 const fresh=await platform.loginMaster(credentials),freshPeer=await platform.loginMaster(other);
 assert.equal(fresh.accountId,account.accountId);assert.equal(freshPeer.accountId,peer.accountId);
 assert.throws(()=>platform.readSourceStreetCatalogRow(fresh.token,a),{code:'PLATFORM_ADMIN_REQUIRED'});
 assert.throws(()=>platform.readSourceStreetCatalogRow(freshPeer.token,b),{code:'PLATFORM_ADMIN_REQUIRED'});
 assert.throws(()=>platform.readShopRegistrationRevision(login.token,a),{code:'MASTER_SESSION_REQUIRED'});
 assert.throws(()=>platform.readShopRegistrationRevision(freshPeer.token,a),{code:'PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED'});
 await assert.rejects(platform.readCommittedOwnerBinding(login.token,a),{code:'MASTER_SESSION_REQUIRED'});
 await assert.rejects(platform.readCommittedOwnerBinding(fresh.token,a),{code:'D_MANAGED_REGISTRATION_UNAVAILABLE'});
 for(const s of [a,b])handles.push(await platform.serveStreet(admin,s));
 assert.deepEqual(await platform.readCommittedOwnerBinding(fresh.token,a),expectedOwnerBinding(a,ra));
 assert.deepEqual(await platform.readCommittedOwnerBinding(fresh.token,b),expectedOwnerBinding(b,rb));
 assert.deepEqual(platform.readShopRegistrationRevision(freshPeer.token,a),observed);
 assert.deepEqual(await platform.reconcileShop(fresh.token,a),ra);
 assert.deepEqual(await platform.reconcileShop(fresh.token,b),rb);
 assert.deepEqual(await platform.reconcileShop(freshPeer.token,a),{state:'pending',operationId:denied.operationId});
 assert.equal(platform.selectStreet(freshPeer.token,b).binding,null);
 assert.equal(await readFile(join(masterDirectory,'master-accounts.json'),'utf8'),rawMaster);
 assert.equal(await readFile(join(bindingDirectory,'shop-bindings.json'),'utf8'),rawBinding);
 assert.equal(platform.logoutMaster(fresh.token),true);
 await assert.rejects(platform.reconcileShop(fresh.token,a),{code:'MASTER_SESSION_REQUIRED'});
 await assert.rejects(platform.readCommittedOwnerBinding(fresh.token,a),{code:'MASTER_SESSION_REQUIRED'});
 t.diagnostic('E62_BINDING_OBSERVATION: '+JSON.stringify({twoDistinctWorlds:true,unboundDenied:true,pendingDenied:true,queuedRevocationDenied:true,stoppedDenied:true,reopenedReceiptVerified:true,ledgerUnchanged:true,ownerSessionIssued:false}));
 assert.equal(platform.selectStreet(freshPeer.token,a).registrationState,'pending');
 // Exercise the real HTTP transport against the same persisted service.
 const publicOrigin='https://platform.example.test';
 const thirdCredentials={loginName:'masterthree',password:'controlled third password 789'};
 let thirdAccount,thirdBinding;
 const transport=await startPlatformHttp({platform,publicOrigin,resolveAdministrator:id=>id===peer.accountId?admin:null});
 try{
  const call=(method,path,{data,session,origin=publicOrigin,csrf='1',host='platform.example.test',headers={}}={})=>new Promise((resolve,reject)=>{
   const payload=data===undefined?null:JSON.stringify(data);
   const req=httpRequest(transport.origin+path,{method,headers:{Host:host,Origin:origin,'X-Akimono-Csrf':csrf,
    ...(session?{Cookie:session}:{}),...(payload?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload)}:{}),...headers}},res=>{
     const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:JSON.parse(Buffer.concat(chunks))}));res.on('error',reject);
   });req.on('error',reject);req.end(payload);
  });
  const loginRoute='/api/platform/master/login',selectRoute='/api/platform/street/select',revisionRoute='/api/platform/shop/registration-revision';
  assert.equal((await call('POST',revisionRoute,{data:a})).status,401);
  assert.equal((await call('GET','/api/platform/streets')).status,401);
  assert.equal((await call('POST','/api/platform/shop/owner-binding',{data:a})).status,404);
  assert.equal((await call('POST',loginRoute,{data:credentials,origin:'https://evil.example'})).status,403);
  assert.equal((await call('POST',loginRoute,{data:credentials,csrf:'0'})).status,403);
  assert.equal((await call('POST',loginRoute,{data:credentials,host:'evil.example'})).status,403);
  assert.equal((await call('POST',loginRoute,{data:{...credentials,role:'admin'}})).status,400);
  const created=await call('POST','/api/platform/master/register',{data:thirdCredentials});
  assert.equal(created.status,201);
  assert.deepEqual(Object.keys(created.body).sort(),['accountId','loginName']);
  thirdAccount=created.body.accountId;assert.notEqual(thirdAccount,account.accountId);
  assert.equal((await call('POST','/api/platform/master/register',{data:thirdCredentials})).status,409);
  const loginHttp=await call('POST',loginRoute,{data:credentials});
  assert.equal(loginHttp.status,200);assert.equal(loginHttp.body.accountId,account.accountId);
  assert.deepEqual(Object.keys(loginHttp.body).sort(),['accountId','expiresAt']);
  const wire=loginHttp.headers['set-cookie'][0];
  assert.match(wire,/^__Host-akimono-master=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=28800$/);
  const session=wire.split(';')[0];
  assert.equal(loginHttp.headers['cache-control'],'no-store');
  assert.deepEqual((await call('POST',selectRoute,{session,data:a})).body.binding,{accountId:account.accountId,operatingStreetId:a.operatingStreetId,worldId:ra.worldId,shopId:100,bindingRevision:1});
  assert.equal((await call('POST',selectRoute,{session,data:{...a,accountId:peer.accountId}})).status,400);
  const boundRevision=await call('POST',revisionRoute,{session,data:a});
  assert.equal(boundRevision.status,409);assert.deepEqual(boundRevision.body,{code:'PLATFORM_SHOP_ALREADY_BOUND'});
  assert.equal((await call('POST',revisionRoute,{session,data:{...a,accountId:peer.accountId}})).status,400);
  assert.equal((await call('POST',revisionRoute,{session,data:a,csrf:'0'})).status,403);
  assert.equal((await call('POST',revisionRoute,{session,data:a,origin:'https://evil.example'})).status,403);
  assert.equal((await call('GET','/api/platform/streets',{session:session+'; '+session})).status,401);
  assert.equal((await call('GET','/api/platform/admin/streets',{session})).status,403);
  assert.equal((await call('POST','/api/platform/admin/street/open',{session,data:{operatingStreetId:'street-c',settingsVersionId:'standard-street-source-v1'}})).status,403);
  const peerHttp=await call('POST',loginRoute,{data:other});
  assert.equal(peerHttp.status,200);
  const adminSession=peerHttp.headers['set-cookie'][0].split(';')[0],c={operatingStreetId:'street-c'};
  assert.equal((await call('POST','/api/platform/admin/street/open',{session:adminSession,data:{...c,settingsVersionId:'standard-street-source-v1'}})).status,200);
  const serving=await call('POST','/api/platform/admin/street/serve',{session:adminSession,data:c});
  assert.equal(serving.status,200);assert.deepEqual(serving.body,{...c,serving:true});
  const activation=await call('POST','/api/platform/admin/street/activate',{session:adminSession,data:c});
  assert.equal(activation.status,200);assert.equal(activation.body.state,'active');
  const firstRevision=await call('POST',revisionRoute,{session,data:c});
  const chosenC=(await call('POST',selectRoute,{session,data:c})).body;
  assert.equal(firstRevision.status,200);assert.equal(firstRevision.headers['cache-control'],'no-store');
  assert.deepEqual(firstRevision.body,{...c,worldId:chosenC.worldId,expectedRevision:1});
  const reg=await call('POST','/api/platform/shop/register',{session,data:{...c,registration:{...body,expectedRevision:firstRevision.body.expectedRevision}}});
  assert.equal(reg.status,200);assert.equal(reg.body.state,'committed');assert.equal(reg.body.receipt.shopId,100);
  thirdBinding=reg.body;
  assert.deepEqual((await call('POST','/api/platform/shop/reconcile',{session,data:c})).body,reg.body);
  assert.equal((await call('POST',selectRoute,{session:adminSession,data:c})).body.binding,null);
  assert.equal((await call('GET','/api/platform/admin/due',{session:adminSession})).status,200);
  const peerRevision=await call('POST',revisionRoute,{session:adminSession,data:c});
  assert.equal(peerRevision.status,200);assert.deepEqual(peerRevision.body,{...c,worldId:chosenC.worldId,expectedRevision:2});
  assert.equal((await call('POST','/api/platform/admin/street/stop',{session:adminSession,data:c})).body.serving,false);
  const stoppedRevision=await call('POST',revisionRoute,{session:adminSession,data:c});
  assert.equal(stoppedRevision.status,503);assert.deepEqual(stoppedRevision.body,{code:'PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED'});
  const logout=await call('POST','/api/platform/master/logout',{session,data:{}});
  assert.equal(logout.status,200);assert.match(logout.headers['set-cookie'][0],/Max-Age=0$/);
  assert.equal((await call('GET','/api/platform/master',{session})).status,401);
  assert.equal((await call('POST',revisionRoute,{session,data:c})).status,401);
  // Global auth admission remains bounded even across changing forwarded IPs.
  let limited=false;
  for(let i=0;i<25;i++){
   const bad=await call('POST',loginRoute,{data:{loginName:'unknown',password:'incorrect password'},headers:{'X-Forwarded-For':'203.0.113.'+(i+1)}});
   if(bad.status===429){limited=true;break}
   assert.equal(bad.status,401);
  }
  assert.equal(limited,true);
 }finally{await transport.close()}
 for(const h of handles)await h.close();
 platform.close();
 assert.throws(()=>privateCatalog(a.operatingStreetId),{code:'PLATFORM_SERVICE_CLOSED'});
 platform=open('open');
 assert.deepEqual(independentIdentity.readDirectoryIdentity(a),platform.readSourceStreetDirectoryIdentity(admin,a));
 assert.deepEqual(privateCatalog(b.operatingStreetId),{...b,worldId:rb.worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',state:'active',lifecycleRevision:1});
 assert.throws(()=>privateCatalog('street-c'),{code:'SOURCE_STREET_BINDING_UNAVAILABLE'});
 assert.deepEqual(platform.readSourceStreetDirectoryIdentity(admin,b).otherDir,['old_a','old_b']);
 assert.deepEqual(platform.readSourceStreetDirectoryIdentity(admin,a).streets.map(x=>x.worldId),[rb.worldId,ra.worldId]);
 assert.throws(()=>platform.readSourceStreetDirectoryIdentity(admin,{operatingStreetId:'street-c'}),{code:'SOURCE_STREET_BINDING_UNAVAILABLE'});
 assert.equal(await readFile(sourceStreetConfigurationFile,'utf8'),sourceConfigBytes);
 const restartedThird=await platform.loginMaster(thirdCredentials);
 assert.equal(restartedThird.accountId,thirdAccount);
 const restartedOwner=await platform.loginMaster(credentials);
 assert.equal(platform.listStreets(restartedOwner.token).length,3);
 assert.equal(platform.selectStreet(restartedOwner.token,{operatingStreetId:'street-c'}).binding.shopId,100);
 const cHandle=await platform.serveStreet(admin,{operatingStreetId:'street-c'});handles.push(cHandle);
 assert.deepEqual(await platform.reconcileShop(restartedOwner.token,{operatingStreetId:'street-c'}),thirdBinding);
 assert.equal(platform.selectStreet(restartedThird.token,{operatingStreetId:'street-c'}).binding,null);
 for(const h of handles)await h.close();
 platform.close();
 // Exercise actual trusted startup entry, reopening all persistent namespaces.
 const server=await startPlatformServer({publicOrigin,serviceOptions:{authorizeAdministrator:x=>x===admin,
  masterDirectory,masterMode:'open',bindingDirectory,bindingMode:'open',metadataDirectory,metadataMode:'open',worldRoot,runtimePin}});
 try{assert.match(server.origin,/^http:\/\/127\.0\.0\.1:\d+$/)}finally{await server.close()}
 // A real TLS listener with one shared origin and a separate non-platform
 // route. Certificate material is ephemeral test-only, never a deployment pin.
 platform=open('open');
 const keyPath=join(root,'tls-key.pem'),certPath=join(root,'tls-cert.pem');
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1',
  '-subj','/CN=platform.example.test','-addext','subjectAltName=DNS:platform.example.test',
  '-keyout',keyPath,'-out',certPath],{stdio:'ignore'});
 const cert=await readFile(certPath),key=await readFile(keyPath);
 const endpoint=createPlatformHttpEndpoint({platform,publicOrigin,resolveAdministrator:id=>id===peer.accountId?admin:null});
 const ingress=createHttpsServer({key,cert,maxHeaderSize:8192,requestTimeout:15000,headersTimeout:10000},(req,res)=>{
  if(isPlatformHttpRequest(req)){void endpoint.handle(req,res);return}
  res.writeHead(req.url==='/health'?200:404,{'Content-Type':'application/json'});
  res.end(JSON.stringify({nonPlatform:true}));
 });
 ingress.setTimeout(15000,socket=>socket.destroy());
 ingress.keepAliveTimeout=1000;
 await new Promise((resolve,reject)=>{ingress.once('error',reject);ingress.listen(0,'127.0.0.1',resolve)});
 try{
  const tlsCall=(method,path,{data,session,origin=publicOrigin,host='platform.example.test'}={})=>new Promise((resolve,reject)=>{
   const payload=data===undefined?null:JSON.stringify(data);
   const req=httpsRequest({hostname:'127.0.0.1',port:ingress.address().port,servername:'platform.example.test',
    ca:cert,rejectUnauthorized:true,method,path,headers:{Host:host,Origin:origin,'X-Akimono-Csrf':'1',
     ...(session?{Cookie:session}:{}),...(payload?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload)}:{})}},res=>{
    // IncomingMessage.socket can be detached by the agent before 'end'.
    // Capture the actual verified TLS socket while the response is attached.
    const authorized=res.socket?.authorized;
    const chunks=[];res.on('data',c=>chunks.push(c));res.on('error',reject);
    res.on('aborted',()=>reject(new Error('TLS response aborted')));
    res.on('end',()=>{try{
     assert.equal(authorized,true,'TLS peer must be certificate verified');
     resolve({status:res.statusCode,body:JSON.parse(Buffer.concat(chunks)),headers:res.headers,authorized});
    }catch(error){reject(error)}});
   });req.on('error',reject);req.setTimeout(15000,()=>req.destroy(new Error('TLS request timeout')));req.end(payload);
  });
  assert.deepEqual((await tlsCall('GET','/health')).body,{nonPlatform:true});
  assert.equal((await tlsCall('GET','/api/platform?unknown')).status,404);
  assert.equal((await tlsCall('GET','/api/platform/unknown')).status,404);
  const login=await tlsCall('POST','/api/platform/master/login',{data:credentials});
  assert.equal(login.status,200);assert.equal(login.authorized,true);
  assert.equal(login.body.accountId,account.accountId);
  assert.deepEqual(Object.keys(login.body).sort(),['accountId','expiresAt']);
  const session=login.headers['set-cookie'][0].split(';')[0];
  assert.match(login.headers['set-cookie'][0],/Secure; HttpOnly; SameSite=Strict/);
  assert.equal((await tlsCall('POST','/api/platform/street/select',{session,data:a,origin:'https://evil.example'})).status,403);
  assert.equal((await tlsCall('GET','/api/platform/master',{session,host:'evil.example'})).status,403);
  assert.equal((await tlsCall('GET','/api/platform/admin/streets',{session})).status,403);
  assert.equal((await tlsCall('GET','/api/platform/admin/runtime',{session})).status,403);
  assert.equal((await tlsCall('GET','/api/platform/admin/runtime')).status,401);
  const administrator=await tlsCall('POST','/api/platform/master/login',{data:other});
  assert.equal(administrator.status,200);
  const adminSession=administrator.headers['set-cookie'][0].split(';')[0];
  const c={operatingStreetId:'street-c'};
  const runtime=async()=>{
   const result=await tlsCall('GET','/api/platform/admin/runtime',{session:adminSession});
   assert.equal(result.status,200);assert.equal(result.authorized,true);
   assert.equal(result.body.length,3);
   return result.body;
  };
  const initial=await runtime();
  for(const row of initial)assert.deepEqual(row,{operatingStreetId:row.operatingStreetId,state:'active',
   lifecycleRevision:1,runtimeState:'not-attached',sourceTimeAvailable:false,ownedByEndpoint:false});
  assert.equal((await tlsCall('POST','/api/platform/admin/street/serve',{session:adminSession,data:c})).status,200);
  const live=await runtime();
  assert.deepEqual(live.find(row=>row.operatingStreetId===c.operatingStreetId),
   {...c,state:'active',lifecycleRevision:1,runtimeState:'serving',sourceTimeAvailable:false,ownedByEndpoint:true});
  assert.deepEqual(live.filter(row=>row.operatingStreetId!==c.operatingStreetId),initial.filter(row=>row.operatingStreetId!==c.operatingStreetId));
  const verifiedRevision=await tlsCall('POST','/api/platform/shop/registration-revision',{session:adminSession,data:c});
  assert.equal(verifiedRevision.authorized,true);assert.equal(verifiedRevision.status,200);
  assert.deepEqual(verifiedRevision.body,{...c,worldId:thirdBinding.worldId,expectedRevision:2});
  const repeats=await Promise.all([0,1].map(()=>tlsCall('POST','/api/platform/shop/register',{session,data:{...c,registration:body}})));
  for(const repeat of repeats){assert.equal(repeat.status,200);assert.deepEqual(repeat.body,thirdBinding)}
  assert.equal((await tlsCall('POST','/api/platform/street/select',{session:adminSession,data:c})).body.binding,null);
  assert.equal((await tlsCall('POST','/api/platform/admin/street/stop',{session:adminSession,data:c})).body.serving,false);
  assert.deepEqual(await runtime(),initial);
  assert.equal((await tlsCall('POST','/api/platform/master/logout',{session,data:{}})).status,200);
  assert.equal((await tlsCall('GET','/api/platform/master',{session})).status,401);
  endpoint.beginClose();
  assert.equal((await tlsCall('GET','/api/platform/master',{session:adminSession})).status,503);
  assert.equal((await tlsCall('GET','/health')).status,200);
 }finally{
  endpoint.beginClose();
  await new Promise((resolve,reject)=>ingress.close(error=>error?reject(error):resolve()));
  await endpoint.close();
  platform.close();
 }
 t.diagnostic('E3.7.3 verified TLS shared-origin endpoint, persisted binding retry and separate non-platform route; no actual F UI or D actor grant');
 t.diagnostic('real E master credential ledger, opaque sessions, two actual D first registrations, durable binding and restart reconciliation; no D game-session grant or time submission');
});
