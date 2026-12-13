import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewAccountPostal,projectAccountPostalUnread,projectAccountPostalSent,planAccountPostalInbox,planAccountPostalMutation} from '../src/b-account-postal-read.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const read=p=>readFileSync(new URL(p,cwd),'utf8');
const review=reviewAccountPostal({wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),time:read('pinned-time.cgi')});
const world={worldId:'w',streetId:'standard-street',revision:7,nowSeconds:1000000,shops:[
 {id:100,status:1,name:'owner',shopname:'甲店'},{id:102,status:1,name:'other-owner',shopname:'丙店'}]};
const actor={worldId:'w',streetId:'standard-street',revision:7,shopId:100,ownerName:'owner'};
const row=(no,time,fromt,fromid,tot,toid,title,msg,mode)=>[no,time,fromt,fromid,tot,toid,title,msg,mode,'店'].join(',')+'\n';
const now=world.nowSeconds;
const bytes=row(8,now,'other',1,'street',100,'notice','parcel',1)+
 row(7,now-172800,'other',101,'street',100,'boundary','incoming',1)+
 row(6,now-172801,'other',101,'street',100,'expired','hidden',1)+
 row(5,now,'street',100,'other',101,'sent','visible',0)+
 row(4,now,'other',999,'street',102,'private','hidden',1)+
 row(3,now,'street',102,'other',101,'private-sent','hidden',1);
const common={worldId:'w',streetId:'standard-street',sourceStreetCode:'street',revision:7,nowSeconds:now,
 box:{status:'present',bytes,mtime:now},
 directory:{status:'present',towns:[{code:'street',label:'街A',shops:[{id:100,name:'甲店'},{id:102,name:'丙店'}]},
 {code:'other',label:'街B',shops:[{id:101,name:'乙店'}]}]}};
const base={review,world,actor,common};
test('B26 unread count and sent projection use owner scope and do not mark, delete or expose other mail',()=>{
 const before=structuredClone({world,actor,common});
 assert.deepEqual(projectAccountPostalUnread(base),{ok:true,code:'POSTAL_UNREAD_COUNT',revision:7,shopId:100,unread:2});
 const r=projectAccountPostalSent(base);
 assert.equal(r.ok,true);assert.equal(r.submissionAvailable,false);
 assert.deepEqual(r.sent.rows.map(x=>x.no),[5]);assert.equal(r.sent.rows[0].peer.name,'乙店');
 assert.equal(r.sent.remaining,4);assert.equal(r.sent.sharedDeletionWarning,'相手のところからも削除されます');
 for(const k of ['forms','links','readCommand'])assert.equal(Object.hasOwn(r.sent,k),false);
 assert.equal(JSON.stringify(r).includes('private'),false);
 assert.deepEqual({world,actor,common},before);
});
test('B26 authoritative absence differs from unknown or missing file and directory',()=>{
 const a={...base,common:{...common,box:{status:'absent'}}};
 assert.equal(projectAccountPostalUnread(a).unread,0);assert.equal(projectAccountPostalSent(a).sent.count,0);
 const e={...base,common:{...common,box:{status:'present',bytes:'',mtime:now}}};
 assert.equal(projectAccountPostalUnread(e).unread,0);assert.equal(projectAccountPostalSent(e).sent.count,0);
 for(const c of [undefined,{...common,sourceStreetCode:undefined},{...common,box:undefined},{...common,box:{status:'unknown'}}]){
   assert.equal(projectAccountPostalUnread({...base,common:c}).ok,false);
   assert.equal(projectAccountPostalSent({...base,common:c}).ok,false);
 }
 const missing={...base,common:{...common,directory:{status:'unknown'}}};
 assert.equal(projectAccountPostalUnread(missing).unread,2);
 assert.equal(projectAccountPostalSent(missing).ok,false);
});
test('B26 reject stale, other street, wrong owner, guest and invalid common bytes or directory',()=>{
 for(const patch of [{revision:6},{worldId:'other'},{streetId:'other'},{nowSeconds:now-1},{sourceStreetCode:'standard-street'}]){
   assert.throws(()=>projectAccountPostalUnread({...base,common:{...common,...patch}}),/trusted committed/);
 }
 for(const a of [null,{...actor,ownerName:'wrong'},{...actor,shopId:102},{...actor,revision:6}]){
   assert.throws(()=>projectAccountPostalSent({...base,actor:a}),/trusted committed/);
 }
 for(const box of [{status:'absent',bytes:''},{status:'present',bytes,mtime:now+1},{status:'present',bytes:'bad',mtime:now}]){
   assert.throws(()=>projectAccountPostalUnread({...base,common:{...common,box}}));
 }
 const wrong={...common,directory:{status:'present',towns:[{code:'street',label:'街A',shops:[]}]}};
 assert.throws(()=>projectAccountPostalSent({...base,common:wrong}),/trusted committed/);
 assert.throws(()=>projectAccountPostalUnread({...base,review:{}}),/trusted committed/);
});

test('B27 normal inbox returns pre-write rows and a private exact common write candidate',()=>{
 const before=structuredClone({world,actor,common});
 const p=planAccountPostalInbox(base);
 assert.equal(p.ok,true);assert.equal(p.committable,false);
 assert.deepEqual(p.scope,{worldId:'w',streetId:'standard-street',revision:7,nowSeconds:now,sourceStreetCode:'street',shopId:100});
 assert.deepEqual(p.expectedCommonBox,common.box);
 assert.notEqual(p.expectedCommonBox,common.box);
 assert.deepEqual(p.expectedDirectory,common.directory);
 assert.notEqual(p.expectedDirectory,common.directory);
 assert.equal(Object.hasOwn(p.responseAfterCommit,'expectedDirectory'),false);
 assert.deepEqual(p.responseAfterCommit.inbox.rows.map(r=>[r.no,r.unread]),[[8,true],[7,true]]);
 assert.equal(p.responseAfterCommit.inbox.unread,2);
 assert.equal(p.responseAfterCommit.submissionAvailable,false);
 const expected=row(7,now-172800,'other',101,'street',100,'boundary','incoming',0)+
  row(5,now,'street',100,'other',101,'sent','visible',0)+
  row(4,now,'other',999,'street',102,'private','hidden',1)+
  row(3,now,'street',102,'other',101,'private-sent','hidden',1);
 assert.deepEqual(p.commonWrite,{bytes:expected});
 assert.equal(JSON.stringify(p.responseAfterCommit).includes('private'),false);
 assert.equal(Object.hasOwn(p.responseAfterCommit,'commonWrite'),false);
 for(const k of ['forms','links','readCommand'])assert.equal(Object.hasOwn(p.responseAfterCommit.inbox,k),false);
 assert.equal(Object.hasOwn(p.responseAfterCommit.inbox.rows[0],'reply'),false);
 assert.deepEqual({world,actor,common},before);
 const next={...base,common:{...common,box:{status:'present',bytes:expected,mtime:now}}};
 const again=planAccountPostalInbox(next);
 assert.equal(again.commonWrite,null);
 assert.deepEqual(again.responseAfterCommit.inbox.rows.map(r=>[r.no,r.unread]),[[7,false]]);
 assert.equal(again.responseAfterCommit.inbox.unread,0);
});
test('B27 no unread means no common write, including read notice and expired rows',()=>{
 const old=row(9,now,'other',1,'street',100,'notice','already read',0)+
  row(8,now-172801,'other',101,'street',100,'expired','hidden',1)+
  row(7,now,'other',101,'other',100,'other street','hidden',1);
 const p=planAccountPostalInbox({...base,common:{...common,box:{status:'present',bytes:old,mtime:now}}});
 assert.equal(p.commonWrite,null);
 assert.deepEqual(p.responseAfterCommit.inbox.rows.map(r=>r.no),[9]);
 assert.equal(p.expectedCommonBox.bytes,old);
 for(const box of [{status:'absent'},{status:'present',bytes:'',mtime:now}]){
  const empty=planAccountPostalInbox({...base,common:{...common,box}});
  assert.equal(empty.commonWrite,null);
  assert.equal(empty.responseAfterCommit.inbox.count,0);
  assert.deepEqual(empty.expectedCommonBox,box);
 }
});
test('B27 unknown common, incomplete directory and invalid actor never produce an inbox plan',()=>{
 for(const c of [undefined,{...common,box:{status:'unknown'}},{...common,directory:{status:'unknown'}},{...common,sourceStreetCode:undefined}]){
  assert.deepEqual(planAccountPostalInbox({...base,common:c}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 }
 for(const a of [null,{...actor,shopId:102},{...actor,revision:6}]){
  assert.throws(()=>planAccountPostalInbox({...base,actor:a}),/trusted committed/);
 }
 assert.throws(()=>planAccountPostalInbox({...base,common:{...common,revision:6}}),/trusted committed/);
 assert.throws(()=>planAccountPostalInbox({...base,common:{...common,directory:{status:'present',towns:[]}}}),/trusted committed/);
});

test('B28 normal send publishes exact common candidate and sent view without reading inbox',()=>{
 const before=structuredClone({world,actor,common});
 const command={kind:'send',toTown:'other',toId:101,title:'',msg:'hello'};
 const p=planAccountPostalMutation({...base,command,localize:k=>k});
 const expected=[9,now,'street',100,'other',101,'（無題）','hello',1,'甲店'].join(',')+'\n'+
  bytes.split('\n').filter(l=>l&&!l.startsWith('6,')).join('\n')+'\n';
 assert.equal(p.committable,false);
 assert.deepEqual(p.commonWrite,{bytes:expected});
 assert.deepEqual(p.expectedCommonBox,common.box);
 assert.deepEqual(p.expectedDirectory,common.directory);
 assert.notEqual(p.expectedDirectory,common.directory);
 assert.deepEqual(p.responseAfterCommit.sent.rows.map(r=>[r.no,r.unread]),[[9,true],[5,false]]);
 assert.equal(p.responseAfterCommit.sent.remaining,3);
 assert.equal(p.responseAfterCommit.submissionAvailable,false);
 assert.equal(JSON.stringify(p.responseAfterCommit).includes('private'),false);
 for(const k of ['expectedCommonBox','expectedDirectory','commonWrite'])assert.equal(Object.hasOwn(p.responseAfterCommit,k),false);
 assert.deepEqual({world,actor,common},before);
 assert.equal(projectAccountPostalUnread({...base,common:{...common,box:{status:'present',bytes:expected,mtime:now}}}).unread,2);
 const empty=planAccountPostalMutation({...base,common:{...common,box:{status:'absent'}},command,localize:k=>k});
 assert.deepEqual(empty.expectedCommonBox,{status:'absent'});
 assert.equal(empty.responseAfterCommit.sent.rows[0].no,1);
});
test('B28 inbox delete keeps remaining pre-read notice in response and removes it in the same write',()=>{
 const p=planAccountPostalMutation({...base,command:{kind:'delete',mailbox:'inbox',numbers:[7]}});
 const expected=bytes.split('\n').filter(l=>l&&!/^[678],/.test(l)).join('\n')+'\n';
 assert.deepEqual(p.commonWrite,{bytes:expected});
 assert.deepEqual(p.responseAfterCommit.inbox.rows.map(r=>[r.no,r.unread]),[[8,true]]);
 assert.equal(p.responseAfterCommit.inbox.unread,1);
 assert.equal(Object.hasOwn(p.responseAfterCommit.inbox.rows[0],'reply'),false);
 const zero=planAccountPostalMutation({...base,command:{kind:'delete',mailbox:'inbox',numbers:[]}});
 assert.deepEqual(zero.commonWrite,planAccountPostalInbox(base).commonWrite);
 assert.deepEqual(zero.responseAfterCommit.inbox.rows.map(r=>[r.no,r.unread]),[[8,true],[7,true]]);
});
test('B28 sent delete shared effect never marks incoming and empty selection still writes',()=>{
 const p=planAccountPostalMutation({...base,command:{kind:'delete',mailbox:'sent',numbers:[5]}});
 const expected=bytes.split('\n').filter(l=>l&&!/^[56],/.test(l)).join('\n')+'\n';
 assert.deepEqual(p.commonWrite,{bytes:expected});
 assert.equal(p.responseAfterCommit.sent.count,0);
 const zero=planAccountPostalMutation({...base,command:{kind:'delete',mailbox:'sent',numbers:[]}});
 assert.deepEqual(zero.commonWrite,{bytes:bytes.split('\n').filter(l=>l&&!l.startsWith('6,')).join('\n')+'\n'});
 assert.deepEqual(zero.responseAfterCommit.sent.rows.map(r=>r.no),[5]);
 assert.equal(projectAccountPostalUnread({...base,common:{...common,box:{status:'present',bytes:expected,mtime:now}}}).unread,2);
});
test('B28 rejects cross-owner selection, unknown recipient, forged fields, stale and missing authority',()=>{
 const send={kind:'send',toTown:'other',toId:101,title:'x',msg:'x'};
 const run=command=>planAccountPostalMutation({...base,command,localize:k=>k});
 for(const command of [
  {kind:'delete',mailbox:'sent',numbers:[7]},{kind:'delete',mailbox:'inbox',numbers:[4]},
  {kind:'delete',mailbox:'sent',numbers:[5,5]},{kind:'delete',numbers:[5]},
  {...send,toId:999},{...send,msg:''},{...send,actor:102},{...send,title:'x'.repeat(41)},
  {kind:'read'}
 ])assert.throws(()=>run(command));
 const full=Array.from({length:5},(_,i)=>row(20-i,now,'street',100,'other',101,'full','full',1)).join('');
 assert.throws(()=>planAccountPostalMutation({...base,common:{...common,box:{status:'present',bytes:full,mtime:now}},command:send,localize:k=>k}),/capacity/);
 assert.throws(()=>planAccountPostalMutation({...base,command:send}),/trusted committed/);
 assert.throws(()=>planAccountPostalMutation({...base,actor:{...actor,revision:6},command:send,localize:k=>k}),/trusted committed/);
 for(const c of [undefined,{...common,box:{status:'unknown'}},{...common,directory:{status:'unknown'}}]){
   assert.deepEqual(planAccountPostalMutation({...base,common:c,command:send,localize:k=>k}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 }
 assert.throws(()=>planAccountPostalMutation({...base,common:{...common,box:{status:'absent'}},command:{kind:'delete',mailbox:'inbox',numbers:[]}}),/normal selected mailbox rows/);
});
