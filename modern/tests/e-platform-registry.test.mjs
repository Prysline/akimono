import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlatformRegistry} from '../src/platform/registry.mjs';

const admin = Object.freeze({});
const setup = () => createPlatformRegistry({authorizeAdministrator: context => context === admin});
const a = Object.freeze({operatingStreetId:'street-a',settingsVersionId:'standard-street-source-v1',worldId:'11111111-1111-4111-8111-111111111111'});
const b = Object.freeze({...a,operatingStreetId:'street-b',worldId:'22222222-2222-4222-8222-222222222222'});
const binding = Object.freeze({accountId:'account-a',operatingStreetId:a.operatingStreetId,worldId:a.worldId,shopId:100});
const denied = (fn,code) => assert.throws(fn,{code});

test('E1 platform unit: fixed source descriptor is immutable and only the fixed versions are present',()=>{
 const r=setup(),v=r.getSettingsVersion(a.settingsVersionId);
 assert.equal(v.ruleModuleId,'standard-street');
 assert.equal(v.contentPins['custom/inc-item-data.cgi'],'7a18185e98b32aee82ca1ce30d6f3c395157dbcb');
 assert.equal(v.initialResources,'delegated-to-source-game-core');
 assert.equal(v.settlement,'delegated-to-source-game-core');
 assert.equal(r.getSettingsVersion('unknown'),null);
 assert.deepEqual(r.listSettingsVersions(),[v,r.getSettingsVersion('uron-street-source-v1'),r.getSettingsVersion('watlas-street-source-v1')]);
 assert.throws(()=>{v.contentPins['custom/inc-item-data.cgi']='wrong'},TypeError);
 assert.throws(()=>{r.listSettingsVersions().push(v)},TypeError);
});
test('E1 platform unit: no default admin and no client-role authorization',()=>{
 assert.throws(()=>createPlatformRegistry(),TypeError);
 const r=setup();
 for(const context of [undefined,{}, {role:'admin'}, {isAdmin:true}]){
  denied(()=>r.reserveStreet(context,a),'PLATFORM_ADMIN_REQUIRED');
  denied(()=>r.listStreets(context),'PLATFORM_ADMIN_REQUIRED');
  denied(()=>r.beginInitialization(context,a.operatingStreetId),'PLATFORM_ADMIN_REQUIRED');
  denied(()=>r.checkActiveBindingCandidates(context,[]),'PLATFORM_ADMIN_REQUIRED');
 }
 assert.deepEqual(r.listStreets(admin),[]);
 const asyncGate=createPlatformRegistry({authorizeAdministrator:async()=>true});
 denied(()=>asyncGate.reserveStreet(admin,a),'PLATFORM_ADMIN_REQUIRED');
});
test('E1 platform unit: two street instances share a version, not world identity',()=>{
 const r=setup(),first=r.reserveStreet(admin,a),second=r.reserveStreet(admin,b);
 assert.equal(first.settingsVersionId,second.settingsVersionId);
 assert.equal(first.ruleModuleId,second.ruleModuleId);
 assert.notEqual(first.operatingStreetId,second.operatingStreetId);
 assert.notEqual(first.worldId,second.worldId);
 assert.equal(first.initializationState,'reserved');
 assert.throws(()=>{first.worldId=b.worldId},TypeError);
 assert.deepEqual(r.listStreets(admin),[first,second]);
});
test('E1 platform unit: reserve idempotently, reject changed reservation and reused world',()=>{
 const r=setup(),first=r.reserveStreet(admin,a);
 assert.strictEqual(r.reserveStreet(admin,{...a}),first);
 denied(()=>r.reserveStreet(admin,{...a,worldId:b.worldId}),'STREET_RESERVATION_CONFLICT');
 denied(()=>r.reserveStreet(admin,{...b,worldId:a.worldId}),'WORLD_ALREADY_RESERVED');
 assert.deepEqual(r.listStreets(admin),[first]);
});
test('E1 platform unit: unknown settings and invalid identifiers never reserve',()=>{
 const r=setup();
 denied(()=>r.reserveStreet(admin,{...a,settingsVersionId:'unknown'}),'SETTINGS_VERSION_NOT_FOUND');
 denied(()=>r.reserveStreet(admin,{...a,operatingStreetId:'../other'}),'INVALID_OPERATING_STREET_ID');
 denied(()=>r.reserveStreet(admin,{...a,worldId:'standard-street'}),'INVALID_WORLD_ID');
 denied(()=>r.reserveStreet(admin,{...a,initializationState:'active'}),'INVALID_STREET_REQUEST');
 denied(()=>r.getStreet(admin,b.operatingStreetId),'OPERATING_STREET_NOT_FOUND');
 assert.deepEqual(r.listStreets(admin),[]);
});
test('E1 platform unit: begin is idempotent and cannot mark a street open',()=>{
 const r=setup(),before=r.reserveStreet(admin,a);
 r.reserveStreet(admin,b);
 const next=r.beginInitialization(admin,a.operatingStreetId);
 assert.equal(next.initializationState,'initializing');
 assert.strictEqual(r.beginInitialization(admin,a.operatingStreetId),next);
 assert.strictEqual(r.reserveStreet(admin,a),next);
 assert.equal(before.initializationState,'reserved');
 assert.equal(r.getStreet(admin,b.operatingStreetId).initializationState,'reserved');
 assert.equal(r.openStreet,undefined);
});
test('E1 platform unit: same account across two streets, other account on same street',()=>{
 const r=setup();r.reserveStreet(admin,a);r.reserveStreet(admin,b);
 const rows=[binding,{...binding,operatingStreetId:b.operatingStreetId,worldId:b.worldId},
  {...binding,accountId:'account-b',shopId:101}];
 const checked=r.checkActiveBindingCandidates(admin,rows);
 assert.deepEqual(checked,rows);assert.notStrictEqual(checked[0],binding);
 assert.throws(()=>{checked[0].shopId=999},TypeError);
 assert.throws(()=>checked.push(binding),TypeError);
});
test('E1 platform unit: reject duplicate owner or shop, invalid world and legacy ID1',()=>{
 const r=setup();r.reserveStreet(admin,a);r.reserveStreet(admin,b);
 denied(()=>r.checkActiveBindingCandidates(admin,[binding,{...binding,shopId:101}]),'ACCOUNT_STREET_ALREADY_BOUND');
 denied(()=>r.checkActiveBindingCandidates(admin,[binding,{...binding,accountId:'account-b'}]),'SHOP_ALREADY_BOUND');
 denied(()=>r.checkActiveBindingCandidates(admin,[{...binding,worldId:b.worldId}]),'BINDING_WORLD_MISMATCH');
 denied(()=>r.checkActiveBindingCandidates(admin,[{...binding,shopId:1}]),'INVALID_BINDING_CANDIDATE');
 denied(()=>r.checkActiveBindingCandidates(admin,[{...binding,ownerName:'same name'}]),'INVALID_BINDING_CANDIDATE');
 denied(()=>r.checkActiveBindingCandidates(admin,[{...binding,accountId:'same name'}]),'INVALID_BINDING_CANDIDATE');
});
test('E1 platform unit: admission validation is pure, not a reservation',()=>{
 const r=setup(),identity=r.validateStreetRequest(admin,a);
 assert.equal(identity.ruleModuleId,'standard-street');
 assert.equal(identity.worldId,a.worldId);
 assert.deepEqual(r.listStreets(admin),[]);
 assert.equal(r.reserveStreet(admin,{...a,worldId:b.worldId}).worldId,b.worldId);
});
