import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewLordViews,projectLordPublicView,projectLordOfficeView} from '../src/original-r4-lord-views.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources=Object.fromEntries(Object.entries({public:'pinned-lord-public.cgi',army:'pinned-army.cgi',detail:'core-detail.cgi',custom:'pinned-custom.cgi',func:'inc-func.cgi',config:'../../../_config.cgi',office:'pinned-lord-f.cgi',command:'pinned-lord-s.cgi',calc:'calc.cgi'}).map(([k,p])=>[k,read(p)]));
const review=reviewLordViews(sources);
const shop=(id,name,taxmode,dignity)=>({id,name,shopname:name+'店',taxmode,dignity,comment:'話'+name,icon:3,rank:5000,taxtoday:1000});
const shops=[shop(100,'甲',1,4),shop(101,'乙',2,8),shop(102,'丙','',0)];
const town={leader:100,money:12000000,in:3000000,out:4000000,develop:5000,safety:4000,devem:200000,safem:100000,army:2500,robina:500,robinb:100};
const base={view:'public',shops,town,actorId:100,guest:false,taxRate:20,people:402000,userCount:3,armyBytes:'100,4000,101,3000,999,100000\n100,101,999\n',rebellion:false,mobile:false,terms:['','$','元','赤字']};
const oracle=input=>JSON.parse(execFileSync('perl',[fileURLToPath(new URL('original-r4-lord-views-probe.pl',cwd))],{input:JSON.stringify(input),encoding:'utf8'})).html;
function fields(html){return [...html.matchAll(/<form\b[^>]*>(.*?)<\/form>/gis)].map(f=>[...f[1].matchAll(/<input\b([^>]*)>|<select\b([^>]*)>(.*?)<\/select>/gis)].map(m=>{
 const a=Object.fromEntries([...(m[1]??m[2]).matchAll(/(\w+)=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map(a=>[a[1].toLowerCase(),a[2]??a[3]??a[4]]));
 if(m[2]!==undefined)return {type:'select',name:a.name,options:[...m[3].matchAll(/<option value="([^"]*)"( SELECTED)?>([^<]*)/gi)].map(o=>({value:/^\d+$/.test(o[1])?Number(o[1]):o[1],label:o[3].trim(),...(o[2]?{selected:true}:{})}))};
 return {type:a.type.toLowerCase(),name:a.name??null,value:a.value??null,size:a.size?Number(a.size):null};
}));}
function publicCompare(patch={}){const input={...base,...patch},before=JSON.stringify(input),got=projectLordPublicView({...input,review}),html=oracle(input);assert.deepEqual(got.forms.map(f=>f.fields),fields(html));
 const f=got.fiscal,m=got.military;for(const label of [got.leader.name,got.leader.shopname,got.leader.dignity,got.leader.comment,f.people+'人',f.trend,f.purpose,f.money,f.taxBar.label,f.income,f.expense,f.develop.label,f.safety.label,f.developmentBudget,f.safetyBudget,f.freeShops.join('， '),f.doubleShops.join('， '),m.guard.label,m.upkeep,m.status])assert.ok(html.includes(label),label);
 if(m.rebel)for(const label of [m.rebel.label,m.rebelLeader.name,m.rebelLeader.shopname,m.rebelLeader.comment])assert.ok(html.includes(label),label);
 assert.equal(JSON.stringify(input),before);return got;}
test('lord public original player/NPC, tax policy, population boundaries and guest visibility',()=>{
 const v=publicCompare();assert.equal(v.fiscal.purpose,'軍事重視');assert.equal(v.forms.length,1);
 assert.equal(publicCompare({guest:true,actorId:null}).forms.length,0);assert.equal(publicCompare({actorId:101}).forms.length,0);
 assert.equal(publicCompare({taxRate:19,town:{...town,leader:999},mobile:true}).leader.kind,'npc');
 const threshold=24000*3+100000+5000*30+4000*20;
 assert.equal(publicCompare({people:threshold-10000}).fiscal.trend,'(↑発展)');
 assert.equal(publicCompare({people:threshold+10000}).fiscal.trend,'(→停滞)');
 assert.equal(publicCompare({people:threshold+10001}).fiscal.trend,'(↓衰退)');
});
test('lord rebel original riot sum excludes stale IDs, second shop when leader first and NPC strictly stronger',()=>{
 const v=publicCompare({rebellion:true});assert.equal(v.military.rebel.count,7100);assert.equal(v.military.rebelLeader.id,101);
 assert.equal(publicCompare({rebellion:true,town:{...town,robinb:3000}}).military.rebelLeader.id,101);
 assert.equal(publicCompare({rebellion:true,town:{...town,robinb:3001}}).military.rebelLeader.kind,'npc');
});
test('lord-f actual source forms reuse guard quote and full local shop options',()=>{
 for(const patch of [{},{rebellion:true},{town:{...town,army:1999}},{town:{...town,money:999999}},{town:{...town,money:0}}]){
  const input={...base,...patch,view:'office',lasttime:1000000};
  const fixture={revision:0,lasttime:input.lasttime,taxRate:input.taxRate,actorId:100,town:input.town,eventState:input.rebellion?{rebel:1}:{},shops};
  const got=projectLordOfficeView({review,fixture}),html=oracle(input);
  assert.deepEqual(got.forms.map(f=>f.fields),fields(html));
  for(const m of got.messages)assert.ok(html.includes(m),m);
 }
 assert.throws(()=>reviewLordViews({...sources,public:sources.public+' '}),/source drift/);
 assert.throws(()=>projectLordPublicView({...base,review:{}}),/trusted/);
});
