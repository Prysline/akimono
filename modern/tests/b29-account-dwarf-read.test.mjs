import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewAccountDwarf,projectAccountDwarfList} from '../src/b-account-dwarf-read.mjs';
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
