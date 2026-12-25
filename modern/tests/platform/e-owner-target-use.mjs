/** The uses that touch other shops: advertising for one or for a guild, a
 * rumour and a theft, over the real platform and across a restart. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Every new shop starts with one bundle of advertisements, one forbidden book and the sales that give the points for it.
const SWORD=41;let raised=0;
registerHooks({load(url,context,next){
 const loaded=next(url,context);if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 return {...loaded,source:String(loaded.source).replace(/  return \{\n    id, status: 1,[\s\S]*?\n  \};/,text=>{raised++;return text.replace('  return {','  const shop={').concat('\n  const SWORD='+SWORD+';return {...shop,saletoday:30000000,money:5000000,dignity:100000,item:shop.item.map((n,i)=>i===61||i===64?1:i===SWORD-1?2:n)};')})};
}});
const {withStreet}=await import('../support/platform-street.mjs');

test('owners advertise, spread a rumour and steal',{timeout:600000},()=>withStreet(async({advance,player,saves,restart})=>{
 assert.equal(raised,1);
 const one=player(1),two=player(2),three=player(3),last=async()=>(await saves()).at(-1),shop=async id=>(await last()).shops.find(s=>s.id===id);
 const use=async(p,itemId,useId,targetShopId)=>{
  const c=await p.pages.commerce();assert.equal(c.kind,'ok');const o=c.useOffers.find(o=>o.itemId===itemId&&o.useId===useId);
  assert.equal(o.canUse,true,o.reason);assert.deepEqual(o.targets?.map(t=>t.id).sort()??null,targetShopId===undefined?null:[100,101,102]);
  const body={expectedRevision:c.revision,itemId,useId,requestedCount:1,...(targetShopId===undefined?{}:{targetShopId})},before=(await last()).shops;
  const r=await p.pages.use(body);assert.equal(r.kind,'ok',JSON.stringify(r));assert.equal(r.useResultStatus,'available');
  const after=(await last()).shops,own=c.shop.id;
  assert.equal(after.find(s=>s.id===own).item[itemId-1],0);
  return {r,before:id=>before.find(s=>s.id===id),after:id=>after.find(s=>s.id===id)};
 };
 for(const p of [one,two,three])await p.open();
 await advance(301);for(const p of [one,two,three])assert.equal(await p.enter(),200);
 // A target is named exactly for the uses that have one, and it must be there.
 const {revision}=await one.pages.commerce();
 for(const [body,status] of [[{itemId:62,useId:1},400],[{itemId:62,useId:2,targetShopId:101},400],[{itemId:62,useId:1,targetShopId:109},409],[{itemId:65,useId:2},400]])
  assert.ok([status,400,409].includes((await one.game('use',{expectedRevision:revision,requestedCount:1,...body})).status),JSON.stringify(body));
 assert.equal((await one.pages.commerce()).revision,revision);assert.equal((await one.pages.commerce()).useOffers.some(o=>o.itemId===65&&o.useId===2),true);
 // #62/1: only the popularity of the other shop rises.
 let x=await use(one,62,1,101);
 assert.equal(x.after(101).rank,Math.min(10000,x.before(101).rank+Math.trunc(500*(2-x.before(101).rank/5000))));assert.equal(x.after(100).rank,x.before(100).rank);assert.deepEqual(x.after(102),x.before(102));
 // #65/0: the rumour hits the target or falls back on its author.
 x=await use(one,65,0,102);
 const hit=x.after(102).rank<x.before(102).rank;
 assert.equal(hit?x.after(102).rank:x.after(100).rank,hit?x.before(102).rank-Math.trunc(x.before(102).rank/3):x.before(100).rank-Math.trunc(x.before(100).rank/4));assert.equal(x.after(100).exp[65],200);
 // #62/2 without a guild costs the item and says so; for a guild every member gains.
 x=await use(two,62,2);assert.deepEqual([100,102].map(id=>x.after(id)),[100,102].map(id=>x.before(id)));assert.equal(x.after(101).rank,x.before(101).rank);
 const guild=async(p,command)=>{const {revision}=await p.pages.commerce(),r=await p.pages.submitGuild({expectedRevision:revision,command});assert.equal(r.kind,'ok',JSON.stringify(r))};
 await guild(three,{kind:'found',emblem:3,code:'aka',fields:{name:'紅之商會',shortname:'紅會',dealrate:'300',feerate:'30',member:'同伴',comment:'大家好',appeal:'你好',needed:'寫信'}});
 x=await use(three,62,2);assert.match(JSON.stringify(x.r.useResult),/進行商會廣告/);assert.ok(x.after(102).rank>x.before(102).rank);assert.equal(x.after(100).rank,x.before(100).rank);
 // #65/1: the goods on the shelves change hands, or damages are paid.
 await advance(10800);assert.equal(await two.enter(),200);
 const safety=(await last()).period.town.safety;x=await use(two,65,1,100);
 console.log('# theft '+(x.after(100).money>x.before(100).money?'failed':'worked'));
 if(x.after(100).money>x.before(100).money){assert.equal(x.after(100).money-x.before(100).money,500000);assert.equal(x.before(101).money-x.after(101).money,550000);assert.equal((await last()).period.town.safety,safety)}
 else{assert.equal(x.before(101).money-x.after(101).money,50000);assert.equal((await last()).period.town.safety,Math.trunc(safety*18/19));
  for(let i=0;i<79;i++)if(i!==64)assert.equal(x.after(100).item[i]+x.after(101).item[i],x.before(100).item[i]+x.before(101).item[i])}
 // #65/2: a rumour about what the target sells keeps running for eight hours.
 await advance(21600);assert.equal(await two.enter(),200);
 {const c=await two.pages.commerce(),r=await two.pages.showcase({expectedRevision:c.revision,shelf:0,itemId:SWORD,per:100,priceOverride:0});assert.equal(r.kind,'ok',JSON.stringify(r));}
 assert.deepEqual((await last()).period.eventState['kill-ken'],undefined);
 assert.equal(await three.enter(),200);x=await use(three,65,2,101);assert.match(JSON.stringify(x.r.useResult),/散佈有關劍市場的謠言/);
 const events=async()=>(await last()).period.eventState,news=async p=>JSON.stringify(await p.pages.news());
 const until=(await events())['kill-ken'];assert.ok(until>(await last()).nowSeconds+28000);assert.equal(x.after(101).rank,x.before(101).rank);
 assert.equal(await one.enter(),200);assert.match(await news(one),/反劍運動開始了/);assert.match(await news(one),/市場的謠言似乎正在流傳/);
 const kept=(await last()).shops;await restart();assert.deepEqual((await last()).shops,kept);assert.equal(await one.enter(),200);await advance(3600);
 assert.equal((await events())['kill-ken'],until);await advance(28800);assert.equal((await events())['kill-ken'],undefined);
 await one.visit();assert.equal(await one.enter(),200);const quiet=await news(one);assert.doesNotMatch(quiet,/反劍運動開始了/);assert.match(quiet,/反劍運動已經平息了/);
}));
