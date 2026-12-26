import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {WATLAS_STREET_PROFILE as profile} from '../src/watlas-street-profile.mjs';
import {STANDARD_STREET_PROFILE,isStreetRule,isStreetSettingsVersion} from '../src/platform/street-rule-profiles.mjs';
import {loadStandardStreetModel,createStandardStreetShop} from '../src/standard-street-model.mjs';
import {reviewNormalCommerceItems} from '../src/reviewed-normal-commerce-items.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';

const at=p=>new URL('../../'+p,import.meta.url),read=p=>normalizeLocalSourceText(readFileSync(at(p),'utf8'));
const dir='modern/streets/watlas/custom/',itemDsl=read(dir+'inc-item-data.cgi'),rebelDsl=read(dir+'inc-rebel-data.cgi');
const core=n=>read('modern/tests/original-perl/'+n);
const sources={itemDsl,compilerSource:core('inc-makeitem.cgi'),showcaseSource:core('sc-s.cgi'),turnSource:core('inc-turn.cgi')};
const compile=(file,count)=>JSON.parse(execFileSync('perl',['original-street-item-compiler.pl',fileURLToPath(at(file)),String(count)],
 {cwd:fileURLToPath(at('modern/tests/original-perl/')),encoding:'utf8'}));

test('sea street source files are the recorded originals',()=>{
 for(const [file,pin] of Object.entries(profile.contentPins)){
  const text=read(file);
  assert.equal(createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0').update(text).digest('hex'),pin,file);
 }
});
test('the sea street is a listed street',()=>{
 assert.equal(isStreetRule(profile.ruleModuleId),true);
 assert.equal(isStreetSettingsVersion(profile.settingsVersionId),true);
});
test('sea street model has 88 goods and its own opening stock',()=>{
 const model=loadStandardStreetModel(itemDsl,rebelDsl,profile);
 assert.equal(model.maxItem,88);assert.equal(model.money,200000);
 assert.deepEqual(model.grants.map(g=>[model.items.find(i=>i.id===g.id).name,g.count]),[['展示架擴建拆卸工具',1],['禮物卷',10]]);
 const shop=createStandardStreetShop(model,{now:100000,id:100,name:'測試',shopname:'測試商船'});
 assert.equal(shop.item.length,88);assert.deepEqual([shop.item[3],shop.item[23]],[1,10]);assert.equal(shop.money,200000);assert.equal(shop.time,100000-50400);
 assert.throws(()=>loadStandardStreetModel(itemDsl,rebelDsl),/audit failed/);
});
test('sea street goods match the original Perl compiler',()=>{
 const review=reviewNormalCommerceItems(sources,profile);
 assert.deepEqual(review.items,compile(dir+'inc-item-data.cgi',88));
 assert.deepEqual(review.items.filter(i=>i.point<0).map(i=>i.id),[]);
 assert.throws(()=>reviewNormalCommerceItems(sources,STANDARD_STREET_PROFILE),/source drift/);
});
