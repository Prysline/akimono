import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const root=resolve(process.env.C203_TARGET);
const pins={
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/tests/original-perl/core-item-t.cgi": "ded6d1efc44003b000e4f76562c6eb4ddcda4b29",
  "modern/tests/original-perl/sc-s.cgi": "0bada620cff769bed782707d61b87e48cce0a58c",
  "modern/tests/original-perl/core-inc-sc.cgi": "2e328443f3f83bd862f56a540e1357b31917651d",
  "modern/tests/original-perl/whole.cgi": "778badaf157326bcfd1f8fa1e310d94f94995eb3",
  "modern/tests/original-perl/core-item-s.cgi": "bf895cb9c4672fe984cc9be352d52a856d3ac4e3",
  "modern/src/original-r4-discard.mjs": "2c7bbf70e65651b5a81c7eeda212628f8a302592",
  "modern/src/original-r4-showcase-view.mjs": "82de0e6404f1fba4624e4612d3913899c3e1d44d",
  "modern/src/original-r4-warehouse-view.mjs": "54f25bc2149f90c0b70fe05c57fa32e231b89491",
  "modern/src/original-r4-stable-gift-use.mjs": "56e78fc4e28ea289c6bed8cdc8c5506b70ff6bf7",
  "modern/src/market-buy-core.mjs": "c54874683532cf7eb2842c7fd810bc9246aeffeb",
  "modern/src/standard-street-market-buy-registry.mjs": "abc0f28730c4702a1b04143249a0090c59e170c8",
  "modern/src/standard-street-module.mjs": "669f956f75a54d7348c663b977295de621d9ad07",
  "modern/src/r4-account-world-publisher.mjs": "9c5ad4e454d167e6318bca5d63a9a46968b01177",
  "modern/src/r4-account-http.mjs": "1982c0f29f2d87b6283b73be04ba6b27ab36ed86",
  "modern/scripts/dev-local-account.mjs": "7e02c6d140339ef55300e991771ef654d4681cdf",
  "modern/src/local-world-save-store.mjs": "d554b69749ae43c2e3a6695160f663f6af96adeb",
  "modern/src/original-r4-independent-world-disk.mjs": "0e9e818a716ced8b4326e68ffdb24699facf154f",
  "modern/src/original-r4-registration-state.mjs": "93c8fdc05828d0c7d860e7a460e1a5d74f91779a"
};
for(const [path,sha] of Object.entries(pins)){
 const b=await readFile(join(root,path));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,path);
}
console.log('C203_PINS '+JSON.stringify(pins));
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')&&k!=='NODE_OPTIONS'));
const snapshot=async directory=>{
 const bytes=await Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
 const rec=bytes.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0];
 return {bytes,generation:rec.generation,world:JSON.parse(rec.world)};
};
test('C203 F193 ordinary listed book depletion and wholesale restock across restart',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c203-ordinary-'));
 let child,exited,origin,cookie='';
 const stop=async()=>{
  if(!child)return;
  if(child.connected)child.disconnect();
  const [code,signal]=await exited;
  assert.equal(code,0);assert.equal(signal,null);
  child=null;
 };
 t.after(async()=>{try{await stop();}finally{await rm(directory,{recursive:true,force:true});}});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{env:{...env,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
  exited=once(child,'exit');child.stderr.resume();
  let out='',timer;
  try{origin=await Promise.race([new Promise((resolve,reject)=>{
   child.stdout.on('data',b=>{out+=b;const m=out.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
   exited.then(([code])=>reject(Error('account exit '+code)),reject);
  }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}
  finally{clearTimeout(timer);}
 }
 async function call(path,body){
  const res=await fetch(origin+'/api/account/'+path,{method:body===undefined?'GET':'POST',headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});
  const json=await res.json(),issued=res.headers.get('set-cookie');
  if(issued?.startsWith('akimono_owner=')&&!issued.includes('Max-Age=0'))cookie=issued.split(';')[0];
  return {status:res.status,json};
 }
 const ok=async(path,body)=>{const r=await call(path,body);assert.equal(r.status,200,path+' '+r.json.code);assert.equal(r.json.ok,true);return r.json;};
 const credentials={ownerName:'c203owner',password:'c203OwnerPW'};
 const state=()=>snapshot(directory);
 const shop=s=>s.world.shops[0];
 const stock=(s,id)=>shop(s).item[id-1];
 const login=()=>ok('login',credentials);


 const raw=await readFile(join(root,'custom/inc-item-data.cgi'),'utf8');
 const book=raw.match(/@@ITEM\s+no\s+15\b([\s\S]*?)(?=@@ITEM)/)[1].split(/@@use/i)[0];
 assert.match(book,/\bprice\s+25000\b/);assert.match(book,/\blimit\s+40\/1\b/);
 const giftSource=raw.match(/@@ITEM\s+no\s+79\b([\s\S]*?)(?=@@event)/)[1].split('@@USE')[2];
 assert.match(giftSource,/\buse\s+5\s+禮物卷/);
 for(const id of [15,16,17])assert.match(giftSource,new RegExp('\\bget\\s+1\\s+'+id+'\\b'));
 const discardSource=await readFile(join(root,'modern/tests/original-perl/core-item-t.cgi'),'utf8');
 assert.ok(discardSource.includes('$DT->{trush}+=int($ITEM[$itemno]->{price} * $count / 5)'));
 assert.ok(discardSource.includes('$DTwholestore[$itemno-1]+=$count'));
 assert.ok(!discardSource.includes('$DT->{showcase}'));
 const shelfSource=await readFile(join(root,'modern/tests/original-perl/sc-s.cgi'),'utf8');
 assert.ok(shelfSource.includes('if !$DT->{item}[$itemno-1]'));
 assert.ok(shelfSource.includes('int($ITEM[$itemno]->{price} / 100 * $per)'));
 const delta=(before,after)=>{
  assert.equal(after.world.revision,before.world.revision+1);
  assert.equal(after.generation,before.generation+1);
  assert.equal(after.bytes.filter((x,i)=>x!==before.bytes[i]).length,1);
  assert.equal(after.world.worldId,before.world.worldId);
 };
 const denials=[];
 async function deny(path,body,status,code){
  const before=await state(),r=await call(path,body);
  console.log('C203_DENIAL '+JSON.stringify({path,status:r.status,code:r.json.code}));
  assert.equal(r.status,status,path);assert.equal(r.json.ok,false);
  if(code)assert.equal(r.json.code,code);
  assert.deepEqual((await state()).bytes,before.bytes);
  denials.push({path,status,code:r.json.code});
 }
 const listed=s=>{assert.deepEqual(shop(s).showcase,[15]);assert.deepEqual(shop(s).price,[27500]);};
 const readView=async s=>{
  const v=await ok('commerce');assert.equal(v.revision,s.world.revision);
  assert.deepEqual(v.shop.showcase,shop(s).showcase);assert.deepEqual(v.shop.prices,shop(s).price);
  const row=v.warehouse.rows.find(x=>x.itemId===15);
  assert.equal(row?.count??0,stock(s,15));
  if(stock(s,15)>0)assert.equal(row.standardPrice,25000);
  assert.deepEqual((await state()).bytes,s.bytes);
  return v;
 };
 await boot();await ok('register',{expectedRevision:1,...credentials,shopName:'C203 book shop',icon:3,confirmation:credentials.password});
 await login();const initial=await state();assert.equal(shop(initial).money,100000);assert.equal(stock(initial,79),5);assert.equal(stock(initial,15),0);
 const initialView=await readView(initial);
 assert.ok(initialView.useOffers.find(x=>x.itemId===79&&x.useId===1)?.canUse);
 const gift=await ok('gift',{expectedRevision:initial.world.revision,itemId:79,useId:1,requestedCount:1});
 const acquired=await state();delta(initial,acquired);
 assert.equal(gift.details.effectiveCount,1);
 assert.deepEqual([15,16,17,79].map(id=>stock(acquired,id)),[1,1,1,0]);
 const edit=(s,itemId,per=110)=>({expectedRevision:s.world.revision,shelf:0,itemId,per,priceOverride:0});
 const list=await ok('showcase',edit(acquired,15));const shelved=await state();delta(acquired,shelved);
 assert.equal(list.details.unitPrice,27500);listed(shelved);await readView(shelved);
 const cmd={expectedRevision:shelved.world.revision,itemId:15,count:1};
 const discarded=await ok('discard',cmd);const empty=await state();delta(shelved,empty);
 assert.equal(discarded.details.discardedCount,1);assert.equal(discarded.details.stockAfter,0);
 assert.equal(discarded.details.garbageAdded,5000);assert.equal(discarded.details.timeSpentSeconds,0);
 assert.equal(shop(empty).trush,(shop(shelved).trush??0)+5000);
 assert.equal(stock(empty,15),0);assert.equal(shop(empty).money,shop(shelved).money);
 assert.equal(shop(empty).time,shop(shelved).time);listed(empty);await readView(empty);
 assert.equal(empty.world.market.wholesale[14],1);
 await deny('discard',cmd,409,'REVISION_CONFLICT');
 await deny('showcase',edit(empty,15,120),409);
 const stale=cookie;await stop();await boot();assert.deepEqual((await state()).bytes,empty.bytes);
 cookie=stale;await deny('commerce',undefined,401,'OWNER_SESSION_DENIED');
 cookie='';await login();const reopened=await state();delta(empty,reopened);listed(reopened);
 assert.equal(stock(reopened,15),0);assert.equal(reopened.world.market.wholesale[14],1);await readView(reopened);
 const market=await ok('market'),offer=market.offers.find(x=>x.itemId===15&&x.canBuy);
 assert.ok(offer,'legal discarded book must be available for wholesale');
 assert.equal(offer.marketStock,1);assert.ok(offer.price>0&&offer.price<=shop(reopened).money);
 const buy={expectedRevision:market.revision,itemId:15,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price};
 await deny('buy',{...buy,expectedPrice:offer.price+1},409);
 const receipt=await ok('buy',buy),restocked=await state();delta(reopened,restocked);
 assert.equal(receipt.details.purchasedCount,1);assert.equal(receipt.details.totalPaid,offer.price);
 assert.equal(stock(restocked,15),1);listed(restocked);
 assert.equal(shop(restocked).money,shop(reopened).money-offer.price);
 assert.equal(shop(restocked).paytoday,shop(reopened).paytoday+offer.price);
 assert.equal(shop(restocked).time,shop(reopened).time+receipt.details.timeConsumedSeconds);
 assert.equal(shop(restocked).trush,shop(reopened).trush);assert.equal(restocked.world.market.wholesale[14],0);
 assert.deepEqual([16,17,79].map(id=>stock(restocked,id)),[1,1,0]);
 assert.deepEqual(shop(restocked).exp,shop(initial).exp);
 await readView(restocked);await deny('buy',buy,409,'REVISION_CONFLICT');
 await stop();await boot();assert.deepEqual((await state()).bytes,restocked.bytes);
 cookie='';await login();const final=await state();delta(restocked,final);
 listed(final);assert.equal(stock(final,15),1);assert.equal(shop(final).money,shop(restocked).money);await readView(final);
 console.log('C203_BOOK_RESTOCK '+JSON.stringify({initialRevision:initial.world.revision,listedRevision:shelved.world.revision,emptyRevision:empty.world.revision,reopenedRevision:reopened.world.revision,restockedRevision:restocked.world.revision,finalRevision:final.world.revision,initialGeneration:initial.generation,finalGeneration:final.generation,item:15,shelfPrice:27500,wholesalePaid:offer.price,cash:shop(final).money,garbage:shop(final).trush,denials,ordinaryHttp:true,actualProcessRestarts:2,displayLinkBrowserTested:false,naturalTimeTested:false,formalPlayerAcceptance:false}));
});
