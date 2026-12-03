import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../local-ui/app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../local-ui/index.html',import.meta.url),'utf8');
function node(tag){return {tag,textContent:'',children:[],append(...n){this.children.push(...n)},replaceChildren(){this.children=[]}};}
const flat=n=>[n,...n.children.flatMap(flat)];
const logic=app.slice(app.indexOf('function sourceRequestModel('),app.indexOf('function syncSourceRequest('));
const {sourceRequestModel,renderSourceRequest}=new Function('document','mountSourceRaster',logic+';return {sourceRequestModel,renderSourceRequest};')({createElement:node},(p,path)=>{const n=node('img');n.src=path;p.append(n)});
const field=(type,name,value=null,size=null)=>({type,name,value,size});
const form=(route,fields,title)=>({action:'action.cgi',route,fields,...(title?{title}:{})});
const base=()=>({committable:false,view:'list',reason:null,heading:'依頼所',headers:['依頼品','報酬品','依頼者','状態','期限'],messages:[],rows:[],forms:[]});
const row={no:8,ownerId:100,ownerName:'<甲店>',owned:true,fulfilled:false,fulfillerId:null,requested:{kind:'item',id:1,count:3,name:'藥草',scale:'份',amountLabel:'3份',listPrice:150,listPriceLabel:'150元'},reward:{kind:'money',id:-1,count:100,name:'資金',amountLabel:'100元',listPrice:null,listPriceLabel:null},expiresAt:10000,remainingSeconds:100,remainingLabel:'あと1分'};
test('F47 source request list preserves item/money amounts, order, guest and raw-mode owner links',()=>{
 const v={...base(),rows:[{...row,link:null},{...row,no:9,fulfillerId:101,link:{route:'req-s',mode:'thank',idx:9}}]};
 const p=node('div');renderSourceRequest(p,sourceRequestModel(v));const all=flat(p);
 assert.ok(all.some(x=>x.textContent==='<甲店>'));assert.ok(all.some(x=>x.textContent==='藥草 3份'));assert.ok(all.some(x=>x.textContent==='資金 100元'));
 assert.ok(all.some(x=>x.tag==='button'&&x.textContent==='致謝'&&x.disabled));assert.ok(all.filter(x=>x.tag==='img').every(x=>x.src==='image/item-no-1.png'));
 v.rows[1].link.idx=8;assert.equal(sourceRequestModel(v),null);
});
test('F47 exact detail withdrawal and completion remain disabled; fulfilled has no write control',()=>{
 const v={...base(),view:'detail',rows:[row],forms:[form('req-s',[field('hidden','key','req-s'),field('hidden','mode','end'),field('hidden','id','100'),field('hidden','idx','8'),field('submit',null,'取り下げる')],'依頼中止')]};
 const p=node('div');renderSourceRequest(p,sourceRequestModel(v));assert.ok(flat(p).some(x=>x.tag==='button'&&x.textContent==='撤回委託'&&x.disabled));
 v.rows=[{...row,fulfilled:true}];assert.equal(sourceRequestModel(v),null);v.forms=[];assert.ok(sourceRequestModel(v));
});
test('F47 new request uses all three original form variants and exact disabled fields',()=>{
 const prefix=[field('hidden','key','req-s'),field('hidden','mode','new'),field('hidden','id','100')],sel=name=>({type:'select',name,size:1,options:[{value:1,label:'藥草'}]}),qty=name=>field('text',name,null,7),submit=field('submit',null,'作成');
 const v={...base(),view:'new',conditions:{capacity:1,limitSeconds:172800,limitLabel:'48時間',taxRate:10,currencyUnit:'元'},forms:[
 form('req-s',[...prefix,sel('prn'),qty('pr'),sel('it'),qty('num'),submit],'交換タイプ'),
 form('req-s',[...prefix,sel('it'),qty('num'),qty('pr'),field('checkbox','unit'),field('hidden','prn','-1'),submit],'販売タイプ'),
 form('req-s',[...prefix,sel('prn'),qty('pr'),qty('num'),field('hidden','it','-1'),field('checkbox','unit'),submit],'買取タイプ')]};
 const p=node('div');renderSourceRequest(p,sourceRequestModel(v));const all=flat(p);
 assert.deepEqual(all.filter(x=>x.tag==='h3').map(x=>x.textContent),['交換型','販賣型','收購型']);
 assert.equal(all.filter(x=>x.tag==='input'&&x.type==='checkbox').length,2);
 assert.ok(all.filter(x=>['input','select','button'].includes(x.tag)).every(x=>x.disabled));assert.ok(!all.some(x=>x.tag==='form'));
 v.forms[1].action='https://example.com';assert.equal(sourceRequestModel(v),null);
 assert.ok(html.includes('id="request-tab" disabled'));assert.ok(app.includes("sourceRequestModel(s?.requestView)?.view==='list'"));
});
