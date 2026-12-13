import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';

// Independent exact F168 source tool economy and replay boundary.
const root=resolve(process.env.C174_TARGET);
const pins={
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/src/original-r4-stable-showcase-resize-use.mjs": "99a4447535f8966c1a15f873a44ad734410fe9dd",
  "modern/src/reviewed-showcase-resize-use.mjs": "f919c05998eafafeea89a2b21546a439e6c78745",
  "modern/src/shared-use-item-core.mjs": "6f9c45ea141f31474fe5942a0eb3cf209037c719",
  "modern/src/shared-use-experience.mjs": "86c89ed1fd372e6030c1150918415e3b46c806e2",
  "modern/src/original-inline-work-showcase-model.mjs": "d40c3c6137c466e9136f5bada225ea139311c71c",
  "modern/scripts/dev-local-account.mjs": "fe0d5c7e4cf3bde8dbe38338c3927089d31741f6",
  "modern/src/r4-account-http.mjs": "3aecd6b8fa677456e33f4050a2fb555c52c37f88",
  "modern/src/r4-account-world-publisher.mjs": "6f03100dcf4b457b5adb789f4b7196cd9928bab2",
  "modern/src/local-world-save-store.mjs": "f389494f5d656f92599380244271dcb43353a4de",
  "modern/src/original-r4-independent-world-disk.mjs": "06ef231613c62f4c801599e984ce8adb52d92ddc"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C174_PINS '+JSON.stringify(pins));
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')&&k!=='NODE_OPTIONS'));
async function hashes(dir,prefix=''){
 const entries={};
 for(const d of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const key=prefix+d.name,path=join(dir,d.name);
  if(d.isDirectory()){entries[key+'/']='directory';Object.assign(entries,await hashes(path,key+'/'));}
  else{assert.ok(d.isFile(),key);entries[key]=createHash('sha256').update(await readFile(path)).digest('hex');}
 }
 return entries;
}



test('C174 F168 lawful initial #63 tool: three shelves, source cost and clock, nocount denial and restart',{timeout:120000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c174-tool-'));
 let child,exited,origin,cookie='';
 async function stop(){if(child?.connected)child.disconnect();if(exited){const [code]=await exited;assert.equal(code,0);}child=null;exited=null;}
 t.after(async()=>{try{await stop();}finally{await rm(dir,{recursive:true,force:true});}});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{cwd:root,env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
  exited=once(child,'exit');child.stderr.resume();let output='',timer;
  try{return await Promise.race([new Promise((ok,bad)=>{child.stdout.on('data',b=>{output+=b;const m=output.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)ok(m[1]);});exited.then(([code])=>bad(Error('candidate exited '+code)),bad);}),new Promise((_,bad)=>{timer=setTimeout(()=>bad(Error('boot timeout')),30000);})]);}finally{clearTimeout(timer);}
 }
 const raw=await readFile(join(root,'custom/inc-item-data.cgi'),'utf8');
 const item=raw.match(/@@ITEM\s+no\s+63\b([\s\S]*?)(?=@@ITEM)/)[1];
 const uses=item.split('@@use').slice(1);
 assert.equal(uses.length,8);assert.match(item,/\bcode\s+edit-showcase/);assert.match(item,/\bflag\s+noshowcase\|norequest/);
 for(const [i,u] of uses.entries()){assert.match(u,new RegExp('\\btime\\s+'+(i+1)+'h\\b'));assert.match(u,new RegExp('\\bprice\\s+'+(i+1)*10000+'\\b'));assert.match(u,/\barg\s+nocount/);assert.match(u,/\buse\s+1\s+展示架擴建拆卸工具/);}
 const cash=Number(uses[2].match(/\bprice\s+(\d+)/)[1]),seconds=Number(uses[2].match(/\btime\s+(\d+)h/)[1])*1800;
 async function call(path,body){
  const res=await fetch(origin+'/api/account/'+path,{method:body===undefined?'GET':'POST',headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});
  const issued=res.headers.get('set-cookie');if(issued?.startsWith('akimono_owner=')&&!issued.includes('Max-Age=0'))cookie=issued.split(';')[0];
  return {status:res.status,json:await res.json()};
 }
 async function ok(path,body){const r=await call(path,body);assert.equal(r.status,200,path+' '+r.json.code);assert.equal(r.json.ok,true);return r.json;}
 async function snapshot(){
  const slots=await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(dir,n),'utf8'))));
  const e=slots.sort((a,b)=>b.generation-a.generation)[0];assert.equal(e.format,'akimono.local-world-save.v2');return {generation:e.generation,world:JSON.parse(e.world)};
 }
 const denials=[];
 async function deny(body,status,code){
  const before=await hashes(dir),state=await ok('commerce'),r=await call('use',body);
  assert.equal(r.status,status,JSON.stringify(r));assert.equal(r.json.ok,false);if(code)assert.equal(r.json.code,code);
  assert.deepEqual(await ok('commerce'),state);assert.deepEqual(await hashes(dir),before);
  denials.push({status:r.status,code:r.json.code,revision:state.revision});
 }
 origin=await boot();
 await ok('register',{expectedRevision:1,ownerName:'c174owner',shopName:'C174 source tool',icon:3,password:'c174-test-pw',confirmation:'c174-test-pw'});
 await ok('login',{ownerName:'c174owner',password:'c174-test-pw'});
 const initial=await ok('commerce'),before=await snapshot(),shop=before.world.shops[0];
 assert.equal(initial.revision,3);assert.equal(shop.item[62],1);assert.equal(shop.money,100000);assert.equal(shop.showcasecount,1);
 const offers=initial.useOffers.filter(o=>o.itemId===63).sort((a,b)=>a.useId-b.useId);assert.equal(offers.length,8);
 for(const [i,o] of offers.entries()){assert.equal(o.useId,i);assert.equal(o.moneyPerUse,(i+1)*10000);assert.equal(o.timePerUseSeconds,(i+1)*1800);assert.equal(o.singleUseOnly,true);assert.equal(o.owned,1);}
 assert.equal(offers[2].canUse,true);
 const cmd={expectedRevision:initial.revision,itemId:63,useId:2,requestedCount:1};
 await deny({...cmd,requestedCount:2},400,'BAD_REQUEST');
 await deny({...cmd,expectedRevision:initial.revision-1},409,'REVISION_CONFLICT');
 const result=await ok('use',cmd),d=result.details,after=await snapshot(),next=after.world.shops[0];
 assert.equal(result.revision,initial.revision+1);assert.equal(after.generation,before.generation+1);assert.equal(after.world.revision,result.revision);
 assert.equal(d.effectiveCount,1);assert.equal(d.moneySpent,cash);assert.equal(d.timeSpentSeconds,seconds);assert.equal(Object.hasOwn(d,'randomDrawsUsed'),false,'internal RNG counter must not leak in HTTP DTO');
 assert.equal(d.showcaseCountBefore,1);assert.equal(d.showcaseCountAfter,3);
 assert.equal(next.money,shop.money-cash);assert.equal(next.paytoday,shop.paytoday+cash);
 assert.equal(next.time,Math.max(shop.time,before.world.nowSeconds-259200)+seconds);
 const inventory=[...shop.item];inventory[62]--;assert.deepEqual(next.item,inventory);assert.deepEqual(next.exp??{},shop.exp??{});
 assert.equal(next.showcasecount,3);assert.deepEqual(next.showcase,[...shop.showcase,0,0]);assert.deepEqual(next.price,[...shop.price,0,0]);
 assert.equal(d.originalFunctionReturn,'展示架已經改成3個了');
 assert.equal(Object.hasOwn(d,'originalInlineLogCalls'),false,'internal callback receipt is not a public DTO field');
 const expectedLog=[[after.world.nowSeconds,3,0,shop.shopname+'的展示架已經變成3個了'],[after.world.nowSeconds,0,shop.id,'展示架已經改成3個了']].map(row=>row.join('\t')+'\n').join('');
 assert.ok(after.world.period.disk.live['log0.cgi'].bytes.startsWith(expectedLog),'actual committed reverse PushLog rows');
 assert.deepEqual(d.originalUseItem,[[63,1]]);assert.deepEqual(d.originalAddItem,[]);
 await deny(cmd,409,'REVISION_CONFLICT');await deny({...cmd,expectedRevision:after.world.revision},409);
 await stop();origin=await boot();cookie='';
 const reopened=await snapshot();assert.deepEqual(reopened,after);
 await ok('login',{ownerName:'c174owner',password:'c174-test-pw'});
 const final=await ok('commerce'),finalDisk=await snapshot();
 assert.equal(final.shop.money,next.money);assert.equal(final.shop.showcaseCount,3);assert.equal(finalDisk.world.shops[0].item[62],0);
 assert.deepEqual(finalDisk.world.shops[0].showcase,next.showcase);assert.deepEqual(finalDisk.world.shops[0].price,next.price);
 assert.equal(final.useOffers.filter(o=>o.itemId===63).every(o=>!o.canUse&&o.owned===0),true);
 console.log('C174_TOOL '+JSON.stringify({cash,seconds,before:{revision:before.world.revision,generation:before.generation,money:shop.money},after:{revision:after.world.revision,generation:after.generation,money:next.money,shelves:next.showcasecount},restart:{revision:finalDisk.world.revision,generation:finalDisk.generation},denials,formalPlayerAcceptance:false}));
});
