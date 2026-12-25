import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const app=await readFile(new URL('../local-ui/app.js',import.meta.url),'utf8');
const html=await readFile(new URL('../local-ui/index.html',import.meta.url),'utf8');
const start=app.indexOf('function syncStreetHome(){'),end=app.indexOf('function updateNavigation(){',start);
assert.ok(start>=0&&end>start);
test('street entrance is only visible with no shop on the shop tab',()=>{
  for(const [snapshot,currentTab,homeHidden,shopHidden] of [
    [null,'shop',false,true],[{shop:null},'shop',false,true],
    [{shop:{}},'shop',true,false],[{shop:null},'library',true,true],
    [{shop:{}},'stock',true,true],
  ]){
    const nodes={'street-home':{},'tab-shop':{}};
    runInNewContext(app.slice(start,end)+'\nsyncStreetHome();',{snapshot,currentTab,$:id=>nodes[id]});
    assert.equal(nodes['street-home'].hidden,homeHidden);
    assert.equal(nodes['tab-shop'].hidden,shopHidden);
  }
  assert.equal(app.split('syncStreetHome();').length,3);
});
test('street homepage keeps real library and local setup without fake login/ranking',()=>{
  const home=html.slice(html.indexOf('id="street-home"'),html.indexOf('id="setup"'));
  assert.match(home,/data-go-tab="library"/);
  assert.match(home,/正式登記、登入及剩餘名額待接線/);
  assert.match(home,/正式街道排行榜待接線/);
  assert.doesNotMatch(home,/<form|<input|SceneQA|紙風車商店|offline\.js/);
  assert.match(html,/id="initialize"/);
  assert.match(html,/id="open-shop"/);
});
