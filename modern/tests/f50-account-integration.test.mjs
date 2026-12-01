// F50 selective D94 test intake: D92 corrected lawful fixture, D93 assertions preserved.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {existsSync} from 'node:fs';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const script=fileURLToPath(new URL('../scripts/dev-local-account.mjs',import.meta.url));
function launch(directory){
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
 const child=fork(script,[],{env:{...env,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 let stdout='',stderr='';
 child.stdout.on('data',b=>{stdout+=b;});
 child.stderr.on('data',b=>{stderr+=b;});
 const exited=once(child,'exit');
 const ready=new Promise((resolve,reject)=>{
  child.stdout.on('data',()=>{const match=stdout.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(match)resolve(match[1]);});
  exited.then(([code])=>reject(Error('account process exited '+code+' '+stderr)),reject);
 });
 // Failure-only launches do not await readiness.
 ready.catch(()=>{});
 return {child,ready,exited,async stop(){if(child.connected)child.disconnect();await exited;},stderr:()=>stderr};
}
function client(origin){
 let cookie='';
 return {setCookie:value=>{cookie=value;},getCookie:()=>cookie,async call(path,body,extra={}){
  const res=await fetch(origin+path,{method:body===undefined?'GET':'POST',headers:{...(cookie?{cookie}:{}),
   ...(body===undefined?{}:{origin,'content-type':'application/json'}),...extra},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const json=await res.json();const wire=JSON.stringify(json);
  for(const secret of ['old_pw','new_pw','ownerCredentials','ownerDirectory','careerProof','remoteaddr','passwordHash'])assert.ok(!wire.includes(secret),secret);
  const issued=res.headers.get('set-cookie');if(issued?.startsWith('akimono_owner=')&&!issued.includes('Max-Age=0'))cookie=issued.split(';')[0];
  return {status:res.status,json};
 }};
}

test('F50 corrected D92 served F39 client uses real account HTTP sweep, receipt, stale revision and source clock',{timeout:120000,skip:!existsSync(new URL('../src/r4-account-entry-static.mjs',import.meta.url))?'D85 static authority not in this historical checkout':false},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-account-f39-'));
 const proc=launch(directory);t.after(async()=>{await proc.stop();await rm(directory,{recursive:true,force:true});});
 const origin=await proc.ready,c=client(origin),a='/api/account';
 const js=await fetch(origin+'/account-entry-client.js');
 assert.equal(js.status,200);
 const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(await js.text()).toString('base64'));
 // Only bridge fetch's cookie jar/origin for Node; every request goes to the
 // actual subprocess, not a synthetic DTO or mocked account publisher.
 const api=createAccountEntryClient(async(path,opts)=>{
   assert.equal(opts.credentials,'same-origin');
   const x=await c.call(path,opts.body===undefined?undefined:JSON.parse(opts.body));
   return {status:x.status,json:async()=>x.json};
 });
 assert.equal((await api.commerce()).kind,'denied');
 assert.equal((await api.register({expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).kind,'ok');
 assert.equal((await api.login({ownerName:'owner',password:'old_pw'})).kind,'ok');
 assert.equal((await c.call(a+'/gift',{expectedRevision:3,itemId:79,useId:0,requestedCount:1})).status,200);
 // Frozen ITEM #79: registration 5, gift map set consumes 2; item-t
 // clips requested count to owned and adds price*count/5 garbage.
 let v=await api.commerce();assert.equal(v.kind,'ok');assert.equal(v.revision,4);
 assert.equal(v.discardOffers.find(o=>o.itemId===79).owned,3);
 const clipped=await api.discard({expectedRevision:4,itemId:79,count:5});
 assert.equal(clipped.kind,'ok');assert.equal(clipped.revision,5);
 assert.deepEqual(clipped.details,{shopId:100,itemId:79,discardedCount:3,stockAfter:0,garbageAdded:6000,timeSpentSeconds:0});
 v=await api.commerce();assert.equal(v.sweep.canSweep,false);assert.equal(v.sweep.garbageKg,0);
 // The gift actually granted #9 and #12, both standard price 10000.
 // Discard each legally acquired map, retaining the original 10000 threshold.
 for(const itemId of [9,12]){
  assert.equal(v.discardOffers.find(o=>o.itemId===itemId).owned,1);
  const discarded=await api.discard({expectedRevision:v.revision,itemId,count:1});
  assert.equal(discarded.kind,'ok');assert.equal(discarded.details.garbageAdded,2000);
  v=await api.commerce();assert.equal(v.kind,'ok');
 }
 const before=v;
 assert.equal(before.revision,7);
 assert.equal(before.sweep.canSweep,true);assert.equal(before.sweep.garbageKg,1);
 assert.equal(before.ownerClock.remainingSeconds,41400);
 const raw=(await c.call(a+'/commerce')).json;
 assert.equal(raw.shop.garbage,10000);assert.equal(raw.nowSeconds-raw.shop.time,before.ownerClock.remainingSeconds);
 const result=await api.sweep({expectedRevision:before.revision,requestedHours:1,shopId:1});
 assert.equal(result.kind,'ok');assert.equal(result.revision,8);
 assert.deepEqual(result.details,{shopId:100,effectiveHours:1,garbageRemoved:10000,timeSpentSeconds:1320});
 const after=await api.commerce();
 assert.equal(after.sweep.garbageKg,0);assert.equal(after.sweep.canSweep,false);
 assert.equal(after.ownerClock.remainingSeconds,before.ownerClock.remainingSeconds-1320);
 assert.deepEqual(await api.sweep({expectedRevision:before.revision,requestedHours:1}),{kind:'denied',code:'REVISION_CONFLICT'});
 assert.deepEqual(await api.commerce(),after);
 assert.equal((await api.logout()).kind,'ok');
 assert.equal((await api.commerce()).kind,'denied');
});

test('F50 preserved D93 served F40/F41 client uses real account market, USE, warehouse and showcase contracts',{timeout:120000,skip:!existsSync(new URL('../src/r4-account-entry-static.mjs',import.meta.url))?'D85 static authority not in this historical checkout':false},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-account-f41-'));
 const proc=launch(directory);t.after(async()=>{await proc.stop();await rm(directory,{recursive:true,force:true});});
 const origin=await proc.ready,c=client(origin);
 const js=await fetch(origin+'/account-entry-client.js');assert.equal(js.status,200);
 const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(await js.text()).toString('base64'));
 const api=createAccountEntryClient(async(path,opts)=>{
   assert.equal(opts.credentials,'same-origin');
   const x=await c.call(path,opts.body===undefined?undefined:JSON.parse(opts.body));
   return {status:x.status,json:async()=>x.json};
 });
 assert.equal((await api.register({expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).kind,'ok');
 assert.equal((await api.login({ownerName:'owner',password:'old_pw'})).kind,'ok');
 let v=await api.commerce();assert.equal(v.kind,'ok');assert.equal(v.revision,3);
 assert.ok(v.warehouse&&!v.warehouse.blocked);assert.ok(v.balance);assert.equal(v.showcase.rows.length,1);
 assert.equal(v.marketOffers.some(o=>o.itemId===13),false);
 assert.equal(v.useOffers.find(o=>o.itemId===13&&o.useId===0).canUse,false);
 const denied=await api.use({expectedRevision:v.revision,itemId:13,useId:0,requestedCount:1});assert.equal(denied.kind,'denied');
 assert.deepEqual(await api.commerce(),v);
 const gift=await api.gift({expectedRevision:v.revision,itemId:79,useId:0,requestedCount:1});assert.equal(gift.kind,'ok');assert.equal(gift.details.shopId,100);
 v=await api.commerce();assert.ok(v.discardOffers.find(o=>o.itemId===9&&o.owned>=1));
 const discarded=await api.discard({expectedRevision:v.revision,itemId:9,count:1});assert.equal(discarded.kind,'ok');assert.equal(discarded.details.discardedCount,1);
 v=await api.commerce();const o=v.marketOffers.find(x=>x.itemId===9);assert.ok(o.canBuy&&o.price>0);
 const before=v;const bought=await api.buy({expectedRevision:v.revision,itemId:9,requestedCount:1,marketShelf:o.shelf,expectedPrice:o.price});
 assert.equal(bought.kind,'ok');assert.equal(bought.details.totalPaid,o.price);
 v=await api.commerce();assert.equal(v.shop.money,before.shop.money-bought.details.totalPaid);
 assert.equal(v.ownerClock.remainingSeconds,before.ownerClock.remainingSeconds-bought.details.timeConsumedSeconds);
 assert.equal((await api.buy({expectedRevision:before.revision,itemId:9,requestedCount:1,marketShelf:o.shelf,expectedPrice:o.price})).kind,'denied');
 assert.deepEqual(await api.commerce(),v);
 const resize=await api.use({expectedRevision:v.revision,itemId:63,useId:1,requestedCount:1});
 assert.equal(resize.kind,'ok');assert.equal(resize.details.moneySpent,20000);
 v=await api.commerce();assert.equal(v.showcase.rows.length,2);assert.equal(v.useOffers.find(o=>o.itemId===63&&o.useId===1).owned,0);
 assert.equal((await api.logout()).kind,'ok');assert.equal((await api.commerce()).kind,'denied');
});
