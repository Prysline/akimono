import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewAccountPostal,projectAccountPostalUnread,projectAccountPostalSent} from '../src/b-account-postal-read.mjs';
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
