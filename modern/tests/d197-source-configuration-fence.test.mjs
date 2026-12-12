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
const otherDir=['old_b','old_a'],now=1000000,namespace='d197-fixture';
function fixture(t){
 const parent=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'d194-identity-')));
 t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
 const sourceConfigurationFile=path.join(parent,'source.json'),directory=path.join(parent,'common');
 fs.writeFileSync(sourceConfigurationFile,JSON.stringify({version:1,bindings,otherDirs:bindings.map(b=>({operatingStreetId:b.operatingStreetId,otherDir}))}),{mode:0o600});
 const rows=new Map(bindings.map(({operatingStreetId,worldId})=>[operatingStreetId,{operatingStreetId,worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',state:'active',lifecycleRevision:1}]));
 const settings={fault:null,phases:[],generation:1};let point=null;
 const original=fs.readFileSync(sourceConfigurationFile,'utf8');
 const change=()=>{const v=JSON.parse(original);v.otherDirs[0].otherDir.reverse();fs.writeFileSync(sourceConfigurationFile,JSON.stringify(v));};
 const restore=()=>fs.writeFileSync(sourceConfigurationFile,original);
 const directoryBindings=bindings.map((b,i)=>{
  const root=path.join(parent,'dir-'+i);fs.mkdirSync(root,{mode:0o700});
  const file=path.join(root,'user.cgi'),name=i===0?'A':'B',code=i===0?'old_a':'old_b';
  fs.writeFileSync(file,row(code,name,100),{mode:0o600});fs.utimesSync(file,now-1,now-1);
  return {operatingStreetId:b.operatingStreetId,worldId:b.worldId,sourceStreetCode:code,file,label:name};
 });
 // Controlled anchor only, not the production E provider.
 const anchor={read(){
  if(settings.armAnchorDrift){settings.armAnchorDrift=false;change();}
  return point;
 },advance({expected,next}){
  assert.deepEqual(expected,point);point=structuredClone(next);
  if(settings.fault==='anchor-postcommit')change();
  return true;
 }};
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
   if(settings.fault==='early-config'&&phase==='early-locked'||settings.fault==='late-config'&&phase==='late-locked')change();
   if(settings.fault==='generation'&&phase==='late-locked')settings.generation++;
   if(settings.fault==='anchor-prepublish'&&phase==='early-locked')settings.armAnchorDrift=true;
   if(settings.fault==='late'&&phase==='late-locked'){
    const p=directoryBindings[0].file;fs.writeFileSync(p,row('old_a','A',100,'changed-secret'));fs.utimesSync(p,now-1,now-1);
   }
   return {world,actor,sourceStreetCode:code,...(settings.fault==='forged'?{directory:{status:'present'}}:{})};
  },...overrides
 });
 const a=open(0,true),b=open(1);
 const run=(p,v,command)=>p.runPostal({expectedVersion:v,body:{expectedRevision:7,command}});
 const send=()=>run(a,0,{kind:'send',toTown:'old_b',toId:100,title:'',msg:'hello'});
 return {a,b,open,run,send,settings,rows,directory,directoryBindings,sourceConfigurationFile,original,change,restore};
}

function row(code,name,id,secret='private-password-marker'){
 return [code+'-owner',name,id,'private-login-time','private-ip','private-agent',secret].join('\t')+'\n';
}
const lock=f=>path.join(f.directory,'common.lock');


const changed=/SOURCE_STREET_CONFIGURATION_CHANGED/;
const files=f=>fs.readdirSync(path.join(f.directory,'generations')).sort();
function verifyUnchanged(f,before,priorFiles){
 assert.deepEqual(f.b.readCommitted(),before);
 assert.deepEqual(files(f),priorFiles);
 assert.equal(fs.existsSync(lock(f)),false);
}
test('D197 observed source configuration order drift permanently fences old instance, no new generation',t=>{
 const f=fixture(t),before=f.a.readCommitted(),priorFiles=files(f);
 f.change();assert.throws(f.send,changed);f.restore();
 assert.throws(f.send,changed);assert.throws(()=>f.a.readCommitted(),changed);
 verifyUnchanged(f,before,priorFiles);
 assert.equal(f.run(f.open(0),0,{kind:'send',toTown:'old_b',toId:100,title:'',msg:'hello'}).version,1);
});
test('D197 formatting-only startup configuration change does not alter source semantics',t=>{
 const f=fixture(t);fs.writeFileSync(f.sourceConfigurationFile,JSON.stringify(JSON.parse(f.original),null,2)+'\n');
 assert.equal(f.send().version,1);
 assert.equal(f.run(f.b,1,{kind:'inbox'}).version,2);
});
test('D197 early-lock configuration drift in context rejects before physical staging',t=>{
 const f=fixture(t),before=f.a.readCommitted(),priorFiles=files(f);
 f.settings.fault='early-config';assert.throws(f.send,changed);f.restore();
 verifyUnchanged(f,before,priorFiles);assert.throws(()=>f.a.readCommitted(),changed);
});
test('D197 late-lock configuration drift does not consume unread letter or create a generation',t=>{
 const f=fixture(t);f.send();const before=f.a.readCommitted(),priorFiles=files(f);
 f.settings.fault='late-config';assert.throws(()=>f.run(f.b,1,{kind:'inbox'}),changed);f.restore();
 assert.deepEqual(f.a.readCommitted(),before);assert.deepEqual(files(f),priorFiles);
 assert.equal(fs.existsSync(lock(f)),false);assert.throws(()=>f.b.readCommitted(),changed);
 f.settings.fault=null;assert.equal(f.run(f.open(1),1,{kind:'inbox'}).version,2);
});
test('D197 missing, malformed, unsafe configuration and locale callback drift are fenced before staging',t=>{
 const f=fixture(t),before=f.a.readCommitted(),priorFiles=files(f);
 for(const damage of [()=>fs.unlinkSync(f.sourceConfigurationFile),()=>fs.writeFileSync(f.sourceConfigurationFile,'{'),()=>fs.chmodSync(f.sourceConfigurationFile,0o644)]){
  const p=f.open(0);damage();assert.throws(()=>f.run(p,0,{kind:'send',toTown:'old_b',toId:100,title:'',msg:'hello'}),changed);
  f.restore();fs.chmodSync(f.sourceConfigurationFile,0o600);assert.throws(()=>p.readCommitted(),changed);
  verifyUnchanged(f,before,priorFiles);
 }
 const p=f.open(0,false,{localize:k=>{f.change();return k;}});
 assert.throws(()=>f.run(p,0,{kind:'send',toTown:'old_b',toId:100,title:'',msg:'hello'}),changed);
 f.restore();verifyUnchanged(f,before,priorFiles);assert.throws(()=>p.readCommitted(),changed);
});

test('D198 anchor pre-publication observation drift fences before staging and preserves prior generation',t=>{
 const f=fixture(t),before=f.a.readCommitted(),priorFiles=files(f);
 f.settings.fault='anchor-prepublish';
 assert.throws(f.send,changed);
 f.restore();verifyUnchanged(f,before,priorFiles);
 assert.throws(f.send,changed);
 f.settings.fault=null;
 assert.equal(f.run(f.open(0),0,{kind:'send',toTown:'old_b',toId:100,title:'',msg:'hello'}).version,1);
});
test('D198 post-pointer anchor drift does not discard a verified committed receipt',t=>{
 const f=fixture(t);
 f.settings.fault='anchor-postcommit';
 const result=f.send();
 assert.equal(result.version,1);assert.equal(result.receipt.reloadVerified,true);
 assert.equal(fs.existsSync(lock(f)),false);
 assert.throws(()=>f.a.readCommitted(),changed);
 f.restore();f.settings.fault=null;
 const committed=f.open(0).readCommitted();
 assert.equal(committed.version,1);assert.equal(committed.digest,result.receipt.digest);
 assert.throws(()=>f.a.readCommitted(),changed);
});
