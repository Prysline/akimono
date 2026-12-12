import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewAccountLordOffice,describeAccountLordOffice,parseAccountLordOfficeCommand,materializeAccountLordOfficeEffect} from '../src/b-account-lord-office-effect.mjs';
const dir=fileURLToPath(new URL('./original-perl/',import.meta.url));
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const review=reviewAccountLordOffice({view:read('./original-perl/pinned-lord-f.cgi'),command:read('./original-perl/pinned-lord-s.cgi'),calc:read('./original-perl/calc.cgi'),config:read('../../_config.cgi')});
const shop=(id,taxmode)=>({id,status:1,name:'Owner'+id,shopname:'Shop'+id,rank:3000,money:900000,time:956800,taxtoday:id,other:{shelf:id},taxmode});
const closed={id:101,status:0,archive:{money:7},taxmode:2};
const base=()=>({review,world:{schema:'akimono.memory-world.v2',worldId:'w',streetId:'s',revision:9,nowSeconds:1000000,events:null,
 shops:[shop(100,1),closed,shop(102,2),shop(103,'')],period:{town:{leader:100,money:3000000,in:90,out:80,develop:5001,devem:123,safety:9900,safem:456,army:2500,robina:400,robinb:0},eventState:{other:1100000}}},
 actor:{worldId:'w',streetId:'s',revision:9,shopId:100,ownerName:'Owner100'},taxRate:20,body:{expectedRevision:9,command:{kind:'lord-inside',taxrate:'40',devem:'10000000',safem:'0'}}});
const fields=(s,keys)=>Object.fromEntries(keys.map(k=>[k,s[k]]));
const perl=(name,fixture,command)=>JSON.parse(execFileSync('perl',[name],{cwd:dir,input:JSON.stringify({fixture,command}),encoding:'utf8'}));
const render=m=>typeof m==='string'?m:m.key.replace(/%([1-9])/g,(_,i)=>typeof m.args[Number(i)-1]==='object'?render(m.args[Number(i)-1]):String(m.args[Number(i)-1]));
const logs=a=>a.logCalls.map(([level,id,m,...rest])=>[level,id,render(m),...rest]);
const check=(x,a,o)=>{assert.equal(o.ok,1);assert.deepEqual(logs(a),o.logs);assert.deepEqual(a.shops[1],closed);
 assert.equal(a.committable,false);assert.equal(a.dataWrite,true);
 assert.deepEqual(a.stages,[...o.logs.map(()=> 'push-log'),'renew-log','data-write','commit-request','unlock']);};
const active=x=>x.world.shops.filter(s=>s.status===1);
const guardFixture=x=>({revision:9,lasttime:x.world.nowSeconds,taxRate:x.taxRate,actorId:100,town:x.world.period.town,eventState:x.world.period.eventState,shops:active(x).map(s=>fields(s,['id','name','shopname','rank','taxtoday']))});
test('B43 full active office view uses DTlasttime and all active tax rows, no closed target or submission authorization',()=>{
 const x=base(),before=structuredClone(x.world),a=describeAccountLordOffice(x),o=perl('original-r4-lord-guard-probe.pl',guardFixture(x));
 assert.deepEqual(Object.fromEntries(Object.keys(o).map(k=>[k,a[k]])),{...o,ok:true});
 assert.deepEqual(a.targetShops.map(s=>s.shopId),[100,102,103]);assert.equal(a.submissionAvailable,false);assert.deepEqual(x.world,before);
});
test('B43 inside retains unrelated events and rows, no immediate treasury debit, source locale and exact stages',()=>{
 const x=base();x.world.period.eventState.rebel=1200000;const before=structuredClone(x.world);
 const f={revision:9,taxRate:x.taxRate,town:x.world.period.town,actor:fields(x.world.shops[0],['id','name','money','time']),eventState:x.world.period.eventState};
 const a=materializeAccountLordOfficeEffect(x),o=perl('original-r4-lord-inside-probe.pl',f,x.body.command);
 check(x,a,o);assert.deepEqual(a.town,o.fixture.town);assert.equal(a.taxRate,o.fixture.taxRate);assert.deepEqual(a.shops,x.world.shops);
 assert.deepEqual(x.world,before);assert.equal(a.town.money,3000000);assert.equal(a.taxRate,40);
 x.body.command.taxrate='20';assert.equal(materializeAccountLordOfficeEffect(x).logCalls.length,0);
});
test('B43 tax side and reset across three active shops preserve raw call arity and actual deletion, including during rebellion',()=>{
 const x=base();x.world.period.eventState.rebel=1200000;
 const f={revision:9,leader:100,actorId:100,taxRate:20,eventState:x.world.period.eventState,
   shops:active(x).map(s=>fields(s,['id','name','shopname','taxmode']))};
 for(const command of [{kind:'lord-tax-side',targetShopId:102,mode:'normal'},{kind:'lord-tax-side',targetShopId:103,mode:'free'},{kind:'lord-tax-side',targetShopId:100,mode:'double'},{kind:'lord-tax-reset'}]){
  x.body.command=command;const before=structuredClone(x.world),a=materializeAccountLordOfficeEffect(x);
  const o=perl('original-r4-lord-tax-policy-probe.pl',f,{...command,targetId:command.targetShopId});
  check(x,a,o);assert.deepEqual(a.shops.filter(s=>s.status===1).map(s=>({...fields(s,['id','name','shopname']),...(Object.hasOwn(s,'taxmode')?{taxmode:s.taxmode}:{})})),o.fixture.shops);
  assert.deepEqual(x.world,before);assert.deepEqual(a.town,x.world.period.town);
  if(command.kind==='lord-tax-reset')assert.equal(a.shops.filter(s=>s.status===1).some(s=>Object.hasOwn(s,'taxmode')),false);
 }
});
test('B43 guard hire/fire and third shop expose follow real handler, no unrelated row change',()=>{
 for(const command of [{kind:'lord-outside',cnt1:10,cnt2:4},{kind:'lord-outdel',cnt1:10,cnt2:0},{kind:'lord-expose',targetShopId:103}]){
  const x=base();x.body.command=command;const before=structuredClone(x.world),a=materializeAccountLordOfficeEffect(x);
  const o=perl('original-r4-lord-guard-probe.pl',guardFixture(x),{kind:command.kind.slice(5),cnt1:command.cnt1,cnt2:command.cnt2,targetId:command.targetShopId});
  check(x,a,o);assert.deepEqual(a.town,o.fixture.town);assert.deepEqual(a.shops.filter(s=>s.status===1).map(s=>fields(s,['id','name','shopname','rank','taxtoday'])),o.fixture.shops);
  assert.deepEqual(x.world,before);assert.deepEqual(a.shops[0],x.world.shops[0]);
 }
});
test('B43 rejects forged owner, stale revision, closed targets, raw-only guard states and bad command fields',()=>{
 const x=base();
 for(const patch of [{actor:{...x.actor,shopId:102,ownerName:'Owner102'}},{actor:{...x.actor,revision:8}},{body:{...x.body,expectedRevision:8}},{body:{...x.body,actorId:100}},{taxRate:41}])
  assert.throws(()=>materializeAccountLordOfficeEffect({...x,...patch}));
 for(const command of [{kind:'lord-tax-side',targetShopId:101,mode:'free'},{kind:'lord-expose',targetShopId:101},{kind:'lord-inside',taxrate:'',devem:'0',safem:'0'},{kind:'lord-tax-side',targetShopId:102,mode:'other'}])
  assert.throws(()=>materializeAccountLordOfficeEffect({...x,body:{expectedRevision:9,command}}));
 x.world.period.town.army=1999;x.body.command={kind:'lord-expose',targetShopId:102};assert.throws(()=>materializeAccountLordOfficeEffect(x),/office view gate/);
 x.world.period.town.money=0;x.body.command={kind:'lord-outdel',cnt1:1,cnt2:0};assert.throws(()=>materializeAccountLordOfficeEffect(x),/office view gate/);
 assert.throws(()=>parseAccountLordOfficeCommand({expectedRevision:9,command:{kind:'lord-tax-reset',shopId:100}}));
});
