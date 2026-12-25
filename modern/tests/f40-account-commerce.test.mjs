import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const response=(status,json)=>({status,json:async()=>json});
const shop={id:100,shopName:'店',ownerName:'主',money:100,time:1};
test('F40 exact market quote and zero-stock denied source rows remain unaltered',async()=>{
 const rows=[{itemId:9,name:'地圖',price:10000,marketStock:1,shelf:0,owned:0,canBuy:true,reason:null},{itemId:13,name:'書',price:0,marketStock:0,shelf:null,owned:0,canBuy:false}];
 const api=createAccountEntryClient(async()=>response(200,{ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds:shop.time+43200,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},marketOffers:rows}));
 const r=await api.commerce();
 assert.deepEqual(r.marketOffers.map(o=>[o.itemId,o.price,o.marketStock,o.shelf,o.canBuy,o.form]),[[9,10000,1,0,true,null],[13,0,0,null,false,null]]);
});
test('F40 exact buy/gift/use routes and whitelisted receipt, no retry or client identity',async()=>{
 const calls=[];
 const api=createAccountEntryClient(async(path,opts)=>{
  calls.push([path,JSON.parse(opts.body)]);
  const b=calls.at(-1)[1];
  return response(200,{ok:true,code:'COMMITTED',revision:8,details:path.endsWith('/buy')?
   {shopId:100,itemId:b.itemId,purchasedCount:1,unitPrice:b.expectedPrice,totalPaid:10000,tax:0,timeConsumedSeconds:1200,voucherReward:0}:
   {shopId:100,itemId:b.itemId,useId:b.useId,effectiveCount:1,moneySpent:0,timeSpentSeconds:1800,originalAddItem:[]}});
 });
 assert.equal((await api.buy({expectedRevision:7,itemId:9,requestedCount:1,marketShelf:0,expectedPrice:10000,shopId:1})).kind,'ok');
 assert.equal((await api.gift({expectedRevision:7,itemId:79,useId:0,requestedCount:1,shopId:1})).kind,'ok');
 assert.equal((await api.use({expectedRevision:7,itemId:63,useId:1,requestedCount:1,randomDraws:[0]})).kind,'ok');
 assert.deepEqual(calls,[['/api/account/buy',{expectedRevision:7,itemId:9,requestedCount:1,marketShelf:0,expectedPrice:10000}],['/api/account/gift',{expectedRevision:7,itemId:79,useId:0,requestedCount:1}],['/api/account/use',{expectedRevision:7,itemId:63,useId:1,requestedCount:1}]]);
 let n=0;const bad=createAccountEntryClient(async()=>{n++;return response(200,{ok:true,code:'COMMITTED',revision:8,details:{shopId:100,itemId:10,purchasedCount:1,unitPrice:10000,totalPaid:10000,tax:0,timeConsumedSeconds:1200}})});
 assert.equal((await bad.buy({expectedRevision:7,itemId:9,requestedCount:1,marketShelf:0,expectedPrice:10000})).kind,'unknown');assert.equal(n,1);
});
test('F40 USE projection preserves authoritative count and denies malformed DTOs',async()=>{
 const row={itemId:63,useId:1,itemName:'工具',useName:'擴建',owned:1,maxUseCount:1,moneyPerUse:20000,timePerUseSeconds:3600,canUse:true,singleUseOnly:true};
 let rows=[row];const api=createAccountEntryClient(async()=>response(200,{ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds:shop.time+43200,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},useOffers:rows}));
 assert.deepEqual((await api.commerce()).useOffers,[{...row,reason:null}]);
 rows=[{...row,maxUseCount:-1}];assert.equal((await api.commerce()).useOffers,null);
});
test('F40 actual entry mounts source view and gates empty market and USE by server flags',()=>{
 const ui=readFileSync(new URL('../local-ui/account-entry.js',import.meta.url),'utf8');
 assert.ok(ui.includes('o.marketStock>0'));assert.ok(ui.includes('expectedPrice:o.price'));assert.ok(ui.includes('marketShelf:o.shelf'));
 assert.ok(ui.includes('o.itemId===79&&!native&&!ownStreet?api.gift:api.use'));assert.ok(ui.includes('!o.canUse||o.maxUseCount<1'));
 assert.ok(ui.includes('result.details.shopId!==ownerId'));assert.ok(ui.includes('renderCommerce(commerce)'));
});
