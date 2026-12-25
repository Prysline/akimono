import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../local-ui/app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../local-ui/index.html',import.meta.url),'utf8');
const node=tag=>({tag,children:[],textContent:'',append(...n){this.children.push(...n)},replaceChildren(){this.children=[]}});
const flat=n=>[n,...n.children.flatMap(flat)];
const logic=app.slice(app.indexOf('function sourceArmyModel('),app.indexOf('function syncSourceArmy('));
const {sourceArmyModel,renderSourceArmy}=new Function('document','mountSourceRaster',logic+';return {sourceArmyModel,renderSourceArmy}')({createElement:node},(p,path)=>{const n=node('img');n.src=path;p.append(n);return n});
const fixture=()=>({facility:{source:'r4-frozen-army-facility-view.v1',committable:false,dignity:5,maximum:5000,count:2500,riot:false,rebellion:false,unitPrice:1000,stockTimeSeconds:43200,hireTimeSeconds:2400,fireTimeSeconds:600,hireMaximum:2500,fireMaximum:2500,canHire:true,canFire:true,hireReason:null,fireReason:null,hireOptions:[1000,2500],fireOptions:[1000,2500]},conflict:{source:'r4-frozen-army-conflict-command-candidate.v1',committable:false,canStart:true,canJoin:false,canDispatch:false,stockTimeSeconds:43200,armyCount:2500,riot:false,rebellion:false,isLeader:false}});
test('F52 army source counts, options, source eligibility and disabled controls',()=>{
 const v=fixture(),p=node('div');renderSourceArmy(p,sourceArmyModel(v));const a=flat(p);
 assert.ok(a.some(n=>n.textContent==='2500人'));assert.ok(a.some(n=>n.textContent==='@1000 G'));
 assert.deepEqual(a.filter(n=>n.tag==='option').map(n=>n.value),['0','1000','2500','0','1000','2500']);
 assert.ok(a.some(n=>n.textContent==='武裝蜂起'));assert.ok(a.some(n=>n.src==='image/kao/kaoarmy.png'));
 assert.ok(a.filter(n=>['button','input','select'].includes(n.tag)).every(n=>n.disabled));
 assert.ok(!a.some(n=>n.tag==='form'));assert.ok(html.includes('id="army-tab" disabled'));
});
test('F52 rebel source price, both side forms, missing conflict and invalid data fail closed',()=>{
 const v=fixture(),p=node('div');v.facility.rebellion=true;v.facility.unitPrice=1500;Object.assign(v.conflict,{rebellion:true,canStart:false,canJoin:true,canDispatch:true});
 renderSourceArmy(p,sourceArmyModel(v));const a=flat(p);
 assert.ok(a.some(n=>n.textContent==='@1500 G'));assert.ok(a.some(n=>n.textContent==='叛亂加勢'));assert.ok(a.some(n=>n.textContent==='護衛協力'));
 assert.equal(a.filter(n=>n.name==='cmd').length,1);v.conflict=null;renderSourceArmy(p,sourceArmyModel(v));assert.ok(!flat(p).some(n=>n.name==='cmd'));
 v.facility.hireOptions=[1000,1000];assert.equal(sourceArmyModel(v),null);
 renderSourceArmy(p,sourceArmyModel(v));assert.equal(p.children.length,0);
 assert.equal(sourceArmyModel(null),null);assert.ok(app.includes("armyAvailable&&t.route==='army'?'army'"));
});
