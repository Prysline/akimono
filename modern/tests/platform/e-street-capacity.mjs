/** A street holds up to fifty shops (MAX_USER); goods stay usable in one with
 * more than the twelve shops that the use rules once allowed. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {withStreet} from '../support/platform-street.mjs';

test('owners use goods in a street of thirteen shops',{timeout:300000},()=>withStreet(async({advance,player,saves})=>{
 const owners=Array.from({length:13},(_,i)=>player(i+1));
 for(const [i,p] of owners.entries()){
  // The platform allows twenty logins and registrations in a minute.
  if(i&&i%8===0)await advance(301);
  await p.open();
 }
 await advance(301);
 const shops=async()=>(await saves()).at(-1).shops;assert.equal((await shops()).length,13);
 const last=owners.at(-1);assert.equal(await last.enter(),200);
 const use=async(itemId,useId)=>{
  const c=await last.pages.commerce();assert.equal(c.kind,'ok');
  const offer=c.useOffers.find(o=>o.itemId===itemId&&o.useId===useId);assert.equal(offer?.canUse,true,offer?.reason);
  const before=await shops(),r=await last.pages.use({expectedRevision:c.revision,itemId,useId,requestedCount:1});assert.equal(r.kind,'ok',JSON.stringify(r));
  const after=await shops();assert.deepEqual(after.filter(s=>s.id!==c.shop.id),before.filter(s=>s.id!==c.shop.id));
  return after.find(s=>s.id===c.shop.id);
 };
 // #79/0 is the gift with its own request clock, #63/1 an ordinary use.
 const gifts=(await shops()).at(-1).item[78];
 assert.ok((await use(79,0)).item[78]<gifts);assert.equal((await use(63,1)).showcasecount,2);
}));
