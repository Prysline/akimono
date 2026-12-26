/** Proposal, marriage, shared store, house and divorce of two owners over the
 * real platform. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Ordinary goods of the street: on the sea street salt,
// which a settlement never gives as a prize.
const GOODS=process.env.E_STREET_RULE==='watlas-street'?64:31;

// A wedding costs days of trade; new shops start with the money instead.
let rich=0;
registerHooks({load(url,context,next){
 const loaded=next(url,context);if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 return {...loaded,source:String(loaded.source).replace('  return {\n    id, status: 1,',text=>{rich++;return '  item['+(GOODS-1)+']=40;\n'+text}).replace('money: model.money, moneystock',()=>{rich++;return 'money: 90000000, moneystock'})};
}});
const {withStreet}=await import('../support/platform-street.mjs');

test('two owners marry, share a store, build and part',{timeout:300000},()=>{
 assert.equal(rich,2);
 return withStreet(async({advance,player,saves,restart})=>{
  const one=player(1),two=player(2),last=async()=>(await saves()).at(-1),shop=async p=>(await last()).shops.find(s=>s.name===p.owner.ownerName);
  const view=async p=>{const v=await p.pages.house();assert.equal(v.kind,'ok');return v};
  const submit=async(p,command,code)=>{
   const {revision}=(await p.game('commerce')).body,r=await p.pages.submitHouse({expectedRevision:revision,command});
   if(code){assert.deepEqual([r.kind,r.code],['denied',code]);assert.equal((await p.game('commerce')).body.revision,revision)}else assert.equal(r.kind,'ok',JSON.stringify(r));
   return r.details;
  };
  const news=async p=>(await p.pages.news({})).rows.map(r=>r.message);
  await one.open();await advance(301);assert.equal(await one.enter(),200);
  let v=await view(one);assert.deepEqual([v.couples,v.partners,v.own],[[],[],null]);assert.deepEqual(v.town.tiles.map(t=>t.code),[100,101,0,102,103,0,104,105,106,107,108,0,109,110,0,0]);
  await submit(one,{kind:'new',targetId:100},'HOUSE_SELF');
  await two.open();assert.equal(await one.enter(),200);assert.deepEqual((await view(one)).partners,[{value:101,label:'第二店主 (第二小店)'}]);
  // Withdrawn, refused, then accepted.
  await submit(one,{kind:'new',targetId:101});assert.equal((await shop(one)).money,85000000);assert.ok((await news(one)).includes('第一店主 (第一小店)已向 第二店主 (第二小店)求婚。'));
  await submit(one,{kind:'new',targetId:101},'HOUSE_MARRIED');v=await view(one);assert.deepEqual(v.own,{no:1,role:'proposer'});await submit(one,{kind:'agree',no:1},'HOUSE_GONE');
  await submit(one,{kind:'end',no:1});assert.equal((await shop(one)).money,90000000);await submit(one,{kind:'new',targetId:101});
  assert.equal(await two.enter(),200);assert.equal((await view(two)).own.role,'asked');
  const before=await shop(two);await submit(two,{kind:'dis',no:1});
  // Refusing writes the marriage file alone: the shop's row stays.
  assert.deepEqual(await shop(two),before);await submit(two,{kind:'dis',no:1},'HOUSE_GONE');
  await submit(two,{kind:'new',targetId:100});assert.equal(await one.enter(),200);await submit(one,{kind:'agree',no:1});
  assert.deepEqual((await news(one)).slice(0,2),['第二店主 (第二小店)與 第一店主 (第一小店)結婚了。','第一店主 (第一小店)接受 第二店主 (第二小店)的結婚申請了。']);
  v=await view(one);assert.deepEqual([v.own.mode,v.own.money,v.own.moneyLimit,v.own.slots.length,v.couples[0].status,v.couples[0].fund],[1,10000000,20000000,1,1,'1000 萬 G 以下']);
  // One owner stores, the other takes; an empty number means all that fits.
  await submit(one,{kind:'con',no:1,place:103},'HOUSE_BUILDING');await submit(one,{kind:'plus',no:1,item:GOODS,count:7});
  await submit(one,{kind:'plus',no:1,item:-1,count:0});assert.equal((await view(one)).own.money,20000000);await submit(one,{kind:'plus',no:1,item:-1,count:5},'HOUSE_SPACE');
  await advance(301);await restart();assert.equal(await two.enter(),200);
  let b=await shop(two);await submit(two,{kind:'minus',no:1,item:0,count:3});assert.equal((await shop(two)).item[GOODS-1],b.item[GOODS-1]+3);assert.equal((await view(two)).own.slots[0].count,4);
  await submit(two,{kind:'con',no:1,place:103});v=await view(two);assert.deepEqual([v.own.mode,v.own.place,v.own.money,v.town.tiles.find(t=>t.code===103)],[3,103,5000000,{code:103,label:'第二店主&第一店主宅',asset:'map/house2a.png'}]);
  await submit(two,{kind:'con',no:1,place:104},'HOUSE_PLACE');await submit(two,{kind:'more',no:1},'HOUSE_EXPAND');
  await submit(two,{kind:'plus',no:1,item:-1,count:40000000});await submit(two,{kind:'more',no:1});v=await view(two);assert.deepEqual([v.own.mode,v.own.money,v.own.slots.length],[5,15000000,5]);
  assert.deepEqual((await news(two)).slice(0,2),['第二店主＆第一店主夫妻將房子擴建了。','第二店主＆第一店主夫妻蓋了房子。']);
  // A visitor without a shop sees the same couples, and an owner does not ask as one.
  {await one.visit();const guest=await one.pages.church(),rows=(await view(two)).couples;assert.equal(guest.kind,'ok');assert.ok(rows.length);assert.deepEqual(guest.couples,rows.map(c=>({...c,owned:false})));
   assert.equal((await two.game('house/public')).status,401);assert.equal((await one.game('house')).status,401);assert.equal(await one.enter(),200);}
  // Bad requests and visitors, then the end of it: the store is lost.
  const {revision}=(await two.game('commerce')).body;
  assert.equal((await two.game('house/command',{expectedRevision:revision-1,command:{kind:'divorce',no:1}})).status,409);
  for(const body of [{expectedRevision:revision,command:{kind:'con',no:1,place:111}},{expectedRevision:revision,command:{kind:'new',targetId:1}},{expectedRevision:revision,command:{kind:'divorce',no:1,shopId:100}},{expectedRevision:revision,command:{kind:'agree',no:1},shopId:100}])assert.equal((await two.game('house/command',body)).status,400);
  b=await shop(two);await submit(two,{kind:'divorce',no:1});assert.deepEqual(await shop(two),b);v=await view(two);assert.deepEqual([v.own,v.couples],[null,[]]);
  // A partner whose shop closes leaves no house behind either.
  await submit(two,{kind:'new',targetId:100});await advance(172900);assert.equal(await one.enter(),200);await submit(one,{kind:'agree',no:1});
  await advance(400000);assert.equal(await one.enter(),200);await submit(one,{kind:'plus',no:1,item:-1,count:1});await advance(129700);
  assert.equal((await last()).shops.length,1);assert.equal(await one.enter(),200);v=await view(one);assert.deepEqual([v.own,v.couples],[null,[]]);await submit(one,{kind:'divorce',no:1},'HOUSE_GONE');
  await restart();await one.visit();assert.equal((await one.game('house')).status,401);
 });
});
