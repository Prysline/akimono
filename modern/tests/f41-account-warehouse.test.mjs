import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const src=readFileSync(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const response=(status,json)=>({status,json:async()=>json});
const shop={id:100,shopName:'店',ownerName:'主',money:100,time:1,showcaseCount:1,showcase:[9],prices:[10000]};
const row={itemId:9,storage:false,typeId:9,count:1,experience:20,soldToday:0,soldYesterday:2,compiledCost:500,stockLimit:3,standardPrice:10000,marketPrice:null,balance:{label:'不足',percent:100}};
const types=Array.from({length:10},(_,i)=>({id:i+1,name:'類'+i}));
test('F41 warehouse and discard read uses server rows, preserves blocked and no name authority',async()=>{
 let warehouse={blocked:false,types,rows:[row]};
 const discardOffers=[{itemId:9,owned:1,human:false,options:[{count:1,label:'1（全部）'}]}];
 const api=createAccountEntryClient(async()=>response(200,{ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds:shop.time+43200,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},warehouse,discardOffers}));
 assert.deepEqual((await api.commerce()).warehouse,warehouse);
 assert.deepEqual((await api.commerce()).discardOffers,discardOffers);
 warehouse={blocked:true,types,rows:[]};assert.equal((await api.commerce()).warehouse.blocked,true);
 warehouse={blocked:true,types,rows:[row]};assert.equal((await api.commerce()).warehouse,null);
});
test('F41 showcase projection binds source row to zero-based shelf and actual price',async()=>{
 let showcase={source:'r4-frozen-inc-sc.v1',taxModeLabel:'',rows:[{shelf:0,itemId:9,tax:0,taxRate:0}]};
 const api=createAccountEntryClient(async()=>response(200,{ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds:shop.time+43200,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},showcase}));
 assert.deepEqual((await api.commerce()).showcase,{taxModeLabel:'',rows:[{shelf:0,itemId:9,price:10000,tax:0,taxRate:0}]});
 showcase={...showcase,rows:[{shelf:0,itemId:10,tax:0,taxRate:0}]};assert.equal((await api.commerce()).showcase,null);
});
test('F41 discard/showcase exact requests and selected real receipt',async()=>{
 const calls=[];
 const api=createAccountEntryClient(async(path,opts)=>{
  calls.push([path,JSON.parse(opts.body)]);
  return response(200,{ok:true,code:'COMMITTED',revision:8,details:path.endsWith('/discard')?
   {shopId:100,itemId:9,discardedCount:1,stockAfter:0,garbageAdded:2000,timeSpentSeconds:0}:
   {shopId:100,shelf:0,displayedItemId:0,unitPrice:0,timeAfterSeconds:10}});
 });
 assert.equal((await api.discard({expectedRevision:7,itemId:9,count:1,shopId:1})).kind,'ok');
 assert.equal((await api.showcase({expectedRevision:7,shelf:0,itemId:0,per:100,priceOverride:0,shopId:1})).kind,'ok');
 assert.deepEqual(calls,[['/api/account/discard',{expectedRevision:7,itemId:9,count:1}],['/api/account/showcase',{expectedRevision:7,shelf:0,itemId:0,per:100,priceOverride:0}]]);
});
test('F41 balance projection preserves only source-provided values',async()=>{
 const balance={source:'r4-frozen-inc-info-independent.v1',accruedMaintenance:3,shelfMaintenance:4,previousMaintenance:0,previousTax:0,baseTaxRate:0,totalExperiencePercent:2,dignity:0,rankingCount:0,foundedLabel:'1日',taxModeLabel:'',jobName:'自由業',dignityName:'一般'};
 const api=createAccountEntryClient(async()=>response(200,{ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds:shop.time+43200,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},balance}));
 const {source,...expected}=balance;assert.deepEqual((await api.commerce()).balance,expected);
});
test('F41 frozen item name source exact 79 IDs and original shelf percent controls',()=>{
 const ui=readFileSync(new URL('../local-ui/account-entry.js',import.meta.url),'utf8');
 const dsl=readFileSync(new URL('../../custom/inc-item-data.cgi',import.meta.url),'utf8').replace(/\r\n/g,'\n');
 const names={};
 for(const b of dsl.split(/^@@ITEM(?:\s|$)/m).slice(1)){
  const head=b.split(/^\s*@@/m)[0];names[Number(head.match(/^\tno\s+(\d+)/m)[1])]=head.match(/^\tname[ \t]+([^#\r\n]+)/m)[1].trim();
 }
 assert.equal(Object.keys(names).length,79);assert.deepEqual(JSON.parse(ui.match(/const sourceItemNames=Object.freeze\((\{[^\n]+\})\);/)[1]),names);
 assert.ok(ui.includes('[50,60,70,80,90,100,110,120]'));assert.ok(ui.includes('itemId:0,per:100,priceOverride:0'));
 assert.ok(ui.includes('warehouse?.blocked'));assert.ok(ui.includes('r.count>0&&discard'));assert.ok(ui.includes('renderWarehouseCommerce(commerce)'));
});
test('F41 source pin independently hashes normalized source bytes',()=>{
 const dsl=readFileSync(new URL('../../custom/inc-item-data.cgi',import.meta.url),'utf8').replace(/\r\n/g,'\n');
 assert.equal(createHash('sha1').update('blob '+Buffer.byteLength(dsl)+'\0').update(dsl).digest('hex'),'7a18185e98b32aee82ca1ce30d6f3c395157dbcb');
});

test('F147 full source warehouse retains only exact supply graph segments, rejects tampered assets/width and keeps legacy rows unchanged',async()=>{
 const graphDisplay={text:'不足  100%',segments:[{kind:'image',asset:'r.gif',width:50,height:12},{kind:'text',text:' 不足 '},{kind:'image',asset:'t.gif',width:50,height:12}]};
 const fullRow={...row,name:'地圖',experiencePercent:2,shelfListings:[{shelf:0,number:1,price:10000}],itemLink:{kind:'item',no:9,bk:'s'},supplyPoint:10,graph:{type:2,left:0,bar:50,right:50},graphDisplay};
 let candidate=fullRow;
 const api=createAccountEntryClient(async()=>response(200,{ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds:shop.time+43200,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},warehouse:{source:'r4-frozen-owner-warehouse.v1',shopId:100,mobile:false,tp:0,blocked:false,types,rows:[candidate],storageRows:[],retailRows:[candidate]}}));
 assert.deepEqual((await api.commerce()).warehouse.rows[0].graphDisplay,graphDisplay);
 for(const altered of [{...graphDisplay,segments:[{...graphDisplay.segments[0],asset:'../../private'},...graphDisplay.segments.slice(1)]},{...graphDisplay,segments:[{...graphDisplay.segments[0],width:51},...graphDisplay.segments.slice(1)]}]){
  candidate={...fullRow,graphDisplay:altered};assert.equal((await api.commerce()).warehouse,null);
 }
});
