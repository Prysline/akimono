import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const ui=readFileSync(new URL('../local-ui/account-entry.js',import.meta.url),'utf8');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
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
 const node=(tag,textContent='')=>({tag,textContent,children:[],append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n},addEventListener(_event,fn){this.click=fn}});
 const start=ui.indexOf('function renderAccountShelves('),end=ui.indexOf('function renderAccountBalance(',start);
 const render=new Function('element','tableRows','moneyText','sourceItemName','api','exclusive','mutate',
 'let mode="owner",pending=false,revision=7;'+ui.slice(start,end)+';return renderAccountShelves;')(node,(_p,h,r)=>{headers=h;cells=r},n=>String(n)+' G',id=>'物品'+id,
 {showcase:body=>requests.push(body)},fn=>fn(),fn=>fn());
 const p=node('div'),v=fixture();render(p,{showcase:v,warehouse:{marketItems:[{itemId:40,count:3,stockLimit:8,standardPrice:1000,compiledCost:2,marketPrice:null,storage:false}]}});
 assert.equal(headers[4],'販售稅（倍稅）');assert.equal(cells[0][1].children[0].tag,'details');
 assert.equal(cells[1][1].children.length,0);assert.equal(cells[1][5],'0');
 assert.equal(cells[1][8].children.length,1);assert.equal(cells[2][8].children.length,0);
 cells[1][8].children[0].click();assert.deepEqual(requests,[{expectedRevision:7,shelf:1,itemId:0,per:100,priceOverride:0}]);
 render(p,{showcase:v});assert.equal(cells[0][1].children.length,0);
});
