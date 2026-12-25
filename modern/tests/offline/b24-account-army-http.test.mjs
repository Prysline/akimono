import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import http from 'node:http';
import {once} from 'node:events';
import {mkdtemp,rm,readFile,writeFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const script=fileURLToPath(new URL('../../scripts/dev-local-account.mjs',import.meta.url));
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
function rawGet(origin,path){
 return new Promise((resolve,reject)=>{
  const req=http.request({hostname:'127.0.0.1',port:Number(new URL(origin).port),path,method:'GET'},res=>{
   const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('error',reject);res.on('end',()=>{
    try{resolve({status:res.statusCode,json:JSON.parse(Buffer.concat(chunks).toString('utf8'))});}catch(error){reject(error);}
   });
  });req.on('error',reject);req.end();
 });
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

test('B24 source-backed mercenary facility on real account HTTP, ACL, no write and process restart',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-b24-army-'));
 const children=[];const start=()=>{const p=launch(directory);children.push(p);return p;};
 t.after(async()=>{for(const p of children)await p.stop();await rm(directory,{recursive:true,force:true});});
 const first=start(),origin=await first.ready,c=client(origin),guest=client(origin),a='/api/account',route=a+'/army';
 assert.equal((await guest.call(route)).status,401);
 assert.equal((await guest.call(route+'/public')).status,404);
 assert.equal((await c.call(a+'/register',{expectedRevision:1,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'})).status,200);
 assert.equal((await c.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const files=['world-a.json','world-b.json'].map(n=>join(directory,n)),bytes=()=>Promise.all(files.map(n=>readFile(n,'utf8')));
 const before=await bytes(),slot=before.map(JSON.parse).sort((a,b)=>b.generation-a.generation)[0],world=JSON.parse(slot.world),shop=world.shops[0];
 assert.equal(Object.hasOwn(world.period.disk.live,'army.cgi'),false);
 const response=await c.call(route);assert.equal(response.status,200,JSON.stringify(response.json));const dto=response.json;
 assert.equal(dto.code,'ARMY_FACILITY_VIEW');assert.equal(dto.revision,world.revision);
 assert.equal(dto.shopId,shop.id);assert.equal(dto.shopId,100);assert.equal(dto.shopName,shop.shopname);
 assert.equal(dto.armyFilePresent,false);assert.equal(dto.count,0);assert.equal(dto.riot,false);assert.equal(dto.rebellion,false);
 assert.equal(dto.dignity,shop.dignity);assert.equal(dto.maximum,shop.dignity*1000);assert.equal(dto.unitPrice,1000);
 assert.equal(dto.committable,false);assert.equal(dto.submissionAvailable,true);assert.equal(dto.militaryMutationAvailable,false);
 const {execFileSync}=await import('node:child_process');
 const probe=fileURLToPath(new URL('../original-perl/original-r4-army-view-probe.pl',import.meta.url));
 const oracle=JSON.parse(execFileSync('perl',[probe,JSON.stringify({nowSeconds:world.nowSeconds,dignity:shop.dignity,money:shop.money,time:shop.time,army:0,rebel:false,riot:false})],{encoding:'utf8',timeout:30000}));
 assert.deepEqual(Object.fromEntries(Object.keys(oracle).map(k=>[k,dto[k]])),oracle);
 const read=async p=>(await readFile(new URL(p,import.meta.url),'utf8')).replace(/\r\n/g,'\n');
 const {reviewAccountArmy,projectAccountArmy}=await import('../../src/b-account-army-read.mjs');
 const review=reviewAccountArmy({view:await read('../original-perl/pinned-army-view.cgi'),army:await read('../original-perl/pinned-army.cgi'),
   calc:await read('../original-perl/calc.cgi'),config:await read('../../../_config.cgi'),turn:await read('../original-perl/inc-turn.cgi'),
   write:await read('../original-perl/write.cgi'),read:await read('../original-perl/inc-func.cgi'),
   detail:await read('../original-perl/core-detail.cgi'),custom:await read('../original-perl/pinned-custom.cgi')});
 // The barracks take orders now, so the server hands over the army file it
 // knows to be absent. Without one only the read-only quote can be shown.
 const armyFile={status:'absent'};
 const actor={revision:world.revision,worldId:world.worldId,streetId:world.streetId,shopId:shop.id,ownerName:shop.name};
 const quote=projectAccountArmy({review,world,actor,armyFile,observedAtSeconds:world.nowSeconds});
 assert.equal(quote.submissionAvailable,false);
 // Only the live server opens the orders and tells which side the owner is on.
 assert.deepEqual({...quote,conflict:{side:null,start:null},submissionAvailable:true,dignityName:'平民'},dto);
 assert.throws(()=>projectAccountArmy({review,world,actor:{...actor,shopId:101}}),/trusted committed/);
 const unsupported=structuredClone(world);unsupported.period.disk.live['army.cgi']={bytes:'\n\n',mtime:world.nowSeconds};
 assert.deepEqual(projectAccountArmy({review,world:unsupported,actor}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 const incomplete=structuredClone(world);delete incomplete.period.disk.live['guildbal.cgi'];
 assert.deepEqual(projectAccountArmy({review,world:incomplete,actor}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 const inconsistent=structuredClone(world);inconsistent.shops[0].money+=1;
 assert.throws(()=>projectAccountArmy({review,world:inconsistent,actor}),/trusted committed/);
 assert.equal((await guest.call(route)).status,401);
 for(const cookie of ['akimono_owner=invalid','akimono_owner='+'0'.repeat(64)]){guest.setCookie(cookie);assert.equal((await guest.call(route)).status,401);}
 for(const query of ['actor=100','army=10','guest=1',''])assert.equal((await rawGet(origin,route+'?'+query)).status,404);
 assert.equal((await c.call(route,{})).status,404);
 for(const suffix of ['/army-hire','/army-fire','/army-rebel'])assert.equal((await c.call(a+suffix,{expectedRevision:world.revision})).status,404);
 assert.equal((await c.call(route,undefined,{origin:'https://invalid.example'})).status,403);
 assert.deepEqual(await bytes(),before);assert.equal((await c.call(a+'/status')).json.revision,world.revision);
 const cookie=c.getCookie();await first.stop();
 const second=start(),next=client(await second.ready);next.setCookie(cookie);assert.equal((await next.call(route)).status,401);
 assert.equal((await next.call(a+'/login',{ownerName:'owner',password:'old_pw'})).status,200);
 const after=await next.call(route);assert.equal(after.status,200);assert.deepEqual(after.json,{...dto,revision:dto.revision+1});
});
