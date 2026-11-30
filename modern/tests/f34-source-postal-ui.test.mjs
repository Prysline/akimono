import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../local-ui/app.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../local-ui/index.html',import.meta.url),'utf8');
const logic=app.slice(app.indexOf('function sourcePostalModel('),app.indexOf('function syncSourcePostal('));
const {sourcePostalModel,renderSourcePostal}=new Function('document',logic+';return {sourcePostalModel,renderSourcePostal};')({createElement:tag=>node(tag)});
function node(tag){return {tag,children:[],append(...n){this.children.push(...n)},replaceChildren(){this.children=[]},setAttribute(k,v){this[k]=v}};}
const flat=n=>[n,...n.children.flatMap(flat)];
const base=()=>({committable:false,view:'inbox',forms:[],rows:[],reason:null,links:[{route:'letter'},{route:'letter',old:'list'},{route:'letter',form:'make'}],remaining:4,capacity:5,retentionSeconds:172800});
const field=(type,name,value=null,size=null)=>({type,name,value,size});
const form=fields=>({action:'action.cgi',route:'letter',fields});
const inbox=()=>({...base(),count:1,unread:1,readCommand:{kind:'read'},sharedDeletionWarning:null,
 rows:[{no:8,unread:true,status:'未読',timeLabel:'11/30 12:00',peer:{street:'st',id:101,name:'<店主>',townLabel:'標準街'},title:'<script>',msg:'<b>原文</b>',reply:{route:'letter',form:'make',selection:{st:101}}}],
 forms:[form([field('hidden','mode','delete'),field('checkbox','del_8','1'),field('submit',null,'選択した手紙を削除')])]});
test('F34 inbox retains inline source text and row order with disabled actions',()=>{
 const model=sourcePostalModel(inbox());assert.ok(model);
 const host=node('div');renderSourcePostal(host,model);const all=flat(host);
 assert.ok(all.some(n=>n.textContent==='「<script>」'));assert.ok(all.some(n=>n.textContent==='<b>原文</b>'));
 assert.ok(all.some(n=>n.name==='del_8'&&n.disabled));
 assert.ok(all.filter(n=>n.tag==='button').every(n=>n.disabled));
 assert.ok(!all.some(n=>n.tag==='form'||n.tag==='script'));
});
test('F34 source compose and confirmation preserve field names and never submit',()=>{
 const v={...base(),view:'compose',recipientColumns:1,forms:[form([
 {type:'select',name:'st',size:null,column:0,townLabel:'標準街',options:[{value:-1,label:'宛先選択',selected:false},{value:101,label:'店主',selected:true}]},
 field('text','title','題',40),field('text','msg','本文',60),field('hidden','form','check'),field('submit',null,'送信確認')])]};
 const h=node('div');renderSourcePostal(h,sourcePostalModel(v));const all=flat(h);
 assert.ok(all.some(n=>n.name==='title'&&n.size===40&&n.disabled));
 assert.ok(all.some(n=>n.name==='msg'&&n.size===60&&n.disabled));
 assert.ok(all.some(n=>n.name==='st'&&n.disabled&&n.children[1].selected));
 const c={...base(),view:'confirm',preview:{recipient:{street:'st',id:101,name:'店主',townLabel:'標準街'},title:'題',msg:'本文'},forms:[form([field('hidden','form','make'),field('submit','ok','送信'),field('submit','ng','再編集')])]};
 renderSourcePostal(h,sourcePostalModel(c));assert.ok(flat(h).some(n=>n.textContent==='內容：本文'));
 assert.ok(flat(h).filter(n=>n.tag==='button').every(n=>n.disabled));
});
test('F34 malformed projection and arbitrary form action are rejected',()=>{
 assert.equal(sourcePostalModel(null),null);
 const v=inbox();v.forms[0].action='https://example.com';assert.equal(sourcePostalModel(v),null);
 const b=inbox();b.forms[0].fields[1].name='del_9';assert.equal(sourcePostalModel(b),null);
 const c=inbox();c.readCommand=null;assert.equal(sourcePostalModel(c),null);
 assert.match(html,/id="postal-tab" disabled/);assert.match(app,/syncSourcePostal\(s\);/);
});
