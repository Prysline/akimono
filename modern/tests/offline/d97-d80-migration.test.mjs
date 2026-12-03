import test from 'node:test';
import assert from 'node:assert/strict';
import {assertMigratedOwnerWarehouse} from './assert-migrated-owner-warehouse.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {migrateD80FreshAccount} from '../../scripts/migrate-d80-fresh-account.mjs';
const oldRoot=process.env.AKIMONO_D80_CHECKOUT;
const targetRoot=fileURLToPath(new URL('../../../',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
function launch(root,directory){
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
 const child=fork(path.join(root,'modern/scripts/dev-local-account.mjs'),[],{env:{...env,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 let stdout='',stderr='';
 child.stdout.on('data',b=>{stdout+=b});child.stderr.on('data',b=>{stderr+=b});
 const exited=once(child,'exit');
 const ready=new Promise((resolve,reject)=>{
  child.stdout.on('data',()=>{const m=stdout.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1])});
  exited.then(([code])=>reject(Error('account process exit '+code)),reject);
 });
 ready.catch(()=>{});
 return {ready,exited,stderr:()=>stderr,async stop(){if(child.connected)child.disconnect();await exited}};
}
function client(origin){
 let cookie='';
 return async (route,body)=>{
  const result=await fetch(origin+'/api/account/'+route,{method:body===undefined?'GET':'POST',
   headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'})},
   ...(body===undefined?{}:{body:JSON.stringify(body)})});
  const issued=result.headers.get('set-cookie');
  if(issued)cookie=issued.includes('Max-Age=0')?'':issued.split(';')[0];
  return {status:result.status,body:await result.json()};
 };
}
function snapshot(root){
 const rows=[];
 function walk(p,rel){
  const st=fs.lstatSync(p);
  if(st.isDirectory()){for(const n of fs.readdirSync(p).sort())walk(path.join(p,n),path.join(rel,n));return}
  assert.ok(st.isFile()&&st.nlink===1);
  rows.push([rel,st.mode&0o777,Math.floor(st.mtimeMs/1000),sha(fs.readFileSync(p))]);
 }
 walk(root,'');return rows;
}
const slots=['world-a.json','world-b.json'];
const envelopes=dir=>slots.map(n=>JSON.parse(fs.readFileSync(path.join(dir,n),'utf8')));
test('D97 exact D80 paid account fresh history migrates offline only after strict old and current replay',{timeout:240000},async t=>{
 assert.ok(oldRoot,'explicit exact D80 checkout required; this test is not skipped');
 const root=fs.mkdtempSync(path.join(tmpdir(),'akimono-d97-'));
 const source=path.join(root,'old'),destination=path.join(root,'new');
 const children=[];
 const start=(checkout,dir)=>{const p=launch(checkout,dir);children.push(p);return p};
 t.after(async()=>{for(const p of children)await p.stop();fs.rmSync(root,{recursive:true,force:true})});
 const old=start(oldRoot,source),call=client(await old.ready);
 const ok=async(route,body)=>{const x=await call(route,body);assert.equal(x.status,200,route);return x.body};
 assert.equal((await ok('status')).revision,1);
 await ok('register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'});
 await ok('login',{ownerName:'owner',password:'old_pw'});
 await ok('gift',{expectedRevision:3,itemId:79,useId:0,requestedCount:1});
 await ok('discard',{expectedRevision:4,itemId:9,count:1});
 const offer=(await ok('commerce')).marketOffers.find(x=>x.itemId===9);assert.ok(offer.canBuy&&offer.price>0);
 const paid=await ok('buy',{expectedRevision:5,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
 assert.equal(paid.details.totalPaid,offer.price);
 await ok('password',{expectedRevision:6,password:'new_pw',confirmation:'new_pw'});
 await ok('login',{ownerName:'owner',password:'new_pw'});
 const before=await ok('commerce');assert.equal(before.revision,8);
 await assert.rejects(migrateD80FreshAccount({oldRoot,source,destination}),/UNSUPPORTED_OR_ACTIVE_SOURCE_LAYOUT/);
 assert.equal(fs.existsSync(destination),false);
 await old.stop();
 const original=snapshot(source),records=envelopes(source);
 const refused=start(targetRoot,source);assert.notEqual((await refused.exited)[0],0);
 assert.match(refused.stderr(),/ACCOUNT_RECOVERY_REQUIRED/);
 assert.deepEqual(snapshot(source),original,'ordinary startup remains strict and preserves source');
 const existing=path.join(root,'existing');fs.mkdirSync(existing,{mode:0o700});fs.writeFileSync(path.join(existing,'marker'),'preserve',{mode:0o600});
 await assert.rejects(migrateD80FreshAccount({oldRoot,source,destination:existing}),/SEPARATE_UNUSED_DESTINATION_REQUIRED/);
 assert.equal(fs.readFileSync(path.join(existing,'marker'),'utf8'),'preserve');
 await assert.rejects(migrateD80FreshAccount({oldRoot,source,destination:source}),/SEPARATE_UNUSED_DESTINATION_REQUIRED/);
 const tampered=path.join(root,'tampered');
 // Node cpSync creates directories using the process umask rather than
 // preserving source modes. Rebuild the private directory fixture explicitly.
 function copyPrivate(from,to){
  const st=fs.lstatSync(from);
  assert.equal(st.mode&0o077,0,'source fixture must be private');
  if(st.isDirectory()){
   fs.mkdirSync(to,{mode:0o700});
   for(const name of fs.readdirSync(from))copyPrivate(path.join(from,name),path.join(to,name));
  }else{
   assert.ok(st.isFile()&&st.nlink===1);
   fs.copyFileSync(from,to,fs.constants.COPYFILE_EXCL);
  }
  fs.chmodSync(to,st.mode&0o777);
  fs.utimesSync(to,st.atime,st.mtime);
  assert.equal(fs.lstatSync(to).mode&0o777,st.mode&0o777);
 }
 copyPrivate(source,tampered);
 assert.deepEqual(snapshot(tampered),original,'tamper fixture starts as an exact private file copy');
 const newest=records[0].generation>records[1].generation?0:1;
 const bad={...records[newest],checkpointAuth:'0'.repeat(64)};
 fs.writeFileSync(path.join(tampered,slots[newest]),JSON.stringify(bad)+'\n',{mode:0o600});
 const damaged=snapshot(tampered);
 await assert.rejects(migrateD80FreshAccount({oldRoot,source:tampered,destination}),/STRICT_ACCOUNT_PAIR_REJECTED/);
 assert.deepEqual(snapshot(tampered),damaged);assert.equal(fs.existsSync(destination),false);
 const result=await migrateD80FreshAccount({oldRoot,source,destination});
 assert.deepEqual(result,{generation:Math.max(...records.map(x=>x.generation)),slots:2,history:'fresh',sourcePreserved:true});
 assert.deepEqual(snapshot(source),original);
 const migrated=envelopes(destination);
 for(let i=0;i<2;i++){
  const {checkpointAuth:a,...old}=records[i],{checkpointAuth:b,...next}=migrated[i];
  assert.notEqual(a,b);assert.deepEqual(next,old);
 }
 assert.deepEqual(snapshot(destination).filter(([n])=>!slots.includes(n)),original.filter(([n])=>!slots.includes(n)));
 await assert.rejects(migrateD80FreshAccount({oldRoot,source,destination}),/SEPARATE_UNUSED_DESTINATION_REQUIRED/);
 const next=client(await start(targetRoot,destination).ready);
 assert.equal((await next('status')).body.revision,before.revision);
 assert.equal((await next('commerce')).status,401);
 assert.equal((await next('login',{ownerName:'owner',password:'old_pw'})).status,401);
 assert.equal((await next('login',{ownerName:'owner',password:'new_pw'})).status,200);
 const after=(await next('commerce')).body;
 assert.equal(after.revision,before.revision+1);assert.equal(after.shop.id,before.shop.id);
 assert.equal(after.shop.money,before.shop.money);assertMigratedOwnerWarehouse(after.warehouse,before.warehouse,before.shop.id);
 assert.deepEqual(snapshot(source),original);
});
