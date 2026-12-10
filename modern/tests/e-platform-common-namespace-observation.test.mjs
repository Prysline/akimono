import test from 'node:test';
import assert from 'node:assert/strict';
import {createCommonNamespaceObservationReader} from '../src/platform/common-namespace-observation.mjs';
import {createSourceStreetIdentityReader} from '../src/platform/source-street-identity.mjs';
const a={operatingStreetId:'street-a',worldId:'11111111-1111-4111-8111-111111111111',scriptName:'/game/old_a/main.cgi'};
const b={operatingStreetId:'street-b',worldId:'22222222-2222-4222-8222-222222222222',scriptName:'/game/old_b/main.cgi'};
const active=({operatingStreetId,worldId},lifecycleRevision=1)=>({operatingStreetId,worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',state:'active',lifecycleRevision});
const select=x=>({operatingStreetId:x.operatingStreetId});
const ns='controlled-common';
const committed=(version=0,digest='a'.repeat(64))=>({namespace:ns,version,digest,box:{status:'absent'}});
const setup=(readCommitted,readActiveStreet=id=>active(id===a.operatingStreetId?a:b))=>{
 const identity=createSourceStreetIdentityReader({bindings:[a,b],otherDirs:[{...select(a),otherDir:['old_b','old_a']},{...select(b),otherDir:['old_a','old_b']}],readActiveStreet});
 return createCommonNamespaceObservationReader({configuration:{namespace:ns,readCommitted},readDirectoryIdentity:identity.readDirectoryIdentity});
};
test('E common namespace: same explicit D point across ordered street observations without exposing box or commit',()=>{
 let calls=0;
 const reader=setup(()=>{calls++;return {...committed(3),box:{status:'present',bytes:'private',mtime:10}}});
 const first=reader.read(select(a)),second=reader.read(select(b));
 assert.deepEqual(first.point,{namespace:ns,version:3,digest:'a'.repeat(64)});
 assert.deepEqual(first.point,second.point);assert.deepEqual(first.directory.otherDir,['old_b','old_a']);
 assert.deepEqual(second.directory.otherDir,['old_a','old_b']);
 assert.equal(first.directory.source.worldId,a.worldId);assert.equal(second.directory.source.worldId,b.worldId);
 assert.equal(first.committable,false);assert.equal(first.directory.committable,false);
 assert.ok(Object.isFrozen(first)&&Object.isFrozen(first.point));assert.ok(!JSON.stringify(first).includes('private'));
 assert.equal(calls,6);
 assert.throws(()=>reader.read({...select(a),namespace:'injected'}),{code:'INVALID_STREET_SELECTION'});
 assert.equal(calls,6);
});
test('E common namespace: wrong scope, missing or malformed point and async provider fail closed',()=>{
 const code='COMMON_NAMESPACE_OBSERVATION_CONFLICT';
 for(const row of [null,{}, {...committed(),namespace:'foreign'},committed(-1),committed(0,'bad'),{...committed(),extra:true},Promise.resolve(committed())])
  assert.throws(()=>setup(()=>row).read(select(a)),{code});
 for(const configuration of [null,{}, {namespace:'',readCommitted:()=>committed()},{namespace:'x'.repeat(129),readCommitted:()=>committed()},{namespace:ns,readCommitted:()=>committed(),advance:()=>true}])
  assert.throws(()=>createCommonNamespaceObservationReader({configuration,readDirectoryIdentity:()=>{}}),{code:'INVALID_COMMON_NAMESPACE_CONFIGURATION'});
 const error=new Error('D recovery required');assert.throws(()=>setup(()=>{throw error}).read(select(a)),e=>e===error);
});
test('E common namespace: version or digest drift fails entire observation without retry',()=>{
 for(const changed of [committed(1),committed(0,'b'.repeat(64))]){
  let calls=0;const reader=setup(()=>++calls===1?committed():changed);
  assert.throws(()=>reader.read(select(a)),{code:'COMMON_NAMESPACE_OBSERVATION_CONFLICT'});assert.equal(calls,2);
 }
});
test('E common namespace: directory drift between independently stable reads is rejected',()=>{
 let peerReads=0,calls=0;
 const reader=setup(()=>{calls++;return committed()},id=>id===a.operatingStreetId?active(a):active(b,++peerReads<=2?1:2));
 assert.throws(()=>reader.read(select(a)),{code:'COMMON_NAMESPACE_OBSERVATION_CONFLICT'});
 assert.equal(peerReads,4);assert.equal(calls,2);
});


test('E common namespace: a D publication or recovery fence during the final directory confirmation cannot pass',()=>{
 for(const change of [committed(1),committed(0,'b'.repeat(64)),new Error('D recovery required')]){
  let peerReads=0,calls=0,changed=false;
  const reader=setup(()=>{calls++;if(!changed)return committed();if(change instanceof Error)throw change;return change},id=>{
   if(id===b.operatingStreetId&&++peerReads===4)changed=true;
   return active(id===a.operatingStreetId?a:b);
  });
  if(change instanceof Error)assert.throws(()=>reader.read(select(a)),e=>e===change);
  else assert.throws(()=>reader.read(select(a)),{code:'COMMON_NAMESPACE_OBSERVATION_CONFLICT'});
  assert.equal(peerReads,4);assert.equal(calls,3);
 }
});

test('E common namespace: selection is fixed before invoking the trusted D port',()=>{
 const input=select(a);let calls=0;
 const reader=setup(()=>{if(++calls===1)input.operatingStreetId=b.operatingStreetId;return committed()});
 const observed=reader.read(input);
 assert.equal(input.operatingStreetId,b.operatingStreetId);
 assert.equal(observed.directory.source.operatingStreetId,a.operatingStreetId);
 assert.deepEqual(observed.directory.otherDir,['old_b','old_a']);assert.equal(calls,3);
 assert.equal(reader.read(input).directory.source.operatingStreetId,b.operatingStreetId);
 assert.equal(calls,6);
});
