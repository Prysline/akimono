import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
import {createPeriodMemoryWorld} from '../src/game-core-contract.mjs';
import {createStableOwnerSessions} from '../src/r4-stable-owner-sessions.mjs';
import {createOwnerScopePreflight} from '../src/platform/owner-scope.mjs';

const read=p=>normalizeLocalSourceText(readFileSync(new URL(p,import.meta.url),'utf8'));
const source={configSource:read('../../_config.cgi'),readSource:read('./original-perl/inc-func.cgi'),loginSource:read('./original-perl/pinned-login.cgi')};
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const master=Object.freeze({});
const makeStreet=(id,worldId)=>({operatingStreetId:id,settingsVersionId:'standard-street-source-v1',ruleModuleId:'standard-street',worldId,state:'active',lifecycleRevision:1});
const makeBinding=(id,worldId,shopId=100)=>({accountId:'account-a',operatingStreetId:id,worldId,shopId,bindingRevision:1});
// D session implementation is real. Its login verifier and master/activation
// readers below are isolated fixtures, not production authority or persistence.
async function fixture(){
 const streets=new Map([['street-a',makeStreet('street-a',A)],['street-b',makeStreet('street-b',B)]]);
 const bindings=new Map([['street-a',makeBinding('street-a',A)],['street-b',makeBinding('street-b',B)]]);
 const worlds=new Map(),ports=new Map(),tokens=new Map();let now=50000;
 for(const [id,st] of streets){
  const w={...createPeriodMemoryWorld({worldId:st.worldId,streetId:'standard-street',nowSeconds:100000,period:{}}),revision:7,
   shops:[{id:100,name:'owner',status:1},{id:101,name:'other',status:1}]};
  worlds.set(id,w);
  const sessions=createStableOwnerSessions({...source,readWorld:()=>worlds.get(id),clock:()=>now,
   readSessionToken:r=>r.cookie,
   authenticateOwner:({request,world})=>request.testLogin===master?{worldId:world.worldId,streetId:world.streetId,shopId:request.shopId,ownerName:request.shopId===100?'owner':'other',revision:world.revision}:null});
  tokens.set(id,(await sessions.issue({testLogin:master,shopId:100})).token);
  ports.set(id,{readWorld:()=>worlds.get(id),sessions});
 }
 const deps={
  readActiveStreet:id=>streets.get(id),
  readAuthenticatedBinding:({request,operatingStreetId})=>request.master===master?bindings.get(operatingStreetId):null,
  readWorldPort:st=>ports.get(st.operatingStreetId)
 };
 const request=(id='street-a')=>({master,cookie:tokens.get(id)});
 const resolve=(id='street-a',req=request(id),overrides={})=>createOwnerScopePreflight({...deps,...overrides}).resolve({request:req,selection:{operatingStreetId:id}});
 return {streets,bindings,worlds,ports,tokens,deps,request,resolve,expire(){now+=3601}};
}
test('E3.1 scope candidate: same master fixture and numeric shop ID in two worlds stay distinct',async()=>{
 const f=await fixture(),a=f.resolve(),b=f.resolve('street-b');
 assert.equal(a.accountId,b.accountId);assert.equal(a.shopId,b.shopId);
 assert.notEqual(a.worldId,b.worldId);assert.notEqual(a.operatingStreetId,b.operatingStreetId);
 assert.equal(a.worldRevision,7);assert.ok(Object.isFrozen(a));
 assert.deepEqual(Object.keys(a).sort(),['accountId','operatingStreetId','worldId','ruleModuleId','shopId','worldRevision','lifecycleRevision','bindingRevision'].sort());
});
test('E3.1 scope candidate: user selection cannot provide identity, IDs, or filesystem path',async()=>{
 const f=await fixture(),gate=createOwnerScopePreflight(f.deps);
 for(const selection of [{operatingStreetId:'street-a',accountId:'account-a'},{operatingStreetId:'street-a',shopId:100},{operatingStreetId:'street-a',worldId:A},{operatingStreetId:'../x'},{operatingStreetId:'street-a',path:'/tmp/x'}]){
  assert.throws(()=>gate.resolve({request:f.request(),selection}),{code:'INVALID_STREET_SELECTION'});
 }
});
test('E3.1 scope candidate: D session alone cannot supply master identity and vice versa',async()=>{
 const f=await fixture();
 assert.throws(()=>f.resolve('street-a',{cookie:f.tokens.get('street-a'),accountId:'account-a'}),{code:'PLATFORM_BINDING_DENIED'});
 assert.throws(()=>f.resolve('street-a',{master}),{code:'D_OWNER_SESSION_DENIED'});
 assert.throws(()=>f.resolve('street-b',f.request('street-a')),{code:'D_OWNER_SESSION_DENIED'});
 f.expire();assert.throws(()=>f.resolve(),{code:'D_OWNER_SESSION_DENIED'});
});
test('E3.1 scope candidate: pending, verified initialization only, closed and unknown streets denied',async()=>{
 const f=await fixture();
 for(const state of ['pending','initialization-verified','closed','unknown']){
  f.streets.set('street-a',{...makeStreet('street-a',A),state});
  assert.throws(()=>f.resolve(),{code:'STREET_NOT_ACTIVE'});
 }
 f.streets.delete('street-a');assert.throws(()=>f.resolve(),{code:'STREET_NOT_ACTIVE'});
});
test('E3.1 scope candidate: wrong world association, wrong shop and legacy ID1 denied',async()=>{
 const f=await fixture();
 f.bindings.set('street-a',makeBinding('street-a',B));
 assert.throws(()=>f.resolve(),{code:'PLATFORM_BINDING_DENIED'});
 f.bindings.set('street-a',makeBinding('street-a',A,101));
 assert.throws(()=>f.resolve(),{code:'D_OWNER_SCOPE_MISMATCH'});
 f.bindings.set('street-a',makeBinding('street-a',A,1));
 assert.throws(()=>f.resolve(),{code:'PLATFORM_BINDING_DENIED'});
});
test('E3.1 scope candidate: unbranded session port and wrong routed world denied',async()=>{
 const f=await fixture();
 assert.throws(()=>f.resolve('street-a',f.request(),{readWorldPort:()=>({readWorld:()=>f.worlds.get('street-a'),sessions:{resolveAuthenticatedActor:()=>({})}})}),{code:'D_SCOPE_UNAVAILABLE'});
 assert.throws(()=>f.resolve('street-a',f.request(),{readWorldPort:()=>f.ports.get('street-b')}),{code:'D_WORLD_SCOPE_MISMATCH'});
});
test('E3.1 scope candidate: same-name replacement does not inherit prior shop session',async()=>{
 const f=await fixture(),w=f.worlds.get('street-a');
 f.worlds.set('street-a',{...w,revision:8,shops:[{id:102,name:'owner',status:1}]});
 assert.throws(()=>f.resolve(),{code:'D_OWNER_SESSION_DENIED'});
});
test('E3.1 scope candidate: binding or lifecycle changed during read cannot produce stale preflight',async()=>{
 const f=await fixture();let n=0;
 assert.throws(()=>f.resolve('street-a',f.request(),{readAuthenticatedBinding:()=>({...makeBinding('street-a',A),bindingRevision:++n})}),{code:'PLATFORM_SCOPE_CHANGED'});
 n=0;
 assert.throws(()=>f.resolve('street-a',f.request(),{readActiveStreet:()=>({...makeStreet('street-a',A),lifecycleRevision:++n})}),{code:'PLATFORM_SCOPE_CHANGED'});
});
test('E3.1 scope candidate: same revision different world bytes rejected before preflight return',async()=>{
 const f=await fixture(),port=f.ports.get('street-a');let n=0;
 assert.throws(()=>f.resolve('street-a',f.request(),{readWorldPort:()=>({...port,readWorld:()=>{const w=f.worlds.get('street-a');return ++n===1?w:{...w,nowSeconds:w.nowSeconds+1}}})}),{code:'PLATFORM_SCOPE_CHANGED'});
});
test('E3.1 scope candidate: async master or lifecycle reader cannot be treated as authority',async()=>{
 const f=await fixture();
 assert.throws(()=>f.resolve('street-a',f.request(),{readAuthenticatedBinding:async()=>makeBinding('street-a',A)}),{code:'PLATFORM_BINDING_DENIED'});
 assert.throws(()=>f.resolve('street-a',f.request(),{readActiveStreet:async()=>makeStreet('street-a',A)}),{code:'STREET_NOT_ACTIVE'});
});
