import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {getAccountWorldRuntimePin} from '../../scripts/dev-local-account.mjs';
import {createPlatformService} from '../../src/platform/platform-service.mjs';

// D111 opens actual E worlds; D199 independently observes source payout files.
// Period rows/revision/clock/common version are deliberately controlled inputs.
test('E actual durable two-street catalog with fixed D199 payout observation', {timeout:240000},async t=>{
 const d=process.env.E_D199_ROOT;
 assert.ok(path.isAbsolute(d));
 const {createPhysicalDragonBalanceReader}=await import(pathToFileURL(path.join(d,'modern/src/r4-physical-dragon-balance.mjs')).href);
 const read=p=>fs.readFileSync(path.join(d,'modern/tests/original-perl',p),'utf8');
 const sources={periodSource:read('period.cgi'),turnSource:read('inc-turn.cgi'),funcSource:read('inc-func.cgi'),configSource:fs.readFileSync(path.join(d,'_config.cgi'),'utf8')};
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'e-d199-')));
 const dirs=['masters','bindings','streets','worlds','deployment','common'].map(n=>path.join(root,n));
 for(const dir of dirs)fs.mkdirSync(dir,{mode:0o700});
 const [masterDirectory,bindingDirectory,metadataDirectory,worldRoot,deployment,commonDirectory]=dirs;
 const admin=Object.freeze({}),runtimePin=await getAccountWorldRuntimePin(),handles=[];
 const selections=[{operatingStreetId:'street-a'},{operatingStreetId:'street-b'}],codes=['old_a','old_b'];
 let sourceStreetConfigurationFile,platform;
 const open=mode=>createPlatformService({authorizeAdministrator:x=>x===admin,masterDirectory,masterMode:mode,bindingDirectory,bindingMode:mode,metadataDirectory,metadataMode:mode,worldRoot,runtimePin,sourceStreetConfigurationFile});
 t.after(async()=>{try{for(const h of handles)await h.close();platform?.close()}finally{fs.rmSync(root,{recursive:true,force:true})}});
 platform=open('create');
 const credentials={loginName:'masterone',password:'controlled master password 123'};
 await platform.registerMaster(credentials);
 const login=await platform.loginMaster(credentials);
 for(const s of selections){
  await platform.openStreet(admin,{...s,settingsVersionId:'standard-street-source-v1'});
  handles.push(await platform.serveStreet(admin,s));
  await platform.activateStreet(admin,s);
 }
 const bindings=selections.map((s,i)=>({...s,worldId:platform.selectStreet(login.token,s).worldId,scriptName:'/game/'+codes[i]+'/main.cgi'}));
 assert.notEqual(bindings[0].worldId,bindings[1].worldId);
 while(handles.length)await handles.pop().close();
 platform.close();
 sourceStreetConfigurationFile=path.join(deployment,'source.json');
 const configuration={version:1,bindings,otherDirs:selections.map(s=>({...s,otherDir:['old_b','old_a']}))};
 const configBytes=JSON.stringify(configuration);
 fs.writeFileSync(sourceStreetConfigurationFile,configBytes,{mode:0o600});
 platform=open('open');
 const readActiveStreet=id=>platform.readSourceStreetCatalogRow(admin,{operatingStreetId:id});
 assert.throws(()=>platform.readSourceStreetCatalogRow({},selections[0]),{code:'PLATFORM_ADMIN_REQUIRED'});
 for(const b of bindings)assert.equal(readActiveStreet(b.operatingStreetId).worldId,b.worldId);
 const files=codes.map(code=>path.join(commonDirectory,'drapay-'+code+'.cgi'));
 const write=(i,bytes)=>{fs.writeFileSync(files[i],bytes,{mode:0o600});fs.utimesSync(files[i],129599,129599)};
 const contexts=bindings.map((b,i)=>({periodScope:{worldId:b.worldId,streetId:'stan',revision:9,generation:4,periodBoundarySeconds:129600,observedAtSeconds:129605},
  commonScope:{namespace:'controlled-common',version:7,sourceStreetCode:codes[i]},sortedShops:[{id:2,money:1000,dragon:0,drmoney:0,saletoday:0,paytoday:0},{id:1,money:2000,dragon:250,drmoney:0,saletoday:0,paytoday:0}]}));
 const refusal=/DRAGON_PAYOUT_OBSERVATION_UNAVAILABLE/;
 let hook=null;
 const reader=i=>createPhysicalDragonBalanceReader({commonDirectory,sourceConfigurationFile:sourceStreetConfigurationFile,operatingStreetId:bindings[i].operatingStreetId,readActiveStreet,readPeriodContext(){hook?.(i);return contexts[i]},sources});
 const a=reader(0),b=reader(1);
 write(0,'1\t100\n2\t-300\n');
 assert.deepEqual(b.read().expectedCommon.files,{'drapay-old_b':{status:'absent'}});
 write(1,'');
 assert.deepEqual(b.read().operations,[{kind:'unlink-live-attempt',file:'drapay-old_b',sourceIgnoresReturn:true}]);
 write(1,'1\t900\n');
 const before=structuredClone(contexts),resultA=a.read(),resultB=b.read();
 assert.deepEqual(resultA.shopDragonChanges,[{id:2,before:0,after:-300},{id:1,before:250,after:350}]);
 assert.deepEqual(resultB.shopDragonChanges,[{id:2,before:0,after:0},{id:1,before:250,after:1150}]);
 for(const [i,result] of [resultA,resultB].entries()){
  assert.equal(result.scope.worldId,bindings[i].worldId);
  assert.deepEqual(result.expectedCommon.files,{['drapay-'+codes[i]]:{status:'present',bytes:fs.readFileSync(files[i],'utf8'),mtime:129599}});
  assert.equal(result.committable,false);assert.equal(result.commonWritten,false);assert.equal(result.worldStateWritten,false);assert.equal(result.dataWrite,false);
 }
 assert.deepEqual(contexts,before);
 contexts[0].periodScope.worldId=bindings[1].worldId;
 assert.throws(()=>a.read(),refusal);
 contexts[0].periodScope.worldId=bindings[0].worldId;
 assert.equal(a.read().ok,true);
 // A peer payout change during A's confirmation is not an A-local
 // physical change. No global atomicity or cross-street payout is inferred.
 let confirmations=0;
 hook=i=>{if(i===0&&++confirmations===2)write(1,'1\t700\n')};
 assert.deepEqual(a.read(),resultA);
 assert.equal(confirmations,2);hook=null;
 assert.deepEqual(b.read().shopDragonChanges,[{id:2,before:0,after:0},{id:1,before:250,after:950}]);
 // A local change at the same mtime must not yield a mixed result.
 confirmations=0;
 hook=i=>{if(i===0&&++confirmations===2)write(0,'1\t120\n2\t-300\n')};
 assert.throws(()=>a.read(),refusal);
 assert.equal(confirmations,2);hook=null;
 assert.deepEqual(a.read().shopDragonChanges,[{id:2,before:0,after:-300},{id:1,before:250,after:370}]);
 assert.equal(fs.readFileSync(files[0],'utf8'),'1\t120\n2\t-300\n');
 // Invalid local bytes are not absence and do not poison a peer reader.
 write(1,Buffer.from([0xff]));
 assert.throws(()=>b.read(),refusal);
 assert.equal(a.read().ok,true);
 assert.deepEqual(fs.readFileSync(files[1]),Buffer.from([0xff]));
 write(0,'1\t100\n2\t-300\n');write(1,'1\t900\n');
 assert.deepEqual(a.read(),resultA);assert.deepEqual(b.read(),resultB);
 assert.deepEqual(contexts,before);
 // Observe changed deployment while the trusted period callback runs; the
 // D reader and E catalog must refuse; restoration is not automatic reopen.
 hook=i=>{if(i===0)fs.writeFileSync(sourceStreetConfigurationFile,JSON.stringify({...configuration,otherDirs:selections.map(s=>({...s,otherDir:['old_a','old_b']}))}))};
 assert.throws(()=>a.read(),refusal);
 assert.throws(()=>readActiveStreet('street-b'),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 fs.writeFileSync(sourceStreetConfigurationFile,configBytes);hook=null;
 assert.throws(()=>a.read(),refusal);
 assert.throws(()=>readActiveStreet('street-a'),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 platform.close();platform=open('open');
 assert.equal(reader(0).read().ok,true);assert.equal(reader(1).read().ok,true);
 assert.equal(fs.readFileSync(files[0],'utf8'),'1\t100\n2\t-300\n');
 assert.equal(fs.readFileSync(files[1],'utf8'),'1\t900\n');
 t.diagnostic('E_D199_ACTUAL_CATALOG_PAIRING: '+JSON.stringify({actualDistinctWorlds:true,sourceScopedFiles:true,absentVersusEmpty:true,crossWorldRejected:true,peerChangeIsolated:true,localChangeRejected:true,invalidLocalBytesRejected:true,observedConfigFenced:true,reviewedReopen:true,controlledPeriodContext:true,committable:false}));
});
