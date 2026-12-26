/** Parcels over the real platform: sending, paying, refusing, taking back
 * and running out. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// Ordinary goods of the street: on the sea street salt,
// which a settlement never gives as a prize.
const GOODS=process.env.E_STREET_RULE==='watlas-street'?64:31;

// New shops start with goods to send: the market of a new street is random.
let stocked=0;
registerHooks({load(url,context,next){
 const loaded=next(url,context);if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 return {...loaded,source:String(loaded.source).replace('  return {\n    id, status: 1,',text=>{stocked++;return '  item['+(GOODS-1)+']=40;\n'+text})};
}});
const {withStreet}=await import('../support/platform-street.mjs');

test('two owners send each other parcels',{timeout:300000},()=>{
 assert.equal(stocked,1);
 return withStreet(async({advance,player,saves,restart})=>{
  const one=player(1),two=player(2),last=async()=>(await saves()).at(-1),shop=async p=>(await last()).shops.find(s=>s.name===p.owner.ownerName);
  const view=async p=>{const v=await p.pages.dwarf();assert.equal(v.kind,'ok');return v};
  const submit=async(p,command,code)=>{
   const {revision}=(await p.game('commerce')).body,r=await p.pages.submitDwarf({expectedRevision:revision,command});
   if(code){assert.deepEqual([r.kind,r.code],['denied',code]);assert.equal((await p.game('commerce')).body.revision,revision)}else assert.equal(r.kind,'ok',JSON.stringify(r));
   return r.details;
  };
  const parcel=(toId,count,price,unit=false)=>({kind:'new',toId,itemId:GOODS,count,price,unit,notice:false}),no=async(p,box)=>(await view(p))[box][0].no;
  await one.open();await advance(301);assert.equal(await one.enter(),200);
  let v=await view(one);assert.deepEqual([v.recipients,v.remaining,v.incoming,v.outgoing],[[],5,[],[]]);
  await submit(one,parcel(101,1,200),'DWARF_GOODS');
  await two.open();assert.equal(await one.enter(),200);v=await view(one);
  assert.deepEqual(v.recipients,[{value:101,label:'第二小店'}]);const price=Number(v.items.find(o=>o.value===GOODS).label.match(/@￥([\d,]+)/)[1].replaceAll(',',''));
  // Goods leave the sender at once; the receiver pays the sender directly.
  await submit(one,parcel(101,2,price*9),'DWARF_VALUE');await submit(one,parcel(100,2,price*2),'DWARF_GOODS');
  let a=await shop(one);await submit(one,parcel(101,3,price,true));assert.equal((await shop(one)).item[GOODS-1],a.item[GOODS-1]-3);
  assert.equal(await two.enter(),200);v=await view(two);assert.deepEqual([v.incoming[0].mode,v.incoming[0].peer,v.incoming[0].price],[1,'第一小店','￥'+(price*3).toLocaleString('en-US')]);
  a=await shop(one);let b=await shop(two);const first=await no(two,'incoming');await submit(two,{kind:'receive',numbers:[first]});
  let a2=await shop(one),b2=await shop(two);
  assert.deepEqual([b2.money,b2.paytoday,b2.item[GOODS-1]],[b.money-price*3,b.paytoday+price*3,b.item[GOODS-1]+3]);
  assert.deepEqual([a2.money,a2.saletoday,a2.lastlogin,a2.item],[a.money+price*3,a.saletoday+price*3,a.lastlogin,a.item]);
  await submit(two,{kind:'receive',numbers:[first]},'DWARF_GONE');await submit(two,{kind:'delete',numbers:[first]},'DWARF_GONE');
  // The saved street still replays after a turn and a restart.
  await advance(301);await restart();
  // Refused goods wait for the sender to take them back.
  assert.equal(await one.enter(),200);assert.equal((await view(one)).outgoing[0].mode,2);await submit(one,{kind:'delete',numbers:[first]});assert.equal((await shop(one)).item[GOODS-1],a.item[GOODS-1]);
  await submit(one,parcel(101,4,price*4));assert.equal(await two.enter(),200);await submit(two,{kind:'reject',numbers:[await no(two,'incoming')]});
  assert.equal(await one.enter(),200);v=await view(one);assert.equal(v.outgoing[0].mode,3);await submit(one,{kind:'delete',numbers:[v.outgoing[0].no]});assert.equal((await shop(one)).item[GOODS-1],a.item[GOODS-1]);
  // Five at a time; an owner without the money cannot receive.
  for(let n=0;n<5;n++)await submit(one,parcel(101,1,price));await submit(one,parcel(101,1,price),'DWARF_CAPACITY');assert.equal((await view(one)).remaining,0);
  // Two days later they are gone together with the goods, as in the original.
  await advance(172900);assert.equal(await one.enter(),200);v=await view(one);assert.deepEqual([v.outgoing.length,v.remaining],[0,5]);assert.equal((await shop(one)).item[GOODS-1],a.item[GOODS-1]-5);
  // Bad requests, a stale revision and visitors.
  const {revision}=(await one.game('commerce')).body;
  assert.equal((await one.game('dwarf/command',{expectedRevision:revision-1,command:parcel(101,1,price)})).status,409);
  for(const body of [{expectedRevision:revision,command:{...parcel(101,1,price),notice:1}},{expectedRevision:revision,command:{...parcel(101,1,price),from:101}},{expectedRevision:revision,command:{kind:'receive',numbers:[]}},{expectedRevision:revision,command:parcel(101,1,price),shopId:101}])assert.equal((await one.game('dwarf/command',body)).status,400);
  await one.visit();assert.equal((await one.game('dwarf')).status,401);
 });
});
