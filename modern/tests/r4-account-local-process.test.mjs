import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm,readFile,writeFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const script=fileURLToPath(new URL('../scripts/dev-local-account.mjs',import.meta.url));
function launch(directory){
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
 const child=fork(script,[],{env:{...env,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 let stdout='',stderr='';
 child.stdout.on('data',b=>{stdout+=b;});
 child.stderr.on('data',b=>{stderr+=b;});
 const exited=once(child,'exit');
 const ready=new Promise((resolve,reject)=>{
  child.stdout.on('data',()=>{const match=stdout.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(match)resolve(match[1]);});
  exited.then(([code])=>reject(Error('account process exited '+code+' '+stderr)),reject);
 });
 // Failure-only launches do not await readiness.
 ready.catch(()=>{});
 return {child,ready,exited,async stop(){if(child.connected)child.disconnect();await exited;},stderr:()=>stderr};
}
function client(origin){
 let cookie='';
 return {setCookie:value=>{cookie=value;},getCookie:()=>cookie,async call(path,body,extra={}){
  const res=await fetch(origin+path,{method:body===undefined?'GET':'POST',headers:{...(cookie?{cookie}:{}),
   ...(body===undefined?{}:{origin,'content-type':'application/json'}),...extra},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const json=await res.json();const wire=JSON.stringify(json);
  for(const secret of ['old_pw','new_pw','ownerCredentials','ownerDirectory','careerProof','remoteaddr','passwordHash'])assert.ok(!wire.includes(secret),secret);
  const issued=res.headers.get('set-cookie');if(issued?.startsWith('akimono_owner=')&&!issued.includes('Max-Age=0'))cookie=issued.split(';')[0];
  return {status:res.status,json};
 }};
}

test('D80 actual local account process registration paid purchase password restart and corrupt generation refusal',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-account-local-'));
 const children=[];
 const start=()=>{const proc=launch(directory);children.push(proc);return proc;};
 t.after(async()=>{for(const proc of children)await proc.stop();await rm(directory,{recursive:true,force:true});});
 const first=start(),origin=await first.ready,c=client(origin),a='/api/account';
 assert.deepEqual((await c.call(a+'/status')).json,{ok:true,revision:1});
 assert.equal((await c.call('/api/state')).status,404);
 assert.equal((await c.call(a+'/commerce')).status,401);
 const competing=start();assert.notEqual((await competing.exited)[0],0);
 assert.match(competing.stderr(),/EEXIST/);
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/gift',{expectedRevision:3,itemId:79,useId:0,requestedCount:1})).status,200);
 assert.equal((await c.call(a+'/discard',{expectedRevision:4,itemId:9,count:1})).status,200);
 const offer=(await c.call(a+'/commerce')).json.marketOffers.find(x=>x.itemId===9);
 assert.ok(offer.canBuy&&offer.price>0);
 const paid=await c.call(a+'/buy',{expectedRevision:5,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
 assert.equal(paid.status,200);assert.equal(paid.json.details.totalPaid,offer.price);
 assert.equal((await c.call(a+'/password',{expectedRevision:6,password:'new_pw',confirmation:'new_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'new_pw'})).status,200);
 const before=(await c.call(a+'/commerce')).json,oldCookie=c.getCookie();
 assert.equal(before.shop.id,100);assert.equal(before.revision,8);
 await first.stop();assert.ok(!(await readdir(directory)).includes('.account-server-lock'));
 const second=start(),next=client(await second.ready);next.setCookie(oldCookie);
 assert.equal((await next.call(a+'/status')).json.revision,8);
 assert.equal((await next.call(a+'/commerce')).status,401);
 assert.equal((await next.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,401);
 assert.equal((await next.call(a+'/login',{ownerName:'owner',password:'new_pw'})).status,200);
 const after=(await next.call(a+'/commerce')).json;
 assert.equal(after.revision,9);assert.equal(after.shop.id,before.shop.id);assert.equal(after.shop.money,before.shop.money);
 assert.deepEqual(after.warehouse,before.warehouse);
 assert.equal((await next.call(a+'/reset',{})).status,404);
 await second.stop();
 const files=['world-a.json','world-b.json'].map(n=>join(directory,n));
 const slots=await Promise.all(files.map(p=>readFile(p,'utf8')));
 const newest=JSON.parse(slots[0]).generation>JSON.parse(slots[1]).generation?0:1;
 await writeFile(files[newest],'{"damaged":true}\n');
 const damaged=await Promise.all(files.map(p=>readFile(p,'utf8')));
 const refused=start();assert.notEqual((await refused.exited)[0],0);
 assert.match(refused.stderr(),/ACCOUNT_RECOVERY_REQUIRED/);
 assert.deepEqual(await Promise.all(files.map(p=>readFile(p,'utf8'))),damaged);
 assert.ok(!(await readdir(directory)).includes('.account-server-lock'));
});

test('D80 nonempty directory without account slots is never initialized',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-account-not-fresh-'));
 await writeFile(join(directory,'existing-data'),'preserve');
 const proc=launch(directory);t.after(async()=>{await proc.stop();await rm(directory,{recursive:true,force:true});});
 assert.notEqual((await proc.exited)[0],0);assert.match(proc.stderr(),/ACCOUNT_RECOVERY_REQUIRED/);
 assert.deepEqual(await readdir(directory),['existing-data']);
 assert.equal(await readFile(join(directory,'existing-data'),'utf8'),'preserve');
});
