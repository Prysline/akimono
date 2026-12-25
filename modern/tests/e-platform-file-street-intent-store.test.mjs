import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {mkdtemp,rm,readFile,writeFile,readdir,stat,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {createPlatformRegistry} from '../src/platform/registry.mjs';
import {createStreetInitializationCoordinator} from '../src/platform/street-initialization.mjs';
import {createFileStreetIntentStore} from '../src/platform/file-street-intent-store.mjs';
const file='street-intents.json',lock='.street-intents-lock';
const admin={},registry=()=>createPlatformRegistry({authorizeAdministrator:x=>x===admin});
const a={operatingStreetId:'street-a',settingsVersionId:'standard-street-source-v1',worldId:'11111111-1111-4111-8111-111111111111'};
const b={...a,operatingStreetId:'street-b',worldId:'22222222-2222-4222-8222-222222222222'};
const id=x=>registry().validateStreetRequest(admin,x);
const receipt=x=>({...id(x),generation:1,revision:1});
async function temp(t){const directory=await mkdtemp(join(tmpdir(),'akimono-e-intents-'));t.after(()=>rm(directory,{recursive:true,force:true}));return directory}
const create=directory=>createFileStreetIntentStore({directory,mode:'create'});
const open=directory=>createFileStreetIntentStore({directory,mode:'open'});
const reserve=(s,x)=>s.withStreetLease(x.operatingStreetId,()=>s.reserve(id(x)));

test('E2 platform disk: explicit create/open, immutable reserved and verified rows survive reopen',async t=>{
 const directory=await temp(t),s=create(directory);t.after(()=>s.close());
 const pending=await reserve(s,a);assert.equal(pending.state,'pending');
 const done=await s.withStreetLease('street-a',()=>s.complete(id(a),receipt(a)));
 assert.equal(done.state,'verified');assert.throws(()=>{done.receipt.revision=9},TypeError);
 await reserve(s,b);s.close();
 const next=open(directory);t.after(()=>next.close());
 assert.deepEqual(next.listIntents(),[done,{...id(b),state:'pending',receipt:null}]);
 assert.deepEqual(await reserve(next,a),done);
 await assert.rejects(reserve(next,{...b,operatingStreetId:'street-c',worldId:a.worldId}),{code:'WORLD_ALREADY_RESERVED'});
 if(process.platform!=='win32')assert.equal((await stat(join(directory,file))).mode&0o077,0);
 next.close();assert.deepEqual(await readdir(directory),[file]);
});
test('E2 platform disk: exclusive store lock, leases and close cannot race',async t=>{
 const directory=await temp(t),s=create(directory);t.after(()=>s.close());
 assert.throws(()=>open(directory),{code:'STREET_INTENT_STORE_LOCKED'});
 assert.throws(()=>s.reserve(id(a)),{code:'STREET_LEASE_REQUIRED'});
 let enter,release;const started=new Promise(r=>{enter=r}),gate=new Promise(r=>{release=r});
 const busy=s.withStreetLease('street-a',async()=>{enter();await gate;return s.reserve(id(a))});
 await started;
 assert.throws(()=>s.close(),{code:'STREET_INTENT_STORE_BUSY'});
 const second=reserve(s,a);release();
 assert.deepEqual(await busy,await second);
 await s.withStreetLease('street-b',async()=>{
  assert.throws(()=>s.reserve(id(a)),{code:'STREET_LEASE_REQUIRED'});
  await assert.rejects(s.withStreetLease('street-b',()=>{}),{code:'INVALID_STREET_LEASE'});
 });
 s.close();assert.throws(()=>s.listIntents(),{code:'STREET_INTENT_STORE_CLOSED'});
});
test('E2 platform disk: invalid complete or duplicate identities cannot change bytes',async t=>{
 const directory=await temp(t),s=create(directory);t.after(()=>s.close());await reserve(s,a);
 const before=await readFile(join(directory,file),'utf8');
 await assert.rejects(s.withStreetLease('street-a',()=>s.complete(id(a),receipt(b))),{code:'INVALID_STREET_RECEIPT'});
 await assert.rejects(reserve(s,{...a,worldId:b.worldId}),{code:'STREET_INTENT_CONFLICT'});
 await assert.rejects(reserve(s,{...b,worldId:a.worldId}),{code:'WORLD_ALREADY_RESERVED'});
 assert.equal(await readFile(join(directory,file),'utf8'),before);
 s.close();
});
test('E2 platform disk: corrupt or missing registry is never overwritten',async t=>{
 const directory=await temp(t);
 assert.throws(()=>open(directory),{code:'STREET_INTENT_DIRECTORY_NOT_EXPECTED'});
 assert.deepEqual(await readdir(directory),[]);
 const s=create(directory);await reserve(s,a);s.close();
 const raw=await readFile(join(directory,file),'utf8');
 const bad=raw.replace('"pending"','"verified"');await writeFile(join(directory,file),bad);
 assert.throws(()=>open(directory));assert.throws(()=>create(directory),{code:'STREET_INTENT_DIRECTORY_NOT_EXPECTED'});
 assert.equal(await readFile(join(directory,file),'utf8'),bad);
});
test('E2 platform disk: unexpected bytes during live ownership fence all operations',async t=>{
 const directory=await temp(t),s=create(directory);t.after(()=>s.close());await reserve(s,a);
 await writeFile(join(directory,file),'damaged');
 assert.throws(()=>s.listIntents(),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 await assert.rejects(reserve(s,b),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 assert.equal(await readFile(join(directory,file),'utf8'),'damaged');s.close();
});
test('E2 platform disk: unknown directory files preserved; no stale-lock takeover after process exit',async t=>{
 const directory=await temp(t);await writeFile(join(directory,'unrelated'),'keep');
 assert.throws(()=>create(directory),{code:'STREET_INTENT_DIRECTORY_NOT_EXPECTED'});
 assert.equal(await readFile(join(directory,'unrelated'),'utf8'),'keep');
 const clean=await temp(t),initial=create(clean);initial.close();
 const moduleUrl=new URL('../src/platform/file-street-intent-store.mjs',import.meta.url).href;
 const child=spawn(process.execPath,['--input-type=module','-e',"import {createFileStreetIntentStore} from "+JSON.stringify(moduleUrl)+"; createFileStreetIntentStore({directory:process.argv[1],mode:'open'}); console.log('READY'); setInterval(()=>{},1000);",clean],{stdio:['ignore','pipe','pipe']});
 const exited=once(child,'exit');t.after(async()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');await exited});
 await new Promise((resolve,reject)=>{let output='';child.stdout.on('data',data=>{output+=data;if(output.includes('READY'))resolve()});exited.then(()=>reject(Error('child exited before ready')),reject)});
 assert.throws(()=>open(clean),{code:'STREET_INTENT_STORE_LOCKED'});
 child.kill('SIGKILL');await exited;
 assert.throws(()=>open(clean),{code:'STREET_INTENT_STORE_LOCKED'});
 // Test-only operator removal after confirmed process exit; store itself never steals locks.
 await rmdir(join(clean,lock));const recovered=open(clean);assert.deepEqual(recovered.listIntents(),[]);recovered.close();
});
test('E2 platform disk + controlled D adapter: pending receipt recovers after real metadata reopen without duplicate game request',async t=>{
 const directory=await temp(t),s=create(directory);t.after(()=>s.close());
 const worlds=new Map();let count=0;
 const adapter={async inspect(x){return worlds.get(x.operatingStreetId)??{state:'absent'}},async initialize(x){count++;worlds.set(x.operatingStreetId,{...x,state:'committed',generation:1,revision:1,reloadVerified:true});throw Object.assign(Error('lost response'),{code:'LOST_RESPONSE'})}};
 const c=createStreetInitializationCoordinator({registry:registry(),intentStore:s,worldAdapter:adapter});
 await assert.rejects(c.prepare(admin,a),{code:'LOST_RESPONSE'});assert.equal(s.listIntents()[0].state,'pending');s.close();
 const next=open(directory);t.after(()=>next.close());
 const d=createStreetInitializationCoordinator({registry:registry(),intentStore:next,worldAdapter:adapter});
 const result=await d.prepare(admin,a);assert.equal(result.state,'initialization-verified');assert.equal(count,1);
 assert.deepEqual(await d.prepare(admin,a),result);assert.equal(count,1);
 next.close();
});

test('E2.3 disk: metadata damaged during await inspect prevents any D initialization',async t=>{
 const directory=await temp(t),s=create(directory);t.after(()=>s.close());
 let initialized=0;
 const adapter={async inspect(){await writeFile(join(directory,file),'damaged');return {state:'absent'}},
  async initialize(){initialized++}};
 const c=createStreetInitializationCoordinator({registry:registry(),intentStore:s,worldAdapter:adapter});
 await assert.rejects(c.prepare(admin,a),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 assert.equal(initialized,0);assert.equal(await readFile(join(directory,file),'utf8'),'damaged');
 s.close();
});
test('E2.3 disk: foreign files appearing in live namespace fence further writes',async t=>{
 const directory=await temp(t),s=create(directory);t.after(()=>s.close());await reserve(s,a);
 const before=await readFile(join(directory,file),'utf8');
 await writeFile(join(directory,'unexpected'),'preserve');
 await assert.rejects(reserve(s,b),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 assert.equal(await readFile(join(directory,file),'utf8'),before);
 assert.equal(await readFile(join(directory,'unexpected'),'utf8'),'preserve');
 s.close();
});
test('E2.3 disk: actual temporary write failure before publication leaves previous bytes and permits verified retry',async t=>{
 const directory=await temp(t),s=create(directory);t.after(()=>s.close());await reserve(s,a);
 const before=await readFile(join(directory,file),'utf8');
 const m=t.mock.method(fs,'writeFileSync',()=>{throw Object.assign(Error('injected write failure'),{code:'EIO'})});
 try{await assert.rejects(reserve(s,b),{code:'EIO'})}finally{m.mock.restore()}
 assert.equal(await readFile(join(directory,file),'utf8'),before);
 assert.deepEqual((await readdir(directory)).sort(),[lock,file].sort());
 assert.equal((await reserve(s,b)).state,'pending');
 s.close();
});
test('E2.3 disk: actual rename error before commit fences, preserves original bytes and attempted temp',async t=>{
 const directory=await temp(t),s=create(directory);await reserve(s,a);
 const before=await readFile(join(directory,file),'utf8');
 const m=t.mock.method(fs,'renameSync',()=>{throw Object.assign(Error('injected rename error'),{code:'EIO'})});
 try{await assert.rejects(reserve(s,b),{code:'STREET_INTENT_PUBLICATION_UNCERTAIN'})}finally{m.mock.restore()}
 assert.equal(await readFile(join(directory,file),'utf8'),before);
 assert.equal((await readdir(directory)).filter(n=>n.endsWith('.tmp')).length,1);
 assert.throws(()=>s.close(),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 assert.throws(()=>open(directory),{code:'STREET_INTENT_STORE_LOCKED'});
 assert.throws(()=>s.listIntents(),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
});
test('E2.3 disk: actual rename followed by reported failure preserves committed bytes and recovery lock',async t=>{
 const directory=await temp(t),s=create(directory);await reserve(s,a);
 const rename=fs.renameSync;
 const m=t.mock.method(fs,'renameSync',(from,to)=>{rename(from,to);throw Object.assign(Error('injected lost rename result'),{code:'EIO'})});
 try{await assert.rejects(reserve(s,b),{code:'STREET_INTENT_PUBLICATION_UNCERTAIN'})}finally{m.mock.restore()}
 const saved=JSON.parse(await readFile(join(directory,file),'utf8'));
 assert.equal(saved.rows.length,2);assert.equal(saved.rows[1].worldId,b.worldId);
 assert.throws(()=>s.close(),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 assert.throws(()=>open(directory),{code:'STREET_INTENT_STORE_LOCKED'});
 assert.throws(()=>s.listIntents(),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
});

test('E2.5 disk: registry changed after temporary fsync is never overwritten',async t=>{
 const directory=await temp(t),s=create(directory);await reserve(s,a);
 const sync=fs.fsyncSync;let injected=false;
 const m=t.mock.method(fs,'fsyncSync',fd=>{sync(fd);if(!injected){injected=true;fs.writeFileSync(join(directory,file),'foreign bytes')}});
 try{await assert.rejects(reserve(s,b),{code:'STREET_INTENT_RECOVERY_REQUIRED'})}finally{m.mock.restore()}
 assert.equal(await readFile(join(directory,file),'utf8'),'foreign bytes');
 assert.equal((await readdir(directory)).filter(n=>n.endsWith('.tmp')).length,1);
 assert.throws(()=>s.close(),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 assert.throws(()=>open(directory),{code:'STREET_INTENT_STORE_LOCKED'});
});
test('E2.5 disk: foreign file appearing during initial temp preparation cannot be replaced',async t=>{
 const directory=await temp(t),sync=fs.fsyncSync;let calls=0;
 const m=t.mock.method(fs,'fsyncSync',fd=>{sync(fd);if(++calls===(process.platform==='win32'?1:2))fs.writeFileSync(join(directory,file),'foreign initial bytes')});
 try{assert.throws(()=>create(directory),{code:'STREET_INTENT_RECOVERY_REQUIRED'})}finally{m.mock.restore()}
 assert.equal(await readFile(join(directory,file),'utf8'),'foreign initial bytes');
 assert.equal((await readdir(directory)).filter(n=>n.endsWith('.tmp')).length,1);
 assert.throws(()=>open(directory),{code:'STREET_INTENT_STORE_LOCKED'});
});
test('E2.5 disk: changed namespace after rename fences even if registry reload would match',async t=>{
 const directory=await temp(t),s=create(directory);await reserve(s,a);
 const rename=fs.renameSync;
 const m=t.mock.method(fs,'renameSync',(from,to)=>{rename(from,to);fs.writeFileSync(join(directory,'foreign'),'preserve')});
 try{await assert.rejects(reserve(s,b),{code:'STREET_INTENT_PUBLICATION_UNCERTAIN'})}finally{m.mock.restore()}
 const saved=JSON.parse(await readFile(join(directory,file),'utf8'));
 assert.equal(saved.rows.length,2);assert.equal(saved.rows[1].worldId,b.worldId);
 assert.equal(await readFile(join(directory,'foreign'),'utf8'),'preserve');
 assert.throws(()=>s.close(),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 assert.throws(()=>s.listIntents(),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
});

test('E2.7 disk: actual FIFO replacement between lstat and open rejects without blocking or overwriting', {skip:process.platform==='win32'?'POSIX FIFO required':false}, async t=>{
 const directory=await temp(t),outside=await temp(t),initial=create(directory);
 await reserve(initial,a);initial.close();
 const target=join(directory,file),kept=join(outside,'original'),fifo=join(outside,'fifo');
 const before=await readFile(target);
 const made=spawnSync('mkfifo',['-m','600',fifo],{encoding:'utf8'});
 assert.equal(made.status,0,made.stderr);
 const moduleUrl=new URL('../src/platform/file-street-intent-store.mjs',import.meta.url).href;
 const script=`
  import fs from 'node:fs';
  import assert from 'node:assert/strict';
  import {createFileStreetIntentStore} from ${JSON.stringify(moduleUrl)};
  const [directory,target,kept,fifo]=process.argv.slice(1);
  const s=createFileStreetIntentStore({directory,mode:'open'});
  const open=fs.openSync;let swapped=false;
  fs.openSync=function(name,...args){
   if(name===target&&!swapped){
    swapped=true;fs.renameSync(target,kept);fs.renameSync(fifo,target);
   }
   return open.call(fs,name,...args);
  };
  try{assert.throws(()=>s.listIntents(),{code:'STREET_INTENT_RECOVERY_REQUIRED'})}
  finally{fs.openSync=open}
  assert.equal(swapped,true);
  assert.throws(()=>s.listIntents(),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
  assert.equal(fs.lstatSync(target).isFIFO(),true);
  console.log('FIFO_REJECTED');
 `;
 const child=spawnSync(process.execPath,['--input-type=module','-e',script,directory,target,kept,fifo],
  {encoding:'utf8',timeout:5000,killSignal:'SIGKILL'});
 assert.ifError(child.error);assert.equal(child.status,0,child.stderr);
 assert.match(child.stdout,/FIFO_REJECTED/);
 assert.deepEqual(await readFile(kept),before);
 assert.equal(fs.lstatSync(target).isFIFO(),true);
 assert.deepEqual((await readdir(directory)).sort(),[lock,file].sort());
});
test('E2.7 disk: same inode made public between lstat and open is rejected and fenced', {skip:process.platform==='win32'?'POSIX mode required':false}, async t=>{
 const directory=await temp(t),s=create(directory);await reserve(s,a);
 const target=join(directory,file),before=await readFile(target),openFile=fs.openSync;
 let changed=false;
 const m=t.mock.method(fs,'openSync',(name,...args)=>{
  if(name===target&&!changed){changed=true;fs.chmodSync(target,0o644)}
  return openFile(name,...args);
 });
 try{assert.throws(()=>s.listIntents(),{code:'STREET_INTENT_RECOVERY_REQUIRED'})}finally{m.mock.restore()}
 assert.equal(changed,true);assert.deepEqual(await readFile(target),before);
 assert.equal((await stat(target)).mode&0o777,0o644);
 assert.throws(()=>s.listIntents(),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 s.close();
});

test('E2.12 disk: v1 remains byte-compatible before explicit activation, v2 preserves initial receipt and immutable active lifecycle',async t=>{
 const directory=await temp(t);let s=create(directory);
 const pending=await reserve(s,a);
 await assert.rejects(s.withStreetLease('street-a',()=>s.activate(id(a),receipt(a))),{code:'STREET_INITIALIZATION_REQUIRED'});
 const verified=await s.withStreetLease('street-a',()=>s.complete(id(a),receipt(a)));
 const v1=await readFile(join(directory,file),'utf8');assert.equal(JSON.parse(v1).format,'akimono.platform.street-intents.v1');
 assert.throws(()=>s.activate(id(a),receipt(a)),{code:'STREET_LEASE_REQUIRED'});
 await assert.rejects(s.withStreetLease('street-a',()=>s.activate(id(a),{...receipt(a),generation:2,revision:2})),{code:'STREET_ACTIVATION_PHASE_ENDED'});
 assert.equal(await readFile(join(directory,file),'utf8'),v1);
 s.close();s=open(directory);
 assert.deepEqual(s.listIntents(),[verified]);assert.equal(await readFile(join(directory,file),'utf8'),v1);
 const active=await s.withStreetLease('street-a',()=>s.activate(id(a),receipt(a)));
 assert.deepEqual(active,{...verified,state:'active',activationReceipt:receipt(a),lifecycleRevision:1});
 const v2=await readFile(join(directory,file),'utf8');
 assert.equal(JSON.parse(v2).format,'akimono.platform.street-intents.v2');assert.equal(JSON.parse(v2).revision,3);
 assert.deepEqual(await s.withStreetLease('street-a',()=>s.activate(id(a),{...receipt(a),generation:3,revision:3})),active);
 assert.equal(await readFile(join(directory,file),'utf8'),v2);
 await reserve(s,b);await s.withStreetLease('street-b',()=>s.complete(id(b),receipt(b)));
 s.close();s=open(directory);assert.deepEqual(s.listIntents(),[active,{...id(b),state:'verified',receipt:receipt(b)}]);
 assert.deepEqual(await reserve(s,a),active);
 await assert.rejects(s.withStreetLease('street-a',()=>s.complete(id(a),receipt(a))),{code:'STREET_INTENT_CONFLICT'});
 s.close();
});
test('E2.12 disk: activation publication lost after rename preserves v2 bytes and recovery lock',async t=>{
 const directory=await temp(t),s=create(directory);await reserve(s,a);
 await s.withStreetLease('street-a',()=>s.complete(id(a),receipt(a)));
 const rename=fs.renameSync,m=t.mock.method(fs,'renameSync',(from,to)=>{rename(from,to);throw Object.assign(Error('lost activation result'),{code:'EIO'})});
 try{await assert.rejects(s.withStreetLease('street-a',()=>s.activate(id(a),receipt(a))),{code:'STREET_INTENT_PUBLICATION_UNCERTAIN'})}
 finally{m.mock.restore()}
 const saved=JSON.parse(await readFile(join(directory,file),'utf8'));
 assert.equal(saved.format,'akimono.platform.street-intents.v2');assert.equal(saved.revision,3);assert.equal(saved.rows[0].state,'active');
 assert.throws(()=>s.close(),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 assert.throws(()=>s.listIntents(),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 assert.throws(()=>open(directory),{code:'STREET_INTENT_STORE_LOCKED'});
});

test('E3.7.52 disk: replacement during descriptor read cannot authenticate the displaced registry',async t=>{
 const directory=await temp(t),outside=await temp(t),s=create(directory);
 await reserve(s,a);
 const target=join(directory,file),kept=join(outside,'original'),foreign=join(outside,'foreign');
 const before=await readFile(target);await writeFile(foreign,'foreign replacement',{mode:0o600});
 const read=fs.readSync,readAll=fs.readFileSync;let swapped=false;
 const exchange=fd=>{
  if(typeof fd==='number'&&!swapped){
   swapped=true;fs.renameSync(target,kept);fs.renameSync(foreign,target);
  }
 };
 const m1=t.mock.method(fs,'readSync',(fd,...args)=>{const n=read(fd,...args);exchange(fd);return n});
 const m2=t.mock.method(fs,'readFileSync',(fd,...args)=>{const bytes=readAll(fd,...args);exchange(fd);return bytes});
 try{assert.throws(()=>s.listIntents(),{code:'STREET_INTENT_RECOVERY_REQUIRED'})}
 finally{m2.mock.restore();m1.mock.restore()}
 assert.equal(swapped,true);assert.deepEqual(await readFile(kept),before);
 assert.equal(await readFile(target,'utf8'),'foreign replacement');
 await assert.rejects(reserve(s,b),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 s.close();
});
test('E3.7.52 disk: growth during descriptor read is bounded and fences further writes',async t=>{
 const directory=await temp(t),s=create(directory);await reserve(s,a);
 const target=join(directory,file),before=await readFile(target);
 const read=fs.readSync;let grown=false,requested=0;
 const tail=Buffer.alloc(1024*1024,32);
 const m=t.mock.method(fs,'readSync',(fd,buffer,offset,length,position)=>{
  if(!grown){grown=true;fs.appendFileSync(target,tail)}
  requested+=length;return read(fd,buffer,offset,length,position);
 });
 try{assert.throws(()=>s.listIntents(),{code:'STREET_INTENT_RECOVERY_REQUIRED'})}
 finally{m.mock.restore()}
 assert.equal(grown,true);assert.equal(requested,before.length+1);
 assert.deepEqual(await readFile(target),Buffer.concat([before,tail]));
 await assert.rejects(reserve(s,b),{code:'STREET_INTENT_RECOVERY_REQUIRED'});
 s.close();
});
