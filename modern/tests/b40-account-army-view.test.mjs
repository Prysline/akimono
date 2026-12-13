import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewR4ArmyView,describeR4AccountArmyPersonnelView} from '../src/original-r4-army-view.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const reviewed=reviewR4ArmyView({viewSource:read('./original-perl/pinned-army-view.cgi'),calcSource:read('./original-perl/calc.cgi'),configSource:read('../../_config.cgi')});
const probe=fileURLToPath(new URL('./original-perl/original-r4-army-view-probe.pl',import.meta.url));
const base=()=>({reviewed,world:{schema:'akimono.memory-world.v2',worldId:'w',streetId:'s',revision:9,nowSeconds:1000000,events:null,
 shops:[{id:100,status:1,name:'A',shopname:'A shop',dignity:5,money:5000000,time:997661},{id:101,status:0,archive:{money:8}},
 {id:102,status:1,name:'B',shopname:'B shop',dignity:1,money:1499,time:999461}],period:{eventState:{rebel:1100000,other:3}}},
 actor:{worldId:'w',streetId:'s',revision:9,shopId:100,ownerName:'A'},observedAtSeconds:1000061,
 armyFile:{status:'present',bytes:'100,1000,101,90,102,500,999,80\n101,102,999\n',mtime:1000001}});
function check(x,count,riot){
 const before=structuredClone(x.world),f=structuredClone(x.armyFile),a=describeR4AccountArmyPersonnelView(x),s=x.world.shops.find(s=>s.id===x.actor.shopId);
 const oracle=JSON.parse(execFileSync('perl',[probe,JSON.stringify({nowSeconds:x.observedAtSeconds,dignity:s.dignity,money:s.money,time:s.time,army:count,rebel:!!x.world.period.eventState.rebel,riot})],{encoding:'utf8'}));
 assert.deepEqual(Object.fromEntries(Object.keys(oracle).map(k=>[k,a[k]])),oracle);
 assert.equal(a.count,count);assert.equal(a.riot,riot);assert.equal(a.shopId,s.id);assert.equal(a.shopName,s.shopname);
 assert.equal(a.revision,x.world.revision);assert.equal(a.committable,false);assert.equal(a.submissionAvailable,false);assert.equal(a.militaryMutationAvailable,false);
 assert.deepEqual(x.world,before);assert.deepEqual(x.armyFile,f);assert.equal(Object.hasOwn(a,'armyBytes'),false);assert.equal(Object.hasOwn(a,'shops'),false);return a;
}
test('B40 actor clock and full street quote match frozen facility for both owners',()=>{
 const x=base(),a=check(x,1000,false);assert.equal(a.stockTimeSeconds,2400);assert.equal(a.canHire,true);assert.equal(a.unitPrice,1500);
 const b=check({...x,actor:{...x.actor,shopId:102,ownerName:'B'}},500,true);
 assert.equal(b.stockTimeSeconds,600);assert.equal(b.canHire,false);assert.equal(b.canFire,true);assert.equal(b.hireReason,'funds');
});
test('B40 exact second and duplicate dropdown semantics, no synthesized approval',()=>{
 const x=base();x.world.period.eventState={};x.world.shops[0].money=5000000;x.armyFile.bytes='100,5000,102,1\n\n';
 const f=check(x,5000,false);assert.equal(f.hireReason,'dignity-capacity');assert.deepEqual(f.fireOptions,[1000,5000]);
 x.armyFile.bytes='\n\n';const a=check(x,0,false);assert.deepEqual(a.hireOptions,[1000,5000]);
 const b=check({...x,observedAtSeconds:1000060},0,false);assert.equal(b.canHire,false);assert.equal(b.hireReason,'time');
});
test('B40 confirmed absence is explicit, not unknown; negative stocktime remains source',()=>{
 const x=base();x.armyFile={status:'absent'};x.world.shops[0].time=1000062;
 const a=check(x,0,false);assert.equal(a.armyFilePresent,false);assert.equal(a.stockTimeSeconds,-1);
 for(const armyFile of [undefined,{status:'unknown'},{status:'present',bytes:'',mtime:0},{status:'present',bytes:'\n\n',mtime:1000062},{status:'absent',bytes:''}])
  assert.throws(()=>describeR4AccountArmyPersonnelView({...x,armyFile}));
});
test('B40 wrong actor, closed actor, duplicate row, missing clock and stale revision refuse',()=>{
 const x=base();for(const patch of [{actor:{...x.actor,revision:8}},{actor:{...x.actor,shopId:101}},{actor:{...x.actor,ownerName:'B'}},{actor:{...x.actor,streetId:'else'}},{observedAtSeconds:undefined},{observedAtSeconds:999999},{world:{...x.world,shops:[...x.world.shops,x.world.shops[0]]}}])
 assert.throws(()=>describeR4AccountArmyPersonnelView({...x,...patch}));
});
