// C111 independent cross-version controlled real HTTP; no fixture state injection, no human acceptance.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
const [oldRoot,currentRoot]=process.argv.slice(2).map(p=>path.resolve(p));
assert.ok(oldRoot&&currentRoot&&oldRoot!==currentRoot);
const {migrateD80FreshAccount}=await import(pathToFileURL(path.join(currentRoot,'modern/scripts/migrate-d80-fresh-account.mjs')).href);
const digest=b=>createHash('sha256').update(b).digest('hex');
const slots=['world-a.json','world-b.json'];
function snapshot(root){
 const rows=[];
 function walk(p,rel){
  const st=fs.lstatSync(p);assert.equal(st.mode&0o077,0,'private '+rel);
  if(st.isDirectory()){
   rows.push({rel,kind:'dir',mode:st.mode&0o777,mtime:Math.floor(st.mtimeMs/1000)});
   for(const n of fs.readdirSync(p).sort())walk(path.join(p,n),path.join(rel,n));
  }else{
   assert.ok(st.isFile()&&st.nlink===1,rel);
   rows.push({rel,kind:'file',mode:st.mode&0o777,mtime:Math.floor(st.mtimeMs/1000),sha:digest(fs.readFileSync(p))});
  }
 }
 walk(root,'');return rows;
}
const envelope=dir=>slots.map(n=>JSON.parse(fs.readFileSync(path.join(dir,n),'utf8')));
const latest=dir=>envelope(dir).sort((a,b)=>b.generation-a.generation)[0];
function launch(root,dir){
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
 const child=fork(path.join(root,'modern/scripts/dev-local-account.mjs'),[],{env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 let out='',err='';child.stdout.on('data',b=>{out+=b});child.stderr.on('data',b=>{err+=b});
 const exited=once(child,'exit');
 const ready=new Promise((resolve,reject)=>{child.stdout.on('data',()=>{const m=out.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1])});exited.then(([code])=>reject(Error('process exit '+code+' '+err.slice(0,200))),reject)});
 ready.catch(()=>{});
 return {ready,exited,async stop(){if(child.connected)child.disconnect();await exited}};
}
function client(origin,initialCookie=''){
 let cookie=initialCookie;
 return {cookie:()=>cookie,async call(route,body){
  const r=await fetch(origin+'/api/account/'+route,{method:body===undefined?'GET':'POST',headers:{...(cookie?{cookie}:{}),...(body===undefined?{}:{origin,'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const issued=r.headers.get('set-cookie');if(issued)cookie=issued.includes('Max-Age=0')?'':issued.split(';')[0];
  const v=await r.json();
  for(const privateKey of ['ownerCredentials','ownerDirectory','careerProof','checkpointAuth','passwordHash','old_pw','new_pw','third_pw'])assert.ok(!JSON.stringify(v).includes(privateKey),'private response');
  return {status:r.status,v};
 }};
}
const okay=async(c,route,body)=>{const r=await c.call(route,body);assert.equal(r.status,200,route+' '+JSON.stringify(r.v.code));return r.v};
const denied=async(c,route,body,status,code)=>{const r=await c.call(route,body);assert.equal(r.status,status,route);assert.equal(r.v.code,code);return r.v};
const common=['shop','nowSeconds','marketOffers','warehouse','discardOffers','sweep','balance','showcase'];
function sameCommerce(a,b){for(const k of common){assert.ok(Object.hasOwn(a,k)&&Object.hasOwn(b,k),k);assert.deepEqual(b[k],a[k],k)}}
test('C111 exact D80 to D99 private full envelope migration, ACL, continued CAS and second restart',{timeout:240000},async t=>{
 const root=fs.mkdtempSync(path.join(tmpdir(),'akimono-c111-')),source=path.join(root,'old'),destination=path.join(root,'new');
 const children=[];const start=(r,d)=>{const c=launch(r,d);children.push(c);return c};
 t.after(async()=>{for(const c of children)await c.stop();fs.rmSync(root,{recursive:true,force:true})});
 const old=start(oldRoot,source),a=client(await old.ready);
 assert.equal((await okay(a,'status')).revision,1);
 // Frozen _config.cgi NG_SHOP_NAME includes "11"; keep the initial denial as a source regression.
 const registration={expectedRevision:1,ownerName:'audit',shopName:'C111 shop',icon:3,password:'old_pw',confirmation:'old_pw'};
 await denied(a,'register',registration,409,'REGISTRATION_REJECTED');
 assert.equal((await okay(a,'status')).revision,1,'illegal name must not publish');
 await okay(a,'register',{...registration,shopName:'audit shop'});
 await okay(a,'login',{ownerName:'audit',password:'old_pw'});
 await okay(a,'gift',{expectedRevision:3,itemId:79,useId:0,requestedCount:1});
 await okay(a,'discard',{expectedRevision:4,itemId:9,count:1});
 let view=await okay(a,'commerce'),offer=view.marketOffers.find(x=>x.itemId===9);
 assert.ok(offer?.canBuy&&offer.price>0);
 const paid=await okay(a,'buy',{expectedRevision:view.revision,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
 assert.equal(paid.details.totalPaid,offer.price);
 await okay(a,'showcase',{expectedRevision:paid.revision,shelf:0,itemId:79,per:125,priceOverride:0});
 view=await okay(a,'commerce');assert.equal(view.shop.showcase[0],79);assert.ok(view.shop.prices[0]>0);
 await okay(a,'password',{expectedRevision:view.revision,password:'new_pw',confirmation:'new_pw'});
 await okay(a,'login',{ownerName:'audit',password:'new_pw'});
 const before=await okay(a,'commerce'),oldCookie=a.cookie();assert.equal(before.shop.id,100);
 await old.stop();const sourceBefore=snapshot(source),oldSlots=envelope(source),oldLatest=latest(source);
 // Dedicated independent privacy refusal, not the earlier bad-MAC fixture.
 const publicParent=path.join(root,'public');fs.mkdirSync(publicParent,{mode:0o755});fs.chmodSync(publicParent,0o755);
 await assert.rejects(migrateD80FreshAccount({oldRoot,source,destination:path.join(publicParent,'new')}),/PRIVATE_REAL_DIRECTORY_REQUIRED/);
 assert.deepEqual(snapshot(source),sourceBefore);assert.ok(!fs.existsSync(path.join(publicParent,'new')));
 const result=await migrateD80FreshAccount({oldRoot,source,destination});
 assert.deepEqual(result,{generation:oldLatest.generation,slots:2,history:'fresh',sourcePreserved:true});
 assert.deepEqual(snapshot(source),sourceBefore);
 const migrated=envelope(destination);
 for(let i=0;i<2;i++){
  const {checkpointAuth:a,...x}=oldSlots[i],{checkpointAuth:b,...y}=migrated[i];
  assert.notEqual(a,b);assert.deepEqual(y,x,'all persisted fields except target runtime MAC');
  for(const key of ['world','careerProof','ownerCredentials','ownerDirectory'])assert.ok(Object.hasOwn(x,key),key);
 }
 assert.deepEqual(snapshot(destination).filter(r=>r.kind==='file'&&!slots.includes(r.rel)),sourceBefore.filter(r=>r.kind==='file'&&!slots.includes(r.rel)));
 assert.deepEqual(snapshot(destination).filter(r=>r.kind==='dir').map(({rel,mode})=>({rel,mode})),sourceBefore.filter(r=>r.kind==='dir').map(({rel,mode})=>({rel,mode})));
 const target=start(currentRoot,destination),origin=await target.ready,b=client(origin),expired=client(origin,oldCookie);
 assert.equal((await okay(b,'status')).revision,before.revision);
 const deniedStart=snapshot(destination);
 await denied(b,'commerce',undefined,401,'OWNER_SESSION_DENIED');
 await denied(expired,'commerce',undefined,401,'OWNER_SESSION_DENIED');
 await denied(b,'login',{ownerName:'audit',password:'old_pw'},401,'OWNER_LOGIN_DENIED');
 await denied(b,'discard',{expectedRevision:before.revision,itemId:9,count:1},401,'OWNER_SESSION_DENIED');
 assert.deepEqual(snapshot(destination),deniedStart,'denied requests do not publish');
 await okay(b,'login',{ownerName:'audit',password:'new_pw'});
 const after=await okay(b,'commerce');assert.equal(after.revision,before.revision+1);
 sameCommerce(before,after);
 const rejectBefore=snapshot(destination);
 const edit={expectedRevision:after.revision,shelf:0,itemId:0,per:100,priceOverride:0};
 await denied(b,'showcase',{...edit,shopId:1},400,'BAD_REQUEST');
 await denied(b,'showcase',{...edit,expectedRevision:before.revision},409,'REVISION_CONFLICT');
 assert.deepEqual(snapshot(destination),rejectBefore);
 const removed=await okay(b,'showcase',edit);assert.equal(removed.details.displayedItemId,0);
 let current=await okay(b,'commerce');assert.equal(current.shop.showcase[0],0);
 const discard={expectedRevision:current.revision,itemId:9,count:1},generation=latest(destination).generation;
 const raced=await Promise.all([b.call('discard',discard),b.call('discard',discard)]);
 assert.deepEqual(raced.map(x=>x.status).sort(),[200,409]);assert.equal(raced.find(x=>x.status===409).v.code,'REVISION_CONFLICT');
 assert.equal(raced.find(x=>x.status===200).v.details.discardedCount,1);
 current=await okay(b,'commerce');assert.equal(current.revision,discard.expectedRevision+1);
 assert.equal(latest(destination).generation,generation+1,'exactly one durable CAS');
 await okay(b,'password',{expectedRevision:current.revision,password:'third_pw',confirmation:'third_pw'});
 await denied(b,'commerce',undefined,401,'OWNER_SESSION_DENIED');
 await okay(b,'login',{ownerName:'audit',password:'third_pw'});
 const checkpoint=await okay(b,'commerce'),newCookie=b.cookie(),afterGeneration=latest(destination).generation;
 await target.stop();
 const restarted=start(currentRoot,destination),nextOrigin=await restarted.ready,c=client(nextOrigin),stale=client(nextOrigin,newCookie);
 assert.equal((await okay(c,'status')).revision,checkpoint.revision);assert.equal(latest(destination).generation,afterGeneration);
 await denied(stale,'commerce',undefined,401,'OWNER_SESSION_DENIED');
 await denied(c,'login',{ownerName:'audit',password:'new_pw'},401,'OWNER_LOGIN_DENIED');
 await okay(c,'login',{ownerName:'audit',password:'third_pw'});
 const final=await okay(c,'commerce');assert.equal(final.revision,checkpoint.revision+1);sameCommerce(checkpoint,final);
 assert.equal(latest(destination).generation,afterGeneration+1);
 assert.deepEqual(snapshot(source),sourceBefore,'source files, directory mode, mtime and bytes unchanged after destination continuation/restart');
 t.diagnostic('C111_MIGRATION '+JSON.stringify({sourceGeneration:oldLatest.generation,sourceFiles:sourceBefore.filter(r=>r.kind==='file').length,slots:2,allFieldsExceptMac:true,oldRevision:before.revision,finalRevision:final.revision,finalGeneration:latest(destination).generation,casOneWinner:true,sourcePreserved:true,formalPlayerAcceptance:false}));
});
