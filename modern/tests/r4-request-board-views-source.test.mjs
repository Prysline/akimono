import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewRequestBoardViews,projectRequestBoardView} from '../src/original-r4-request-board-views.mjs';
const dir=new URL('./original-perl/',import.meta.url);
const sources=Object.fromEntries(Object.entries({handler:'pinned-req-s.cgi',reader:'pinned-inc-req.cgi',detail:'pinned-req-l.cgi',list:'pinned-req.cgi',form:'pinned-req-f.cgi',calc:'calc.cgi',config:'../../../_config.cgi',itemDsl:'../../../custom/inc-item-data.cgi',rebelDsl:'../../../custom/inc-rebel-data.cgi',action:'../../../action.cgi',func:'inc-func.cgi'}).map(([k,p])=>[k,readFileSync(new URL(p,dir),'utf8')]));
const review=reviewRequestBoardViews(sources);
// Controlled compiled metadata; not a claim about the whole original compiler catalog.
const items=Array.from({length:79},(_,i)=>({id:i+1,name:'',price:0,sort:100,scale:'個',flag:''}));
Object.assign(items[0],{name:'藥草',price:50,sort:20,scale:'份'});
Object.assign(items[1],{name:'不可',price:600,sort:0,flag:'r'});
Object.assign(items[2],{name:'僅出品',price:1000,sort:10,flag:'o'});
Object.assign(items[3],{name:'木刀',price:1200,sort:20,scale:'把'});
Object.assign(items[4],{name:'無庫存',price:3000,sort:1});
const shop=id=>({id,status:1,shopname:'Shop '+id,item:Array.from({length:79},(_,i)=>i<4?i+1:0)});
const now=1000000;
const row=(no,delta,owner,reward,num,wanted,pr,mode)=>[no,now+delta,owner,reward,num,wanted,pr,mode].join(',')+'\n';
const requestBytes=row(7,0,1,1,1,-1,50,2)+row(6,-1,1,1,1,-1,50,0)+row(5,60,1,-1,1200,4,1,99)+row(4,3660,2,4,1,1,24,0)+row(3,172800,99,1,1,4,1,0);
const base={view:'list',shops:[shop(1),shop(2)],actorId:1,guest:false,requestBytes,nowSeconds:now,townTaxRate:10,items,terms:['','$','元']};
function fields(html){
  return [...html.matchAll(/<form\b[^>]*>(.*?)<\/form>/gis)].map(f=>[...f[1].matchAll(/<input\b([^>]*)>|<select\b([^>]*)>(.*?)<\/select>/gis)].map(m=>{
    const attrs=Object.fromEntries([...(m[1]??m[2]).matchAll(/(\w+)=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map(a=>[a[1].toLowerCase(),a[2]??a[3]??a[4]]));
    if(m[2]!==undefined)return {type:'select',name:attrs.name,size:Number(attrs.size),options:[...m[3].matchAll(/<option value="([^"]*)">([^<]*)/gi)].map(o=>({value:Number(o[1]),label:o[2].trimEnd()}))};
    return {type:attrs.type.toLowerCase(),name:attrs.name??null,value:attrs.value??null,size:attrs.size?Number(attrs.size):null};
  }));
}
function compare(patch={}){
  const input={...base,...patch},before=JSON.stringify(input);
  const got=projectRequestBoardView({...input,review});
  const p=spawnSync('perl',[fileURLToPath(new URL('original-r4-request-board-views-probe.pl',dir))],{input:JSON.stringify(input),encoding:'utf8',timeout:10000});
  assert.equal(p.status,0,p.stderr);const want=JSON.parse(p.stdout);
  assert.equal(got.reason,want.error);assert.equal(got.committable,false);
  assert.deepEqual(got.forms.map(f=>f.fields),fields(want.html));
  for(const msg of got.messages)assert.ok(want.html.includes(msg),msg);
  for(const f of got.forms)if(f.title)assert.ok(want.html.includes(f.title),f.title);
  const links=[...want.html.matchAll(/href="action\.cgi\?key=(req-[sl])&(?:(?:mode=(thank)&idx=(\d+))|no=(\d+))&fixture"/g)].map(m=>m[1]==='req-s'?{route:m[1],mode:m[2],idx:Number(m[3])}:{route:m[1],no:Number(m[4])});
  assert.deepEqual(got.rows.flatMap(r=>r.link?[r.link]:[]),links);
  for(const row of got.rows){
    assert.ok(want.html.includes(row.ownerName));assert.ok(want.html.includes(row.remainingLabel));
    for(const s of [row.requested,row.reward]){
      assert.ok(want.html.includes(s.name+' '+s.amountLabel));
      if(s.listPriceLabel!==null)assert.ok(want.html.includes(s.listPriceLabel));
    }
  }
  if(got.conditions){assert.ok(want.html.includes(got.conditions.limitLabel));assert.ok(want.html.includes('<b>'+got.conditions.taxRate+'%</b>'));assert.ok(want.html.includes('<b>1つ</b>'));}
  assert.equal(JSON.stringify(input),before);return got;
}
test('req list: guests, raw mode thank links, active fulfiller state, owner cap and expiry equality',()=>{
  const v=compare();assert.deepEqual(v.rows.map(r=>r.no),[7,5,4,3]);assert.deepEqual(v.rows.map(r=>r.fulfilled),[true,false,false,false]);assert.equal(v.forms.length,0);
  const g=compare({guest:true,actorId:null});assert.ok(g.rows.every(r=>r.link===null));assert.equal(g.forms.length,0);
  assert.equal(compare({requestBytes:null}).forms.length,1);
  assert.equal(compare({actorId:2}).forms.length,0);
  assert.equal(compare({requestBytes:row(1,60,2,1,1,-1,50,0)}).forms.length,1);
});
test('req detail: completed/no form, owner withdrawal, other fulfillment and expired refusal',()=>{
  assert.equal(compare({view:'detail',no:7}).forms.length,0);
  assert.equal(compare({view:'detail',no:5}).forms[0].fields[1].value,'end');
  assert.equal(compare({view:'detail',no:4}).forms[0].fields[1].value,'plus');
  assert.equal(compare({view:'detail',no:6}).reason,'指定された依頼は存在しません');
  assert.equal(compare({view:'detail',no:999}).reason,'指定された依頼は存在しません');
});
test('req-f exchange, sale and purchase exact fields, stable sort, flag and stock filters',()=>{
  const v=compare({view:'new'});assert.deepEqual(v.forms[0].fields[3].options.map(o=>o.value),[5,1,4]);assert.deepEqual(v.forms[0].fields[5].options.map(o=>o.value),[3,1,4]);assert.equal(v.conditions.limitSeconds,172800);
  const empty={...shop(1),item:Array(79).fill(0)};const e=compare({view:'new',shops:[empty,shop(2)]});assert.deepEqual(e.forms[0].fields[5].options,[]);
});
test('request views reject unreviewed state, source drift and guest write/detail forms',()=>{
  assert.throws(()=>reviewRequestBoardViews({...sources,func:sources.func+' '}),/source drift/);
  for(const patch of [{review:{}},{items:items.slice(1)},{guest:true,view:'new'},{guest:true,view:'detail'},{actorId:999}])assert.throws(()=>projectRequestBoardView({...base,review,...patch}));
});
