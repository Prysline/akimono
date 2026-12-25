import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {listStreetRuleProfiles,findStreetRuleProfile,isStreetRule,isStreetSettingsVersion,isStreetRulePair,isGoodsCount,goodsLength,wholeStoreShape,MAX_GOODS_ID} from '../src/platform/street-rule-profiles.mjs';
import {parseDsl} from '../src/parse-dsl.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
import {validateMemoryWorld,createMemoryWorld} from '../src/game-core-contract.mjs';

test('every listed street rule matches its source files and goods count',()=>{
 for(const p of listStreetRuleProfiles()){
  assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.contentPins));
  let goods=0;
  for(const [file,pin] of Object.entries(p.contentPins)){
   const text=normalizeLocalSourceText(readFileSync(new URL('../../'+file,import.meta.url),'utf8'));
   assert.equal(createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0').update(text).digest('hex'),pin,file);
   goods+=parseDsl(text,file).blocks.filter(b=>b.kind==='ITEM').length;
  }
  assert.equal(goods,p.itemCount);
 }
});
test('street rule IDs are unique and only a matching pair is accepted',()=>{
 const all=listStreetRuleProfiles();
 for(const k of ['ruleModuleId','settingsVersionId'])assert.equal(new Set(all.map(p=>p[k])).size,all.length);
 assert.equal(findStreetRuleProfile('standard-street').settingsVersionId,'standard-street-source-v1');
 assert.equal(isStreetRulePair('standard-street','standard-street-source-v1'),true);
 for(const [r,s] of [['standard-street','other-v1'],['other','standard-street-source-v1'],['other',undefined],[undefined,undefined],[null,null]])
  assert.equal(isStreetRulePair(r,s),false);
 for(const v of ['other','',null,undefined,'toString','__proto__']){assert.equal(isStreetRule(v),false);assert.equal(isStreetSettingsVersion(v),false)}
});
test('goods lists are checked by listed counts and saved shape marker stays readable',()=>{
 assert.equal(isGoodsCount(79),true);
 for(const n of [0,78,80,'79',undefined])assert.equal(isGoodsCount(n),false);
 // A street still being built does not widen what listed streets accept.
 assert.equal(MAX_GOODS_ID,79);assert.equal(isGoodsCount(83),false);
 assert.equal(goodsLength(Array(79).fill(0)),79);assert.equal(goodsLength(null),MAX_GOODS_ID);
 assert.equal(wholeStoreShape(Array(79).fill(0)),'whole-store-79');
});
test('a world of a listed street refuses a shop with another goods count',()=>{
 const world=(streetId,n)=>({...createMemoryWorld({worldId:'goods-count',streetId,nowSeconds:1}),shops:[{id:100,item:Array(n).fill(0)}]});
 assert.equal(validateMemoryWorld(world('standard-street',79)).shops[0].item.length,79);
 for(const n of [78,80,88])assert.throws(()=>validateMemoryWorld(world('standard-street',n)),/goods count/);
});
