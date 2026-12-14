import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeAccountDwarfLocalBody,projectAccountDwarfHttpResult,dispatchAccountDwarfHttp} from '../src/b-account-dwarf-http.mjs';
const send={kind:'new',toId:101,itemId:1,count:0,price:9999999999,unit:true,notice:false};
const body=command=>({expectedRevision:7,command});
const row={no:1,itemId:1,itemLabel:'藥草',referencePrice:'$100',priceLabel:'$100',peerId:101,peerName:'other',mode:1,status:'新着',asset:'map/dwfsign1.png',remainingLabel:'あと1日',private:'never'};
const result={ok:true,code:'DWARF_LIST_VIEW',revision:8,shopId:100,submissionAvailable:false,
 parcels:{view:'list',reason:null,incoming:[row],outgoing:[],newCount:1,capacity:5,remaining:5,taxRate:10,forms:[{}],private:'never'},expected:{secret:1},world:{secret:2}};
test('B33 local request preserves source zero quantity, capped price input and empty selections without invented side effects',()=>{
 assert.deepEqual(decodeAccountDwarfLocalBody(body(send)),{ok:true,expectedRevision:7,command:send});
 for(const kind of ['receive','reject','delete']){
  assert.deepEqual(decodeAccountDwarfLocalBody(body({kind,numbers:[]})).command,{kind,numbers:[]});
  assert.deepEqual(decodeAccountDwarfLocalBody(body({kind,numbers:[7,2]})).command.numbers,[7,2]);
 }
});
test('B33 rejects forged scope, extra fields and invalid selections, and never downgrades notice',()=>{
 for(const x of [{...body(send),shopId:100},body({...send,actor:{}}),body({...send,toId:99}),
   body({...send,itemId:80}),body({...send,unit:1}),body({...send,price:0}),
   body({kind:'receive',numbers:[2,2]}),body({kind:'receive',numbers:[0]}),
   body({kind:'receive',numbers:Array(1)}),{...body(send),expectedRevision:-1}])assert.throws(()=>decodeAccountDwarfLocalBody(x));
 assert.deepEqual(decodeAccountDwarfLocalBody(body({...send,notice:true})),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
});
test('B33 owner public DTO whitelists nested source fields and rejects private plan or inconsistent counts',()=>{
 const p=projectAccountDwarfHttpResult(result);
 assert.equal(p.revision,8);assert.equal(p.parcels.incoming[0].itemLabel,'藥草');
 assert.equal(Object.hasOwn(p,'world'),false);assert.equal(Object.hasOwn(p,'expected'),false);
 assert.equal(Object.hasOwn(p.parcels,'forms'),false);assert.equal(Object.hasOwn(p.parcels.incoming[0],'private'),false);
 assert.throws(()=>projectAccountDwarfHttpResult({...result,code:'DWARF_LOCAL_SOURCE_EFFECT'}));
 assert.throws(()=>projectAccountDwarfHttpResult({...result,parcels:{...result.parcels,newCount:0}}));
});
test('B33 dispatch is fail-closed and forwards original request once, with no retries on uncertainty',async()=>{
 const request={token:'private',client:{ip:'127.0.0.1'}};
 const args={method:'POST',path:'/dwarf/local',request,body:body(send)};
 assert.deepEqual(await dispatchAccountDwarfHttp(args),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 let calls=0;
 const publisher={mutateOwnerDwarfLocal(x){calls++;assert.equal(x.request,request);assert.deepEqual(x.body,body(send));throw Error('uncertain');}};
 assert.deepEqual(await dispatchAccountDwarfHttp({...args,publisher,body:body({...send,notice:true})}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 assert.deepEqual(await dispatchAccountDwarfHttp({...args,publisher,body:{...body(send),ownerName:'forged'}}),{ok:false,code:'BAD_REQUEST'});
 assert.equal(calls,0);
 await assert.rejects(dispatchAccountDwarfHttp({...args,publisher}),/uncertain/);
 assert.equal(calls,1);
 assert.equal(await dispatchAccountDwarfHttp({...args,publisher,path:'/other'}),null);
 const read={readOwnerDwarf(x){assert.equal(x.request,request);return {ok:false,code:'OWNER_SESSION_DENIED',private:'no'};}};
 assert.deepEqual(await dispatchAccountDwarfHttp({method:'GET',path:'/dwarf',request,publisher:read}),{ok:false,code:'OWNER_SESSION_DENIED'});
});
