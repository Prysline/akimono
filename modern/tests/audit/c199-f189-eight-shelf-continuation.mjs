import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const root=resolve(process.env.C199_TARGET);
const pins={
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/tests/original-perl/sc-s.cgi": "0bada620cff769bed782707d61b87e48cce0a58c",
  "modern/tests/original-perl/core-inc-sc.cgi": "2e328443f3f83bd862f56a540e1357b31917651d",
  "modern/src/original-r4-stable-showcase-resize-use.mjs": "99a4447535f8966c1a15f873a44ad734410fe9dd",
  "modern/src/reviewed-showcase-resize-use.mjs": "f919c05998eafafeea89a2b21546a439e6c78745",
  "modern/src/original-r4-stable-gift-use.mjs": "56e78fc4e28ea289c6bed8cdc8c5506b70ff6bf7",
  "modern/src/standard-street-module.mjs": "669f956f75a54d7348c663b977295de621d9ad07",
  "modern/src/r4-account-world-publisher.mjs": "9c5ad4e454d167e6318bca5d63a9a46968b01177",
  "modern/src/r4-account-http.mjs": "1982c0f29f2d87b6283b73be04ba6b27ab36ed86",
  "modern/scripts/dev-local-account.mjs": "7e02c6d140339ef55300e991771ef654d4681cdf",
  "modern/src/local-world-save-store.mjs": "d554b69749ae43c2e3a6695160f663f6af96adeb",
  "modern/src/original-r4-independent-world-disk.mjs": "0e9e818a716ced8b4326e68ffdb24699facf154f",
  "modern/src/shared-use-item-core.mjs": "3eabf09672a5c2a3a9afb9978ebea2d997ca0efc",
  "modern/src/original-r4-registration-state.mjs": "93c8fdc05828d0c7d860e7a460e1a5d74f91779a",
  "modern/src/original-r4-showcase-view.mjs": "82de0e6404f1fba4624e4612d3913899c3e1d44d",
  "modern/src/original-r4-balance-view.mjs": "cbabf39cebe860326788d09d75b2f3b8903b381c",
  "modern/src/shared-showcase-price.mjs": "f5fafa43ddaa01f4430e18e6e5a81c7d99506c62",
  "modern/src/shared-source-sale-tax.mjs": "98572d0ae076493a8ebf5a7b296a8136ea1240f7",
  "modern/src/original-r4-showcase-log.mjs": "01cc4ae8e7b019659af85feae8494eb8381ce94f"
};
for(const [path,sha] of Object.entries(pins)){
 const b=await readFile(join(root,path));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,path);
}
console.log('C199_PINS '+JSON.stringify(pins));
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')&&k!=='NODE_OPTIONS'));
const snapshot=async directory=>{
 const bytes=await Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
 const rec=bytes.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0];
 return {bytes,generation:rec.generation,world:JSON.parse(rec.world)};
};
test('C199 F189 ordinary eight-shelf investment, price boundary and depleted shared stock restart',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c199-ordinary-'));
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

 const credentials={ownerName:'c199owner',password:'c199OwnerPW'};
 const state=()=>snapshot(directory),shop=s=>s.world.shops[0],stock=(s,id)=>shop(s).item[id-1];
 const login=()=>ok('login',credentials);
 const dsl=await readFile(join(root,'custom/inc-item-data.cgi'),'utf8');
 assert.match(dsl,/CostShowcase8\s+128000/);
 assert.match(dsl,/MaxMoney\s+999999999/);
 const resizeSource=dsl.match(/@@ITEM\s+no\s+63\b([\s\S]*?)(?=@@ITEM)/i)[1];
 assert.match(resizeSource,/price\s+80000/);assert.match(resizeSource,/time\s+8h/);
 const shelfSource=await readFile(join(root,'modern/tests/original-perl/sc-s.cgi'),'utf8');
 assert.ok(shelfSource.includes('$DT->{showcase}[$no]=$itemno;'));
 assert.ok(shelfSource.includes('$DT->{price}[$no]=$price;'));
 assert.ok(shelfSource.includes('$prc!=0 ? $prc : int($ITEM[$itemno]->{price} / 100 * $per)'));
 const delta=(before,after)=>{
  assert.equal(after.world.revision,before.world.revision+1);
  assert.equal(after.generation,before.generation+1);
  assert.equal(after.bytes.filter((x,i)=>x!==before.bytes[i]).length,1);
  assert.equal(after.world.worldId,before.world.worldId);
 };
 const denials=[];
 async function deny(path,body,status,code){
  const before=await state(),result=await call(path,body);
  assert.equal(result.status,status,path+' '+result.json.code);assert.equal(result.json.ok,false);
  if(code)assert.equal(result.json.code,code);
  assert.deepEqual((await state()).bytes,before.bytes);
  denials.push({path,status,code:result.json.code,revision:before.world.revision});
 }
 await boot();
 await ok('register',{expectedRevision:1,...credentials,shopName:'C199 eight shelf shop',icon:3,confirmation:credentials.password});
 await login();const initial=await state(),iv=await ok('commerce');
 assert.equal(shop(initial).money,100000);assert.equal(stock(initial,63),1);assert.equal(stock(initial,79),5);
 assert.equal(iv.balance.shelfMaintenance,0);
 const offer=iv.useOffers.find(o=>o.itemId===63&&o.useId===7);
 assert.ok(offer?.canUse);assert.equal(offer.moneyPerUse,80000);assert.equal(offer.timePerUseSeconds,14400);
 const resize={expectedRevision:initial.world.revision,itemId:63,useId:7,requestedCount:1};
 await deny('use',{...resize,useId:8},400,'BAD_REQUEST');
 await deny('use',{...resize,requestedCount:2},400,'BAD_REQUEST');
 const result=await ok('use',resize),expanded=await state();delta(initial,expanded);
 assert.equal(result.details.showcaseCountBefore,1);assert.equal(result.details.showcaseCountAfter,8);
 assert.equal(result.details.moneySpent,80000);assert.equal(result.details.timeSpentSeconds,14400);
 assert.deepEqual(result.details.originalUseItem,[[63,1]]);
 assert.equal(shop(expanded).money,20000);assert.equal(shop(expanded).paytoday,shop(initial).paytoday+80000);
 assert.equal(shop(expanded).time,shop(initial).time+14400);assert.equal(stock(expanded,63),0);
 assert.deepEqual(shop(expanded).showcase,Array(8).fill(0));assert.deepEqual(shop(expanded).price,Array(8).fill(0));
 const expectedLog=[[expanded.world.nowSeconds,3,0,shop(initial).shopname+'的展示架已經變成8個了'],[expanded.world.nowSeconds,0,shop(initial).id,'展示架已經改成8個了']].map(row=>row.join('\t')+'\n').join('');
 assert.ok(expanded.world.period.disk.live['log0.cgi'].bytes.startsWith(expectedLog));
 const ev=await ok('commerce');assert.equal(ev.balance.shelfMaintenance,128000);
 assert.equal(ev.balance.accruedMaintenance,Math.trunc(shop(expanded).costtoday));
 assert.equal(shop(expanded).costtoday,shop(initial).costtoday);
 await deny('use',{...resize,expectedRevision:expanded.world.revision},409);
 const edit=(s,shelf,itemId,per,priceOverride=0)=>({expectedRevision:s.world.revision,shelf,itemId,per,priceOverride});
 await deny('showcase',edit(expanded,8,79,100),400,'BAD_REQUEST');
 await deny('showcase',edit(expanded,7,79,201),400,'BAD_REQUEST');
 await deny('showcase',edit(expanded,7,79,100,1000000000),400,'BAD_REQUEST');
 const a=await ok('showcase',edit(expanded,0,79,1)),first=await state();delta(expanded,first);
 assert.equal(a.details.unitPrice,100);assert.equal(shop(first).time,shop(expanded).time+600);
 const b=await ok('showcase',edit(first,7,79,200)),second=await state();delta(first,second);
 assert.equal(b.details.unitPrice,20000);assert.equal(shop(second).time,shop(first).time+600);
 const c=await ok('showcase',edit(second,7,79,200,999999999)),listed=await state();delta(second,listed);
 assert.equal(c.details.unitPrice,999999999);assert.equal(shop(listed).time,shop(second).time+600);
 assert.deepEqual(shop(listed).showcase,[79,0,0,0,0,0,0,79]);
 assert.deepEqual(shop(listed).price,[100,0,0,0,0,0,0,999999999]);
 assert.equal(stock(listed,79),5);assert.equal(shop(listed).money,20000);
 const verify=async(s,count)=>{
  const v=await ok('commerce');assert.equal(v.revision,s.world.revision);
  assert.equal(v.balance.shelfMaintenance,128000);assert.equal(v.shop.money,20000);
  assert.equal(v.shop.showcaseCount,8);assert.deepEqual(v.shop.showcase,shop(s).showcase);
  assert.deepEqual(v.shop.prices,shop(s).price);
  assert.equal(v.showcase.source,'r4-frozen-inc-sc.v1');assert.equal(v.showcase.rows.length,8);
  assert.equal(v.showcase.rows[0].itemId,79);assert.equal(v.showcase.rows[0].taxRate,0);assert.equal(v.showcase.rows[0].tax,0);
  assert.equal(v.showcase.rows[7].itemId,79);assert.equal(v.showcase.rows[7].taxRate,99);assert.equal(v.showcase.rows[7].tax,989999999);
  // Warehouse zero rows may be filtered; source holdings remain in the committed disk.
  const row=v.warehouse.rows.find(x=>x.itemId===79);
  assert.equal(row?.count??0,count);
  assert.deepEqual((await state()).bytes,s.bytes);
 };
 await verify(listed,5);
 const gift={expectedRevision:listed.world.revision,itemId:79,useId:1,requestedCount:1};
 const g=await ok('gift',gift),depleted=await state();delta(listed,depleted);
 assert.deepEqual(g.details.originalUseItem,[[79,5]]);assert.deepEqual(g.details.originalAddItem,[[15,1],[16,1],[17,1]]);
 assert.equal(stock(depleted,79),0);assert.equal(shop(depleted).time,shop(listed).time+1800);
 assert.deepEqual(shop(depleted).showcase,shop(listed).showcase);assert.deepEqual(shop(depleted).price,shop(listed).price);
 await verify(depleted,0);
 await deny('showcase',edit(depleted,1,79,100),409);
 const oldCookie=cookie;await stop();await boot();assert.deepEqual((await state()).bytes,depleted.bytes);
 cookie=oldCookie;await deny('commerce',undefined,401,'OWNER_SESSION_DENIED');
 cookie='';await login();const reopened=await state();delta(depleted,reopened);await verify(reopened,0);
 const rm8=await ok('showcase',edit(reopened,7,0,100)),removed=await state();delta(reopened,removed);
 assert.equal(rm8.details.displayedItemId,0);assert.deepEqual(shop(removed).showcase,[79,0,0,0,0,0,0,0]);
 assert.deepEqual(shop(removed).price,[100,0,0,0,0,0,0,0]);
 await ok('showcase',edit(removed,0,0,100));const final=await state();delta(removed,final);
 assert.deepEqual(shop(final).showcase,Array(8).fill(0));assert.deepEqual(shop(final).price,Array(8).fill(0));
 assert.equal(shop(final).money,20000);assert.equal(shop(final).paytoday,shop(expanded).paytoday);
 assert.equal(stock(final,79),0);for(const id of [15,16,17])assert.equal(stock(final,id),1);
 assert.equal(shop(final).costtoday,shop(initial).costtoday);assert.deepEqual(shop(final).exp,shop(initial).exp);
 const fv=await ok('commerce');assert.equal(fv.balance.shelfMaintenance,128000);assert.equal(fv.balance.accruedMaintenance,Math.trunc(shop(final).costtoday));
 console.log('C199_EIGHT_SHELF '+JSON.stringify({initialRevision:initial.world.revision,expandedRevision:expanded.world.revision,listedRevision:listed.world.revision,depletedRevision:depleted.world.revision,reopenedRevision:reopened.world.revision,finalRevision:final.world.revision,initialGeneration:initial.generation,finalGeneration:final.generation,cash:shop(final).money,maintenanceQuote:fv.balance.shelfMaintenance,accruedMaintenance:fv.balance.accruedMaintenance,shelves:shop(final).showcasecount,listingPrices:[100,20000,999999999],maxPriceTax:989999999,vouchers:stock(final,79),denials,ordinaryHttp:true,actualProcessRestart:true,naturalTimeTested:false,settlementTested:false,formalPlayerAcceptance:false}));
});
