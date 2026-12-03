import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const app=await readFile(new URL('../local-ui/app.js',import.meta.url),'utf8');
const start=app.indexOf('function sourceMarketGraphSegments('),end=app.indexOf('function renderItemInfo(',start);
const {sourceMarketGraphSegments,sourceItemMarketView}=new Function(app.slice(start,end)+';return {sourceMarketGraphSegments,sourceItemMarketView};')();
test('F23 exact D62 graph segments preserve source label order and only bound negative CSS spacer',()=>{
 const rows=[
 [{type:0,left:50,bar:0,right:50},{label:'平衡',percent:null},[{kind:'t',width:50},{label:'均衡'},{kind:'t',width:50}]],
 [{type:1,left:50,bar:11,right:39},{label:'飽和',percent:22},[{kind:'t',width:50},{label:'飽和'},{kind:'b',width:11},{kind:'t',width:39}]],
 [{type:2,left:-5,bar:55,right:50},{label:'不足',percent:110},[{kind:'r',width:55},{label:'不足'},{kind:'t',width:50}]],
 ];
 for(const [graph,balance,expected] of rows)assert.deepEqual(sourceMarketGraphSegments({graph,balance}),expected);
 assert.equal(sourceMarketGraphSegments({graph:{type:2,left:-100,bar:150,right:50},balance:rows[2][1]}),null);
});
test('F23 detail reads exact selected source item, not warehouse filtered rows or a made-up price',()=>{
 const row={itemId:1,storage:false,count:1,typeId:1,compiledCost:0,standardPrice:50,stockLimit:100,displayedStock:0,marketPrice:null,lowestPrice:null,highestPrice:null,saleWarning:'rare-sales',graph:{type:2,left:-5,bar:55,right:50},balance:{label:'不足',percent:110}};
 const s={shop:{item:Array(79).fill(1)},warehouse:{marketItems:[row,...Array.from({length:78},(_,i)=>({...row,itemId:i+2}))],rows:[]}};
 assert.equal(sourceItemMarketView(s,1),row);
 assert.equal(sourceItemMarketView(s,80),null);
 s.warehouse.marketItems[1]={...row,itemId:1};assert.equal(sourceItemMarketView(s,1),null);
 assert.match(app,/renderItemMarketView\(s,item\)/);assert.match(app,/renderSourceMarketGraph\(graphCell,item\)/);
});
