import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewOriginalPalaceRules,describeOriginalPalaceForActor,projectOriginalPalaceForActor,describeOriginalPalace} from '../src/original-r4-palace-mission.mjs';
import {reviewTownFiles} from '../src/original-r4-town-files.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
const read=p=>normalizeLocalSourceText(readFileSync(new URL(p,import.meta.url),'utf8'));
const sources={viewSource:read('./original-perl/pinned-palace.cgi'),handlerSource:read('./original-perl/pinned-palace-s.cgi'),configSource:read('../../custom/inc-palace.cgi'),readSource:read('./original-perl/inc-func.cgi')};
const reviewed=reviewOriginalPalaceRules(sources);
const townReview=reviewTownFiles({custom:read('./original-perl/pinned-custom.cgi'),read:sources.readSource,write:read('./original-perl/write.cgi')});
const args={reviewed,townReview};
const probe=fileURLToPath(new URL('./original-perl/original-r4-palace-multishop-probe.pl',import.meta.url));
const shop=(id,stock,rank=10000)=>{const item=Array(79).fill(0);for(const [k,v] of Object.entries(stock))item[Number(k)-1]=v;return {id,status:1,name:'Owner'+id,shopname:'Shop'+id,item,dignity:0,rank,profitstock:500000,saletoday:0,taxtoday:0,paytoday:0,rankingcount:0,point:999999};};
function compare(input){
  const before=structuredClone(input);
  const expected=JSON.parse(execFileSync('perl',[probe],{input:JSON.stringify({...input,cachedPoint:input.shops.find(s=>s.id===input.actorId).point}),encoding:'utf8',timeout:30000}));
  const view=describeOriginalPalaceForActor({...args,...input});
  assert.equal(view.index,expected.task);
  assert.equal(Number(view.canMeet),expected.canMeet);
  assert.equal(Number(view.canComplete),expected.canComplete);
  if(!view.canComplete){
    assert.throws(()=>projectOriginalPalaceForActor({...args,...input}),view.canMeet?/inventory insufficient/:/20000/);
    assert.equal(expected.drawCount,0);
    assert.deepEqual(expected.shops,input.shops);
    assert.deepEqual(expected.town,input.town);
    assert.equal(expected.trace.includes('commit-request'),false);
    return;
  }
  const actual=projectOriginalPalaceForActor({...args,...input});
  assert.deepEqual(actual.shops,expected.shops);
  assert.deepEqual(actual.town,expected.town);
  assert.deepEqual(actual.logCalls.map(([a,b,m])=>[a,b,m.key]),expected.logs);
  assert.deepEqual(actual.logCalls[0][2].args,[input.shops.find(s=>s.id===input.actorId).shopname]);
  assert.deepEqual(actual.publicationIntent,expected.trace.filter(x=>actual.publicationIntent.includes(x)));
  assert.equal(expected.drawCount,1);
  assert.deepEqual(actual.drawRanges,[6]);
  assert.equal(actual.committable,false);
  assert.deepEqual(input,before);
  return actual;
}
test('Palace two distinct current actors share the mission while unrelated town data and other shops survive',()=>{
  const shops=[shop(9,{57:300}),shop(100,{68:50})],town={dominion:'red'};
  const a=compare({shops,town,actorId:9,sample:200000});
  assert.equal(a.town.evt,'1');
  assert.equal(a.town.dominion,'red');
  const b=compare({shops:a.shops,town:a.town,actorId:100,sample:0});
  assert.equal(b.town.evt,'0');
  assert.equal(b.town.dominion,'red');
  assert.deepEqual(b.shops.map(s=>s.dignity),[1,1]);
  assert.equal(b.shops[0].item[56],0);
  assert.equal(b.shops[1].item[67],0);
});
test('Palace multi-shop normal audience and inventory refusal; local v2 restrictions remain separate',()=>{
  compare({shops:[shop(9,{57:300},4999),shop(100,{57:300})],town:{},actorId:9,sample:0});
  compare({shops:[shop(9,{57:299}),shop(100,{57:300})],town:{},actorId:9,sample:0});
  const shops=[shop(9,{57:300}),shop(100,{57:300})];
  assert.throws(()=>describeOriginalPalaceForActor({...args,shops,town:{},actorId:1}),/actor not in current street/);
  assert.throws(()=>describeOriginalPalaceForActor({...args,shops:[shops[0],shops[0]],town:{},actorId:9}),/invalid active street shop/);
  assert.throws(()=>projectOriginalPalaceForActor({...args,shops,town:{},actorId:9,sample:1000000}),/trusted source draw/);
  assert.throws(()=>describeOriginalPalace({...args,world:{shops,period:{disk:{townData:{}}}}}),/single active source shop/);
  assert.throws(()=>describeOriginalPalace({...args,world:{shops:[],period:{disk:{townData:{dominion:'red'}}}}}),/town wire/);
});
