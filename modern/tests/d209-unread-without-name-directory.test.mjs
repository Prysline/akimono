import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createSignedDirectoryCommonBoxPublisher} from '../src/r4-identity-bound-common-box.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>fs.readFileSync(new URL(p,cwd),'utf8');
const sources={wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),time:read('pinned-time.cgi')};
const bindings=[
 {operatingStreetId:'street-a',worldId:'11111111-1111-4111-8111-111111111111',scriptName:'/game/old_a/main.cgi'},
 {operatingStreetId:'street-b',worldId:'22222222-2222-4222-8222-222222222222',scriptName:'/game/old_b/main.cgi'}
];
const otherDir=['old_b','old_a'],now=1000000,namespace='d209-fixture';
function fixture(t){
 const parent=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'d209-postal-')));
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

function originalUnread(f,code){
 const p=f.a.readCommitted();
 const file=path.join(f.directory,'generations',p.digest,'box.cgi');
 // Frozen original routine on the exact authenticated generation bytes;
 // no ReadLetterName, arbitrary module or source-world path.
 assert.match(sources.config,/\$BOX_STOCK_TIME\s*=48\*60\*60;/);
 const perl=String.raw`use utf8;our($COMMON_DIR,$BOX_FILE,$NOW_TIME,$BOX_STOCK_TIME,$MYDIR,$DT,@LETTER,@RECLETTER,@SENLETTER,$NeverR,$NeverS,$Lcount);
 $COMMON_DIR='common';$BOX_FILE='box';$NOW_TIME=1000000;$BOX_STOCK_TIME=48*60*60;$MYDIR=$ARGV[1];$DT={id=>100};
 sub GetPath{die 'unexpected source path' unless @_==2&&$_[0] eq 'common'&&$_[1] eq 'box';return $ARGV[0]}
 require './pinned-plug-letter.cgi';ReadLetter();print $NeverR;`;
 return Number(execFileSync('perl',['-e',perl,file,code],{cwd,encoding:'utf8',timeout:5000}));
}
test('D209 actual original ReadLetter and signed unread scalar work without physical name directory; other views refuse',t=>{
 const f=fixture(t);
 for(const d of f.directoryBindings)fs.unlinkSync(d.file);
 assert.equal(readView(f.b,0,{kind:'unread'}).unread,originalUnread(f,'old_b'));
 assert.equal(readView(f.b,0,{kind:'unread'}).unread,0);
 for(const d of f.directoryBindings){fs.writeFileSync(d.file,row(d.sourceStreetCode,d.label,100),{mode:0o600});fs.utimesSync(d.file,now-1,now-1);}
 f.send();const before=f.a.readCommitted();
 const gen=fs.readdirSync(path.join(f.directory,'generations')).sort();
 for(const d of f.directoryBindings)fs.unlinkSync(d.file);
 for(const [publisher,code,count] of [[f.a,'old_a',0],[f.b,'old_b',1]]){
  assert.equal(originalUnread(f,code),count);
  assert.deepEqual(readView(publisher,1,{kind:'unread'}),{ok:true,code:'POSTAL_UNREAD_COUNT',revision:7,shopId:100,unread:count});
  for(const command of [{kind:'sent'},{kind:'compose',selection:{},title:'',msg:'x'},{kind:'confirm',selection:{old_a:100},title:'x',msg:'x'}])
   assert.throws(()=>readView(publisher,1,command),/POSTAL_DIRECTORY_UNAVAILABLE/);
 }
 assert.throws(()=>f.run(f.b,1,{kind:'inbox'}),/POSTAL_DIRECTORY_UNAVAILABLE/);
 assert.deepEqual(f.a.readCommitted(),before);assert.deepEqual(f.b.readCommitted(),before);
 assert.deepEqual(fs.readdirSync(path.join(f.directory,'generations')).sort(),gen);
 for(const d of f.directoryBindings)assert.equal(fs.existsSync(d.file),false);
 assert.equal(fs.existsSync(lock(f)),false);
});
test('D209 missing raw name directory never substitutes for signed owner scope or current generation',t=>{
 const f=fixture(t);f.send();const before=f.a.readCommitted();
 for(const d of f.directoryBindings)fs.unlinkSync(d.file);
 for(const fault of ['generation','owner','wrong-rows','forged']){
  f.settings.fault=fault;
  assert.throws(()=>readView(f.b,1,{kind:'unread'}),/SIGNED_POSTAL_DIRECTORY_MISMATCH|COMMON_SOURCE_IDENTITY_MISMATCH|STALE_OR_UNREVIEWED_POSTAL_READ/);
  assert.deepEqual(f.b.readCommitted(),before);
  assert.equal(fs.existsSync(lock(f)),false);
 }
 f.settings.fault=null;
 const p=f.open(1,false,{readCommittedDirectory:()=>null});
 assert.throws(()=>readView(p,1,{kind:'unread'}),/SIGNED_POSTAL_DIRECTORY_MISMATCH/);
 assert.throws(()=>readView(f.b,0,{kind:'unread'}),/STALE_OR_UNREVIEWED_POSTAL_READ/);
 assert.throws(()=>f.b.readObservedPostal({expectedVersion:1,body:{expectedRevision:6,command:{kind:'unread'}}}),/committed world/);
 assert.equal(readView(f.b,1,{kind:'unread'}).unread,1);
 assert.deepEqual(f.b.readCommitted(),before);
});
test('D209 unread preserves same street and owner; known physical directory restored before inbox publication',t=>{
 const f=fixture(t);f.send();const before=f.a.readCommitted();
 const local=f.directoryBindings[1];fs.unlinkSync(local.file);
 assert.equal(readView(f.b,1,{kind:'unread'}).unread,1);
 fs.writeFileSync(local.file,row(local.sourceStreetCode,local.label,100),{mode:0o600});fs.utimesSync(local.file,now-1,now-1);
 assert.equal(f.run(f.b,1,{kind:'inbox'}).version,2);
 fs.unlinkSync(local.file);
 assert.equal(readView(f.b,2,{kind:'unread'}).unread,originalUnread(f,'old_b'));
 assert.equal(readView(f.b,2,{kind:'unread'}).unread,0);
 assert.notEqual(f.a.readCommitted().digest,before.digest);
});
