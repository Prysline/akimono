import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const root=resolve(process.env.C192_TARGET);
const pins={
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/src/original-r4-stable-gift-use.mjs": "56e78fc4e28ea289c6bed8cdc8c5506b70ff6bf7",
  "modern/src/standard-street-module.mjs": "69562427a7e1722cd50c66af41bbb481ddb6c3c7",
  "modern/src/r4-account-world-publisher.mjs": "1e2719232e1723d3795cb099ee00cb4333357e38",
  "modern/src/r4-account-http.mjs": "1982c0f29f2d87b6283b73be04ba6b27ab36ed86",
  "modern/scripts/dev-local-account.mjs": "7e02c6d140339ef55300e991771ef654d4681cdf",
  "modern/src/local-world-save-store.mjs": "d554b69749ae43c2e3a6695160f663f6af96adeb",
  "modern/src/original-r4-independent-world-disk.mjs": "f53fb5aeec4ff3b1feb821399e8c95f1eedbf45f",
  "modern/src/shared-use-item-core.mjs": "3eabf09672a5c2a3a9afb9978ebea2d997ca0efc",
  "modern/src/original-r4-registration-state.mjs": "93c8fdc05828d0c7d860e7a460e1a5d74f91779a",
  "modern/tests/original-perl/core-item-s.cgi": "bf895cb9c4672fe984cc9be352d52a856d3ac4e3",
  "modern/tests/original-perl/whole.cgi": "778badaf157326bcfd1f8fa1e310d94f94995eb3"
};
for(const [path,sha] of Object.entries(pins)){
 const b=await readFile(join(root,path));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,path);
}
console.log('C192_PINS '+JSON.stringify(pins));
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')&&k!=='NODE_OPTIONS'));
const snapshot=async directory=>{
 const bytes=await Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
 const rec=bytes.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0];
 return {bytes,generation:rec.generation,world:JSON.parse(rec.world)};
};
test('C192 F184 ordinary training kit acquisition, source restriction and restart continuation',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c192-ordinary-'));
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
 const credentials={ownerName:'c192owner',password:'c192OwnerPW'};
 const state=()=>snapshot(directory);
 const shop=s=>s.world.shops[0];
 const stock=(s,id)=>shop(s).item[id-1];
 const login=()=>ok('login',credentials);
 const gift=async(useId,cost,adds)=>{
  const before=await state(),view=await ok('commerce');
  const offer=view.useOffers.find(x=>x.itemId===79&&x.useId===useId);
  assert.ok(offer?.canUse&&offer.maxUseCount>=1,'legal actual gift offer');
  assert.equal(view.revision,before.world.revision);
  const result=await ok('gift',{expectedRevision:view.revision,itemId:79,useId,requestedCount:1});
  const after=await state();
  assert.equal(result.details.effectiveCount,1);
  assert.equal(after.world.revision,before.world.revision+1);
  assert.equal(after.generation,before.generation+1);
  assert.equal(result.revision,after.world.revision);
  assert.equal(stock(after,79),stock(before,79)-cost);
  for(const id of adds)assert.equal(stock(after,id),stock(before,id)+1);
  assert.equal(shop(after).money,shop(before).money);
  assert.equal(shop(after).time,shop(before).time+1800);
  assert.equal(after.world.worldId,before.world.worldId);
  const expected=[...shop(before).item];expected[78]-=cost;for(const id of adds)expected[id-1]++;
  assert.deepEqual(shop(after).item,expected);
  assert.equal(after.bytes.filter((x,i)=>x!==before.bytes[i]).length,1);
  return after;
 };

 const raw=await readFile(join(root,'custom/inc-item-data.cgi'),'utf8');
 const kit=raw.match(/@@ITEM\s+no\s+37\b([\s\S]*?)(?=@@ITEM)/)[1];
 assert.match(kit,/\bflag\s+noshowcase\|norequest/);
 assert.equal(kit.split('@@USE').length-1,4);
 assert.match(kit,/\btime\s+12h/);assert.match(kit,/\bneedexp\s+20%/);
 const sourceGift=raw.match(/@@ITEM\s+no\s+79\b([\s\S]*?)(?=@@event)/)[1].split('@@USE');
 assert.match(sourceGift[3],/\buse\s+10\s+禮物卷/);
 assert.match(sourceGift[4],/\buse\s+2\s+禮物卷/);
 assert.match(sourceGift[4],/\bget\s+1\s+修行套組/);
 await boot();
 await ok('register',{expectedRevision:1,...credentials,shopName:'C192 training shop',icon:3,confirmation:credentials.password});
 await login();
 const initial=await state(),view=await ok('commerce');
 assert.equal(initial.world.shops.length,1);assert.equal(stock(initial,79),5);assert.equal(stock(initial,37),0);
 assert.equal(view.useOffers.find(x=>x.itemId===79&&x.useId===2).canUse,false);
 const denials=[];
 async function denied(path,body,expectedStatus,expectedCode){
  const before=await state(),r=await call(path,body);
  console.log('C192_DENIAL '+JSON.stringify({path,status:r.status,code:r.json.code,revision:before.world.revision}));
  assert.equal(r.status,expectedStatus);assert.equal(r.json.ok,false);
  if(expectedCode)assert.equal(r.json.code,expectedCode);
  assert.deepEqual((await state()).bytes,before.bytes);
  assert.equal((await ok('commerce')).revision,before.world.revision);
  denials.push({path,status:r.status,code:r.json.code});
 }
 await denied('gift',{expectedRevision:view.revision,itemId:79,useId:2,requestedCount:1},409);
 const acquired=await gift(3,2,[37]);
 const owned=await ok('commerce');assert.equal(owned.warehouse.rows.find(x=>x.itemId===37).count,1);
 assert.equal(owned.useOffers.some(x=>x.itemId===37),false);
 for(let useId=0;useId<4;useId++){
  await denied('use',{expectedRevision:owned.revision,itemId:37,useId,requestedCount:1},400,'BAD_REQUEST');
 }
 // Source noshowcase must not become an economic mutation even when owned.
 await denied('showcase',{expectedRevision:owned.revision,shelf:0,itemId:37,per:100,priceOverride:0},409);
 const oldCookie=cookie;await stop();await boot();
 assert.deepEqual((await state()).bytes,acquired.bytes);
 cookie=oldCookie;assert.equal((await call('commerce')).status,401);
 cookie='';await login();
 const reopened=await state();assert.equal(reopened.world.worldId,acquired.world.worldId);
 assert.equal(reopened.generation,acquired.generation+1);
 assert.deepEqual(shop(reopened).item,shop(acquired).item);
 assert.deepEqual(shop(reopened).exp,shop(acquired).exp);
 const discarded=await ok('discard',{expectedRevision:reopened.world.revision,itemId:37,count:1});
 const cleared=await state();assert.equal(discarded.details.discardedCount,1);
 assert.equal(stock(cleared,37),0);assert.equal(stock(cleared,79),3);
 assert.equal(cleared.generation,reopened.generation+1);
 assert.equal(shop(cleared).money,shop(reopened).money);
 const final=await gift(3,2,[37]);
 assert.equal(stock(final,37),1);assert.equal(stock(final,79),1);
 assert.equal(shop(final).money,shop(initial).money);
 assert.deepEqual(shop(final).exp,shop(initial).exp);
 assert.deepEqual(shop(final).showcase,shop(initial).showcase);
 assert.equal(final.world.worldId,initial.world.worldId);
 console.log('C192_TRAINING '+JSON.stringify({initialRevision:initial.world.revision,acquiredRevision:acquired.world.revision,reopenedRevision:reopened.world.revision,discardRevision:cleared.world.revision,finalRevision:final.world.revision,initialGeneration:initial.generation,finalGeneration:final.generation,kit:stock(final,37),vouchers:stock(final,79),cash:shop(final).money,denials,ordinaryHttp:true,actualProcessRestart:true,skillGrowthTested:false,naturalSaleTested:false,formalPlayerAcceptance:false}));
});
