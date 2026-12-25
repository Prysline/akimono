/** The udon street over the real platform: opening, trade, uses, discard,
 * several owners, settlements and a restart. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {withStreet} from '../support/platform-street.mjs';

test('two owners open, trade and settle on the sea street',{timeout:600000},()=>withStreet(async({advance,player,saves,restart})=>{
 const one=player(1),two=player(2),last=async()=>(await saves()).at(-1);
 const ok=r=>{assert.equal(r.kind,'ok',JSON.stringify(r));return r};
 await one.open();
 const born=(await last()).shops[0];
 assert.deepEqual([born.money,born.item.length,born.showcasecount],[200000,88,1]);
 await advance(301);assert.equal(await one.enter(),200);
 const c=ok(await one.pages.commerce());
 assert.ok(c.marketOffers.length>0,'the market has goods');
 const offer=c.marketOffers.filter(o=>o.canBuy&&c.warehouse.marketItems.find(r=>r.itemId===o.itemId)?.saleWarning===null).sort((a,b)=>a.price-b.price)[0];assert.ok(offer);
 ok(await one.pages.buy({expectedRevision:c.revision,itemId:offer.itemId,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price}));
 assert.equal((await one.game('showcase',{expectedRevision:c.revision+1,shelf:0,itemId:offer.itemId,per:80,priceOverride:0})).status,200);
 // A street never takes goods beyond its own list.
 const now=ok(await one.pages.commerce());
 const beyond=await one.game('showcase',{expectedRevision:now.revision,shelf:0,itemId:89,per:80,priceOverride:0});
 assert.notEqual(beyond.status,200);
 await two.open();await advance(301);assert.equal(await two.enter(),200);ok(await two.pages.commerce());
 await advance(130000);
 for(const p of [one,two]){assert.equal(await p.enter(),200);ok(await p.pages.commerce())}
 for(const [name,read] of Object.entries({streets:()=>one.pages.streetLists({guest:false}),survey:()=>one.pages.marketSurvey({guest:false}),news:()=>one.pages.news({guest:false}),awards:()=>one.pages.newsAwards({guest:false}),ranking:()=>one.pages.newsRanking({guest:false,kind:'ranking'})}))
  assert.equal((await read()).kind,'ok',name);
 const kept=(await last()).shops;await restart();
 assert.equal(await one.enter(),200);assert.equal(ok(await one.pages.commerce()).shop.money,kept.find(s=>s.id===100).money);
 // Long enough for busts, booms and lotteries, with owners who keep coming.
 for(let i=0;i<14;i++){await advance(90000);for(const p of [one,two])assert.equal(await p.enter(),200)}
 for(const p of [one,two])ok(await p.pages.commerce());
},{rule:'watlas-street'}));
