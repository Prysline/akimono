import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const app=await readFile(new URL('../local-ui/app.js',import.meta.url),'utf8');
const html=await readFile(new URL('../local-ui/index.html',import.meta.url),'utf8');
const start=app.indexOf('function sourceShelfItemTarget('),end=app.indexOf('function renderShopScene(',start);
assert.ok(start>=0&&end>start);
const view=new Function(app.slice(start,end)+';return sourceSceneItems;')();
function state(ids){
  const item=Array(79).fill(0);
  for(const id of ids)if(Number.isInteger(id)&&id>0&&id<=79)item[id-1]=12;
  return {shop:{showcasecount:ids.length,showcase:ids,price:ids.map((_,i)=>80+i),item},
    itemCatalog:[1,2,4,5,15,30,41,47,79].map(itemId=>({itemId,name:'商品 '+itemId}))};
}
test('C scene source item IDs retain 0/3/8 populated display and actual shelf identity',()=>{
  assert.deepEqual(view(state(Array(8).fill(0))),[]);
  assert.deepEqual(view(state([1,15,30,0,0,0,0,0])).map(v=>v.assetPath),['image/item-no-1.png','image/item-no-15.png','image/item-no-30.png']);
  const ids=[1,2,4,5,15,30,41,47];
  assert.deepEqual(view(state(ids)).map(v=>v.itemId),ids);
  assert.deepEqual(view(state([79,79])).map(v=>v.target),[{itemId:79,shelf:0,price:80},{itemId:79,shelf:1,price:81}]);
});
test('C scene excludes invalid ID, missing catalog or sold-out stock without guessing effects',()=>{
  assert.deepEqual(view(null),[]);
  assert.deepEqual(view(state([80,'1',-1,3])),[]);
  const sold=state([1,15]);sold.shop.item[0]=0;
  assert.deepEqual(view(sold).map(v=>v.itemId),[15]);
  const invalid=state([1]);invalid.shop.showcasecount=9;assert.deepEqual(view(invalid),[]);
  assert.match(app,/renderShopScene\(s\)/);
  assert.match(app,/node\.dataset\.assetPath=item\.assetPath/);
  assert.match(app,/if\(target\)openItem\(target\.itemId,target\)/);
  assert.match(html,/id="shop-c-items"/);
  assert.match(html,/圖片待接線/);
});
