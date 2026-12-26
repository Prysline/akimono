/** The request board over the real platform: posting, fulfilling, collecting,
 * withdrawing and expiry, with goods and cash on either side. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Ordinary goods of the street: on the sea street salt,
// which a settlement never gives as a prize.
const GOODS=process.env.E_STREET_RULE==='watlas-street'?64:31;

// New shops start with goods to trade: the market of a new street is random.
const udon=process.env.E_STREET_RULE==='uron-street';
const OTHER=udon?33:process.env.E_STREET_RULE==='watlas-street'?54:57;
let stocked=0;
registerHooks({load(url,context,next){
 const loaded=next(url,context);if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 return {...loaded,source:String(loaded.source).replace('  return {\n    id, status: 1,',text=>{stocked++;return '  item['+(GOODS-1)+']=40;item['+(OTHER-1)+']=4;\n'+text})};
}});
const {withStreet}=await import('../support/platform-street.mjs');

test('owners trade through the request board',{timeout:300000},()=>withStreet(async({advance,player,saves,restart})=>{
 const one=player(1),two=player(2);
 const shop=async p=>(await saves()).at(-1).shops.find(s=>s.name===p.owner.ownerName);
 const submit=async(p,command,code)=>{
  const {revision}=(await p.game('commerce')).body,r=await p.pages.submitRequest({expectedRevision:revision,command});
  if(code){assert.deepEqual([r.kind,r.code],['denied',code]);assert.equal((await p.game('commerce')).body.revision,revision)}else assert.equal(r.kind,'ok',JSON.stringify(r));
  return r.details;
 };
 const board=async p=>{const v=await p.pages.requestBoard();assert.equal(v.kind,'ok');return v};
 const cash=(prn,pr,num)=>({kind:'new',itemno:-1,num,prn,pr,unit:false}),sell=(itemno,num,pr)=>({kind:'new',itemno,num,prn:-1,pr,unit:false});
 await one.open();await advance(301);assert.equal(await one.enter(),200);
 // A street with one shop can already use the board, and withdraw again.
 assert.equal(stocked,1);const goods={itemId:GOODS},list=(await one.pages.requestBoard({form:true})),listed=id=>Number(list.wanted.find(o=>o.value===id).label.match(/@￥([\d,]+)/)[1].replaceAll(',',''));
 assert.deepEqual([list.kind,list.wanted.length>50,list.offered.some(o=>o.value===goods.itemId)],['ok',true,true]);
 const price=listed(goods.itemId);let before=await shop(one);
 await submit(one,cash(goods.itemId,2,price*2));assert.equal((await shop(one)).money,before.money-price*2);
 await submit(one,cash(goods.itemId,1,price),'REQUEST_CAPACITY');
 let v=await board(one);assert.deepEqual([v.canPost,v.rows.length,v.rows[0].action],[false,1,'end']);
 await submit(one,{kind:'end',no:v.rows[0].no});assert.equal((await shop(one)).money,before.money);
 await submit(one,cash(goods.itemId,2,price*2));await advance(301);
 // The newcomer fulfils it, during whatever EVENT is running.
 await two.open();assert.equal(await two.enter(),200);
 v=await board(two);assert.deepEqual([v.canPost,v.rows[0].action,v.rows[0].ownerName],[true,'plus','第一小店']);before=await shop(two);
 const no=v.rows[0].no;await submit(two,{kind:'plus',no});let after=await shop(two);
 assert.deepEqual([after.money,after.item[goods.itemId-1]],[before.money+price*2,before.item[goods.itemId-1]-2]);
 assert.equal((await board(two)).rows[0].action,null);await submit(two,{kind:'plus',no},'REQUEST_GONE');
 // The owner collects what was asked for; the peer cannot.
 await submit(two,{kind:'thank',no},'REQUEST_GONE');assert.equal(await one.enter(),200);
 assert.equal((await board(one)).rows[0].action,'thank');before=await shop(one);await submit(one,{kind:'thank',no});
 assert.equal((await shop(one)).item[goods.itemId-1],before.item[goods.itemId-1]+2);assert.equal((await board(one)).rows.length,0);
 // Goods for cash, then goods for goods; both sides change hands once.
 await submit(one,sell(goods.itemId,1,price*3),'REQUEST_VALUE');await submit(one,sell(goods.itemId,99,price*99),'REQUEST_STOCK');await submit(one,cash(goods.itemId,1,price*3),'REQUEST_VALUE');
 await submit(one,sell(goods.itemId,2,price));assert.equal(await two.enter(),200);before=await shop(two);
 await submit(two,{kind:'plus',no:(await board(two)).rows[0].no});after=await shop(two);
 assert.deepEqual([after.money,after.item[goods.itemId-1]],[before.money-price,before.item[goods.itemId-1]+2]);
 await submit(two,{kind:'new',itemno:goods.itemId,num:1,prn:goods.itemId,pr:1,unit:false},'BAD_REQUEST');
 const swap=Math.max(1,Math.round(listed(OTHER)/price));await submit(two,{kind:'new',itemno:OTHER,num:1,prn:goods.itemId,pr:swap,unit:false});
 // The page and the save keep the board across a restart of the server.
 const seen=await board(two);assert.equal(seen.rows.length,2);await restart();assert.equal(await two.enter(),200);assert.deepEqual((await board(two)).rows.map(r=>[r.no,r.action,r.reward]),seen.rows.map(r=>[r.no,r.action,r.reward]));
 // Two days later both have run out and the goods are gone, as in the original.
 await advance(172900);assert.equal(await two.enter(),200);v=await board(two);assert.deepEqual([v.rows.length,v.canPost],[0,true]);
 before=await shop(two);await submit(two,cash(goods.itemId,1,price));v=await board(two);assert.equal(v.rows.length,1);await submit(two,{kind:'end',no:v.rows[0].no});
 assert.deepEqual((await shop(two)).item,before.item);
 // Strict requests: a stale revision, foreign fields and visitors.
 const {revision}=(await two.game('commerce')).body;
 assert.equal((await two.game('request-board/mutate',{expectedRevision:revision-1,command:cash(goods.itemId,1,price)})).status,409);
 for(const body of [{expectedRevision:revision,command:{...cash(goods.itemId,1,price),id:100}},{expectedRevision:revision,command:{kind:'plus'}},{expectedRevision:revision,command:cash(goods.itemId,1,price),shopId:100}])assert.equal((await two.game('request-board/mutate',body)).status,400);
 await two.visit();assert.equal((await two.game('request-board')).status,401);assert.equal((await two.game('request-board/public')).status,200);
}));
