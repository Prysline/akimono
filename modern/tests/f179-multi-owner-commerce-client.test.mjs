import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,realpath,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {getAccountWorldRuntimePin,prepareReservedAccountWorld,startManagedReservedAccountServerV3} from '../scripts/dev-local-account.mjs';
const source=await readFile(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const {createAccountEntryClient,allowsCommerceMutation:allow}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const flags=['discardMutationReviewed','buyMutationReviewed','sweepMutationReviewed','showcaseMutationReviewed','giftMapMutationReviewed','giftVariantsMutationReviewed'];
const actions=['discard','buy','sweep','showcase','use','use'];
const offers=[null,null,null,null,{itemId:79,useId:0},{itemId:79,useId:4}];
test('F179 trusted multi-owner clock and each narrow capability fail closed independently',async()=>{
 const base={ok:true,code:'OWNER_COMMERCE',revision:7,nowSeconds:4000,observedAtSeconds:5000,mutationsReviewed:false,
  shop:{id:101,shopName:'店',ownerName:'主',money:100,time:2000},ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:3000,displaySeconds:3000,label:'50分'}};
 let dto=base;
 const api=createAccountEntryClient(async()=>({status:200,json:async()=>dto}));
 for(let i=0;i<flags.length;i++){
  dto={...base,[flags[i]]:true};
  const v=await api.commerce();assert.equal(v.kind,'ok');assert.equal(v.observedAtSeconds,5000);assert.equal(v.ownerClock.remainingSeconds,3000);
  for(let j=0;j<flags.length;j++)assert.equal(allow(v,actions[j],offers[j]),i===j,flags[i]+' vs '+flags[j]);
  for(const itemId of [13,63,78])assert.equal(allow(v,'use',{itemId,useId:0}),false);
  assert.equal(allow(v,'use',{itemId:79,useId:5}),false);assert.equal(allow(v,'peer'),false);
 }
 for(const bad of [{observedAtSeconds:3999},{observedAtSeconds:5000.5},{observedAtSeconds:'5000'},{mutationsReviewed:true},{mutationsReviewed:undefined},{giftMapMutationReviewed:'true'},{ownerClock:{...base.ownerClock,remainingSeconds:2000,displaySeconds:2000}}]){
  dto={...base,...bad};assert.equal((await api.commerce()).kind,'unknown');
 }
 dto={...base};delete dto.observedAtSeconds;assert.equal((await api.commerce()).kind,'unknown');
 dto={...base,nowSeconds:5000};delete dto.observedAtSeconds;delete dto.mutationsReviewed;const legacy=await api.commerce();
 assert.equal(legacy.kind,'ok');assert.equal(Object.hasOwn(legacy,'capabilities'),false);assert.equal(allow(legacy,'use',{itemId:78,useId:0}),true);
});
test('F179 exact served client reads managed multi-owner commerce and commits reviewed gift over native HTTP',{timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'akimono-f179-')));
 const worldId='b0ed6849-e110-4cbb-9c63-09ae326adb79',directory=join(root,'street-a');
 const runtimePin=await getAccountWorldRuntimePin(),reservation={directory,worldId,runtimePin};
 const scope={operatingStreetId:'street-a',worldId,ruleModuleId:'standard-street'},context={},lease={};
 const platformRegistration={operatingStreetId:scope.operatingStreetId,settingsVersionId:'standard-street-source-v1',authorizeIntent:({context:c})=>c===context};
 const platformTime={authorizeLease:({context:c,lease:l,scope:s})=>c===context&&l===lease&&s.operatingStreetId===scope.operatingStreetId&&s.worldId===worldId&&s.ruleModuleId===scope.ruleModuleId};
 await prepareReservedAccountWorld({...reservation,initialize:true});
 const h=await startManagedReservedAccountServerV3({...reservation,platformRegistration,platformTime});
 t.after(async()=>{await h.close();await rm(root,{recursive:true,force:true});});
 const schedule=()=>h.readCommittedSchedule({worldId,ruleModuleId:scope.ruleModuleId});
 const cookies=['',''];let raw;
 const clients=[0,1].map(i=>createAccountEntryClient(async(path,opts)=>{
  const res=await fetch(h.origin+path,{...opts,headers:{...opts.headers,...(cookies[i]?{cookie:cookies[i]}:{}),...(opts.method==='POST'?{origin:h.origin}:{}),'user-agent':'F179 controlled owner '+i}});
  const cookie=res.headers.get('set-cookie');if(cookie)cookies[i]=cookie.includes('Max-Age=0')?'':cookie.split(';')[0];
  if(path==='/api/account/commerce'&&res.status===200)raw=await res.clone().json();
  return res;
 }));
 for(const i of [0,1]){
  const a=await h.registerPlatformOwner({context,intent:{...scope,accountId:'account-owner-'+i,settingsVersionId:'standard-street-source-v1',operationId:'22222222-2222-4222-8222-22222222222'+i},
   request:{client:{ip:'192.0.2.'+(10+i),userAgent:'controlled trusted supervisor',mobile:false}},body:{expectedRevision:schedule().worldRevision,ownerName:'owner'+i,shopName:'source shop '+i,icon:3,password:'pw_'+i,confirmation:'pw_'+i}});
  assert.equal(a.ok,true,JSON.stringify(a));assert.equal(a.receipt.shopId,100+i);assert.equal((await clients[i].login({ownerName:'owner'+i,password:'pw_'+i})).kind,'ok');
 }
 const served=await fetch(h.origin+'/account-entry-client.js');assert.equal(served.status,200);assert.equal(await served.text(),source);
 const a=await clients[1].commerce();assert.equal(a.kind,'ok');assert.equal(a.shop.id,101);
 assert.equal(a.ownerClock.remainingSeconds,raw.observedAtSeconds-raw.shop.time);
 assert.ok(raw.observedAtSeconds>=raw.nowSeconds);assert.equal(a.observedAtSeconds,raw.observedAtSeconds);
 for(let j=0;j<flags.length;j++){assert.equal(raw[flags[j]],true);assert.equal(allow(a,actions[j],offers[j]),true);}
 // item-s.cgi is open to every owner of a shared street.
 assert.equal(raw.useMutationReviewed,true);assert.equal(allow(a,'use',{itemId:63,useId:0}),true);assert.equal(allow(a,'use',{itemId:63,useId:0,unknown:true}),false);
 const market=await clients[1].wholesaleMarket();assert.equal(market.kind,'ok');assert.equal(market.revision,a.revision);assert.equal(market.guest,false);
 const r=await clients[1].gift({expectedRevision:a.revision,itemId:79,useId:3,requestedCount:1});assert.equal(r.kind,'ok');assert.equal(r.details.shopId,101);
 const after=await clients[1].commerce();assert.equal(after.kind,'ok');assert.equal(after.revision,a.revision+1);
 assert.equal((await clients[1].gift({expectedRevision:a.revision,itemId:79,useId:3,requestedCount:1})).kind,'denied');
 const peer=await clients[0].commerce();assert.equal(peer.kind,'ok');assert.equal(peer.shop.id,100);assert.equal(peer.revision,after.revision);
});
