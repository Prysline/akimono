import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const root=resolve(process.env.C197_TARGET);
const pins={
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/src/original-r4-stable-gift-use.mjs": "56e78fc4e28ea289c6bed8cdc8c5506b70ff6bf7",
  "modern/src/standard-street-module.mjs": "669f956f75a54d7348c663b977295de621d9ad07",
  "modern/src/r4-account-world-publisher.mjs": "9c5ad4e454d167e6318bca5d63a9a46968b01177",
  "modern/src/r4-account-http.mjs": "1982c0f29f2d87b6283b73be04ba6b27ab36ed86",
  "modern/scripts/dev-local-account.mjs": "7e02c6d140339ef55300e991771ef654d4681cdf",
  "modern/src/local-world-save-store.mjs": "d554b69749ae43c2e3a6695160f663f6af96adeb",
  "modern/src/original-r4-independent-world-disk.mjs": "0e9e818a716ced8b4326e68ffdb24699facf154f",
  "modern/src/shared-use-item-core.mjs": "3eabf09672a5c2a3a9afb9978ebea2d997ca0efc",
  "modern/src/original-r4-registration-state.mjs": "93c8fdc05828d0c7d860e7a460e1a5d74f91779a",
  "modern/tests/original-perl/core-item-s.cgi": "bf895cb9c4672fe984cc9be352d52a856d3ac4e3",
  "modern/tests/original-perl/whole.cgi": "778badaf157326bcfd1f8fa1e310d94f94995eb3",
  "modern/tests/original-perl/use.cgi": "1bf4537cc41e344c144d840d43175c4c232765bb",
  "modern/tests/original-perl/OriginalGiftMapUseHarness.pm": "4a81cd4b834222acdd059d9ea9a717452fc830c5",
  "modern/tests/original-perl/original-gift-map-use.t": "b0d7fc060e596edd99998861c2cb1191b7e51b73",
  "modern/src/market-buy-core.mjs": "c54874683532cf7eb2842c7fd810bc9246aeffeb",
  "modern/src/standard-street-market-buy-registry.mjs": "abc0f28730c4702a1b04143249a0090c59e170c8"
};
for(const [path,sha] of Object.entries(pins)){
 const b=await readFile(join(root,path));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,path);
}
console.log('C197_PINS '+JSON.stringify(pins));
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')&&k!=='NODE_OPTIONS'));
const snapshot=async directory=>{
 const bytes=await Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
 const rec=bytes.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0];
 return {bytes,generation:rec.generation,world:JSON.parse(rec.world)};
};
test('C197 F188 ordinary bulk gift clipping, two-unit wholesale purchase and restart',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c197-ordinary-'));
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
 const credentials={ownerName:'c197owner',password:'c197OwnerPW'};
 const state=()=>snapshot(directory);
 const shop=s=>s.world.shops[0];
 const stock=(s,id)=>shop(s).item[id-1];
 const login=()=>ok('login',credentials);

 const raw=await readFile(join(root,'custom/inc-item-data.cgi'),'utf8');
 assert.match(raw,/NewShopItem\s+展示架擴建拆卸工具:1:禮物卷:5/);
 const source=raw.match(/@@ITEM\s+no\s+79\b([\s\S]*?)(?=@@event)/)[1].split('@@USE')[1];
 assert.match(source,/\buse\s+2\s+禮物卷/);
 await boot();
 await ok('register',{expectedRevision:1,...credentials,shopName:'C197 batch shop',icon:3,confirmation:credentials.password});
 await login();
 const initial=await state(),view=await ok('commerce');
 assert.equal(initial.world.shops.length,1);assert.equal(stock(initial,79),5);
 assert.equal(shop(initial).money,100000);
 for(const id of [12,9,14])assert.equal(stock(initial,id),0);
 const offer=view.useOffers.find(x=>x.itemId===79&&x.useId===0);
 assert.ok(offer?.canUse);assert.equal(offer.maxUseCount,2);
 const denials=[];
 async function deny(path,body,status,code){
  const before=await state(),result=await call(path,body);
  console.log('C197_DENIAL '+JSON.stringify({path,status:result.status,code:result.json.code,revision:before.world.revision}));
  assert.equal(result.status,status);assert.equal(result.json.ok,false);
  if(code)assert.equal(result.json.code,code);
  assert.deepEqual((await state()).bytes,before.bytes);
  denials.push({path,status,code:result.json.code});
 }
 const delta=(before,after)=>{
  assert.equal(after.world.revision,before.world.revision+1);
  assert.equal(after.generation,before.generation+1);
  assert.equal(after.bytes.filter((x,i)=>x!==before.bytes[i]).length,1);
  assert.equal(after.world.worldId,before.world.worldId);
 };
 // Source oracle B33 requested 3 is clipped to 2, not a third grant.
 // Deliberate ordinary HTTP quantity boundary; not a claim of UI reachability of 3.
 const gift={expectedRevision:view.revision,itemId:79,useId:0,requestedCount:3};
 const exchanged=await ok('gift',gift),maps=await state();delta(initial,maps);
 assert.equal(exchanged.details.effectiveCount,2);
 assert.equal(exchanged.details.timeSpentSeconds,3600);
 assert.equal(exchanged.details.moneySpent,0);
 assert.deepEqual(exchanged.details.originalUseItem,[[79,4]]);
 assert.deepEqual(exchanged.details.originalAddItem,[[12,2],[9,2],[14,2]]);
 const expected=[...shop(initial).item];expected[78]-=4;
 for(const id of [12,9,14])expected[id-1]+=2;
 assert.deepEqual(shop(maps).item,expected);
 assert.equal(shop(maps).time,shop(initial).time+3600);
 assert.equal(shop(maps).money,shop(initial).money);
 assert.equal(shop(maps).paytoday,shop(initial).paytoday);
 assert.deepEqual(shop(maps).exp,shop(initial).exp);
 await deny('gift',gift,409,'REVISION_CONFLICT');
 await deny('gift',{...gift,expectedRevision:maps.world.revision,requestedCount:1},409);
 const discarded=await ok('discard',{expectedRevision:maps.world.revision,itemId:9,count:2});
 const marketStock=await state();delta(maps,marketStock);
 assert.equal(discarded.details.discardedCount,2);assert.equal(stock(marketStock,9),0);
 assert.equal(shop(marketStock).money,shop(maps).money);
 const market=await ok('market');
 const buyOffer=market.offers.find(x=>x.itemId===9&&x.canBuy);
 assert.ok(buyOffer);assert.equal(buyOffer.marketStock,2);assert.ok(buyOffer.price>0&&buyOffer.price*2<=shop(marketStock).money);
 const cmd={expectedRevision:market.revision,itemId:9,requestedCount:2,marketShelf:buyOffer.shelf,expectedPrice:buyOffer.price};
 await deny('buy',{...cmd,expectedPrice:cmd.expectedPrice+1},409);
 const bought=await ok('buy',cmd),purchased=await state();delta(marketStock,purchased);
 assert.equal(bought.details.purchasedCount,2);assert.equal(bought.details.totalPaid,buyOffer.price*2);
 assert.equal(shop(purchased).money,shop(marketStock).money-buyOffer.price*2);
 assert.equal(shop(purchased).paytoday,shop(marketStock).paytoday+buyOffer.price*2);
 assert.equal(shop(purchased).time,shop(marketStock).time+bought.details.timeConsumedSeconds);
 assert.equal(stock(purchased,9),2);assert.equal(stock(purchased,79),1);
 assert.equal((await ok('market')).offers.find(x=>x.itemId===9)?.marketStock??0,0);
 await deny('buy',cmd,409,'REVISION_CONFLICT');
 const oldCookie=cookie;await stop();await boot();
 assert.deepEqual((await state()).bytes,purchased.bytes);
 cookie=oldCookie;assert.equal((await call('commerce')).status,401);
 cookie='';await login();const reopened=await state();delta(purchased,reopened);
 assert.deepEqual(shop(reopened).item,shop(purchased).item);
 assert.equal(shop(reopened).money,shop(purchased).money);
 const v=await ok('commerce');
 assert.ok(v.useOffers.find(x=>x.itemId===79&&x.useId===4)?.canUse);
 const cow=await ok('gift',{expectedRevision:v.revision,itemId:79,useId:4,requestedCount:1});
 const final=await state();delta(reopened,final);
 assert.equal(cow.details.effectiveCount,1);assert.equal(stock(final,79),0);assert.equal(stock(final,25),1);
 const finalItems=[...shop(reopened).item];finalItems[78]--;finalItems[24]++;
 assert.deepEqual(shop(final).item,finalItems);assert.equal(shop(final).money,shop(purchased).money);
 assert.deepEqual(shop(final).exp,shop(initial).exp);
 console.log('C197_BATCH '+JSON.stringify({initialRevision:initial.world.revision,exchangeRevision:maps.world.revision,marketRevision:marketStock.world.revision,purchaseRevision:purchased.world.revision,reopenedRevision:reopened.world.revision,finalRevision:final.world.revision,initialGeneration:initial.generation,finalGeneration:final.generation,requested:3,effective:2,purchasedCount:2,unitPrice:buyOffer.price,cash:shop(final).money,vouchers:stock(final,79),cow:stock(final,25),denials,ordinaryHttp:true,actualProcessRestart:true,naturalTimeTested:false,formalPlayerAcceptance:false}));
});
