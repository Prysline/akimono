import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createCommonBoxPublisher} from '../src/r4-common-box-publisher.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>fs.readFileSync(new URL(p,cwd),'utf8');
const sources={wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),time:read('pinned-time.cgi')};
const namespace='anchor-fixture',now=1000000,key=Buffer.alloc(32,42);
function fixture(t){
 const parent=fs.mkdtempSync(path.join(os.tmpdir(),'d193-recovery-'));t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
 const directory=path.join(parent,'global'),anchorFile=path.join(parent,'external-anchor.json'),pointer=path.join(directory,'current.json'),lock=path.join(directory,'common.lock');
 const settings={failure:null,reads:0,advances:0,contexts:0};
 // Test-only independently retained anchor. This is NOT the production
 // durable CAS provider and makes no cross-process or hostile rollback claim.
 function readPoint(){return fs.existsSync(anchorFile)?JSON.parse(fs.readFileSync(anchorFile,'utf8')):null;}
 function anchor(){return {
  read(ns){assert.equal(ns,namespace);settings.reads++;return readPoint();},
  advance({namespace:ns,expected,next}){
   assert.equal(ns,namespace);assert.deepEqual(expected,readPoint());assert.equal(next.version,expected===null?0:expected.version+1);settings.advances++;
   if(settings.failure==='reject')return false;
   if(settings.failure==='lie')return true;
   fs.writeFileSync(anchorFile,JSON.stringify(next));
   if(settings.failure==='lost-response')throw new Error('controlled lost response');
   return true;
  }
 };}
 function open(street,createFresh=false,overrides={}){
  return createCommonBoxPublisher({directory,namespace,key,sources,createFresh,anchor:anchor(),localize:k=>k,readContext({version}){
   settings.contexts++;
   const shopname=street==='street'?'A':'B',ownerName=street+'-owner',worldId='world-'+street;
   const world={schema:'akimono.memory-world.v2',worldId,streetId:'standard-street',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:ownerName,shopname}]};
   const actor={worldId,streetId:world.streetId,revision:7,shopId:100,ownerName};
   const f=name=>({status:'present',sha256:'a'.repeat(64),mtime:now,shops:[{id:100,name}]});
   const directory={status:'present',namespace,version,otherDir:['street','other'],entries:[{code:'street',label:'A',file:f('A')},{code:'other',label:'B',file:f('B')}]};
   return {world,actor,sourceStreetCode:street,directory};
  },...overrides});
 }
 const a=open('street',true),b=open('other');
 const run=(port,v,command)=>port.runPostal({expectedVersion:v,body:{expectedRevision:7,command}});
 const send=(port=a,v=0)=>run(port,v,{kind:'send',toTown:'other',toId:100,title:'',msg:'hello'});
 return {a,b,open,run,send,settings,directory,anchorFile,pointer,lock,readPoint};
}

const pending=f=>path.join(f.lock,'pending.json');
const current=f=>JSON.parse(fs.readFileSync(f.pointer,'utf8')).value;
function recover(f,overrides={}){
 const p=current(f);
 return f.open('other',false,{recovery:{expectedVersion:p.version,expectedDigest:p.digest,assertExclusive:()=>true,...overrides}});
}
function failSend(f,mode='reject'){
 f.settings.failure=mode;
 assert.throws(()=>f.send(),/PUBLICATION_UNCERTAIN/);
 f.settings.failure=null;
 assert.ok(fs.existsSync(pending(f)));
}
test('D193 offline recovery advances only lagging anchor for already published exact generation',t=>{
 const f=fixture(t);failSend(f);const p=current(f),before=fs.readFileSync(f.pointer),g=path.join(f.directory,'generations',p.digest,'box.cgi'),box=fs.readFileSync(g);
 const contexts=f.settings.contexts,advances=f.settings.advances;
 assert.throws(()=>f.open('other'),/BUSY_OR_RECOVERY_REQUIRED/);
 const r=recover(f);assert.deepEqual(r,{namespace,version:1,digest:p.digest,anchorAdvanced:true,recovered:true,transactionReceipt:false});
 assert.equal(f.settings.contexts,contexts);assert.equal(f.settings.advances,advances+1);
 assert.ok(fs.readFileSync(f.pointer).equals(before));assert.ok(fs.readFileSync(g).equals(box));
 assert.equal(fs.existsSync(f.lock),false);assert.equal(f.open('street').readCommitted().version,1);
 assert.throws(()=>f.send(f.a,0),/STALE_COMMON_VERSION/);
 assert.equal(f.run(f.b,1,{kind:'inbox'}).version,2);
});
test('D193 lost response with anchor already advanced finalizes without another CAS',t=>{
 const f=fixture(t);failSend(f,'lost-response');const count=f.settings.advances,contexts=f.settings.contexts;
 assert.equal(f.readPoint().version,1);
 const r=recover(f);assert.equal(r.anchorAdvanced,false);assert.equal(r.transactionReceipt,false);
 assert.equal(f.settings.advances,count);assert.equal(f.settings.contexts,contexts);
 assert.equal(f.open('other').readCommitted().version,1);
});
test('D193 exclusive guard denial, wrong expected version and tampered intent do not mutate or unlock',t=>{
 const f=fixture(t);failSend(f);const p=current(f),original=fs.readFileSync(pending(f)),a=f.readPoint();
 assert.throws(()=>recover(f,{assertExclusive:()=>false}),/RECOVERY_EXCLUSIVE_REQUIRED/);
 assert.throws(()=>recover(f,{expectedVersion:0}),/RECOVERY_CURRENT_MISMATCH/);
 assert.throws(()=>recover(f,{expectedDigest:'b'.repeat(64)}),/RECOVERY_CURRENT_MISMATCH/);
 const bad=JSON.parse(original);bad.value.next.digest='b'.repeat(64);fs.writeFileSync(pending(f),JSON.stringify(bad));
 assert.throws(()=>recover(f),/signature mismatch/);
 assert.deepEqual(f.readPoint(),a);assert.equal(current(f).digest,p.digest);assert.ok(fs.existsSync(f.lock));
 fs.writeFileSync(pending(f),original);assert.equal(recover(f).recovered,true);
});
test('D193 an authentic old pointer with pending intent is never promoted by recovery',t=>{
 const f=fixture(t),old=fs.readFileSync(f.pointer);failSend(f);const newer=fs.readFileSync(f.pointer),a=f.readPoint();
 fs.writeFileSync(f.pointer,old);
 assert.throws(()=>recover(f),/RECOVERY_CURRENT_MISMATCH/);
 assert.ok(fs.readFileSync(f.pointer).equals(old));assert.deepEqual(f.readPoint(),a);assert.ok(fs.existsSync(pending(f)));
 fs.writeFileSync(f.pointer,newer);assert.equal(recover(f).recovered,true);
});
test('D193 damaged physical source and unrelated anchor retain fence, never generate substitute bytes',t=>{
 const f=fixture(t);failSend(f);const p=current(f),g=path.join(f.directory,'generations',p.digest,'box.cgi'),bytes=fs.readFileSync(g),original=fs.readFileSync(f.anchorFile);
 fs.writeFileSync(g,'damaged');fs.utimesSync(g,now,now);
 assert.throws(()=>recover(f),/box bytes or clock mismatch/);
 assert.equal(fs.readFileSync(g,'utf8'),'damaged');assert.ok(fs.existsSync(f.lock));
 fs.writeFileSync(g,bytes);fs.utimesSync(g,now,now);
 fs.writeFileSync(f.anchorFile,JSON.stringify({...f.readPoint(),digest:'b'.repeat(64)}));
 assert.throws(()=>recover(f),/RECOVERY_ANCHOR_MISMATCH/);
 assert.ok(fs.existsSync(pending(f)));fs.writeFileSync(f.anchorFile,original);
 assert.equal(recover(f).recovered,true);
});
test('D193 repeated provider uncertainty preserves pending intent and guard loss retains fence',t=>{
 const f=fixture(t);failSend(f);const pendingBytes=fs.readFileSync(pending(f));
 f.settings.failure='reject';assert.throws(()=>recover(f),/COMMON_ANCHOR_CAS_REJECTED/);assert.ok(fs.readFileSync(pending(f)).equals(pendingBytes));
 f.settings.failure=null;let checks=0;
 assert.throws(()=>recover(f,{assertExclusive:()=>++checks<3}),/RECOVERY_EXCLUSIVE_REQUIRED/);
 assert.equal(f.readPoint().version,1);assert.ok(fs.readFileSync(pending(f)).equals(pendingBytes));
 assert.equal(recover(f).anchorAdvanced,false);
});
test('D193 successful normal publication removes intent; empty or unknown lock is never reclaimed',t=>{
 const f=fixture(t);f.send();assert.equal(fs.existsSync(f.lock),false);
 fs.mkdirSync(f.lock);assert.throws(()=>recover(f),/RECOVERY_PENDING_REQUIRED/);
 fs.writeFileSync(path.join(f.lock,'unknown'),'x');assert.throws(()=>recover(f),/RECOVERY_PENDING_REQUIRED/);
 assert.ok(fs.existsSync(f.lock));assert.throws(()=>f.open('other'),/BUSY_OR_RECOVERY_REQUIRED/);
});
