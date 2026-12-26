import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseDsl} from '../src/parse-dsl.mjs';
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
function node(tag){return {tag,textContent:'',children:[],events:{},dataset:{},focused:false,get childElementCount(){return this.children.length},append(...n){this.children.push(...n)},prepend(...n){this.children.unshift(...n)},replaceChildren(...n){this.children=n},setAttribute(k,v){this[k]=v},addEventListener(k,f){this.events[k]=f},focus(){this.focused=true},querySelector(selector){const match=/^\[data-stock-type="(\d+)"\]$/.exec(selector);assert.ok(match,'supported stock selector');return flat(this).find(n=>n.dataset.stockType===match[1])??null}};}
const flat=n=>[n,...n.children.flatMap(flat)];
const sourceItemDetails=JSON.parse(ui.match(/^const sourceItemDetails=.*?Object.freeze\((.*)\);$/m)[1]);
test('F114 all 79 static ITEM descriptions and units match pinned source without executing HTML',()=>{
 const raw=readFileSync(new URL('../../custom/inc-item-data.cgi',import.meta.url));
 assert.equal(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex'),'7a18185e98b32aee82ca1ce30d6f3c395157dbcb');
 const items=parseDsl(raw.toString('utf8'),'custom/inc-item-data.cgi').blocks.filter(b=>b.kind==='ITEM');
 assert.equal(items.length,79);assert.deepEqual(sourceItemDetails,Object.fromEntries(items.map(b=>[b.fields.no[0].value,[b.fields.scale[0].value,b.fields.info[0].value]])));
 assert.equal(sourceItemDetails[11][1],'夢想快速致富（抽獎日<B>機率</B>大概是2天抽1次）');
});
test('F45 source ten category controls filter sale rows only, retain storage and hide zero stock details',()=>{
 const start=ui.indexOf('function renderWarehouseRows('),end=ui.indexOf('function renderWarehouseCommerce(',start);
 const render=new Function('document','$','sourceItemName','sourceItemDetails','tableRows','moneyText','element','commerceForm','shelfForm','paint',
 'const typeArt=16;let warehouseType=0,mode="owner",pending=false,revision=7;'+ui.slice(start,end)+';return renderWarehouseRows;')({createElement:node},()=>null,id=>'物品'+id,sourceItemDetails,
 (host,header,rows)=>{for(const row of rows){const tr=node('tr');for(const c of row){if(typeof c==='string'){const n=node('td');n.textContent=c;tr.append(n);}else tr.append(c);}host.append(tr);}},
 String,(tag,value='')=>Object.assign(node(tag),{textContent:value}),()=>{},()=>{},()=>{});
 const root=node('div'),storage={...row,itemId:63,storage:true,typeId:10},zero={...row,itemId:10,count:0,typeId:1};
 render({warehouse:{blocked:false,types,rows:[row,storage,zero],marketItems:[marketItems[8],{...marketItems[62],storage:true}, {...marketItems[9],count:0}]}},root,[]);
 assert.equal(flat(root).filter(n=>n.tag==='button').length,11);
 assert.equal(flat(root).filter(n=>n.tag==='details').length,2);
 assert.ok(flat(root).some(n=>n.textContent==='庫存：1 份／3'));
 assert.ok(flat(root).some(n=>n.textContent==='可以採集各種礦物'));
 const lottery=node('div');render({warehouse:{blocked:false,types,rows:[{...row,itemId:11}],marketItems:[marketItems[10]]}},lottery,[]);
 assert.deepEqual(flat(lottery).filter(n=>n.tag==='strong').map(n=>n.textContent),['機率']);
 assert.ok(!flat(lottery).some(n=>n.textContent.includes('<B>')));
 flat(root).find(n=>n.textContent==='類1').events.click();
 assert.equal(flat(root).filter(n=>n.tag==='details').length,1);
 assert.ok(flat(root).some(n=>n.textContent==='物品10'));assert.ok(!flat(root).some(n=>n.textContent==='物品9'));
});

test('F132 native full detail passes exact owner row and preserves category and refusal boundaries',()=>{
 const start=ui.indexOf('function renderWarehouseRows('),end=ui.indexOf('function renderWarehouseCommerce(',start);
 const calls=[],table=(host,headers,rows)=>{for(const cells of rows){const tr=node('tr');for(const cell of cells)tr.append(typeof cell==='string'?Object.assign(node('td'),{textContent:cell}):cell);host.append(tr);}};
 const render=new Function('$','sourceItemName','sourceItemDetails','tableRows','moneyText','element','commerceForm','shelfForm','paint','openAccountItemPage',
 'const typeArt=16;let warehouseType=0,mode="owner",pending=false,revision=7,approvedScene=true;'+ui.slice(start,end)+';return renderWarehouseRows;')(
 id=>id==='account-item-detail'?node('section'):null,String,sourceItemDetails,table,String,(tag,value='')=>Object.assign(node(tag),{textContent:value}),()=>{},()=>{},()=>{},(...args)=>calls.push(args));
 const root=node('div'),storage={...row,itemId:63,storage:true,typeId:10},zero={...row,itemId:10,count:0,typeId:1},denied={...row,itemId:11,itemLink:null};
 const detail=marketItems[8],stored={...marketItems[62],storage:true},commerce={warehouse:{blocked:false,types,rows:[row,storage,zero,denied],marketItems:[detail,stored,{...marketItems[9],count:0},marketItems[10]]}};
 render(commerce,root,[]);
 assert.equal(flat(root).filter(n=>n.tag==='button'&&n.className==='text-link').length,11);
 assert.equal(flat(root).filter(n=>n.tag==='details').length,2);
 const actions=flat(root).filter(n=>n.className==='account-full-item-link');assert.equal(actions.length,2);assert.ok(actions.every(n=>n.hidden===false));
 actions[1].events.click();assert.equal(calls.length,1);assert.equal(calls[0][0],commerce);assert.equal(calls[0][1],row);assert.equal(calls[0][2],detail);assert.equal(calls[0][3].tag,'details');assert.equal(typeof calls[0][4],'function');
 flat(root).filter(n=>n.className==='text-link')[1].events.click();assert.equal(flat(root).filter(n=>n.className==='account-full-item-link').length,1);
});

test('F172 original native stock renderer keeps real storage, category focus and empty state separate',()=>{
 const start=ui.indexOf('function renderWarehouseRows('),end=ui.indexOf('function renderWarehouseCommerce(',start);
 const table=(host,headers,rows)=>{const t=node('table');t.headers=headers;for(const cells of rows){const tr=node('tr');for(const cell of cells)tr.append(typeof cell==='string'?Object.assign(node('td'),{textContent:cell}):cell);t.append(tr);}host.append(t);};
 const render=new Function('streetArt','$','sourceItemName','sourceItemDetails','tableRows','moneyText','element','commerceForm','shelfForm','paint','openAccountItemPage',
 'const typeArt=16;let warehouseType=0,mode="owner",pending=false,revision=7,approvedScene=true;'+ui.slice(start,end)+';return renderWarehouseRows;')(
 String,id=>id==='account-warehouse-layout'?node('h3'):null,String,sourceItemDetails,table,String,(tag,value='')=>Object.assign(node(tag),{textContent:value}),()=>{},()=>{},()=>{},()=>{});
 const root=node('div'),storage={...row,itemId:63,storage:true,typeId:10};
 const commerce={warehouse:{blocked:false,types,rows:[row,storage],marketItems:[marketItems[8],{...marketItems[62],storage:true}]}};
 const headings=()=>flat(root).filter(n=>n.tag==='h4').map(n=>n.textContent);
 const region=name=>flat(root).find(n=>n['aria-label']===name);
 render(commerce,root,[]);
 assert.deepEqual(headings(),['● 保管倉庫','● 販賣倉庫']);
 assert.equal(region('保管倉庫表格').tabIndex,0);assert.equal(region('販賣倉庫表格').role,'region');
 assert.equal(flat(root).filter(n=>n.tag==='img').length,10);
 const category=()=>flat(root).find(n=>n.dataset.stockType==='1');
 category().events.click();
 assert.equal(category().focused,true);assert.equal(category()['aria-pressed'],'true');
 assert.deepEqual(headings(),['● 保管倉庫','● 販賣倉庫']);
 assert.ok(region('保管倉庫表格'));assert.equal(region('販賣倉庫表格'),undefined);
 assert.equal(flat(root).find(n=>n.className==='account-stock-empty').textContent,'沒有庫存');
 render({warehouse:{blocked:false,types,rows:[],marketItems:[]}},root,[]);
 assert.deepEqual(headings(),['● 販賣倉庫']);
 assert.equal(flat(root).filter(n=>n.className==='account-stock-empty').length,1);
 assert.equal(flat(root).filter(n=>n.dataset.stockType!==undefined).length,11);
 render({warehouse:{blocked:true}},root,[]);
 assert.deepEqual(headings(),[]);assert.equal(flat(root).filter(n=>n.tag==='button').length,0);
 assert.equal(root.children[0].textContent,'商品埋在垃圾裡，找不到了。請先掃除。');
});
