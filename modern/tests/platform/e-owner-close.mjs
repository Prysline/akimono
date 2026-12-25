/** Owners close their own shops over the real platform: three shops, two, one
 * and an empty street, with settlements, restarts and a new registration. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {withStreet} from '../support/platform-street.mjs';

test('owners close their own shops until the street is empty',{timeout:600000},()=>withStreet(async({advance,player,saves,restart})=>{
 const [one,two,three]=[1,2,3].map(n=>player(n)),last=async()=>(await saves()).at(-1),names=async()=>(await last()).shops.map(s=>s.name).sort();
 const revision=async p=>(await p.game('commerce')).body.revision;
 const close=async(p,value='closeshop')=>p.pages.profile({expectedRevision:await revision(p),mode:'close',value});
 const state=async p=>{await p.visit();const r=await p.binding();return (r.streets??r).find(s=>s.operatingStreetId==='street-a').registrationState};
 const archive=async()=>(await last()).period.disk.live['log/delete.cgi'].bytes,log=async()=>(await last()).period.disk.live['log0.cgi'].bytes;
 for(const p of [one,two,three])await p.open();
 await advance(301);for(const p of [one,two,three])assert.equal(await p.enter(),200);
 // The word must be typed; anything else changes nothing.
 const before=await last();
 for(const value of ['','close','restart','closeshop '])assert.deepEqual([(await close(three,value)).code,(await last()).revision],['PROFILE_CLOSE_CONFIRMATION',before.revision]);
 assert.equal((await three.game('profile',{expectedRevision:before.revision,mode:'close',value:'closeshop',shopId:100})).status,400);
 assert.equal((await three.pages.profile({expectedRevision:before.revision-1,mode:'close',value:'closeshop'})).kind,'denied');
 // Three shops: time stands still and the others keep every byte of theirs.
 const gone=await close(three);assert.equal(gone.kind,'ok',JSON.stringify(gone));assert.deepEqual(gone.details,{shopId:102,mode:'close',moneySpent:0});
 const after=await last();assert.equal(after.revision,before.revision+1);assert.equal(after.nowSeconds,before.nowSeconds);
 assert.deepEqual(after.shops,before.shops.filter(s=>s.id!==102));assert.deepEqual(after.market,before.market);
 assert.match(await archive(),/自行關店\n(?:[^\n]*,)?102,/);assert.match(await log(),/^\d+\t1\t0\t第三小店將店鋪關閉了。\n/);
 assert.equal(after.period.disk.live['play.cgi'].bytes.split('\n')[1].split(',')[2],before.shops.find(s=>s.id===102).remoteaddr);
 assert.equal((await three.game('commerce')).status>=400,true);assert.equal(await state(three),'closed');assert.equal(await state(one),'committed');
 // The original keeps the last address out until somebody else has registered;
 // here the owner may start again at once, on the same street and address.
 const back=await three.register();assert.equal(back.body.state,'committed',JSON.stringify(back.body));assert.equal(back.body.receipt.shopId,103);
 await advance(301);assert.equal(await three.enter(),200);assert.equal((await close(three)).kind,'ok');
 await advance(301);await restart();for(const p of [one,two])assert.equal(await p.enter(),200);assert.equal(await state(three),'closed');
 // Two shops, a moment after a Turn: the street catches up, then one is left.
 assert.equal((await two.pages.profile({expectedRevision:await revision(two),mode:'comment',value:'再見'})).kind,'ok');
 const pair=await last(),left=await close(two);assert.equal(left.kind,'ok',JSON.stringify(left));
 const alone=await last();assert.deepEqual(await names(),['第一店主']);assert.ok(alone.nowSeconds>=pair.nowSeconds&&alone.revision-pair.revision<=2);
 for(const f of Object.values(alone.period.disk.live))assert.ok(f.mtime<=alone.nowSeconds);assert.match(await archive(),/自行關店[^]*自行關店/);assert.equal(await state(two),'closed');
 // The remaining owner plays on, through a restart and a settlement.
 const still=await one.pages.profile({expectedRevision:await revision(one),mode:'comment',value:'還在'});assert.equal(still.kind,'ok',JSON.stringify([still,await one.game('commerce')]).slice(0,300));
 await restart();assert.equal(await one.enter(),200);for(let i=0;i<5;i++)await advance(9*3600);assert.equal(await one.enter(),200);assert.ok((await last()).period.settledCount>=1);
 // The last shop may close as well; the empty street is saved and reopened.
 const only=await close(one);assert.equal(only.kind,'ok',JSON.stringify(only));assert.deepEqual(await names(),[]);assert.equal(await state(one),'closed');
 await restart();assert.deepEqual(await names(),[]);
 await three.enter();assert.equal((await three.register()).body.state,'committed');assert.deepEqual((await last()).shops.map(s=>s.id),[104]);
 await advance(301);assert.equal(await three.enter(),200);assert.equal(await state(three),'committed');
}));
