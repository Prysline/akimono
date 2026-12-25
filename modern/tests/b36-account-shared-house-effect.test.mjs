import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewSharedHouse,parseSharedHouses} from '../src/original-r4-shared-house.mjs';
import {materializeAccountSharedHouseEffect,parseAccountSharedHouseCommand} from '../src/b-account-shared-house-effect.mjs';
const dir=new URL('./original-perl/',import.meta.url);
const reviewed=reviewSharedHouse(Object.fromEntries(Object.entries({wrapper:'pinned-bride.cgi',town:'pinned-hometown.cgi',edit:'pinned-inc-html-bride-edit.cgi',form:'pinned-inc-html-bride.cgi',view:'pinned-inc-html-bride-list.cgi',map:'../../../custom/inc-hometown.cgi',calc:'calc.cgi',config:'../../../_config.cgi',itemDsl:'../../../custom/inc-item-data.cgi',rebelDsl:'../../../custom/inc-rebel-data.cgi'}).map(([k,p])=>[k,readFileSync(new URL(p,dir),'utf8')])));
const shop=(id,name)=>({id,status:1,name,shopname:name+'店',point:100,money:100000000,item:Array.from({length:79},(_,i)=>i===0?100:0),paytoday:777,other:{shelf:5}});
const closed={id:103,status:0,archive:{money:123}};
const base=()=>({reviewed,world:{revision:5,shops:[shop(100,'甲'),closed,shop(101,'乙'),shop(102,'丙')]},actorId:100,brideFile:{status:'absent'},nowSeconds:1000000,body:{expectedRevision:5,command:{kind:'new',targetId:101}}});
const next=(x,e,actorId,command)=>({...x,world:{revision:x.world.revision+1,shops:e.shops},actorId,brideFile:{status:'present',bytes:e.brideWrite.bytes,mtime:x.nowSeconds},body:{expectedRevision:x.world.revision+1,command}});
const apply=x=>{const before=structuredClone(x.world);const e=materializeAccountSharedHouseEffect(x);assert.deepEqual(x.world,before);assert.deepEqual(e.shops[1],closed);assert.deepEqual(e.shops[3],before.shops[3]);assert.equal(e.committable,false);return e};
test('B36 proposal and marriage preserve full rows, original fees, ordered logs and source stages',()=>{
 const x=base(),a=apply(x);assert.equal(a.shops[0].money,95000000);assert.equal(a.shops[0].paytoday,777);
 assert.deepEqual(a.shops[2],x.world.shops[2]);assert.equal(a.dataWrite,true);
 assert.deepEqual(a.stages,['data-write','bride-stage','renew-log','commit-request','unlock']);
 assert.deepEqual(a.logCalls,[[3,0,{key:'%1 (%2)が %3 (%4)に結婚を申し込みました。',args:['甲','甲店','乙','乙店']}]]);
 const y=next(x,a,101,{kind:'agree',no:1}),b=apply(y);
 assert.equal(b.shops[2].money,95000000);assert.equal(parseSharedHouses(b.brideWrite.bytes)[0].money,10000000);
 assert.deepEqual(b.logCalls.map(l=>l[0]),[3,1]);assert.deepEqual(b.shops[0],a.shops[0]);
 assert.deepEqual(b.expectedBrideFile,y.brideFile);
});
test('B36 rejection, withdrawal and divorce keep distinct source write boundaries and no invented refund',()=>{
 const x=base(),a=apply(x);
 const r=apply(next(x,a,101,{kind:'dis',no:1}));assert.equal(r.dataWrite,false);
 assert.deepEqual(r.stages,['bride-stage','renew-log','commit-request','unlock']);assert.equal(r.shops[0].money,95000000);assert.equal(r.brideWrite.bytes,'');
 const w=apply(next(x,a,100,{kind:'end',no:1}));assert.equal(w.dataWrite,true);assert.equal(w.shops[0].money,100000000);
 const y=next(x,a,101,{kind:'agree',no:1}),m=apply(y);
 const d=apply(next(y,m,100,{kind:'divorce',no:1}));assert.equal(d.dataWrite,false);assert.equal(d.brideWrite.bytes,'');assert.equal(d.shops[0].money,95000000);
});
test('B36 storage zero maximum, construction and expansion preserve source stage and original slot selection',()=>{
 let x=base(),e=apply(x);
 const step=(id,c)=>{x=next(x,e,id,c);e=apply(x);return e};
 step(101,{kind:'agree',no:1});step(100,{kind:'plus',no:1,item:-1,count:10000000});
 assert.equal(step(100,{kind:'con',no:1,place:101}).dataWrite,false);
 const deposit=step(100,{kind:'plus',no:1,item:1,count:0});assert.equal(deposit.shops[0].item[0],0);assert.equal(deposit.receipt.count,100);
 const take=step(101,{kind:'minus',no:1,item:0,count:0});assert.equal(take.shops[2].item[0],200);
 step(101,{kind:'plus',no:1,item:-1,count:30000000});
 const expansion=step(101,{kind:'more',no:1});assert.equal(expansion.dataWrite,false);
 assert.equal(parseSharedHouses(expansion.brideWrite.bytes)[0].mode,5);
});
test('B36 refuses stale or unknown authority, closed/third-party actor and forged commands',()=>{
 const x=base();
 for(const patch of [{actorId:103},{brideFile:{status:'unknown'}},{brideFile:{status:'present',bytes:'',mtime:null}},{world:{...x.world,revision:6}},{world:{...x.world,shops:[...x.world.shops,closed]}}])assert.throws(()=>materializeAccountSharedHouseEffect({...x,...patch}));
 const a=apply(x),y=next(x,a,102,{kind:'agree',no:1});assert.throws(()=>materializeAccountSharedHouseEffect(y),/member/);
 for(const body of [{...x.body,actorId:101},{...x.body,command:{...x.body.command,nowSeconds:1}},{...x.body,command:{kind:'minus',no:1,item:9,count:0}},{...x.body,command:{kind:'plus',no:1,item:0,count:0}}])assert.throws(()=>parseAccountSharedHouseCommand(body));
 const present={...x,brideFile:{status:'present',bytes:'',mtime:999999}};
 assert.deepEqual(apply(present).expectedBrideFile,present.brideFile);assert.deepEqual(a.expectedBrideFile,{status:'absent'});
});
