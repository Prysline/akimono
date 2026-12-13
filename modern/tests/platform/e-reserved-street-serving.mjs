import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readdir,readFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld,startReservedAccountServer} from '../../scripts/dev-local-account.mjs';
import {createReservedStreetInitializer} from '../../src/platform/reserved-street-initializer.mjs';

const admin={},version='standard-street-source-v1';
const a={operatingStreetId:'street-a',settingsVersionId:version},b={...a,operatingStreetId:'street-b'};
async function setup(t){
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-e-serve-')));
 const metadataDirectory=join(root,'metadata'),worldRoot=join(root,'worlds');
 await mkdir(metadataDirectory,{mode:0o700});await mkdir(worldRoot,{mode:0o700});
 const runtimePin=await getAccountWorldRuntimePin(),services=[],handles=[];
 t.after(async()=>{for(const h of handles)await h.close();for(const s of services)s.close();await rm(root,{recursive:true,force:true})});
 const open=(metadataMode,authorizeAdministrator=x=>x===admin)=>{const s=createReservedStreetInitializer({authorizeAdministrator,metadataDirectory,metadataMode,worldRoot,runtimePin});services.push(s);return s;};
 const serve=async(s,r)=>{const h=await s.serveVerifiedStreet(admin,{operatingStreetId:r.operatingStreetId});handles.push(h);return h;};
 return {open,serve,worldRoot,metadataDirectory,runtimePin};
}
function client(origin){
 let cookie='';
 return {cookie:()=>cookie,async call(route,body,otherCookie){
  const sent=otherCookie??cookie;
  const response=await fetch(origin+'/api/account/'+route,{method:body===undefined?'GET':'POST',
   headers:{...(sent?{cookie:sent}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'})},
   ...(body===undefined?{}:{body:JSON.stringify(body)})});
  const set=response.headers.get('set-cookie');
  if(set?.startsWith('akimono_owner=')&&!set.includes('Max-Age=0'))cookie=set.split(';')[0];
  return {status:response.status,json:await response.json()};
 }};
}
const register=(shopName,password)=>({expectedRevision:1,ownerName:'owner',shopName,icon:3,password,confirmation:password});

test('E2.10 real reserved serving: E starts two verified worlds, D owns HTTP assets and reload',{timeout:240000},async t=>{
 const f=await setup(t),s=f.open('create');
 await assert.rejects(s.serveVerifiedStreet({}, {operatingStreetId:a.operatingStreetId}),{code:'PLATFORM_ADMIN_REQUIRED'});
 await assert.rejects(s.serveVerifiedStreet(admin,{operatingStreetId:a.operatingStreetId}),{code:'STREET_INITIALIZATION_REQUIRED'});
 const [ra,rb]=await Promise.all([s.openStreet(admin,a),s.openStreet(admin,b)]);
 const [ha,hb]=await Promise.all([f.serve(s,a),f.serve(s,b)]);
 assert.notEqual(ha.origin,hb.origin);assert.notEqual(ha.receipt.worldId,hb.receipt.worldId);
 assert.equal(ha.receipt.worldId,ra.receipt.worldId);assert.equal(hb.receipt.worldId,rb.receipt.worldId);
 assert.equal(ha.receipt.generation,1);assert.equal(hb.receipt.generation,1);
 await assert.rejects(s.serveVerifiedStreet(admin,{operatingStreetId:a.operatingStreetId}),{code:'PLATFORM_STREET_ALREADY_SERVING'});
 assert.throws(()=>s.close(),{code:'PLATFORM_STREETS_SERVING'});
 await assert.rejects(prepareReservedAccountWorld({directory:join(f.worldRoot,a.operatingStreetId),worldId:ra.receipt.worldId,runtimePin:f.runtimePin,initialize:false}),{code:'EEXIST'});
 const ca=client(ha.origin),cb=client(hb.origin);
 assert.equal((await ca.call('register',register('source shop A','pw_a'))).status,200);
 assert.equal((await cb.call('register',register('source shop B','pw_b'))).status,200);
 assert.equal((await ca.call('login',{ownerName:'owner',password:'pw_a'})).status,200);
 assert.equal((await cb.call('login',{ownerName:'owner',password:'pw_b'})).status,200);
 assert.equal((await ca.call('commerce',undefined,cb.cookie())).status,401);
 assert.equal((await cb.call('commerce',undefined,ca.cookie())).status,401);
 const before=(await cb.call('commerce')).json;
 assert.equal(before.shop.id,100);assert.equal(before.revision,3);
 assert.equal((await ca.call('gift',{expectedRevision:3,itemId:79,useId:0,requestedCount:1})).status,200);
 assert.equal((await ca.call('discard',{expectedRevision:4,itemId:9,count:1})).status,200);
 const offer=(await ca.call('commerce')).json.marketOffers.find(x=>x.itemId===9);
 assert.ok(offer.canBuy&&offer.price>0);
 const paid=await ca.call('buy',{expectedRevision:5,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
 assert.equal(paid.status,200);assert.equal(paid.json.details.totalPaid,offer.price);
 const after=(await ca.call('commerce')).json,other=(await cb.call('commerce')).json;
 assert.equal(after.revision,6);assert.equal(other.revision,3);
 assert.deepEqual(other.shop,before.shop);assert.deepEqual(other.marketOffers,before.marketOffers);assert.deepEqual(other.warehouse,before.warehouse);
 await Promise.all([ha.close(),hb.close()]);s.close();
 const restored=f.open('open');
 const [h2a,h2b]=await Promise.all([f.serve(restored,a),f.serve(restored,b)]);
 assert.equal(h2a.receipt.worldId,ra.receipt.worldId);assert.equal(h2a.receipt.generation,6);
 assert.equal(h2b.receipt.worldId,rb.receipt.worldId);assert.equal(h2b.receipt.generation,3);
 const ar=client(h2a.origin),br=client(h2b.origin);
 assert.equal((await ar.call('commerce',undefined,ca.cookie())).status,401);
 assert.equal((await br.call('commerce',undefined,cb.cookie())).status,401);
 assert.equal((await ar.call('login',{ownerName:'owner',password:'pw_a'})).status,200);
 assert.equal((await br.call('login',{ownerName:'owner',password:'pw_b'})).status,200);
 const aa=(await ar.call('commerce')).json,bb=(await br.call('commerce')).json;
 assert.equal(aa.shop.money,after.shop.money);assert.deepEqual(aa.warehouse,after.warehouse);
 assert.equal(bb.shop.money,before.shop.money);assert.deepEqual(bb.warehouse,before.warehouse);
 await Promise.all([h2a.close(),h2b.close()]);
});

test('E2.10 reserved launch never bootstraps a missing world or accepts wrong identity/pin',{timeout:120000},async t=>{
 const f=await setup(t),s=f.open('create');
 const missing=join(f.worldRoot,'street-missing'),other='11111111-1111-4111-8111-111111111111';
 await assert.rejects(startReservedAccountServer({directory:missing,worldId:other,runtimePin:f.runtimePin}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.deepEqual(await readdir(f.worldRoot),[]);
 const r=await s.openStreet(admin,a),directory=join(f.worldRoot,a.operatingStreetId),slot=join(directory,'world-b.json');
 const bytes=await readFile(slot);
 await assert.rejects(startReservedAccountServer({directory,worldId:other,runtimePin:f.runtimePin}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 await assert.rejects(startReservedAccountServer({directory,worldId:r.receipt.worldId,runtimePin:{...f.runtimePin,sourceFingerprint:'0'.repeat(64)}}),/ACCOUNT_WORLD_SOURCE_PIN_MISMATCH/);
 assert.deepEqual(await readFile(slot),bytes);
 await assert.rejects(s.serveVerifiedStreet(admin,{operatingStreetId:a.operatingStreetId,worldId:other}),{code:'INVALID_STREET_SERVE_REQUEST'});
 const live=await f.serve(s,a);assert.equal(live.receipt.worldId,r.receipt.worldId);await live.close();
});

test('E2.10.1 actual D serving is closed when durable E intent changes before handle publication',{timeout:120000},async t=>{
 const f=await setup(t);
 const metadata=join(f.metadataDirectory,'street-intents.json');
 let armed=false,checks=0;
 const damaged='{"external":"changed"}\n';
 const s=f.open('create',context=>{
  if(armed&&++checks===3)writeFileSync(metadata,damaged,{mode:0o600});
  return context===admin;
 });
 const r=await s.openStreet(admin,a),directory=join(f.worldRoot,a.operatingStreetId);
 const slot=join(directory,'world-b.json'),before=await readFile(slot);
 armed=true;
 await assert.rejects(s.serveVerifiedStreet(admin,{operatingStreetId:a.operatingStreetId}),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 assert.equal(checks,3);
 assert.equal(await readFile(metadata,'utf8'),damaged);
 assert.deepEqual(await readFile(slot),before);
 assert.ok(!(await readdir(directory)).includes('.account-server-lock'));
 // D itself can still authenticate the unchanged generation; E cannot
 // publish a serving handle from the now-fenced intent store.
 assert.equal((await prepareReservedAccountWorld({directory,worldId:r.receipt.worldId,runtimePin:f.runtimePin,initialize:false})).generation,1);
 assert.throws(()=>s.listOpeningIntents(admin),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
});
