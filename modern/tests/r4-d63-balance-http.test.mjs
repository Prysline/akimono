import test from 'node:test';
import assert from 'node:assert/strict';
import {genuinePlayer} from './support/p3-genuine-v2-player.mjs';
test('D63 original balance read view follows existing local command state and two disk generations',async t=>{
 const p=await genuinePlayer(t,{now:'896401',crossPeriod:true,marketCommerce:true});
 const b=()=>structuredClone(p.state.balance);
 assert.equal(b().source,'r4-frozen-inc-info-independent.v1');
 assert.equal(b().shelfMaintenance,0);assert.equal(b().foundedLabel,'00秒');
 const initial=b();const first=await p.saveAndRestart(0);assert.deepEqual(b(),initial);
 await p.tick(1);
 assert.equal(b().foundedSeconds,60);assert.equal(b().foundedLabel,'1分');
 assert.equal(b().accruedMaintenance,Math.trunc(p.state.shop.costtoday));
 const after=b(),world=p.state.world;
 const rejected=await p.post('/api/discard',{expectedRevision:first.revision,itemId:63,count:1});
 assert.equal(rejected.ok,false);assert.deepEqual(p.state.world,world);assert.deepEqual(b(),after);
 await p.saveAndRestart(1);assert.deepEqual(b(),after);
});
