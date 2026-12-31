import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {listStreetGoods,goodsCodeOf,goodsNumberOf,requireGoods} from '../src/platform/street-goods.mjs';
import {listStreetRuleProfiles} from '../src/platform/street-rule-profiles.mjs';
import {parseDsl} from '../src/parse-dsl.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
const [STANDARD,URON,WATLAS]=listStreetRuleProfiles().map(p=>p.settingsVersionId);
const goodsOf=profile=>{
 const file=Object.keys(profile.contentPins).find(f=>f.endsWith('/inc-item-data.cgi'));
 return parseDsl(normalizeLocalSourceText(readFileSync(new URL('../../'+file,import.meta.url),'utf8')),'custom/inc-item-data.cgi').blocks.filter(b=>b.kind==='ITEM')
  .map(b=>({number:Number(b.fields.no[0].value),code:b.fields.code[0].value,name:b.fields.name[0].value})).sort((a,b)=>a.number-b.number);
};
test('every number of every street has the code its author gave it',()=>{
 const sets={[STANDARD]:'standard',[URON]:'udon',[WATLAS]:'sea'};
 for(const profile of listStreetRuleProfiles()){
  const id=profile.settingsVersionId,source=goodsOf(profile);
  assert.deepEqual([...listStreetGoods(id)],source.map(g=>sets[id]+':'+g.code));
  assert.deepEqual(source.map(g=>g.number),source.map((g,i)=>i+1));
  for(const {number} of source)assert.equal(goodsNumberOf(id,goodsCodeOf(id,number)),number);
 }
});
test('a code means one kind of goods in the whole game',()=>{
 const all=listStreetRuleProfiles().flatMap(p=>listStreetGoods(p.settingsVersionId));
 assert.equal(all.length,79+83+88);assert.equal(new Set(all).size,all.length);
 for(const code of all)assert.match(code,/^(standard|udon|sea):[a-z0-9_-]+$/);
 // Number 4 is wood, a cook and a shelf tool; the wood of the sea street is another kind.
 assert.deepEqual([STANDARD,URON,WATLAS].map(id=>goodsCodeOf(id,4)),['standard:maruta','udon:man-ten','sea:edit-showcase']);
 assert.equal(goodsNumberOf(WATLAS,'sea:wood'),15);assert.equal(goodsNumberOf(WATLAS,'standard:maruta'),null);
});
test('goods a street does not have are never guessed',()=>{
 for(const n of [0,-1,80,1.5,'1',null,undefined])assert.equal(goodsCodeOf(STANDARD,n),null);
 for(const code of ['maruta','standard:','standard:4','__proto__','',null,undefined])assert.equal(goodsNumberOf(STANDARD,code),null);
 for(const id of ['other','__proto__',undefined]){assert.throws(()=>listStreetGoods(id),/settings version/);assert.throws(()=>goodsNumberOf(id,'sea:wood'),/settings version/);}
 assert.ok(Object.isFrozen(listStreetGoods(STANDARD)));
});
test('a rule gets the numbers it asks for or hears everything that is missing',()=>{
 assert.deepEqual({...requireGoods(WATLAS,{food:'sea:bread',crew:'sea:seaman'})},{food:18,crew:20});
 assert.throws(()=>requireGoods(STANDARD,{food:'sea:bread',wood:'standard:maruta',crew:'sea:seaman'}),e=>e instanceof RangeError&&/food \(sea:bread\), crew \(sea:seaman\)$/.test(e.message)&&!e.message.includes('maruta'));
});
