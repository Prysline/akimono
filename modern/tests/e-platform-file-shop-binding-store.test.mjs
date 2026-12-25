import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createFileShopBindingStore} from '../src/platform/file-shop-binding-store.mjs';

const w1='00000000-0000-4000-8000-000000000001',w2='00000000-0000-4000-8000-000000000002';
const a={accountId:'account-a',operatingStreetId:'street-a',worldId:w1};
const b={accountId:'account-b',operatingStreetId:'street-a',worldId:w1};
const c={accountId:'account-a',operatingStreetId:'street-b',worldId:w2};
const ident=({accountId,operatingStreetId,worldId,operationId})=>({accountId,operatingStreetId,worldId,operationId});
const receipt=(row,shopId=100)=>({operationId:row.operationId,worldId:row.worldId,shopId,generation:2,revision:2});
const lease=(s,row,fn)=>s.withBindingLease(row.accountId,row.operatingStreetId,fn);
function setup(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'e3-bindings-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return {dir,open:mode=>createFileShopBindingStore({directory:dir,mode})};
}
test('E3 durable reservation reuses one operation after response loss, concurrent request and restart',async t=>{
 const {open}=setup(t);let s=open('create');
 const [first,second]=await Promise.all([lease(s,a,()=>s.reserve(a)),lease(s,a,()=>s.reserve(a))]);
 assert.deepEqual(first,second);assert.equal(first.state,'pending');assert.equal(first.receipt,null);
 assert.match(first.operationId,/^[0-9a-f-]{36}$/);assert.equal(s.listIntents().length,1);
 s.close();s=open('open');assert.deepEqual(await lease(s,a,()=>s.reserve(a)),first);s.close();
});
test('E3 receipt metadata is idempotent, durable and does not accept a different receipt',async t=>{
 const {open}=setup(t);let s=open('create');
 const row=await lease(s,a,()=>s.reserve(a)),r=receipt(row);
 const done=await lease(s,a,()=>s.recordCommitted(ident(row),r));
 assert.equal(done.state,'committed');assert.deepEqual(done.receipt,r);
 assert.deepEqual(await lease(s,a,()=>s.recordCommitted(ident(row),r)),done);
 await assert.rejects(lease(s,a,()=>s.recordCommitted(ident(row),{...r,shopId:101})),{code:'SHOP_BINDING_RECEIPT_CONFLICT'});
 s.close();s=open('open');assert.deepEqual(await lease(s,a,()=>s.reserve(a)),done);s.close();
});
test('E3 account/street and world/shop uniqueness; same numeric shop in another world allowed',async t=>{
 const {open}=setup(t),s=open('create');
 const x=await lease(s,a,()=>s.reserve(a)),y=await lease(s,b,()=>s.reserve(b)),z=await lease(s,c,()=>s.reserve(c));
 assert.equal(new Set([x.operationId,y.operationId,z.operationId]).size,3);
 await lease(s,a,()=>s.recordCommitted(ident(x),receipt(x)));
 await assert.rejects(lease(s,b,()=>s.recordCommitted(ident(y),receipt(y))),{code:'SHOP_ALREADY_BOUND'});
 assert.equal(s.listIntents().find(r=>r.operationId===y.operationId).state,'pending');
 await lease(s,c,()=>s.recordCommitted(ident(z),receipt(z)));
 await assert.rejects(lease(s,a,()=>s.reserve({...a,worldId:w2})),{code:'SHOP_BINDING_SCOPE_CONFLICT'});
 await assert.rejects(lease(s,c,()=>s.reserve({...c,worldId:w1})),{code:'SHOP_BINDING_SCOPE_CONFLICT'});
 s.close();
});
test('E3 rejects wrong scope, client operation fields, and mismatched receipt before writing',async t=>{
 const {open}=setup(t),s=open('create');
 assert.throws(()=>s.reserve(a),{code:'SHOP_BINDING_LEASE_REQUIRED'});
 await assert.rejects(lease(s,b,()=>s.reserve(a)),{code:'SHOP_BINDING_LEASE_REQUIRED'});
 await assert.rejects(lease(s,a,()=>s.reserve({...a,operationId:w2})),{code:'INVALID_SHOP_BINDING_SCOPE'});
 const row=await lease(s,a,()=>s.reserve(a));
 for(const r of [{...receipt(row),operationId:w2},{...receipt(row),worldId:w2},{...receipt(row),shopId:1},{...receipt(row),ownerName:'guess'}])
  await assert.rejects(lease(s,a,()=>s.recordCommitted(ident(row),r)),{code:'INVALID_SHOP_BINDING_RECEIPT'});
 assert.deepEqual(s.listIntents(),[row]);s.close();
});
test('E3 private store lock and corrupted bytes fail closed',async t=>{
 const {open,dir}=setup(t),s=open('create');
 await lease(s,a,()=>s.reserve(a));
 assert.throws(()=>open('open'),{code:'SHOP_BINDING_STORE_LOCKED'});
 fs.appendFileSync(path.join(dir,'shop-bindings.json'),' ');
 assert.throws(()=>s.listIntents(),{code:'SHOP_BINDING_RECOVERY_REQUIRED'});
 assert.throws(()=>s.reserve(a),{code:'SHOP_BINDING_RECOVERY_REQUIRED'});
 s.close();assert.throws(()=>open('open'),{code:'INVALID_SHOP_BINDING_STORE'});
});

test('E3 failed temp write preserves pending receipt and permits retry',async t=>{
 const {open,dir}=setup(t),s=open('create');
 const row=await lease(s,a,()=>s.reserve(a)),before=fs.readFileSync(path.join(dir,'shop-bindings.json'));
 const m=t.mock.method(fs,'writeFileSync',()=>{throw Object.assign(Error('injected write failure'),{code:'EIO'})});
 try{await assert.rejects(lease(s,a,()=>s.recordCommitted(ident(row),receipt(row))),{code:'EIO'})}finally{m.mock.restore()}
 assert.deepEqual(fs.readFileSync(path.join(dir,'shop-bindings.json')),before);
 assert.deepEqual(s.listIntents(),[row]);
 assert.equal((await lease(s,a,()=>s.recordCommitted(ident(row),receipt(row)))).state,'committed');
 s.close();
});
test('E3 uncertain publication after rename retains lock and committed bytes; no automatic retry',async t=>{
 const {open,dir}=setup(t),s=open('create');
 const row=await lease(s,a,()=>s.reserve(a)),rename=fs.renameSync;
 const m=t.mock.method(fs,'renameSync',(from,to)=>{rename(from,to);throw Object.assign(Error('injected lost result'),{code:'EIO'})});
 try{await assert.rejects(lease(s,a,()=>s.recordCommitted(ident(row),receipt(row))),{code:'SHOP_BINDING_PUBLICATION_UNCERTAIN'})}finally{m.mock.restore()}
 const wire=JSON.parse(fs.readFileSync(path.join(dir,'shop-bindings.json'),'utf8'));
 assert.equal(wire.rows[0].state,'committed');assert.deepEqual(wire.rows[0].receipt,receipt(row));
 assert.throws(()=>s.listIntents(),{code:'SHOP_BINDING_RECOVERY_REQUIRED'});
 assert.throws(()=>s.close(),{code:'SHOP_BINDING_RECOVERY_REQUIRED'});
 assert.throws(()=>open('open'),{code:'SHOP_BINDING_STORE_LOCKED'});
});
test('E3 metadata changed during temp fsync is never overwritten',async t=>{
 const {open,dir}=setup(t),s=open('create'),target=path.join(dir,'shop-bindings.json');
 const row=await lease(s,a,()=>s.reserve(a)),sync=fs.fsyncSync;let injected=false;
 const m=t.mock.method(fs,'fsyncSync',fd=>{sync(fd);if(!injected){injected=true;fs.writeFileSync(target,'foreign bytes')}});
 try{await assert.rejects(lease(s,a,()=>s.recordCommitted(ident(row),receipt(row))),{code:'SHOP_BINDING_RECOVERY_REQUIRED'})}finally{m.mock.restore()}
 assert.equal(fs.readFileSync(target,'utf8'),'foreign bytes');
 assert.equal(fs.readdirSync(dir).filter(n=>n.endsWith('.tmp')).length,1);
 assert.throws(()=>s.close(),{code:'SHOP_BINDING_RECOVERY_REQUIRED'});
 assert.throws(()=>open('open'),{code:'SHOP_BINDING_STORE_LOCKED'});
});

test('E3.7.53 binding: displaced committed ledger cannot authenticate a stale binding',async t=>{
 const {open,dir}=setup(t),outside=setup(t).dir,s=open('create');
 const row=await lease(s,a,()=>s.reserve(a));
 await lease(s,a,()=>s.recordCommitted(ident(row),receipt(row)));
 const target=path.join(dir,'shop-bindings.json'),kept=path.join(outside,'original'),foreign=path.join(outside,'foreign');
 const before=fs.readFileSync(target);fs.writeFileSync(foreign,'foreign replacement',{mode:0o600});
 const read=fs.readSync,readAll=fs.readFileSync;let swapped=false;
 const exchange=fd=>{
  if(typeof fd==='number'&&!swapped){swapped=true;fs.renameSync(target,kept);fs.renameSync(foreign,target)}
 };
 const m1=t.mock.method(fs,'readSync',(fd,...args)=>{const n=read(fd,...args);exchange(fd);return n});
 const m2=t.mock.method(fs,'readFileSync',(fd,...args)=>{const bytes=readAll(fd,...args);exchange(fd);return bytes});
 try{assert.throws(()=>s.listIntents(),{code:'SHOP_BINDING_RECOVERY_REQUIRED'})}
 finally{m2.mock.restore();m1.mock.restore()}
 assert.equal(swapped,true);assert.deepEqual(fs.readFileSync(kept),before);
 assert.equal(fs.readFileSync(target,'utf8'),'foreign replacement');
 await assert.rejects(lease(s,a,()=>s.recordCommitted(ident(row),receipt(row))),{code:'SHOP_BINDING_RECOVERY_REQUIRED'});
 s.close();
});
test('E3.7.53 binding: pending ledger growth during read is bounded and prevents receipt recording',async t=>{
 const {open,dir}=setup(t),s=open('create');
 const row=await lease(s,a,()=>s.reserve(a)),target=path.join(dir,'shop-bindings.json'),before=fs.readFileSync(target);
 const read=fs.readSync,tail=Buffer.alloc(1024*1024,32);let grown=false,requested=0;
 const m=t.mock.method(fs,'readSync',(fd,buffer,offset,length,position)=>{
  if(!grown){grown=true;fs.appendFileSync(target,tail)}
  requested+=length;return read(fd,buffer,offset,length,position);
 });
 try{assert.throws(()=>s.listIntents(),{code:'SHOP_BINDING_RECOVERY_REQUIRED'})}finally{m.mock.restore()}
 assert.equal(grown,true);assert.equal(requested,before.length+1);
 assert.deepEqual(fs.readFileSync(target),Buffer.concat([before,tail]));
 await assert.rejects(lease(s,a,()=>s.recordCommitted(ident(row),receipt(row))),{code:'SHOP_BINDING_RECOVERY_REQUIRED'});
 s.close();
});
test('E3 a closed shop frees its street for the same account but stays recorded across restart',async t=>{
 const {open}=setup(t);let s=open('create');
 const row=await lease(s,a,()=>s.reserve(a));
 await assert.rejects(lease(s,a,()=>s.recordClosed(ident(row))),{code:'SHOP_BINDING_INTENT_CONFLICT'});
 await lease(s,a,()=>s.recordCommitted(ident(row),receipt(row)));
 assert.throws(()=>s.recordClosed(ident(row)),{code:'SHOP_BINDING_LEASE_REQUIRED'});
 await lease(s,a,()=>s.recordClosed(ident(row)));
 assert.deepEqual(s.listIntents(),[]);assert.equal(s.listClosed()[0].operationId,row.operationId);
 s.close();s=open('open');assert.equal(s.listClosed().length,1);
 const next=await lease(s,a,()=>s.reserve(a));assert.notEqual(next.operationId,row.operationId);
 await assert.rejects(lease(s,a,()=>s.recordCommitted(ident(row),receipt(row))),{code:'SHOP_BINDING_INTENT_CONFLICT'});
 await assert.rejects(lease(s,a,()=>s.recordCommitted(ident(next),receipt(next))),{code:'SHOP_ALREADY_BOUND'});
 await lease(s,a,()=>s.recordCommitted(ident(next),receipt(next,101)));
 s.close();s=open('open');assert.equal(s.listIntents()[0].receipt.shopId,101);assert.equal(s.listClosed().length,1);s.close();
});
