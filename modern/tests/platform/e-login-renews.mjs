/** A login counts as activity (chosen by the user on 2026-12-25): an owner who
 * only logs in keeps the shop, one who stays away for a week loses it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {withStreet} from '../support/platform-street.mjs';

const day=86400;
for(const alone of [true,false])test(alone?'a lone owner who only logs in keeps the shop':'of two owners only the absent one loses the shop',{timeout:300000},()=>withStreet(async({advance,player,saves,restart})=>{
 const one=player(1),two=player(2),last=async()=>(await saves()).at(-1),row=async id=>(await last()).shops.find(s=>s.id===id);
 await one.open();if(!alone)await two.open();
 await advance(301);assert.equal(await one.enter(),200);if(!alone)assert.equal(await two.enter(),200);
 for(let days=0;days<12;days+=3){
  for(let i=0;i<3;i++)await advance(day);
  const before=await last();assert.equal(await one.enter(),200);const after=await last(),mine=s=>s.id===100;
  // Only the time of the visit is saved: no money, goods or street change.
  assert.equal(after.revision,before.revision+1);assert.ok(after.shops.find(mine).lastlogin>before.shops.find(mine).lastlogin);
  assert.deepEqual(after.shops.map(s=>mine(s)?{...s,lastlogin:0}:s),before.shops.map(s=>mine(s)?{...s,lastlogin:0}:s));
  assert.deepEqual([after.market,after.period.town,after.nowSeconds],[before.market,before.period.town,before.nowSeconds]);
 }
 assert.deepEqual((await last()).shops.map(s=>s.id),[100]);
 await restart();assert.equal(await one.enter(),200);assert.equal((await row(100)).status,1);
 // Away for more than a week: the shop still closes, as in the original.
 for(let i=0;i<10&&(await last()).shops.length;i++)await advance(day);
 assert.deepEqual((await last()).shops,[]);
}));
