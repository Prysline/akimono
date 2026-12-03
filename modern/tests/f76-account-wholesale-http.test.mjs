import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {request} from 'node:http';
import {mkdtemp,rm,readFile,readdir,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {reviewOriginalLibrary,describeOriginalLibrary} from '../src/original-library-view.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
async function inventory(root){
 const result=[];
 async function walk(dir,relative=''){
  for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
   const path=join(dir,entry.name),rel=relative+entry.name;
   if(entry.isDirectory())await walk(path,rel+'/');
   else {const bytes=await readFile(path),meta=await stat(path);result.push([rel,meta.mtimeMs,createHash('sha256').update(bytes).digest('hex')]);}
  }
 }
 await walk(root);return result;
}
test('F76 native wholesale guest and authenticated owner read, source quote and CAS',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-f76-market-'));
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
 const child=fork(fileURLToPath(new URL('../scripts/dev-local-account.mjs',import.meta.url)),[],{env:{...env,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 let output='',error='';child.stderr.on('data',b=>error+=b);
 const exited=once(child,'exit');
 t.after(async()=>{if(child.connected)child.disconnect();await exited;await rm(directory,{recursive:true,force:true});});
 const origin=await new Promise((resolve,reject)=>{
  child.stdout.on('data',b=>{output+=b;const m=output.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
  exited.then(([code])=>reject(Error('account exited '+code+' '+error)),reject);
 });
 const before=await inventory(directory);
 const call=(path,body,cookie)=>fetch(origin+'/api/account/'+path,{...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)}),headers:{...(body===undefined?{}:{origin,'content-type':'application/json'}),...(cookie?{cookie}:{})}});
 const guest=await (await call('market')).json();
 assert.equal(guest.code,'WHOLESALE_MARKET');assert.equal(guest.revision,1);assert.equal(guest.market.guest,true);assert.equal(guest.market.pageRows,25);
 assert.deepEqual(guest.market.rows,[]);assert.deepEqual(guest.offers,[]);
 assert.ok(guest.market.rows.every(r=>r.owned===null&&r.ownedText===null&&r.purchaseLink===null));
 for(const q of ['?pg=-1','?pg=01','?pg=0&pg=1','?owner=100','?mobile=1','?pg=9007199254740992'])assert.equal((await call('market'+q)).status,400);
 assert.equal((await call('market',{})).status,405);
 assert.deepEqual(await inventory(directory),before);
 const reg=await call('register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'});assert.equal(reg.status,200);
 const logged=await call('login',{ownerName:'owner',password:'old_pw'});assert.equal(logged.status,200);
 const cookie=logged.headers.get('set-cookie').split(';')[0];
 // Original init is blank. Legally acquire maps, then discard into market.
 const gift=await call('gift',{expectedRevision:3,itemId:79,useId:0,requestedCount:1},cookie);assert.equal(gift.status,200);
 const discarded=await call('discard',{expectedRevision:4,itemId:9,count:1},cookie);assert.equal(discarded.status,200);
 const saved=await inventory(directory),publicStock=await (await call('market')).json();
 assert.equal(publicStock.revision,5);assert.equal(publicStock.market.guest,true);
 assert.ok(publicStock.market.rows.some(r=>r.itemId===9&&r.stock>0));
 assert.deepEqual(publicStock.offers,[]);assert.ok(publicStock.market.rows.every(r=>r.owned===null&&r.ownedText===null&&r.purchaseLink===null));
 const owner=await (await call('market',undefined,cookie)).json();
 assert.equal(owner.market.guest,false);assert.equal(owner.revision,5);
 assert.deepEqual(owner.market.rows.map(r=>[r.itemId,r.price,r.stock,r.shelf]),publicStock.market.rows.map(r=>[r.itemId,r.price,r.stock,r.shelf]));
 assert.ok(owner.market.rows.every(r=>Number.isSafeInteger(r.owned)&&r.purchaseLink.buy==='0!'+r.shelf+'!'+r.itemId));
 assert.deepEqual(await inventory(directory),saved);
 const offer=owner.offers.find(o=>o.itemId===9&&o.canBuy&&o.price>0&&o.marketStock>0&&o.form?.available!==false);assert.ok(offer,'actual initial source market purchase');
 const body={expectedRevision:owner.revision,itemId:offer.itemId,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price};
 assert.equal((await call('buy',body)).status,401);
 const bought=await call('buy',body,cookie);assert.equal(bought.status,200);
 assert.equal((await bought.json()).revision,6);assert.equal((await call('buy',body,cookie)).status,409);
 const later=await (await call('market',undefined,cookie)).json();assert.equal(later.revision,6);
 assert.ok(!JSON.stringify(later).includes('old_pw'));
 for(let i=1;i<=10;i++){
  const asset='image/item-type'+i+'.png',res=await fetch(origin+'/assets/'+asset);
  assert.equal(res.status,200);assert.deepEqual(Buffer.from(await res.arrayBuffer()),await readFile(new URL('../local-ui/assets/'+asset,import.meta.url)));
 }
 assert.equal((await fetch(origin+'/assets/image/item-type1.png?x=1')).status,404);
});
