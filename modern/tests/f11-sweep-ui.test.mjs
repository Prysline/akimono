import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const app=await readFile(new URL('../local-ui/app.js',import.meta.url),'utf8');
const html=await readFile(new URL('../local-ui/index.html',import.meta.url),'utf8');
const start=app.indexOf('function sweepView('),end=app.indexOf('function renderSweep(',start);
assert.ok(start>=0&&end>start);
const {sweepView,sweepPayload}=new Function(app.slice(start,end)+';return {sweepView,sweepPayload};')();
const s={shop:{},world:{revision:12},sweep:{garbageKg:180,estimatedHours:6,availableHours:12,canSweep:true,options:[{hours:1,label:'1'},{hours:6,label:'6（掃除最大）'}]}};
test('D reviewed sweep form preserves server options and exact CAS payload',()=>{
  assert.deepEqual(sweepView(s).options,s.sweep.options);
  assert.deepEqual(sweepPayload(s,'6',''),{expectedRevision:12,requestedHours:6});
  assert.deepEqual(sweepPayload(s,'6','99'),{expectedRevision:12,requestedHours:99});
  for(const custom of ['0','-1','1.5','9007199254740992'])assert.equal(sweepPayload(s,'6',custom),null);
  assert.equal(sweepPayload({...s,sweep:{...s.sweep,canSweep:false}},'6',''),null);
  assert.equal(sweepView({...s,sweep:undefined}),null);
  assert.match(app,/call\('\/api\/sweep',payload,'清掃',showSweepReport\)/);
  assert.match(html,/id="sweep-tab" disabled/);
});
test('sweep report uses accepted D receipt, never estimated client results',()=>{
  const start=app.indexOf('function showSweepReport('),end=app.indexOf('function showState(',start);
  const nodes={'sweep-result':{hidden:true}},fields={};
  const show=new Function('$','text','number','conciseTimeText','currentTab',app.slice(start,end)+';return showSweepReport;')(
    id=>nodes[id],(id,value)=>fields[id]=value,String,String,'sweep');
  const receipt={source:'r4-frozen-sweep-s.v1',effectiveHours:6,timeSpentSeconds:22000,garbageBeforeKg:180,garbageRemovedKg:180,garbageAfterKg:0};
  show({ok:false,details:receipt});assert.equal(nodes['sweep-result'].hidden,true);
  show({ok:true,details:{...receipt,source:'other'}});assert.equal(nodes['sweep-result'].hidden,true);
  show({ok:true,details:receipt});assert.equal(nodes['sweep-result'].hidden,false);
  assert.deepEqual(fields,{'sweep-effective':'6 小時','sweep-spent':'22000','sweep-before':'180 kg','sweep-removed':'180 kg','sweep-after':'0 kg'});
});
