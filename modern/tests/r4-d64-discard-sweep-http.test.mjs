/** Actual local commands with source discard and D58 sweep, not formal player acceptance. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {genuinePlayer} from './support/p3-genuine-v2-player.mjs';
test('D64 source discard clips count, returns wholesale, adds garbage and source log; sweep and both v2 generations',async t=>{
 const p=await genuinePlayer(t,{now:'896401',crossPeriod:true,marketCommerce:true});
 await p.use(79,0);
 const before=p.state.world,s=before.shops[0],i=8,count=s.item[i];
 assert.ok(count>0);
 assert.equal(p.state.discardOffers.find(x=>x.itemId===9).owned,count);
 for(const body of [{itemId:9,count:1,expectedRevision:before.revision-1},{itemId:9,count:1,shopId:2,expectedRevision:before.revision}]){
   const denied=await p.post('/api/discard',body);assert.equal(denied.ok,false);assert.deepEqual(p.state.world,before);
 }
 const r=await p.post('/api/discard',{itemId:9,count:99,expectedRevision:before.revision});
 assert.equal(r.ok,true,JSON.stringify(r.details));assert.equal(r.details.source,'r4-frozen-item-t-no-guild.v1');
 const after=p.state.world,n=after.shops[0];
 assert.equal(r.details.discardedCount,count);assert.equal(n.item[i],0);
 assert.equal(n.trush,s.trush+Math.trunc(10000*count/5));assert.equal(n.lastlogin,before.nowSeconds);
 assert.equal(n.time,s.time);assert.equal(n.money,s.money);
 assert.equal(after.market.wholesale[i],Math.min(3,before.market.wholesale[i]+count));
 assert.ok(after.market.sparseWrittenSlots.includes(i));
 const log=after.period.disk.live['log0.cgi'].bytes;
 assert.ok(log.startsWith([before.nowSeconds,0,1,r.details.originalMessage].join('\t')+'\n'));
 assert.equal(p.state.sweep.garbage,n.trush);
 assert.equal(p.state.discardOffers.some(x=>x.itemId===9),false);
 const first=await p.saveAndRestart(0);assert.deepEqual(first,after);
 await p.enoughTime(3600);
 const pre=p.state.world;
 const swept=await p.post('/api/sweep',{expectedRevision:pre.revision,requestedHours:1});
 assert.equal(swept.ok,true,JSON.stringify(swept.details));
 assert.equal(p.state.shop.trush,Math.max(0,pre.shops[0].trush-300000));
 assert.deepEqual(p.state.world.market,pre.market);
 assert.equal(p.state.world.period.disk.live['log0.cgi'].bytes,pre.period.disk.live['log0.cgi'].bytes);
 const second=await p.saveAndRestart(1);assert.equal(second.shops[0].trush,p.state.sweep.garbage);
});
