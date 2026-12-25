/** Rebellions and the lord over the real platform: one owner rises, the other
 * joins or helps the lord, the winner governs, and time always goes on. */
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

test('a rebellion crowns a lord who then governs',{timeout:300000},()=>{
 assert.equal(raised,1);
 return withStreet(async({advance,player,saves,restart})=>{
  const one=player(1),two=player(2),last=async()=>(await saves()).at(-1),period=async()=>(await last()).period;
  const log=async()=>(await period()).disk.live['log0.cgi'].bytes;
  const post=async(p,path,command,code)=>{
   const {revision}=(await p.game('commerce')).body,call={'army/personnel':'changeArmy','army/conflict':'changeConflict','lord/command':'govern'}[path],r=await p.pages[call]({expectedRevision:revision,command});
   if(code){assert.deepEqual([r.kind,r.code],['denied',code]);assert.equal((await p.game('commerce')).body.revision,revision)}else assert.equal(r.kind,'ok',JSON.stringify(r));
   return r.details;
  };
  const hire=(p,n)=>post(p,'army/personnel',{kind:'hire-army',requestedCount:n}),rebel='rebel';
  const rise=(p,code)=>post(p,'army/conflict',{kind:'start-rebellion',confirmation:rebel},code),join=(p,code)=>post(p,'army/conflict',{kind:'join-rebellion',confirmation:rebel},code),
   help=(p,code)=>post(p,'army/conflict',{kind:'dispatch-guard'},code),govern=(p,command,code)=>post(p,'lord/command',command,code);
  const conflict=async p=>{const v=await p.pages.army();assert.equal(v.kind,'ok');return v.conflict};
  await one.open();await two.open();await advance(301);assert.equal(await one.enter(),200);assert.equal(await two.enter(),200);
  // The first settlement gives the town its population: it must survive.
  await advance(130000);assert.equal(await one.enter(),200);assert.equal(await two.enter(),200);
  const people=(await period()).town.people;assert.ok(people>0);
  assert.deepEqual(await conflict(one),{start:null,side:null});await rise(one,'REBELLION_UNAVAILABLE');
  await hire(one,2000);assert.deepEqual(await conflict(one),{start:'soldiers',side:null});await rise(one,'REBELLION_SOLDIERS');
  await join(one,'REBELLION_UNAVAILABLE');await govern(one,{kind:'lord-tax-reset'},'LORD_LEADER');assert.equal((await one.game('lord/office')).body.code,'LORD_LEADER');
  await hire(one,15000);await hire(two,3000);
  // The wrong word is not a rebellion.
  const {revision}=(await one.game('commerce')).body;
  assert.equal((await one.game('army/conflict',{expectedRevision:revision,command:{kind:'start-rebellion',confirmation:'yes'}})).status,400);
  const before=await last();await rise(one);let now=await last();assert.equal(now.period.town.people,before.period.town.people);
  assert.ok(now.period.eventState.rebel>before.nowSeconds+259200);assert.match(await log(),/^\d+\t2\t0\t矮人士兵武裝起義。叛亂開始了！在第一小店的指揮下\n/);
  assert.equal(now.period.disk.streetLocalFiles['army.cgi'].bytes,'100,17000,101,3000\n100\n');
  // Everything a street does goes on during a rebellion.
  assert.deepEqual(await conflict(one),{start:null,side:null});assert.deepEqual(await conflict(two),{start:null,side:'ready'});
  assert.equal((await two.game('army')).body.unitPrice,1500);assert.equal((await two.game('scenery')).body.palace.asset,'consul2.png');
  assert.equal((await two.pages.scenery()).palace,'consul2.png');let lord=await two.pages.lord();assert.equal(lord.kind,'ok');assert.equal(lord.military.rebelLeader.name,'第一店主');assert.equal(lord.military.rebel.count,17000);
  await two.visit();assert.equal((await two.game('lord/public')).body.military.status,'反乱');assert.equal(await two.enter(),200);
  await help(two);now=await last();assert.equal(now.period.town.robina,before.period.town.robina+3000);assert.match(await log(),/^\d+\t3\t0\t第二小店 站在領主一邊並派出義勇軍。\n/);
  await help(two,'REBELLION_UNAVAILABLE');
  await restart();assert.equal(await one.enter(),200);
  for(let i=0;i<40&&(await period()).eventState.rebel;i++)await advance(3600);
  now=await last();assert.equal(now.period.eventState.rebel,undefined);assert.equal(now.period.town.leader,100,JSON.stringify(now.period.town));
  // The lord governs.
  assert.equal(await one.enter(),200);assert.equal(await two.enter(),200);await govern(two,{kind:'lord-tax-reset'},'LORD_LEADER');
  lord=await one.pages.lord();assert.equal(lord.kind,'ok');assert.equal(lord.leader.name,'第一店主');assert.equal(lord.officeAvailable,true);assert.equal((await two.game('lord')).body.officeAvailable,false);
  await govern(one,{kind:'lord-inside',taxrate:'41',devem:'1',safem:'1'},'LORD_RATE');await govern(one,{kind:'lord-inside',taxrate:'20',devem:'10000001',safem:'1'},'LORD_BUDGET');
  assert.equal((await govern(one,{kind:'lord-inside',taxrate:'20',devem:'5000000',safem:'4000000'})).taxRate,20);
  assert.match(await log(),/^\d+\t2\t0\t領主第一店主已經將稅率提高為20%了。\n/);
  now=await last();assert.deepEqual([now.period.town.devem,now.period.town.safem],[5000000,4000000]);
  const balance=async p=>(await p.game('commerce')).body.balance;assert.equal((await balance(two)).baseTaxRate,20);
  await govern(one,{kind:'lord-tax-side',targetShopId:101,mode:'double'});assert.equal((await balance(two)).baseTaxRate,40);assert.equal((await balance(two)).taxModeLabel,'（倍稅）');
  // The original forgets to translate this sentence and to fill in the names.
  assert.match(await log(),/^\d+\t2\t0\t領主第一店主已將第二小店的稅率加倍。\n/);
  await govern(one,{kind:'lord-tax-side',targetShopId:101,mode:'free'});assert.equal((await balance(two)).baseTaxRate,0);assert.match(await log(),/^\d+\t2\t0\t領主第一店主已免除第二小店的稅金。\n/);
  await govern(one,{kind:'lord-tax-side',targetShopId:999,mode:'free'},'LORD_TARGET');
  await govern(one,{kind:'lord-tax-reset'});assert.equal((await balance(two)).baseTaxRate,20);
  assert.equal(Object.hasOwn((await period()).town,'people'),true);
  const office=await one.pages.lordOffice();assert.equal(office.kind,'ok');assert.equal(office.taxRate,20);assert.deepEqual(office.targetShops.map(s=>s.shopName).sort(),['第一小店','第二小店'].sort());
  const town=(await period()).town;
  if(office.canHire){await govern(one,{kind:'lord-outside',cnt1:0,cnt2:10});assert.equal((await period()).town.army,town.army+10);assert.equal((await period()).town.money,town.money-12000);
   await govern(one,{kind:'lord-outdel',cnt1:0,cnt2:10});await govern(one,{kind:'lord-outside',cnt1:0,cnt2:0},'LORD_QUANTITY')}
  else await govern(one,{kind:'lord-outside',cnt1:0,cnt2:10},'LORD_FUNDS');
  await govern(one,{kind:'lord-expose',targetShopId:101},office.canExpose?'LORD_RANK':'LORD_'+office.exposeReason.toUpperCase());
  await rise(one,'REBELLION_UNAVAILABLE');
  // The tax survives a settlement and a restart.
  await advance(130000);await restart();assert.equal(await two.enter(),200);assert.equal((await balance(two)).baseTaxRate,20);assert.equal((await period()).town.leader,100);
  // The lord closes the shop: the last owner still plays and time goes on.
  assert.equal(await one.enter(),200);const at=(await one.game('commerce')).body.revision;
  assert.equal((await one.game('profile',{expectedRevision:at,mode:'close',value:'closeshop'})).status,200);
  assert.equal(await two.enter(),200);assert.equal((await two.game('scenery')).status,200);assert.equal((await two.game('lord')).body.leader.kind,'npc');
  await advance(130000);assert.equal(await two.enter(),200);assert.equal((await two.game('commerce')).status,200);
 });
});
