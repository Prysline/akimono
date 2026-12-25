/** The town picture over the real platform, for owners and visitors. The
 * picture itself is compared with Perl in r4-town-scenery-source. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {withStreet} from '../support/platform-street.mjs';

test('owners and visitors see the town',{timeout:120000},()=>withStreet(async({advance,player,saves})=>{
 const one=player(1),two=player(2);
 await one.open();await advance(301);assert.equal(await one.enter(),200);
 let v=await one.pages.scenery();assert.equal(v.kind,'ok');assert.deepEqual([v.road,v.places.length,v.places[2]],[1,10,['mapsignrequest.png','mapshop.png']]);assert.deepEqual(v.activeShops,['第一小店']);
 // Every hour of the four shows other people, in the words of the page.
 const heard=new Set();
 for(let hour=0;hour<4;hour++){for(const b of v.bubbles)heard.add(b.slot+b.character);await advance(3600);assert.equal(await one.enter(),200);v=await one.pages.scenery();assert.equal(v.kind,'ok')}
 assert.ok(['0e1','4e2','7b2','7b1','4c2','6c1'].every(k=>heard.has(k)),[...heard].join());
 // Nobody has signed in for ten minutes: the picture stays, the names go.
 await two.open();await advance(700);await two.visit();
 v=await two.pages.scenery({guest:true});assert.equal(v.kind,'ok');assert.deepEqual(v.activeShops,[]);
 assert.equal((await two.game('scenery')).status,401);assert.equal((await one.game('scenery/public')).status,401);
 // Looking changes nothing.
 const saved=(await saves()).map(s=>s.revision);await two.pages.scenery({guest:true});assert.deepEqual((await saves()).map(s=>s.revision),saved);
}));
