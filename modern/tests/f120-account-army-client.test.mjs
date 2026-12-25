import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../local-ui/account-entry-client.js',import.meta.url));
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+code.toString('base64'));
const dto=()=>({ok:true,code:'ARMY_FACILITY_VIEW',revision:4,scope:'stable-independent-absent-army',shopId:100,shopName:'測試店',
 armyFilePresent:false,submissionAvailable:false,militaryMutationAvailable:false,source:'r4-frozen-army-facility-view.v1',committable:false,
 dignity:0,maximum:0,count:0,riot:false,rebellion:false,unitPrice:1000,stockTimeSeconds:2500,hireTimeSeconds:2400,fireTimeSeconds:600,
 hireMaximum:0,fireMaximum:0,canHire:false,canFire:false,hireReason:'dignity-capacity',fireReason:'no-army',hireOptions:[],fireOptions:[]});
const read=(v,status=200)=>createAccountEntryClient(async(url,opts)=>{
 assert.equal(url,'/api/account/army');assert.deepEqual(opts,{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
 return {status,json:async()=>v};
}).army();
test('F120 accepts exact absent-army quote and never provides mutation authority',async()=>{
 const d=dto();assert.deepEqual(await read(d),{kind:'ok',...d});
 const eligible={...d,dignity:2,maximum:2000,hireMaximum:2,canHire:true,hireReason:null,hireOptions:[2]};
 assert.deepEqual(await read(eligible),{kind:'ok',...eligible});
 for(const v of [{...eligible,hireMaximum:0,hireReason:'funds',canHire:false,hireOptions:[]},{...eligible,stockTimeSeconds:-1,hireReason:'time',canHire:false,hireOptions:[]}])
  assert.deepEqual(await read(v),{kind:'ok',...v});
 for(const mutate of [v=>v.ownerCredentials={},v=>delete v.count,v=>v.revision=-1,v=>v.shopId=1,v=>v.scope='unknown',v=>v.source='unknown',v=>v.armyFilePresent=true,v=>v.count=1,v=>v.riot=true,v=>v.rebellion=true,v=>v.unitPrice=1500,v=>v.committable=true,v=>v.submissionAvailable=true,v=>v.militaryMutationAvailable=true,v=>v.maximum=1,v=>v.stockTimeSeconds=259201,v=>v.canFire=true,v=>v.fireOptions=[1],v=>v.canHire=true,v=>v.hireOptions=[1]]){
  const changed=dto();mutate(changed);assert.deepEqual(await read(changed),{kind:'unknown'});
 }
 for(const opts of [[2,2],[0],[3],[1],[]])assert.deepEqual(await read({...eligible,hireOptions:opts}),{kind:'unknown'});
 for(const status of [401,403,404,409,500])assert.deepEqual(await read(d,status),{kind:'unknown'});
});
