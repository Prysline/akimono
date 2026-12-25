import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../local-ui/app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../local-ui/index.html',import.meta.url),'utf8');
function node(tag){return {tag,textContent:'',children:[],append(...n){this.children.push(...n)},replaceChildren(){this.children=[]}};}
const flat=n=>[n,...n.children.flatMap(flat)];
const logic=app.slice(app.indexOf('function sourceLordModel('),app.indexOf('function syncSourceLord('));
const {sourceLordModel,renderSourceLord}=new Function('document','mountSourceRaster',logic+';return {sourceLordModel,renderSourceLord};')({createElement:node},(p,path)=>{const n=node('img');n.src=path;p.append(n);return n});
const field=(type,name,value=null,size=null)=>({type,name,value,size});
const form=(route,fields,extra={})=>({action:'action.cgi',route,fields,...extra});
const bar=(label,filled,mobile=false)=>({label,filled,empty:100-filled,mobile});
const leader={kind:'player',id:100,name:'<甲>',shopname:'甲店',icon:3,dignity:'伯爵',comment:'<script>'};
const view=()=>({committable:false,leader,fiscal:{people:40200,trend:'(→停滞)',purpose:'軍事重視',money:'12000000元',taxRate:20,taxBar:bar('20%',40),income:'3000000元',expense:'4000000元',develop:bar('50%',50),safety:bar('40%',40),developmentBudget:'200000元',safetyBudget:'100000元',freeShops:['甲店'],doubleShops:['乙店']},military:{guard:{...bar('3000人',6),count:3000,color:'b'},upkeep:'400000元',unitUpkeep:160,status:'平穏',rebel:null,rebelLeader:null},forms:[]});
test('F48 public source leader, fiscal bars and literal messages, no guest office control',()=>{
 const v=view(),p=node('div');renderSourceLord(p,sourceLordModel(v));const all=flat(p);
 assert.ok(all.some(x=>x.textContent==='>> <script>'));assert.ok(all.some(x=>x.textContent==='12000000元'));
 assert.ok(all.some(x=>x.tag==='img'&&x.src==='image/r.gif'&&x.width===40));
 assert.ok(all.some(x=>x.tag==='img'&&x.src==='image/t.gif'&&x.width===60));
 assert.ok(all.some(x=>x.tag==='img'&&x.src==='image/kao/kao3.png'));assert.ok(!all.some(x=>x.tag==='button'));
 v.forms=[form('lord-f',[field('hidden','key','lord-f'),field('hidden','form','plus'),field('submit',null,'政務を執り行う')])];
 renderSourceLord(p,sourceLordModel(v));assert.ok(flat(p).some(x=>x.textContent==='執行政務'&&x.disabled));
});
test('F48 rebellion NPC and mobile numeric bar labels preserve source without drawing invented army',()=>{
 const v=view();v.military={...v.military,status:'反乱',rebel:{...bar('7100人',14,true),count:7100,color:'r'},rebelLeader:{kind:'npc',id:null,name:'バルバロス',shopname:'山賊',icon:'bal',dignity:'',comment:'原文'}};
 const p=node('div');renderSourceLord(p,sourceLordModel(v));const all=flat(p);
 assert.ok(all.some(x=>x.textContent==='7100人'));assert.ok(all.some(x=>x.tag==='img'&&x.src==='image/kao/kaobal.png'));
 assert.ok(!all.some(x=>x.tag==='img'&&x.width===14));v.military.rebelLeader=null;assert.equal(sourceLordModel(v),null);
});
test('F48 office forms follow quote eligibility and fixed modes, never native submit',()=>{
 const quote={source:'r4-lord-guard-source-candidate.v1',committable:false,taxForecast:30000,money:12000000,taxRate:20,devem:200000,safem:100000,army:3000,regularArmy:2500,volunteerArmy:500,unitUpkeep:160,upkeep:400000,canExpose:false,canHire:false,canFire:false,targets:[100,101]};
 const prefix=m=>[field('hidden','key','lord-s'),field('hidden','mode',m)],sub=s=>field('submit',null,s);
 const v={committable:false,quote,messages:['反乱中のため実行できません'],forms:[
 form('lord-s',[...prefix('inside'),field('text','taxrate','20',5),field('text','devem','200000',10),field('text','safem','100000',10),sub('以上の内容で決定')]),
 form('lord-s',[...prefix('taxside'),{type:'select',name:'tg',options:[{value:100,label:'甲'},{value:101,label:'乙'}]},{type:'select',name:'md',options:[{value:'normal',label:'通常'},{value:'free',label:'免除'},{value:'double',label:'２倍'}]},sub('設定する')]),
 form('lord-s',[...prefix('treset'),sub('リセットする')])]};
 const p=node('div');renderSourceLord(p,sourceLordModel(v));let all=flat(p);
 assert.ok(all.some(x=>x.textContent==='反乱中のため実行できません'));assert.ok(all.filter(x=>['button','input','select'].includes(x.tag)).every(x=>x.disabled));
 assert.ok(!all.some(x=>x.tag==='form'));v.forms[0].action='https://example.com';assert.equal(sourceLordModel(v),null);
 assert.ok(html.includes('id="lord-tab" disabled'));assert.ok(app.includes('Boolean(sourceLordModel(s?.lordView)?.fiscal)'));
});
