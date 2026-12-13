import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const root=resolve(process.env.C198_TARGET);
const pins={
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/tests/original-perl/pinned-membership-user.cgi": "8e817c535d4cd17e68d65f0e2f67846a344b5094",
  "modern/src/original-r4-account-password-command.mjs": "fbf1ab4c28ee2b1d2fb4f0efd00c13f97104be78",
  "modern/src/r4-owner-credential-record.mjs": "1522f41196f3ce923e1abc1504b44963468f9352",
  "modern/src/r4-stable-owner-sessions.mjs": "2e94fae6c8482f5e4a0805a8aa951a0bc47c323f",
  "modern/src/original-r4-stable-showcase-resize-use.mjs": "99a4447535f8966c1a15f873a44ad734410fe9dd",
  "modern/src/original-r4-stable-gift-use.mjs": "56e78fc4e28ea289c6bed8cdc8c5506b70ff6bf7",
  "modern/src/standard-street-module.mjs": "669f956f75a54d7348c663b977295de621d9ad07",
  "modern/src/r4-account-world-publisher.mjs": "9c5ad4e454d167e6318bca5d63a9a46968b01177",
  "modern/src/r4-account-http.mjs": "1982c0f29f2d87b6283b73be04ba6b27ab36ed86",
  "modern/scripts/dev-local-account.mjs": "7e02c6d140339ef55300e991771ef654d4681cdf",
  "modern/src/local-world-save-store.mjs": "d554b69749ae43c2e3a6695160f663f6af96adeb",
  "modern/src/original-r4-independent-world-disk.mjs": "0e9e818a716ced8b4326e68ffdb24699facf154f",
  "modern/src/reviewed-world-time-history.mjs": "7ce766207be2baac2b986479a88604b243ab636d",
  "modern/src/original-r4-registration-state.mjs": "93c8fdc05828d0c7d860e7a460e1a5d74f91779a",
  "modern/tests/original-perl/sc-s.cgi": "0bada620cff769bed782707d61b87e48cce0a58c",
  "modern/src/original-r4-showcase-view.mjs": "82de0e6404f1fba4624e4612d3913899c3e1d44d"
};
for(const [path,sha] of Object.entries(pins)){
 const b=await readFile(join(root,path));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,path);
}
console.log('C198_PINS '+JSON.stringify(pins));
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')&&k!=='NODE_OPTIONS'));
const snapshot=async directory=>{
 const bytes=await Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
 const rec=bytes.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0];
 return {bytes,generation:rec.generation,world:JSON.parse(rec.world),record:rec};
};
test('C198 F188 ordinary source repass preserves established shop and restart',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c198-ordinary-'));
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
  return {status:res.status,json,issued};
 }
 const ok=async(path,body)=>{const r=await call(path,body);assert.equal(r.status,200,path+' '+r.json.code);assert.equal(r.json.ok,true);return r.json;};

 const credentials={ownerName:'c198owner',password:'c198StartPW'};
 const nextPassword='c198Next_123';
 assert.equal(nextPassword.length,12);
 const state=()=>snapshot(directory),shop=s=>s.world.shops[0],stock=(s,id)=>shop(s).item[id-1];
 const login=password=>ok('login',{ownerName:credentials.ownerName,password});
 const source=await readFile(join(root,'modern/tests/original-perl/pinned-membership-user.cgi'),'utf8');
 const repass=source.match(/sub repass\s*\{([\s\S]*?)\n\}/)[1];
 assert.ok(repass.includes("$Q{pw1}ne$Q{pw2}")&&repass.includes("$Q{pw1}eq''"));
 assert.ok(repass.includes('length($Q{pw1})>12')&&repass.includes('[^a-zA-Z0-9_'));
 const delta=(before,after)=>{
  assert.equal(after.world.revision,before.world.revision+1);assert.equal(after.generation,before.generation+1);
  assert.equal(after.bytes.filter((x,i)=>x!==before.bytes[i]).length,1);
  assert.equal(after.world.worldId,before.world.worldId);
 };
 const economics=s=>Object.fromEntries(['id','name','shopname','money','paytoday','time','item','exp','job','showcase','price','showcasecount'].map(k=>[k,shop(s)[k]]));
 const denials=[];
 async function deny(path,body,status,code){
  const before=await state(),result=await call(path,body);
  assert.equal(result.status,status,path);assert.equal(result.json.ok,false);
  assert.equal(result.json.code,code);assert.deepEqual((await state()).bytes,before.bytes);
  denials.push({path,status,code,revision:before.world.revision});
 }
 function privacy(value,records){
  const wire=JSON.stringify(value);
  assert.ok(!wire.includes(credentials.password)&&!wire.includes(nextPassword),'no submitted password in public state or receipt');
  for(const rec of records){assert.ok(!wire.includes(rec.hash)&&!wire.includes(rec.salt),'no private verifier in public state or receipt');}
 }
 await boot();
 await ok('register',{expectedRevision:1,...credentials,shopName:'C198 continued shop',icon:3,confirmation:credentials.password});
 await login(credentials.password);
 const initial=await state();assert.equal(stock(initial,63),1);assert.equal(stock(initial,79),5);
 assert.equal(shop(initial).money,100000);
 const tool=await ok('use',{expectedRevision:initial.world.revision,itemId:63,useId:1,requestedCount:1});
 const expanded=await state();delta(initial,expanded);
 assert.equal(tool.details.showcaseCountAfter,2);assert.equal(shop(expanded).money,80000);
 assert.equal(stock(expanded,63),0);
 const listed=await ok('showcase',{expectedRevision:expanded.world.revision,shelf:1,itemId:79,per:110,priceOverride:0});
 const before=await state();delta(expanded,before);
 assert.equal(listed.details.unitPrice,11000);assert.deepEqual(shop(before).showcase,[0,79]);
 assert.deepEqual(shop(before).price,[0,11000]);
 const cmd={expectedRevision:before.world.revision,password:nextPassword,confirmation:nextPassword};
 const oldCookie=cookie;
 for(const [password,confirmation] of [[nextPassword,'different'],['',''],['a!b','a!b'],['1234567890123','1234567890123']])
  await deny('password',{...cmd,password,confirmation},409,'PASSWORD_CHANGE_REJECTED');
 await deny('password',{...cmd,expectedRevision:cmd.expectedRevision-1},409,'REVISION_CONFLICT');
 cookie='';await deny('password',cmd,401,'OWNER_SESSION_DENIED');cookie=oldCookie;
 const oldRecord=JSON.parse(before.record.ownerCredentials)[0];
 const changed=await call('password',cmd);assert.equal(changed.status,200);assert.equal(changed.json.code,'COMMITTED');
 assert.ok(changed.issued?.includes('Max-Age=0'),'source re-entry clears HTTP cookie');
 const after=await state();delta(before,after);
 assert.deepEqual(economics(after),economics(before));assert.equal(shop(after).pass,'');
 const nextRecord=JSON.parse(after.record.ownerCredentials)[0];
 assert.deepEqual(nextRecord.binding,oldRecord.binding);
 assert.ok(nextRecord.salt!==oldRecord.salt&&nextRecord.hash!==oldRecord.hash,'credential replaced without identity change');
 const proof=JSON.parse(after.record.careerProof);
 assert.deepEqual(proof.commands.at(-1),{kind:'change-owner-password',expectedRevision:before.world.revision,shopId:shop(before).id});
 privacy([changed.json,after.world,proof],[oldRecord,nextRecord]);
 assert.ok(after.bytes.every(x=>!x.includes(credentials.password)&&!x.includes(nextPassword)),'no plaintext credential persisted');
 cookie=oldCookie;await deny('commerce',undefined,401,'OWNER_SESSION_DENIED');
 await deny('gift',{expectedRevision:after.world.revision,itemId:79,useId:4,requestedCount:1},401,'OWNER_SESSION_DENIED');
 cookie='';await deny('login',credentials,401,'OWNER_LOGIN_DENIED');
 await login(nextPassword);
 const resumed=await state();delta(after,resumed);assert.deepEqual(economics(resumed),economics(after));
 const gift=await ok('gift',{expectedRevision:resumed.world.revision,itemId:79,useId:4,requestedCount:1});
 const acquired=await state();delta(resumed,acquired);
 assert.equal(gift.details.effectiveCount,1);assert.equal(stock(acquired,79),4);assert.equal(stock(acquired,25),1);
 assert.equal(shop(acquired).money,80000);
 assert.deepEqual(shop(acquired).showcase,[0,79]);assert.deepEqual(shop(acquired).price,[0,11000]);
 const sessionBeforeRestart=cookie;await stop();await boot();
 assert.deepEqual((await state()).bytes,acquired.bytes);
 cookie=sessionBeforeRestart;await deny('commerce',undefined,401,'OWNER_SESSION_DENIED');
 cookie='';await deny('login',credentials,401,'OWNER_LOGIN_DENIED');await login(nextPassword);
 const reopened=await state();delta(acquired,reopened);assert.deepEqual(economics(reopened),economics(acquired));
 const view=await ok('commerce');privacy(view,[oldRecord,nextRecord]);
 assert.equal(view.showcase.source,'r4-frozen-inc-sc.v1');assert.equal(view.showcase.rows[1].shelf,1);assert.equal(view.showcase.rows[1].itemId,79);
 // Ordinary F188 uses the source tax-only shelf projection; holdings/price are in the committed warehouse/shop DTOs.
 assert.equal(view.warehouse.rows.find(x=>x.itemId===79).count,4);assert.equal(view.shop.prices[1],11000);
 const removed=await ok('showcase',{expectedRevision:reopened.world.revision,shelf:1,itemId:0,per:100,priceOverride:0});
 const final=await state();delta(reopened,final);
 assert.equal(removed.details.displayedItemId,0);assert.deepEqual(shop(final).showcase,[0,0]);assert.deepEqual(shop(final).price,[0,0]);
 assert.equal(stock(final,79),4);assert.equal(stock(final,25),1);assert.equal(shop(final).money,80000);
 assert.deepEqual(shop(final).exp,shop(initial).exp);
 console.log('C198_REPASS '+JSON.stringify({initialRevision:initial.world.revision,establishedRevision:before.world.revision,changedRevision:after.world.revision,resumedRevision:resumed.world.revision,acquiredRevision:acquired.world.revision,reopenedRevision:reopened.world.revision,finalRevision:final.world.revision,initialGeneration:initial.generation,finalGeneration:final.generation,cash:shop(final).money,cow:stock(final,25),vouchers:stock(final,79),shelves:shop(final).showcasecount,denials,privateVerifierReplaced:true,publicHistoryNoSecret:true,ordinaryHttp:true,actualProcessRestart:true,naturalTimeTested:false,formalPlayerAcceptance:false}));
});
