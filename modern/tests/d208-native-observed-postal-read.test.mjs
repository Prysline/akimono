import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createSignedDirectoryCommonBoxPublisher} from '../src/r4-identity-bound-common-box.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>fs.readFileSync(new URL(p,cwd),'utf8');
const sources={wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),time:read('pinned-time.cgi')};
const bindings=[
 {operatingStreetId:'street-a',worldId:'11111111-1111-4111-8111-111111111111',scriptName:'/game/old_a/main.cgi'},
 {operatingStreetId:'street-b',worldId:'22222222-2222-4222-8222-222222222222',scriptName:'/game/old_b/main.cgi'}
];
const otherDir=['old_b','old_a'],now=1000000,namespace='d208-fixture';
function fixture(t){
 const parent=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'d208-postal-')));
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
   if(settings.fault==='generation'&&phase==='observed-confirm')settings.generation++;
   if(settings.fault==='owner'&&phase==='observed-confirm')actor.ownerName='wrong';
   if(settings.fault==='late'&&phase==='observed-confirm'){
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

const readView=(p,v,command)=>p.readObservedPostal({expectedVersion:v,body:{expectedRevision:7,command}});
test('D208 native signed directory read-only postal views use one common authority and preserve version/files',t=>{
 const f=fixture(t);
 assert.equal(readView(f.a,0,{kind:'unread'}).unread,0);
 f.send();const before=f.a.readCommitted();
 const files=fs.readdirSync(path.join(f.directory,'generations')).sort();
 const sent=readView(f.a,1,{kind:'sent'});
 assert.equal(sent.sent.rows[0].peer.name,'B');
 assert.equal(sent.sent.rows[0].peer.street,'old_b');
 assert.equal(readView(f.b,1,{kind:'unread'}).unread,1);
 const compose=readView(f.b,1,{kind:'compose',selection:{old_a:100},title:'x',msg:'x'});
 assert.deepEqual(compose.form.fields.filter(x=>x.type==='select').map(x=>x.name),otherDir);
 const confirm=readView(f.b,1,{kind:'confirm',selection:{old_a:100},title:'x',msg:'x'});
 assert.equal(confirm.form.preview.recipient.id,100);
 assert.equal(confirm.submissionAvailable,false);
 assert.ok(!JSON.stringify({sent,compose,confirm}).includes('private'));
 assert.deepEqual(f.a.readCommitted(),before);assert.deepEqual(f.b.readCommitted(),before);
 assert.deepEqual(fs.readdirSync(path.join(f.directory,'generations')).sort(),files);
 assert.equal(fs.existsSync(lock(f)),false);
 assert.ok(f.settings.phases.filter(([p])=>p.startsWith('observed-')).every(([,locked])=>locked===false));
 assert.equal(f.run(f.b,1,{kind:'inbox'}).version,2);
 assert.equal(readView(f.b,2,{kind:'unread'}).unread,0);
});
test('D208 native read refuses mutating commands, injected evidence and stale version before projection',t=>{
 const f=fixture(t);f.send();const before=f.a.readCommitted();
 for(const command of [{kind:'inbox'},{kind:'delete',mailbox:'sent',numbers:[1]},{kind:'send',toTown:'old_b',toId:100,title:'x',msg:'x'},{kind:'sent',sourceStreetCode:'old_b'}])
  assert.throws(()=>readView(f.a,1,command),/STALE_OR_UNREVIEWED_POSTAL_READ/);
 assert.throws(()=>readView(f.a,0,{kind:'sent'}),/STALE_OR_UNREVIEWED_POSTAL_READ/);
 assert.throws(()=>f.a.readObservedPostal({expectedVersion:1,body:{expectedRevision:7,command:{kind:'sent'}},before:{}}),/STALE_OR_UNREVIEWED_POSTAL_READ/);
 assert.deepEqual(f.a.readCommitted(),before);assert.equal(fs.existsSync(lock(f)),false);
});
test('D208 native read rejects signed generation, raw directory and owner drift without writes',t=>{
 for(const fault of ['generation','late','owner','wrong-rows','forged']){
  const f=fixture(t);f.send();const before=f.a.readCommitted();
  f.settings.fault=fault;
  assert.throws(()=>readView(f.a,1,{kind:'sent'}),/SIGNED_POSTAL_DIRECTORY_MISMATCH|COMMON_SOURCE_IDENTITY_MISMATCH|STALE_OR_UNREVIEWED_POSTAL_READ/);
  assert.deepEqual(f.a.readCommitted(),before);assert.equal(fs.existsSync(lock(f)),false);
 }
});
test('D208 native read rejects observed common advance and topology drift rather than returning stale view',t=>{
 const f=fixture(t);f.send();let fired=false;
 const p=f.open(0,false,{readContext({phase}){
  if(phase==='observed-confirm'&&!fired){fired=true;f.run(f.b,1,{kind:'inbox'});}
  const world={schema:'akimono.memory-world.v2',worldId:bindings[0].worldId,streetId:'stan',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:'old_a-owner',shopname:'A'}]};
  return {world,actor:{worldId:world.worldId,streetId:'stan',revision:7,shopId:100,ownerName:'old_a-owner'},sourceStreetCode:'old_a'};
 }});
 assert.throws(()=>readView(p,1,{kind:'sent'}),/committed point mismatch|common observation changed/i);
 assert.equal(fired,true);assert.equal(f.a.readCommitted().version,2);
 assert.equal(fs.existsSync(lock(f)),false);
 f.rows.get('street-b').state='inactive';
 assert.throws(()=>readView(f.a,2,{kind:'sent'}),/SOURCE_STREET_BINDING_CONFLICT/);
});
