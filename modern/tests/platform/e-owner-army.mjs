/** The barracks over the real platform: two owners hire and dismiss soldiers,
 * and the army file survives turns, a settlement and a restart. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

// New shops start with a title and money: both take days of play to earn.
let raised=0;
registerHooks({load(url,context,next){
 const loaded=next(url,context);if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 return {...loaded,source:String(loaded.source).replace(/  return \{\n    id, status: 1,[\s\S]*?\n  \};/,text=>{raised++;return text.replace('  return {','  const shop={').concat('\n  return {...shop,dignity:20,money:30000000};')})};
}});
const {withStreet}=await import('../support/platform-street.mjs');

test('two owners hire and dismiss soldiers',{timeout:300000},()=>{
 assert.equal(raised,1);
 return withStreet(async({advance,player,saves,restart})=>{
  const one=player(1),two=player(2),last=async()=>(await saves()).at(-1),shop=async p=>(await last()).shops.find(s=>s.name===p.owner.ownerName);
  const army=async()=>(await last()).period.disk.streetLocalFiles['army.cgi'];
  const view=async p=>{const v=await p.pages.army();assert.equal(v.kind,'ok');return v};
  const change=async(p,kind,requestedCount,code)=>{
   const {revision}=(await p.game('commerce')).body,r=await p.pages.changeArmy({expectedRevision:revision,command:{kind,requestedCount}});
   if(code){assert.deepEqual([r.kind,r.code],['denied',code]);assert.equal((await p.game('commerce')).body.revision,revision)}else assert.equal(r.kind,'ok',JSON.stringify(r));
   return r.details;
  };
  await one.open();await advance(301);assert.equal(await one.enter(),200);
  let v=await view(one);assert.deepEqual([v.count,v.maximum,v.armyFilePresent,v.canHire,v.submissionAvailable],[0,20000,false,true,true]);
  assert.equal(await army(),undefined);await change(one,'fire-army',1,'ARMY_NONE');
  // One shop on the street: more than the title allows is cut to the maximum.
  let before=await shop(one);const first=await change(one,'hire-army',3000),after=await shop(one);
  assert.deepEqual([first.count,first.cost,first.soldiers],[3000,3000000,3000]);
  assert.deepEqual([after.money,after.time-Math.max(before.time,(await last()).nowSeconds-259200)],[before.money-3000000,2400]);
  assert.equal((await army()).bytes,'100,3000\n\n');
  assert.match((await last()).period.disk.live['log0.cgi'].bytes,/^\d+\t0\t100\t在軍營僱傭了 3000 名矮人士兵 @[\\￥]1,000\(合計[\\￥]3,000,000名\)\/消費時間40分\n/);
  // Two shops: each keeps its own soldiers and the other shop is untouched.
  await two.open();assert.equal(await two.enter(),200);const untouched=await shop(one);
  assert.equal((await change(two,'hire-army',99999)).soldiers,20000);assert.deepEqual(await shop(one),untouched);
  await change(two,'hire-army',1,'ARMY_CAPACITY');assert.equal((await army()).bytes,'100,3000,101,20000\n\n');
  assert.equal(await one.enter(),200);v=await view(one);assert.deepEqual([v.count,v.fireMaximum,v.canFire],[3000,3000,true]);
  assert.equal((await change(one,'fire-army',1000)).soldiers,2000);
  // Soldiers stay through a settlement and a restart; nobody else sees them.
  await advance(130000);await restart();assert.equal(await one.enter(),200);assert.equal((await view(one)).count,2000);
  assert.equal(await two.enter(),200);v=await view(two);assert.equal(v.count,20000);
  assert.equal((await change(two,'fire-army',20000)).soldiers,0);assert.equal((await army()).bytes,'100,2000\n\n');
  const {revision}=(await two.game('commerce')).body;
  assert.equal((await two.game('army/personnel',{expectedRevision:revision-1,command:{kind:'hire-army',requestedCount:1}})).status,409);
  for(const body of [{expectedRevision:revision,command:{kind:'rebel',requestedCount:1}},{expectedRevision:revision,command:{kind:'hire-army',requestedCount:0}},{expectedRevision:revision,command:{kind:'hire-army',requestedCount:1},shopId:100}])assert.equal((await two.game('army/personnel',body)).status,400);
  await two.visit();assert.equal((await two.game('army')).status,401);assert.equal((await two.game('army/personnel',{expectedRevision:revision,command:{kind:'hire-army',requestedCount:1}})).status,401);
  // One shop expires. The barracks still open and the next write drops its soldiers.
  assert.equal(await two.enter(),200);await change(two,'hire-army',1000);
  await advance(400000);assert.equal(await one.enter(),200);await change(one,'fire-army',1);await advance(400000);
  assert.deepEqual((await last()).shops.map(s=>s.id),[100]);assert.equal((await army()).bytes,'100,1999,101,1000\n\n');
  assert.equal(await one.enter(),200);assert.equal((await view(one)).count,1999);await change(one,'fire-army',1);assert.equal((await army()).bytes,'100,1998\n\n');
 });
});
