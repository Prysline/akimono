/** Every use of the sea street's goods over the real platform, one new street
 * for each line of work: fleets are formed at the dock, sent out and met. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// A new shop owns next to nothing: here it starts at work, with every item, money and skill.
let raised=0;globalThis.seaStreetJob='';
registerHooks({load(url,context,next){
 const loaded=next(url,context);
 if(url.endsWith('/src/original-r4-registration-state.mjs'))return {...loaded,source:String(loaded.source).replace("pass:'',exp:{}",()=>{raised++;return "pass:'',exp:{1:700,3:300,88:300,...Object.fromEntries([0,1,2,3].map(n=>[({trader:30,pirate:34,pros:34}[globalThis.seaStreetJob]??26)+n,300]))}"})};
 if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 return {...loaded,source:String(loaded.source).replace(/  return \{\n    id, status: 1,[\s\S]*?\n  \};/,text=>{raised++;return text.replace('  return {','  const shop={').concat('\n  return {...shop,job:globalThis.seaStreetJob,item:shop.item.map((n,i)=>i>=25&&i<37?0:Math.max(n,Math.min(5000,Math.ceil(parseInt(model.items.find(x=>x.id===i+1)?.limitRaw??1)*0.8)||1))),money:300000000,rank:9000,profitstock:100000000};')})};
}});
const {withStreet}=await import('../support/platform-street.mjs');
const known=new Set(),seen=new Map(),jobs=new Set(),refused=new Map(),voyages={left:0,met:0};
const FLEETS={explore:26,trader:30,pirate:34,pros:34};

for(const job of ['','shipb','explore','trader','pirate','pros'])test('uses of a shop whose work is '+(job||'none'),{timeout:900000},()=>{
 globalThis.seaStreetJob=job;
 return withStreet(async({advance,player,saves,restart})=>{
  const one=player(1),two=player(2),last=async()=>(await saves()).at(-1),mine=async()=>(await last()).shops.find(s=>s.id===100);
  const ok=r=>{assert.equal(r.kind,'ok',JSON.stringify(r));return r};
  await one.open();if(job!=='shipb')await two.open();await advance(301);assert.equal(await one.enter(),200);
  // The original starts with one town that everybody knows.
  {const [sea]=ok(await one.pages.tradeHouse()).seas;assert.deepEqual([sea.name,sea.towns.map(t=>t.name)],['歐洲',['倫敦市']])}
  // Some goods last for one use only: each street starts with another of them.
  const tried=new Set(),run=['','shipb','explore','trader','pirate','pros'].indexOf(job),turn=o=>(o.useId+8-run)%8;
  for(let round=0;;round++){
   assert.ok(round<300,'too many rounds');
   const now=(await mine()).job;jobs.add(now);
   if(FLEETS[now]){
    // One of each ship that covers new waters: together they reach all six seas.
    const dock=ok(await one.pages.dock());assert.deepEqual(dock.fleets.map(f=>f.itemId),[0,1,2,3].map(n=>FLEETS[now]+n));
    const slot=dock.fleets.find(f=>!f.atSea&&!f.ships.length&&[5,7,9].every(id=>f.choices.some(c=>c.itemId===id)))?.slot;
    if(slot!==undefined&&!tried.has('dock'+now+slot)){
     tried.add('dock'+now+slot);const r=ok(await one.pages.changeDock({expectedRevision:dock.revision,command:{slot,picks:[1,0,1,0,1,0,0]}}));assert.equal(r.details.ships,3);continue;
    }
    if(!tried.has('limit')){
     tried.add('limit');const r=await one.pages.changeDock({expectedRevision:dock.revision,command:{slot:0,picks:[5,1,0,0,0,0,0]}});assert.equal(r.code,'DOCK_TOO_MANY_SHIPS');
    }
   }else assert.equal(ok(await one.pages.dock()).fleets.length,0);
   const c=ok(await one.pages.commerce());for(const o of c.useOffers)seen.set(o.itemId+':'+o.useId,o.useName+' '+o.reason);
   // The page marks goods whose fleet is away.
   assert.deepEqual(c.fleetsAtSea,Object.keys((await last()).period?.disk?.subdata??{}).flatMap(n=>/^100-exp(\d+)(?:\.cgi)?$/.exec(n)?.[1]??[]).map(Number).sort((a,b)=>a-b));
   const met=o=>o.itemId>=26&&o.itemId<=37&&o.useId===6,rank=o=>o.itemId===2&&o.useId>0?9:met(o)?0:o.itemId>=45&&o.itemId<=50?1:2;
   const left=c.useOffers.filter(o=>met(o)||!tried.has(o.itemId+':'+o.useId)).sort((a,b)=>rank(a)-rank(b)||(rank(a)===9||[4,24].includes(a.itemId)?turn(a)-turn(b):0)),o=left.find(o=>o.canUse&&!(met(o)&&tried.has('away'+o.itemId)));
   if(!o){
    if(c.fleetsAtSea.length||left.some(o=>o.reason?.startsWith('可用行動時間不足'))){for(const k of [...tried])if(k.startsWith('away'))tried.delete(k);await advance(50000);assert.equal(await one.enter(),200);continue}
    break;
   }
   const k=o.itemId+':'+o.useId;tried.add(k);
   const other=o.targets?.find(t=>t.id!==c.shop.id)??o.targets?.[0];
   const r=await one.pages.use({expectedRevision:c.revision,itemId:o.itemId,useId:o.useId,requestedCount:1,...(other?{targetShopId:other.id}:{}),...(o.choices?{select:o.choices.at(-1).value}:{}),...(o.messageLimit?{message:'新港'+k.replace(':','')}:{})});
   if(r.kind!=='ok'){assert.match(r.code??'',/^USE_[A-Z_]+$/,k+' '+o.useName+' '+JSON.stringify(r));refused.set(k,r.code);if(met(o))tried.add('away'+o.itemId);continue}
   assert.equal(r.useResultStatus,'available',k+' '+o.useName);known.add(k);
   if(met(o)){tried.add('away'+o.itemId);if(!(await one.pages.commerce()).fleetsAtSea.includes(o.itemId))voyages.met++}
   else if(o.itemId>=26&&o.itemId<=37)voyages.left++;
   if(o.itemId>=45&&o.itemId<=50)assert.ok(ok(await one.pages.tradeHouse()).seas[o.itemId-45].towns.some(t=>t.name==='新港'+k.replace(':','')&&t.finder===c.shop.shopName),k);
  }
  await restart();assert.equal(await one.enter(),200);ok(await one.pages.commerce());await advance(140000);
 },{rule:'watlas-street'});
});
test('all uses were reached',()=>{
 const unused=[...seen].filter(([k])=>!known.has(k));
 console.log(JSON.stringify({raised,seen:seen.size,known:known.size,jobs:[...jobs],voyages,refused:[...refused],unused}));
 assert.equal(raised,2);assert.deepEqual([...jobs].sort(),['','explore','pirate','pros','shipb','trader']);
 // Supplies run out before the last fleets have sailed, sooner or later by
 // chance: thirteen CI runs reached 94 to 115 uses. Far fewer means a fault.
 assert.ok(seen.size>=130);assert.ok(known.size>=85,'unused: '+unused.map(([k,v])=>k+' '+v).join(' | '));
});
