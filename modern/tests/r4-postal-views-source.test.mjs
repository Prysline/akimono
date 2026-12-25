import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewPostalViews,projectPostalView} from '../src/original-r4-postal-views.mjs';
import {projectLetterBox} from '../src/original-r4-letter-box.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const read=p=>readFileSync(new URL(p,cwd),'utf8');
const review=reviewPostalViews({wrapper:read('pinned-letter.cgi'),edit:read('pinned-inc-letter-edit.cgi'),form:read('pinned-inc-letter-form.cgi'),view:read('pinned-inc-letter.cgi'),helper:read('pinned-plug-letter.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),time:read('pinned-time.cgi')});
const directory=[{code:'street',label:'街A',shops:[{id:100,name:'甲店'},{id:102,name:'丙店'}]},{code:'other',label:'街B',shops:[{id:101,name:'乙店'}]}];
const row=(no,time,fromt,fromid,tot,toid,title,msg,mode)=>[no,time,fromt,fromid,tot,toid,title,msg,mode,'店'].join(',')+'\n';
const nowSeconds=1000000,actor={id:100,shopname:'甲店'};
const letterBytes=row(8,nowSeconds,'other',1,'street',100,'通知','包裹',1)+row(7,nowSeconds-172800,'other',101,'street',100,'邊界','內容',1)+row(6,nowSeconds-172801,'other',101,'street',100,'過期','不顯示',1)+row(5,nowSeconds,'street',100,'other',101,'寄件','已讀',0)+row(4,nowSeconds,'other',999,'street',102,'別人','不得顯示',1);
const base={view:'inbox',letterBytes,nowSeconds,street:'street',actor,directory,tzSeconds:32400,selection:{},title:'',msg:''};
const oracle=input=>JSON.parse(execFileSync('perl',[fileURLToPath(new URL('original-r4-postal-views-probe.pl',cwd))],{cwd,input:JSON.stringify(input),encoding:'utf8'}));
function forms(html){return [...html.matchAll(/<form\b[^>]*>(.*?)<\/form>/gis)].map(f=>[...f[1].matchAll(/<input\b([^>]*)>|<select\b([^>]*)>(.*?)<\/select>/gis)].map(m=>{
 const a=Object.fromEntries([...(m[1]??m[2]).matchAll(/(\w+)=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map(a=>[a[1].toLowerCase(),a[2]??a[3]??a[4]]));
 if(m[2]!==undefined)return {type:'select',name:a.name,size:null,options:[...m[3].matchAll(/<option value="([^"]*)"( SELECTED)?>([^<]*)/gi)].map(o=>({value:Number(o[1]),label:o[3].trimEnd(),selected:!!o[2]}))};
 return {type:a.type.toLowerCase(),name:a.name??null,value:a.value??null,size:a.size?Number(a.size):null};
}));}
function compare(patch={}){
 const input={...base,...patch},before=JSON.stringify(input),got=projectPostalView({...input,review}),want=oracle(input);
 assert.deepEqual(got.forms.map(f=>f.fields.map(({column,townLabel,...x})=>x)),forms(want.html));
 if(got.reason)assert.ok(want.html.includes(got.reason),got.reason);
 for(const r of got.rows){for(const label of [r.status,r.timeLabel,r.peer.name,r.peer.townLabel,r.title,r.msg])assert.ok(want.html.includes(label),label);}
 assert.equal(JSON.stringify(input),before);return {got,want};
}
test('postal incoming source order, retention boundary and read side effect reuse',()=>{
 const {got,want}=compare();assert.deepEqual(got.rows.map(r=>r.no),[8,7]);assert.equal(got.unread,2);assert.equal(want.writeRequired,true);
 assert.equal(got.rows[0].peer.name,'(宅配便のお知らせ)');
 assert.ok(!want.html.includes('不得顯示'));assert.ok(!want.html.includes('不顯示'));
 const read=projectLetterBox({reviewed:review.transactionReview,letterBytes,nowSeconds,street:'street',actor,command:got.readCommand});
 assert.equal(read.writeRequired,true);assert.ok(!read.letterBytes.includes('包裹'));assert.ok(read.letterBytes.includes('邊界'));
});
test('postal sent list, shared delete form and empty boxes',()=>{
 const {got,want}=compare({view:'sent'});assert.deepEqual(got.rows.map(r=>r.no),[5]);assert.equal(got.unread,0);assert.equal(got.readCommand,null);assert.equal(want.writeRequired,false);assert.ok(want.html.includes(got.sharedDeletionWarning));
 compare({letterBytes:''});compare({view:'sent',letterBytes:''});
});
test('postal compose, original last selected town, confirmation and error return',()=>{
 compare({view:'compose',selection:{other:101},title:'題',msg:'信'});
 const {got}=compare({view:'confirm',selection:{street:102,other:101},msg:'內容'});
 assert.deepEqual(got.preview.recipient,{street:'other',id:101,name:'乙店',townLabel:'街B'});assert.equal(got.preview.title,'（無題）');
 compare({view:'confirm',msg:'內容'});compare({view:'confirm',selection:{other:101},msg:''});
 compare({view:'confirm',selection:{other:101},title:'字'.repeat(41),msg:'內容'});
 compare({view:'confirm',selection:{other:101},title:'題',msg:'字'.repeat(401)});
});
test('postal capacity, unknown recipient safety and review authority',()=>{
 const full=Array.from({length:5},(_,i)=>row(i+1,nowSeconds,'street',100,'other',101,'題','信',1)).join('');
 assert.equal(compare({view:'compose',letterBytes:full}).got.forms.length,0);
 assert.equal(projectPostalView({...base,review,view:'confirm',selection:{other:999},msg:'信'}).reason,'存在しない店舗です。');
 assert.throws(()=>projectPostalView({...base,review:{}}),/trusted/);
});
