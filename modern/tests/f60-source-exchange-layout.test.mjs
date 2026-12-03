import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../local-ui/app.js',import.meta.url),'utf8');
const node=tag=>({tag,children:[],textContent:'',append(...n){this.children.push(...n)},replaceChildren(){this.children=[]}});
const flat=n=>[n,...n.children.flatMap(flat)];
const logic=app.slice(app.indexOf('function renderSourceExchange('),app.indexOf('function syncSourceExchange('));
const render=new Function('document','mountSourceRaster',logic+';return renderSourceExchange')({createElement:node},(p,path)=>{const n=node('img');n.src=path;p.append(n);return n});
const r={no:20,depth:0,subject:'主題',name:'店',town:'街',timeLabel:'日期',categoryLabel:'質問',new:true,admin:true,threadLink:true};
test('F60 tree list displays six original columns, numbers, hierarchy and bottom-only page controls',()=>{
 const p=node('div');render(p,{kind:'street',mode:'list',reason:null,rows:[r,{...r,no:19,depth:2,threadLink:false,admin:false}],articles:[],forms:[{fields:[{type:'submit',value:'次ページ'}]}],pages:[{label:'1',selected:true},{label:'2',selected:false}]});
 const a=flat(p),table=p.children.find(n=>n.tag==='table');assert.deepEqual(table.children[0].children.map(n=>n.textContent),['No.','標題','姓名','街道','日期','分類']);
 assert.equal(table.children[1].children[0].tag,'th');assert.equal(table.children[1].children[0].textContent,'20');assert.ok(a.some(n=>n.textContent==='│　└◇'));
 assert.equal(a.filter(n=>n.tag==='nav').length,2);assert.ok(p.children.at(-1).children.some(n=>n.tag==='strong'&&n.textContent==='[1]'));
});
test('F60 source selected reply follows article; allread uses only local existing article anchors',()=>{
 const p=node('div'),article={...r,body:[{type:'text',text:'內文'}]};
 render(p,{kind:'street',mode:'msgview',reason:null,rows:[{...r,selected:true}],articles:[article],forms:[],pages:[]});
 assert.ok(p.children.findIndex(n=>n.tag==='article')<p.children.findIndex(n=>n.tag==='div'));
 assert.ok(flat(p).some(n=>n.tag==='strong'&&n.textContent==='No.20'));
 render(p,{kind:'street',mode:'allread',reason:null,rows:[r],articles:[article],forms:[],pages:[]});
 assert.equal(flat(p).find(n=>n.tag==='a').href,'#source-board-article-20');assert.equal(p.children.at(-1).id,'source-board-article-20');
});
test('F60 guild posting controls precede both source page controls and message list',()=>{
 const p=node('div');render(p,{kind:'guild',reason:null,guildName:'G',error:null,forms:[{fields:[{type:'text',name:'msg',value:'draft',size:50},{type:'submit',value:'書込'}],maxCharacters:180}],pages:[{label:'[1]',selected:true}],rows:[{no:4,icon:3,town:'街',shopname:'店',name:'主',timeLabel:'日期',message:'留言'}]});
 assert.deepEqual(p.children.map(n=>n.tag),['div','section','nav','article','nav']);
 assert.ok(flat(p).some(n=>n.src==='image/kao/kaoguild.png'));
 assert.ok(flat(p).some(n=>n.textContent==='No.4 店（街） -日期'));
});
