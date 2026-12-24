import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createPhysicalPostalDirectoryReader} from '../src/r4-physical-postal-directory.mjs';
import {createPhysicalDirectoryCommonBoxPublisher} from '../src/r4-identity-bound-common-box.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>fs.readFileSync(new URL(p,cwd),'utf8');
const sources={wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),time:read('pinned-time.cgi')};
const bindings=[
 {operatingStreetId:'street-a',worldId:'11111111-1111-4111-8111-111111111111',scriptName:'/game/old_a/main.cgi'},
 {operatingStreetId:'street-b',worldId:'22222222-2222-4222-8222-222222222222',scriptName:'/game/old_b/main.cgi'}
];
const otherDir=['old_b','old_a'],now=1000000,namespace='d195-fixture';
function fixture(t){
 const parent=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'d194-identity-')));
 t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
 const sourceConfigurationFile=path.join(parent,'source.json'),directory=path.join(parent,'common');
 fs.writeFileSync(sourceConfigurationFile,JSON.stringify({version:1,bindings,otherDirs:bindings.map(b=>({operatingStreetId:b.operatingStreetId,otherDir}))}),{mode:0o600});
 const rows=new Map(bindings.map(({operatingStreetId,worldId})=>[operatingStreetId,{operatingStreetId,worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',state:'active',lifecycleRevision:1}]));
 const settings={fault:null,phases:[]};let point=null;
 const directoryBindings=bindings.map((b,i)=>{
  const root=path.join(parent,'dir-'+i);fs.mkdirSync(root,{mode:0o700});
  const file=path.join(root,'user.cgi'),name=i===0?'A':'B',code=i===0?'old_a':'old_b';
  fs.writeFileSync(file,row(code,name,100),{mode:0o600});fs.utimesSync(file,now-1,now-1);
  return {operatingStreetId:b.operatingStreetId,worldId:b.worldId,sourceStreetCode:code,file,label:name};
 });
 // Controlled anchor only, not the production E provider.
 const anchor={read:()=>point,advance({expected,next}){assert.deepEqual(expected,point);point=structuredClone(next);return true;}};
 const open=(index,createFresh=false,overrides={})=>createPhysicalDirectoryCommonBoxPublisher({
  directory,namespace,key:Buffer.alloc(32,74),sources,createFresh,anchor,localize:k=>k,
  directoryBindings,loginSource:read('pinned-login.cgi'),
  sourceConfigurationFile,operatingStreetId:bindings[index].operatingStreetId,readActiveStreet:id=>rows.get(id),
  readContext({version,phase}){
   settings.phases.push([phase,fs.existsSync(path.join(directory,'common.lock'))]);
   const code=index===0?'old_a':'old_b',worldId=bindings[index].worldId,ownerName=code+'-owner',shopname=index===0?'A':'B';
   const world={schema:'akimono.memory-world.v2',worldId,streetId:'stan',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:ownerName,shopname}]};
   const actor={worldId,streetId:'stan',revision:7,shopId:100,ownerName};
   if(settings.fault==='late'&&phase==='late-locked'){
    const p=directoryBindings[0].file;fs.writeFileSync(p,row('old_a','A',100,'changed-secret'));fs.utimesSync(p,now-1,now-1);
   }
   return {world,actor,sourceStreetCode:code,...(settings.fault==='forged'?{directory:{status:'present'}}:{})};
  },...overrides
 });
 const a=open(0,true),b=open(1);
 const run=(p,v,command)=>p.runPostal({expectedVersion:v,body:{expectedRevision:7,command}});
 const send=()=>run(a,0,{kind:'send',toTown:'old_b',toId:100,title:'',msg:'hello'});
 return {a,b,open,run,send,settings,rows,directory,directoryBindings};
}

function row(code,name,id,secret='private-password-marker'){
 return [code+'-owner',name,id,'private-login-time','private-ip','private-agent',secret].join('\t')+'\n';
}
const lock=f=>path.join(f.directory,'common.lock');
test('D195 physical source directory participates in D publication with order, bytes hash, mtime and no secret retention',t=>{
 const f=fixture(t),p=f.directoryBindings[1].file;
 fs.appendFileSync(p,row('other','Second',101));fs.utimesSync(p,now-1,now-1);
 assert.equal(f.send().receipt.reloadVerified,true);
 const current=f.a.readCommitted(),record=JSON.parse(fs.readFileSync(path.join(f.directory,'generations',current.digest,'record.json'),'utf8'));
 const d=record.value.operation.directory;
 assert.deepEqual(d.otherDir,['old_b','old_a']);
 assert.deepEqual(d.entries[0].file.shops,[{id:100,name:'B'},{id:101,name:'Second'}]);
 assert.equal(d.entries[0].file.sha256,createHash('sha256').update(fs.readFileSync(p)).digest('hex'));
 assert.equal(d.entries[0].file.mtime,now-1);
 for(const privateValue of ['private-password-marker','private-login-time','private-ip','private-agent','other-owner'])
  assert.ok(!JSON.stringify(record).includes(privateValue));
 assert.deepEqual(f.open(0).readCommitted(),current);
});
test('D195 missing, malformed, symlink and forged projection fail closed without changing common generation',t=>{
 const f=fixture(t),before=f.a.readCommitted(),p=f.directoryBindings[1].file,good=fs.readFileSync(p);
 fs.unlinkSync(p);assert.throws(f.send,/POSTAL_DIRECTORY_UNAVAILABLE/);
 fs.symlinkSync(f.directoryBindings[0].file,p);assert.throws(f.send,/POSTAL_DIRECTORY_UNAVAILABLE/);fs.unlinkSync(p);
 fs.writeFileSync(p,'invalid',{mode:0o600});assert.throws(f.send,/POSTAL_DIRECTORY_UNAVAILABLE/);
 fs.writeFileSync(p,good);fs.utimesSync(p,now-1,now-1);
 f.settings.fault='forged';assert.throws(f.send,/COMMON_SOURCE_IDENTITY_MISMATCH/);
 assert.deepEqual(f.a.readCommitted(),before);assert.equal(fs.existsSync(lock(f)),false);
 f.settings.fault=null;assert.equal(f.send().version,1);
});
test('D195 late-lock reread rejects secret-only byte change even when public rows and mtime agree',t=>{
 const f=fixture(t);f.send();const before=f.a.readCommitted();
 f.settings.fault='late';assert.throws(()=>f.run(f.b,1,{kind:'inbox'}),/STALE_COMMON_CONTEXT/);
 assert.deepEqual(f.a.readCommitted(),before);assert.equal(fs.existsSync(lock(f)),false);
 f.settings.fault=null;assert.equal(f.run(f.b,1,{kind:'inbox'}).version,2);
});
test('D195 present zero is actual empty bytes, source identity and duplicate paths remain fenced',t=>{
 const f=fixture(t),reader=createPhysicalPostalDirectoryReader({bindings:f.directoryBindings,helperSource:sources.helper,loginSource:read('pinned-login.cgi')});
 const id={committable:false,otherDir,streets:[{operatingStreetId:'street-b',worldId:bindings[1].worldId,sourceStreetCode:'old_b'},{operatingStreetId:'street-a',worldId:bindings[0].worldId,sourceStreetCode:'old_a'}]};
 const p=f.directoryBindings[1].file;fs.truncateSync(p,0);fs.utimesSync(p,now-1,now-1);
 assert.deepEqual(reader({identity:id,namespace,version:0}).entries[0].file,{status:'present',sha256:createHash('sha256').update('').digest('hex'),mtime:now-1,shops:[]});
 assert.throws(()=>reader({identity:{...id,streets:[{...id.streets[0],worldId:bindings[0].worldId},id.streets[1]]},namespace,version:0}),/POSTAL_DIRECTORY_UNAVAILABLE/);
 assert.throws(()=>createPhysicalPostalDirectoryReader({bindings:[f.directoryBindings[0],{...f.directoryBindings[1],file:f.directoryBindings[0].file}],helperSource:sources.helper,loginSource:read('pinned-login.cgi')}),/POSTAL_DIRECTORY_UNAVAILABLE/);
});
