import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const response=(status,json)=>({status,json:async()=>json});
const view={garbageKg:2,estimatedHours:1,availableHours:3,canSweep:true,options:[{hours:1,label:'1（掃除最大）'}]};
test('F39 stable sweep view and exact D83 request/receipt do not expose or send identity',async()=>{
 const calls=[];
 const api=createAccountEntryClient(async(path,opts)=>{
  calls.push([path,opts]);
  if(path.endsWith('/commerce'))return response(200,{ok:true,code:'OWNER_COMMERCE',revision:7,nowSeconds:1700043200,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},shop:{id:100,shopName:'店',ownerName:'主',money:100,time:1700000000},sweep:{...view,secret:'no'}});
  return response(200,{ok:true,code:'COMMITTED',revision:8,details:{shopId:100,effectiveHours:1,garbageRemoved:20000,timeSpentSeconds:1440}});
 });
 assert.deepEqual((await api.commerce()).sweep,view);
 assert.deepEqual(await api.sweep({expectedRevision:7,requestedHours:3,shopId:1}),{kind:'ok',revision:8,details:{shopId:100,effectiveHours:1,garbageRemoved:20000,timeSpentSeconds:1440}});
 assert.equal(calls[1][0],'/api/account/sweep');
 assert.deepEqual(JSON.parse(calls[1][1].body),{expectedRevision:7,requestedHours:3});
 assert.equal(calls[1][1].credentials,'same-origin');
});
test('F39 missing or malformed sweep view disables action; bad or unknown receipt never retries',async()=>{
 for(const sweep of [null,{...view,options:[{hours:-1,label:'bad'}]},{...view,canSweep:'yes'}]){
  const api=createAccountEntryClient(async()=>response(200,{ok:true,code:'OWNER_COMMERCE',revision:7,nowSeconds:43201,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},shop:{id:100,shopName:'店',ownerName:'主',money:100,time:1},sweep}));
  assert.equal((await api.commerce()).sweep,null);
 }
 for(const r of [response(503,{ok:false,code:'ACCOUNT_PUBLICATION_UNCERTAIN',retryable:false}),response(200,{ok:true,code:'COMMITTED',revision:8,details:{shopId:1,effectiveHours:1,garbageRemoved:2,timeSpentSeconds:3}}),response(200,{ok:true,code:'COMMITTED',revision:8})]){
  let calls=0;const api=createAccountEntryClient(async()=>{calls++;return r;});
  assert.equal((await api.sweep({expectedRevision:7,requestedHours:1})).kind,'unknown');assert.equal(calls,1);
 }
 const denied=createAccountEntryClient(async()=>response(409,{ok:false,code:'REVISION_CONFLICT'}));
 assert.deepEqual(await denied.sweep({expectedRevision:7,requestedHours:1}),{kind:'denied',code:'REVISION_CONFLICT'});
});
test('F39 sweep form source preset/custom hours, guarded shared submit and no raw timestamp duration',()=>{
 const ui=readFileSync(new URL('../local-ui/account-entry.js',import.meta.url),'utf8');
 const html=readFileSync(new URL('../local-ui/account-entry.html',import.meta.url),'utf8');
 assert.match(html,/id="account-sweep" method="post"/);
 assert.match(html,/name="preset"/);assert.match(html,/name="hours" inputmode="numeric" size="7"/);
 assert.ok(ui.includes("sweepOffer?.canSweep!==true"));
 assert.ok(ui.includes("void exclusive(()=>mutate(()=>api.sweep({expectedRevision,requestedHours})"));
 assert.ok(ui.includes("offer.availableHours"));
 assert.ok(!ui.includes("Math.floor(shop.time/3600)"));
});

test('D92 F39 retains required D85 clock and disables missing or forged clock even with valid sweep',async()=>{
 const clock={source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'};
 for(const ownerClock of [null,{...clock,source:'wrong'},{...clock,remainingSeconds:43199},{...clock,displaySeconds:43199}]){
  const api=createAccountEntryClient(async()=>response(200,{ok:true,code:'OWNER_COMMERCE',revision:7,nowSeconds:43201,ownerClock,shop:{id:100,shopName:'店',ownerName:'主',money:100,time:1},sweep:view}));
  assert.equal((await api.commerce()).kind,'unknown');
 }
});

test('F66 D92 clock positive control and missing server now fail closed',async()=>{
 const payload={ok:true,code:'OWNER_COMMERCE',revision:7,nowSeconds:43201,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},shop:{id:100,shopName:'店',ownerName:'主',money:100,time:1},sweep:view};
 const api=createAccountEntryClient(async()=>response(200,payload));
 assert.equal((await api.commerce()).kind,'ok');assert.deepEqual((await api.commerce()).sweep,view);
 delete payload.nowSeconds;assert.equal((await api.commerce()).kind,'unknown');
});
