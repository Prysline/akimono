import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewVersionedPostal,projectVersionedPostal} from '../src/b-account-postal-scope.mjs';
import {projectObservedPostalRead as run} from '../src/b-observed-postal-read.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const review=reviewVersionedPostal({wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),time:read('pinned-time.cgi')});
const now=1000000,worldId='11111111-1111-4111-8111-111111111111',otherId='22222222-2222-4222-8222-222222222222';
function fixture(kind='sent'){
 const world={schema:'akimono.memory-world.v2',worldId,streetId:'stan',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:'owner',shopname:'甲店'},{id:102,status:1,name:'peer',shopname:'丙店'}]};
 const actor={worldId,streetId:'stan',revision:7,shopId:100,ownerName:'owner'};
 const source={operatingStreetId:'street-a',worldId,ruleModuleId:'standard-street',lifecycleRevision:3,sourceStreetCode:'old_a'};
 const other={operatingStreetId:'street-b',worldId:otherId,ruleModuleId:'standard-street',lifecycleRevision:8,sourceStreetCode:'old_b'};
 const point={namespace:'shared',version:9,digest:'a'.repeat(64)};
 const before={point,directory:{source,otherDir:['old_b','old_a'],streets:[other,source],committable:false},committable:false};
 const file=shops=>({status:'present',sha256:'b'.repeat(64),mtime:now-1,shops});
 const directory={status:'present',namespace:'shared',version:9,otherDir:['old_b','old_a'],entries:[{code:'old_b',label:'B',file:file([{id:100,name:'乙店'}])},{code:'old_a',label:'A',file:file([{id:102,name:'丙店'},{id:100,name:'甲店'}])}]};
 const bytes=['8,1000000,old_b,100,old_a,100,incoming,x,1,乙店','7,1000000,old_a,100,old_b,100,sent,x,0,甲店','6,1000000,old_b,100,old_b,100,private,x,1,乙店'].join('\n')+'\n';
 const committedBox={...point,box:{status:'present',bytes,mtime:now}};
 return {review,world,actor,before,after:structuredClone(before),committedBox,directory,body:{expectedRevision:7,command:{kind}}};
}
test('B94 read-only bridge retains source town, same numeric IDs, ordered directory and B59 exact DTO',()=>{
 const f=fixture();const p=run(f);
 const commonScope={namespace:'shared',version:9,sourceStreetCode:'old_a'};
 const common={...commonScope,worldId,streetId:'stan',revision:7,nowSeconds:now,sourceName:'box',box:f.committedBox.box,directory:f.directory};
 assert.deepEqual(p,projectVersionedPostal({review,world:f.world,actor:f.actor,commonScope,common,body:f.body}));
 assert.deepEqual(p.sent.rows.map(r=>[r.no,r.peer.street,r.peer.name]),[[7,'old_b','乙店']]);
 assert.equal(p.submissionAvailable,false);assert.ok(!JSON.stringify(p).includes('private'));
 f.body.command={kind:'compose',selection:{old_b:100},title:'',msg:'x'};
 const q=run(f);assert.deepEqual(q.form.fields.filter(x=>x.type==='select').map(x=>[x.name,x.options.map(y=>y.value)]),[['old_b',[-1,100]],['old_a',[-1,102,100]]]);
 f.body.command={kind:'confirm',selection:{old_b:100,old_a:102},title:'',msg:'x'};
 assert.equal(run(f).form.preview.recipient.id,102);
});
test('B94 read bridge never invokes inbox, send, delete or client authority injection',()=>{
 for(const cmd of [{kind:'inbox'},{kind:'send',toTown:'old_b',toId:100,title:'x',msg:'x'},{kind:'delete',mailbox:'sent',numbers:[7]},{kind:'sent',sourceStreetCode:'old_b'}]){
  const f=fixture();f.body.command=cmd;assert.throws(()=>run(f),/read-only/);
 }
 const f=fixture();f.body.namespace='forged';assert.throws(()=>run(f),/read-only/);
});
test('B94 same street revision cannot hide common digest, version or topology drift',()=>{
 for(const change of [f=>f.after.point.digest='c'.repeat(64),f=>f.after.point.version++,f=>f.after.directory.streets[0].lifecycleRevision++,f=>f.committedBox.digest='c'.repeat(64),f=>f.committedBox.version++,f=>f.directory.otherDir.reverse(),f=>f.world.worldId=otherId,f=>f.actor.worldId=otherId]){
  const f=fixture();change(f);assert.throws(()=>run(f));
 }
 const f=fixture();f.before.directory.streets.reverse();f.after=structuredClone(f.before);assert.throws(()=>run(f),/ordered source identity/);
});
test('B94 unknown evidence is not absent; unread does not require physical directory rows',()=>{
 const f=fixture('unread');f.directory={status:'unknown'};
 assert.equal(run(f).unread,1);
 f.committedBox.box={status:'unknown'};assert.equal(run(f).ok,false);
 f.committedBox.box={status:'absent'};assert.equal(run(f).unread,0);
 f.body.command={kind:'sent'};assert.equal(run(f).ok,false);
});
