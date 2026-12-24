import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {getAccountWorldRuntimePin} from '../../scripts/dev-local-account.mjs';
import {createPlatformService} from '../../src/platform/platform-service.mjs';

// D111 provides the existing E street-opening runtime; the separate fixed
// D198 checkout provides the real common publisher. The signed directory
// callback below is deliberately controlled, not a live managed account port.
test('E41 actual E durable catalog with fixed D198 signed directory and independent configuration fences', {timeout:240000},async t=>{
 const d=process.env.E_D198_ROOT;
 assert.ok(path.isAbsolute(d));
 const {createSignedDirectoryCommonBoxPublisher}=await import(pathToFileURL(path.join(d,'modern/src/r4-identity-bound-common-box.mjs')).href);
 const read=p=>fs.readFileSync(path.join(d,'modern/tests/original-perl',p),'utf8');
 const sources={wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:fs.readFileSync(path.join(d,'_config.cgi'),'utf8'),time:read('pinned-time.cgi')};
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'e41-d198-')));
 const dirs=['masters','bindings','streets','worlds','deployment'].map(n=>path.join(root,n));
 for(const dir of dirs)fs.mkdirSync(dir,{mode:0o700});
 const [masterDirectory,bindingDirectory,metadataDirectory,worldRoot,deployment]=dirs;
 const admin=Object.freeze({}),runtimePin=await getAccountWorldRuntimePin(),handles=[];
 const selections=[{operatingStreetId:'street-a'},{operatingStreetId:'street-b'}];
 let sourceStreetConfigurationFile,commonNamespaceObservation,platform;
 const open=mode=>createPlatformService({authorizeAdministrator:x=>x===admin,masterDirectory,masterMode:mode,bindingDirectory,bindingMode:mode,metadataDirectory,metadataMode:mode,worldRoot,runtimePin,sourceStreetConfigurationFile,commonNamespaceObservation});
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
 const codes=['old_a','old_b'],names=['A','B'];
 const bindings=selections.map((s,i)=>({...s,worldId:platform.selectStreet(login.token,s).worldId,scriptName:'/game/'+codes[i]+'/main.cgi'}));
 assert.notEqual(bindings[0].worldId,bindings[1].worldId);
 for(const h of handles)await h.close();
 platform.close();
 sourceStreetConfigurationFile=path.join(deployment,'source.json');
 const otherDir=['old_b','old_a'],configuration={version:1,bindings,otherDirs:selections.map(s=>({...s,otherDir}))};
 const configBytes=JSON.stringify(configuration);
 fs.writeFileSync(sourceStreetConfigurationFile,configBytes,{mode:0o600});
 const dConfig=path.join(deployment,'d-source.json');
 fs.writeFileSync(dConfig,configBytes,{mode:0o600});
 assert.notEqual(dConfig,sourceStreetConfigurationFile);
 assert.deepEqual(JSON.parse(fs.readFileSync(dConfig,'utf8')),JSON.parse(fs.readFileSync(sourceStreetConfigurationFile,'utf8')));
 const now=1000000,namespace='e41-d198-controlled',directory=path.join(root,'common');
 const row=(i,secret='private-secret')=>[codes[i]+'-owner',names[i],100,'private-time','private-ip','private-agent',secret].join('\t')+'\n';
 const directoryBindings=bindings.map((b,i)=>{
  const dir=path.join(root,'physical-'+i);fs.mkdirSync(dir,{mode:0o700});
  const file=path.join(dir,'user.cgi');fs.writeFileSync(file,row(i),{mode:0o600});fs.utimesSync(file,now-1,now-1);
  return {operatingStreetId:b.operatingStreetId,worldId:b.worldId,sourceStreetCode:codes[i],file,label:names[i]};
 });
 let point=null,fault=null,a,b,generation=1,armAnchorDrift=false;
 const changedBytes=JSON.stringify({...configuration,otherDirs:selections.map(s=>({...s,otherDir:['old_a','old_b']}))});
 const changeD=()=>fs.writeFileSync(dConfig,changedBytes);
 const restoreD=()=>fs.writeFileSync(dConfig,configBytes);
 const anchor={read(){
  if(armAnchorDrift){armAnchorDrift=false;changeD();}
  return point;
 },advance({expected,next}){
  assert.deepEqual(expected,point);point=structuredClone(next);
  if(fault==='anchor-postcommit')changeD();
  return true;
 }};
 commonNamespaceObservation={namespace,readCommitted:()=>a.readCommitted()};
 platform=open('open');
 const readActiveStreet=id=>platform.readSourceStreetCatalogRow(admin,{operatingStreetId:id});
 const publisher=(i,createFresh=false)=>createSignedDirectoryCommonBoxPublisher({
  directory,namespace,key:Buffer.alloc(32,74),sources,createFresh,anchor,localize:k=>k,
  directoryBindings,loginSource:read('pinned-login.cgi'),sourceConfigurationFile:dConfig,
  operatingStreetId:bindings[i].operatingStreetId,readActiveStreet,
  readCommittedDirectory(member){
   const index=bindings.findIndex(x=>x.operatingStreetId===member.operatingStreetId);
   assert.ok(index>=0);assert.equal(member.worldId,bindings[index].worldId);
   return {worldId:member.worldId,streetId:'stan',ruleModuleId:member.ruleModuleId,generation,revision:7,shops:[{id:100,name:names[index]}]};
  },
  readContext({phase}){
   const worldId=bindings[i].worldId,ownerName=codes[i]+'-owner';
   const world={schema:'akimono.memory-world.v2',worldId,streetId:'stan',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:ownerName,shopname:names[i]}]};
   const actor={worldId,streetId:'stan',revision:7,shopId:100,ownerName};
   if(fault==='physical'&&phase==='late-locked'){
    const p=directoryBindings[0].file;fs.writeFileSync(p,row(0,'changed-secret'));fs.utimesSync(p,now-1,now-1);
   }
   if(fault==='generation'&&phase==='late-locked')generation++;
   if(fault==='e-configuration'&&phase==='late-locked')fs.writeFileSync(sourceStreetConfigurationFile,changedBytes);
   if(fault==='d-configuration'&&phase==='late-locked')changeD();
   // inbox stages only after its late-locked revalidation, not early-locked.
   if(fault==='anchor-prepublish'&&phase==='late-locked')armAnchorDrift=true;
   return {world,actor,sourceStreetCode:codes[i]};
  }
 });
 a=publisher(0,true);b=publisher(1);
 const run=(p,v,command)=>p.runPostal({expectedVersion:v,body:{expectedRevision:7,command}});
 const observe=()=>selections.map(s=>platform.readCommonNamespaceObservation(admin,s));
 const files=()=>fs.readdirSync(path.join(directory,'generations')).sort();
 const noLock=()=>assert.equal(fs.existsSync(path.join(directory,'common.lock')),false);
 const dChanged=/D197 SOURCE_STREET_CONFIGURATION_CHANGED/;
 const inbox={kind:'inbox'};
 assert.deepEqual(observe().map(x=>x.point.version),[0,0]);
 // Format-only independent files preserve the already reviewed semantics.
 fs.writeFileSync(dConfig,JSON.stringify(configuration,null,2)+'\n');
 assert.equal(run(a,0,{kind:'send',toTown:'old_b',toId:100,title:'',msg:'hello'}).receipt.reloadVerified,true);
 const committed=a.readCommitted(),record=JSON.parse(fs.readFileSync(path.join(directory,'generations',committed.digest,'record.json'),'utf8'));
 assert.deepEqual(record.value.operation.directory.otherDir,otherDir);
 assert.deepEqual(record.value.operation.directory.entries[0].file.shops,[{id:100,name:'B'}]);
 assert.equal(record.value.operation.directory.entries[0].file.sha256,createHash('sha256').update(fs.readFileSync(directoryBindings[1].file)).digest('hex'));
 assert.ok(!JSON.stringify(record).includes('private-secret'));
 assert.deepEqual(observe().map(x=>x.point.version),[1,1]);
 const before=structuredClone(point),priorFiles=files();
 const unchanged=()=>{assert.deepEqual(point,before);assert.deepEqual(files(),priorFiles);noLock()};
 fault='physical';assert.throws(()=>run(b,1,inbox),/STALE_COMMON_CONTEXT/);unchanged();
 fault='generation';assert.throws(()=>run(b,1,inbox),/SIGNED_POSTAL_DIRECTORY_MISMATCH/);unchanged();
 assert.deepEqual(a.readCommitted(),committed);
 fault='e-configuration';assert.throws(()=>run(b,1,inbox),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});unchanged();
 assert.deepEqual(b.readCommitted(),committed); // D's independent file has not changed.
 fs.writeFileSync(sourceStreetConfigurationFile,configBytes);
 assert.throws(()=>readActiveStreet('street-a'),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 assert.throws(observe,{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 fault=null;platform.close();platform=open('open');
 assert.deepEqual(observe().map(x=>x.point.version),[1,1]);
 fault='d-configuration';assert.throws(()=>run(b,1,inbox),dChanged);unchanged();
 restoreD();assert.throws(()=>b.readCommitted(),dChanged);
 assert.deepEqual(observe().map(x=>x.point.version),[1,1]); // E did not observe a change to its file.
 fault=null;b=publisher(1);
 fault='anchor-prepublish';assert.throws(()=>run(b,1,inbox),dChanged);assert.equal(armAnchorDrift,false);unchanged();
 restoreD();assert.throws(()=>b.readCommitted(),dChanged);
 assert.deepEqual(a.readCommitted(),committed);
 fault=null;b=publisher(1);
 assert.equal(run(b,1,inbox).version,2);
 assert.deepEqual(observe().map(x=>x.point.version),[2,2]);
 fault='anchor-postcommit';
 const final=run(b,2,{kind:'send',toTown:'old_a',toId:100,title:'',msg:'reply'});
 assert.equal(final.version,3);assert.equal(final.receipt.reloadVerified,true);noLock();
 assert.throws(()=>b.readCommitted(),dChanged);
 restoreD();fault=null;
 assert.throws(()=>b.readCommitted(),dChanged);
 b=publisher(1);assert.equal(b.readCommitted().digest,final.receipt.digest);
 assert.deepEqual(observe().map(x=>x.point.version),[3,3]);
 assert.ok(observe().every(x=>x.committable===false));
 t.diagnostic('E_D198_ACTUAL_CATALOG_PAIRING: '+JSON.stringify({initial:0,committed:1,reopened:2,postCommit:3,physicalDriftRejected:true,controlledSignedGenerationDriftRejected:true,independentEAndDConfigurationFences:true,prepublicationAnchorDriftRejected:true,postPointerReceiptPreserved:true,controlledSignedScopeActorClockAnchor:true,committable:false}));
});
