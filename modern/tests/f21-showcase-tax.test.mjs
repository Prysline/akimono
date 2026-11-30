import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const [app,html]=await Promise.all(['app.js','index.html'].map(n=>readFile(new URL('../local-ui/'+n,import.meta.url),'utf8')));
const start=app.indexOf('function showcaseTaxView('),end=app.indexOf('function showState(',start);
const {showcaseTaxView,showcaseTaxText}=new Function('money','number',app.slice(start,end)+';return {showcaseTaxView,showcaseTaxText};')(n=>n+' G',String);
const view={source:'r4-frozen-inc-sc.v1',taxModeLabel:'',rows:[{shelf:0,itemId:40,taxRate:0,tax:0},{shelf:1,itemId:40,taxRate:3,tax:54},{shelf:2,itemId:0,taxRate:null,tax:null}]};
test('F21 same item on different shelves retains D62 exact server tax and empty shelf',()=>{
 const s={shop:{showcase:[40,40,0]},showcaseView:view};assert.equal(showcaseTaxView(s),view);
 assert.equal(showcaseTaxText(view,0,40),'0 G（稅率 0%）');
 assert.equal(showcaseTaxText(view,1,40),'54 G（稅率 3%）');
 assert.equal(showcaseTaxText(view,2,0),'—');assert.equal(showcaseTaxText(view,1,41),'—');
 assert.match(html,/銷售稅<span id="shelf-tax-mode">/);
 assert.match(app,/cell\(showcaseTaxText\(taxView,index,itemId\)\)/);
});
test('F21 unknown/stale shelf projection is never used as a tax quote',()=>{
 for(const v of [undefined,{...view,source:'other'},{...view,taxModeLabel:'free'},{...view,rows:[...view.rows].reverse()},{...view,rows:view.rows.map((x,i)=>i===1?{...x,tax:-1}:x)}])
  assert.equal(showcaseTaxView({shop:{showcase:[40,40,0]},showcaseView:v}),null);
 assert.equal(showcaseTaxView({shop:{showcase:[40,41,0]},showcaseView:view}),null);
 assert.equal(showcaseTaxText(null,0,40),'—');
});
