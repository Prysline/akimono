import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewExchangeViews,projectStreetBoardView,projectGuildBoardView,projectWisView} from '../src/original-r4-exchange-views.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources={board:{guildView:read('pinned-gd-bbs.cgi'),guildEdit:read('pinned-inc-gd-bbs.cgi'),street:read('pinned-treebbs.cgi'),streetConfig:read('pinned-inc-treebbs.cgi'),streetEdit:read('pinned-inc-treebbs-edit.cgi'),streetView:read('pinned-inc-treebbs-view.cgi'),decoder:read('pinned-inc-dec.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi')},wis:{wis:read('pinned-wis.cgi'),menu:read('../../../custom/inc-menu.cgi'),query:read('inc-func.cgi')},list:read('pinned-inc-treebbs-list.cgi'),all:read('pinned-inc-treebbs-all.cgi'),page:read('pinned-street-shop-page.cgi'),time:read('pinned-time.cgi')};
const review=reviewExchangeViews(sources),actor={id:100,guild:'alpha',shopname:'甲店',name:'甲'},nowSeconds=1000000,townTitle='標準街';
const row=(no,reno,lx,sub,msg,tm,oya,category)=>[no,reno,lx,sub,townTitle,'甲店',msg,tm,'private-host',oya,category,0,''].join('<>')+'\n';
const boardBytes='20<>private-address<>1000000<>\n'+row(20,'no',0,'題目','&lt;tag&gt;<br>https://example.com/a?x=1&amp;y=2',nowSeconds,20,2)+row(19,20,1,'Re: 題目','答',nowSeconds-86400,20,3)+row(18,19,2,'Re^2: 題目','深',nowSeconds-1,20,9)+Array.from({length:11},(_,i)=>row(17-i,'no',0,i===0?'A'.repeat(45):'主題'+i,'內容',nowSeconds-100000,17-i,8)).join('');
const base={view:'street',mode:'list',page:0,list:'',actor,townTitle,boardBytes,nowSeconds,tzSeconds:32400};
const oracle=input=>JSON.parse(execFileSync('perl',[fileURLToPath(new URL('original-r4-exchange-views-probe.pl',cwd))],{input:JSON.stringify(input),encoding:'utf8'}));
const htmlDecode=s=>s.replace(/&(amp|lt|gt|quot);/g,(_,k)=>({amp:'&',lt:'<',gt:'>',quot:'"'}[k]));
function fields(html){return [...html.matchAll(/<form\b[^>]*>(.*?)<\/form>/gis)].map(f=>[...f[1].matchAll(/<input\b([^>]*)>|<select\b([^>]*)>(.*?)<\/select>|<textarea\b([^>]*)>(.*?)<\/textarea>/gis)].map(m=>{
 const a=Object.fromEntries([...(m[1]??m[2]??m[4]).matchAll(/(\w+)=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map(a=>[a[1].toLowerCase(),a[2]??a[3]??a[4]]));
 if(m[2]!==undefined)return {type:'select',name:a.name,options:[...m[3].matchAll(/<option value="?(-?\d+)"?>([^<]*)/gi)].map(o=>({value:Number(o[1]),label:o[2].trimEnd()}))};
 if(m[4]!==undefined)return {type:'textarea',name:a.name,value:m[5],rows:Number(a.rows),cols:Number(a.cols),wrap:a.wrap};
 return {type:a.type.toLowerCase(),name:a.name??null,value:a.value===undefined?null:htmlDecode(a.value),size:a.size?Number(a.size):null};
}));}
function street(patch={}){const input={...base,...patch},before=JSON.stringify(input),got=projectStreetBoardView({...input,review}),want=oracle(input);
 assert.equal(got.reason,want.reason);assert.deepEqual(got.forms.map(f=>f.fields),fields(want.html));
 if(got.mode==='list'||got.mode==='msgview'){const links=[...want.html.matchAll(/href="action\.cgi\?key=treebbs&(?:fixture&no=(\d+)|no=(\d+)&fixture)&reno=([^&]+)&oya=(\d+)&mode=msgview&page=(\d+)"/g)].map(m=>Number(m[1]??m[2]));assert.deepEqual(got.rows.map(r=>r.no),links);}
 if(got.mode==='allread')assert.deepEqual(got.articles.map(r=>r.no),[...want.html.matchAll(/<table width=500 id="(\d+)"/g)].map(m=>Number(m[1])));
 for(const r of got.rows){assert.ok(htmlDecode(want.html).includes(r.subject));assert.ok(want.html.includes(r.name));}
 for(const a of got.articles){assert.ok(htmlDecode(want.html).includes(a.subject));assert.ok(want.html.includes(a.timeLabel));for(const t of a.body)if(t.type==='link')assert.ok(htmlDecode(want.html).includes("href='"+t.url+"'"));}
 assert.equal(JSON.stringify(input),before);assert.ok(!JSON.stringify(got).includes('private-host'));assert.ok(!JSON.stringify(got).includes('private-address'));return got;}
test('tree list pages count roots not replies, source cut and new mark boundary',()=>{
 const v=street();assert.equal(v.topicCount,12);assert.equal(v.rows.length,12);assert.equal(v.rows[1].new,false);assert.equal(v.rows[2].depth,2);assert.equal(v.rows[3].subject.length,39);
 assert.equal(street({page:10}).rows.length,2);street({page:20});street({boardBytes:''});
});
test('tree article, related hierarchy, full thread, original reply forms and safe tokens',()=>{
 const v=street({mode:'msgview',no:20,oya:20});assert.equal(v.rows.length,3);assert.deepEqual(v.articles[0].body,[{type:'text',text:'<tag>'},{type:'break'},{type:'link',text:'https://example.com/a?x=1&y=2',url:'https://example.com/a?x=1&y=2'}]);
 assert.equal(street({mode:'msgview',no:19,oya:20}).forms[0].fields[7].value,'Re^2: 題目');
 assert.equal(street({mode:'msgview',no:18,oya:20}).forms[0].fields[7].value,'Re^3: 題目');
 assert.equal(street({mode:'allread',no:20}).articles.length,3);street({mode:'formview'});
 assert.equal(projectStreetBoardView({...base,review,mode:'msgview',no:999,oya:20}).reason,'article unavailable');
});
test('guild original ten row pages, clamp, administrator label and form',()=>{
 const boardBytes=Array.from({length:13},(_,i)=>[nowSeconds-i,3,townTitle,i===0?0:100,i===0?'管理':'&lt;話&gt;\t甲店\t甲',13-i].join(',')+'\n').join('');
 const input={...base,view:'guild',definition:{code:'alpha',name:'公會'},boardBytes};
 for(const page of [-1,0,1,99]){const got=projectGuildBoardView({...input,review,page}),want=oracle({...input,page});assert.deepEqual(got.rows.map(r=>r.no),[...want.html.matchAll(/<b>No\.(\d+)<\/b>/g)].map(m=>Number(m[1])));assert.deepEqual(got.forms.map(f=>f.fields),fields(want.html));for(const r of got.rows){assert.ok(htmlDecode(want.html).includes(r.message));assert.ok(want.html.includes(r.shopname));assert.ok(want.html.includes(r.timeLabel));}for(const x of got.pages.filter(x=>!x.disabled))assert.ok(want.html.includes('lpg='+x.page+'"'));}
 const empty={...input,boardBytes:''};assert.equal(projectGuildBoardView({...empty,review}).rows.length,0);
 const denied={...input,actor:{...actor,guild:''}};assert.equal(projectGuildBoardView({...denied,review}).reason,oracle(denied).reason);
});
test('wis original local target order and source form warning',()=>{
 const input={...base,view:'wis',shops:[{id:101,status:1,shopname:'乙店'},{id:100,status:1,shopname:'甲店'}]};
 const got=projectWisView({...input,review}),want=oracle(input);assert.deepEqual(got.forms.map(f=>f.fields),fields(want.html));for(const m of got.messages)assert.ok(want.html.includes(m));assert.equal(got.forms[0].maxCharacters,72);
 assert.throws(()=>reviewExchangeViews({...sources,list:sources.list+' '}),/source drift/);assert.throws(()=>projectWisView({...input,review:{}}),/trusted/);
});
