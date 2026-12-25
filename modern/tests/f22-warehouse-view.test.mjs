import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const [app,html]=await Promise.all(['app.js','index.html'].map(n=>readFile(new URL('../local-ui/'+n,import.meta.url),'utf8')));
const start=app.indexOf('function warehousePresentation('),end=app.indexOf('function renderWarehouse(',start);
const view=new Function(app.slice(start,end)+';return warehousePresentation;')();
const items=[1,9,41,43].map(itemId=>({itemId,name:'#'+itemId,flagRaw:itemId===9?'storage':''}));
const row=(itemId,count,extra={})=>({itemId,count,storage:itemId===9,typeId:1,experience:0,soldToday:0,soldYesterday:0,stockLimit:100,standardPrice:50,compiledCost:0,marketPrice:null,balance:{label:'不足',percent:100},...extra});
const make=()=>({shop:{item:Array.from({length:79},(_,i)=>i===0?12:i===8?1:0)},itemCatalog:items,warehouse:{blocked:false,types:Array.from({length:10},(_,i)=>({id:i+1,name:'類別'+(i+1)})),rows:[row(43,0,{experience:29}),row(9,1),row(41,0,{soldToday:2}),row(1,12)]}});
test('F22 D62 rows retain source order and zero-stock sales/EXP, legacy only shows owned',()=>{
 const s=make(),v=view(s);assert.equal(v.valid,true);assert.deepEqual(v.entries.map(x=>x.itemId),[43,9,41,1]);assert.equal(v.entries[0].count,0);assert.equal(v.entries[2].soldToday,2);
 delete s.warehouse;assert.deepEqual(view(s).entries.map(x=>x.itemId),[1,9]);
 assert.match(app,/if\(item.count>0\)\{/);assert.match(app,/renderWarehouse\(s\);/);
});
test('F22 blocked source rows or stale/malformed projection never fall back to visible inventory',()=>{
 const s=make();s.warehouse.blocked=true;s.warehouse.rows=[];assert.equal(view(s).blocked,true);assert.deepEqual(view(s).entries,[]);
 s.warehouse=make().warehouse;s.warehouse.rows[0].count=1;assert.equal(view(s).valid,false);assert.deepEqual(view(s).entries,[]);
 s.warehouse=null;assert.equal(view(s).valid,false);
 assert.match(html,/id="stock-sweep" data-go-tab="sweep" disabled/);
 assert.match(app,/\$\('stock-tables'\).hidden=v.blocked\|\|!v.valid/);
});
