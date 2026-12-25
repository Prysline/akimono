import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const app=await readFile(new URL('../local-ui/app.js',import.meta.url),'utf8');
const start=app.indexOf('function sourceDiscardPresentation('),end=app.indexOf('function renderDiscardPresentation(',start);
const {discardView,discardPayload}=new Function(app.slice(start,end)+';return {discardView,discardPayload};')();
const item={itemId:9,flagRaw:''};
const make=()=>({shop:{item:Array.from({length:79},(_,i)=>i===8?3:0)},world:{revision:12}});
const offer={itemId:9,owned:3,human:false,options:[{count:1,label:'1'},{count:3,label:'3（全部）'}]};
test('D64 exact choices permit requested overstock count only with reviewed projection',()=>{
 const s=make();assert.equal(discardPayload(s,item,99),null);
 assert.deepEqual(discardPayload(s,item,3),{expectedRevision:12,itemId:9,count:3});
 s.discardOffers=[offer];
 assert.deepEqual(discardView(s,item).options,[{count:0,label:'請選擇'},...offer.options]);
 assert.deepEqual(discardPayload(s,item,99),{expectedRevision:12,itemId:9,count:99});
 assert.equal(discardPayload(s,item,0),null);assert.equal(discardPayload(s,item,1.5),null);
});
test('D64 stale, absent-in-projection, malformed and prohibited offers stay denied',()=>{
 for(const offers of [[],null,[{...offer,owned:4}],[{...offer,options:[{count:4,label:'4'}]}]]){
  const s=make();s.discardOffers=offers;assert.equal(discardView(s,item).available,false);assert.equal(discardPayload(s,item,1),null);
 }
 const s=make();s.discardOffers=[offer];assert.equal(discardPayload(s,{...item,flagRaw:'notrash'},1),null);
 assert.match(app,/if\(reviewed\)input.removeAttribute\('max'\)/);
 assert.match(app,/receipt\.discardedCount/);
});
