/** Every use of the udon street's goods over the real platform: alone and
 * beside another shop, with a text or a target where the original asks. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// A new shop owns next to nothing: here it starts with every item, money and skill.
let raised=0;
registerHooks({load(url,context,next){
 const loaded=next(url,context);
 if(url.endsWith('/src/original-r4-registration-state.mjs'))return {...loaded,source:String(loaded.source).replace("pass:'',exp:{}",()=>{raised++;return "pass:'',exp:Object.fromEntries((identity.icon===1?[1,2,3,4,8]:[5,6,8,9]).map(k=>[k,k===5||k===6?850:700]))"})};
 if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 return {...loaded,source:String(loaded.source).replace(/  return \{\n    id, status: 1,[\s\S]*?\n  \};/,text=>{raised++;return text.replace('  return {','  const shop={').concat('\n  return {...shop,item:shop.item.map((n,i)=>Math.max(n,Math.min(100,Math.ceil(parseInt(model.items.find(x=>x.id===i+1)?.limitRaw??1)*0.8)||1))),money:300000000,rank:5000};')})};
}});
const {withStreet}=await import('../support/platform-street.mjs');

test('owners use the goods of the udon street, alone and beside another shop',{timeout:1200000},()=>{
 assert.equal(raised,2);
 return withStreet(async({advance,player,saves,restart})=>{
  const one=player(1),two=player(2),last=async()=>(await saves()).at(-1),used=new Map(),seen=new Map(),refused=new Map();
  const ok=r=>{assert.equal(r.kind,'ok',JSON.stringify(r));return r};
  const all=async(p,street)=>{
   const tried=new Set();assert.equal(await p.enter(),200);
   for(let round=0;round<400;round++){
    const c=ok(await p.pages.commerce());for(const o of c.useOffers)seen.set(o.itemId+':'+o.useId,o.useName+' '+o.reason);
    const left=c.useOffers.filter(o=>!tried.has(o.itemId+':'+o.useId));if(street==='shared ')left.reverse();
    // The gangster may walk out at any time: his uses come first, those against others foremost.
    const gang=o=>o.itemId!==8?9:[3,4,5].includes(o.useId)?0:1;left.sort((a,b)=>gang(a)-gang(b));
    const o=left.find(o=>o.canUse);
    if(!o){
     if(left.some(o=>o.reason?.startsWith('可用行動時間不足'))){await advance(86400);assert.equal(await p.enter(),200);continue}
     return;
    }
    const k=o.itemId+':'+o.useId;tried.add(k);
    const other=o.targets?.find(t=>t.id!==c.shop.id)??o.targets?.[0];
    const before=(await last()).shops.find(s=>s.id===c.shop.id);
    const r=await p.pages.use({expectedRevision:c.revision,itemId:o.itemId,useId:o.useId,requestedCount:1,...(other?{targetShopId:other.id}:{}),...(o.messageLimit?{message:'測試<'+k}:{})});
    if(r.kind!=='ok'){assert.match(r.code??'',/^USE_[A-Z_]+$/,k+' '+o.useName+' '+JSON.stringify(r));refused.set(k,r.code);continue}
    assert.equal(r.useResultStatus,'available',k+' '+o.useName);
    const after=(await last()).shops.find(s=>s.id===c.shop.id);assert.ok(after.time-before.time===r.details.timeSpentSeconds||[8].includes(o.itemId),k+' '+o.useName);
    used.set(street+k,o.useName);
   }
   assert.fail('too many rounds');
  };
  await one.open();await advance(301);await all(one,'alone ');
  await two.open();await advance(301);await all(two,'shared ');
  const known=new Set([...used.keys()].map(k=>k.split(' ')[1]));
  // The noodles exist by now, so naming them again is no longer refused.
  assert.deepEqual([...new Set(refused.values())].filter(c=>!['USE_NOODLES_REQUIRED','USE_POWER_REQUIRED'].includes(c)),[]);
  for(const k of ['60:1','61:1']){
   const c=ok(await two.pages.commerce()),[itemId,useId]=k.split(':').map(Number),o=c.useOffers.find(o=>o.itemId===itemId&&o.useId===useId);
   if(!o?.canUse)continue;
   ok(await two.pages.use({expectedRevision:c.revision,itemId,useId,requestedCount:1,message:'新名:稱'}));known.add(k);
   assert.equal((await last()).shops.find(s=>s.id===c.shop.id).user[itemId===60?'udon':'soba'],'新名:稱');
  }
  // The hall and the ranking show the names, to owners only.
  for(const kind of ['udon','soba']){const hall=ok(await two.pages.newsRanking({kind})).ranking;assert.ok(hall.rows.some(r=>r.noodle),kind);assert.equal((await two.pages.newsRanking({kind,guest:true})).kind,'unknown')}
  const unused=[...seen].filter(([k])=>!known.has(k));
  assert.equal(seen.size,154);assert.ok(known.size>=146,'unused: '+unused.map(([k,v])=>k+' '+v).join(' | '));
  await restart();assert.equal(await one.enter(),200);ok(await one.pages.commerce());await advance(3600);
 },{rule:'uron-street'});
});
