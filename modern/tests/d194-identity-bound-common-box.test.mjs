import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createIdentityBoundCommonBoxPublisher} from '../src/r4-identity-bound-common-box.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>fs.readFileSync(new URL(p,cwd),'utf8');
const sources={wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),time:read('pinned-time.cgi')};
const bindings=[
 {operatingStreetId:'street-a',worldId:'11111111-1111-4111-8111-111111111111',scriptName:'/game/old_a/main.cgi'},
 {operatingStreetId:'street-b',worldId:'22222222-2222-4222-8222-222222222222',scriptName:'/game/old_b/main.cgi'}
];
const otherDir=['old_b','old_a'],now=1000000,namespace='d194-fixture';
function fixture(t){
 const parent=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'d194-identity-')));
 t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
 const sourceConfigurationFile=path.join(parent,'source.json'),directory=path.join(parent,'common');
 fs.writeFileSync(sourceConfigurationFile,JSON.stringify({version:1,bindings,otherDirs:bindings.map(b=>({operatingStreetId:b.operatingStreetId,otherDir}))}),{mode:0o600});
 const rows=new Map(bindings.map(({operatingStreetId,worldId})=>[operatingStreetId,{operatingStreetId,worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',state:'active',lifecycleRevision:1}]));
 const settings={fault:null,phases:[]};let point=null;
 // Controlled anchor only, not the production E provider.
 const anchor={read:()=>point,advance({expected,next}){assert.deepEqual(expected,point);point=structuredClone(next);return true;}};
 const bump=()=>{const r=rows.get('street-b');rows.set('street-b',{...r,lifecycleRevision:r.lifecycleRevision+1});};
 const open=(index,createFresh=false,overrides={})=>createIdentityBoundCommonBoxPublisher({
  directory,namespace,key:Buffer.alloc(32,74),sources,createFresh,anchor,localize:k=>k,
  sourceConfigurationFile,operatingStreetId:bindings[index].operatingStreetId,readActiveStreet:id=>rows.get(id),
  readContext({version,phase}){
   settings.phases.push([phase,fs.existsSync(path.join(directory,'common.lock'))]);
   const code=index===0?'old_a':'old_b',worldId=bindings[index].worldId,ownerName=code+'-owner',shopname=index===0?'A':'B';
   const world={schema:'akimono.memory-world.v2',worldId,streetId:'stan',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:ownerName,shopname}]};
   const actor={worldId,streetId:'stan',revision:7,shopId:100,ownerName};
   const file=name=>({status:'present',sha256:'a'.repeat(64),mtime:now,shops:[{id:100,name}]});
   const d={status:'present',namespace,version,otherDir:[...otherDir],entries:[{code:'old_b',label:'B',file:file('B')},{code:'old_a',label:'A',file:file('A')}]};
   if(settings.fault==='world'){world.worldId=bindings[1-index].worldId;actor.worldId=world.worldId;}
   if(settings.fault==='order'){d.otherDir.reverse();d.entries.reverse();}
   if(settings.fault==='drift'||(settings.fault==='late'&&phase==='late-locked'))bump();
   return {world,actor,sourceStreetCode:settings.fault==='code'?'fake':code,directory:settings.fault==='unknown'?{status:'unknown'}:d};
  },...overrides
 });
 const a=open(0,true),b=open(1);
 const run=(p,v,command)=>p.runPostal({expectedVersion:v,body:{expectedRevision:7,command}});
 const send=()=>run(a,0,{kind:'send',toTown:'old_b',toId:100,title:'',msg:'hello'});
 return {a,b,open,run,send,settings,rows,directory};
}
test('D194 reviewed source identities compose with actual anchored common box, original lock phases and replay',t=>{
 const f=fixture(t);assert.equal(f.send().receipt.reloadVerified,true);
 assert.equal(f.a.readCommitted().box.bytes,'1,1000000,old_a,100,old_b,100,（無題）,hello,1,A\n');
 const r=f.run(f.b,1,{kind:'inbox'});assert.equal(r.version,2);
 assert.deepEqual(r.view.inbox.rows.map(x=>[x.no,x.unread]),[[1,true]]);
 assert.deepEqual(f.settings.phases,[['early-locked',true],['pre-read',false],['late-locked',true]]);
 assert.deepEqual(f.open(1).readCommitted(),f.a.readCommitted());
});
test('D194 mismatched source code, world, or OtherDir fails before publication; unknown is not absence',t=>{
 const f=fixture(t),before=f.a.readCommitted();
 for(const fault of ['code','world','order']){
  f.settings.fault=fault;assert.throws(f.send,/COMMON_SOURCE_IDENTITY_MISMATCH/);
  assert.deepEqual(f.a.readCommitted(),before);
  assert.equal(fs.existsSync(path.join(f.directory,'common.lock')),false);
 }
 f.settings.fault='unknown';assert.equal(f.send().ok,false);
 assert.deepEqual(f.a.readCommitted(),before);
 f.settings.fault=null;assert.equal(f.send().version,1);
});
test('D194 observed catalog drift during source context and late-lock recheck rejects without retry',t=>{
 const f=fixture(t),genesis=f.a.readCommitted();
 f.settings.fault='drift';assert.throws(f.send,/COMMON_SOURCE_IDENTITY_MISMATCH/);
 assert.deepEqual(f.a.readCommitted(),genesis);
 f.settings.fault=null;f.send();const before=f.a.readCommitted();
 f.settings.fault='late';assert.throws(()=>f.run(f.b,1,{kind:'inbox'}),/COMMON_SOURCE_IDENTITY_MISMATCH/);
 assert.deepEqual(f.a.readCommitted(),before);
 assert.equal(fs.existsSync(path.join(f.directory,'common.lock')),false);
 f.settings.fault=null;assert.equal(f.run(f.b,1,{kind:'inbox'}).version,2);
});
test('D194 missing active peer and absent anchor cannot be silently accepted',t=>{
 const f=fixture(t),before=f.a.readCommitted();f.rows.delete('street-b');
 assert.throws(f.send,{code:'SOURCE_STREET_BINDING_CONFLICT'});
 assert.throws(()=>f.open(0),{code:'SOURCE_STREET_BINDING_CONFLICT'});
 assert.throws(()=>f.open(0,false,{anchor:null}),/COMMON_SOURCE_IDENTITY_MISMATCH/);
 assert.deepEqual(f.a.readCommitted(),before);
});
