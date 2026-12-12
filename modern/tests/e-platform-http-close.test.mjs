import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {startPlatformHttp} from '../src/platform/platform-http.mjs';
test('platform HTTP close starts healthy street shutdown even while another is slow or failed',{timeout:10000},async()=>{
 const admin=Object.freeze({}),token='a'.repeat(64),publicOrigin='https://platform.example.test';
 const ids=['street-a','street-b','street-c'],calls=[];
 let releaseSlow,startedHealthy;
 const slow=new Promise(resolve=>{releaseSlow=resolve});
 const healthyStarted=new Promise(resolve=>{startedHealthy=resolve});
 const fault=Error('injected street close failure');
 const handles={
  'street-a':{close:async()=>{calls.push('street-a');throw fault}},
  'street-b':{close:async()=>{calls.push('street-b');await slow}},
  'street-c':{close:async()=>{calls.push('street-c');startedHealthy()}}
 };
 // Controlled boundary failure; no fake D commit or filesystem proof.
 const platform={readMaster:value=>value===token?{accountId:'admin'}:null,
  listOpeningIntents:c=>{assert.equal(c,admin);return []},
  serveStreet:async(c,{operatingStreetId})=>{assert.equal(c,admin);return handles[operatingStreetId]}};
 const transport=await startPlatformHttp({platform,publicOrigin,resolveAdministrator:id=>id==='admin'?admin:null});
 function call(method,path,data){
  return new Promise((resolve,reject)=>{
   const payload=data===undefined?null:JSON.stringify(data);
   const req=request(transport.origin+path,{method,headers:{Host:'platform.example.test',Origin:publicOrigin,
    'X-Akimono-Csrf':'1',Cookie:'__Host-akimono-master='+token,
    ...(payload?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload)}:{})}},res=>{
     const chunks=[];res.on('data',x=>chunks.push(x));res.on('error',reject);
     res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(Buffer.concat(chunks))}));
   });req.on('error',reject);req.end(payload);
  });
 }
 try{
  for(const id of ids)assert.deepEqual(await call('POST','/api/platform/admin/street/serve',{operatingStreetId:id}),{status:200,body:{operatingStreetId:id,serving:true}});
  assert.deepEqual(await call('POST','/api/platform/admin/street/stop',{operatingStreetId:'street-a'}),{status:500,body:{code:'PLATFORM_REQUEST_FAILED'}});
  assert.equal((await call('GET','/api/platform/admin/streets')).status,200);
  const closing=transport.close();
  const rejected=assert.rejects(closing,error=>error instanceof AggregateError&&error.errors.includes(fault));
  await healthyStarted;
  assert.deepEqual(calls,['street-a','street-a','street-b','street-c']);
  releaseSlow();
  await rejected;
  assert.equal(transport.close(),closing);
  await assert.rejects(transport.close(),error=>error instanceof AggregateError&&error.errors.includes(fault));
 }finally{releaseSlow();await transport.close().catch(()=>{})}
});

test('slow street stop rejects same-street mutation but admits another street',{timeout:10000},async()=>{
 const admin=Object.freeze({}),token='b'.repeat(64),publicOrigin='https://platform.example.test';
 let release,entered;
 const slow=new Promise(resolve=>{release=resolve}),started=new Promise(resolve=>{entered=resolve});
 const calls=[];
 const platform={readMaster:value=>value===token?{accountId:'admin'}:null,
  listOpeningIntents:c=>{assert.equal(c,admin);return []},
  serveStreet:async(c,{operatingStreetId:id})=>{
   assert.equal(c,admin);calls.push('serve:'+id);
   return {close:async()=>{calls.push('close:'+id);if(id==='street-a'){entered();await slow}}};
  },
  activateStreet:async(c,{operatingStreetId:id})=>{assert.equal(c,admin);calls.push('activate:'+id);return {state:'active',lifecycleRevision:1}}
 };
 const transport=await startPlatformHttp({platform,publicOrigin,resolveAdministrator:id=>id==='admin'?admin:null});
 function post(route,id){
  return new Promise((resolve,reject)=>{
   const payload=JSON.stringify({operatingStreetId:id});
   const req=request(transport.origin+'/api/platform/admin/street/'+route,{method:'POST',headers:{Host:'platform.example.test',Origin:publicOrigin,
    'X-Akimono-Csrf':'1',Cookie:'__Host-akimono-master='+token,'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload)}},res=>{
    const chunks=[];res.on('data',x=>chunks.push(x));res.on('error',reject);
    res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(Buffer.concat(chunks))}));
   });req.on('error',reject);req.end(payload);
  });
 }
 let stopping;
 try{
  assert.equal((await post('serve','street-a')).status,200);
  stopping=post('stop','street-a');await started;
  assert.deepEqual(await post('activate','street-a'),{status:409,body:{code:'PLATFORM_ADMIN_BUSY'}});
  assert.equal((await post('serve','street-b')).status,200);
  assert.equal((await post('activate','street-b')).status,200);
  assert.equal((await post('stop','street-b')).status,200);
  assert.deepEqual(calls,['serve:street-a','close:street-a','serve:street-b','activate:street-b','close:street-b']);
  release();
  assert.deepEqual(await stopping,{status:200,body:{operatingStreetId:'street-a',serving:false}});
  assert.equal((await post('serve','street-a')).status,200);
 }finally{release();await stopping?.catch(()=>{});await transport.close()}
});
