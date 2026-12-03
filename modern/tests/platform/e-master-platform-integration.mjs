import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {getAccountWorldRuntimePin} from '../../scripts/dev-local-account.mjs';
import {createPlatformService} from '../../src/platform/platform-service.mjs';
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
 function open(mode){return createPlatformService({authorizeAdministrator:x=>x===admin,masterDirectory,masterMode:mode,bindingDirectory,bindingMode:mode,metadataDirectory,metadataMode:mode,worldRoot,runtimePin})}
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
 assert.deepEqual(await Promise.all([a,b,a,b].map(s=>platform.registerShop(login.token,s,body,client))),[ra,rb,ra,rb]);
 const denied=await platform.registerShop(peerLogin.token,a,{...body,expectedRevision:2,ownerName:'peer',shopName:'peer shop'}, {...client,ip:'127.0.0.2'});
 assert.equal(denied.state,'denied');assert.equal(denied.code,'REGISTRATION_CAPACITY_NOT_REVIEWED');
 assert.equal(platform.selectStreet(peerLogin.token,a).registrationState,'pending');
 assert.equal(platform.selectStreet(peerLogin.token,b).registrationState,'unbound');
 const plan=platform.planDueStreets(admin);assert.equal(plan.due.length+plan.deferred.length,2);
 assert.equal(platform.readLiveSchedule(admin,a).generation,2);
 const rawMaster=await readFile(join(masterDirectory,'master-accounts.json'),'utf8');
 const rawBinding=await readFile(join(bindingDirectory,'shop-bindings.json'),'utf8');
 for(const secret of [credentials.password,other.password,body.password,login.token,peerLogin.token]){
  assert.ok(!rawMaster.includes(secret));assert.ok(!rawBinding.includes(secret));
 }
 for(const h of handles)await h.close();
 platform.close();platform=open('open');
 assert.equal(platform.readMaster(login.token),null);assert.equal(platform.readMaster(peerLogin.token),null);
 const fresh=await platform.loginMaster(credentials),freshPeer=await platform.loginMaster(other);
 assert.equal(fresh.accountId,account.accountId);assert.equal(freshPeer.accountId,peer.accountId);
 for(const s of [a,b])handles.push(await platform.serveStreet(admin,s));
 assert.deepEqual(await platform.reconcileShop(fresh.token,a),ra);
 assert.deepEqual(await platform.reconcileShop(fresh.token,b),rb);
 assert.deepEqual(await platform.reconcileShop(freshPeer.token,a),{state:'pending',operationId:denied.operationId});
 assert.equal(platform.selectStreet(freshPeer.token,b).binding,null);
 assert.equal(await readFile(join(masterDirectory,'master-accounts.json'),'utf8'),rawMaster);
 assert.equal(await readFile(join(bindingDirectory,'shop-bindings.json'),'utf8'),rawBinding);
 assert.equal(platform.logoutMaster(fresh.token),true);
 await assert.rejects(platform.reconcileShop(fresh.token,a),{code:'MASTER_SESSION_REQUIRED'});
 assert.equal(platform.selectStreet(freshPeer.token,a).registrationState,'pending');
 t.diagnostic('real E master credential ledger, opaque sessions, two actual D first registrations, durable binding and restart reconciliation; no D game-session grant or time submission');
});
