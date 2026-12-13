import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewSharedHouseViews,projectSharedHouseView} from '../src/original-r4-shared-house-views.mjs';
import {projectAccountHouseHttpResult,dispatchAccountSharedHouseHttp} from '../src/b-account-shared-house-http.mjs';
const dir=new URL('./original-perl/',import.meta.url);
const review=reviewSharedHouseViews(Object.fromEntries(Object.entries({wrapper:'pinned-bride.cgi',town:'pinned-hometown.cgi',edit:'pinned-inc-html-bride-edit.cgi',form:'pinned-inc-html-bride.cgi',view:'pinned-inc-html-bride-list.cgi',map:'../../../custom/inc-hometown.cgi',calc:'calc.cgi',config:'../../../_config.cgi',itemDsl:'../../../custom/inc-item-data.cgi',rebelDsl:'../../../custom/inc-rebel-data.cgi',func:'inc-func.cgi',time:'pinned-time.cgi',detail:'core-detail.cgi'}).map(([k,p])=>[k,readFileSync(new URL(p,dir),'utf8')])));
const shop=(id,name)=>({id,status:1,name,shopname:name+'店',point:100,money:50000000,item:Array(79).fill(10)});
const shops=[shop(100,'甲'),shop(101,'乙'),shop(102,'丙')],items=Array.from({length:79},(_,i)=>({id:i+1,name:'Item'+(i+1),flag:'',scale:'個',limit:100,sort:i}));
const owner={token:'owner',client:'fixture'},guest={token:null,client:'fixture'};
const brideBytes='9,860000,3,100,101,1:0:3,7:0:2,30000001,101,a\n';
const privateValue={bytes:'secret',plan:{private:true}};
function result({guest=false,view='church',no=null,place=null,divorce=false,actorId=100}={}){
 const p=projectSharedHouseView({review,view,shops,actorId:guest?null:actorId,guest,brideBytes,nowSeconds:864000,items,terms:['','$','元','赤字'],city:{develop:5501,safety:3999},no,place,divorce});
 if(p.rows.length)p.rows[0].privateValue=privateValue;
 if(p.forms.length)p.forms[0].privateValue=privateValue;
 if(p.house){p.house.privateValue=privateValue;if(p.house.slots?.length)p.house.slots[0].privateValue=privateValue}
 return {ok:true,code:'SHARED_HOUSE_VIEW',revision:5,shopId:guest?null:actorId,sharedHouse:{...p,privateValue},privateValue};
}
test('B38 public church retains original bands and item types without private assets, links or forms',()=>{
 const dto=projectAccountHouseHttpResult(result({guest:true}),{guest:true});
 assert.equal(dto.shopId,null);assert.equal(dto.sharedHouse.rows[0].link,null);
 assert.equal(dto.sharedHouse.rows[0].money,undefined);assert.deepEqual(dto.sharedHouse.rows[0].storedItemIds,[1,0,3]);
 assert.equal(JSON.stringify(dto).includes('privateValue'),false);assert.deepEqual(dto.sharedHouse.forms,[]);
 assert.throws(()=>projectAccountHouseHttpResult(result(),{guest:true}));
});
test('B38 member storage and zero slot preserved, observer cannot see money/slots or raw divorce form',()=>{
 const d=projectAccountHouseHttpResult(result({view:'detail',no:9}),{view:'detail'});
 assert.equal(d.sharedHouse.house.money,30000001);assert.equal(d.sharedHouse.house.slots[0].slot,0);
 assert.equal(d.sharedHouse.forms[1].fields.find(f=>f.type==='select').options.some(o=>o.value===0),true);
 assert.equal(d.sharedHouse.forms.some(f=>f.fields.some(x=>x.name==='id')),false);
 assert.equal(JSON.stringify(d).includes('privateValue'),false);
 const o=result({view:'detail',no:9,actorId:102});o.sharedHouse.house.money=999;o.sharedHouse.house.slots=[{privateValue}];
 const observer=projectAccountHouseHttpResult(o,{view:'detail'});assert.equal(observer.sharedHouse.house.money,undefined);assert.equal(observer.sharedHouse.house.slots,undefined);
 assert.throws(()=>projectAccountHouseHttpResult(result({view:'detail',no:9,actorId:102,divorce:true}),{view:'detail'}));
});
test('B38 original map, proposal and construction views preserve reviewed assets and form choices',()=>{
 const t=projectAccountHouseHttpResult(result({view:'town'}),{view:'town'});assert.equal(t.sharedHouse.tiles.length,16);assert.equal(t.sharedHouse.road,2);
 assert.deepEqual(t.sharedHouse.tiles.find(x=>x.code===101).link,{route:'bride',no:9});
 const p=projectAccountHouseHttpResult(result({view:'propose',actorId:102}),{view:'propose'});assert.deepEqual(p.sharedHouse.forms[0].fields[1].options.map(o=>o.value),[100,101,102]);
 const c=projectAccountHouseHttpResult(result({view:'construct',no:9,place:102}),{view:'construct'});assert.equal(c.sharedHouse.forms[0].cost,15000000);
 const forged=result({view:'town'});forged.sharedHouse.tiles[0].asset='/private/file';
 assert.throws(()=>projectAccountHouseHttpResult(forged,{view:'town'}));
});
test('B38 exact routes, guest token boundary and strict one-shot mutation with no retry',async()=>{
 const calls=[],publisher={readSharedHouse(x){calls.push(x);return result(x)},mutateOwnerSharedHouse(x){calls.push(x);return result()}};
 assert.equal((await dispatchAccountSharedHouseHttp({method:'GET',path:'/house/public',publisher,request:guest})).shopId,null);
 assert.equal((await dispatchAccountSharedHouseHttp({method:'GET',path:'/house/public',publisher,request:owner})).code,'OWNER_SESSION_DENIED');
 assert.equal((await dispatchAccountSharedHouseHttp({method:'GET',path:'/house/construct/9/102',publisher,request:owner})).sharedHouse.view,'construct');
 assert.equal(calls[1].no,9);assert.equal(calls[1].place,102);assert.equal(calls[1].request,owner);
 assert.equal(await dispatchAccountSharedHouseHttp({method:'GET',path:'/house/detail/09',publisher,request:owner}),null);
 assert.equal((await dispatchAccountSharedHouseHttp({method:'GET',path:'/house/detail/9007199254740992',publisher,request:owner})).code,'BAD_REQUEST');
 assert.equal((await dispatchAccountSharedHouseHttp({method:'GET',path:'/house',publisher:{},request:owner})).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 const body={expectedRevision:5,command:{kind:'minus',no:9,item:0,count:0}},x={method:'POST',path:'/house/mutate',publisher,request:owner,body};
 assert.equal((await dispatchAccountSharedHouseHttp(x)).shopId,100);assert.deepEqual(calls[2].body,body);assert.equal(calls[2].request,owner);
 assert.equal((await dispatchAccountSharedHouseHttp({...x,body:{...body,actorId:101}})).code,'BAD_REQUEST');assert.equal(calls.length,3);
 const err=new Error('uncertain');let attempts=0;
 await assert.rejects(()=>dispatchAccountSharedHouseHttp({...x,publisher:{mutateOwnerSharedHouse(){attempts++;throw err}}}),e=>e===err);assert.equal(attempts,1);
});
