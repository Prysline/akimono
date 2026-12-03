import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../local-ui/account-entry-client.js',import.meta.url));
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+code.toString('base64'));
const row={shopId:100,shopname:'source shop',guild:'',rank:1,slot:0,itemId:79,name:'禮物卷',scale:'張',price:10000,stock:1,sold:0,buy:null};
const dto=()=>({ok:true,code:'STREET_LISTS',revision:4,scope:'stable-independent-desktop',peerPurchaseAvailable:false,products:{pageInfo:[0,0,0,0,-1,0],itemOptions:[0,79],shopOptions:[],rows:[{...row,itemType:10,sourceBuyIntent:{buy:'100!0!79',bk:'p2!0!0'}}],committable:false},shops:{pageInfo:[0,0,0,0,-1,0],itemOptions:[0,79],shopOptions:[],groups:[{shopId:100,shopname:'source shop',guild:'',rank:1,rows:[{...row,sourceBuyIntent:{buy:'100!0!79',bk:'p!0'}}]}],committable:false}});
test('F80 strict committed street list client, read only and no source intent leakage',async()=>{
 const read=async(v,status=200)=>createAccountEntryClient(async(url,opts)=>{
  assert.equal(url,'/api/account/street-lists');assert.deepEqual(opts,{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
  return {status,json:async()=>v};
 }).streetLists();
 const v=await read(dto());assert.equal(v.kind,'ok');assert.equal(v.revision,4);assert.equal(v.shopId,100);
 assert.equal(v.products[0].name,'禮物卷');assert.deepEqual(v.products,v.shops);
 assert.ok(!JSON.stringify(v).includes('sourceBuyIntent'));assert.ok(!JSON.stringify(v).includes('100!0!79'));
 for(const mutate of [x=>x.peerPurchaseAvailable=true,x=>x.products.committable=true,x=>x.products.rows[0].buy={buy:'100!0!79'},x=>x.products.rows[0].sourceBuyIntent.bk='p!0',x=>x.shops.groups[0].shopId=101,x=>x.products.rows[0].passwordHash='secret',x=>x.products.pageInfo[5]=1,x=>x.shops.groups[0].rows[0].stock=-1]){
  const bad=dto();mutate(bad);assert.deepEqual(await read(bad),{kind:'unknown'});
 }
 assert.deepEqual(await read(dto(),401),{kind:'unknown'});
 const empty=dto();empty.products.rows=[];empty.products.itemOptions=[0];empty.shops.groups[0].rows=[];empty.shops.itemOptions=[0];assert.deepEqual((await read(empty)).products,[]);
});
