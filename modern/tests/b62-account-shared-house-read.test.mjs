import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewAccountSharedHouseRead,projectAccountSharedHouseRead} from '../src/b-account-shared-house-read.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources=Object.fromEntries(Object.entries({wrapper:'pinned-bride.cgi',town:'pinned-hometown.cgi',edit:'pinned-inc-html-bride-edit.cgi',form:'pinned-inc-html-bride.cgi',view:'pinned-inc-html-bride-list.cgi',map:'../../../custom/inc-hometown.cgi',calc:'calc.cgi',config:'../../../_config.cgi',itemDsl:'../../../custom/inc-item-data.cgi',rebelDsl:'../../../custom/inc-rebel-data.cgi',func:'inc-func.cgi',time:'pinned-time.cgi',detail:'core-detail.cgi',compiler:'inc-makeitem.cgi'}).map(([k,p])=>[k,read(p)]));
const review=reviewAccountSharedHouseRead(sources);
const shop=(id,name,rank)=>({id,status:1,name,shopname:name+'店',rank,profitstock:0,saletoday:0,taxtoday:0,paytoday:0,rankingcount:0,point:99999999,money:50000000,lastlogin:900000,pass:'private',item:Array.from({length:79},(_,i)=>[0,9,62].includes(i)?1:0)});
const base=()=>({review,world:{schema:'akimono.memory-world.v2',worldId:'one',streetId:'standard',revision:5,nowSeconds:999000,shops:[shop(100,'甲',300),{id:104,status:0},shop(101,'乙',200),shop(102,'丙',100),shop(103,'丁',100)],period:{town:{develop:6501,safety:3999}}},actor:{worldId:'one',streetId:'standard',revision:5,shopId:100,ownerName:'甲'},generation:8,observedAtSeconds:1000000,bride:{worldId:'one',streetId:'standard',revision:5,generation:8,observedAtSeconds:1000000,sourceName:'bride.cgi',file:{status:'present',mtime:999999,bytes:'9,996400,3,100,101,1:0:0,7:0:0,30000001,101,a\n8,996400,0,102,103,0,0,0,0,0\n7,996400,0,104,999,0,0,0,0,0\n'}}});
const as=(x,id)=>({...x,actor:{...x.actor,shopId:id,ownerName:x.world.shops.find(s=>s.id===id).name}});
const apply=x=>{const before=structuredClone({...x,review:null});const out=projectAccountSharedHouseRead(x);assert.deepEqual({...x,review:null},before);return out;};
test('B62 church rank uses frozen GetDTPoint rather than cached point; guest has public bands only',()=>{
 const x=base();x.world.shops[0].profitstock=12345;x.world.shops[0].saletoday=4567;
 const perl=String.raw`use JSON::PP;my $in=decode_json(do{local $/;<STDIN>});open my $f,'<','inc-func.cgi' or die $!;my $s=do{local $/;<$f>};my ($sub)=$s=~/(sub GetDTPoint\n\{.*?\n\})\n\nsub CheckUserPass/s;die 'missing exact point' unless $sub;eval $sub;die $@ if $@;print encode_json([map{GetDTPoint($_)}@$in]);`;
 const points=JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(x.world.shops.filter(s=>s.status===1)),encoding:'utf8'}));
 const member=apply(x),guest=apply({...x,actor:null,guest:true});
 assert.equal(member.sharedHouse.rows[0].point,points[0]+points[1]);
 assert.notEqual(member.sharedHouse.rows[0].point,199999998);
 assert.equal(guest.shopId,null);assert.equal(guest.submissionAvailable,false);
 assert.ok(guest.sharedHouse.rows.every(r=>!r.owned&&r.link===null&&!Object.hasOwn(r,'money')));
 assert.equal(guest.sharedHouse.forms.length,0);assert.equal(guest.sharedHouse.links.length,0);
 assert.ok(!JSON.stringify(guest).includes('private'));
});
test('B62 both owners see exact source storage selection; third party receives no assets or divorce form',()=>{
 const x={...base(),view:'detail',no:9};
 for(const n of [100,101]){
   const r=apply(as(x,n)),h=r.sharedHouse.house;
   assert.equal(h.member,true);assert.equal(h.money,30000001);assert.equal(h.moneyLimit,60000000);
   assert.equal(h.moneyLabel,'\\30,000,001');assert.equal(h.slots[0].count,7);
   const offer=r.sharedHouse.forms[0].fields.find(f=>f.type==='select').options;
   assert.deepEqual(offer.map(o=>o.value),[-1,10,1]);assert.ok(offer[1].label.includes('書本寫作工具'));
   assert.ok(r.sharedHouse.forms.every(f=>!f.fields.some(z=>z.name==='id')));
   assert.equal(r.submissionAvailable,false);
 }
 const outsider=apply(as(x,102));assert.equal(outsider.sharedHouse.house.member,false);assert.equal(outsider.sharedHouse.house.money,undefined);assert.deepEqual(outsider.sharedHouse.forms,[]);
 assert.deepEqual(apply({...as(x,102),divorce:true}),{ok:false,code:'OWNER_SESSION_DENIED'});
 assert.equal(apply({...x,divorce:true}).sharedHouse.forms[0].warning,'備品は全て破棄');
});
test('B62 proposal role and hometown pending link follow committed rows and city, never enable submission',()=>{
 const x=base(),p={...x,view:'detail',no:8};
 const modes=r=>r.sharedHouse.forms.map(f=>f.fields.find(v=>v.name==='mode').value);
 assert.deepEqual(modes(apply(as(p,102))),['end']);assert.deepEqual(modes(apply(as(p,103))),['agree','dis']);assert.deepEqual(modes(apply(p)),[]);
 const town=apply({...as(x,102),view:'town'});
 assert.equal(town.sharedHouse.road,3);assert.equal(town.sharedHouse.tree,2);
 assert.equal(town.sharedHouse.tiles.find(t=>t.code===102).link.idx,8);
 const form=apply({...as(x,102),view:'construct',no:8,place:102});
 assert.equal(form.sharedHouse.forms[0].cost,15000000);assert.equal(form.submissionAvailable,false);
 assert.deepEqual(apply({...x,view:'construct',no:8,place:102}),{ok:false,code:'OWNER_SESSION_DENIED'});
});
test('B62 unknown evidence fails closed, absent/empty read is not a write, generation and actor scope are strict',()=>{
 const x=base();for(const bride of [null,{...x.bride,file:{status:'unknown'}}])assert.deepEqual(apply({...x,bride}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 for(const file of [{status:'absent'},{status:'present',bytes:'',mtime:999999}])assert.deepEqual(apply({...x,bride:{...x.bride,file}}).sharedHouse.rows,[]);
 for(const patch of [{worldId:'other'},{streetId:'other'},{revision:4},{generation:7},{observedAtSeconds:999999},{sourceName:'box'}])assert.throws(()=>apply({...x,bride:{...x.bride,...patch}}),/scope mismatch/);
 for(const patch of [{worldId:'other'},{revision:4},{ownerName:'丁'},{shopId:104}])assert.deepEqual(apply({...x,actor:{...x.actor,...patch}}),{ok:false,code:'OWNER_SESSION_DENIED'});
 assert.deepEqual(apply({...x,guest:true}),{ok:false,code:'OWNER_SESSION_DENIED'});
 assert.deepEqual(apply({...x,guest:true,actor:null,view:'detail',no:9}),{ok:false,code:'OWNER_SESSION_DENIED'});
 assert.throws(()=>reviewAccountSharedHouseRead({...sources,compiler:sources.compiler+'\n'}),/source drift/);
});
