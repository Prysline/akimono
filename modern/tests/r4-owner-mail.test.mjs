/** The letter rules are compared with Perl in r4-letter-box-source; here the
 * commands, the refusals and the words the zh_TW page shows. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewOwnerMail,isMailCommand,readOwnerMail,refuseOwnerMail,projectOwnerMail,projectParcelNotice} from '../src/original-r4-owner-mail.mjs';
const read=name=>readFileSync(new URL('./original-perl/'+name,import.meta.url),'utf8');
const review=reviewOwnerMail({wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),
 query:read('inc-func.cgi'),config:readFileSync(new URL('../../_config.cgi',import.meta.url),'utf8'),time:read('pinned-time.cgi')});
const streets=[{code:'street_a',label:'甲街',shops:[{id:100,name:'甲店'}]},{code:'street_b',label:'乙街',shops:[{id:100,name:'乙店'}]}];
const at=(bytes,nowSeconds=1000000)=>({review,box:bytes===null?{status:'absent'}:{status:'present',bytes,mtime:1},street:'street_a',streets,actor:{id:100,shopname:'甲店'},nowSeconds});
const send={kind:'send',toTown:'street_b',toId:100,title:'',msg:'信'};
test('a letter command has one exact shape',()=>{
 for(const c of [{kind:'inbox'},send,{kind:'delete',mailbox:'sent',numbers:[1]}])assert.equal(isMailCommand(c),true);
 for(const c of [null,{kind:'read'},{...send,toTown:'../x'},{...send,toId:0},{...send,msg:1},{...send,from:1},{...send,msg:'x'.repeat(2001)},{kind:'delete',mailbox:'sent',numbers:[1,1]},{kind:'delete',mailbox:'all',numbers:[1]}])assert.equal(isMailCommand(c),false);
});
test('refusals agree with what the reviewed box would throw',()=>{
 for(const [command,reason] of [[send,null],[{...send,toId:101},'recipient'],[{...send,toTown:'street_c'},'recipient'],[{...send,msg:''},'empty'],[{...send,msg:'0'},'empty'],[{...send,msg:'\n'},'empty'],[{...send,msg:','},null],
  [{...send,title:'字'.repeat(40),msg:'字'.repeat(400)},null],[{...send,title:'字'.repeat(41)},'length'],[{...send,msg:'字'.repeat(401)},'length'],[{kind:'delete',mailbox:'inbox',numbers:[1]},'gone'],[{kind:'inbox'},null]]){
  assert.equal(refuseOwnerMail({...at(null),command}),reason,JSON.stringify(command).slice(0,80));
  const run=()=>projectOwnerMail({...at(null),command});if(reason)assert.throws(run,RangeError);else run();
 }
});
test('a letter is read once, a parcel notice then disappears',()=>{
 const {bytes}=projectOwnerMail({...at(null),command:send});assert.equal(bytes,'1,1000000,street_a,100,street_b,100,（未命名）,信,1,甲店\n');
 const b={...at(bytes),street:'street_b',actor:{id:100,shopname:'乙店'}};
 let v=readOwnerMail(b);assert.deepEqual([v.unread,v.inbox[0].peer,v.sent],[1,{street:'street_a',id:100,name:'甲店',streetLabel:'甲街'},[]]);
 const seen=projectOwnerMail({...b,command:{kind:'inbox'}}).bytes;assert.equal(projectOwnerMail({...b,box:{status:'present',bytes:seen,mtime:1},command:{kind:'inbox'}}).bytes,null);
 assert.equal(readOwnerMail({...b,nowSeconds:1000000+172801}).inbox.length,0);
 const notice=projectParcelNotice({...at(seen),toId:100});v=readOwnerMail(at(notice));assert.deepEqual([v.inbox[0].title,v.inbox[0].peer.name,v.inbox[0].msg],['宅急便通知到貨通知','(宅急便通知)','這是矮人宅急便。來自甲店的包裹已送達，請查收。']);
 assert.equal(projectOwnerMail({...at(notice),command:{kind:'inbox'}}).bytes,seen);
});
