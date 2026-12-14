import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewSharedHouseViews,projectSharedHouseView} from '../src/original-r4-shared-house-views.mjs';
const dir=new URL('./original-perl/',import.meta.url);
const sources=Object.fromEntries(Object.entries({wrapper:'pinned-bride.cgi',town:'pinned-hometown.cgi',edit:'pinned-inc-html-bride-edit.cgi',form:'pinned-inc-html-bride.cgi',view:'pinned-inc-html-bride-list.cgi',map:'../../../custom/inc-hometown.cgi',calc:'calc.cgi',config:'../../../_config.cgi',itemDsl:'../../../custom/inc-item-data.cgi',rebelDsl:'../../../custom/inc-rebel-data.cgi',func:'inc-func.cgi',time:'pinned-time.cgi',detail:'core-detail.cgi'}).map(([k,p])=>[k,readFileSync(new URL(p,dir),'utf8')]));
const review=reviewSharedHouseViews(sources);
const items=Array.from({length:79},(_,i)=>({id:i+1,name:'Item'+(i+1),limit:100,sort:100,scale:'個',flag:''}));
Object.assign(items[0],{name:'藥草',sort:20,limit:4000,scale:'份'});
Object.assign(items[1],{name:'不可',sort:0,flag:'r'});
Object.assign(items[2],{name:'木刀',sort:10,limit:600,scale:'把'});
const shop=(id,name,point)=>({id,status:1,name,shopname:name+'店',point,money:50000000,item:Array.from({length:79},(_,i)=>i<3?i+1:0)});
const shops=[shop(100,'甲',100),shop(101,'乙',200),shop(102,'丙',400),shop(103,'丁',300),shop(104,'戊',100)];
const nowSeconds=86400*10;
const row=(no,tm,mode,a,b,stock,cnt,money,place,reform)=>[no,tm,mode,a,b,stock,cnt,money,place,reform].join(',')+'\n';
const house=row(9,nowSeconds-3600,3,100,101,'1:0:3','7:0:2',30000001,101,'a');
const pending=row(8,nowSeconds-86400,0,102,103,0,0,0,0,0);
const vanished=row(7,nowSeconds,0,104,999,0,0,0,0,0);
const unbuilt=row(6,nowSeconds,1,102,103,0,0,10000000,0,0);
const base={view:'church',shops,actorId:100,guest:false,brideBytes:house+vanished+pending,nowSeconds,items,terms:['','$','元','赤字'],city:{develop:5500,safety:3999},divorce:false};
function fields(html){
  return [...html.matchAll(/<form\b[^>]*>(.*?)<\/form>/gis)].map(f=>[...f[1].matchAll(/<input\b([^>]*)>|<select\b([^>]*)>(.*?)<\/select>/gis)].map(m=>{
    const attrs=Object.fromEntries([...(m[1]??m[2]).matchAll(/(\w+)=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map(a=>[a[1].toLowerCase(),a[2]??a[3]??a[4]]));
    if(m[2]!==undefined)return {type:'select',name:attrs.name,size:attrs.size?Number(attrs.size):null,options:[...m[3].matchAll(/<option value="([^"]*)">([^<]*)/gi)].map(o=>({value:Number(o[1]),label:o[2].trimEnd()}))};
    return {type:attrs.type.toLowerCase(),name:attrs.name??null,value:attrs.value??null,size:attrs.size?Number(attrs.size):null};
  }));
}
function compare(patch={}){
  const input={...base,...patch},before=JSON.stringify(input),got=projectSharedHouseView({...input,review});
  const p=spawnSync('perl',[fileURLToPath(new URL('original-r4-shared-house-views-probe.pl',dir))],{input:JSON.stringify(input),encoding:'utf8',timeout:10000});
  assert.equal(p.status,0,p.stderr);const want=JSON.parse(p.stdout);
  assert.equal(got.reason,want.error);assert.equal(got.committable,false);
  assert.deepEqual(got.forms.map(f=>f.fields),fields(want.html));
  for(const msg of got.messages)assert.ok(want.html.includes(msg),msg);
  for(const f of got.forms){if(f.title)assert.ok(want.html.includes(f.title),f.title);if(f.warning)assert.ok(want.html.includes(f.warning));}
  if(got.view==='church'){
    assert.deepEqual(got.rows.map(r=>r.rank),[...want.html.matchAll(/<b>No\.(\d+)<\/b>/g)].map(m=>Number(m[1])));
    const links=[...want.html.matchAll(/href="action\.cgi\?key=bride&(?:no=(\d+)|form=(pro))&fixture"/g)].map(m=>m[1]?{route:'bride',no:Number(m[1])}:{route:'bride',form:m[2]});
    assert.deepEqual([...got.links,...got.rows.flatMap(r=>r.link?[r.link]:[])],links);
    const plain=want.html.replace(/<[^>]+>/g,'');
    for(const r of got.rows){assert.ok(plain.includes(r.moneyBand),r.moneyBand);assert.ok(plain.includes(r.ageLabel));assert.ok(plain.includes(r.status));}
  }
  if(got.house?.moneyLabel!==undefined){assert.ok(want.html.includes(got.house.moneyLabel));assert.ok(want.html.includes(got.house.moneyLimitLabel));}
  if(got.tiles){
    assert.deepEqual(got.tiles.map(t=>t.asset),[...want.html.matchAll(/SRC="\/fixture\/(map\/(?:tree[12]|house1d|house2[0a]|housez)\.png)"/gi)].map(m=>m[1]));
    assert.ok(want.style.includes('maproad'+got.road+'a.png'));
    const links=[...want.html.matchAll(/href="action\.cgi\?key=bride(?:(?:&no=(\d+))|(?:&form=(\d+)&idx=(\d+)))?"/g)].map(m=>m[1]?{route:'bride',no:Number(m[1])}:m[2]?{route:'bride',form:Number(m[2]),idx:Number(m[3])}:{route:'bride'});
    assert.deepEqual(got.tiles.flatMap(t=>t.link?[t.link]:[]),links);
    for(const c of got.characters){assert.ok(want.html.includes('c-b'+c.id+'.png'));assert.ok(want.html.includes(c.message));}
  }
  assert.equal(JSON.stringify(input),before);return got;
}
test('hometown original map ordering, development thresholds, owner and pending proposal lot links',()=>{
  const v=compare({view:'town'});assert.equal(v.tiles.length,16);assert.equal(v.road,1);assert.equal(v.tiles.find(t=>t.code===101).link.no,9);
  const p=compare({view:'town',actorId:102,city:{develop:5501,safety:4000},nowSeconds:nowSeconds+3600});
  assert.equal(p.road,2);assert.equal(p.tiles.find(t=>t.code===102).link.idx,8);
  assert.equal(compare({view:'town',actorId:104,city:{develop:6501,safety:5000},nowSeconds:nowSeconds+7200}).tree,2);
  compare({view:'town',city:{develop:6500,safety:4000},nowSeconds:nowSeconds+10800});
});
test('church rank holes, public bands, guest suppression and proposal selection',()=>{
  const v=compare();assert.deepEqual(v.rows.map(r=>r.rank),[1,3]);assert.equal(v.rows[0].moneyBand,'5000万元以下');assert.equal(v.rows[0].money,undefined);
  compare({guest:true,actorId:null});compare({actorId:104});
  const p=compare({view:'propose',actorId:104});assert.deepEqual(p.forms[0].fields[1].options.map(o=>o.value),shops.map(s=>s.id));
  assert.equal(compare({view:'propose'}).reason,'bad request');
});
test('proposal recipient, proposer, observer, house member storage and expansion boundary',()=>{
  assert.equal(compare({view:'detail',no:8,actorId:103}).forms.length,2);
  assert.equal(compare({view:'detail',no:8,actorId:102}).forms.length,1);
  assert.equal(compare({view:'detail',no:8}).forms.length,0);
  const h=compare({view:'detail',no:9});assert.equal(h.house.moneyLimit,60000000);assert.deepEqual(h.forms[1].fields[4].options.map(o=>o.value),[-1,0,2]);assert.equal(h.forms[2].fields[3].value,'more');
  const equal=house.replace('30000001','30000000');assert.equal(compare({view:'detail',no:9,brideBytes:equal}).forms.length,3);
  assert.equal(compare({view:'detail',no:9,actorId:104}).house.money,undefined);
  compare({view:'detail',no:6,actorId:102,brideBytes:unbuilt});
});
test('construction and divorce source forms are not authorization',()=>{
  assert.equal(compare({view:'construct',no:8,place:102,actorId:102}).forms[0].cost,15000000);
  assert.equal(compare({view:'detail',no:9,divorce:true}).forms[0].requiresMember,true);
  assert.equal(compare({view:'detail',no:9,divorce:true,actorId:104}).forms[0].requiresMember,true);
  assert.equal(compare({view:'detail',no:999}).reason,'指定された情報は存在しません');
  assert.throws(()=>reviewSharedHouseViews({...sources,detail:sources.detail+' '}),/source drift/);
  assert.throws(()=>projectSharedHouseView({...base,review:{}}),/trusted/);
});
