import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const ui=readFileSync(new URL('../local-ui/account-entry.js',import.meta.url),'utf8');
const {createAccountEntryClient,allowsCommerceMutation}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const currentCommerceSource=ui.split('\n').find(line=>line.startsWith('const currentCommerce='));
assert.ok(currentCommerceSource,'actual current commerce guard');
const itemDetailsLine=ui.split('\n').find(line=>line.startsWith('const sourceItemDetails='));
assert.ok(itemDetailsLine,'actual frozen ITEM scale table');
const sourceItemDetailsLine='const ownStreet=null;'+itemDetailsLine;
const scales=new Function(sourceItemDetailsLine+';return sourceItemDetails;')();
const dsl=readFileSync(new URL('../../custom/inc-item-data.cgi',import.meta.url),'utf8');
const blocks=dsl.split(/^@@/m),defaultScale=blocks.find(b=>b.startsWith('DEFINE')).match(/^\tscale\s+([^\s#]+)/m)[1];
const items=blocks.filter(b=>b.startsWith('ITEM'));
assert.equal(items.length,79);
for(const b of items){const id=Number(b.match(/^\tno\s+(\d+)/m)[1]);assert.equal(scales[id][0],b.match(/^\tscale\s+([^\s#]+)/m)?.[1]??defaultScale,'frozen ITEM scale '+id);}
const shop={id:101,ownerName:'主',shopName:'店',money:1,time:1,showcaseCount:3,showcase:[40,41,0],prices:[1000,1500,0]};
const row=(i,id,stock,price)=>({shelf:i,itemId:id,stock,price,standardPrice:1000,soldToday:5,soldYesterday:6,tax:30,taxRate:3,
 itemLink:stock?{kind:'item',no:id,sc:i+1,pr:price,bk:'sc'}:null,removeLink:{kind:'sc-s',item:0,no:i,bk:'sc'}});
const fixture=()=>({source:'r4-frozen-inc-sc-owner.v1',shopId:101,mobile:false,showcaseCount:3,taxModeLabel:'（倍稅）',rows:[row(0,40,3,1000),row(1,41,0,1500),{shelf:2,itemId:0,stock:0,itemLink:null,removeLink:null}]});
test('F55 A49 exact stock-gated shelf source links and zero-based removal; inconsistent owner or link fails closed',async()=>{
 let showcase=fixture();
 const api=createAccountEntryClient(async()=>({status:200,json:async()=>({ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds:43201,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},showcase})}));
 let r=(await api.commerce()).showcase;assert.equal(r.rows[0].itemLink.sc,1);assert.equal(r.rows[1].itemLink,null);
 assert.equal(r.rows[1].removeLink.no,1);assert.equal(r.rows[2].removeLink,null);assert.equal(r.rows[0].soldYesterday,6);
 for(const edit of [v=>v.shopId=100,v=>v.rows[0].price=1,v=>v.rows[0].itemLink.sc=0,v=>v.rows[1].itemLink={kind:'item',no:41,sc:2,pr:1500,bk:'sc'},
  v=>v.rows[2].removeLink={kind:'sc-s',item:0,no:2,bk:'sc'},v=>v.rows[1].removeLink.no=0,v=>v.rows[0].taxRate=100]){
  showcase=fixture();edit(showcase);assert.equal((await api.commerce()).showcase,null);
 }
});
test('F55 actual shelf renderer keeps sold-out removal and empty shelf without remove or invented detail',()=>{
 let cells,headers,requests=[];
 const node=(tag,textContent='')=>({tag,textContent,children:[],isConnected:true,attributes:{},setAttribute(k,v){this.attributes[k]=String(v)},append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n},addEventListener(_event,fn){this.click=fn}});
 const start=ui.indexOf('function renderAccountShelves('),end=ui.indexOf('function renderAccountBalance(',start);
 const render=new Function('element','tableRows','moneyText','sourceItemName','api','exclusive','mutate','allowsCommerceMutation',
 'let mode="owner",pending=false,revision=7,ownerId=101,sceneCommerce=null;'+currentCommerceSource+'\n'+sourceItemDetailsLine+'\n'+ui.slice(start,end)+';return (parent,commerce)=>{sceneCommerce=commerce;renderAccountShelves(parent,commerce)};')(node,(_p,h,r)=>{headers=h;cells=r},n=>String(n)+' G',id=>'物品'+id,
 {showcase:body=>requests.push(body)},fn=>fn(),fn=>fn(),allowsCommerceMutation);
 const p=node('div'),v=fixture();render(p,{kind:'ok',revision:7,shop,showcase:v,warehouse:{marketItems:[{itemId:40,count:3,stockLimit:8,standardPrice:1000,compiledCost:2,marketPrice:null,storage:false}]}});
 assert.deepEqual(cells.map(r=>r[1].attributes['data-account-item-id']),['40','41',undefined]);
 assert.equal(headers[4],'販售稅（倍稅）');assert.equal(cells[0][1].children[0].tag,'details');
 assert.equal(cells[1][1].children.length,0);assert.equal(cells[1][5],'0把');
 assert.equal(cells[1][8].children.length,1);assert.equal(cells[2][8].children.length,0);
 cells[1][8].children[0].click();assert.deepEqual(requests,[{expectedRevision:7,shelf:1,itemId:0,per:100,priceOverride:0}]);
 const stale=cells[1][8].children[0];
 render(p,{kind:'ok',revision:7,shop,showcase:v});assert.equal(cells[0][1].children.length,0);
 stale.click();assert.equal(requests.length,1,'old view cannot submit');
 render(p,{kind:'ok',revision:7,shop,showcase:v,capabilities:{showcaseMutationReviewed:false,buyMutationReviewed:true}});assert.equal(cells[1][8].children.length,0,'unreviewed multi showcase cannot render removal');
});

test('F63 A49 mobile source uses six inline labels, no desktop header and unchanged shelf authority',async()=>{
 const showcase={...fixture(),mobile:true};
 const apiClient=createAccountEntryClient(async()=>({status:200,json:async()=>({ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds:43201,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},showcase})}));
 const v=(await apiClient.commerce()).showcase;assert.equal(v.mobile,true);
 const requests=[];
 const node=(tag,textContent='')=>({tag,textContent,children:[],isConnected:true,attributes:{},setAttribute(k,v){this.attributes[k]=String(v)},append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n},addEventListener(_event,fn){this.click=fn}});
 const t0=ui.indexOf('function tableRows('),t1=ui.indexOf('const moneyText=',t0);
 const s0=ui.indexOf('function renderAccountShelves('),s1=ui.indexOf('function renderAccountBalance(',s0);
 const render=new Function('element','moneyText','sourceItemName','api','exclusive','mutate','allowsCommerceMutation',
 'let mode="owner",pending=false,revision=7,ownerId=101,sceneCommerce=null;'+currentCommerceSource+'\n'+sourceItemDetailsLine+'\n'+ui.slice(t0,t1)+ui.slice(s0,s1)+';return (parent,commerce)=>{sceneCommerce=commerce;renderAccountShelves(parent,commerce)};')(node,n=>String(n)+' G',id=>'物品'+id,
 {showcase:body=>requests.push(body)},fn=>fn(),fn=>fn(),allowsCommerceMutation);
 const p=node('div');render(p,{kind:'ok',revision:7,shop,showcase:v,warehouse:{marketItems:[{itemId:40,count:3,stockLimit:8,standardPrice:1000,compiledCost:2,marketPrice:null,storage:false}]}});
 const rows=p.children[0].children;assert.equal(rows.length,3);
 const cells=rows.map(r=>r.children);assert.ok(cells.every(r=>r.length===9&&r.every(c=>c.tag==='td')));
 assert.deepEqual(cells[0].slice(2,8).map(c=>c.textContent),['售價:1000 G','標準:1000 G','稅額:30 G（稅率 3%）','庫存:3把','本售:5把','昨售:6把']);
 assert.equal(cells[0][1].children[0].children[0].tag,'details');
 assert.equal(cells[1][5].textContent,'庫存:0把');
 assert.equal(cells[1][1].children[0].children.length,0);
 assert.deepEqual(cells[2].slice(2,8).map(c=>c.textContent),['','','','','','']);
 const soldOut=cells[1][8].children[0].children[0];assert.equal(soldOut.textContent,'下架');soldOut.click();
 assert.deepEqual(requests,[{expectedRevision:7,shelf:1,itemId:0,per:100,priceOverride:0}]);
 assert.equal(cells[2][8].children[0].children.length,0);
 soldOut.isConnected=false;soldOut.click();assert.equal(requests.length,1,'disconnected removal cannot submit');
});
