import test from 'node:test';
import assert from 'node:assert/strict';
import {fork,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const root=resolve(process.argv[2]??'target');
const blob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const pins={
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/src/original-r4-account-registration-command.mjs": "0331d5d19ff70ab704e24fab2e754b0c586773f9",
  "modern/src/original-r4-stable-gift-use.mjs": "af0050c578bdc8c19cf40d38316b2fe6830c0ed9",
  "modern/scripts/dev-local-account.mjs": "666d0b913c3160c02049ed278958e8957e8dde9d",
  "modern/src/r4-account-http.mjs": "3aecd6b8fa677456e33f4050a2fb555c52c37f88",
  "modern/src/r4-account-world-publisher.mjs": "25287f45ea700e7aba9e53ae9c79f5340f1c1077",
  "modern/src/reviewed-world-time-history.mjs": "2a96bea050a8f0f5d15a51845138d6822e321446",
  "modern/src/reviewed-history-checkpoint-store.mjs": "9ac8c4cadc840b62ba49bfdf41769cc72790d42e",
  "modern/tests/offline/d128-signed-cash-publication.test.mjs": "d2667bc306c058bd5c125de9e685d238d882800b"
};
for(const [path,sha] of Object.entries(pins))assert.equal(blob(await readFile(join(root,path))),sha,path);
const safeEnv=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')&&k!=='NODE_OPTIONS'));
async function inventory(dir,prefix=''){
 const result={};
 for(const d of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const key=prefix+d.name,path=join(dir,d.name);
  if(d.isDirectory()){result[key+'/']='directory';Object.assign(result,await inventory(path,key+'/'));}
  else {assert.ok(d.isFile(),key);result[key]=createHash('sha256').update(await readFile(path)).digest('hex');}
 }
 return result;
}
test('C144 F121 native legal livestock precursor and exact signed-save restart',{timeout:180000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c144-livestock-'));
 let child,exited,origin,cookie='';
 const stop=async()=>{if(child?.connected)child.disconnect();if(exited)await exited;child=null;exited=null;};
 t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true});});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{env:{...safeEnv,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
  exited=once(child,'exit');child.stderr.resume();
  let out='',timer;
  try{return await Promise.race([new Promise((resolve,reject)=>{
   child.stdout.on('data',b=>{out+=b;const m=out.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
   exited.then(([code])=>reject(Error('candidate exited '+code)),reject);
  }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}
  finally{clearTimeout(timer);}
 }
 async function call(path,body,auth=true){
  const res=await fetch(origin+'/api/account/'+path,{method:body===undefined?'GET':'POST',headers:{...(auth&&cookie?{cookie}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});
  const json=await res.json(),wire=JSON.stringify(json);
  for(const s of ['ownerCredentials','ownerDirectory','careerProof','passwordHash','remoteaddr','auditArmyPW'])assert.ok(!wire.includes(s),s);
  const issued=res.headers.get('set-cookie');if(issued?.startsWith('akimono_owner=')&&!issued.includes('Max-Age=0'))cookie=issued.split(';')[0];
  return {status:res.status,json};
 }
 const ok=async(path,body)=>{const r=await call(path,body);assert.equal(r.status,200,path+' '+r.json.code);assert.equal(r.json.ok,true);return r.json;};
 const records=async()=>{const slots=await Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(dir,n),'utf8')));const top=slots.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0];return {generation:top.generation,world:JSON.parse(top.world)};};
 // Only real registration and authenticated HTTP mutations; no fixture world, RNG, clock or stock.
 origin=await boot();
 // C144 initial raw 409: old 22-character shop name exceeded source-reviewed max 20.
 await ok('register',{expectedRevision:1,ownerName:'debtaudit',shopName:'source army audit',icon:3,password:'auditArmyPW',confirmation:'auditArmyPW'});
 await ok('login',{ownerName:'debtaudit',password:'auditArmyPW'});
 const initial=await records();
 const start=initial.world.shops[0];
 assert.equal(initial.world.shops.length,1);
 assert.equal(start.id,100);
 assert.equal(start.money,100000);
 assert.equal(start.item[78],5);
 assert.equal(start.item[24]??0,0);
 const before=await inventory(dir);
 const command={expectedRevision:initial.world.revision,itemId:79,useId:4,requestedCount:1};
 for(const [body,auth] of [[command,false],[{...command,shopId:101},true],[{...command,randomDraws:[0]},true],[{...command,expectedRevision:command.expectedRevision-1},true]]){
  const result=await call('gift',body,auth);
  assert.ok(result.status>=400&&result.status<500,JSON.stringify(result));
  assert.equal(result.json.ok,false);
  assert.deepEqual(await inventory(dir),before,'rejected command must not publish');
 }
 const gifted=await ok('gift',command);
 assert.equal(gifted.details.shopId,100);
 assert.equal(gifted.details.itemId,79);
 assert.equal(gifted.details.useId,4);
 assert.equal(gifted.details.effectiveCount,1);
 assert.equal(gifted.details.moneySpent,0);
 assert.equal(gifted.details.timeSpentSeconds,1800);
 const after=await records(),shop=after.world.shops[0];
 assert.equal(after.generation,initial.generation+1);
 assert.equal(after.world.revision,initial.world.revision+1);
 assert.equal(shop.money,start.money);
 assert.equal(shop.time,start.time+1800);
 assert.equal(shop.item[78],4);
 assert.equal(shop.item[24],1);
 assert.deepEqual(shop.item.map((v,i)=>i===24||i===78?0:v),start.item.map((v,i)=>i===24||i===78?0:v));
 assert.deepEqual(shop.showcase,start.showcase);
 assert.deepEqual(shop.exp??{},start.exp??{});
 assert.equal(shop.paytoday,start.paytoday);
 assert.equal(shop.job,start.job);
 const slots=await Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(dir,n),'utf8')));
 const envelope=slots.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0];
 assert.equal(envelope.format,'akimono.local-world-save.v2');
 assert.equal(envelope.generation,after.generation);
 const proof=JSON.parse(envelope.careerProof);
 const last=proof.commands.at(-1);
 assert.deepEqual(last,{kind:'use-item',shopId:100,...command});
 const savedFiles=await inventory(dir);
 const stale=await call('gift',command);
 assert.ok(stale.status>=400&&stale.status<500);
 assert.equal(stale.json.ok,false);
 assert.deepEqual(await inventory(dir),savedFiles);
 const oldCookie=cookie;
 await stop();origin=await boot();cookie=oldCookie;
 assert.equal((await call('commerce')).status,401);
 await ok('login',{ownerName:'debtaudit',password:'auditArmyPW'});
 const reloaded=await records(),restored=reloaded.world.shops[0];
 for(const k of ['item','showcase','money','time','paytoday','job','exp'])assert.deepEqual(restored[k],shop[k],k);
 assert.ok(reloaded.generation>=after.generation);
 assert.ok(reloaded.world.revision>=after.world.revision);
 const read=await ok('commerce');
 assert.equal(read.revision,reloaded.world.revision);
 assert.equal(read.shop.money,restored.money);
 assert.equal(read.shop.time,restored.time);
 console.log('C144_LIVESTOCK '+JSON.stringify({registeredRevision:initial.world.revision,afterRevision:after.world.revision,restartedRevision:reloaded.world.revision,registeredGeneration:initial.generation,afterGeneration:after.generation,restartedGeneration:reloaded.generation,cash:restored.money,remaining:reloaded.world.nowSeconds-restored.time,gift:restored.item[78],livestock:restored.item[24]}));
 await ok('logout',{});
 assert.equal((await call('commerce')).status,401);
});
