import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchAccountExternalOfficeHttp,projectAccountLordOfficeHttpResult,projectAccountExternalCommit} from '../src/b-account-external-office-http.mjs';
const request={token:'server-cookie-token',client:{ip:'127.0.0.1'}};
const office=()=>({ok:true,code:'LORD_OFFICE_VIEW',revision:9,shopId:100,submissionAvailable:false,
 taxForecast:20000,money:3000000,taxRate:20,devem:123,safem:456,army:2900,regularArmy:2500,volunteerArmy:400,
 sourceArmyHeadline:'',unitUpkeep:101,upkeep:252500,canHire:true,canFire:true,canExpose:true,exposeReason:null,
 targets:[100,102,103],targetShops:[{shopId:100,shopName:'A',taxMode:1,canExpose:true},{shopId:102,shopName:'B',taxMode:2,canExpose:true},{shopId:103,shopName:'C',taxMode:'',canExpose:false}],
 hireOptions:[{count:1000,label:'1000'},{count:2500,label:'2500(資金最大)'}],fireOptions:[{count:1000,label:'1000'},{count:2500,label:'2500(兵士最大)'}]});
const committed=(details)=>({ok:true,code:'COMMITTED',world:{revision:10,shops:[{pass:'private'}]},details:{shopId:100,...details,rawBytes:'secret',logCalls:[1]}});
const envelope=command=>({expectedRevision:9,command});
test('B45 lord office allowlists nested source fields and does not infer submission authorization',()=>{
 const x=office(),expected=structuredClone(x);x.world={secret:1};x.targetShops[0].pass='private';x.hireOptions[0].bytes='private';
 assert.deepEqual(projectAccountLordOfficeHttpResult(x),expected);
 for(const patch of [{targets:[100,102,101]},{targetShops:[...x.targetShops,x.targetShops[0]]},{army:2901},{submissionAvailable:undefined},{hireOptions:[{count:2,label:'x'},{count:2,label:'y'}]},{canExpose:false}])
  assert.throws(()=>projectAccountLordOfficeHttpResult({...x,...patch}));
});
test('B45 army personnel and conflict exact receipt, no raw world or source log leak',async()=>{
 for(const [command,details] of [
  [{kind:'hire-army',requestedCount:8},{action:'hire-army',count:8,unitPrice:1500,cost:12000,timeSeconds:2400,armyBefore:1000,armyAfter:1008}],
  [{kind:'fire-army',requestedCount:8},{action:'fire-army',count:8,unitPrice:0,cost:0,timeSeconds:600,armyBefore:1000,armyAfter:992}],
  [{kind:'start-rebellion',confirmation:'rebel'},{action:'start-rebellion',timeSeconds:1800,armyBefore:2500,armyAfter:2500}],
  [{kind:'join-rebellion',confirmation:'rebel'},{action:'join-rebellion',timeSeconds:1200,armyBefore:300,armyAfter:300}],
  [{kind:'dispatch-guard'},{action:'dispatch-guard',timeSeconds:1200,armyBefore:300,armyAfter:0}]]){
   let calls=0;const body=envelope(command);
   const a=await dispatchAccountExternalOfficeHttp({method:'POST',path:'/army/mutate',request,body,publisher:{mutateOwnerArmy(input){calls++;assert.deepEqual(input,{request,body});return committed(details)}}});
   assert.equal(calls,1);assert.deepEqual(a,{ok:true,code:'COMMITTED',revision:10,details:{shopId:100,...details}});
 }
});
test('B45 palace and all lord office mutations use dedicated true publisher ports and exact result revision',async()=>{
 const cases=[['/palace/mutate','mutateOwnerPalace',{kind:'complete-palace-mission'},{point:20000,missionIndex:0,nextMissionIndex:2,itemId:57,consumedCount:300,dignityBefore:0,dignityAfter:1}],
 ...[{kind:'lord-inside',taxrate:'40',devem:'0',safem:'0'},{kind:'lord-tax-side',targetShopId:102,mode:'free'},{kind:'lord-tax-reset'},{kind:'lord-outside',cnt1:2,cnt2:0},{kind:'lord-outdel',cnt1:0,cnt2:2},{kind:'lord-expose',targetShopId:103}]
 .map(c=>['/lord/office/mutate','mutateOwnerLordOffice',c,{taxRateBefore:20,taxRateAfter:c.kind==='lord-inside'?40:20}])];
 for(const [path,port,command,receipt] of cases){
  const body=envelope(command),details={action:command.kind,...receipt};let calls=0;
  const out=await dispatchAccountExternalOfficeHttp({method:'POST',path,request,body,publisher:{[port](input){calls++;assert.deepEqual(input,{request,body});return committed(details)}}});
  assert.equal(calls,1);assert.deepEqual(out,{ok:true,code:'COMMITTED',revision:10,details:{shopId:100,...details}});
 }
 assert.throws(()=>projectAccountExternalCommit({...committed({action:'lord-tax-reset',taxRateBefore:20,taxRateAfter:20}),world:{revision:9}},envelope({kind:'lord-tax-reset'})));
});
test('B45 strict paths, no guest or forged authority, failure sanitization and uncertainty never retry',async()=>{
 let calls=0;const publisher={readLordOffice(){calls++;return office()},mutateOwnerArmy(){calls++;return {ok:false,code:'PERSISTENCE_REJECTED',world:{secret:1}}}};
 for(const path of ['/army','/palace','/lord','/lord/public','/army/mutate?x=1','/lord/office/'])assert.equal(await dispatchAccountExternalOfficeHttp({method:'GET',path,publisher,request}),null);
 assert.deepEqual(await dispatchAccountExternalOfficeHttp({method:'GET',path:'/lord/office',publisher,request:{token:null}}),{ok:false,code:'OWNER_SESSION_DENIED'});assert.equal(calls,0);
 assert.deepEqual(await dispatchAccountExternalOfficeHttp({method:'GET',path:'/lord/office',publisher,request}),office());assert.equal(calls,1);
 const input={method:'POST',path:'/army/mutate',publisher,request,body:envelope({kind:'hire-army',requestedCount:1})};
 for(const body of [{...input.body,shopId:100},{...input.body,observedAtSeconds:1},{...input.body,command:{...input.body.command,armyBytes:''}},envelope({kind:'join-rebellion',confirmation:'REBEL'})])
  assert.deepEqual(await dispatchAccountExternalOfficeHttp({...input,body}),{ok:false,code:'BAD_REQUEST'});
 assert.equal(calls,1);
 assert.deepEqual(await dispatchAccountExternalOfficeHttp(input),{ok:false,code:'PERSISTENCE_REJECTED'});assert.equal(calls,2);
 const error=new Error('publication uncertain');
 await assert.rejects(()=>dispatchAccountExternalOfficeHttp({...input,publisher:{mutateOwnerArmy(){calls++;throw error}}}),e=>e===error);
 assert.equal(calls,3);
 assert.deepEqual(await dispatchAccountExternalOfficeHttp({...input,publisher:{}}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
});
