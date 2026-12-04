import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const code=await readFile(new URL('../local-ui/account-entry-client.js',import.meta.url));
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+code.toString('base64'));
const dto=()=>({ok:true,code:'STREET_NEWS',revision:4,news:{source:'r4-frozen-street-news.v1',title:'●新聞：速報',guest:true,mobile:false,topic:false,pageRows:25,page:0,pageMax:0,pagePrev:-1,pageNext:0,total:1,pageNumbers:[],search:{mode:0,keyword:'禮物卷',target:'',targets:[{name:'',label:'全'}],modes:Array.from({length:4},(_,value)=>({value,label:String(value)})),submitLabel:'搜尋'},eventMessages:[],rows:[{timestamp:1,mode:0,private:false,message:'禮物卷',timeLabel:'01/01 09:00',kind:'normal',label:null,mobilePrefix:null}],emptyRow:null}});
test('F92 strict news client rejects private guest rows, raw wire and false revision search',async()=>{
 const read=v=>createAccountEntryClient(async(url,opts)=>{assert.equal(url,'/api/account/news/public?keyword='+encodeURIComponent('禮物卷'));assert.equal(opts.method,'GET');return {status:200,json:async()=>v};}).news({guest:true,filters:{keyword:'禮物卷'}});
 const v=await read(dto());assert.equal(v.kind,'ok');assert.equal(v.rows[0].message,'禮物卷');
 for(const mutate of [v=>v.news.rows[0].private=true,v=>v.news.rows[0].wire='private',v=>v.news.rows[0].id=100,v=>v.news.search.keyword='other',v=>v.news.pageMax=1,v=>v.news.mobile=true]){const d=dto();mutate(d);assert.deepEqual(await read(d),{kind:'unknown'});}
});

test('F95 literal apostrophe survives browser query canonicalization',async()=>{
 const d=dto();d.news.search.keyword="O'Reilly";d.news.total=0;d.news.emptyRow={...d.news.rows[0],timestamp:0,message:'無',timeLabel:'--/--'};d.news.rows=[];
 const v=await createAccountEntryClient(async(url,opts)=>{assert.equal(url,'/api/account/news/public?keyword=O%27Reilly');assert.equal(opts.method,'GET');return {status:200,json:async()=>d};}).news({guest:true,filters:{keyword:"O'Reilly"}});
 assert.equal(v.kind,'ok');assert.equal(v.search.keyword,"O'Reilly");
});

test('F118 frozen inline newspaper formatting is rendered only as inert DOM with strict literal fallback',async()=>{
 const source=await readFile(new URL('./original-perl/core-inc-html-log.cgi',import.meta.url));
 const locale=await readFile(new URL('./original-perl/core-news-zh_TW.po',import.meta.url));
 const blob=b=>createHash('sha1').update('blob '+b.length+'\\0').update(b).digest('hex');
 assert.equal(blob(source),'830196aa4a1b10f26934ec34675a239b19d822f8');
 assert.equal(blob(locale),'a512f6887cee214e66828769a382ad2b18bcd5b3');
 assert.ok(source.toString().includes('$message'));
 for(const marker of ['<BIG>','<small>','<SPAN>','<B>','<BR>'])assert.ok(source.toString().includes(marker));
 const original='確實收到<b>%1%2%3%4</b>了。';assert.ok(locale.toString().includes('msgstr '+JSON.stringify(original)));
 const ui=await readFile(new URL('../local-ui/account-entry.js',import.meta.url),'utf8');
 const start=ui.indexOf('function appendSourceNewsText('),end=ui.indexOf('async function showNews(',start);
 assert.ok(start>=0&&end>start);
 const make=(tag,value='')=>({tag,value,children:[],append(...nodes){for(const n of nodes)this.children.push(...(n.tag==='fragment'?n.children:[n]));}});
 const document={createDocumentFragment:()=>make('fragment'),createTextNode:value=>make('#text',value)};
 const render=new Function('document','element',ui.slice(start,end)+';return appendSourceNewsText;')(document,make);
 const actual=msg=>{const root=make('div');render(root,msg);return root.children;};
 const simplify=nodes=>nodes.map(n=>n.tag==='#text'?n.value:[n.tag,simplify(n.children)]);
 assert.deepEqual(simplify(actual(original.replace('%1%2%3%4','禮物卷'))),['確實收到',['strong',['禮物卷']],'了。']);
 assert.deepEqual(simplify(actual('<BIG>重要<SPAN><small>時間</small></SPAN></BIG><BR>續')), [['big',['重要',['span',[['small',['時間']]]]]],['br',[]],'續']);
 for(const text of ['<b onclick="alert(1)">壞</b>','<img src=x onerror=alert(1)>','<a href="javascript:alert(1)">連結</a>','<script>alert(1)</script>','<svg onload=alert(1)>','<style>body{display:none}</style>','<b><span>錯</b></span>','前<b>未閉','前</b>','<b>安全</b><unknown>後','&lt;img&gt;','a < b','<b>'.repeat(17)+'x'+'</b>'.repeat(17),'一般訊息']){
  assert.deepEqual(simplify(actual(text)),[text],text);
 }
 assert.doesNotMatch(ui.slice(start,end),/innerHTML|outerHTML|insertAdjacentHTML|DOMParser|setAttribute/);
 assert.match(ui,/appendSourceNewsText\(line,msg\)/);assert.match(ui,/appendSourceNewsText\(message,r\.message\)/);
});
