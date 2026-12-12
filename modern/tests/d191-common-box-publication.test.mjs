import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createCommonBoxPublisher} from '../src/r4-common-box-publisher.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>fs.readFileSync(new URL(p,cwd),'utf8');
const sources={wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),time:read('pinned-time.cgi')};
const now=1000000,key=Buffer.alloc(32,91),namespace='shared-fixture';
function setup(t){
 const parent=fs.mkdtempSync(path.join(os.tmpdir(),'d191-common-'));t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
 const directory=path.join(parent,'global'),phases=[],settings={drift:false,unknown:false,foreign:false,compete:false};
 function readContext(street){
  return ({namespace,version,phase})=>{
   phases.push([street,phase,fs.existsSync(path.join(directory,'common.lock'))]);
   if(settings.compete&&phase==='early-locked'){
    execFileSync(process.execPath,['-e','try{require("node:fs").mkdirSync(process.argv[1]);process.exit(2)}catch(e){if(e.code!=="EEXIST")throw e}',path.join(directory,'common.lock')]); 
   }
   const shopname=street==='street'?'甲店':'乙店',ownerName=street+'-owner',worldId='world-'+street;
   const world={schema:'akimono.memory-world.v2',worldId,streetId:'standard-street',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:ownerName,shopname,password:'never retain'}]};
   const actor={worldId,streetId:world.streetId,revision:7,shopId:100,ownerName:settings.foreign?'wrong':ownerName};
   const f=(name)=>({status:'present',sha256:(settings.drift&&phase==='late-locked'?'b':'a').repeat(64),mtime:now,shops:[{id:100,name}]});
   const d={status:'present',namespace,version,otherDir:['other','street'],entries:[{code:'other',label:'街B',file:settings.unknown?{status:'unknown'}:f('乙店')},{code:'street',label:'街A',file:f('甲店')}]};
   return {world,actor,sourceStreetCode:street,directory:d};
  };
 }
 const open=(street,createFresh=false,overrides={})=>createCommonBoxPublisher({directory,namespace,key,sources,readContext:readContext(street),localize:k=>k,createFresh,...overrides});
 const a=open('street',true),b=open('other');
 const run=(port,version,command)=>port.runPostal({expectedVersion:version,body:{expectedRevision:7,command}});
 const send=(port=a,v=0)=>run(port,v,{kind:'send',toTown:'other',toId:100,title:'',msg:'hello'});
 const generation=x=>path.join(directory,'generations',x.digest);
 return {directory,phases,settings,open,a,b,run,send,generation};
}
test('D191 actual common box generations, cross-street same numeric owner, early send and late read, present zero and signed replay',t=>{
 const f=setup(t);assert.deepEqual(f.a.readCommitted().box,{status:'absent'});f.settings.compete=true;
 const sent=f.send();assert.equal(sent.version,1);assert.equal(sent.receipt.reloadVerified,true);assert.deepEqual(f.phases,[['street','early-locked',true]]);
 const s=f.b.readCommitted();assert.equal(s.box.bytes,'1,1000000,street,100,other,100,（無題）,hello,1,甲店\n');
 assert.equal(fs.readFileSync(path.join(f.generation(s),'box.cgi'),'utf8'),s.box.bytes);
 assert.equal(Math.floor(fs.statSync(path.join(f.generation(s),'box.cgi')).mtimeMs/1000),now);
 assert.ok(!fs.readFileSync(path.join(f.generation(s),'record.json'),'utf8').includes('never retain'));
 const seen=f.run(f.b,1,{kind:'inbox'});assert.equal(seen.version,2);assert.deepEqual(seen.view.inbox.rows.map(x=>[x.no,x.unread]),[[1,true]]);
 assert.deepEqual(f.phases.slice(-2),[['other','pre-read',false],['other','late-locked',true]]);
 assert.equal(f.a.readCommitted().box.bytes.replace(',0,甲店',',1,甲店'),s.box.bytes);
 const again=f.run(f.b,2,{kind:'inbox'});assert.equal(again.receipt,null);assert.equal(again.version,2);
 const own=f.run(f.a,2,{kind:'inbox'});assert.equal(own.view.inbox.count,0);assert.equal(own.receipt,null);
 const done=f.run(f.a,2,{kind:'delete',mailbox:'sent',numbers:[1]});assert.equal(done.version,3);
 const reloaded=f.open('other').readCommitted();assert.deepEqual(reloaded.box,{status:'present',bytes:'',mtime:now});
 assert.equal(fs.statSync(path.join(f.generation(reloaded),'box.cgi')).size,0);
 assert.equal(fs.readFileSync(path.join(f.generation(s),'box.cgi'),'utf8'),s.box.bytes);
});
test('D191 stale global CAS and late source directory change reject without retry or publication',t=>{
 const f=setup(t);f.send();const before=f.a.readCommitted(),count=f.phases.length;
 assert.throws(()=>f.send(f.a,0),/STALE_COMMON_VERSION/);assert.equal(f.phases.length,count);
 f.settings.drift=true;assert.throws(()=>f.run(f.b,1,{kind:'inbox'}),/STALE_COMMON_CONTEXT/);
 assert.deepEqual(f.a.readCommitted(),before);assert.equal(fs.existsSync(path.join(f.directory,'common.lock')),false);
 f.settings.drift=false;assert.equal(f.run(f.b,1,{kind:'inbox'}).version,2);
});
test('D191 signed history rejects older physical tampering even when current box is intact',t=>{
 const f=setup(t);f.send();const old=f.a.readCommitted();f.run(f.b,1,{kind:'inbox'});const current=f.a.readCommitted();
 const p=path.join(f.generation(old),'box.cgi');fs.writeFileSync(p,old.box.bytes.replace('hello','HELLO'));fs.utimesSync(p,now,now);
 assert.throws(()=>f.a.readCommitted(),/box bytes or clock mismatch/);
 assert.throws(()=>f.open('street'),/box bytes or clock mismatch/);
 assert.equal(fs.readFileSync(path.join(f.generation(current),'box.cgi'),'utf8'),current.box.bytes);
});
test('D191 foreign key, namespace and pointer corruption fail closed; no recreate',t=>{
 const f=setup(t);f.send();assert.throws(()=>f.open('other',false,{key:Buffer.alloc(32,7)}),/signature mismatch/);
 assert.throws(()=>f.open('other',false,{namespace:'different'}),/pointer scope/);
 assert.throws(()=>f.open('other',true),/EEXIST/);
 const p=path.join(f.directory,'current.json'),saved=fs.readFileSync(p);fs.unlinkSync(p);
 assert.throws(()=>f.open('other'),/ENOENT/);assert.equal(fs.existsSync(p),false);
 fs.writeFileSync(p,saved);assert.equal(f.open('other').readCommitted().version,1);
});
test('D191 unresolved lock fences reopen and mutation; unknown directory and forged actor never publish',t=>{
 const f=setup(t);const before=f.a.readCommitted();f.settings.unknown=true;assert.equal(f.send().ok,false);
 f.settings.unknown=false;f.settings.foreign=true;assert.throws(()=>f.send(),/active owner/);f.settings.foreign=false;
 assert.deepEqual(f.a.readCommitted(),before);
 const lock=path.join(f.directory,'common.lock');fs.mkdirSync(lock);
 assert.throws(()=>f.send(),/BUSY_OR_RECOVERY_REQUIRED/);assert.throws(()=>f.open('other'),/BUSY_OR_RECOVERY_REQUIRED/);
 assert.ok(fs.existsSync(lock));fs.rmdirSync(lock); // controlled explicit fixture cleanup, not automatic recovery
 assert.deepEqual(f.a.readCommitted(),before);
});
test('D191 missing or substituted present file is not confirmed absence, even with zero bytes',t=>{
 const f=setup(t);f.send();f.run(f.a,1,{kind:'delete',mailbox:'sent',numbers:[1]});
 const current=f.a.readCommitted(),p=path.join(f.generation(current),'box.cgi');
 assert.equal(current.box.bytes,'');fs.unlinkSync(p);assert.throws(()=>f.a.readCommitted(),/ENOENT/);
 fs.symlinkSync(path.join(f.directory,'current.json'),p);assert.throws(()=>f.a.readCommitted(),/regular bounded file/);
 assert.ok(fs.lstatSync(p).isSymbolicLink());
});
