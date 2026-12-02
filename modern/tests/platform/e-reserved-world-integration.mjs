import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,readdir,rm,realpath,rename} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld} from '../../scripts/dev-local-account.mjs';
import {createReservedStreetInitializer} from '../../src/platform/reserved-street-initializer.mjs';
import {createFileStreetIntentStore} from '../../src/platform/file-street-intent-store.mjs';

const version='standard-street-source-v1',rule='standard-street';
const idA='b0ed6849-e110-4cbb-9c63-09ae326adb77',idB='aaed6849-e110-4cbb-9c63-09ae326adb77';
const request=(operatingStreetId,worldId)=>({operatingStreetId,worldId,settingsVersionId:version});
const a=request('street-a',idA),b=request('street-b',idB);
const receipt=r=>({...r,ruleModuleId:rule,generation:1,revision:1});
const admin=Object.freeze({});
async function fixture(t){
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-e-reserved-')));
 const metadataDirectory=join(root,'metadata'),worldRoot=join(root,'worlds');
 await mkdir(metadataDirectory,{mode:0o700});await mkdir(worldRoot,{mode:0o700});
 const runtimePin=await getAccountWorldRuntimePin(),services=[],children=[];
 t.after(async()=>{for(const c of children)await c.stop();for(const s of services)s.close();await rm(root,{recursive:true,force:true})});
 const open=(metadataMode,overrides={})=>{
  const s=createReservedStreetInitializer({authorizeAdministrator:x=>x===admin,metadataDirectory,metadataMode,worldRoot,runtimePin,...overrides});
  services.push(s);return s;
 };
 const d=(r,initialize=false)=>prepareReservedAccountWorld({directory:join(worldRoot,r.operatingStreetId),worldId:r.worldId,runtimePin,initialize});
 const slot=r=>join(worldRoot,r.operatingStreetId,'world-b.json');
 return {root,metadataDirectory,worldRoot,runtimePin,open,d,slot,children};
}
function launch(directory){
 const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.startsWith('AKIMONO_')));
 const child=fork(fileURLToPath(new URL('../../scripts/dev-local-account.mjs',import.meta.url)),[],{
  env:{...env,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 let stdout='',stderr='';const exited=once(child,'exit');
 child.stderr.on('data',x=>{stderr+=x});
 const ready=new Promise((resolve,reject)=>{
  child.stdout.on('data',x=>{stdout+=x;const m=stdout.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1])});
  exited.then(([code])=>reject(Error('D CLI exited '+code+' '+stderr)),reject);
 });
 ready.catch(()=>{});
 return {ready,async stop(){if(child.connected)child.disconnect();await exited}};
}
async function post(origin,route,body){
 const response=await fetch(origin+'/api/account/'+route,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
 return {status:response.status,body:await response.json()};
}

test('E2.8 real D103 factory: durable E reserved identities initialize two worlds and reopen before CLI registration',{timeout:240000},async t=>{
 const f=await fixture(t),s=f.open('create');
 await assert.rejects(s.prepare({},a),/PLATFORM_ADMIN_REQUIRED/);
 assert.deepEqual(await readdir(f.worldRoot),[]);
 const [ra,rb]=await Promise.all([s.prepare(admin,a),s.prepare(admin,b)]);
 assert.deepEqual(ra,{state:'initialization-verified',receipt:receipt(a)});
 assert.deepEqual(rb,{state:'initialization-verified',receipt:receipt(b)});
 const bytesA=await readFile(f.slot(a)),bytesB=await readFile(f.slot(b));
 for(const [r,bytes] of [[a,bytesA],[b,bytesB]]){
  const envelope=JSON.parse(bytes),world=JSON.parse(envelope.world);
  assert.equal(envelope.format,'akimono.local-world-save.v2');
  assert.equal(world.worldId,r.worldId);assert.equal(world.streetId,rule);
  assert.equal(world.revision,1);assert.deepEqual(world.shops,[]);assert.ok(world.market);
 }
 s.close();
 const restarted=f.open('open');
 assert.deepEqual(await restarted.prepare(admin,a),ra);
 assert.deepEqual(await restarted.prepare(admin,b),rb);
 await assert.rejects(restarted.prepare(admin,request('street-c',idA)),/WORLD_ALREADY_RESERVED/);
 assert.deepEqual(await readFile(f.slot(a)),bytesA);assert.deepEqual(await readFile(f.slot(b)),bytesB);
 restarted.close();
 // Direct D CLI control after initialization, NOT an E active/player entry.
 const proc=launch(join(f.worldRoot,a.operatingStreetId));f.children.push(proc);
 const origin=await proc.ready;
 const after=f.open('open');
 await assert.rejects(after.prepare(admin,a),{code:'EEXIST'});
 assert.equal((await (await fetch(origin+'/api/account/status')).json()).revision,1);
 assert.equal((await post(origin,'register',{expectedRevision:1,ownerName:'owner',shopName:'source shop A',icon:3,password:'pw_a',confirmation:'pw_a'})).status,200);
 await proc.stop();
 assert.equal((await f.d(a)).generation,2);
 assert.equal((await f.d(b)).generation,1);
 assert.deepEqual(await readFile(f.slot(b)),bytesB);
 await assert.rejects(after.prepare(admin,a),/WORLD_INITIALIZATION_PHASE_ENDED/);
 assert.deepEqual(await after.prepare(admin,b),rb);
 // Surviving generation 1 must not masquerade as a pristine world when
 // the latest slot is lost. D103 authenticates the complete bootstrap namespace.
 const newest=join(f.worldRoot,a.operatingStreetId,'world-a.json');
 const removed=join(f.root,'held-newest.json'),newestBytes=await readFile(newest);
 const meta=await readFile(join(f.metadataDirectory,'street-intents.json'));
 await rename(newest,removed);
 try{
  await assert.rejects(after.prepare(admin,a),{code:'ACCOUNT_RECOVERY_REQUIRED'});
  assert.deepEqual(await readFile(f.slot(a)),bytesA);
  assert.deepEqual(await readFile(removed),newestBytes);
  assert.deepEqual(await readFile(join(f.metadataDirectory,'street-intents.json')),meta);
 }finally{await rename(removed,newest)}
});

test('E2.8 real D publication before E receipt: reopen reconciles pending intent without a second world write',{timeout:240000},async t=>{
 const f=await fixture(t);
 const store=createFileStreetIntentStore({directory:f.metadataDirectory,mode:'create'});
 try{await store.withStreetLease(a.operatingStreetId,()=>store.reserve({...a,ruleModuleId:rule}))}finally{store.close()}
 // Deliberately stop at the actual two-authority commit window, not a stub.
 const published=await f.d(a,true),bytes=await readFile(f.slot(a));
 assert.equal(published.generation,1);
 const s=f.open('open');
 assert.deepEqual(await s.openStreet(admin,{operatingStreetId:a.operatingStreetId,settingsVersionId:version}),{state:'initialization-verified',receipt:receipt(a)});
 assert.deepEqual(await s.prepare(admin,a),{state:'initialization-verified',receipt:receipt(a)});
 assert.deepEqual(await readFile(f.slot(a)),bytes);
 s.close();
 const check=createFileStreetIntentStore({directory:f.metadataDirectory,mode:'open'});
 try{assert.deepEqual(check.listIntents(),[{...a,ruleModuleId:rule,state:'verified',receipt:receipt(a)}])}finally{check.close()}
});

test('E2.8 real D refusal: wrong pin, wrong world, partial namespace and corrupted save never complete E intent',{timeout:240000},async t=>{
 const f=await fixture(t);
 const wrong=f.open('create',{runtimePin:{...f.runtimePin,sourceFingerprint:'0'.repeat(64)}});
 await assert.rejects(wrong.prepare(admin,a),/ACCOUNT_WORLD_SOURCE_PIN_MISMATCH/);
 assert.deepEqual(await readdir(f.worldRoot),[]);
 wrong.close();
 const s=f.open('open');
 const unexpected=request('street-a',idB);
 await f.d(unexpected,true);
 const original=await readFile(f.slot(a));
 await assert.rejects(s.prepare(admin,a),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.deepEqual(await readFile(f.slot(a)),original);
 const dirB=join(f.worldRoot,b.operatingStreetId);
 await mkdir(dirB,{mode:0o700});await writeFile(join(dirB,'partial'),'preserve',{mode:0o600});
 await assert.rejects(s.prepare(admin,b),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.deepEqual(await readdir(dirB),['partial']);
 assert.equal(await readFile(join(dirB,'partial'),'utf8'),'preserve');
 await writeFile(f.slot(a),'{"damaged":true}\n');
 const damaged=await readFile(f.slot(a));
 await assert.rejects(s.prepare(admin,a),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.deepEqual(await readFile(f.slot(a)),damaged);
 s.close();
 const check=createFileStreetIntentStore({directory:f.metadataDirectory,mode:'open'});
 try{assert.equal(check.listIntents().length,2);assert.ok(check.listIntents().every(r=>r.state==='pending'&&r.receipt===null))}finally{check.close()}
});

test('E2.8 private namespace root replacement is refused before D world creation',{timeout:120000},async t=>{
 const f=await fixture(t),s=f.open('create');
 const old=f.worldRoot+'-old';
 await rename(f.worldRoot,old);await mkdir(f.worldRoot,{mode:0o700});
 await assert.rejects(s.prepare(admin,a),/PLATFORM_WORLD_NAMESPACE_CHANGED/);
 assert.deepEqual(await readdir(f.worldRoot),[]);assert.deepEqual(await readdir(old),[]);
});

test('E2.9 real administrator open entry allocates one durable World ID per street across concurrent retry and restart',{timeout:240000},async t=>{
 const f=await fixture(t),s=f.open('create');
 const open={operatingStreetId:'street-open',settingsVersionId:version};
 await assert.rejects(s.openStreet({},open),{code:'PLATFORM_ADMIN_REQUIRED'});
 await assert.rejects(s.openStreet(admin,{...open,worldId:idA}),{code:'INVALID_STREET_OPEN_REQUEST'});
 await assert.rejects(s.openStreet(admin,{...open,directory:f.worldRoot}),{code:'INVALID_STREET_OPEN_REQUEST'});
 assert.throws(()=>s.listOpeningIntents({}),{code:'PLATFORM_ADMIN_REQUIRED'});
 assert.deepEqual(s.listOpeningIntents(admin),[]);
 assert.deepEqual(await readdir(f.worldRoot),[]);
 const [first,retry]=await Promise.all([s.openStreet(admin,open),s.openStreet(admin,open)]);
 assert.deepEqual(first,retry);
 assert.equal(first.state,'initialization-verified');
 assert.match(first.receipt.worldId,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
 assert.deepEqual(first.receipt,receipt({...open,worldId:first.receipt.worldId}));
 assert.deepEqual(s.listOpeningIntents(admin),[{...first.receipt,state:'verified',receipt:first.receipt}].map(({generation,revision,...row})=>row));
 const bytes=await readFile(f.slot(open));
 s.close();
 const reopened=f.open('open');
 assert.deepEqual(await reopened.openStreet(admin,open),first);
 assert.deepEqual(await readFile(f.slot(open)),bytes);
 const other=await reopened.openStreet(admin,{...open,operatingStreetId:'street-other'});
 assert.notEqual(other.receipt.worldId,first.receipt.worldId);
 assert.equal(reopened.listOpeningIntents(admin).length,2);
 assert.deepEqual(await readFile(f.slot(open)),bytes);
});
