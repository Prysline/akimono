import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,realpath,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(process.env.C194_TARGET);
const pins={
  "custom/inc-menu.cgi": "53e8e64f1b3c1d0eeb67104cc3377b50996c4187",
  "modern/scripts/dev-local-account.mjs": "7e02c6d140339ef55300e991771ef654d4681cdf",
  "modern/src/b-account-wis.mjs": "79b55a025e903be96a031e97577f194c6109da4a",
  "modern/src/local-world-save-store.mjs": "d554b69749ae43c2e3a6695160f663f6af96adeb",
  "modern/src/original-r4-independent-world-disk.mjs": "0e9e818a716ced8b4326e68ffdb24699facf154f",
  "modern/src/original-r4-wis.mjs": "18be457bc822187422962a2126a0f880732d423c",
  "modern/src/r4-account-http.mjs": "1982c0f29f2d87b6283b73be04ba6b27ab36ed86",
  "modern/src/r4-account-world-publisher.mjs": "9c5ad4e454d167e6318bca5d63a9a46968b01177",
  "modern/src/r4-reviewed-wis-subdata.mjs": "d164b2ddf71854d6e133f1fb8f44888613d4b829",
  "modern/src/r4-stable-owner-sessions.mjs": "2e94fae6c8482f5e4a0805a8aa951a0bc47c323f",
  "modern/src/reviewed-world-time-history.mjs": "7ce766207be2baac2b986479a88604b243ab636d",
  "modern/tests/original-perl/pinned-wis.cgi": "9cf103e681229dd765c04465a41aa4975d9d7fac"
};
for(const [path,sha] of Object.entries(pins)){
 const b=await readFile(join(root,path));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,path);
}
console.log('C194_PINS '+JSON.stringify(pins));
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')&&k!=='NODE_OPTIONS'));
const snapshot=async dir=>{
 const bytes=await Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(dir,n),'utf8')));
 const rec=bytes.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0];
 return {bytes,generation:rec.generation,world:JSON.parse(rec.world)};
};
function client(origin,cookie='',userAgent='C194 ordinary HTTP'){
 return {get cookie(){return cookie;},async call(path,body){
  const r=await fetch(origin+'/api/account/'+path,{method:body===undefined?'GET':'POST',headers:{'user-agent':userAgent,...(cookie?{cookie}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});
  const json=await r.json(),issued=r.headers.get('set-cookie');
  if(issued?.startsWith('akimono_owner=')&&!issued.includes('Max-Age=0'))cookie=issued.split(';')[0];
  return {status:r.status,json};
 }};
}
async function ok(c,path,body){
 const r=await c.call(path,body);assert.equal(r.status,200,path+' '+r.json.code);assert.equal(r.json.ok,true);return r.json;
}
async function unchanged(dir,action){
 const b=await snapshot(dir),result=await action();assert.deepEqual((await snapshot(dir)).bytes,b.bytes);return result;
}
function delta(b,a){
 assert.equal(a.generation,b.generation+1);assert.equal(a.world.revision,b.world.revision+1);
 assert.equal(a.world.worldId,b.world.worldId);assert.equal(a.bytes.filter((x,i)=>x!==b.bytes[i]).length,1);
}
test('C194 default ordinary CLI WIS admission boundary, no privileged composition',{timeout:90000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c194-ordinary-'));
 const child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 const exited=once(child,'exit');child.stderr.resume();
 t.after(async()=>{try{if(child.connected)child.disconnect();const [code,signal]=await exited;assert.equal(code,0);assert.equal(signal,null);}finally{await rm(dir,{recursive:true,force:true});}});
 let out='',timer;
 const origin=await Promise.race([new Promise((resolve,reject)=>{
  child.stdout.on('data',b=>{out+=b;const m=out.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
  exited.then(([code])=>reject(Error('CLI exit '+code)),reject);
 }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]).finally(()=>clearTimeout(timer));
 const c=client(origin),credentials={ownerName:'c194owner',password:'c194OwnerPW'};
 await ok(c,'register',{expectedRevision:1,...credentials,shopName:'C194 ordinary shop',icon:3,confirmation:credentials.password});
 await ok(c,'login',credentials);const view=await ok(c,'commerce'),initial=await snapshot(dir);
 assert.equal(initial.world.shops.length,1);assert.equal(initial.world.shops[0].money,100000);
 for(const [path,body,code] of [['wis/form',undefined,'NOT_FOUND'],['wis/menu',{expectedRevision:view.revision},'ACCOUNT_TRANSITION_NOT_REVIEWED'],['wis/send',{expectedRevision:view.revision,command:{kind:'send-wis',recipientId:100,message:'ordinary'}},'ACCOUNT_TRANSITION_NOT_REVIEWED']]){
  const r=await unchanged(dir,()=>c.call(path,body));assert.equal(r.status,404,path);assert.equal(r.json.code,code);assert.equal(r.json.ok,false);
  console.log('C194_ORDINARY '+JSON.stringify({path,status:r.status,code:r.json.code,revision:view.revision}));
 }
 assert.equal((await ok(c,'commerce')).revision,view.revision);
});
test('C194 controlled managed V3 source WIS overwrite, reopen, actor-scoped consume once',{timeout:120000},async t=>{
 const base=await realpath(await mkdtemp(join(tmpdir(),'c194-managed-'))),dir=join(base,'street-a');
 const {getAccountWorldRuntimePin,prepareReservedAccountWorld,startManagedReservedAccountServerV3}=await import(pathToFileURL(join(root,'modern/scripts/dev-local-account.mjs')).href);
 let h;t.after(async()=>{try{await h?.close();}finally{await rm(base,{recursive:true,force:true});}});
 const worldId='b0ed6849-e110-4cbb-9c63-09ae326adb77',runtimePin=await getAccountWorldRuntimePin(),scope={operatingStreetId:'street-a',worldId,ruleModuleId:'standard-street'},context={},lease={};
 const settings={directory:dir,worldId,runtimePin,platformRegistration:{operatingStreetId:'street-a',settingsVersionId:'standard-street-source-v1',authorizeIntent:({context:c})=>c===context},platformTime:{authorizeLease:({context:c,lease:l,scope:s})=>c===context&&l===lease&&s.operatingStreetId==='street-a'&&s.worldId===worldId&&s.ruleModuleId==='standard-street'}};
 await prepareReservedAccountWorld({directory:dir,worldId,runtimePin,initialize:true});h=await startManagedReservedAccountServerV3(settings);
 const schedule=()=>h.readCommittedSchedule({worldId,ruleModuleId:'standard-street'});
 const creds=i=>({ownerName:'owner'+i,password:'pw_'+i});
 for(let i=0;i<2;i++){
  const r=await h.registerPlatformOwner({context,intent:{...scope,accountId:'account-owner-'+i,settingsVersionId:'standard-street-source-v1',operationId:'22222222-2222-4222-8222-22222222222'+i},request:{client:{ip:'192.0.2.'+(10+i),userAgent:'controlled trusted supervisor',mobile:false}},body:{expectedRevision:schedule().worldRevision,...creds(i),shopName:'source shop '+i,icon:3,confirmation:creds(i).password}});
  assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.receipt.shopId,100+i);
 }
 let a=client(h.origin,'','C194 controlled owner 0'),b=client(h.origin,'','C194 controlled owner 1');
 await ok(a,'login',creds(0));
 const overlap=await unchanged(dir,()=>client(h.origin,'','C194 controlled owner 0').call('login',creds(1)));assert.equal(overlap.status,401);assert.equal(overlap.json.code,'OWNER_LOGIN_DENIED');
 console.log('C194_OVERLAP '+JSON.stringify({status:overlap.status,code:overlap.json.code}));
 await ok(b,'login',creds(1));
 const start=await snapshot(dir),name='101-wis.cgi',mail=s=>s.world.period.disk.subdata?.[name];
 assert.equal(mail(start),undefined);
 async function send(message){
  const before=await snapshot(dir),r=await ok(a,'wis/send',{expectedRevision:before.world.revision,command:{kind:'send-wis',recipientId:101,message}}),after=await snapshot(dir);
  delta(before,after);assert.equal(r.revision,after.world.revision);assert.deepEqual(after.world.shops,before.world.shops);
  assert.equal(r.details.suppressMenu,true);assert.ok(mail(after));return after;
 }
 const first=await send('first message');assert.match(mail(first).bytes,/first message/);
 const second=await send('<wood> & last');assert.doesNotMatch(mail(second).bytes,/first message/);assert.match(mail(second).bytes,/&lt;wood&gt; &amp; last/);
 const oldCookie=b.cookie;
 // Actor A cannot consume recipient B's mailbox through its own menu.
 const emptyA=await unchanged(dir,()=>ok(a,'wis/menu',{expectedRevision:second.world.revision}));
 assert.equal(emptyA.code,'WIS_EMPTY');assert.equal(emptyA.details.shopId,100);
 await h.close();h=null;h=await startManagedReservedAccountServerV3(settings);
 assert.deepEqual((await snapshot(dir)).bytes,second.bytes);
 b=client(h.origin,oldCookie,'C194 controlled owner 1');assert.equal((await unchanged(dir,()=>b.call('commerce'))).status,401);
 b=client(h.origin,'','C194 controlled owner 1');await ok(b,'login',creds(1));const reopened=await snapshot(dir);
 assert.deepEqual(mail(reopened),mail(second));
 await unchanged(dir,()=>ok(b,'commerce'));await unchanged(dir,()=>ok(b,'wis/form'));
 const stale=await unchanged(dir,()=>b.call('wis/menu',{expectedRevision:reopened.world.revision-1}));
 assert.equal(stale.status,409);assert.equal(stale.json.code,'REVISION_CONFLICT');
 const got=await ok(b,'wis/menu',{expectedRevision:reopened.world.revision}),consumed=await snapshot(dir);
 delta(reopened,consumed);assert.deepEqual(got.details,{shopId:101,mailboxPresent:true,display:{kind:'wis',sender:'owner0',text:'<wood> & last'}});
 assert.equal(mail(consumed),undefined);assert.deepEqual(consumed.world.shops,reopened.world.shops);
 const empty=await unchanged(dir,()=>ok(b,'wis/menu',{expectedRevision:consumed.world.revision}));
 assert.equal(empty.code,'WIS_EMPTY');assert.deepEqual(empty.details,{shopId:101,mailboxPresent:false,display:null});
 await h.close();h=null;h=await startManagedReservedAccountServerV3(settings);
 assert.deepEqual((await snapshot(dir)).bytes,consumed.bytes);
 b=client(h.origin,'','C194 controlled owner 1');await ok(b,'login',creds(1));const final=await snapshot(dir);assert.equal(mail(final),undefined);
 const afterReopen=await unchanged(dir,()=>ok(b,'wis/menu',{expectedRevision:final.world.revision}));assert.equal(afterReopen.code,'WIS_EMPTY');
 console.log('C194_MANAGED '+JSON.stringify({startRevision:start.world.revision,firstRevision:first.world.revision,overwriteRevision:second.world.revision,reopenedRevision:reopened.world.revision,consumedRevision:consumed.world.revision,finalRevision:final.world.revision,startGeneration:start.generation,finalGeneration:final.generation,overwrite:true,actorScoped:true,staleRefused:true,reopenCount:2,oneTimeConsume:true,managedV3:true,ordinaryPlayerAcceptance:false,actualProcessRestart:false}));
});
