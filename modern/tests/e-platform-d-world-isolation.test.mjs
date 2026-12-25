import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm,readdir,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createPlatformRegistry} from '../src/platform/registry.mjs';

const script=fileURLToPath(new URL('../scripts/dev-local-account.mjs',import.meta.url));
function launch(directory){
 const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.startsWith('AKIMONO_')));
 const child=fork(script,[],{env:{...env,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 let stdout='',stderr='';
 const exited=once(child,'exit');
 child.stdout.on('data',bytes=>{stdout+=bytes});
 child.stderr.on('data',bytes=>{stderr+=bytes});
 const ready=new Promise((resolve,reject)=>{
  child.stdout.on('data',()=>{const m=stdout.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1])});
  exited.then(([code])=>reject(Error('D account process exited '+code+' '+stderr)),reject);
 });
 ready.catch(()=>{});
 return {ready,exited,stderr:()=>stderr,async stop(){if(child.connected)child.disconnect();await exited}};
}
function client(origin){
 let cookie='';
 return {
  cookie:()=>cookie,
  async call(route,body,otherCookie){
   const sent=otherCookie??cookie;
   const response=await fetch(origin+'/api/account/'+route,{method:body===undefined?'GET':'POST',
    headers:{...(sent?{cookie:sent}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})});
   const json=await response.json();
   const set=response.headers.get('set-cookie');
   if(set?.startsWith('akimono_owner=')&&!set.includes('Max-Age=0'))cookie=set.split(';')[0];
   return {status:response.status,json};
  }
 };
}
async function readSavedWorld(directory){
 const names=(await readdir(directory)).filter(name=>name==='world-a.json'||name==='world-b.json');
 const slots=await Promise.all(names.map(async name=>JSON.parse(await readFile(join(directory,name),'utf8'))));
 assert.ok(slots.length>0);
 const last=slots.sort((a,b)=>b.generation-a.generation)[0];
 assert.equal(last.format,'akimono.local-world-save.v2');
 // Diagnostic identity only; actual authenticated reload is performed by D process on restart.
 return JSON.parse(last.world);
}

// CI also runs this file against older cores, whose status has no menu.
test('E2 actual D account process/HTTP isolation control: same source rules, independent worlds and paid market, restart',{timeout:240000},async t=>{
 const directories=[],children=[];
 t.after(async()=>{for(const child of children)await child.stop();for(const dir of directories)await rm(dir,{recursive:true,force:true})});
 const dirA=await mkdtemp(join(tmpdir(),'akimono-e-street-a-'));directories.push(dirA);
 const dirB=await mkdtemp(join(tmpdir(),'akimono-e-street-b-'));directories.push(dirB);
 const start=dir=>{const child=launch(dir);children.push(child);return child};
 const pa=start(dirA),pb=start(dirB);
 const [urlA,urlB]=await Promise.all([pa.ready,pb.ready]);
 assert.notEqual(urlA,urlB);
 const a=client(urlA),b=client(urlB);
 for(const c of [a,b]){const {menu,...rest}=(await c.call('status')).json;assert.deepEqual(rest,{ok:true,revision:1});if(menu!==undefined){assert.deepEqual(Object.keys(menu).sort(),['activeShops','settlement']);assert.match(menu.settlement,/^\[下次決算 \d\d\/\d\d \d\d:\d\d 還有.+\]$/);}}
 assert.equal((await a.call('register',{expectedRevision:1,ownerName:'owner',shopName:'source shop A',icon:3,password:'pw_a',confirmation:'pw_a'})).status,200);
 assert.equal((await b.call('register',{expectedRevision:1,ownerName:'owner',shopName:'source shop B',icon:3,password:'pw_b',confirmation:'pw_b'})).status,200);
 assert.equal((await a.call('login',{ownerName:'owner',password:'pw_a'})).status,200);
 assert.equal((await b.call('login',{ownerName:'owner',password:'pw_a'})).status,401);
 assert.equal((await b.call('login',{ownerName:'owner',password:'pw_b'})).status,200);
 assert.equal((await b.call('commerce',undefined,a.cookie())).status,401);
 assert.equal((await a.call('commerce',undefined,b.cookie())).status,401);
 const beforeA=(await a.call('commerce')).json,beforeB=(await b.call('commerce')).json;
 assert.equal(beforeA.shop.id,100);assert.equal(beforeB.shop.id,100);
 assert.equal(beforeA.revision,3);assert.equal(beforeB.revision,3);
 assert.equal((await a.call('gift',{expectedRevision:3,itemId:79,useId:0,requestedCount:1})).status,200);
 assert.equal((await a.call('discard',{expectedRevision:4,itemId:9,count:1})).status,200);
 const offer=(await a.call('commerce')).json.marketOffers.find(row=>row.itemId===9);
 assert.ok(offer.canBuy&&offer.price>0);
 assert.deepEqual((await b.call('commerce')).json.marketOffers,beforeB.marketOffers);
 const paid=await a.call('buy',{expectedRevision:5,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
 assert.equal(paid.status,200);assert.equal(paid.json.details.totalPaid,offer.price);
 const afterA=(await a.call('commerce')).json,afterB=(await b.call('commerce')).json;
 assert.equal(afterA.revision,6);assert.equal(afterB.revision,3);
 assert.deepEqual(afterB.shop,beforeB.shop);
 assert.deepEqual(afterB.marketOffers,beforeB.marketOffers);
 assert.deepEqual(afterB.warehouse,beforeB.warehouse);
 await Promise.all([pa.stop(),pb.stop()]);
 const [worldA,worldB]=await Promise.all([readSavedWorld(dirA),readSavedWorld(dirB)]);
 assert.notEqual(worldA.worldId,worldB.worldId);
 assert.equal(worldA.streetId,'standard-street');assert.equal(worldB.streetId,'standard-street');
 const admin={},registry=createPlatformRegistry({authorizeAdministrator:x=>x===admin});
 const rowA=registry.reserveStreet(admin,{operatingStreetId:'street-a',settingsVersionId:'standard-street-source-v1',worldId:worldA.worldId});
 const rowB=registry.reserveStreet(admin,{operatingStreetId:'street-b',settingsVersionId:'standard-street-source-v1',worldId:worldB.worldId});
 assert.notEqual(rowA.worldId,rowB.worldId);
 // These mappings were inspected AFTER actual D initialization. They are not an E open-street transaction.
 const nextA=start(dirA),nextB=start(dirB);
 const [newUrlA,newUrlB]=await Promise.all([nextA.ready,nextB.ready]);
 const ca=client(newUrlA),cb=client(newUrlB);
 assert.equal((await ca.call('status')).json.revision,6);
 assert.equal((await cb.call('status')).json.revision,3);
 assert.equal((await ca.call('commerce',undefined,a.cookie())).status,401);
 assert.equal((await cb.call('commerce',undefined,b.cookie())).status,401);
 assert.equal((await ca.call('login',{ownerName:'owner',password:'pw_a'})).status,200);
 assert.equal((await cb.call('login',{ownerName:'owner',password:'pw_b'})).status,200);
 const restoredA=(await ca.call('commerce')).json,restoredB=(await cb.call('commerce')).json;
 assert.equal(restoredA.shop.id,100);assert.equal(restoredB.shop.id,100);
 assert.equal(restoredA.shop.money,afterA.shop.money);assert.equal(restoredB.shop.money,afterB.shop.money);
 assert.deepEqual(restoredA.warehouse,afterA.warehouse);assert.deepEqual(restoredB.warehouse,afterB.warehouse);
 await Promise.all([nextA.stop(),nextB.stop()]);
 assert.equal((await readSavedWorld(dirA)).worldId,worldA.worldId);
 assert.equal((await readSavedWorld(dirB)).worldId,worldB.worldId);
});

test('E2.6 actual D processes: damaged A generation cannot reset A or block B legal market transaction and restart',{timeout:240000},async t=>{
 const directories=[],children=[];
 t.after(async()=>{for(const child of children)await child.stop();for(const dir of directories)await rm(dir,{recursive:true,force:true})});
 const dirA=await mkdtemp(join(tmpdir(),'akimono-e-damaged-a-'));directories.push(dirA);
 const dirB=await mkdtemp(join(tmpdir(),'akimono-e-healthy-b-'));directories.push(dirB);
 const start=dir=>{const proc=launch(dir);children.push(proc);return proc};
 const pa=start(dirA),pb=start(dirB);
 const [urlA,urlB]=await Promise.all([pa.ready,pb.ready]);
 const a=client(urlA),b=client(urlB);
 for(const c of [a,b]){
  {const {menu,...rest}=(await c.call('status')).json;assert.deepEqual(rest,{ok:true,revision:1});if(menu!==undefined){assert.deepEqual(Object.keys(menu).sort(),['activeShops','settlement']);assert.match(menu.settlement,/^\[下次決算 \d\d\/\d\d \d\d:\d\d 還有.+\]$/);}}
  assert.equal((await c.call('register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'owner_pw',confirmation:'owner_pw'})).status,200);
  assert.equal((await c.call('login',{ownerName:'owner',password:'owner_pw'})).status,200);
 }
 const worldA=await readSavedWorld(dirA),worldB=await readSavedWorld(dirB);
 assert.notEqual(worldA.worldId,worldB.worldId);
 await pa.stop();
 const paths=['world-a.json','world-b.json'].map(name=>join(dirA,name));
 const prior=await Promise.all(paths.map(path=>readFile(path,'utf8')));
 const newest=JSON.parse(prior[0]).generation>JSON.parse(prior[1]).generation?0:1;
 await writeFile(paths[newest],'{"damaged":true}\n');
 const damaged=await Promise.all(paths.map(path=>readFile(path,'utf8')));
 const refused=start(dirA);
 assert.notEqual((await refused.exited)[0],0);
 await assert.rejects(refused.ready,/ACCOUNT_RECOVERY_REQUIRED/);
 assert.match(refused.stderr(),/ACCOUNT_RECOVERY_REQUIRED/);
 assert.deepEqual(await Promise.all(paths.map(path=>readFile(path,'utf8'))),damaged);
 const before=(await b.call('commerce')).json;
 assert.equal(before.revision,3);
 assert.equal((await b.call('gift',{expectedRevision:3,itemId:79,useId:0,requestedCount:1})).status,200);
 assert.equal((await b.call('discard',{expectedRevision:4,itemId:9,count:1})).status,200);
 const offer=(await b.call('commerce')).json.marketOffers.find(row=>row.itemId===9);
 assert.ok(offer.canBuy&&offer.price>0);
 const paid=await b.call('buy',{expectedRevision:5,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
 assert.equal(paid.status,200);assert.equal(paid.json.details.totalPaid,offer.price);
 const after=(await b.call('commerce')).json;
 assert.equal(after.revision,6);
 await pb.stop();
 const nextB=start(dirB),cb=client(await nextB.ready);
 assert.equal((await cb.call('status')).json.revision,6);
 assert.equal((await cb.call('commerce',undefined,b.cookie())).status,401);
 assert.equal((await cb.call('login',{ownerName:'owner',password:'owner_pw'})).status,200);
 const restored=(await cb.call('commerce')).json;
 assert.equal(restored.revision,7);assert.deepEqual(restored.shop,after.shop);
 assert.deepEqual(restored.warehouse,after.warehouse);
 assert.deepEqual(restored.marketOffers,after.marketOffers);
 await nextB.stop();
 assert.equal((await readSavedWorld(dirB)).worldId,worldB.worldId);
 assert.deepEqual(await Promise.all(paths.map(path=>readFile(path,'utf8'))),damaged);
});
