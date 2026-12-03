import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const src=await readFile(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const dto=()=>({ok:true,code:'NEWS_RANKING',revision:1,guest:true,kind:'ranking',ownerInfo:null,ranking:{source:'r4-frozen-news-ranking.v1',mobile:false,guest:true,title:'順位',pageRows:10,total:0,page:0,pageMax:0,start:0,end:-1,pagePrev:-1,pageNext:0,pageNumbers:[],headings:Array(8).fill('欄'),mobileLabels:{},detailLink:null,rows:[]}});
test('F103 ranking client validates empty street and raw public GET',async()=>{
 const api=createAccountEntryClient(async(path,opts)=>{assert.equal(path,'/api/account/news-ranking/public');assert.equal(opts.method,'GET');return {status:200,json:async()=>dto()};});
 const v=await api.newsRanking({guest:true});assert.equal(v.kind,'ok');assert.equal(v.revision,1);assert.deepEqual(v.ranking.rows,[]);
});
test('F103 ranking client rejects private field, extra DTO, wrong source and invalid page',async()=>{
 for(const mutate of [v=>v.ownerInfo={},v=>v.ranking.secret='pw',v=>v.ranking.source='other',v=>v.ranking.page=1]){
  const wire=dto();mutate(wire);const api=createAccountEntryClient(async()=>({status:200,json:async()=>wire}));
  assert.deepEqual(await api.newsRanking({guest:true}),{kind:'unknown'});
 }
 const api=createAccountEntryClient(async()=>{throw Error('must not call');});
 assert.deepEqual(await api.newsRanking({guest:true,kind:'top',page:1}),{kind:'unknown'});
});
