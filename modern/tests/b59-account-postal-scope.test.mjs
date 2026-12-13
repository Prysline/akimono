import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewVersionedPostal,projectVersionedPostal as run} from '../src/b-account-postal-scope.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const review=reviewVersionedPostal({wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),time:read('pinned-time.cgi')});
const now=1000000;
const row=(no,time,fromt,fromid,tot,toid,title,msg,mode)=>[no,time,fromt,fromid,tot,toid,title,msg,mode,'店'].join(',')+'\n';
const bytes=row(8,now,'other',1,'street',100,'notice','parcel',1)+row(7,now-172800,'other',100,'street',100,'boundary','incoming',1)+row(6,now-172801,'other',100,'street',100,'expired','hidden',1)+row(5,now,'street',100,'other',100,'sent','visible',0)+row(4,now,'other',100,'street',102,'private','hidden',1)+row(3,now,'other',102,'other',100,'same-id-private','hidden',1);
function fixture(kind='inbox'){
 const world={schema:'akimono.memory-world.v2',worldId:'w',streetId:'standard-street',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:'owner',shopname:'甲店'},{id:102,status:1,name:'other-owner',shopname:'丙店'},{id:103,status:0,name:'closed',shopname:'closed'}]};
 const actor={worldId:'w',streetId:'standard-street',revision:7,shopId:100,ownerName:'owner'};
 const commonScope={namespace:'shared',version:'v9',sourceStreetCode:'street'};
 const file=shops=>({status:'present',sha256:'a'.repeat(64),mtime:now,shops});
 const directory={status:'present',namespace:'shared',version:'v9',otherDir:['other','street'],entries:[
  {code:'other',label:'街B',file:file([{id:100,name:'乙店'},{id:102,name:'丁店'}])},
  {code:'street',label:'街A',file:file([{id:102,name:'丙店'},{id:100,name:'甲店'}])}]};
 const common={...commonScope,worldId:'w',streetId:'standard-street',revision:7,nowSeconds:now,sourceName:'box',box:{status:'present',bytes,mtime:now},directory};
 return {review,world,actor,commonScope,common,body:{expectedRevision:7,command:{kind}},localize:k=>k};
}
test('B59 inbox late common lock, pre-read rows, exact shared write and same numeric IDs remain isolated',()=>{
 const f=fixture(),p=run(f);
 assert.equal(p.committable,false);assert.equal(p.dataWrite,false);assert.equal(p.expected.scope.version,'v9');
 assert.deepEqual(p.stages,['source-data-read','source-check-user','source-directory-read','source-letter-read','source-mailbox-render','source-common-lock','source-letter-stage','source-stage-close','source-common-publish','source-common-unlock']);
 assert.deepEqual(p.responseAfterPublication.inbox.rows.map(r=>[r.no,r.unread]),[[8,true],[7,true]]);
 assert.equal(p.commonWrite.bytes,row(7,now-172800,'other',100,'street',100,'boundary','incoming',0)+bytes.split('\n').filter(l=>/^[543],/.test(l)).join('\n')+'\n');
 assert.ok(!JSON.stringify(p.responseAfterPublication).includes('private'));assert.ok(!Object.hasOwn(p.responseAfterPublication,'expected'));
 assert.deepEqual(f.common.box.bytes,bytes);assert.notEqual(p.expected.directory,f.common.directory);
 f.common.box.bytes=p.commonWrite.bytes;const q=run(f);assert.equal(q.commonWrite,null);assert.ok(!q.stages.includes('source-common-lock'));
});
test('B59 cross-street send uses actual source town and preserves explicit early common lock',()=>{
 const f=fixture('send');f.body.command={kind:'send',toTown:'other',toId:100,title:'',msg:'hello'};
 const p=run(f);assert.equal(p.stages[0],'source-common-lock');assert.equal(p.commonWrite.sourceName,'box');
 assert.equal(p.commonWrite.bytes.split('\n')[0],'9,1000000,street,100,other,100,（無題）,hello,1,甲店');
 assert.deepEqual(p.responseAfterPublication.sent.rows.map(r=>r.no),[9,5]);
 assert.equal(p.responseAfterPublication.sent.rows[0].peer.name,'乙店');
});
test('B59 explicit inbox/sent delete retains original shared deletion and zero selection write',()=>{
 const f=fixture();f.body.command={kind:'delete',mailbox:'sent',numbers:[5]};const p=run(f);
 assert.equal(p.stages[0],'source-common-lock');assert.equal(p.responseAfterPublication.sent.count,0);assert.ok(p.commonWrite.bytes.includes('8,'));
 f.body.command={kind:'delete',mailbox:'inbox',numbers:[]};const q=run(f);
 assert.deepEqual(q.responseAfterPublication.inbox.rows.map(r=>r.no),[8,7]);assert.ok(!q.commonWrite.bytes.includes('8,'));
 f.body.command={kind:'delete',mailbox:'inbox',numbers:[4]};assert.throws(()=>run(f));
});
test('B59 compose and confirm retain OtherDir and user.cgi login order, not world row order',()=>{
 const f=fixture();f.body.command={kind:'compose',selection:{street:100},title:'',msg:'x'};
 const p=run(f);assert.deepEqual(p.form.fields.filter(x=>x.type==='select').map(x=>x.name),['other','street']);
 assert.deepEqual(p.form.fields.filter(x=>x.type==='select')[1].options.map(x=>x.value),[-1,102,100]);
 f.body.command={kind:'confirm',selection:{other:100,street:102},title:'',msg:'x'};const q=run(f);
 assert.deepEqual(q.form.preview.recipient,{street:'street',id:102,name:'丙店',townLabel:'街A'});
 assert.equal(q.form.preview.title,'（無題）');assert.equal(q.submissionAvailable,false);
 assert.ok(!JSON.stringify(q).includes('sha256'));assert.ok(!Object.hasOwn(q,'commonWrite'));
});
test('B59 same world revision is insufficient when global version or namespace changes',()=>{
 for(const patch of [{version:'v10'},{namespace:'else'},{sourceStreetCode:'other'}]){
  const f=fixture();Object.assign(f.commonScope,patch);assert.throws(()=>run(f),/common scope or version/);
 }
 const f=fixture();f.common.directory.version='v8';assert.throws(()=>run(f),/directory scope/);
 f.common.directory.version='v9';f.common.directory.entries.reverse();assert.throws(()=>run(f),/OtherDir order/);
});
test('B59 missing directory file stops ordered complete slice, unread remains independent',()=>{
 const f=fixture();f.common.directory.entries[0].file={status:'absent'};assert.equal(run(f).ok,false);
 f.body.command={kind:'unread'};assert.deepEqual(run(f),{ok:true,code:'POSTAL_UNREAD_COUNT',revision:7,shopId:100,unread:2});
 f.common.box={status:'unknown'};assert.equal(run(f).ok,false);
 f.common.box={status:'absent'};assert.equal(run(f).unread,0);
});
test('B59 directory source evidence rejects credentials, foreign actor, wrong recipient and forged body',()=>{
 for(const change of [f=>f.common.directory.entries[0].file.shops[0].password='secret',f=>f.common.directory.entries[0].file.mtime=now+1,f=>f.common.directory.entries[1].file.shops.pop(),f=>f.actor.ownerName='foreign',f=>f.body.command.namespace='fake',f=>f.body.expectedRevision=6]){
  const f=fixture();change(f);assert.throws(()=>run(f));
 }
 const f=fixture();f.body.command={kind:'send',toTown:'other',toId:999,title:'x',msg:'x'};assert.throws(()=>run(f),/recipient/);
 f.body.command={kind:'compose',selection:{unknown:100},title:'x',msg:'x'};assert.throws(()=>run(f),/unknown town/);
});
