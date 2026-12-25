import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import http from 'node:http';
import {once} from 'node:events';
import {mkdtemp,rm,readFile,writeFile,readdir} from 'node:fs/promises';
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
// Preserve the exact HTTP request-target, including a trailing empty '?'.
// Fetch/Undici serializes that target as the query-less URL on this runtime.
function rawGet(origin,path){
 return new Promise((resolve,reject)=>{
  const req=http.request({hostname:'127.0.0.1',port:Number(new URL(origin).port),path,method:'GET'},res=>{
   const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('error',reject);res.on('end',()=>{
    try{resolve({status:res.statusCode,json:JSON.parse(Buffer.concat(chunks).toString('utf8'))});}catch(error){reject(error);}
   });
  });req.on('error',reject);req.end();
 });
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

test('D80 actual local account process registration paid purchase password restart and corrupt generation refusal',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-account-local-'));
 const children=[];
 const start=()=>{const proc=launch(directory);children.push(proc);return proc;};
 t.after(async()=>{for(const proc of children)await proc.stop();await rm(directory,{recursive:true,force:true});});
 const first=start(),origin=await first.ready,c=client(origin),a='/api/account';
 {const {menu,...rest}=(await c.call(a+'/status')).json;assert.deepEqual(rest,{ok:true,revision:1});assert.deepEqual(Object.keys(menu).sort(),['activeShops','settlement']);assert.match(menu.settlement,/^\[下次決算 \d\d\/\d\d \d\d:\d\d 還有.+\]$/);}
 assert.equal((await c.call('/api/state')).status,404);
 assert.equal((await c.call(a+'/commerce')).status,401);
 const competing=start();assert.notEqual((await competing.exited)[0],0);
 assert.match(competing.stderr(),/EEXIST/);
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/gift',{expectedRevision:3,itemId:79,useId:0,requestedCount:1})).status,200);
 assert.equal((await c.call(a+'/discard',{expectedRevision:4,itemId:9,count:1})).status,200);
 const offer=(await c.call(a+'/commerce')).json.marketOffers.find(x=>x.itemId===9);
 assert.ok(offer.canBuy&&offer.price>0);
 const paid=await c.call(a+'/buy',{expectedRevision:5,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
 assert.equal(paid.status,200);assert.equal(paid.json.details.totalPaid,offer.price);
 assert.equal((await c.call(a+'/password',{expectedRevision:6,password:'new_pw',confirmation:'new_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'new_pw'})).status,200);
 const before=(await c.call(a+'/commerce')).json,oldCookie=c.getCookie();
 assert.equal(before.shop.id,100);assert.equal(before.revision,8);
 await first.stop();assert.ok(!(await readdir(directory)).includes('.account-server-lock'));
 const second=start(),next=client(await second.ready);next.setCookie(oldCookie);
 assert.equal((await next.call(a+'/status')).json.revision,8);
 assert.equal((await next.call(a+'/commerce')).status,401);
 assert.equal((await next.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,401);
 assert.equal((await next.call(a+'/login',{ownerName:'owner',password:'new_pw'})).status,200);
 const after=(await next.call(a+'/commerce')).json;
 assert.equal(after.revision,9);assert.equal(after.shop.id,before.shop.id);assert.equal(after.shop.money,before.shop.money);
 assert.deepEqual(after.warehouse,before.warehouse);
 assert.equal((await next.call(a+'/reset',{})).status,404);
 await second.stop();
 const files=['world-a.json','world-b.json'].map(n=>join(directory,n));
 const slots=await Promise.all(files.map(p=>readFile(p,'utf8')));
 const newest=JSON.parse(slots[0]).generation>JSON.parse(slots[1]).generation?0:1;
 await writeFile(files[newest],'{"damaged":true}\n');
 const damaged=await Promise.all(files.map(p=>readFile(p,'utf8')));
 const refused=start();assert.notEqual((await refused.exited)[0],0);
 assert.match(refused.stderr(),/ACCOUNT_RECOVERY_REQUIRED/);
 assert.deepEqual(await Promise.all(files.map(p=>readFile(p,'utf8'))),damaged);
 assert.ok(!(await readdir(directory)).includes('.account-server-lock'));
});

test('D80 nonempty directory without account slots is never initialized',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-account-not-fresh-'));
 await writeFile(join(directory,'existing-data'),'preserve');
 const proc=launch(directory);t.after(async()=>{await proc.stop();await rm(directory,{recursive:true,force:true});});
 assert.notEqual((await proc.exited)[0],0);assert.match(proc.stderr(),/ACCOUNT_RECOVERY_REQUIRED/);
 assert.deepEqual(await readdir(directory),['existing-data']);
 assert.equal(await readFile(join(directory,'existing-data'),'utf8'),'preserve');
});


test('D81 stable account source #63 expands showcase through HTTP and replays durable logs',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-account-resize-'));
 const children=[];
 const start=()=>{const proc=launch(directory);children.push(proc);return proc;};
 t.after(async()=>{for(const proc of children)await proc.stop();await rm(directory,{recursive:true,force:true});});
 const first=start(),c=client(await first.ready),a='/api/account';
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const before=(await c.call(a+'/commerce')).json;
 assert.equal(before.shop.id,100);assert.equal(before.shop.showcaseCount,1);
 const offers=before.useOffers.filter(x=>x.itemId===63);
 assert.deepEqual(offers.map(x=>x.useId),[0,1,2,3,4,5,6,7]);
 assert.equal(offers[1].owned,1);
 const body={expectedRevision:before.revision,itemId:63,useId:1,requestedCount:1};
 const outsider=client(await first.ready);
 assert.equal((await outsider.call(a+'/use',body)).status,401);
 for(const invalid of [{...body,shopId:100},{...body,requestedCount:0},{...body,useId:100},{...body,itemId:80}])
  assert.equal((await c.call(a+'/use',invalid)).status,400);
 for(const refused of [{...body,requestedCount:2},{...body,useId:8},{...body,itemId:14}])
  assert.equal((await c.call(a+'/use',refused)).status,409);
 assert.equal((await c.call(a+'/gift',body)).status,400);
 assert.deepEqual((await c.call(a+'/commerce')).json,before);
 const result=await c.call(a+'/use',body);
 assert.equal(result.status,200,JSON.stringify(result.json));
 assert.equal(result.json.details.shopId,100);
 assert.equal(result.json.details.moneySpent,20000);
 assert.equal(result.json.details.timeSpentSeconds,3600);
 assert.equal(result.json.details.showcaseCountBefore,1);
 assert.equal(result.json.details.showcaseCountAfter,2);
 const after=(await c.call(a+'/commerce')).json;
 assert.equal(after.revision,before.revision+1);
 assert.equal(after.shop.money,before.shop.money-20000);
 assert.equal(after.shop.time,before.shop.time+3600);
 assert.equal(after.shop.showcaseCount,2);
 assert.deepEqual(after.shop.showcase,[...before.shop.showcase,0]);
 assert.deepEqual(after.shop.prices,[...before.shop.prices,0]);
 assert.equal(after.useOffers.some(x=>x.itemId===63),false);
 assert.equal((await c.call(a+'/use',body)).status,409);
 assert.equal((await c.call(a+'/use',{...body,expectedRevision:after.revision})).status,409);
 assert.deepEqual((await c.call(a+'/commerce')).json,after);
 const slots=await Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8').then(JSON.parse)));
 const latest=slots.sort((a,b)=>b.generation-a.generation)[0];
 const world=JSON.parse(latest.world);
 assert.equal(world.revision,after.revision);
 const log=world.period.disk.live['log0.cgi'].bytes;
 assert.ok(log.startsWith([world.nowSeconds,3,0,'source shop的展示架已經變成2個了'].join('\t')+'\n'+[world.nowSeconds,0,100,'展示架已經改成2個了'].join('\t')+'\n'),log);
 const oldCookie=c.getCookie();await first.stop();
 const second=start(),next=client(await second.ready);next.setCookie(oldCookie);
 assert.equal((await next.call(a+'/commerce')).status,401);
 assert.equal((await next.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const loaded=(await next.call(a+'/commerce')).json;
 assert.equal(loaded.revision,after.revision+1);
 assert.deepEqual(loaded.shop,after.shop);
 assert.deepEqual(loaded.warehouse,after.warehouse);
});


test('D82 stable account HTTP refuses unowned work book and empty source market without mutating durable state',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-account-work-'));
 const children=[];
 const start=()=>{const proc=launch(directory);children.push(proc);return proc;};
 t.after(async()=>{for(const proc of children)await proc.stop();await rm(directory,{recursive:true,force:true});});
 const first=start(),c=client(await first.ready),a='/api/account';
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const before=(await c.call(a+'/commerce')).json;
 assert.deepEqual(before.useOffers.filter(x=>x.itemId===13),[],'the page of an item needs the item');
 assert.equal(before.marketOffers.some(x=>x.itemId===13),false,'empty original wholesale slots are absent from visible offers');
 const body={expectedRevision:before.revision,itemId:13,useId:0,requestedCount:2};
 const outsider=client(await first.ready);
 assert.equal((await outsider.call(a+'/use',body)).status,401);
 for(const invalid of [{...body,shopId:100},{...body,randomDraws:[0]},{...body,requestedCount:0},{...body,moneyEarned:99999}])
  assert.equal((await c.call(a+'/use',invalid)).status,400);
 assert.equal((await c.call(a+'/gift',body)).status,400);
 assert.equal((await c.call(a+'/use',body)).status,409);
 assert.equal((await c.call(a+'/use',{...body,useId:1})).status,409);
 assert.equal((await c.call(a+'/buy',{expectedRevision:before.revision,itemId:13,requestedCount:1,marketShelf:0,expectedPrice:0})).status,409);
 assert.deepEqual((await c.call(a+'/commerce')).json,before);
 const oldCookie=c.getCookie();await first.stop();
 const second=start(),next=client(await second.ready);next.setCookie(oldCookie);
 assert.equal((await next.call(a+'/status')).json.revision,before.revision);
 assert.equal((await next.call(a+'/commerce')).status,401);
 assert.equal((await next.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const loaded=(await next.call(a+'/commerce')).json;
 assert.equal(loaded.revision,before.revision+1);
 assert.deepEqual(loaded.shop,before.shop);
 assert.deepEqual(loaded.warehouse,before.warehouse);
});

test('D85 F38 same-origin account entry serves only approved static bytes and source owner clock',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-account-entry-'));
 const proc=launch(directory);t.after(async()=>{await proc.stop();await rm(directory,{recursive:true,force:true});});
 const origin=await proc.ready,c=client(origin),a='/api/account';
 const root=new URL('../local-ui/',import.meta.url);
 for(const route of ['/','/account-entry.html','/account-entry.js','/account-entry-client.js','/style.css','/assets/logo.gif',...Array.from({length:25},(_,i)=>'/assets/image/kao/kao'+(i+1)+'.png')]){
  const r=await fetch(origin+route);assert.equal(r.status,200,route);
  assert.equal(r.headers.get('x-content-type-options'),'nosniff');
  assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  const expected=await readFile(new URL(route==='/'?'account-entry.html':route.slice(1),root));
  assert.deepEqual(Buffer.from(await r.arrayBuffer()),expected,route);
 }
 for(const route of ['/api/state','/assets/manifest.json','/assets/image/kao/kao26.png','/account-entry.js?x=1','/world-a.json']){
  assert.equal((await fetch(origin+route)).status,404,route);
 }
 // Raw HTTP path tests bypass URL normalization by fetch. No path alias,
 // encoded traversal, or write method reaches the static file authority.
 const raw=(path,method='GET')=>new Promise((resolve,reject)=>{
  const req=http.request({hostname:'127.0.0.1',port:Number(new URL(origin).port),path,method},res=>{res.resume();res.on('end',()=>resolve(res.statusCode));});
  req.on('error',reject);req.end();
 });
 for(const route of ['/assets/%2e%2e/account-entry.html','/assets/../account-entry.html','/assets/image/kao/kao1.png%00','/assets//logo.gif'])assert.equal(await raw(route),404,route);
 assert.equal(await raw('/account-entry.html','POST'),404);
 assert.equal((await fetch(origin+'/account-entry.html',{headers:{origin:'https://example.invalid'}})).status,403);
 assert.equal((await c.call(a+'/commerce')).status,401);
 {const {menu,...rest}=(await c.call(a+'/status')).json;assert.deepEqual(rest,{ok:true,revision:1});assert.deepEqual(Object.keys(menu).sort(),['activeShops','settlement']);assert.match(menu.settlement,/^\[下次決算 \d\d\/\d\d \d\d:\d\d 還有.+\]$/);}
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const before=(await c.call(a+'/commerce')).json;
 assert.equal(before.ownerClock.source,'r4-frozen-owner-clock.v1');
 assert.equal(before.ownerClock.remainingSeconds,43200);
 assert.equal(before.ownerClock.displaySeconds,43200);
 assert.equal(before.ownerClock.remainingSeconds,before.nowSeconds-before.shop.time);
 assert.equal((await c.call(a+'/gift',{expectedRevision:before.revision,itemId:79,useId:0,requestedCount:1})).status,200);
 const after=(await c.call(a+'/commerce')).json;
 assert.equal(after.ownerClock.remainingSeconds,before.ownerClock.remainingSeconds-1800);
 assert.equal(after.ownerClock.displaySeconds,after.ownerClock.remainingSeconds);
 assert.equal((await c.call(a+'/logout',{})).status,200);
 assert.equal((await c.call(a+'/commerce')).status,401);
});

test('D92 served F39 client uses real account HTTP sweep, receipt, stale revision and source clock',{timeout:120000},async t=>{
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
 // Frozen #79 USE0 consumes two of the five original gift vouchers.
 // item-t clamps the request to three owned vouchers, at 10000/5 each.
 const discarded=await c.call(a+'/discard',{expectedRevision:4,itemId:79,count:5});
 assert.equal(discarded.status,200);assert.equal(discarded.json.details.discardedCount,3);
 assert.equal(discarded.json.details.garbageAdded,6000);
 const below=await api.commerce();
 assert.equal(below.kind,'ok');assert.equal(below.revision,5);
 assert.equal(below.sweep.canSweep,false);assert.equal(below.sweep.garbageKg,0);
 // Two maps legally obtained from the same gift, each original price 10000.
 // Do not inject garbage or alter the original 10000 form threshold.
 for(const [revision,itemId] of [[5,9],[6,14]]){
  const map=await c.call(a+'/discard',{expectedRevision:revision,itemId,count:1});
  assert.equal(map.status,200);assert.equal(map.json.details.discardedCount,1);
  assert.equal(map.json.details.garbageAdded,2000);
 }
 const before=await api.commerce();
 assert.equal(before.kind,'ok');assert.equal(before.revision,7);
 assert.equal(before.sweep.canSweep,true);assert.equal(before.sweep.garbageKg,1);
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

test('D93 served F40/F41 client uses real account market, USE, warehouse and showcase contracts',{timeout:120000},async t=>{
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
 // F86: actual served A52 source owner view, not a fixture or caller-selected owner.
 assert.equal(v.warehouse.source,'r4-frozen-owner-warehouse.v1');assert.equal(v.warehouse.shopId,v.shop.id);
 const slots=['world-a.json','world-b.json'].map(n=>join(directory,n));
 const beforeWarehouse=await Promise.all(slots.map(p=>readFile(p,'utf8')));
 const raw=(await c.call('/api/account/commerce')).json,rawWarehouse=raw.warehouse;
 assert.equal(raw.revision,v.revision);
 assert.equal(rawWarehouse.source,v.warehouse.source);assert.equal(rawWarehouse.shopId,v.shop.id);
 assert.equal(rawWarehouse.marketItems.length,79);
 assert.deepEqual(rawWarehouse.rows,[...rawWarehouse.storageRows,...rawWarehouse.retailRows]);
 const voucher=v.warehouse.rows.find(r=>r.itemId===79);
 assert.equal(voucher.name,'禮物卷');assert.deepEqual(voucher.itemLink,{kind:'item',no:79,bk:'s'});
 assert.deepEqual(voucher.shelfListings,[]);assert.equal(voucher.experiencePercent,null);
 assert.equal((await client(origin).call('/api/account/commerce')).status,401);
 assert.deepEqual(await Promise.all(slots.map(p=>readFile(p,'utf8'))),beforeWarehouse);
 assert.equal(v.marketOffers.some(o=>o.itemId===13),false);
 assert.equal(v.useOffers.some(o=>o.itemId===13),false);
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


test('D102 reserved world factory uses the actual account store and CLI lock',{timeout:120000},async t=>{
 const {getAccountWorldRuntimePin,prepareReservedAccountWorld}=await import('../scripts/dev-local-account.mjs');
 const root=await mkdtemp(join(tmpdir(),'akimono-reserved-world-'));
 const children=[];
 t.after(async()=>{for(const child of children)await child.stop();await rm(root,{recursive:true,force:true});});
 const directory=join(root,'street-a'),worldId='b0ed6849-e110-4cbb-9c63-09ae326adb77';
 const other='aaed6849-e110-4cbb-9c63-09ae326adb77';
 const runtimePin=await getAccountWorldRuntimePin();
 const request={directory,worldId,runtimePin,initialize:false};
 assert.equal(await prepareReservedAccountWorld(request),null);
 assert.deepEqual(await readdir(root),[]);
 for(const pin of [{...runtimePin,settingsVersionId:'other'},{...runtimePin,sourceFingerprint:'0'.repeat(64)},{...runtimePin,ruleModuleId:'other'},{...runtimePin,interpreter:'other'}]){
  await assert.rejects(prepareReservedAccountWorld({...request,runtimePin:pin,initialize:true}),/ACCOUNT_WORLD_SOURCE_PIN_MISMATCH/);
  assert.deepEqual(await readdir(root),[]);
 }
 const expected={worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',generation:1,revision:1,reloadVerified:true};
 assert.deepEqual(await prepareReservedAccountWorld({...request,initialize:true}),expected);
 const slot=join(directory,'world-b.json'),bytes=await readFile(slot);
 const envelope=JSON.parse(bytes),world=JSON.parse(envelope.world);
 assert.equal(world.worldId,worldId);assert.deepEqual(world.shops,[]);
 assert.equal(world.revision,1);assert.ok(world.market);
 assert.deepEqual(await prepareReservedAccountWorld(request),expected);
 assert.deepEqual(await prepareReservedAccountWorld({...request,initialize:true}),expected);
 assert.deepEqual(await readFile(slot),bytes);
 await assert.rejects(prepareReservedAccountWorld({...request,worldId:other,initialize:true}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.deepEqual(await readFile(slot),bytes);
 const server=launch(directory);children.push(server);
 const c=client(await server.ready);
 assert.equal((await c.call('/api/account/status')).json.revision,1);
 await assert.rejects(prepareReservedAccountWorld(request),/EEXIST/);
 assert.equal((await c.call('/api/account/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 await server.stop();
 const after=await prepareReservedAccountWorld(request);
 assert.deepEqual(after,{...expected,generation:2,revision:2});
 assert.deepEqual(await prepareReservedAccountWorld({...request,initialize:true}),after);
 const secondDirectory=join(root,'street-b');
 const second=await prepareReservedAccountWorld({...request,directory:secondDirectory,worldId:other,initialize:true});
 assert.deepEqual(second,{...expected,worldId:other});
 assert.deepEqual(await prepareReservedAccountWorld(request),after);
 const {rename}=await import('node:fs/promises');
 await rename(slot,slot+'.removed');
 await assert.rejects(prepareReservedAccountWorld({...request,initialize:true}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.deepEqual(await readFile(slot+'.removed'),bytes);
 await rename(slot+'.removed',slot);
 const newest=join(directory,'world-a.json');
 const latestBytes=await readFile(newest);
 // Remove the latest slot entirely; the prior generation 1 is still
 // authenticated, but later source disk evidence must fence recovery.
 const outside=join(root,'held-newest');
 await rename(newest,outside);
 for(const initialize of [false,true])
  await assert.rejects(prepareReservedAccountWorld({...request,initialize}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.deepEqual(await readFile(slot),bytes);
 assert.deepEqual(await readFile(outside),latestBytes);
 await rename(outside,newest);
 assert.deepEqual(await prepareReservedAccountWorld(request),after);
 await writeFile(newest,'{"damaged":true}\n');
 const damaged=await readFile(newest);
 await assert.rejects(prepareReservedAccountWorld({...request,initialize:true}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.deepEqual(await readFile(newest),damaged);
 assert.deepEqual(await readFile(slot),bytes);
});

test('D102 reserved factory never creates over an incomplete namespace',{timeout:120000},async t=>{
 const {mkdir,symlink}=await import('node:fs/promises');
 const {getAccountWorldRuntimePin,prepareReservedAccountWorld}=await import('../scripts/dev-local-account.mjs');
 const root=await mkdtemp(join(tmpdir(),'akimono-reservation-partial-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const directory=join(root,'street'),worldId='b0ed6849-e110-4cbb-9c63-09ae326adb77',runtimePin=await getAccountWorldRuntimePin();
 await mkdir(directory,{mode:0o700});
 await writeFile(join(directory,'partial-intent'),'preserve',{mode:0o600});
 for(const initialize of [false,true]){
  await assert.rejects(prepareReservedAccountWorld({directory,worldId,runtimePin,initialize}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
  assert.deepEqual(await readdir(directory),['partial-intent']);
  assert.equal(await readFile(join(directory,'partial-intent'),'utf8'),'preserve');
 }
 const alias=join(root,'alias');await symlink(directory,alias,'dir');
 await assert.rejects(prepareReservedAccountWorld({directory:alias,worldId,runtimePin,initialize:true}),/real and private/);
 assert.deepEqual(await readdir(directory),['partial-intent']);
});


test('D103 reserved world parent fsync uncertainty retains lock and authenticated slot',{timeout:120000,skip:process.platform==='win32'},async t=>{
 const fs=(await import('node:fs')).default;
 const {getAccountWorldRuntimePin,prepareReservedAccountWorld}=await import('../scripts/dev-local-account.mjs');
 const root=await mkdtemp(join(tmpdir(),'akimono-reserved-fsync-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const directory=join(root,'street-a'),worldId='b0ed6849-e110-4cbb-9c63-09ae326adb77';
 const runtimePin=await getAccountWorldRuntimePin(),request={directory,worldId,runtimePin,initialize:true};
 const parent=fs.statSync(root),original=fs.fsyncSync;
 let injected=0;
 try{
  fs.fsyncSync=fd=>{
   const st=fs.fstatSync(fd);
   if(st.dev===parent.dev&&st.ino===parent.ino){injected++;throw Error('test-only parent fsync fault');}
   return original(fd);
  };
  await assert.rejects(prepareReservedAccountWorld(request),{code:'ACCOUNT_PUBLICATION_UNCERTAIN'});
 }finally{fs.fsyncSync=original;}
 assert.equal(injected,1);
 const slot=join(directory,'world-b.json'),before=await readFile(slot);
 assert.equal(JSON.parse(JSON.parse(before).world).worldId,worldId);
 assert.ok((await readdir(directory)).includes('.account-server-lock'));
 for(const initialize of [false,true])
  await assert.rejects(prepareReservedAccountWorld({...request,initialize}),{code:'EEXIST'});
 assert.deepEqual(await readFile(slot),before);
 // Simulated operator inspection is outside production automation. This
 // test owns the sole process, has restored fsync, and explicitly removes
 // the preserved lock before a fresh authenticated inspection.
 fs.rmdirSync(join(directory,'.account-server-lock'));
 const verified=await prepareReservedAccountWorld({...request,initialize:false});
 assert.equal(verified.generation,1);assert.equal(verified.revision,1);
 assert.deepEqual(await readFile(slot),before);
});


// new.cgi: DTlasttime=NOW_TIME only for the first shop; foundation and
// lastlogin use NOW_TIME, action time starts 12h earlier. The 300s strict
// source gate and 36h partition (JST minus 6h) use the reset lasttime.
// Read the committed signed generation, not an injected server clock.
async function firstRegistrationSchedule(directory,scheduled,lower,upper){
 const prior=JSON.parse(await readFile(join(directory,'world-b.json'),'utf8'));
 const saved=JSON.parse(await readFile(join(directory,'world-a.json'),'utf8'));
 assert.equal(saved.generation,2);assert.equal(prior.generation,1);
 const w=JSON.parse(saved.world),old=JSON.parse(prior.world),s=w.shops[0];
 assert.equal(w.revision,2);assert.equal(w.shops.length,1);
 assert.ok(w.nowSeconds>old.nowSeconds,'delayed first registration must reset DTlasttime');
 assert.ok(w.nowSeconds>=lower&&w.nowSeconds<=upper,'server-observed registration timestamp');
 assert.equal(s.foundation,w.nowSeconds);assert.equal(s.lastlogin,w.nowSeconds);
 assert.equal(s.time,w.nowSeconds-43200);
 assert.equal(w.period.disk.live['play.cgi'].mtime,w.nowSeconds);
 assert.equal(w.period.disk.live['lasttime.cgi'].mtime,w.nowSeconds);
 assert.equal(Number(w.period.disk.live['play.cgi'].bytes.split('\n')[0].split(',')[0]),w.nowSeconds);
 assert.equal(w.period.settledCount,old.period.settledCount);
 assert.equal(w.period.lastSettledBoundarySeconds,old.period.lastSettledBoundarySeconds);
 assert.deepEqual(w.market,old.market);
 const nextSourceCheckAtSeconds=w.nowSeconds+301;
 const nextSettlementAtSeconds=w.nowSeconds+129600-((w.nowSeconds+10800)%129600);
 assert.ok(nextSourceCheckAtSeconds>scheduled.nextSourceCheckAtSeconds);
 return {...scheduled,generation:2,worldRevision:2,nextSourceCheckAtSeconds,nextSettlementAtSeconds};
}

test('D108 reserved serving drains private managed registration and preserves authenticated schedule and receipt',{timeout:120000},async t=>{
 const {realpath}=await import('node:fs/promises');
 const {getAccountWorldRuntimePin,prepareReservedAccountWorld,startReservedAccountServer,readReservedAccountWorldSchedule}=await import('../scripts/dev-local-account.mjs');
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-reserved-serving-')));
 const handles=[];
 t.after(async()=>{for(const h of handles)await h.close();await rm(root,{recursive:true,force:true});});
 const worldId='b0ed6849-e110-4cbb-9c63-09ae326adb77',other='aaed6849-e110-4cbb-9c63-09ae326adb77';
 const directory=join(root,'street-a'),runtimePin=await getAccountWorldRuntimePin();
 const scope={worldId,ruleModuleId:'standard-street'};
 const reservation={directory,worldId,runtimePin};
 await assert.rejects(startReservedAccountServer(reservation),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.deepEqual(await readdir(root),[]);
 const initial=await prepareReservedAccountWorld({...reservation,initialize:true});
 const initialBytes=await readFile(join(directory,'world-b.json'));
 await assert.rejects(startReservedAccountServer({...reservation,worldId:other}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 await assert.rejects(startReservedAccountServer({...reservation,runtimePin:{...runtimePin,sourceFingerprint:'0'.repeat(64)}}),/ACCOUNT_WORLD_SOURCE_PIN_MISMATCH/);
 assert.deepEqual(await readFile(join(directory,'world-b.json')),initialBytes);
 const start=async options=>{const h=await startReservedAccountServer({...reservation,...options});handles.push(h);return h;};
 // E2.10 legacy reserved-serving signature still works, but the managed
 // registration methods are not present without the D106 trusted composition.
 const standalone=await start({});
 assert.deepEqual(standalone.receipt,initial);
 assert.equal(standalone.registerPlatformOwner,undefined);
 assert.equal(standalone.inspectPlatformRegistration,undefined);
 const scheduled=standalone.readCommittedSchedule(scope);
 assert.equal(scheduled.generation,1);assert.equal(scheduled.worldRevision,1);
 assert.equal(scheduled.state,'verified');
 await assert.rejects(startReservedAccountServer(reservation),{code:'EEXIST'});
 await standalone.close();
 assert.deepEqual(await readReservedAccountWorldSchedule(reservation),scheduled);
 assert.throws(()=>standalone.readCommittedSchedule(scope),{code:'ACCOUNT_SERVER_CLOSING'});
 const context={};
 // Controlled private E admission fixture, not production master-account
 // authentication or spoofed player HTTP IP. The genuine adapter is E-owned.
 const platformRegistration={operatingStreetId:'street-a',settingsVersionId:'standard-street-source-v1',
  authorizeIntent:({context:c})=>c===context};
 const h=await start({platformRegistration}),c=client(h.origin);
 const intent={operatingStreetId:'street-a',accountId:'account-owner',worldId,ruleModuleId:'standard-street',
  settingsVersionId:'standard-street-source-v1',operationId:'22222222-2222-4222-8222-222222222222'};
 const body={expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'};
 const args={context,intent,request:{client:{ip:'127.0.0.1',userAgent:'controlled E composition',mobile:false}},body};
 assert.deepEqual(h.receipt,initial);
 assert.deepEqual(h.readCommittedSchedule(scope),scheduled);
 assert.throws(()=>h.readCommittedSchedule({...scope,worldId:other}),/trusted account authority/);
 assert.equal(h.inspectPlatformRegistration(args),null);
 assert.throws(()=>h.inspectPlatformRegistration({...args,context:{}}),{code:'PLATFORM_REGISTRATION_DENIED'});
 assert.equal((await h.registerPlatformOwner({...args,context:{}})).code,'PLATFORM_REGISTRATION_DENIED');
 assert.equal((await c.call('/api/account/register',body)).json.code,'PLATFORM_REGISTRATION_REQUIRED');
 assert.equal((await c.call('/api/account/register-platform-owner',body)).status,404);
 assert.equal((await c.call('/api/account/schedule')).status,404);
 assert.deepEqual(await readFile(join(directory,'world-b.json')),initialBytes);
 await new Promise(resolve=>setTimeout(resolve,1100));
 const lower=Math.floor(Date.now()/1000);
 const pending=h.registerPlatformOwner(args);
 const closing=h.close();
 assert.equal(h.close(),closing);
 assert.throws(()=>h.inspectPlatformRegistration(args),{code:'ACCOUNT_SERVER_CLOSING'});
 await assert.rejects(h.registerPlatformOwner(args),{code:'ACCOUNT_SERVER_CLOSING'});
 assert.ok((await readdir(directory)).includes('.account-server-lock'));
 const committed=await pending;
 const upper=Math.floor(Date.now()/1000);
 const receipt={...intent,shopId:100,generation:2,revision:2,state:'committed',reloadVerified:true};
 assert.deepEqual(committed,{ok:true,code:'COMMITTED',receipt});
 await closing;
 assert.ok(!(await readdir(directory)).includes('.account-server-lock'));
 assert.equal((await prepareReservedAccountWorld({...reservation,initialize:false})).generation,2);
 const registeredSchedule=await firstRegistrationSchedule(directory,scheduled,lower,upper);
 assert.deepEqual(await readReservedAccountWorldSchedule(reservation),registeredSchedule);
 await assert.rejects(startReservedAccountServer(reservation),/trusted account authority/);
 const restarted=await start({platformRegistration}),next=client(restarted.origin);
 assert.equal(restarted.receipt.generation,2);
 assert.deepEqual(restarted.inspectPlatformRegistration(args),receipt);
 assert.deepEqual(await restarted.registerPlatformOwner(args),{ok:true,code:'PLATFORM_REGISTRATION_ALREADY_COMMITTED',receipt});
 assert.throws(()=>h.readCommittedSchedule(scope),{code:'ACCOUNT_SERVER_CLOSING'});
 assert.equal((await next.call('/api/account/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const commerce=await next.call('/api/account/commerce');
 assert.equal(commerce.status,200);assert.equal(commerce.json.shop.id,100);assert.equal(commerce.json.shop.money,100000);
 assert.equal(commerce.json.revision,3);
 assert.deepEqual(restarted.inspectPlatformRegistration(args),receipt);
 assert.deepEqual(restarted.readCommittedSchedule(scope),{...registeredSchedule,generation:3,worldRevision:3});
 await restarted.close();
});

test('D110 B integration: committed street lists actual HTTP shelf state, session, save and restart',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-b-street-lists-'));
 const children=[];
 const start=()=>{const proc=launch(directory);children.push(proc);return proc;};
 t.after(async()=>{for(const proc of children)await proc.stop();await rm(directory,{recursive:true,force:true});});
 const first=start(),origin=await first.ready,c=client(origin),a='/api/account',route=a+'/street-lists';
 const denied=client(origin);
 assert.equal((await denied.call(route)).status,401);
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 let view=(await c.call(a+'/commerce')).json;
 const empty=await c.call(route);
 assert.equal(empty.status,200);
 assert.deepEqual(empty.json.products.rows,[]);
 assert.equal(empty.json.shops.groups[0].shopId,view.shop.id);
 assert.deepEqual(empty.json.shops.groups[0].rows,[]);
 assert.equal((await c.call(a+'/showcase',{expectedRevision:view.revision,shelf:0,itemId:79,per:100,priceOverride:10000})).status,200);
 view=(await c.call(a+'/commerce')).json;
 assert.equal(view.shop.showcase[0],79);
 const files=['world-a.json','world-b.json'].map(n=>join(directory,n));
 const bytes=()=>Promise.all(files.map(n=>readFile(n,'utf8')));
 const before=await bytes();
 const response=await c.call(route);
 assert.equal(response.status,200);
 const dto=response.json;
 assert.equal(dto.revision,view.revision);
 assert.equal(dto.scope,'stable-independent-desktop');
 assert.equal(dto.peerPurchaseAvailable,false);
 assert.equal(dto.products.committable,false);assert.equal(dto.shops.committable,false);
 assert.deepEqual(dto.products.itemOptions,[0,79]);
 assert.equal(dto.products.rows.length,1);
 assert.equal(dto.shops.groups.length,1);
 const row=dto.products.rows[0],shopRow=dto.shops.groups[0].rows[0];
 assert.equal(row.shopId,view.shop.id);
 assert.equal(row.shopname,'source shop');
 assert.equal(row.itemId,79);assert.equal(row.price,view.shop.prices[0]);assert.ok(row.stock>0);
 assert.equal(row.buy,null);assert.equal(shopRow.buy,null);
 assert.equal(row.sourceBuyIntent.buy,[view.shop.id,0,79].join('!'));
 assert.equal(shopRow.sourceBuyIntent.bk,'p!0');
 assert.equal(shopRow.stock,row.stock);assert.equal(shopRow.price,row.price);
 assert.deepEqual(Object.keys(row).sort(),['buy','guild','itemId','itemType','name','price','rank','scale','shopId','shopname','slot','sold','sourceBuyIntent','stock'].sort());
 const raw=JSON.stringify(dto);
 for(const secret of ['ownerName','nowSeconds','money','ownerCredentials','ownerDirectory','careerProof','remoteaddr','passwordHash','lastlogin'])assert.ok(!raw.includes('"'+secret+'"'),secret);
 assert.equal((await c.call(route+'?actor=100')).status,404);
 assert.equal((await c.call(route,{})).status,404);
 assert.equal((await c.call(route,undefined,{origin:'https://invalid.example'})).status,403);
 denied.setCookie('akimono_owner='+'0'.repeat(64));
 assert.equal((await denied.call(route)).status,401);
 assert.deepEqual(await bytes(),before);
 assert.equal((await c.call(a+'/status')).json.revision,view.revision);
 const cookie=c.getCookie();await first.stop();
 const second=start(),next=client(await second.ready);
 next.setCookie(cookie);assert.equal((await next.call(route)).status,401);
 assert.equal((await next.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const after=await next.call(route);assert.equal(after.status,200);
 assert.equal(after.json.revision,dto.revision+1);
 assert.deepEqual(after.json.products,dto.products);assert.deepEqual(after.json.shops,dto.shops);
});

test('B integration: guest and canonical source street list selectors use the committed world',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-b-street-guest-'));
 const proc=launch(directory);t.after(async()=>{await proc.stop();await rm(directory,{recursive:true,force:true});});
 const origin=await proc.ready,c=client(origin),visitor=client(origin),a='/api/account',route=a+'/street-lists',publicRoute=route+'/public';
 const initial=await visitor.call(publicRoute);
 assert.equal(initial.status,200);assert.equal(initial.json.guest,true);assert.deepEqual(initial.json.products.rows,[]);
 assert.deepEqual(initial.json.shops.groups,[]);assert.equal(initial.json.revision,1);
 assert.equal((await visitor.call(route)).status,401);
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 let commerce=(await c.call(a+'/commerce')).json;
 assert.equal((await c.call(a+'/showcase',{expectedRevision:commerce.revision,shelf:0,itemId:79,per:100,priceOverride:10000})).status,200);
 commerce=(await c.call(a+'/commerce')).json;
 const files=['world-a.json','world-b.json'].map(n=>join(directory,n));
 const bytes=()=>Promise.all(files.map(n=>readFile(n,'utf8')));
 const before=await bytes(),owner=await c.call(route+'?tp=0'),pub=await visitor.call(publicRoute);
 assert.equal(owner.status,200);assert.equal(pub.status,200);
 assert.equal(owner.json.guest,false);assert.equal(pub.json.guest,true);
 assert.equal(pub.json.revision,commerce.revision);assert.equal(pub.json.peerPurchaseAvailable,false);
 const row=owner.json.products.rows[0],publicRow=pub.json.products.rows[0],id=commerce.shop.id;
 assert.equal(row.itemId,79);assert.ok(row.stock>0);assert.ok(row.sourceBuyIntent);
 assert.deepEqual(publicRow,{...row,sourceBuyIntent:null});
 assert.equal(pub.json.shops.groups[0].rows[0].sourceBuyIntent,null);
 assert.deepEqual(pub.json.products.shopChoices,[{id,selected:false,name:'source shop'}]);
 assert.deepEqual(owner.json.products.shopChoices,[]);
 assert.deepEqual(pub.json.products.itemChoices.map(x=>x.id),[0,79]);
 assert.equal(pub.json.products.itemChoices[1].name,row.name);
 assert.deepEqual(pub.json.typeChoices.map(x=>x.id),Array.from({length:11},(_,i)=>i));
 const type=row.itemType;
 assert.ok(type>=1&&type<=10);
 const filtered=await visitor.call(publicRoute+'?tp='+type+'&itn=79&ds='+id+'&senditem='+id+'&productPage=100&shopPage=5');
 assert.equal(filtered.status,200);assert.equal(filtered.json.products.rows.length,1);
 assert.equal(filtered.json.products.pageInfo[0],0);
 assert.deepEqual(filtered.json.shops.pageInfo,[0,0,0,0,0,0]);
 assert.equal(filtered.json.products.shopChoices[0].selected,true);
 const other=await c.call(route+'?tp='+(type===1?2:1));
 assert.equal(other.status,200);assert.deepEqual(other.json.products.rows,[]);
 assert.deepEqual(other.json.products.itemOptions,[0]);
 assert.equal(other.json.shops.groups[0].rows.length,1);
 const missing=await visitor.call(publicRoute+'?itn=1');
 assert.equal(missing.status,200);assert.deepEqual(missing.json.products.rows,[]);
 assert.equal((await visitor.call(publicRoute+'?ds=999')).status,400);
 for(const query of ['tp=11','itn=80','tp=1&tp=2','tp=-1','tp=01','tp=%31','actor=100','guest=1','time=123','ds=9007199254740992','tp=1&','x=0'])
  assert.equal((await visitor.call(publicRoute+'?'+query)).status,404,query);
 // Guest route is explicit and never accepts an owner cookie, including
 // malformed or expired credentials. Existing owner route stays authenticated.
 assert.equal((await c.call(publicRoute)).status,401);
 for(const cookie of ['akimono_owner=','akimono_owner=invalid','akimono_owner='+'0'.repeat(64),'akimono_owner='+'0'.repeat(64)+'; akimono_owner=invalid']){
  visitor.setCookie(cookie);assert.equal((await visitor.call(publicRoute)).status,401);
 }
 visitor.setCookie('');
 assert.equal((await visitor.call(publicRoute,{})).status,404);
 assert.equal((await visitor.call(publicRoute,undefined,{origin:'https://invalid.example'})).status,403);
 for(const key of ['ownerName','nowSeconds','money','ownerCredentials','ownerDirectory','careerProof','remoteaddr','passwordHash','lastlogin','platformBinding','operationId'])
  assert.ok(!JSON.stringify(pub.json).includes('"'+key+'"'),key);
 assert.deepEqual(await bytes(),before);
 assert.equal((await c.call(a+'/status')).json.revision,commerce.revision);
});

test('F97 native awards reads only committed same street rows',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-f97-awards-'));
 const proc=launch(directory);t.after(async()=>{await proc.stop();await rm(directory,{recursive:true,force:true});});
 const origin=await proc.ready,c=client(origin),guest=client(origin),a='/api/account',route=a+'/news-awards',pub=route+'/public';
 const initial=await guest.call(pub);assert.equal(initial.status,200);assert.equal(initial.json.revision,1);assert.deepEqual(initial.json.awards.rows,[]);
 assert.equal((await guest.call(route)).status,401);
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'award shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const commerce=(await c.call(a+'/commerce')).json;
 const bytes=()=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
 const before=await bytes(),owner=await c.call(route),visitor=await guest.call(pub);
 assert.equal(owner.status,200);assert.equal(visitor.status,200);
 assert.equal(owner.json.revision,commerce.revision);assert.equal(visitor.json.revision,commerce.revision);
 assert.equal(owner.json.guest,false);assert.equal(visitor.json.guest,true);assert.deepEqual(owner.json.awards,visitor.json.awards);
 assert.equal(visitor.json.awards.rows.length,8);
 assert.deepEqual(visitor.json.awards.rows.map(r=>r.key),['most-wins','top-tax','richest','poorest','highest-maintenance','most-garbage','most-popular','least-popular']);
 for(const row of visitor.json.awards.rows){assert.equal(row.shopId,commerce.shop.id);assert.equal(row.shopName,'award shop');assert.equal(row.ownerName,'owner');assert.equal(row.icon,'3');}
 assert.equal(visitor.json.awards.rows[2].value,visitor.json.awards.rows[3].value);
 for(const q of ['','ownerId=100','page=0','mobile=1'])assert.equal((await rawGet(origin,pub+'?'+q)).status,404,q);
 assert.equal((await c.call(pub)).status,401);guest.setCookie('akimono_owner=invalid');assert.equal((await guest.call(pub)).status,401);guest.setCookie('');
 assert.equal((await guest.call(pub,{})).status,404);
 assert.deepEqual(await bytes(),before);assert.equal((await c.call(a+'/status')).json.revision,commerce.revision);
});

test('F91 native newspaper reads committed source logs with guest privacy and literal search',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-f91-news-'));
 const proc=launch(directory);t.after(async()=>{await proc.stop();await rm(directory,{recursive:true,force:true});});
 const origin=await proc.ready,c=client(origin),guest=client(origin),a='/api/account',route=a+'/news',pub=route+'/public';
 const initial=await guest.call(pub);assert.equal(initial.status,200);assert.equal(initial.json.revision,1);assert.equal(initial.json.news.guest,true);assert.deepEqual(initial.json.news.rows,[]);
 assert.ok(initial.json.news.emptyRow);assert.equal((await guest.call(route)).status,401);assert.equal((await guest.call(route+'/topic')).status,401);
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 let v=(await c.call(a+'/commerce')).json;
 assert.equal((await c.call(a+'/showcase',{expectedRevision:v.revision,shelf:0,itemId:79,per:100,priceOverride:10000})).status,200);
 v=(await c.call(a+'/commerce')).json;
 const bytes=()=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
 const before=await bytes(),owner=await c.call(route),visitor=await guest.call(pub),topic=await c.call(route+'/topic');
 assert.equal(owner.status,200);assert.equal(visitor.status,200);assert.equal(topic.status,200);
 assert.equal(owner.json.revision,v.revision);assert.equal(visitor.json.revision,v.revision);assert.equal(topic.json.revision,v.revision);
 const privateRows=owner.json.news.rows.filter(r=>r.private);assert.ok(privateRows.some(r=>r.message.includes('禮物卷')&&r.message.includes('陳列')));
 assert.ok(visitor.json.news.rows.every(r=>!r.private));assert.ok(!visitor.json.news.rows.some(r=>privateRows.some(p=>p.message===r.message)));
 const match=await c.call(route+'?keyword='+encodeURIComponent('禮物卷')+'&page=999');
 assert.equal(match.status,200);assert.equal(match.json.news.page,0);assert.ok(match.json.news.rows.some(r=>r.private&&r.message.includes('陳列')));
 const none=await guest.call(pub+'?keyword='+encodeURIComponent('禮物卷'));
 assert.equal(none.status,200);assert.ok(none.json.news.rows.every(r=>!r.private));assert.ok(!none.json.news.rows.some(r=>privateRows.some(p=>p.message===r.message)));
 const quote=await guest.call(pub+'?keyword=O%27Reilly');
 assert.equal(quote.status,200);assert.equal(quote.json.news.search.keyword,"O'Reilly");assert.ok(quote.json.news.rows.every(r=>!r.private));
 assert.equal(topic.json.news.topic,true);assert.equal(topic.json.news.pageRows,10);assert.equal(topic.json.news.search,null);
 for(const q of ['mode=4','page=-1','page=01','page=9007199254740992','keyword=%','keyword=%00','keyword=a&keyword=b','ownerId=100','target=%FF','']){
  const response=await rawGet(origin,pub+'?'+q);assert.equal(response.status,404,'raw query '+JSON.stringify(q));
  if(q!=='')assert.equal((await guest.call(pub+'?'+q)).status,404,'fetch query '+JSON.stringify(q));
 }
 assert.equal((await guest.call(pub)).status,200,'query-less public route remains valid');
 assert.equal((await c.call(route+'/topic?page=0')).status,404);assert.equal((await c.call(pub)).status,401);guest.setCookie('akimono_owner=invalid');assert.equal((await guest.call(pub)).status,401);guest.setCookie('');
 assert.equal((await guest.call(pub,{})).status,404);
 for(const response of [owner,visitor,topic])for(const row of response.json.news.rows)assert.ok(!Object.hasOwn(row,'wire')&&!Object.hasOwn(row,'id'));
 for(const key of ['ownerCredentials','careerProof','passwordHash','remoteaddr','ownerDirectory'])assert.ok(!JSON.stringify(visitor.json).includes('"'+key+'"'),key);
 assert.deepEqual(await bytes(),before);assert.equal((await c.call(a+'/status')).json.revision,v.revision);
});

test('F88 native source market survey committed owner and guest reads',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-f88-survey-'));
 const proc=launch(directory);t.after(async()=>{await proc.stop();await rm(directory,{recursive:true,force:true});});
 const origin=await proc.ready,c=client(origin),guest=client(origin),a='/api/account',route=a+'/market-survey',pub=route+'/public';
 const initial=await guest.call(pub);assert.equal(initial.status,200);assert.equal(initial.json.revision,1);assert.deepEqual(initial.json.survey.rows,[]);
 assert.equal((await guest.call(route)).status,401);
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 let v=(await c.call(a+'/commerce')).json;
 assert.equal((await c.call(route)).json.survey.total,0);
 assert.equal((await c.call(a+'/showcase',{expectedRevision:v.revision,shelf:0,itemId:79,per:100,priceOverride:10000})).status,200);
 v=(await c.call(a+'/commerce')).json;
 const bytes=()=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
 const before=await bytes(),owner=await c.call(route),visitor=await guest.call(pub);
 assert.equal(owner.status,200);assert.equal(visitor.status,200);
 assert.equal(owner.json.revision,v.revision);assert.equal(visitor.json.revision,v.revision);
 assert.equal(owner.json.guest,false);assert.equal(visitor.json.guest,true);
 const s=owner.json.survey;assert.equal(s.source,'r4-frozen-market-survey.v1');assert.equal(s.total,1);
 const row=s.rows[0];assert.equal(row.itemId,79);assert.equal(row.marketPrice,10000);assert.equal(row.lowestPrice,10000);assert.equal(row.highestPrice,10000);
 assert.deepEqual(visitor.json.survey.rows,s.rows);
 assert.equal(s.shopSearch.options.length,1);assert.equal(visitor.json.survey.shopSearch.options[1].shopId,v.shop.id);
 const w=v.warehouse.marketItems.find(r=>r.itemId===79);assert.equal(row.supplyPoint,w.supplyPoint);
 const filtered=await guest.call(pub+'?page=999&tp='+row.typeId+'&itn=79&senditem='+v.shop.id);
 assert.equal(filtered.status,200);assert.equal(filtered.json.survey.page,0);assert.equal(filtered.json.survey.productSearch.options[1].selected,true);assert.equal(filtered.json.survey.shopSearch.options[1].selected,true);
 for(const q of ['page=-1','tp=11','itn=80','tp=1&tp=2','actor=100','page=01','page=9007199254740992','x=0','']){
  const response=await rawGet(origin,pub+'?'+q);assert.equal(response.status,404,'raw query '+JSON.stringify(q));
  if(q!=='')assert.equal((await guest.call(pub+'?'+q)).status,404,'fetch query '+JSON.stringify(q));
 }
 assert.equal((await guest.call(pub)).status,200,'query-less public route remains valid');
 assert.equal((await c.call(pub)).status,401);guest.setCookie('akimono_owner=invalid');assert.equal((await guest.call(pub)).status,401);guest.setCookie('');
 assert.equal((await guest.call(pub,{})).status,404);
 for(const key of ['ownerName','money','ownerCredentials','careerProof','remoteaddr','passwordHash','count','owned','nowSeconds'])assert.ok(!JSON.stringify(visitor.json).includes('"'+key+'"'),key);
 assert.deepEqual(await bytes(),before);assert.equal((await c.call(a+'/status')).json.revision,v.revision);
 assert.equal((await c.call(a+'/showcase',{expectedRevision:v.revision,shelf:0,itemId:0,per:100,priceOverride:0})).status,200);
 assert.deepEqual((await guest.call(pub)).json.survey.rows,[]);
});

test('B integration: original palace audience reads signed play wire and hides ungranted mission',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-b-palace-view-'));
 const children=[];
 const start=()=>{const proc=launch(directory);children.push(proc);return proc;};
 t.after(async()=>{for(const proc of children)await proc.stop();await rm(directory,{recursive:true,force:true});});
 const first=start(),origin=await first.ready,c=client(origin),visitor=client(origin),a='/api/account',route=a+'/palace';
 assert.equal((await visitor.call(route)).status,401);
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const view=(await c.call(a+'/commerce')).json;
 const files=['world-a.json','world-b.json'].map(n=>join(directory,n));
 const bytes=()=>Promise.all(files.map(n=>readFile(n,'utf8')));
 const before=await bytes(),slot=before.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0],world=JSON.parse(slot.world);
 assert.equal(world.period.disk.live['play.cgi'].bytes.split('\n')[4],'');
 assert.equal(world.revision,view.revision);
 const response=await c.call(route),dto=response.json;
 assert.equal(response.status,200);
 assert.deepEqual(dto,{ok:true,code:'PALACE_VIEW',revision:view.revision,scope:'stable-independent-desktop',
   shopName:'source shop',ownerName:'owner',point:world.shops[0].point,requiredPoint:20000,
   audience:'denied',canMeet:false,dignity:null,mission:null,canComplete:false,sourceSubmitVisible:false,submissionAvailable:false});
 assert.ok(dto.point<20000);
 // Independent original Perl GetDTPoint / palace.cgi uses the actual
 // committed shop. Oracle receives a copy only; no save data is changed.
 const {execFileSync}=await import('node:child_process');
 const probe=fileURLToPath(new URL('./original-perl/original-r4-palace-multishop-probe.pl',import.meta.url));
 const oracle=JSON.parse(execFileSync('perl',[probe],{input:JSON.stringify({
   shops:world.shops,town:{},actorId:world.shops[0].id,sample:0,cachedPoint:world.shops[0].point}),encoding:'utf8',timeout:30000}));
 assert.equal(oracle.canMeet,Number(dto.canMeet));
 assert.equal(oracle.canComplete,Number(dto.canComplete));
 assert.equal(oracle.task,0);assert.equal(oracle.drawCount,0);
 for(const key of ['ownerCredentials','ownerDirectory','careerProof','remoteaddr','passwordHash','platformBinding','operationId','itemId','townData'])
   assert.ok(!JSON.stringify(dto).includes('"'+key+'"'),key);
 for(const query of ['point=20000','evt=5','actor=100','time=123'])
   assert.equal((await c.call(route+'?'+query)).status,404);
 assert.equal((await c.call(route,{expectedRevision:view.revision})).status,404);
 assert.equal((await c.call(a+'/palace-complete',{expectedRevision:view.revision})).status,404);
 assert.equal((await c.call(route,undefined,{origin:'https://invalid.example'})).status,403);
 visitor.setCookie('akimono_owner='+'0'.repeat(64));assert.equal((await visitor.call(route)).status,401);
 assert.deepEqual(await bytes(),before);
 assert.equal((await c.call(a+'/status')).json.revision,view.revision);
 const cookie=c.getCookie();await first.stop();
 const second=start(),next=client(await second.ready);
 next.setCookie(cookie);assert.equal((await next.call(route)).status,401);
 assert.equal((await next.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const after=await next.call(route);assert.equal(after.status,200);
 assert.deepEqual(after.json,{...dto,revision:dto.revision+1});
});

test('B controlled palace DTO: exact audience threshold, all six source tasks and inventory boundary (not player acquisition)',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-b-palace-dto-'));
 const proc=launch(directory);t.after(async()=>{await proc.stop();await rm(directory,{recursive:true,force:true});});
 const c=client(await proc.ready),a='/api/account';
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const files=['world-a.json','world-b.json'].map(n=>join(directory,n)),bytes=()=>Promise.all(files.map(n=>readFile(n,'utf8')));
 const before=await bytes(),original=JSON.parse(before.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0].world);
 const {loadNormalCommerceAuditSources}=await import('./support/r4-source-inputs.mjs');
 const {normalizeLocalSourceText}=await import('../src/local-source-text.mjs');
 const {createStandardStreetModule}=await import('../src/standard-street-module.mjs');
 const {reviewAccountStreetLists}=await import('../src/b-account-street-lists.mjs');
 const {reviewAccountPalace,projectAccountPalace}=await import('../src/b-account-palace-read.mjs');
 const {reviewPeriodPlay,parsePeriodPlay,serializePeriodPlay}=await import('../src/original-r4-period-play-file.mjs');
 const {reviewTownFiles}=await import('../src/original-r4-town-files.mjs');
 const {calculateSourceShopPoint}=await import('../src/original-period-solo-sort.mjs');
 const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
 const read=async p=>normalizeLocalSourceText(await readFile(new URL(p,import.meta.url),'utf8'));
 const streetModule=createStandardStreetModule({...sources,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedMarketCommerce:true});
 const streetReview=reviewAccountStreetLists({streetModule,itemDsl:sources.itemDsl,sources:{
   product:await read('./original-perl/pinned-shop-a.cgi'),shop:await read('./original-perl/pinned-shop-b.cgi'),
   page:await read('./original-perl/pinned-street-shop-page.cgi'),config:sources.originalConfigSource,read:sources.originalDataReadSource}});
 const palaceSources={view:await read('./original-perl/pinned-palace.cgi'),handler:await read('./original-perl/pinned-palace-s.cgi'),
   palaceConfig:await read('../../custom/inc-palace.cgi'),read:sources.originalDataReadSource,write:sources.originalDataWriteSource,
   detail:sources.originalDetailSource,custom:sources.originalCustomSource,config:sources.originalConfigSource};
 const review=reviewAccountPalace(palaceSources);
 const townReview=reviewTownFiles({custom:palaceSources.custom,read:palaceSources.read,write:palaceSources.write});
 const reviewed=reviewPeriodPlay({writeSource:palaceSources.write,incFuncSource:palaceSources.read,detailSource:palaceSources.detail,configSource:palaceSources.config},
   {crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true});
 const actor={worldId:original.worldId,streetId:original.streetId,revision:original.revision,shopId:original.shops[0].id,ownerName:original.shops[0].name};
 const tasks=[[57,300],[68,50],[31,2000],[41,200],[53,200],[47,200]];
 function fixture(index,owned,rank){
   // Deliberately controlled memory-only DTO inputs derived from an actual
   // canonical wire; never injected into CLI, publisher, store or replay.
   const world=structuredClone(original),shop=world.shops[0],itemId=tasks[index][0];
   Object.assign(shop,{rank,profitstock:500000,saletoday:0,taxtoday:0,paytoday:0,rankingcount:0});
   shop.item[itemId-1]=owned;shop.point=calculateSourceShopPoint(shop);
   const entry=world.period.disk.live['play.cgi'];
   const parsed=parsePeriodPlay({reviewed,townReview,bytes:entry.bytes});
   parsed.shops=[shop];parsed.town=index===0?{}:{evt:String(index)};
   entry.bytes=serializePeriodPlay({reviewed,townReview,world:parsed});
   return world;
 }
 for(const [index,[itemId,count]] of tasks.entries()){
   const hidden=projectAccountPalace({review,streetReview,world:fixture(index,count,4999),actor});
   assert.equal(hidden.point,19996);assert.equal(hidden.canMeet,false);assert.equal(hidden.mission,null);
   for(const owned of [count-1,count]){
     const world=fixture(index,owned,5000),snapshot=JSON.stringify(world);
     const dto=projectAccountPalace({review,streetReview,world,actor});
     assert.equal(dto.point,20000);assert.equal(dto.audience,'granted');assert.equal(dto.canMeet,true);
     assert.equal(dto.sourceSubmitVisible,true);assert.equal(dto.submissionAvailable,false);
     assert.equal(dto.canComplete,owned===count);
     assert.equal(dto.mission.index,index);assert.equal(dto.mission.item.itemId,itemId);
     assert.equal(dto.mission.count,count);assert.equal(dto.mission.owned,owned);
     const sourceItem=streetModule.catalog.items.find(x=>x.id===itemId);
     assert.equal(dto.mission.item.name,sourceItem.name);
     assert.equal(dto.mission.item.scale,sourceItem.scaleRaw??'個');
     assert.equal(JSON.stringify(world),snapshot);
   }
 }
 assert.throws(()=>projectAccountPalace({review,streetReview,world:fixture(0,300,5000),actor:{...actor,revision:actor.revision+1}}),/trusted committed play wire/);
 assert.deepEqual(await bytes(),before);
 assert.equal((await c.call(a+'/status')).json.revision,original.revision);
});

test('D111 versioned managed reserved factory rejects missing admission before touching disk and reuses signed receipt authority',{timeout:120000},async t=>{
 const {realpath}=await import('node:fs/promises');
 const {getAccountWorldRuntimePin,prepareReservedAccountWorld,startManagedReservedAccountServerV1,readReservedAccountWorldSchedule}=await import('../scripts/dev-local-account.mjs');
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-managed-v1-')));
 const handles=[];
 t.after(async()=>{for(const h of handles)await h.close();await rm(root,{recursive:true,force:true});});
 const worldId='b0ed6849-e110-4cbb-9c63-09ae326adb77';
 const directory=join(root,'street-a'),runtimePin=await getAccountWorldRuntimePin();
 const reservation={directory,worldId,runtimePin};
 const context={};
 const platformRegistration={operatingStreetId:'street-a',settingsVersionId:'standard-street-source-v1',
  authorizeIntent:({context:c})=>c===context};
 const start=async options=>{const h=await startManagedReservedAccountServerV1({...reservation,...options});handles.push(h);return h;};
 for(const invalid of [undefined,null,{}, {...platformRegistration,extra:true},
  {...platformRegistration,operatingStreetId:'other'}, {...platformRegistration,settingsVersionId:'unknown'},
  {...platformRegistration,authorizeIntent:null},
  {...platformRegistration,get authorizeIntent(){throw Error('accessor must not run');}}]){
  await assert.rejects(start({platformRegistration:invalid}),{code:'PLATFORM_MANAGED_REGISTRATION_REQUIRED'});
 }
 assert.deepEqual(await readdir(root),[]);
 await assert.rejects(start({platformRegistration}),{code:'ACCOUNT_RECOVERY_REQUIRED'});
 assert.deepEqual(await readdir(root),[]);
 const initial=await prepareReservedAccountWorld({...reservation,initialize:true});
 const slot=join(directory,'world-b.json'),before=await readFile(slot);
 await assert.rejects(start({platformRegistration,runtimePin:{...runtimePin,sourceFingerprint:'0'.repeat(64)}}),/ACCOUNT_WORLD_SOURCE_PIN_MISMATCH/);
 assert.deepEqual(await readFile(slot),before);
 const h=await start({platformRegistration}),c=client(h.origin);
 const scope={worldId,ruleModuleId:'standard-street'};
 const scheduled=h.readCommittedSchedule(scope);
 assert.deepEqual(h.receipt,initial);
 const intent={operatingStreetId:'street-a',accountId:'account-owner',worldId,ruleModuleId:'standard-street',
  settingsVersionId:'standard-street-source-v1',operationId:'22222222-2222-4222-8222-222222222222'};
 const body={expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'};
 const args={context,intent,request:{client:{ip:'127.0.0.1',userAgent:'controlled E composition',mobile:false}},body};
 assert.equal((await c.call('/api/account/register',body)).json.code,'PLATFORM_REGISTRATION_REQUIRED');
 assert.equal((await h.registerPlatformOwner({...args,context:{}})).code,'PLATFORM_REGISTRATION_DENIED');
 assert.deepEqual(await readFile(slot),before);
 const receipt={...intent,shopId:100,generation:2,revision:2,state:'committed',reloadVerified:true};
 await new Promise(resolve=>setTimeout(resolve,1100));
 const lower=Math.floor(Date.now()/1000);
 assert.deepEqual(await h.registerPlatformOwner(args),{ok:true,code:'COMMITTED',receipt});
 const upper=Math.floor(Date.now()/1000);
 const registeredSchedule=await firstRegistrationSchedule(directory,scheduled,lower,upper);
 assert.deepEqual(h.readCommittedSchedule(scope),registeredSchedule);
 await h.close();
 assert.throws(()=>h.inspectPlatformRegistration(args),{code:'ACCOUNT_SERVER_CLOSING'});
 assert.deepEqual(await readReservedAccountWorldSchedule(reservation),registeredSchedule);
 const restarted=await start({platformRegistration});
 assert.deepEqual(restarted.inspectPlatformRegistration(args),receipt);
 assert.deepEqual(await restarted.registerPlatformOwner(args),{ok:true,code:'PLATFORM_REGISTRATION_ALREADY_COMMITTED',receipt});
 assert.deepEqual(restarted.readCommittedSchedule(scope),registeredSchedule);
 await restarted.close();
});

test('B integration: lord public and owner views read actual committed city, original absent army, ACL and restart',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-b-lord-read-'));
 const children=[];const start=()=>{const proc=launch(directory);children.push(proc);return proc;};
 t.after(async()=>{for(const proc of children)await proc.stop();await rm(directory,{recursive:true,force:true});});
 const first=start(),origin=await first.ready,c=client(origin),guest=client(origin),a='/api/account',route=a+'/lord',publicRoute=route+'/public';
 const initial=await guest.call(publicRoute);
 assert.equal(initial.status,200);assert.equal(initial.json.revision,1);
 assert.equal(initial.json.guest,true);assert.equal(initial.json.leader.kind,'npc');
 assert.equal((await guest.call(route)).status,401);
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const files=['world-a.json','world-b.json'].map(n=>join(directory,n)),bytes=()=>Promise.all(files.map(n=>readFile(n,'utf8')));
 const before=await bytes(),slot=before.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0],world=JSON.parse(slot.world);
 const lines=world.period.disk.live['play.cgi'].bytes.split('\n'),[people,,,taxRate,state]=lines[1].split(',');
 const keys=['leader','money','in','out','develop','devem','safety','safem','army','robina','robinb'];
 const town=Object.fromEntries(state.split(':').map((x,i)=>[keys[i],Number(x)]));
 assert.deepEqual(town,world.period.town);
 assert.equal(Object.hasOwn(world.period.disk.live,'army.cgi'),false);
 assert.equal(town.leader,0);assert.equal(town.army,0);assert.equal(Number(taxRate),0);
 const owner=await c.call(route),pub=await guest.call(publicRoute);
 assert.equal(owner.status,200);assert.equal(pub.status,200);
 const dto=owner.json;
 assert.deepEqual(pub.json,{...dto,guest:true});assert.equal(dto.revision,world.revision);
 assert.equal(dto.code,'LORD_PUBLIC_VIEW');assert.equal(dto.scope,'stable-street-desktop');
 assert.equal(dto.officeAvailable,false);assert.equal(dto.militaryMutationAvailable,false);
 assert.equal(dto.committable,false);assert.deepEqual(dto.forms,[]);
 assert.equal(dto.fiscal.people,Math.trunc(Number(people)/10));assert.equal(dto.fiscal.taxRate,Number(taxRate));
 assert.equal(dto.military.guard.count,town.army+town.robina);
 assert.equal(dto.military.status,'平穏');assert.equal(dto.military.rebel,null);
 const {execFileSync}=await import('node:child_process');
 const probe=fileURLToPath(new URL('./original-perl/b-account-lord-missing-army-probe.pl',import.meta.url));
 for(const isGuest of [false,true]){
   const oracle=JSON.parse(execFileSync('perl',[probe],{input:JSON.stringify({
     view:'public',shops:world.shops,town,actorId:isGuest?null:world.shops[0].id,guest:isGuest,
     taxRate:Number(taxRate),people:Number(people),userCount:world.shops.length,armyBytes:null,rebellion:false,mobile:false,
     terms:['\\','','円','サラ金生活']}),encoding:'utf8',timeout:30000}));
   assert.equal(oracle.armyExists,0);assert.equal(oracle.armyCount,0);assert.equal(oracle.riotCount,0);
   const f=dto.fiscal,m=dto.military;
   for(const label of [dto.leader.name,dto.leader.shopname,dto.leader.comment,f.people+'人',f.trend,f.purpose,f.money,f.taxBar.label,
      f.income,f.expense,f.develop.label,f.safety.label,f.developmentBudget,f.safetyBudget,m.guard.label,m.upkeep,m.status])
     assert.ok(oracle.html.includes(label),label);
   assert.ok(!/<form\b/i.test(oracle.html));
 }
 for(const query of ['actor=100','taxRate=40','army=10','guest=1'])assert.equal((await guest.call(publicRoute+'?'+query)).status,404);
 assert.equal((await c.call(route,{expectedRevision:world.revision})).status,404);
 assert.equal((await c.call(a+'/lord-office')).status,404);
 assert.equal((await c.call(a+'/lord-command',{expectedRevision:world.revision})).status,404);
 assert.equal((await c.call(publicRoute)).status,401);
 for(const cookie of ['akimono_owner=','akimono_owner=invalid','akimono_owner='+'0'.repeat(64),'akimono_owner=invalid; akimono_owner='+'0'.repeat(64)]){
   guest.setCookie(cookie);assert.equal((await guest.call(publicRoute)).status,401);assert.equal((await guest.call(route)).status,401);
 }
 guest.setCookie('');assert.equal((await guest.call(publicRoute,undefined,{origin:'https://invalid.example'})).status,403);
 assert.deepEqual(await bytes(),before);assert.equal((await c.call(a+'/status')).json.revision,world.revision);
 const cookie=c.getCookie();await first.stop();
 const second=start(),next=client(await second.ready);next.setCookie(cookie);
 assert.equal((await next.call(route)).status,401);
 assert.equal((await next.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 assert.deepEqual((await next.call(route)).json,{...dto,revision:dto.revision+1});
});

test('B cumulative: legacy owner wire, explicit selectors, palace and lord read one committed revision without mutation',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-b-cumulative-external-'));
 const child=launch(directory);t.after(async()=>{await child.stop();await rm(directory,{recursive:true,force:true});});
 const origin=await child.ready,c=client(origin),visitor=client(origin),a='/api/account',street=a+'/street-lists',lord=a+'/lord',palace=a+'/palace';
 for(const route of [street+'/public',lord+'/public']){
   const view=await visitor.call(route);assert.equal(view.status,200);assert.equal(view.json.revision,1);assert.equal(view.json.guest,true);
 }
 for(const route of [street,lord,palace])assert.equal((await visitor.call(route)).status,401);
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const view=(await c.call(a+'/commerce')).json;
 const files=['world-a.json','world-b.json'].map(n=>join(directory,n)),bytes=()=>Promise.all(files.map(n=>readFile(n,'utf8')));
 const before=await bytes();
 const legacy=await c.call(street),extended=await c.call(street+'?tp=0'),publicStreet=await visitor.call(street+'/public'),palaceView=await c.call(palace),ownerLord=await c.call(lord),publicLord=await visitor.call(lord+'/public');
 for(const response of [legacy,extended,publicStreet,palaceView,ownerLord,publicLord]){assert.equal(response.status,200);assert.equal(response.json.revision,view.revision);}
 assert.deepEqual(Object.keys(legacy.json).sort(),['code','ok','peerPurchaseAvailable','products','revision','scope','shops']);
 assert.deepEqual(Object.keys(legacy.json.products).sort(),['committable','itemOptions','pageInfo','rows','shopOptions']);
 assert.deepEqual(Object.keys(legacy.json.shops).sort(),['committable','groups','itemOptions','pageInfo','shopOptions']);
 const {guest,filters,typeChoices,products,shops,...base}=extended.json;
 const narrow=({itemChoices,shopChoices,...x})=>x;
 assert.equal(guest,false);assert.deepEqual(legacy.json,{...base,products:narrow(products),shops:narrow(shops)});
 assert.equal(publicStreet.json.peerPurchaseAvailable,false);assert.equal(palaceView.json.submissionAvailable,false);
 assert.equal(ownerLord.json.officeAvailable,false);assert.equal(publicLord.json.militaryMutationAvailable,false);
 for(const route of [street+'/public',lord+'/public'])assert.equal((await c.call(route)).status,401);
 for(const route of [street+'?actor=100',lord+'?tp=0',palace+'?tp=0'])assert.equal((await c.call(route)).status,404);
 for(const route of [street,street+'?tp=0',lord,palace])assert.equal((await c.call(route,{})).status,404);
 assert.equal((await c.call(a+'/status')).json.revision,view.revision);assert.deepEqual(await bytes(),before);
});


test('F101 native ranking dignity and homepage committed reads preserve owner privacy',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-f101-ranking-'));
 const proc=launch(directory);t.after(async()=>{await proc.stop();await rm(directory,{recursive:true,force:true});});
 const origin=await proc.ready,c=client(origin),guest=client(origin),a='/api/account';
 const src=await readFile(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
 const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 const decode=(transport)=>createAccountEntryClient(async(path,opts)=>{
   assert.equal(opts.method,'GET');
   const res=await transport.call(path);return {status:res.status,json:async()=>res.json};
 });
 const guestApi=decode(guest),ownerApi=decode(c);
 const assertClient=async(api,wire,kind,guest)=>{
   const actual=await api.newsRanking({kind,guest});
   assert.equal(actual.kind,'ok','F106 real HTTP client '+kind+' guest='+guest+' revision='+wire.revision+' wire='+JSON.stringify(wire));
   assert.equal(actual.revision,wire.revision);assert.deepEqual(actual.ranking,wire.ranking);assert.deepEqual(actual.ownerInfo,wire.ownerInfo);
 };
 for(const kind of ['ranking','dignity','top']){
  const route=a+'/news-'+kind,pub=route+'/public',empty=await guest.call(pub);
  assert.equal(empty.status,200);assert.equal(empty.json.revision,1);assert.equal(empty.json.ownerInfo,null);
  if(kind==='dignity'){assert.equal(empty.json.ranking.rows.length,6);assert.ok(empty.json.ranking.rows.every(r=>r.shops.length===0));}else assert.deepEqual(empty.json.ranking.rows,[]);
  await assertClient(guestApi,empty.json,kind,true);
  assert.equal((await guest.call(route)).status,401);
 }
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'ranking shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 for(const kind of ['ranking','dignity','top']){
   const wire=(await guest.call(a+'/news-'+kind+'/public')).json;
   assert.equal(wire.revision,2);await assertClient(guestApi,wire,kind,true);
 }
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const commerce=(await c.call(a+'/commerce')).json;
 const bytes=()=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
 const before=await bytes();
 for(const kind of ['ranking','dignity','top']){
  const route=a+'/news-'+kind,pub=route+'/public',owner=await c.call(route),visitor=await guest.call(pub);
  assert.equal(owner.status,200);assert.equal(visitor.status,200);assert.equal(owner.json.revision,commerce.revision);assert.equal(visitor.json.revision,commerce.revision);
  assert.equal(owner.json.ownerInfo.shopId,commerce.shop.id);assert.equal(owner.json.ownerInfo.money,commerce.shop.money);assert.equal(visitor.json.ownerInfo,null);
  await assertClient(guestApi,visitor.json,kind,true);await assertClient(ownerApi,owner.json,kind,false);
  if(kind==='dignity'){assert.equal(visitor.json.ranking.rows.length,6);assert.deepEqual(visitor.json.ranking,owner.json.ranking);}
  else{const rows=visitor.json.ranking.rows;assert.equal(rows.length,1);assert.equal(rows[0].shopId,commerce.shop.id);assert.equal(rows[0].rankPosition,1);assert.equal(rows[0].shopLink,null);assert.equal(Object.hasOwn(rows[0],'money'),false);assert.equal(owner.json.ranking.rows[0].shopLink.kind,kind==='top'?'unavailable-original-handler':'shop-b');}
  for(const q of ['','ownerId=100','page=-1','page=01','page=9007199254740992','mobile=1','page=0&page=0'])assert.equal((await rawGet(origin,pub+'?'+q)).status,404,q);
  assert.equal((await c.call(pub)).status,401);assert.equal((await guest.call(pub,{})).status,404);
 }
 assert.equal((await guest.call(a+'/news-ranking/public?page=999')).json.ranking.page,0);
 assert.deepEqual(await bytes(),before);assert.equal((await c.call(a+'/status')).json.revision,commerce.revision);
});

test('B13 controlled signed cash: palace and lord decode the same canonical independent wire',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-b13-signed-read-'));
 const proc=launch(directory);t.after(async()=>{await proc.stop();await rm(directory,{recursive:true,force:true});});
 const c=client(await proc.ready),a='/api/account';
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const files=['world-a.json','world-b.json'].map(n=>join(directory,n)),bytes=()=>Promise.all(files.map(n=>readFile(n,'utf8')));
 const before=await bytes(),original=JSON.parse(before.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0].world);
 const {loadNormalCommerceAuditSources}=await import('./support/r4-source-inputs.mjs');
 const {normalizeLocalSourceText}=await import('../src/local-source-text.mjs');
 const {createStandardStreetModule}=await import('../src/standard-street-module.mjs');
 const {reviewAccountStreetLists}=await import('../src/b-account-street-lists.mjs');
 const {reviewAccountPalace,projectAccountPalace}=await import('../src/b-account-palace-read.mjs');
 const {reviewPeriodPlay,parsePeriodPlay,serializePeriodPlay}=await import('../src/original-r4-period-play-file.mjs');
 const {reviewTownFiles}=await import('../src/original-r4-town-files.mjs');
 const {calculateSourceShopPoint}=await import('../src/original-period-solo-sort.mjs');
 const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
 const read=async p=>normalizeLocalSourceText(await readFile(new URL(p,import.meta.url),'utf8'));
 const streetModule=createStandardStreetModule({...sources,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedMarketCommerce:true});
 const streetReview=reviewAccountStreetLists({streetModule,itemDsl:sources.itemDsl,sources:{
   product:await read('./original-perl/pinned-shop-a.cgi'),shop:await read('./original-perl/pinned-shop-b.cgi'),
   page:await read('./original-perl/pinned-street-shop-page.cgi'),config:sources.originalConfigSource,read:sources.originalDataReadSource}});
 const palaceSources={view:await read('./original-perl/pinned-palace.cgi'),handler:await read('./original-perl/pinned-palace-s.cgi'),
   palaceConfig:await read('../../custom/inc-palace.cgi'),read:sources.originalDataReadSource,write:sources.originalDataWriteSource,
   detail:sources.originalDetailSource,custom:sources.originalCustomSource,config:sources.originalConfigSource};
 const review=reviewAccountPalace(palaceSources);
 const townReview=reviewTownFiles({custom:palaceSources.custom,read:palaceSources.read,write:palaceSources.write});
 const reviewed=reviewPeriodPlay({writeSource:palaceSources.write,incFuncSource:palaceSources.read,detailSource:palaceSources.detail,configSource:palaceSources.config},
   {crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true,signedCash:true});
 const actor={worldId:original.worldId,streetId:original.streetId,revision:original.revision,shopId:original.shops[0].id,ownerName:original.shops[0].name};
 const {reviewAccountLord,projectAccountLord}=await import('../src/b-account-lord-read.mjs');
 const lordReview=reviewAccountLord({public:await read('./original-perl/pinned-lord-public.cgi'),army:await read('./original-perl/pinned-army.cgi'),
   detail:palaceSources.detail,custom:palaceSources.custom,func:palaceSources.read,config:palaceSources.config,
   office:await read('./original-perl/pinned-lord-f.cgi'),command:await read('./original-perl/pinned-lord-s.cgi'),
   calc:await read('./original-perl/calc.cgi'),write:palaceSources.write});
 const viewPalace=world=>projectAccountPalace({review,streetReview,world,actor});
 const viewLord=world=>projectAccountLord({review:lordReview,world,actor});
 const viewGuest=world=>projectAccountLord({review:lordReview,world,guest:true});
 const expectedPalace=viewPalace(original),expectedLord=viewLord(original),expectedGuest=viewGuest(original);
 assert.equal(expectedPalace.ok,true);assert.equal(expectedLord.ok,true);assert.equal(expectedGuest.ok,true);
 // Controlled memory-only wire, derived from the actual signed slot above.
 // Never inject into server, save store, history or replay.
 const world=structuredClone(original),shop=world.shops[0];
 shop.money=-34748;
 const entry=world.period.disk.live['play.cgi'];
 const decoded=parsePeriodPlay({reviewed,townReview,bytes:entry.bytes});
 decoded.shops=[shop];
 entry.bytes=serializePeriodPlay({reviewed,townReview,world:decoded});
 assert.equal(parsePeriodPlay({reviewed,townReview,bytes:entry.bytes}).shops[0].money,-34748);
 const strict=reviewPeriodPlay({writeSource:palaceSources.write,incFuncSource:palaceSources.read,detailSource:palaceSources.detail,configSource:palaceSources.config},
   {crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true});
 assert.throws(()=>parsePeriodPlay({reviewed:strict,townReview,bytes:entry.bytes}),/invalid integer money/);
 const snapshot=JSON.stringify(world),failures=[];
 for(const [name,fn,expected] of [['palace',viewPalace,expectedPalace],['lord',viewLord,expectedLord],['lord-public',viewGuest,expectedGuest]]){
   try{assert.deepEqual(fn(world),expected,name);}catch(error){failures.push([name,error.message]);}
 }
 console.log('B13_SIGNED_READ_FAILURES '+JSON.stringify(failures));
 assert.equal(JSON.stringify(world),snapshot);
 assert.deepEqual(await bytes(),before);assert.equal((await c.call(a+'/status')).json.revision,original.revision);
 assert.deepEqual(failures,[]);
 assert.throws(()=>projectAccountPalace({review,streetReview,world,actor:{...actor,revision:actor.revision+1}}),/trusted committed play wire/);
 assert.throws(()=>projectAccountLord({review:lordReview,world,actor:{...actor,revision:actor.revision+1}}),/trusted committed play wire/);
 assert.equal(expectedPalace.submissionAvailable,false);assert.equal(expectedLord.officeAvailable,false);
});
