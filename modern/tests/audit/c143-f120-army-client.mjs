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
 '_config.cgi':'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0',
 'modern/tests/original-perl/pinned-army-view.cgi':'ed89b1213ec236eb224dac048314be4073c30566',
 'modern/tests/original-perl/pinned-army.cgi':'cd29bcbfe52bac84794c4c79426bd559d7616d85',
 'modern/tests/original-perl/calc.cgi':'586354a9a300e26d0e12a4efa512fa25760e3197',
 'modern/tests/original-perl/inc-turn.cgi':'b8a4980275f475a952846a8d6072fad45f8dff50',
 'modern/tests/original-perl/write.cgi':'203f33b37511e838800a45b84183af98fcf46e4c',
 'modern/tests/original-perl/inc-func.cgi':'e7a8add7b0291901e71fe797783b664dff1568a0',
 'modern/tests/original-perl/core-detail.cgi':'9a83d26fb29edee4032958f1e6de837a250f3384',
 'modern/tests/original-perl/pinned-custom.cgi':'93d7f77df648df0c46e5dca4763afd3d2c48654b',
 'modern/tests/original-perl/original-r4-army-view-probe.pl':'d43c164f8d9af866cc4775c31cbc365bb73aec8e',
 'modern/src/b-account-army-read.mjs':'3c406bc55e2da6ba6f22ce4823fc7d46d87d249e',
 'modern/src/original-r4-army-view.mjs':'2dfbbe217034be78e351de460b0514897fefddb1',
 'modern/scripts/dev-local-account.mjs':'666d0b913c3160c02049ed278958e8957e8dde9d',
 'modern/src/r4-account-http.mjs':'3aecd6b8fa677456e33f4050a2fb555c52c37f88',
 'modern/src/r4-account-world-publisher.mjs':'25287f45ea700e7aba9e53ae9c79f5340f1c1077'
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
test('C143 F120 native mercenary quote follows legal commerce and original Perl with full save inventory unchanged on reads',{timeout:180000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c143-army-'));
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
 let prior=null;
 async function inspect(stage){
  const before=await inventory(dir),{generation,world}=await records(),s=world.shops[0];
  assert.equal(world.shops.length,1);assert.equal(s.id,100);assert.equal(s.guild,'');
  assert.deepEqual(Object.keys(world.period.disk.live).sort(),['guild.cgi','guildbal.cgi','lasttime.cgi','log0.cgi','log1.cgi','log2.cgi','play.cgi']);
  const dto=await ok('army');
  assert.equal(dto.revision,world.revision);assert.equal(dto.shopId,s.id);assert.equal(dto.shopName,s.shopname);
  assert.equal(dto.scope,'stable-independent-absent-army');assert.equal(dto.code,'ARMY_FACILITY_VIEW');
  assert.equal(dto.armyFilePresent,false);assert.equal(dto.count,0);assert.equal(dto.riot,false);assert.equal(dto.rebellion,false);
  assert.equal(dto.dignity,s.dignity);assert.equal(dto.maximum,s.dignity*1000);assert.equal(dto.unitPrice,1000);
  assert.equal(dto.committable,false);assert.equal(dto.submissionAvailable,false);assert.equal(dto.militaryMutationAvailable,false);
  // Original view probe adapts identity/DataRead/ReadArmy; inputs here come from actual persisted world, not fixture money or time.
  const oracle=JSON.parse(execFileSync('perl',[join(root,'modern/tests/original-perl/original-r4-army-view-probe.pl'),JSON.stringify({nowSeconds:world.nowSeconds,dignity:s.dignity,money:s.money,time:s.time,army:0,rebel:false,riot:false})],{encoding:'utf8',timeout:30000}));
  assert.deepEqual(Object.fromEntries(Object.keys(oracle).map(k=>[k,dto[k]])),oracle);
  assert.equal((await call('army',undefined,false)).status,401);
  assert.equal((await call('army?shopId=101')).status,404);
  assert.equal((await call('army',{expectedRevision:world.revision})).status,404);
  assert.deepEqual(await ok('army'),dto);
  // Import the real HTTP-served F120 module, not a fixture or a patched DTO.
  const served=await fetch(origin+'/account-entry-client.js');
  assert.equal(served.status,200);
  const bytes=Buffer.from(await served.arrayBuffer());
  assert.equal(blob(bytes),'09c0c6952f34d89c57dc0ec5765d62ba9265fe5d');
  assert.deepEqual(bytes,await readFile(join(root,'modern/local-ui/account-entry-client.js')));
  const {createAccountEntryClient}=await import('data:text/javascript;base64,'+bytes.toString('base64'));
  const client=auth=>createAccountEntryClient((path,opts)=>fetch(origin+path,{...opts,headers:auth?{cookie}:{},signal:AbortSignal.timeout(30000)}));
  assert.deepEqual(await client(true).army(),{kind:'ok',...dto});
  assert.deepEqual(await client(false).army(),{kind:'unknown'});
  for(const [route,path,sha] of [
   ['/','modern/local-ui/account-entry.html','c8b7f9f5d517e81feb0d5b773fc07e613fb5d95f'],
   ['/assets/image/kao/kaoarmy.png','modern/local-ui/assets/image/kao/kaoarmy.png','edbed0b133c9799a42baff6ed4455c46c84673a2']
  ]){
   const response=await fetch(origin+route);
   assert.equal(response.status,200);
   const actual=Buffer.from(await response.arrayBuffer());
   assert.equal(blob(actual),sha);
   assert.deepEqual(actual,await readFile(join(root,path)));
  }

  const commerce=await ok('commerce');
  assert.equal(commerce.revision,world.revision);assert.equal(commerce.shop.money,s.money);assert.equal(commerce.shop.time,s.time);
  assert.deepEqual(await inventory(dir),before,'all save files unchanged by quote, refusal and commerce reads');
  if(prior){assert.ok(world.revision>prior.revision);assert.ok(generation>prior.generation);}
  prior={revision:world.revision,generation};
  console.log('C143_ARMY '+JSON.stringify({stage,revision:world.revision,generation,money:s.money,time:s.time,stockTimeSeconds:dto.stockTimeSeconds,maximum:dto.maximum,files:Object.keys(before).length,canHire:dto.canHire}));
  return {commerce,shop:s,dto};
 }
 origin=await boot();
 assert.equal((await call('army',undefined,false)).status,401);
 await ok('register',{expectedRevision:1,ownerName:'armyaudit',shopName:'source army audit',icon:3,password:'auditArmyPW',confirmation:'auditArmyPW'});
 await ok('login',{ownerName:'armyaudit',password:'auditArmyPW'});
 let state=await inspect('registered');
 await ok('gift',{expectedRevision:state.commerce.revision,itemId:79,useId:0,requestedCount:1});
 state=await inspect('gift');
 await ok('discard',{expectedRevision:state.commerce.revision,itemId:9,count:1});
 state=await inspect('discarded');
 const offer=state.commerce.marketOffers.find(x=>x.itemId===9);
 assert.ok(offer?.canBuy&&offer.price>0&&offer.marketStock>0);
 const oldMoney=state.shop.money;
 const paid=await ok('buy',{expectedRevision:state.commerce.revision,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
 assert.equal(paid.details.totalPaid,offer.price);assert.equal(paid.details.purchasedCount,1);
 state=await inspect('paid');assert.equal(state.shop.money,oldMoney-offer.price);
 await ok('showcase',{expectedRevision:state.commerce.revision,shelf:0,itemId:79,per:100,priceOverride:0});
 state=await inspect('listed');
 const previous=state.dto,oldCookie=cookie;
 await stop();origin=await boot();cookie=oldCookie;
 assert.equal((await call('army')).status,401);
 await ok('login',{ownerName:'armyaudit',password:'auditArmyPW'});
 state=await inspect('restarted');
 assert.deepEqual(state.dto,{...previous,revision:state.dto.revision});
 await ok('logout',{});
 assert.equal((await call('army')).status,401);
});
