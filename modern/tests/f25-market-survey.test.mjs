import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const [app,html]=await Promise.all(['app.js','index.html'].map(n=>readFile(new URL('../local-ui/'+n,import.meta.url),'utf8')));
const first=app.indexOf('function sourceMarketGraphSegments('),last=app.indexOf('function renderItemMarketView(',first);
const start=app.indexOf('function sourceSurveyView('),end=app.indexOf('function renderMarketSurvey(',start);
const view=new Function('catalogItem',app.slice(first,last)+app.slice(start,end)+';return sourceSurveyView;')((s,id)=>s.itemCatalog.find(x=>x.itemId===id));
const row={itemId:1,storage:false,count:1,typeId:1,compiledCost:0,standardPrice:50,stockLimit:100,displayedStock:1,marketPrice:80,lowestPrice:80,highestPrice:80,soldToday:2,soldYesterday:1,supplyPoint:100,saleWarning:null,graph:{type:0,left:50,bar:0,right:50},balance:{label:'平衡',percent:null}};
const make=()=>({shop:{item:Array(79).fill(1)},marketPageRows:20,itemCatalog:[{itemId:1,name:'藥草'}],warehouse:{blocked:true,marketItems:[row,...Array.from({length:78},(_,i)=>({...row,itemId:i+2,displayedStock:0}))],survey:[row]}});
test('F25 source survey retains independently projected positive displayed stock even when warehouse blocked',()=>{
 const s=make();assert.deepEqual(view(s),[{...row,name:'藥草'}]);
 s.warehouse.survey=[];assert.deepEqual(view(s),[]);
 assert.match(html,/id="survey-tab" disabled/);assert.match(app,/tab.disabled=rows===null/);
 assert.match(app,/renderMarketSurvey\(s\);/);
});
test('F25 absent, stale or duplicated survey never manufactures a market row',()=>{
 for(const rows of [null,[{...row,marketPrice:999}],[row,row],[{...row,itemId:2,displayedStock:0}]]){
   const s=make();s.warehouse.survey=rows;assert.equal(view(s),null);
 }
 const s=make();delete s.marketPageRows;assert.equal(view(s),null);
 assert.match(html,/其他商店搜尋與交易尚未接線/);
 const section=html.slice(html.indexOf('id="tab-survey"'),html.indexOf('id="tab-stock"'));
 assert.doesNotMatch(section,/<form|data-market-buy/);
});
