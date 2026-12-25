import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewAccountDwarf} from '../src/b-account-dwarf-read.mjs';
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

import {materializeAccountDwarfLocalEffect} from '../src/b-account-dwarf-effect.mjs';
const funded={...world,shops:[world.shops[0],world.shops[3],world.shops[1],world.shops[2]].map(s=>({...s,money:10000,paytoday:0,saletoday:0,taxtoday:0,item:s.item.map((v,i)=>i===0?100:v),user:{keep:s.id}}))};
const input={...base,world:funded};
const effect=(kind,numbers,patch={})=>materializeAccountDwarfLocalEffect({...input,command:{kind,numbers},...patch});
test('B32 full source effect preserves interleaved closed rows, identity, order and unrelated shop data',()=>{
 const before=structuredClone(funded);
 const r=effect('receive',[9]);
 assert.equal(r.ok,true);assert.equal(r.committable,false);
 assert.deepEqual(r.shops.map(s=>s.id),[100,103,101,102]);
 assert.deepEqual(r.shops[1],funded.shops[1]);assert.deepEqual(r.shops[3],funded.shops[3]);
 assert.equal(r.shops[0].money,9900);assert.equal(r.shops[0].paytoday,100);
 assert.equal(r.shops[2].money,10100);assert.equal(r.shops[2].saletoday,100);
 assert.deepEqual(r.shops.map(s=>s.user),funded.shops.map(s=>s.user));
 assert.equal(r.dataWrite,true);assert.equal(r.commonWrite,null);
 assert.equal(r.dwarfWrite.bytes.includes(row(7,now-172801,101,100,1)),false);
 for(const k of ['revision','receipt','world','responseAfterCommit'])assert.equal(Object.hasOwn(r,k),false);
 r.shops[1].user.keep=0;r.expected.shops[0].money=0;
 assert.deepEqual(funded,before);
});
test('B32 preserves source DataWrite even on empty receive and does not write play for reject or empty delete',()=>{
 for(const [kind,dataWrite] of [['receive',true],['reject',false],['delete',false]]){
  const r=effect(kind,[]);
  assert.equal(r.dataWrite,dataWrite);
  assert.deepEqual(r.shops,funded.shops);
  assert.equal(r.stages.includes('data-write'),dataWrite);
  assert.equal(r.stages.includes('dwarf-stage'),true);
  assert.equal(r.commonWrite,null);
 }
 const reject=effect('reject',[9]);assert.equal(reject.dataWrite,false);
 assert.deepEqual(reject.shops,funded.shops);
 assert.equal(reject.dwarfWrite.bytes.includes(row(9,now,101,100,3)),true);
 const del=effect('delete',[5]);assert.equal(del.dataWrite,true);
 assert.equal(del.shops[0].item[0],102);assert.deepEqual(del.shops[1],funded.shops[1]);
});
test('B32 no-notice send produces full rows; unknown authority, stale scope and duplicate closed ID cannot publish',()=>{
 const command={kind:'new',toId:101,itemId:1,count:20,price:50,unit:true,notice:false};
 const fresh={...streetFiles,dwarf:{status:'present',bytes:'',mtime:now}};
 const r=materializeAccountDwarfLocalEffect({...input,command,streetFiles:fresh});
 assert.equal(r.shops[0].money,9900);assert.equal(r.shops[0].item[0],80);
 assert.deepEqual(r.shops[1],funded.shops[1]);assert.equal(r.commonWrite,null);
 assert.deepEqual(materializeAccountDwarfLocalEffect({...input,command:{...command,notice:true},streetFiles:fresh}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 assert.deepEqual(effect('receive',[9],{streetFiles:{...streetFiles,dwarf:{status:'unknown'}}}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 assert.throws(()=>effect('receive',[9],{actor:{...actor,revision:6}}));
 assert.throws(()=>effect('receive',[9],{world:{...funded,shops:[...funded.shops,{...funded.shops[1],id:100}]}}),/full committed shop rows/);
});
