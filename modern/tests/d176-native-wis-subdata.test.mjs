import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,realpath,rm,readFile,stat,readdir,writeFile,utimes,unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {independentPeriodDiskDigest,PERIOD_DISK_DIRECTORY} from '../src/r4-independent-period-disk-store.mjs';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld,startManagedReservedAccountServerV2,startManagedReservedAccountServerV3} from '../scripts/dev-local-account.mjs';

test('D176 V3 native scoped WIS overwrite, own menu consumption and signed generation reload',{timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-wis-v3-')));
 const handles=[];
 t.after(async()=>{for(const h of handles)await h.close();await rm(root,{recursive:true,force:true});});
 const worldId='b0ed6849-e110-4cbb-9c63-09ae326adb77',directory=join(root,'street-a');
 const runtimePin=await getAccountWorldRuntimePin(),reservation={directory,worldId,runtimePin};
 const scope={operatingStreetId:'street-a',worldId,ruleModuleId:'standard-street'},context={},lease={};
 const platformRegistration={operatingStreetId:scope.operatingStreetId,settingsVersionId:'standard-street-source-v1',authorizeIntent:({context:c})=>c===context};
 const platformTime={authorizeLease:({context:c,lease:l,scope:s})=>c===context&&l===lease&&s.operatingStreetId===scope.operatingStreetId&&s.worldId===worldId&&s.ruleModuleId===scope.ruleModuleId};
 const options={...reservation,platformRegistration,platformTime};
 await prepareReservedAccountWorld({...reservation,initialize:true});
 const start=async factory=>{const h=await factory(options);handles.push(h);return h;};
 let h=await start(startManagedReservedAccountServerV2);
 const schedule=()=>h.readCommittedSchedule({worldId,ruleModuleId:scope.ruleModuleId});
 const cookies=['',''];
 async function call(i,path,body,extra={}){
  const headers={'user-agent':'D176 controlled owner '+i,...(cookies[i]?{cookie:cookies[i]}:{}),...(body===undefined?{}:{origin:h.origin,'content-type':'application/json'}),...extra};
  const response=await fetch(h.origin+'/api/account'+path,{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:JSON.stringify(body)})});
  const cookie=response.headers.get('set-cookie');if(cookie)cookies[i]=cookie.includes('Max-Age=0')?'':cookie.split(';')[0];
  const json=await response.json();assert.equal(response.headers.get('cache-control'),'no-store');
  for(const privateKey of ['ownerCredentials','careerProof','checkpointAuth','subdataName','period'])assert.equal(Object.hasOwn(json,privateKey),false,privateKey);
  return {status:response.status,json};
 }
 async function login(i){const x=await call(i,'/login',{ownerName:'owner'+i,password:'pw_'+i});assert.equal(x.status,200,JSON.stringify(x.json));}
 async function admit(i){
  const args={context,intent:{...scope,accountId:'account-owner-'+i,settingsVersionId:'standard-street-source-v1',operationId:'22222222-2222-4222-8222-22222222222'+i},
   request:{client:{ip:'192.0.2.'+(10+i),userAgent:'controlled trusted supervisor',mobile:false}},
   body:{expectedRevision:schedule().worldRevision,ownerName:'owner'+i,shopName:'source shop '+i,icon:3,password:'pw_'+i,confirmation:'pw_'+i}};
  const result=await h.registerPlatformOwner(args);assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.receipt.shopId,100+i);assert.equal(result.receipt.reloadVerified,true);
  return {args,receipt:result.receipt};
 }
 async function saved(){
  const slots=await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(directory,n),'utf8'))));
  const newest=slots.sort((a,b)=>b.generation-a.generation)[0];
  assert.equal(newest.format,'akimono.local-world-save.v2');assert.match(newest.checkpointAuth,/^[a-f0-9]{64}$/);
  return {generation:newest.generation,world:JSON.parse(newest.world)};
 }
 function filePath(s,id){return join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(s.world),'subdata',id+'-wis.cgi');}
 async function checkFile(s,id,bytes){
  const row=s.world.period.disk.subdata[id+'-wis.cgi'];
  assert.equal(row.bytes,bytes);assert.equal(await readFile(filePath(s,id),'utf8'),bytes);
  assert.equal(Math.floor((await stat(filePath(s,id))).mtimeMs/1000),row.mtime);
 }
 function unchangedSource(a,b){
  assert.deepEqual(b.world.shops,a.world.shops);assert.deepEqual(b.world.market,a.world.market);assert.equal(b.world.nowSeconds,a.world.nowSeconds);
  const {subdata:old,...prior}=a.world.period.disk,{subdata:next,...after}=b.world.period.disk;
  assert.deepEqual(after,prior);
  const {disk:oldDisk,...oldPeriod}=a.world.period,{disk:newDisk,...newPeriod}=b.world.period;
  assert.deepEqual(newPeriod,oldPeriod);assert.equal(b.world.revision,a.world.revision+1);assert.equal(b.generation,a.generation+1);
 }
 const sendBody=(recipientId,message,expectedRevision=schedule().worldRevision)=>({expectedRevision,command:{kind:'send-wis',recipientId,message}});
 async function send(i,id,message){const prior=await saved(),x=await call(i,'/wis/send',sendBody(id,message));assert.equal(x.status,200,JSON.stringify(x.json));assert.equal(x.json.code,'COMMITTED');assert.equal(x.json.details.suppressMenu,true);const next=await saved();unchangedSource(prior,next);return next;}
 const first=await admit(0);await login(0);
 assert.equal((await call(0,'/wis/form')).status,404);
 assert.equal((await call(0,'/wis/send',sendBody(100,'old guard'))).status,404);
 await h.close();h=await start(startManagedReservedAccountServerV3);await login(0);
 let f=await call(0,'/wis/form');assert.equal(f.status,200,JSON.stringify(f.json));assert.equal(f.json.submissionAvailable,true);assert.deepEqual(f.json.form.recipientOptions.map(x=>x.value),[-1,100]);
 const own=await send(0,100,'own unread');await checkFile(own,100,'<SPAN>owner0</SPAN> > <b>own unread</b>');
 const second=await admit(1);await login(1);
 assert.deepEqual(h.inspectPlatformRegistration(first.args),first.receipt);assert.deepEqual(h.inspectPlatformRegistration(second.args),second.receipt);
 await checkFile(await saved(),100,'<SPAN>owner0</SPAN> > <b>own unread</b>');
 f=await call(1,'/wis/form');assert.deepEqual(f.json.form.recipientOptions.map(x=>x.value),[-1,100,101]);
 await send(0,101,'first');const overwritten=await send(0,101,'<木> &');
 await checkFile(overwritten,101,'<SPAN>owner0</SPAN> > <b>&lt;木&gt; &amp;</b>');
 await checkFile(overwritten,100,'<SPAN>owner0</SPAN> > <b>own unread</b>');
 const before=schedule();
 assert.equal((await call(0,'/wis/send',sendBody(101,'stale',before.worldRevision-1))).status,409);
 assert.equal((await call(0,'/wis/send',sendBody(999,'foreign'))).status,400);
 assert.equal((await call(0,'/wis/send',{...sendBody(101,'forge'),observedAtSeconds:1})).status,400);
 assert.equal((await call(0,'/wis/menu',{expectedRevision:before.worldRevision,shopId:101})).status,400);
 assert.equal((await call(0,'/wis/menu',{expectedRevision:before.worldRevision},{cookie:''})).status,401);
 assert.equal((await call(1,'/wis/menu',{expectedRevision:before.worldRevision},{origin:'https://invalid.example'})).status,403);
 assert.deepEqual(schedule(),before);
 const consumed=await call(1,'/wis/menu',{expectedRevision:before.worldRevision});assert.equal(consumed.status,200,JSON.stringify(consumed.json));
 assert.deepEqual(consumed.json.details,{shopId:101,mailboxPresent:true,display:{kind:'wis',sender:'owner0',text:'<木> &'}});
 const after=await saved();unchangedSource(overwritten,after);
 assert.deepEqual(await readdir(join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(after.world),'subdata')),['100-wis.cgi']);
 const emptyBefore=schedule(),empty=await call(1,'/wis/menu',{expectedRevision:emptyBefore.worldRevision});assert.equal(empty.status,200);assert.equal(empty.json.code,'WIS_EMPTY');assert.equal(empty.json.details.mailboxPresent,false);assert.deepEqual(schedule(),emptyBefore);
 await h.close();h=await start(startManagedReservedAccountServerV3);
 assert.equal((await call(0,'/wis/form')).status,401);
 await login(0);await login(1);await checkFile(await saved(),100,'<SPAN>owner0</SPAN> > <b>own unread</b>');
 const prior=await saved(),ownRead=await call(0,'/wis/menu',{expectedRevision:schedule().worldRevision});assert.equal(ownRead.status,200);assert.equal(ownRead.json.details.display.text,'own unread');
 const cleared=await saved();unchangedSource(prior,cleared);assert.equal(Object.hasOwn(cleared.world.period.disk,'subdata'),false);
 assert.ok(!(await readdir(join(directory,PERIOD_DISK_DIRECTORY,independentPeriodDiskDigest(cleared.world)))).includes('subdata'));
 const tamper=await send(0,101,'tamper check');
 const file=filePath(tamper,101),row=tamper.world.period.disk.subdata['101-wis.cgi'];
 // Exact bytes with a changed timestamp are still corrupt, never empty.
 await utimes(file,row.mtime+1,row.mtime+1);
 const clockDenied=await call(1,'/wis/menu',{expectedRevision:tamper.world.revision});
 assert.equal(clockDenied.status,503);assert.equal(clockDenied.json.code,'ACCOUNT_RECOVERY_REQUIRED');
 assert.deepEqual(await saved(),tamper);
 await h.close();await assert.rejects(startManagedReservedAccountServerV3(options));
 // Test-only restoration of the original physical member, not re-signing.
 await utimes(file,row.mtime,row.mtime);h=await start(startManagedReservedAccountServerV3);
 await checkFile(await saved(),101,row.bytes);
 await login(0);await login(1);
 const missing=await saved();await unlink(filePath(missing,101));
 const missingDenied=await call(1,'/wis/menu',{expectedRevision:missing.world.revision});
 assert.equal(missingDenied.status,503);assert.equal(missingDenied.json.code,'ACCOUNT_RECOVERY_REQUIRED');
 assert.deepEqual(await saved(),missing);
 await h.close();await assert.rejects(startManagedReservedAccountServerV3(options));
 await writeFile(filePath(missing,101),row.bytes,{mode:0o600});await utimes(filePath(missing,101),row.mtime,row.mtime);
 h=await start(startManagedReservedAccountServerV3);await login(0);await login(1);
 const byteTamper=await saved();await writeFile(filePath(byteTamper,101),'corrupt');
 const denied=await call(1,'/wis/menu',{expectedRevision:byteTamper.world.revision});assert.equal(denied.status,503);assert.equal(denied.json.code,'ACCOUNT_RECOVERY_REQUIRED');assert.equal(denied.json.retryable,false);
 assert.deepEqual(await saved(),byteTamper);
 await h.close();await assert.rejects(startManagedReservedAccountServerV3(options));
});
