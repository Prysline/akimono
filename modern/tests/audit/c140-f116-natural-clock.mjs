import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

const root=resolve(process.argv[2]??'target');
const pin=async(path,sha)=>{
 const b=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,path);
 return b.toString('utf8');
};
const config=await pin('_config.cgi','87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0');
const read=await pin('modern/tests/original-perl/inc-func.cgi','e7a8add7b0291901e71fe797783b664dff1568a0');
await pin('modern/scripts/dev-local-account.mjs','edd3ee2b36a8ad2005fe126c6e8802fcbff1c7e5');
await pin('modern/src/r4-account-world-publisher.mjs','a8e1422b89effaac42865b3601ab70252a291488');
await pin('modern/src/r4-account-http.mjs','31de6c0fac8fb87ea006e81492c0198313d82bb6');
assert.match(config,/\$UPDATE_TIME\s*=\s*60\*5\s*;/);
assert.ok(read.includes("RequireFile('inc-turn.cgi') if $NOW_TIME-$DTlasttime>$UPDATE_TIME;"));
const safeEnv=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')&&k!=='NODE_OPTIONS'));
const now=()=>Math.floor(Date.now()/1000);
const snapshot=async directory=>{
 const bytes=await Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n),'utf8')));
 const records=bytes.map(JSON.parse).sort((a,b)=>b.generation-a.generation);
 const {generation,world:serialized}=records[0],world=JSON.parse(serialized);
 const mtime=world.period.disk.live['lasttime.cgi'].mtime;
 assert.ok(Number.isSafeInteger(mtime)&&mtime>0,'source lasttime mtime');
 return {generation,world,mtime,bytes};
};
test('C140 F116 native owner request must publish an original due Turn after real elapsed wall time',{timeout:420000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'c140-natural-'));
 const child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{env:{...safeEnv,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 const exited=once(child,'exit');
 t.after(async()=>{if(child.connected)child.disconnect();await exited;await rm(directory,{recursive:true,force:true});});
 child.stderr.resume();
 let out='',timer;
 let origin;
 try{origin=await Promise.race([new Promise((resolve,reject)=>{
  child.stdout.on('data',b=>{out+=b;const m=out.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
  exited.then(([code])=>reject(Error('candidate exited '+code)),reject);
 }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}
 finally{clearTimeout(timer);}
 let cookie='';
 const call=async(path,body)=>{
  const res=await fetch(origin+'/api/account/'+path,{method:body===undefined?'GET':'POST',headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});
  const json=await res.json();
  const issued=res.headers.get('set-cookie');if(issued?.startsWith('akimono_owner=')&&!issued.includes('Max-Age=0'))cookie=issued.split(';')[0];
  return {status:res.status,json};
 };
 const ok=async(path,body)=>{const r=await call(path,body);assert.equal(r.status,200,path+' '+r.json.code);assert.equal(r.json.ok,true);return r.json;};
 await ok('register',{expectedRevision:1,ownerName:'clockaudit',shopName:'natural clock audit',icon:3,password:'clockAuditPW',confirmation:'clockAuditPW'});
 await ok('login',{ownerName:'clockaudit',password:'clockAuditPW'});
 const initial=await ok('commerce'),before=await snapshot(directory);
 assert.equal(before.world.shops.length,1);
 assert.equal(initial.revision,before.world.revision);
 assert.equal(initial.nowSeconds,before.world.nowSeconds);
 const start=now();
 assert.ok(start-before.mtime<=300,'baseline already due; cannot isolate first boundary');
 const deadline=Math.max(start,before.mtime)+302;
 assert.ok(deadline-start<=330);
 console.log('C140_BEFORE '+JSON.stringify({wall:start,deadline,mtime:before.mtime,worldNow:before.world.nowSeconds,revision:before.world.revision,generation:before.generation,remaining:initial.ownerClock.remainingSeconds}));
 while(now()<deadline)await sleep(Math.min(1000,Math.max(1,(deadline-now())*1000)));
 const observed=now();
 assert.ok(observed-before.mtime>300,'original strict gate');
 assert.ok(observed-before.mtime<=3600,'bounded native source scope');
 const result=await call('commerce'),after=await snapshot(directory);
 console.log('C140_AFTER '+JSON.stringify({wall:observed,elapsed:observed-before.mtime,status:result.status,code:result.json.code,httpNow:result.json.nowSeconds,httpRevision:result.json.revision,mtime:after.mtime,worldNow:after.world.nowSeconds,revision:after.world.revision,generation:after.generation,slotsUnchanged:after.bytes.every((b,i)=>b===before.bytes[i])}));
 assert.equal(result.status,200);
 assert.equal(result.json.ok,true);
 assert.ok(after.world.nowSeconds>before.world.nowSeconds,'due original Turn must advance committed clock');
 assert.ok(after.mtime>before.mtime,'due Turn must advance source lasttime mtime');
 assert.ok(after.world.revision>before.world.revision,'due Turn must publish revision');
 assert.ok(after.generation>before.generation,'due Turn must publish generation');
 assert.equal(result.json.nowSeconds,after.world.nowSeconds);
 assert.equal(result.json.revision,after.world.revision);
});
