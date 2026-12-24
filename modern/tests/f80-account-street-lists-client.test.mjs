import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../local-ui/account-entry-client.js',import.meta.url));
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+code.toString('base64'));
const row={shopId:100,shopname:'source shop',guild:'',rank:1,slot:0,itemId:79,name:'禮物卷',scale:'張',price:10000,stock:1,sold:0,buy:null};
const choices=[{id:0,name:'なし'},{id:79,name:'禮物卷'}];
const dto=()=>({guest:false,filters:{productPage:0,shopPage:0,tp:0,itn:0,ds:0,senditem:0},typeChoices:Array.from({length:11},(_,id)=>({id,name:String(id)})),ok:true,code:'STREET_LISTS',revision:4,scope:'stable-independent-desktop',peerPurchaseAvailable:false,products:{pageInfo:[0,0,0,0,-1,0],itemOptions:[0,79],itemChoices:structuredClone(choices),shopOptions:[],shopChoices:[],rows:[{...row,itemType:10,sourceBuyIntent:{buy:'100!0!79',bk:'p2!0!0'}}],committable:false},shops:{pageInfo:[0,0,0,0,-1,0],itemOptions:[0,79],itemChoices:structuredClone(choices),shopOptions:[],shopChoices:[],groups:[{shopId:100,shopname:'source shop',guild:'',rank:1,rows:[{...row,sourceBuyIntent:{buy:'100!0!79',bk:'p!0'}}]}],committable:false}});
test('F80 strict committed street list client, read only and no source intent leakage',async()=>{
 const read=async(v,status=200)=>createAccountEntryClient(async(url,opts)=>{
  assert.equal(url,'/api/account/street-lists?tp=0');assert.deepEqual(opts,{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
  return {status,json:async()=>v};
 }).streetLists();
 const v=await read(dto());assert.equal(v.kind,'ok');assert.equal(v.revision,4);assert.equal(v.shopId,100);
 assert.equal(v.products[0].name,'禮物卷');assert.deepEqual(v.products,v.shops);
 assert.ok(!JSON.stringify(v).includes('sourceBuyIntent'));assert.ok(!JSON.stringify(v).includes('100!0!79'));
 for(const mutate of [x=>x.peerPurchaseAvailable=true,x=>x.products.committable=true,x=>x.products.rows[0].buy={buy:'100!0!79'},x=>x.products.rows[0].sourceBuyIntent.bk='p!0',x=>x.shops.groups[0].shopId=101,x=>x.products.rows[0].passwordHash='secret',x=>x.products.pageInfo[5]=1,x=>x.shops.groups[0].rows[0].stock=-1]){
  const bad=dto();mutate(bad);assert.deepEqual(await read(bad),{kind:'unknown'});
 }
 assert.deepEqual(await read(dto(),401),{kind:'unknown'});
 const empty=dto();empty.products.rows=[];empty.products.itemOptions=[0];empty.products.itemChoices=choices.slice(0,1);empty.products.pageInfo[2]=-1;empty.shops.groups[0].rows=[];empty.shops.itemOptions=[0];empty.shops.itemChoices=choices.slice(0,1);assert.deepEqual((await read(empty)).products,[]);
});

test('F85 guest selectors, canonical query, no purchase or hidden palace task',async()=>{
 const guest=dto();guest.guest=true;guest.filters.tp=10;guest.filters.itn=79;
 for(const x of [guest.products,guest.shops]){x.shopOptions=[{id:100,selected:false}];x.shopChoices=[{id:100,selected:false,name:'source shop'}];}
 guest.products.rows[0].sourceBuyIntent=null;guest.shops.groups[0].rows[0].sourceBuyIntent=null;
 const read=v=>createAccountEntryClient(async(url,opts)=>{assert.equal(url,'/api/account/street-lists/public?tp=10&itn=79');assert.equal(opts.method,'GET');return {status:200,json:async()=>v};}).streetLists({guest:true,filters:{tp:10,itn:79}});
 assert.equal((await read(guest)).products[0].itemId,79);
 const forged=structuredClone(guest);forged.products.rows[0].sourceBuyIntent={buy:'100!0!79',bk:'p2!0!79'};assert.deepEqual(await read(forged),{kind:'unknown'});
 const mismatch=structuredClone(guest);mismatch.filters.itn=0;assert.deepEqual(await read(mismatch),{kind:'unknown'});
 assert.deepEqual(await createAccountEntryClient(()=>{throw Error('must not fetch');}).streetLists({guest:true,filters:{actor:100}}),{kind:'unknown'});
 const palace={ok:true,code:'PALACE_VIEW',revision:4,scope:'stable-independent-desktop',shopName:'source shop',ownerName:'owner',point:0,requiredPoint:20000,audience:'denied',canMeet:false,dignity:null,mission:null,canComplete:false,sourceSubmitVisible:false,submissionAvailable:false};
 const view=v=>createAccountEntryClient(async(url,opts)=>{assert.equal(url,'/api/account/palace');assert.equal(opts.method,'GET');return {status:200,json:async()=>v};}).palace();
 assert.equal((await view(palace)).mission,null);
 const granted={...palace,point:20000,audience:'granted',canMeet:true,dignity:0,mission:{index:0,message:'source',item:{itemId:79,name:'禮物卷',scale:'張',type:10},count:1,owned:0},sourceSubmitVisible:true};
 assert.equal((await view(granted)).mission.count,1);
 assert.deepEqual(await view({...palace,mission:granted.mission}),{kind:'unknown'});
 assert.equal((await view({...granted,submissionAvailable:true})).submissionAvailable,true);
 assert.deepEqual(await view({...palace,submissionAvailable:true}),{kind:'unknown'});
});

test('several shops: peers, ranks and pages are accepted only when consistent',async()=>{
 const filters={productPage:0,shopPage:1,tp:0,itn:0,ds:0,senditem:0};
 const names=['a','b','c','d','e','f'].map(x=>x+' shop');
 const peers=()=>names.slice(1).map((name,i)=>({id:101+i,selected:false,name}));
 const street=()=>{
  const v=dto();v.filters={...filters};
  for(const x of [v.products,v.shops]){x.shopChoices=peers();x.shopOptions=peers().map(({name,...o})=>o);}
  const item=(i,bk)=>({...row,shopId:100+i,shopname:names[i],rank:i+1,sourceBuyIntent:{buy:(100+i)+'!0!79',bk}});
  v.products.rows=[0,5].map(i=>({...item(i,'p2!0!0'),itemType:10}));v.products.pageInfo=[0,0,1,0,-1,0];
  v.shops.pageInfo=[1,5,5,0,0,1];v.shops.groups=[{shopId:105,shopname:names[5],guild:'',rank:6,rows:[item(5,'p!1')]}];
  return v;
 };
 const read=v=>createAccountEntryClient(async()=>({status:200,json:async()=>v})).streetLists({filters:{shopPage:1}});
 const v=await read(street());
 assert.equal(v.kind,'ok');assert.equal(v.shopId,null);assert.deepEqual(v.groups.map(g=>[g.shopId,g.rank,g.rows.length]),[[105,6,1]]);
 assert.deepEqual(v.products.map(r=>r.shopname),[names[0],names[5]]);
 for(const mutate of [x=>x.shops.groups[0].rank=5,x=>x.shops.pageInfo[5]=0,x=>x.products.rows[1].shopname='other',x=>x.products.rows[1].rank=1,
  x=>{x.products.rows[1].shopId=999;x.products.rows[1].sourceBuyIntent.buy='999!0!79';},x=>x.shops.shopOptions[0].id=102,x=>x.products.shopChoices.pop()]){
  const bad=street();mutate(bad);assert.deepEqual(await read(bad),{kind:'unknown'},String(mutate));
 }
});
