import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewAccountDwarf,projectAccountDwarfList,planAccountDwarfLocalMutation,planAccountDwarfNoticeSend} from '../src/b-account-dwarf-read.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const read=p=>readFileSync(new URL(p,cwd),'utf8'),config=read('../../../_config.cgi');
const review=reviewAccountDwarf({wrapper:read('pinned-dwarf.cgi'),edit:read('pinned-inc-dwarf-edit.cgi'),form:read('pinned-inc-dwarf-form.cgi'),view:read('pinned-inc-dwarf.cgi'),calc:read('calc.cgi'),config,itemDsl:read('../../../custom/inc-item-data.cgi'),rebelDsl:read('../../../custom/inc-rebel-data.cgi'),func:read('inc-func.cgi'),letterSources:{wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config}});
const items=Array.from({length:79},(_,i)=>({id:i+1,name:'Item'+(i+1),price:100,sort:100,scale:'個',flag:''}));
Object.assign(items[0],{name:'藥草',price:50,sort:20,scale:'份'});
const shop=(id,name,status=1)=>({id,status,name,shopname:'shop'+id,item:Array(79).fill(0)});
const world={worldId:'w',streetId:'standard-street',revision:7,nowSeconds:1000000,
 shops:[shop(100,'owner'),shop(101,'other'),shop(102,'third'),shop(103,'closed',0)]};
const actor={worldId:'w',streetId:'standard-street',revision:7,shopId:100,ownerName:'owner'};
const now=world.nowSeconds;
const row=(no,tm,from,to,mode)=>[no,tm,from,to,1,2,100,mode,''].join(',')+'\n';
const bytes=row(9,now,101,100,1)+row(8,now-172800,102,100,1)+row(7,now-172801,101,100,1)+
 row(6,now,100,101,2)+row(5,now,100,103,3)+row(4,now,101,102,1);
const streetFiles={worldId:'w',streetId:'standard-street',revision:7,nowSeconds:now,dwarf:{status:'present',bytes,mtime:now}};
const base={review,world,actor,streetFiles,items,terms:['','$','元','赤字'],townTaxRate:10};

const localize=(key,...args)=>key.replace(/%(\d+)/g,(_,n)=>args[n-1]);
function fixture(money=100){
 const w={...structuredClone(world),schema:'akimono.memory-world.v2'};
 w.shops=w.shops.map(s=>({...s,money:s.id===100?money:10000,paytoday:0,saletoday:0,taxtoday:0,item:s.item.map((v,i)=>i===0?100:v)}));
 return {...base,world:w,actor:structuredClone(actor),streetFiles:{...streetFiles,dwarf:{status:'present',bytes:'',mtime:now}},
   common:{worldId:'w',streetId:'standard-street',revision:7,nowSeconds:now,sourceStreetCode:'street_a',namespace:'shared',version:'v7',sourceName:'box',box:{status:'absent'}},
   body:{expectedRevision:7,command:{kind:'new',toId:101,itemId:1,count:20,price:50,unit:true,notice:true}},localize};
}
const run=planAccountDwarfNoticeSend;
test('B58 two-stage source effect preserves full shop order and exact boundary, no public receipt yet',()=>{
 const f=fixture(),p=run(f);
 assert.equal(p.committable,false);assert.equal(p.commonWriteFirst.sourceName,'box');assert.equal(p.commonWriteFirst.noticeNo,1);
 assert.match(p.commonWriteFirst.bytes,/1,1000000,street_a,1,street_a,101,/);
 assert.deepEqual(p.stages,['source-street-lock','source-common-lock','source-data-read','source-check-user','source-dwarf-read','letter-stage','common-commit','common-unlock','data-write','dwarf-stage','commit-request','unlock']);
 assert.deepEqual(p.streetWriteAfterCommon.shops.map(s=>s.id),[100,101,102,103]);
 assert.deepEqual(p.streetWriteAfterCommon.shops[3],f.world.shops[3]);
 assert.equal(p.streetWriteAfterCommon.shops[0].money,0);assert.equal(p.streetWriteAfterCommon.shops[0].item[0],80);assert.equal(p.streetWriteAfterCommon.shops[0].taxtoday,100);
 assert.equal(p.responseAfterRequiredPublications.parcels.outgoing[0].no,1);
 assert.ok(!Object.hasOwn(p.responseAfterRequiredPublications,'expected'));assert.ok(!Object.hasOwn(p.responseAfterRequiredPublications,'revision'));
 assert.equal(f.world.shops[0].money,100);assert.equal(f.world.shops[0].item[0],100);
});
test('B58 tax refusal with positive or negative cash preserves only notice, no street effect',()=>{
 for(const cash of [99,0,-1]){
  const f=fixture(cash),p=run(f);
  assert.equal(p.streetWriteAfterCommon,null);assert.deepEqual(p.responseAfterRequiredPublications,{ok:false,code:'SOURCE_TAX_CASH',noticePublished:true,shopId:100});
  assert.deepEqual(p.stages.slice(-3),['letter-stage','common-commit','common-unlock']);
  assert.equal(f.world.shops[0].money,cash);assert.equal(f.world.shops[0].item[0],100);
 }
});
test('B58 confirmed empty and absent common box differ in evidence, unknown never treated as empty',()=>{
 const f=fixture(),a=run(f);f.common.box={status:'present',bytes:'',mtime:now};const b=run(f);
 assert.deepEqual(a.commonWriteFirst,b.commonWriteFirst);assert.notDeepEqual(a.expected.common.box,b.expected.common.box);
 f.common.box={status:'unknown'};assert.equal(run(f).ok,false);
 delete f.common;assert.equal(run(f).ok,false);
});
test('B58 rejects stale actor, wrong common binding, forged DTO, invalid mtime and wrong source file',()=>{
 for(const patch of [{worldId:'other'},{streetId:'other'},{revision:6},{nowSeconds:now-1},{sourceName:'treelog'},{namespace:''},{version:null},{sourceStreetCode:'../bad'},{box:{status:'present',bytes:'',mtime:now+1}}]){
  const f=fixture();Object.assign(f.common,patch);assert.throws(()=>run(f),/trusted committed/);
 }
 for(const change of [f=>f.body.expectedRevision=6,f=>f.body.command.notice=false,f=>f.body.command.actorId=101,f=>f.actor.ownerName='other',f=>f.world.shops.push(f.world.shops[0])]){
  const f=fixture();change(f);assert.throws(()=>run(f));
 }
});
test('B58 invalid recipient and goods do not generate a candidate effect; no-notice route remains distinct',()=>{
 for(const patch of [{toId:103},{toId:99},{toId:100},{itemId:0},{price:1},{count:101,price:1}]){
  const f=fixture();Object.assign(f.body.command,patch);assert.throws(()=>run(f));
 }
 const f=fixture();assert.deepEqual(planAccountDwarfLocalMutation({...f,command:f.body.command}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
});
