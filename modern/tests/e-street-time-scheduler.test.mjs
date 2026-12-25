import test from 'node:test';
import assert from 'node:assert/strict';
import {createStreetTimeScheduler} from '../src/platform/street-time-scheduler.mjs';

const operator={},turn=()=>new Promise(done=>setImmediate(done));
function harness(steps){
 let now=1000000,timer=null;const calls=[],reports=[];
 const scheduler=createStreetTimeScheduler({operator,clock:()=>now,report:x=>reports.push(x),
  setTimer:(fn,wait)=>(timer={fn,wait}),clearTimer:t=>{if(timer===t)timer=null},
  operate:async(route,context,body)=>{assert.equal(context,operator);calls.push(body?[route,body.operatingStreetId,body.expectedRevision,body.expectedGeneration]:[route]);return steps(route,body,now)}});
 return {calls,reports,scheduler,wait:()=>timer?.wait,armed:()=>timer!==null,
  async fire(){const t=timer;timer=null;now+=t.wait;t.fn();for(let i=0;i<20&&!timer;i++)await turn()}};
}
const row=(id,next)=>({operatingStreetId:id,expectedWorldRevision:7,expectedGeneration:8,nextSourceCheckAtSeconds:next});
const plan=(due,deferred=[],blocked=[])=>({due,deferred,blocked});

test('due streets are submitted in order with their observed revision, then it sleeps until the next deadline',async()=>{
 let due=true;
 const h=harness(route=>route==='due'?(due?plan([row('street-a',1),row('street-b',1)]):plan([],[row('street-a',1011)])):{ok:true,code:'SOURCE_TURN_COMMITTED'});
 assert.equal(h.wait(),0);await h.fire();
 assert.deepEqual(h.calls,[['due'],['source-time','street-a',7,8],['source-time','street-b',7,8]]);
 assert.deepEqual(h.reports.map(r=>[r.operatingStreetId,r.ok]),[['street-a',true],['street-b',true]]);
 assert.equal(h.wait(),1000);due=false;await h.fire();
 assert.equal(h.wait(),10000);
});
test('one refused or failing street is told once, retried later and never stops the others',async()=>{
 const h=harness((route,body)=>{
  if(route==='due')return plan([row('street-a',1),row('street-b',1),row('street-c',1)]);
  if(body.operatingStreetId==='street-a')return {ok:false,code:'SOURCE_TIME_SCOPE_UNREVIEWED'};
  if(body.operatingStreetId==='street-b')throw Object.assign(Error('x'),{code:'STREET_LEASE_BUSY'});
  return {ok:true,code:'SOURCE_TURN_COMMITTED'};
 });
 const submitted=id=>h.calls.filter(c=>c[1]===id).length;
 await h.fire();await h.fire();await h.fire();
 assert.deepEqual([submitted('street-a'),submitted('street-b'),submitted('street-c')],[1,1,3]);
 for(let i=0;i<60;i++)await h.fire();
 assert.equal(submitted('street-a'),2);
 assert.deepEqual(h.reports.filter(r=>!r.ok).map(r=>r.code),['SOURCE_TIME_SCOPE_UNREVIEWED','STREET_LEASE_BUSY']);
});
test('lost races stay quiet, a failed plan is retried and close waits for the running submission',async()=>{
 let release,mode='fail';
 const h=harness(route=>{
  if(mode==='fail')throw Object.assign(Error('x'),{code:'PLATFORM_CLOCK_INVALID'});
  if(route==='due')return plan([row('street-a',1),row('street-b',1)]);
  return mode==='race'?{ok:false,code:'REVISION_CONFLICT'}:new Promise(done=>{release=()=>done({ok:true,code:'SOURCE_TURN_COMMITTED'})});
 });
 await h.fire();assert.equal(h.wait(),30000);
 mode='race';await h.fire();assert.equal(h.reports.length,1);assert.equal(h.wait(),1000);
 mode='hold';await h.fire();
 let closed=false;const closing=h.scheduler.close().then(()=>{closed=true});
 await turn();assert.equal(closed,false);release();await closing;
 assert.equal(h.calls.at(-1)[1],'street-a');assert.equal(h.armed(),false);
});
test('a street without a shop waits quietly and is not asked every second',async()=>{
 const h=harness(route=>route==='due'?plan([row('street-a',1)]):{ok:false,code:'SOURCE_STREET_VACANT'});
 for(let i=0;i<60;i++)await h.fire();
 assert.deepEqual(h.reports,[]);assert.equal(h.wait(),30000);
 assert.ok(h.calls.filter(c=>c[0]==='source-time').length<=31);
});
