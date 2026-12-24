import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createPhysicalPostalDirectoryReader} from '../src/r4-physical-postal-directory.mjs';
import {createSignedDirectoryCommonBoxPublisher} from '../src/r4-identity-bound-common-box.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>fs.readFileSync(new URL(p,cwd),'utf8');
const sources={wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),time:read('pinned-time.cgi')};
const bindings=[
 {operatingStreetId:'street-a',worldId:'11111111-1111-4111-8111-111111111111',scriptName:'/game/old_a/main.cgi'},
 {operatingStreetId:'street-b',worldId:'22222222-2222-4222-8222-222222222222',scriptName:'/game/old_b/main.cgi'}
];
const otherDir=['old_b','old_a'],now=1000000,namespace='d196-fixture';
function fixture(t){
 const parent=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'d194-identity-')));
 t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
 const sourceConfigurationFile=path.join(parent,'source.json'),directory=path.join(parent,'common');
 fs.writeFileSync(sourceConfigurationFile,JSON.stringify({version:1,bindings,otherDirs:bindings.map(b=>({operatingStreetId:b.operatingStreetId,otherDir}))}),{mode:0o600});
 const rows=new Map(bindings.map(({operatingStreetId,worldId})=>[operatingStreetId,{operatingStreetId,worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',state:'active',lifecycleRevision:1}]));
 const settings={fault:null,phases:[],generation:1};let point=null;
 const directoryBindings=bindings.map((b,i)=>{
  const root=path.join(parent,'dir-'+i);fs.mkdirSync(root,{mode:0o700});
  const file=path.join(root,'user.cgi'),name=i===0?'A':'B',code=i===0?'old_a':'old_b';
  fs.writeFileSync(file,row(code,name,100),{mode:0o600});fs.utimesSync(file,now-1,now-1);
  return {operatingStreetId:b.operatingStreetId,worldId:b.worldId,sourceStreetCode:code,file,label:name};
 });
 // Controlled anchor only, not the production E provider.
 const anchor={read:()=>point,advance({expected,next}){assert.deepEqual(expected,point);point=structuredClone(next);return true;}};
 const open=(index,createFresh=false,overrides={})=>createSignedDirectoryCommonBoxPublisher({
  directory,namespace,key:Buffer.alloc(32,74),sources,createFresh,anchor,localize:k=>k,
  directoryBindings,loginSource:read('pinned-login.cgi'),
  readCommittedDirectory(member){
   const a=member.operatingStreetId==='street-a';
   return {worldId:member.worldId,streetId:'stan',ruleModuleId:member.ruleModuleId,generation:settings.generation,revision:7,shops:[{id:100,name:a?'A':settings.fault==='wrong-rows'?'wrong':'B'}]};
  },
  sourceConfigurationFile,operatingStreetId:bindings[index].operatingStreetId,readActiveStreet:id=>rows.get(id),
  readContext({version,phase}){
   settings.phases.push([phase,fs.existsSync(path.join(directory,'common.lock'))]);
   const code=index===0?'old_a':'old_b',worldId=bindings[index].worldId,ownerName=code+'-owner',shopname=index===0?'A':'B';
   const world={schema:'akimono.memory-world.v2',worldId,streetId:'stan',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:ownerName,shopname}]};
   const actor={worldId,streetId:'stan',revision:7,shopId:100,ownerName};
   if(settings.fault==='generation'&&phase==='late-locked')settings.generation++;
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

test('D196 signed public scope and physical rows must match; normal send and inbox retain D195 behavior',t=>{
 const f=fixture(t),before=f.a.readCommitted();
 f.settings.fault='wrong-rows';assert.throws(f.send,/SIGNED_POSTAL_DIRECTORY_MISMATCH/);
 assert.deepEqual(f.a.readCommitted(),before);assert.equal(fs.existsSync(lock(f)),false);
 f.settings.fault=null;assert.equal(f.send().version,1);
 assert.equal(f.run(f.b,1,{kind:'inbox'}).version,2);
});
test('D196 signed generation drift at late lock rejects even when physical bytes and public rows are unchanged',t=>{
 const f=fixture(t);f.send();const before=f.a.readCommitted();
 f.settings.fault='generation';assert.throws(()=>f.run(f.b,1,{kind:'inbox'}),/SIGNED_POSTAL_DIRECTORY_MISMATCH/);
 assert.deepEqual(f.a.readCommitted(),before);assert.equal(fs.existsSync(lock(f)),false);
 f.settings.fault=null;assert.equal(f.run(f.b,1,{kind:'inbox'}).version,2);
});
test('D196 scope rejects mismatched revision and unavailable or injected private rows',t=>{
 const f=fixture(t),before=f.a.readCommitted();
 const base=member=>({worldId:member.worldId,streetId:'stan',ruleModuleId:member.ruleModuleId,generation:1,revision:7,shops:[{id:100,name:member.operatingStreetId==='street-a'?'A':'B'}]});
 for(const provider of [m=>({...base(m),revision:8}),()=>null,m=>({...base(m),ip:'private'}),m=>({...base(m),shops:[{...base(m).shops[0],ownerName:'private'}]})]){
  const p=f.open(0,false,{readCommittedDirectory:provider});
  assert.throws(()=>f.run(p,0,{kind:'send',toTown:'old_b',toId:100,title:'',msg:'hello'}),/SIGNED_POSTAL_DIRECTORY_MISMATCH/);
  assert.deepEqual(f.a.readCommitted(),before);assert.equal(fs.existsSync(lock(f)),false);
 }
});
