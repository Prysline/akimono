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

// Exact public wire from F106 native job 144566997288 (checkout 0c85980d099482634beaaca8148fd465e38ac06f).
const f106RegisteredTop=()=>({"ok":true,"code":"NEWS_RANKING","revision":2,"guest":true,"kind":"top","ranking":{"source":"r4-frozen-top-ranking.v1","mobile":false,"guest":true,"title":"排名前5的店舖","pageRows":5,"total":1,"page":0,"pageMax":0,"start":0,"end":0,"pagePrev":-1,"pageNext":0,"pageNumbers":[],"headings":["點數","店長","職業","店名　人氣","本期銷售","資金","熟練","商品 【創業時間】 評論"],"mobileLabels":{},"detailLink":{"kind":"news-ranking","t":4},"rows":[{"shopId":100,"rankPosition":1,"rankChange":{"previousRank":null,"delta":null,"text":"(新)"},"point":5010,"ownerName":"f56owner","shopName":"f56 source shop","icon":"3","job":{"code":"","name":"自由業"},"guild":null,"popularity":{"kind":"rank","text":"50%","percent":50,"bar":{"filled":50,"empty":50}},"salesToday":0,"salesTodayText":"\\0","wealth":{"kind":"ceiling","ceiling":100000,"text":"10萬円以下"},"experiencePercent":0,"showcase":[],"specialtyTypeId":null,"specialtyTypeName":null,"representative":null,"foundedText":"0小時","comment":"","wins":null,"shopLink":null}]},"ownerInfo":null});
test('F115 actual F106 nonempty public TOP row decodes with mobile only on the envelope',async()=>{
 const wire=f106RegisteredTop();
 const api=createAccountEntryClient(async(path,opts)=>{assert.equal(path,'/api/account/news-top/public');assert.equal(opts.method,'GET');return {status:200,json:async()=>wire};});
 const v=await api.newsRanking({guest:true,kind:'top'});
 assert.equal(v.kind,'ok');assert.equal(v.revision,2);assert.equal(v.ownerInfo,null);assert.deepEqual(v.ranking,wire.ranking);
 assert.equal(Object.hasOwn(v.ranking.rows[0],'mobile'),false);
});
test('F115 nonempty TOP keeps strict row/envelope, public ACL and asset/shape rejection',async()=>{
 for(const mutate of [v=>v.ranking.rows[0].mobile=false,v=>v.ranking.mobile=true,v=>v.ranking.rows[0].secret='pw',v=>v.ranking.rows[0].shopLink={kind:'shop-b',shopId:100},v=>v.ownerInfo={},v=>v.ranking.rows[0].icon='../x',v=>delete v.ranking.rows[0].point,v=>v.ranking.rows[0].popularity.bar.filled=49]){
  const wire=f106RegisteredTop();mutate(wire);const api=createAccountEntryClient(async()=>({status:200,json:async()=>wire}));
  assert.deepEqual(await api.newsRanking({guest:true,kind:'top'}),{kind:'unknown'});
 }
});
