import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../local-ui/app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../local-ui/index.html',import.meta.url),'utf8');
function node(tag){return {tag,textContent:'',children:[],append(...n){this.children.push(...n)},replaceChildren(){this.children=[]}};}
const flat=n=>[n,...n.children.flatMap(flat)];
const logic=app.slice(app.indexOf('function sourceHouseModel('),app.indexOf('function syncSourceHouse('));
const {sourceHouseModel,renderSourceHouse}=new Function('document','mountSourceRaster',logic+';return {sourceHouseModel,renderSourceHouse};')({createElement:node},(p,path)=>{const n=node('img');n.src=path;p.append(n)});
const base=()=>({committable:false,view:'church',reason:null,messages:['結婚についてご存知ですか？'],forms:[],rows:[],links:[]});
const row=(rank,no,link)=>({rank,no,point:20,status:'共用倉庫',couple:['<甲店>','乙店'],owned:false,ageLabel:'1日',moneyBand:'10万元以下',storedItemIds:[1],link});
const field=(type,name,value=null,size=null)=>({type,name,value,size});
test('F43 source church preserves sparse ranking, guest/owner link and literal names',()=>{
 const v={...base(),rows:[row(2,3,null),row(5,8,null)]};
 const p=node('div');renderSourceHouse(p,sourceHouseModel(v));let all=flat(p);
 assert.ok(all.some(x=>x.textContent==='2'));assert.ok(all.some(x=>x.textContent==='5'));assert.ok(all.some(x=>x.textContent==='<甲店> ＆ 乙店'));
 assert.ok(!all.some(x=>x.tag==='button'));
 v.rows[1].link={route:'bride',no:8};v.links=[{route:'bride',form:'pro'}];renderSourceHouse(p,sourceHouseModel(v));all=flat(p);
 assert.ok(all.filter(x=>x.tag==='button').length===2&&all.filter(x=>x.tag==='button').every(x=>x.disabled));
});
test('F43 proposal and member storage display source fees, slots and inactive source controls',()=>{
 const p=node('div'),v={...base(),view:'propose',forms:[{action:'action.cgi',route:'bride',title:'プロポーズ',feeEach:5000000,fields:[field('hidden','mode','new'),{type:'select',name:'tg',size:null,options:[{value:100,label:'甲店'}]},field('submit',null,'誓います')]}]};
 renderSourceHouse(p,sourceHouseModel(v));assert.ok(flat(p).some(x=>x.textContent==='每人費用：5000000'));assert.ok(flat(p).find(x=>x.tag==='select').disabled);
 const detail={...base(),view:'detail',house:{no:8,status:'共用倉庫',couple:['甲','乙'],member:true,money:10,moneyLimit:20000000,moneyLabel:'10元',moneyLimitLabel:'20,000,000元',slots:[{slot:0,itemId:1,count:2,name:'藥草',scale:'份',limit:500}]},forms:[{action:'action.cgi',route:'bride',title:'保管',requiresMember:true,fields:[field('hidden','mode','plus'),{type:'select',name:'it',size:1,options:[{value:-1,label:'資金'}]},field('text','num',null,5),field('submit',null,'保管する')]}]};
 renderSourceHouse(p,sourceHouseModel(detail));const all=flat(p);assert.ok(all.some(x=>x.textContent==='共有資金：10元／20,000,000元'));assert.ok(all.some(x=>x.textContent==='倉位 1：藥草 2份／500'));assert.ok(all.filter(x=>['button','select','input'].includes(x.tag)).every(x=>x.disabled));assert.ok(!all.some(x=>x.tag==='form'));
 detail.house.member=false;assert.equal(sourceHouseModel(detail),null);
});
test('F43 invalid projection and wrong links fail closed; hometown church route requires source view',()=>{
 assert.equal(sourceHouseModel({...base(),committable:true}),null);const v={...base(),rows:[row(2,3,{route:'bride',no:4})]};assert.equal(sourceHouseModel(v),null);
 assert.ok(html.includes('id="church-tab" disabled'));assert.ok(app.includes("sourceHouseModel(s?.houseView)?.view==='church'"));assert.ok(app.includes('syncSourceHouse(s);'));
});
