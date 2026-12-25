import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {URON_STREET_PROFILE as profile} from '../src/uron-street-profile.mjs';
import {STANDARD_STREET_PROFILE,isStreetRule,isStreetSettingsVersion} from '../src/platform/street-rule-profiles.mjs';
import {loadStandardStreetModel,createStandardStreetShop} from '../src/standard-street-model.mjs';
import {reviewNormalCommerceItems} from '../src/reviewed-normal-commerce-items.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';

const at=p=>new URL('../../'+p,import.meta.url),read=p=>normalizeLocalSourceText(readFileSync(at(p),'utf8'));
const dir='modern/streets/uron/custom/',itemDsl=read(dir+'inc-item-data.cgi'),rebelDsl=read(dir+'inc-rebel-data.cgi');
const core=n=>read('modern/tests/original-perl/'+n);
const sources={itemDsl,compilerSource:core('inc-makeitem.cgi'),showcaseSource:core('sc-s.cgi'),turnSource:core('inc-turn.cgi')};
const compile=(file,count)=>JSON.parse(execFileSync('perl',['original-street-item-compiler.pl',fileURLToPath(at(file)),String(count)],
 {cwd:fileURLToPath(at('modern/tests/original-perl/')),encoding:'utf8'}));

test('udon street source files are the recorded originals',()=>{
 for(const [file,pin] of Object.entries(profile.contentPins)){
  const text=read(file);
  assert.equal(createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0').update(text).digest('hex'),pin,file);
 }
});
test('the udon street is a listed rule',()=>{
 assert.equal(isStreetRule(profile.ruleModuleId),true);
 assert.equal(isStreetSettingsVersion(profile.settingsVersionId),true);
});
test('udon street model has 83 goods and its own opening stock',()=>{
 const model=loadStandardStreetModel(itemDsl,rebelDsl,profile);
 assert.equal(model.maxItem,83);assert.equal(model.money,200000);
 assert.deepEqual(model.grants.map(g=>[model.items[g.id-1].name,g.count]),[['攻略本',1]]);
 const shop=createStandardStreetShop(model,{now:100000,id:100,name:'測試',shopname:'測試麵店'});
 assert.equal(shop.item.length,83);assert.equal(shop.item[66],1);assert.equal(shop.money,200000);assert.equal(shop.time,100000-86400);
 assert.throws(()=>loadStandardStreetModel(itemDsl,rebelDsl),/audit failed/);
});
test('udon street goods match the original Perl compiler',()=>{
 const review=reviewNormalCommerceItems(sources,profile);
 assert.deepEqual(review.items,compile(dir+'inc-item-data.cgi',83));
 assert.deepEqual(review.items.filter(i=>i.point<0).map(i=>[i.id,i.point]),[[45,-100],[57,-100]]);
 assert.throws(()=>reviewNormalCommerceItems(sources,STANDARD_STREET_PROFILE),/source drift/);
});
test('the per-file Perl compiler agrees with the standard street probe',()=>{
 const review=reviewNormalCommerceItems({...sources,itemDsl:read('custom/inc-item-data.cgi')},STANDARD_STREET_PROFILE);
 assert.deepEqual(review.items,compile('custom/inc-item-data.cgi',79));
});
