import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewAccountDwarf,projectAccountDwarfList,planAccountDwarfLocalMutation} from '../src/b-account-dwarf-read.mjs';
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
test('B29 committed parcel list preserves source order, expiry, status and owner scope without writes',()=>{
 const before=structuredClone({world,actor,streetFiles,items});
 const r=projectAccountDwarfList(base);
 assert.equal(r.ok,true);assert.equal(r.code,'DWARF_LIST_VIEW');assert.equal(r.shopId,100);
 assert.equal(r.revision,7);assert.equal(r.submissionAvailable,false);
 assert.deepEqual(r.parcels.incoming.map(x=>x.no),[9,8]);
 assert.deepEqual(r.parcels.outgoing.map(x=>x.no),[6,5]);
 assert.equal(r.parcels.incoming[1].remainingLabel,'あと00秒');
 assert.equal(r.parcels.incoming[0].status,'新着');
 assert.equal(r.parcels.outgoing[0].status,'受取済み');
 assert.equal(r.parcels.outgoing[1].peerName,'なし');
 assert.equal(r.parcels.newCount,2);assert.equal(r.parcels.remaining,3);
 for(const k of ['forms','links','bytes','dwarfBytes'])assert.equal(Object.hasOwn(r.parcels,k),false);
 assert.equal(Object.hasOwn(r,'streetFiles'),false);
 assert.deepEqual({world,actor,streetFiles,items},before);
 const other=projectAccountDwarfList({...base,actor:{...actor,shopId:101,ownerName:'other'}});
 assert.deepEqual(other.parcels.incoming.map(x=>x.no),[6]);
 assert.deepEqual(other.parcels.outgoing.map(x=>x.no),[9,4]);
});
test('B29 authoritative absence and empty file are distinct from unknown file or missing authority',()=>{
 for(const dwarf of [{status:'absent'},{status:'present',bytes:'',mtime:now}]){
  const r=projectAccountDwarfList({...base,streetFiles:{...streetFiles,dwarf}});
  assert.equal(r.ok,true);assert.deepEqual(r.parcels.incoming,[]);assert.deepEqual(r.parcels.outgoing,[]);
  assert.equal(r.parcels.remaining,5);assert.equal(r.parcels.newCount,0);
 }
 for(const f of [undefined,{...streetFiles,dwarf:undefined},{...streetFiles,dwarf:{status:'unknown'}}])
  assert.deepEqual(projectAccountDwarfList({...base,streetFiles:f}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
});
test('B29 rejects wrong actor, stale street snapshot, malformed bytes and missing trusted display context',()=>{
 for(const a of [null,{...actor,shopId:101},{...actor,shopId:103,ownerName:'closed'},{...actor,revision:6},{...actor,worldId:'other'}])
  assert.throws(()=>projectAccountDwarfList({...base,actor:a}),/trusted committed/);
 for(const patch of [{worldId:'other'},{streetId:'other'},{revision:6},{nowSeconds:now-1},
  {dwarf:{status:'absent',bytes:''}},{dwarf:{status:'present',bytes,mtime:now+1}},{dwarf:{status:'present',bytes:'bad',mtime:now}}])
  assert.throws(()=>projectAccountDwarfList({...base,streetFiles:{...streetFiles,...patch}}));
 for(const patch of [{review:{}},{items:undefined},{terms:undefined},{townTaxRate:undefined},{townTaxRate:41}])
  assert.throws(()=>projectAccountDwarfList({...base,...patch}));
});

const fundedWorld={...world,shops:world.shops.map(s=>({...s,money:10000,paytoday:0,saletoday:0,taxtoday:0,item:s.item.map((v,i)=>i===0?100:v)}))};
const localBase={...base,world:fundedWorld};
const plan=(command,patch={})=>planAccountDwarfLocalMutation({...localBase,command,...patch});
const fresh={...streetFiles,dwarf:{status:'present',bytes:'',mtime:now}};
test('B30 local no-notice send stages exact tax and stock with no common effect',()=>{
 const before=structuredClone(localBase);
 const cmd={kind:'new',toId:101,itemId:1,count:20,price:50,unit:true,notice:false};
 const p=plan(cmd,{streetFiles:fresh});
 assert.equal(p.committable,false);assert.equal(p.commonWrite,null);
 assert.equal(p.streetWrite.dwarfBytes,row(1,now,100,101,1).replace(',1,2,100,',',1,20,1000,'));
 assert.deepEqual(p.streetWrite.stages,['data-write','dwarf-stage','commit-request','unlock']);
 assert.equal(p.streetWrite.shops[0].money,9900);assert.equal(p.streetWrite.shops[0].taxtoday,100);
 assert.equal(p.streetWrite.shops[0].item[0],80);
 assert.equal(p.responseAfterCommit.parcels.outgoing[0].no,1);
 assert.equal(Object.hasOwn(p.responseAfterCommit,'revision'),false);
 assert.equal(Object.hasOwn(p.responseAfterCommit,'streetWrite'),false);
 assert.equal(Object.hasOwn(p.responseAfterCommit,'expected'),false);
 p.expected.shops[0].item[0]=0;p.expected.dwarf.bytes='modified';
 assert.equal(fundedWorld.shops[0].item[0],100);assert.equal(fresh.dwarf.bytes,'');
 assert.deepEqual(localBase,before);
 assert.deepEqual(plan({...cmd,notice:true},{streetFiles:fresh}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
});
test('B30 receive pays actual sender and preserves order, reject and delete keep source data-write boundary',()=>{
 const received=plan({kind:'receive',numbers:[9]});
 assert.equal(received.streetWrite.shops[0].money,9900);
 assert.equal(received.streetWrite.shops[0].paytoday,100);
 assert.equal(received.streetWrite.shops[1].money,10100);
 assert.equal(received.streetWrite.shops[1].saletoday,100);
 assert.equal(received.streetWrite.shops[0].item[0],102);
 assert.equal(received.streetWrite.dataWrite,true);
 assert.equal(received.responseAfterCommit.parcels.incoming[0].mode,2);
 assert.equal(received.streetWrite.dwarfBytes.includes(row(7,now-172801,101,100,1)),false);
 const rejected=plan({kind:'reject',numbers:[9]});
 assert.equal(rejected.streetWrite.dataWrite,false);
 assert.equal(rejected.responseAfterCommit.parcels.incoming[0].mode,3);
 assert.deepEqual(rejected.streetWrite.shops,fundedWorld.shops.filter(s=>s.status===1));
 const deleted=plan({kind:'delete',numbers:[6,5]});
 assert.equal(deleted.streetWrite.dataWrite,true);
 assert.equal(deleted.streetWrite.shops[0].item[0],102);
 assert.deepEqual(deleted.responseAfterCommit.parcels.outgoing,[]);
 for(const [kind,dataWrite] of [['receive',true],['reject',false],['delete',false]]){
  const p=plan({kind,numbers:[]});assert.equal(p.streetWrite.dataWrite,dataWrite);
  assert.deepEqual(p.streetWrite.shops,fundedWorld.shops.filter(s=>s.status===1));
  assert.equal(p.commonWrite,null);
 }
});
test('B30 refuses stale or unknown authority, forged commands, unauthorized selection and insufficient cash',()=>{
 const c={kind:'receive',numbers:[9]};
 assert.deepEqual(plan(c,{streetFiles:{...streetFiles,dwarf:{status:'unknown'}}}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 for(const patch of [{actor:{...actor,revision:6}},{streetFiles:{...streetFiles,revision:6}},
  {command:{...c,actorId:101}},{command:{kind:'receive',numbers:[4]}},
  {command:{kind:'delete',numbers:[9]}},{command:{kind:'receive',numbers:[9,9]}},
  {streetFiles:fresh},{world:{...fundedWorld,shops:fundedWorld.shops.map(s=>s.id===100?{...s,money:0}:s)}}])
   assert.throws(()=>plan(c,patch));
});
