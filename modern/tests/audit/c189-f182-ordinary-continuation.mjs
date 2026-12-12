import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const root=resolve(process.argv[2]??'target');
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')&&k!=='NODE_OPTIONS'));
const snapshot=async directory=>{
 const bytes=await Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
 const rec=bytes.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0];
 return {bytes,generation:rec.generation,world:JSON.parse(rec.world)};
};
test('C189 F182 ordinary owner legal livestock acquisition, production boundary and genuine restart continuation',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c189-ordinary-'));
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
 const credentials={ownerName:'c189owner',password:'c189OwnerPW'};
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
 await boot();
 await ok('register',{expectedRevision:1,...credentials,shopName:'C189 source farm',icon:3,confirmation:credentials.password});
 await login();
 const initial=await state();
 assert.equal(initial.world.shops.length,1);assert.equal(stock(initial,79),5);assert.equal(stock(initial,25),0);
 const cow=await gift(4,1,[25]);
 const view=await ok('commerce');
 assert.equal(view.warehouse.rows.find(x=>x.itemId===25).count,1);
 // This exact version's ordinary reviewed USE gate excludes dairy production.
 // Observe the real denial, do not call a private transition or fake a positive.
 const denied=await call('use',{expectedRevision:cow.world.revision,itemId:25,useId:0,requestedCount:1});
 console.log('C189_PRODUCTION_BOUNDARY '+JSON.stringify({status:denied.status,code:denied.json.code,revision:cow.world.revision,ordinaryProductionAccepted:denied.json.ok===true}));
 assert.equal(denied.status,400);assert.equal(denied.json.code,'BAD_REQUEST');assert.deepEqual((await state()).bytes,cow.bytes);
 const army=await ok('army');assert.equal(army.shopId,100);assert.equal(army.revision,cow.world.revision);
 assert.deepEqual((await state()).bytes,cow.bytes);
 const oldCookie=cookie;await stop();await boot();
 assert.deepEqual((await state()).bytes,cow.bytes);
 cookie=oldCookie;assert.equal((await call('commerce')).status,401);
 cookie='';await login();
 const reopened=await state();assert.equal(reopened.world.worldId,cow.world.worldId);
 assert.equal(reopened.generation,cow.generation+1);assert.deepEqual(shop(reopened).item,shop(cow).item);
 const maps=await gift(0,2,[12,9,14]);
 const final=await gift(4,1,[25]);
 assert.equal(stock(final,25),2);assert.equal(stock(final,79),1);
 assert.equal(stock(final,26),stock(initial,26));
 const last=await ok('commerce');assert.equal(last.revision,final.world.revision);
 assert.equal(last.warehouse.rows.find(x=>x.itemId===25).count,2);
 assert.deepEqual((await state()).bytes,final.bytes);
 console.log('C189_ORDINARY_CONTINUATION '+JSON.stringify({initialRevision:initial.world.revision,cowRevision:cow.world.revision,reopenRevision:reopened.world.revision,mapRevision:maps.world.revision,finalRevision:final.world.revision,initialGeneration:initial.generation,finalGeneration:final.generation,cows:stock(final,25),vouchers:stock(final,79),money:shop(final).money,oldSessionDenied:true,actualProcessRestart:true,ordinaryHttp:true,productionAccepted:false,formalPlayerAcceptance:false}));
});
