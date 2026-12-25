/** Every use an owner can give an item of the own warehouse, on a street of
 * one and of two players, over the real platform and across a restart. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// A new shop owns next to nothing: here it starts with every item, money and skill.
let raised=0;
registerHooks({load(url,context,next){
 const loaded=next(url,context);
 if(url.endsWith('/src/original-r4-registration-state.mjs'))return {...loaded,source:String(loaded.source).replace("pass:'',exp:{}",()=>{raised++;return "pass:'',exp:identity.icon===1?{10:700,15:700,20:700,21:700}:{22:700,23:700,37:700,66:700}"})};
 if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 return {...loaded,source:String(loaded.source).replace(/  return \{\n    id, status: 1,[\s\S]*?\n  \};/,text=>{raised++;return text.replace('  return {','  const shop={').concat('\n  return {...shop,item:shop.item.map((n,i)=>Math.max(n,Math.min(40,Math.ceil(parseInt(model.items.find(x=>x.id===i+1)?.limitRaw??1)*0.8)||1))),money:300000000,rank:9000};')})};
}});
const {withStreet}=await import('../support/platform-street.mjs');

test('owners use every item of their warehouse, alone and beside another shop',{timeout:600000},()=>{
 assert.equal(raised,2);
 return withStreet(async({advance,player,saves,restart})=>{
  const one=player(1),two=player(2),last=async()=>(await saves()).at(-1),used=new Map(),seen=new Map();
  const ok=r=>{assert.equal(r.kind,'ok',JSON.stringify(r));return r};
  // Uses one offer once: the receipt, the page of the result and the save agree.
  const use=async(p,pick)=>{
   const c=ok(await p.pages.commerce()),o=pick(c.useOffers);if(!o)return null;
   const before=(await last()).shops.find(s=>s.id===c.shop.id),r=ok(await p.pages.use({expectedRevision:c.revision,itemId:o.itemId,useId:o.useId,requestedCount:1,...(o.targets?{targetShopId:o.targets[0].id}:{})}));
   assert.equal(r.useResultStatus,'available',o.useName);assert.equal(r.useResult.title,'結果');
   const after=(await last()).shops.find(s=>s.id===c.shop.id);assert.equal(after.time-before.time,r.details.timeSpentSeconds,o.useName);
   for(const s of (await last()).shops)if(s.id!==c.shop.id)assert.equal(s.item.length,79);
   return {o,before,after,r};
  };
  // Tools wear out before every use had its turn: the second shop goes from the other end.
  const all=async(p,street)=>{
   for(;;){
    const c=ok(await p.pages.commerce());for(const o of c.useOffers)seen.set(o.itemId+':'+o.useId,o.useName+' '+o.reason);
    const left=c.useOffers.filter(o=>!used.has(street+o.itemId+':'+o.useId));
    if(street==='shared ')left.reverse();
    const now=left.filter(o=>o.canUse&&o.itemId!==78),next=now[0]??left.find(o=>o.canUse);
    if(!next){
     if(left.some(o=>o.reason?.startsWith('可用行動時間不足'))){await advance(86400);assert.equal(await p.enter(),200);continue}
     return;
    }
    const x=await use(p,list=>list.find(o=>o.itemId===next.itemId&&o.useId===next.useId));used.set(street+next.itemId+':'+next.useId,x.o.useName);
   }
  };
  await one.open();await advance(301);assert.equal(await one.enter(),200);await all(one,'alone ');
  await two.open();await advance(301);assert.equal(await two.enter(),200);await all(two,'shared ');
  const known=new Set([...used.keys()].map(k=>k.split(' ')[1]));
  // #65 asks for more points than these shops have: e-owner-target-use has them.
  assert.ok(seen.size>=110,'offers seen '+seen.size);assert.ok(known.size>=75,'different uses '+known.size);
  assert.deepEqual([...new Set([...seen.keys()].map(k=>k.split(':')[0]))].filter(id=>id!=='65'&&![...known].some(k=>k.startsWith(id+':'))),[],'every tool, map, book and ticket was used');
  await restart();assert.equal(await one.enter(),200);ok(await one.pages.commerce());await advance(3600);
 });
});
