// C108 controlled exact-source DTO intake. Not formal HTTP, not human acceptance.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [d,b,f]=process.argv.slice(2).map(p=>resolve(p));
const read=(root,p)=>readFileSync(resolve(root,p),'utf8').replace(/\r\n/g,'\n');
const load=(root,p)=>import(pathToFileURL(resolve(root,p)).href);
const dp=p=>read(d,'modern/tests/original-perl/'+p);
const bp=p=>read(b,'modern/tests/original-perl/'+p);
const {reviewOriginalBuyForm,describeOriginalBuyForm}=await load(d,'modern/src/original-r4-buy-form.mjs');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(read(f,'modern/local-ui/account-entry-client.js')).toString('base64'));
test('C108 exact D source buy-form DTO through exact F client (controlled transport)',async t=>{
 const reviewed=reviewOriginalBuyForm({formSource:dp('core-buy-view.cgi'),submitSource:dp('buy-s.cgi'),calcSource:dp('calc.cgi'),itemSource:dp('item.cgi'),configSource:read(d,'_config.cgi')});
 const nowSeconds=1000000,shop={id:100,status:1,shopName:'店',ownerName:'主',money:100000,time:nowSeconds-3600};
 const offer={itemId:9,name:'地圖',price:1000,marketStock:30,owned:0,limit:50,timeSeconds:600,shelf:0,canBuy:true};
 let row=offer;
 const api=createAccountEntryClient(async()=>({status:200,json:async()=>({ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:3600,displaySeconds:3600,label:'1小時'},marketOffers:[row]})}));
 for(const [name,o,s] of [['normal',offer,shop],['duplicate', {...offer,marketStock:1},shop],['cash',offer,{...shop,money:999}],['time',offer,{...shop,time:nowSeconds-599}],['capacity',{...offer,owned:50},shop]]){
  const form=describeOriginalBuyForm({reviewed,offer:o,shop:s,nowSeconds});row={...o,form};
  const result=(await api.commerce()).marketOffers[0];assert.deepEqual(result.form,form,name);assert.notEqual(result.formInvalid,true,name);
  t.diagnostic('C108_BUY '+JSON.stringify({name,available:form.available,options:form.options,reason:form.reason}));
 }
 row={...offer};assert.equal((await api.commerce()).marketOffers[0].form,null);
 row={...offer,form:null};assert.equal((await api.commerce()).marketOffers[0].formInvalid,true);
});
const {reviewR4ArmyView,describeR4ArmyView}=await load(b,'modern/src/original-r4-army-view.mjs');
const {reviewR4ArmyConflict,describeR4ArmyConflict}=await load(b,'modern/src/original-r4-army-conflict.mjs');
const config=read(b,'_config.cgi'),calc=bp('calc.cgi'),view=bp('pinned-army-view.cgi');
const vr=reviewR4ArmyView({viewSource:view,calcSource:calc,configSource:config});
const cr=reviewR4ArmyConflict({armyCommand:bp('pinned-army-s.cgi'),army:bp('pinned-army.cgi'),calc,config,view});
const app=read(f,'modern/local-ui/app.js'),html=read(f,'modern/local-ui/index.html');
const node=tag=>({tag,children:[],textContent:'',append(...n){this.children.push(...n)},replaceChildren(){this.children=[]}});
const flat=n=>[n,...n.children.flatMap(flat)];
const start=app.indexOf('function sourceArmyModel('),end=app.indexOf('function syncSourceArmy(');assert.ok(start>=0&&end>start);
const {sourceArmyModel,renderSourceArmy}=new Function('document','mountSourceRaster',app.slice(start,end)+';return {sourceArmyModel,renderSourceArmy}')({createElement:node},(p,path)=>{const n=node('img');n.src=path;p.append(n)});
test('C108 actual B army facility/conflict DTO through exact F renderer, no mutation',t=>{
 const nowSeconds=1000000,town={leader:2,money:0,in:0,out:0,develop:0,devem:0,safety:0,safem:0,army:0,robina:0,robinb:0};
 for(const [name,count,seconds,rebel,riot,money,dignity] of [
  ['start',2500,2400,false,false,2500000,5],['rebel',2500,2400,true,false,6000000,5],['riot',2500,2400,true,true,6000000,5],['debt',1000,-1,false,false,1000,2],['zero',0,2400,false,false,999,0],['decayed',2000,600,false,false,100000,1]]){
  const world={schema:'akimono.memory-world.v2',revision:5,nowSeconds,events:null,shops:[{id:1,status:1,shopname:'店',dignity,money,time:nowSeconds-seconds}],period:{town,eventState:rebel?{rebel:nowSeconds+86400}:{}}};
  const bytes=(count?'1,'+count:'')+'\n'+(riot?'1':'')+'\n',before=structuredClone(world);
  const facility=describeR4ArmyView({reviewed:vr,world,armyBytes:bytes});
  const conflict=describeR4ArmyConflict({reviewed:cr,world,armyBytes:bytes,shopId:1});
  const model=sourceArmyModel({facility,conflict});assert.ok(model,name);
  assert.deepEqual(model,{facility,conflict});const p=node('div');renderSourceArmy(p,model);const a=flat(p);
  assert.ok(a.some(n=>n.textContent==='@'+facility.unitPrice+' G'));
  const selects=a.filter(n=>n.tag==='select');
  const expected=[...(facility.canHire?[[0,...facility.hireOptions]]:[]),...(facility.count>0&&facility.canFire?[[0,...facility.fireOptions]]:[])];
  assert.deepEqual(selects.map(n=>n.children.map(x=>Number(x.value))),expected,name);
  for(const [k,label] of [['canStart','武裝蜂起'],['canJoin','叛亂加勢'],['canDispatch','護衛協力']])assert.equal(a.some(n=>n.tag==='h3'&&n.textContent===label),conflict[k],name);
  assert.ok(a.filter(n=>['button','input','select'].includes(n.tag)).every(n=>n.disabled));assert.ok(!a.some(n=>n.tag==='form'));
  assert.deepEqual(world,before);assert.equal(sourceArmyModel({facility:{...facility,committable:true},conflict}),null);
  t.diagnostic('C108_ARMY '+JSON.stringify({name,unitPrice:facility.unitPrice,hire:facility.hireOptions,fire:facility.fireOptions,canStart:conflict.canStart,canJoin:conflict.canJoin,canDispatch:conflict.canDispatch,committable:false}));
 }
 assert.ok(html.includes('id="army-tab" disabled'));
});
