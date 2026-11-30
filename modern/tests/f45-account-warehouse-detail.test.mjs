import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const ui=readFileSync(new URL('../local-ui/account-entry.js',import.meta.url),'utf8');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const shop={id:100,shopName:'店',ownerName:'主',money:100,time:1};
const row={itemId:9,storage:false,typeId:9,count:1,experience:20,soldToday:0,soldYesterday:2,compiledCost:500,stockLimit:3,standardPrice:10000,marketPrice:null,balance:{label:'不足',percent:100}};
const types=Array.from({length:10},(_,i)=>({id:i+1,name:'類'+(i+1)}));
const marketItems=Array.from({length:79},(_,i)=>({...row,itemId:i+1,displayedStock:0,lowestPrice:null,highestPrice:null,saleWarning:null}));
test('F45 stable warehouse details use exact source marketItems, not fabricated stock or market price',async()=>{
 let warehouse={blocked:false,types,rows:[row],marketItems};
 const api=createAccountEntryClient(async()=>({status:200,json:async()=>({ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds:shop.time+43200,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},warehouse})}));
 assert.equal((await api.commerce()).warehouse.marketItems.length,79);
 assert.equal((await api.commerce()).warehouse.marketItems[8].marketPrice,null);
 warehouse={...warehouse,marketItems:marketItems.slice(1)};assert.equal((await api.commerce()).warehouse.marketItems,null);
});
test('F45 source USE material count, holding, shortfall and proficiency are preserved',async()=>{
 const offer={itemId:79,useId:0,itemName:'禮物卷',useName:'交換',owned:1,maxUseCount:1,moneyPerUse:0,timePerUseSeconds:1800,canUse:true,singleUseOnly:true,
 materials:[{itemId:79,count:1}],materialRoutes:[{itemId:79,name:'禮物卷',required:1,owned:1,missing:0}],proficiency:20,requiredProficiency:0,maxUseCountReason:'材料最大'};
 const api=createAccountEntryClient(async()=>({status:200,json:async()=>({ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds:shop.time+43200,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},useOffers:[offer]})}));
 let o=(await api.commerce()).useOffers[0];assert.deepEqual(o.materials,offer.materialRoutes);assert.equal(o.proficiency,20);assert.equal(o.maxUseCountReason,'材料最大');
 offer.materialRoutes[0].required=2;assert.equal((await api.commerce()).useOffers[0].materials,null);
});
function node(tag){return {tag,textContent:'',children:[],events:{},append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n},setAttribute(k,v){this[k]=v},addEventListener(k,f){this.events[k]=f}};}
const flat=n=>[n,...n.children.flatMap(flat)];
test('F45 source ten category controls filter sale rows only, retain storage and hide zero stock details',()=>{
 const start=ui.indexOf('function renderWarehouseRows('),end=ui.indexOf('function renderWarehouseCommerce(',start);
 const render=new Function('document','sourceItemName','tableRows','moneyText','element','commerceForm','shelfForm','paint',
 'let warehouseType=0,mode="owner",pending=false,revision=7;'+ui.slice(start,end)+';return renderWarehouseRows;')({createElement:node},id=>'物品'+id,
 (host,header,rows)=>{for(const row of rows){const tr=node('tr');for(const c of row){if(typeof c==='string'){const n=node('td');n.textContent=c;tr.append(n);}else tr.append(c);}host.append(tr);}},
 String,(tag,value='')=>Object.assign(node(tag),{textContent:value}),()=>{},()=>{},()=>{});
 const root=node('div'),storage={...row,itemId:63,storage:true,typeId:10},zero={...row,itemId:10,count:0,typeId:1};
 render({warehouse:{blocked:false,types,rows:[row,storage,zero],marketItems:[marketItems[8],{...marketItems[62],storage:true}, {...marketItems[9],count:0}]}},root,[]);
 assert.equal(flat(root).filter(n=>n.tag==='button').length,11);
 assert.equal(flat(root).filter(n=>n.tag==='details').length,2);
 flat(root).find(n=>n.textContent==='類1').events.click();
 assert.equal(flat(root).filter(n=>n.tag==='details').length,1);
 assert.ok(flat(root).some(n=>n.textContent==='物品10'));assert.ok(!flat(root).some(n=>n.textContent==='物品9'));
});
