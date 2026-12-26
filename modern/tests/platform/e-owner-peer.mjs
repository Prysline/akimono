/** Shops of one street buy from each other's shelves over the real platform:
 * at the shelf price, with a guild's discount, and with another guild's
 * surcharge, across a restart and a settlement. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// New shops start with a title and money: both take days of play to earn.
const udon=process.env.E_STREET_RULE==='uron-street';
// What the seller offers; the udon and sea markets are too small to buy it on the first day.
const sea=process.env.E_STREET_RULE==='watlas-street',GOODS=udon?16:sea?66:10,COUNT=udon?83:sea?88:79;
let raised=0;
registerHooks({load(url,context,next){
 const loaded=next(url,context);if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 return {...loaded,source:String(loaded.source).replace(/  return \{\n    id, status: 1,[\s\S]*?\n  \};/,text=>{raised++;return (udon||sea?'  if(id===101)item[GOODS-1]=20;\n'.replace('GOODS',GOODS):'')+text.replace('  return {','  const shop={').concat('\n  return {...shop,dignity:20,money:30000000};')})};
}});
const {withStreet}=await import('../support/platform-street.mjs');

test('owners buy from the shelves of other shops',{timeout:600000},()=>{
 assert.equal(raised,1);
 return withStreet(async({advance,player,saves,restart})=>{
  const one=player(1),two=player(2),last=async()=>(await saves()).at(-1),shop=async p=>(await last()).shops.find(s=>s.name===p.owner.ownerName);
  const revision=async p=>(await p.game('commerce')).body.revision;
  const ok=r=>{assert.equal(r.kind,'ok',JSON.stringify(r));return r};
  const guild=async(p,command)=>ok(await p.pages.submitGuild({expectedRevision:await revision(p),command}));
  const buy=async(p,purchase,code)=>{
   const before=await revision(p),r=await p.pages.buyFromPeer({expectedRevision:before,purchase});
   if(code){assert.deepEqual([r.kind,r.code],['denied',code]);assert.equal(await revision(p),before)}else ok(r);
   return r.details;
  };
  await one.open();
  // A street with one shop has nobody to buy from.
  await advance(301);assert.equal(await one.enter(),200);assert.equal((await one.game('peer/101/0/'+GOODS)).status,404);assert.equal((await one.pages.streetLists()).products.some(r=>r.offer),false);
  await two.open();await advance(301);assert.equal(await two.enter(),200);assert.equal(await one.enter(),200);
  // The seller stocks up at the market and fills a shelf.
  const market=(await two.game('commerce')).body,good=market.marketOffers.find(o=>o.itemId===GOODS);assert.ok(udon||sea||good.canBuy);
  if(!udon&&!sea)ok(await two.pages.buy({expectedRevision:market.revision,itemId:GOODS,requestedCount:9,marketShelf:good.shelf,expectedPrice:good.price}));
  const stocked=(await shop(two)).item[GOODS-1];assert.ok(stocked>=9);
  ok(await two.pages.showcase({expectedRevision:await revision(two),shelf:0,itemId:GOODS,per:100,priceOverride:0}));
  const list=ok(await one.pages.streetLists()),row=list.products.find(r=>r.itemId===GOODS);assert.deepEqual(row.offer,{sellerId:101,shelf:0,itemId:GOODS});
  assert.deepEqual(ok(await one.pages.streetLists({filters:{ds:101}})).shops[0].offer,row.offer);assert.equal(ok(await two.pages.streetLists()).products[0].offer,undefined);
  // The page: price, stock and choices. A stale shelf or shop is told apart.
  const offer=async(p=one)=>ok(await p.pages.peerOffer(row.offer)),first=await offer();
  assert.deepEqual([first.shopname,first.name,first.basePrice,first.price,first.guildType,first.stock,first.owned,first.form.available],['第二小店',row.name,row.price,row.price,0,stocked,0,true]);
  assert.deepEqual([first.form.options[0].count,first.form.options.at(-1).count],[1,stocked]);
  for(const [change,code] of [[{shelf:1},'PEER_STALE'],[{itemId:9},'PEER_STALE'],[{sellerId:109},'PEER_GONE'],[{sellerId:100},'PEER_GONE']])assert.equal((await one.pages.peerOffer({...row.offer,...change})).code,code);
  // Buying moves goods, money, time and books of both shops, and one log line.
  const deal={...row.offer,price:first.price};
  await buy(one,{...deal,price:deal.price+1,count:1},'PEER_STALE');await buy(one,{...deal,itemId:9,count:1},'PEER_STALE');await buy(one,{...deal,sellerId:100,count:1},'PEER_SELF');await buy(one,{...deal,sellerId:109,count:1},'PEER_GONE');
  const a=await shop(one),b=await shop(two),got=await buy(one,{...deal,count:2}),a1=await shop(one),b1=await shop(two);
  assert.deepEqual([got.sellerId,got.purchasedCount,got.unitPrice,got.totalPaid,got.guildType],[101,2,deal.price,2*deal.price,0]);assert.equal(got.timeConsumedSeconds,first.timeSeconds);
  const tax=b1.taxtoday-(b.taxtoday??0),took=2*deal.price;
  assert.deepEqual([a1.item[GOODS-1]-a.item[GOODS-1],a.money-a1.money,a1.paytoday-(a.paytoday??0)],[2,took,took]);
  assert.deepEqual([b.item[GOODS-1]-b1.item[GOODS-1],b1.money-b.money,b1.saletoday-(b.saletoday??0),b1.itemtoday[GOODS],b1.trush-(b.trush??0),b1.lastlogin],[2,took-tax,took,2,took/2,b.lastlogin]);
  const logs=Object.values((await last()).period.disk).map(x=>JSON.stringify(x)).join('');assert.match(logs,/購買第二小店的[^"]*2[^"]*合計[^"]*購買於\/消費時間/);
  // Members pay less while the guild can afford it.
  const words={name:'紅之商會',shortname:'紅會',dealrate:'300',feerate:'30',member:'同伴',comment:'大家好',appeal:'互相幫助',needed:'寫信給會長'};
  await guild(one,{kind:'found',emblem:2,code:'aka',fields:words});await advance(301);await guild(one,{kind:'grant',street:'street_a',shopId:101});await guild(two,{kind:'join',code:'aka'});
  const fund=async code=>Number(new RegExp('^'+code+'\\t.*?money\\t(-?\\d+)','m').exec((await last()).period.disk.live['guildbal.cgi'].bytes)?.[1]??0);
  const poor=await offer();assert.deepEqual([poor.guildType,poor.price,poor.guildName],[-1,row.price,'紅會']);assert.equal((await buy(one,{...deal,count:1})).guildType,-1);
  await guild(one,{kind:'fund',amount:1000000});
  const member=await offer(),less=row.price-Math.trunc(row.price*300/1000);assert.deepEqual([member.guildType,member.basePrice,member.price],[1,row.price,less]);
  await buy(one,{...deal,count:1},'PEER_STALE');
  const cash=(await shop(one)).money,sold=(await shop(two)).saletoday;await buy(one,{...deal,price:less,count:2});
  assert.equal((await shop(one)).money,cash-2*less);assert.equal((await shop(two)).saletoday,sold+2*row.price);assert.equal(await fund('aka'),1000000-2*(row.price-less));
  // Between guilds the seller's guild takes a surcharge; the last ones sell out.
  await guild(one,{kind:'fire',targetId:101});await guild(two,{kind:'found',emblem:2,code:'ao',fields:{...words,shortname:'青會',dealrate:'200'}});
  assert.deepEqual([(await offer()).guildType,(await offer()).price],[2,row.price]);
  await advance(301);const dear=row.price+Math.trunc(row.price*200/1000),other=await offer();assert.deepEqual([other.guildType,other.price,other.guildName],[2,dear,'青會']);
  const left=(await shop(two)).item[GOODS-1],popular=(await shop(two)).rank;assert.ok(left>0);assert.equal((await buy(one,{...deal,price:dear,count:left+5})).purchasedCount,left);
  assert.equal(await fund('ao'),left*(dear-row.price));assert.equal((await shop(two)).item[GOODS-1],0);assert.equal((await shop(two)).rank,popular-Math.trunc((popular/100)**3/1000));
  assert.equal((await one.pages.peerOffer(row.offer)).code,'PEER_STALE');await buy(one,{...deal,price:dear,count:1},'PEER_STALE');assert.equal(ok(await one.pages.streetLists()).products.some(r=>r.offer),false);
  // The deals survive a restart and a settlement.
  const goods=(await shop(one)).item[GOODS-1];await restart();for(const p of [one,two])assert.equal(await p.enter(),200);assert.equal((await shop(one)).item[GOODS-1],goods);
  const day=(await shop(two)).saletoday;let settled=false;assert.ok(day>0);
  for(let i=0;i<5;i++){await advance(9*3600);settled||=(await shop(two)).saleyesterday>=day}assert.ok(settled);for(const p of [one,two])assert.equal(await p.enter(),200);
  for(const body of [{},{expectedRevision:1},{expectedRevision:1,purchase:{...deal,count:0}},{expectedRevision:1,purchase:{...deal,count:1,draw:1}},{expectedRevision:1,purchase:{...deal,count:1},shopId:100}])assert.equal((await one.game('peer/buy',body)).status,400);
  assert.equal((await one.game('peer/101/8/'+GOODS)).status,404);assert.equal((await one.game('peer/101/0/'+(COUNT+1))).status,400);
  // Goods of the other street do not exist here, whatever is done with them.
  for(let itemId=COUNT+1;itemId<=84;itemId++){
   const expectedRevision=await revision(one),marketShelf=COUNT-1;
   for(const [path,body] of [['buy',{itemId,requestedCount:1,marketShelf,expectedPrice:1}],['discard',{itemId,count:1}],['showcase',{shelf:0,itemId,per:100,priceOverride:0}],['use',{itemId,useId:0,requestedCount:1}],['peer/buy',{purchase:{...deal,itemId,count:1}}]]){
    const {status}=await one.game(path,{expectedRevision,...body});assert.ok(status>=400&&status<500,path+' '+itemId+' '+status);
   }
   assert.equal(await revision(one),expectedRevision);
  }
  await one.visit();assert.equal((await one.game('peer/101/0/'+GOODS)).status,401);assert.equal((await one.game('peer/buy',{expectedRevision:(await last()).revision,purchase:{...deal,count:1}})).status,401);
 });
});
