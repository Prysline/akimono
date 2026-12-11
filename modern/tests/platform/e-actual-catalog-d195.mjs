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
// D195 checkout provides the real common publisher. No shared live session
// authority, physical legacy writer or production anchor is implied.
test('E39 actual E durable catalog with fixed D195 physical common publisher', {timeout:240000},async t=>{
 const d=process.env.E_D195_ROOT;
 assert.ok(path.isAbsolute(d));
 const {createPhysicalDirectoryCommonBoxPublisher}=await import(pathToFileURL(path.join(d,'modern/src/r4-identity-bound-common-box.mjs')).href);
 const read=p=>fs.readFileSync(path.join(d,'modern/tests/original-perl',p),'utf8');
 const sources={wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:fs.readFileSync(path.join(d,'_config.cgi'),'utf8'),time:read('pinned-time.cgi')};
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'e39-d195-')));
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
 const now=1000000,namespace='e39-d195-controlled',directory=path.join(root,'common');
 const row=(i,secret='private-secret')=>[codes[i]+'-owner',names[i],100,'private-time','private-ip','private-agent',secret].join('\t')+'\n';
 const directoryBindings=bindings.map((b,i)=>{
  const dir=path.join(root,'physical-'+i);fs.mkdirSync(dir,{mode:0o700});
  const file=path.join(dir,'user.cgi');fs.writeFileSync(file,row(i),{mode:0o600});fs.utimesSync(file,now-1,now-1);
  return {operatingStreetId:b.operatingStreetId,worldId:b.worldId,sourceStreetCode:codes[i],file,label:names[i]};
 });
 let point=null,fault=null,a,b;
 const anchor={read:()=>point,advance({expected,next}){assert.deepEqual(expected,point);point=structuredClone(next);return true}};
 // The E service uses the actual D195 readCommitted port once constructed.
 commonNamespaceObservation={namespace,readCommitted:()=>a.readCommitted()};
 platform=open('open');
 const readActiveStreet=id=>platform.readSourceStreetCatalogRow(admin,{operatingStreetId:id});
 const publisher=(i,createFresh=false)=>createPhysicalDirectoryCommonBoxPublisher({
  directory,namespace,key:Buffer.alloc(32,74),sources,createFresh,anchor,localize:k=>k,
  directoryBindings,loginSource:read('pinned-login.cgi'),sourceConfigurationFile:sourceStreetConfigurationFile,
  operatingStreetId:bindings[i].operatingStreetId,readActiveStreet,
  readContext({phase}){
   const worldId=bindings[i].worldId,ownerName=codes[i]+'-owner';
   const world={schema:'akimono.memory-world.v2',worldId,streetId:'stan',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:ownerName,shopname:names[i]}]};
   const actor={worldId,streetId:'stan',revision:7,shopId:100,ownerName};
   if(fault==='physical'&&phase==='late-locked'){
    const p=directoryBindings[0].file;fs.writeFileSync(p,row(0,'changed-secret'));fs.utimesSync(p,now-1,now-1);
   }
   if(fault==='configuration'&&phase==='late-locked')
    fs.writeFileSync(sourceStreetConfigurationFile,JSON.stringify({...configuration,otherDirs:selections.map(s=>({...s,otherDir:['old_a','old_b']}))}));
   return {world,actor,sourceStreetCode:codes[i]};
  }
 });
 a=publisher(0,true);b=publisher(1);
 const run=(p,v,command)=>p.runPostal({expectedVersion:v,body:{expectedRevision:7,command}});
 const observe=()=>selections.map(s=>platform.readCommonNamespaceObservation(admin,s));
 assert.deepEqual(observe().map(x=>x.point.version),[0,0]);
 assert.equal(run(a,0,{kind:'send',toTown:'old_b',toId:100,title:'',msg:'hello'}).receipt.reloadVerified,true);
 const committed=a.readCommitted(),record=JSON.parse(fs.readFileSync(path.join(directory,'generations',committed.digest,'record.json'),'utf8'));
 assert.deepEqual(record.value.operation.directory.otherDir,otherDir);
 assert.deepEqual(record.value.operation.directory.entries[0].file.shops,[{id:100,name:'B'}]);
 assert.equal(record.value.operation.directory.entries[0].file.sha256,createHash('sha256').update(fs.readFileSync(directoryBindings[1].file)).digest('hex'));
 assert.ok(!JSON.stringify(record).includes('private-secret'));
 assert.deepEqual(observe().map(x=>x.point.version),[1,1]);
 const before=structuredClone(point);
 fault='physical';assert.throws(()=>run(b,1,{kind:'inbox'}),/STALE_COMMON_CONTEXT/);
 assert.deepEqual(a.readCommitted(),committed);assert.deepEqual(point,before);
 assert.equal(fs.existsSync(path.join(directory,'common.lock')),false);
 fault='configuration';assert.throws(()=>run(b,1,{kind:'inbox'}),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 assert.deepEqual(a.readCommitted(),committed);assert.deepEqual(point,before);
 assert.equal(fs.existsSync(path.join(directory,'common.lock')),false);
 fs.writeFileSync(sourceStreetConfigurationFile,configBytes);
 assert.throws(()=>readActiveStreet('street-a'),{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 assert.throws(observe,{code:'SOURCE_STREET_CONFIGURATION_CHANGED'});
 fault=null;platform.close();platform=open('open');
 a=publisher(0);b=publisher(1);
 assert.equal(run(b,1,{kind:'inbox'}).version,2);
 assert.deepEqual(observe().map(x=>x.point.version),[2,2]);
 assert.ok(observe().every(x=>x.committable===false));
 t.diagnostic('E_D195_ACTUAL_CATALOG_PAIRING: '+JSON.stringify({initial:0,committed:1,reopened:2,physicalDriftRejected:true,configurationDriftRejected:true,controlledActorClockAnchor:true,committable:false}));
});
