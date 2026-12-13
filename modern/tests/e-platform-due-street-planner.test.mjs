import test from 'node:test';
import assert from 'node:assert/strict';
import {createDueStreetPlanner} from '../src/platform/due-street-planner.mjs';
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const street=(id,worldId,state='active')=>Object.freeze({operatingStreetId:id,worldId,ruleModuleId:'standard-street',state,lifecycleRevision:1});
const a=street('street-a',A),b=street('street-b',B);
const schedule=(s,changes={})=>Object.freeze({worldId:s.worldId,ruleModuleId:s.ruleModuleId,worldRevision:7,generation:8,nextSourceCheckAtSeconds:301,nextSettlementAtSeconds:500,settledCount:0,lastSettledBoundarySeconds:null,state:'verified',...changes});
const setup=(rows=[a,b],readSchedule=s=>schedule(s),now=301)=>createDueStreetPlanner({readStreets:()=>rows,readSchedule,clock:()=>now});
test('E4.1 planner: supplied strict source deadline, not locally recomputed',()=>{
 assert.equal(setup([a],s=>schedule(s),300).plan().due.length,0);
 const p=setup([a],s=>schedule(s),301).plan();
 assert.equal(p.due.length,1);assert.equal(p.due[0].sourceCheckDue,true);
 assert.equal(p.due[0].settlementDeadlineReached,false);assert.equal(p.due[0].settledCount,0);
 assert.equal(p.due[0].expectedWorldRevision,7);assert.equal(p.due[0].expectedGeneration,8);
});
test('E4.1 planner: per street deadlines and revisions independent, chronological ordering',()=>{
 const p=setup([a,b],s=>s===a||s.operatingStreetId==='street-a'?schedule(s,{nextSourceCheckAtSeconds:400}):schedule(s,{worldRevision:15,generation:16,nextSourceCheckAtSeconds:301}),500).plan();
 assert.deepEqual(p.due.map(x=>[x.worldId,x.expectedWorldRevision,x.expectedGeneration]),[[B,15,16],[A,7,8]]);
 assert.equal(p.due[0].settlementDeadlineReached,true);
});
test('E4.1 planner: settlement deadline alone does not bypass source Turn gate',()=>{
 const p=setup([a],s=>schedule(s,{nextSourceCheckAtSeconds:600,nextSettlementAtSeconds:500}),500).plan();
 assert.deepEqual(p.due,[]);assert.equal(p.deferred[0].settlementDeadlineReached,true);
});
test('E4.1 planner: pending initialization and closed street are not read or scheduled',()=>{
 const p=setup([street('street-a',A,'initializing'),street('street-b',B,'closed')],()=>{throw Error('must not read')}).plan();
 assert.deepEqual(p.due,[]);assert.deepEqual(p.deferred,[]);assert.deepEqual(p.blocked,[]);
});
test('E4.1 planner: wrong world, unavailable or uncertain schedule blocked without stopping healthy street',()=>{
 for(const fault of [()=>schedule(a,{state:'uncertain'}),()=>schedule(b),()=>null,()=>{throw Error('private error')} ,()=>schedule(a,{nextSourceCheckAtSeconds:-1}),()=>schedule(a,{settledCount:1})]){
  const p=setup([a,b],s=>s.operatingStreetId==='street-a'?fault():schedule(s)).plan();
  assert.equal(p.blocked.length,1);assert.equal(p.blocked[0].operatingStreetId,'street-a');
  assert.equal(p.due.length,1);assert.equal(p.due[0].worldId,B);
  assert.ok(!JSON.stringify(p).includes('private error'));
 }
});
test('E4.1 planner: duplicate street/world or invalid clock rejects before schedule reads',()=>{
 let reads=0;const scheduleReader=s=>{reads++;return schedule(s)};
 for(const rows of [[a,a],[a,street('street-b',A)],[a,{...b,state:'wrong'}]]){
  assert.throws(()=>setup(rows,scheduleReader).plan(),{code:'STREET_CATALOG_INVALID'});
 }
 assert.throws(()=>setup([a],scheduleReader,NaN).plan(),{code:'PLATFORM_CLOCK_INVALID'});
 assert.equal(reads,0);
});
test('E4.1 planner: repeated plan has no completion counter or execution state',()=>{
 const x=setup([a,b]),first=x.plan(),again=x.plan();
 assert.deepEqual(first,again);assert.ok(Object.isFrozen(first.due)&&Object.isFrozen(first.due[0]));
 assert.equal(x.execute,undefined);assert.equal(first.due[0].settledCount,0);
 const advanced=setup([a],s=>schedule(s,{worldRevision:8,generation:9,nextSourceCheckAtSeconds:700,nextSettlementAtSeconds:900,settledCount:1,lastSettledBoundarySeconds:500}),600).plan();
 assert.equal(advanced.due.length,0);assert.equal(advanced.deferred[0].settledCount,1);
});
