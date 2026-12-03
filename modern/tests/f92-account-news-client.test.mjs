import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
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
