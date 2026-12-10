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
 const parent=fs.mkdtempSync(path.join(os.tmpdir(),'d192-anchor-'));t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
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
test('D192 anchored actual publication and read-only inbox, independent reopened provider and no downgrade',t=>{
 const f=fixture(t),genesis=f.a.readCommitted();
 assert.deepEqual(f.readPoint(),{namespace,version:0,digest:genesis.digest});
 assert.equal(f.send().version,1);
 assert.equal(f.run(f.b,1,{kind:'inbox'}).version,2);
 const current=f.open('street').readCommitted();
 assert.deepEqual(f.readPoint(),{namespace,version:2,digest:current.digest});
 assert.equal(f.run(f.b,2,{kind:'inbox'}).receipt,null);
 assert.equal(f.settings.advances,3);
 assert.throws(()=>f.open('street',false,{anchor:null}),/pointer scope/);
 assert.throws(()=>f.open('street',true),/COMMON_ANCHOR_MISMATCH/);
});
test('D192 a valid older signed current pointer cannot roll back the independently retained anchor',t=>{
 const f=fixture(t),old=fs.readFileSync(f.pointer);f.send();
 const current=fs.readFileSync(f.pointer),point=f.readPoint(),contexts=f.settings.contexts;
 fs.writeFileSync(f.pointer,old);
 assert.throws(()=>f.a.readCommitted(),/COMMON_ANCHOR_MISMATCH/);
 assert.throws(()=>f.open('other'),/COMMON_ANCHOR_MISMATCH/);
 assert.throws(()=>f.send(f.a,0),/COMMON_ANCHOR_MISMATCH/);
 assert.equal(f.settings.contexts,contexts);assert.deepEqual(f.readPoint(),point);
 assert.ok(fs.readFileSync(f.pointer).equals(old));assert.equal(fs.existsSync(f.lock),false);
 fs.writeFileSync(f.pointer,current);assert.equal(f.open('other').readCommitted().version,1);
});
test('D192 rejected external CAS after durable pointer fences both streets without receipt or resend',t=>{
 const f=fixture(t),old=f.readPoint();f.settings.failure='reject';
 assert.throws(()=>f.send(),e=>/PUBLICATION_UNCERTAIN/.test(e.message)&&/COMMON_ANCHOR_CAS_REJECTED/.test(e.cause.message));
 assert.deepEqual(f.readPoint(),old);assert.equal(JSON.parse(fs.readFileSync(f.pointer,'utf8')).value.version,1);
 assert.ok(fs.existsSync(f.lock));assert.throws(()=>f.open('other'),/BUSY_OR_RECOVERY_REQUIRED/);
 assert.throws(()=>f.send(),/BUSY_OR_RECOVERY_REQUIRED/);assert.equal(f.settings.advances,2);
});
test('D192 provider false success is caught by readback and retains the publication fence',t=>{
 const f=fixture(t);f.settings.failure='lie';
 assert.throws(()=>f.send(),e=>/PUBLICATION_UNCERTAIN/.test(e.message)&&/COMMON_ANCHOR_MISMATCH/.test(e.cause.message));
 assert.equal(f.readPoint().version,0);assert.ok(fs.existsSync(f.lock));
});
test('D192 lost response after external anchor advances does not authorize automatic recovery',t=>{
 const f=fixture(t);f.settings.failure='lost-response';
 assert.throws(()=>f.send(),/PUBLICATION_UNCERTAIN/);
 assert.equal(f.readPoint().version,1);assert.equal(JSON.parse(fs.readFileSync(f.pointer,'utf8')).value.digest,f.readPoint().digest);
 assert.ok(fs.existsSync(f.lock));assert.throws(()=>f.open('street'),/BUSY_OR_RECOVERY_REQUIRED/);
 assert.equal(f.settings.advances,2);
});
test('D192 missing, foreign or malformed anchor cannot silently initialize or admit a signed root',t=>{
 const f=fixture(t);f.send();const original=fs.readFileSync(f.anchorFile);
 fs.unlinkSync(f.anchorFile);assert.throws(()=>f.open('other'),/COMMON_ANCHOR_MISMATCH/);assert.equal(fs.existsSync(f.anchorFile),false);
 const point=JSON.parse(original);fs.writeFileSync(f.anchorFile,JSON.stringify({...point,namespace:'foreign'}));
 assert.throws(()=>f.a.readCommitted(),/COMMON_ANCHOR_INVALID/);
 fs.writeFileSync(f.anchorFile,JSON.stringify({...point,digest:'b'.repeat(64)}));
 assert.throws(()=>f.a.readCommitted(),/COMMON_ANCHOR_MISMATCH/);
 fs.writeFileSync(f.anchorFile,original);assert.equal(f.open('other').readCommitted().version,1);
});
