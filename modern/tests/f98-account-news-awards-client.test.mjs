import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const src=await readFile(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const rules=[['most-wins','rankingcount','count'],['top-tax','taxyesterday','money'],['richest','money','money'],['poorest','money','money'],['highest-maintenance','costyesterday','money'],['most-garbage','trush','clean'],['most-popular','rank','rank'],['least-popular','rank','rank']];
const dto=(guest=false)=>({ok:true,code:'NEWS_AWARDS',revision:5,guest,awards:{source:'r4-frozen-news-awards.v1',title:'入賞',mobile:false,rows:rules.map(([key,metric,kind])=>({key,metric,label:key,metricLabel:metric,shopId:100,ownerName:'owner',shopName:'shop',icon:'3',comment:'<script>literal</script>',value:0,display:kind==='rank'||kind==='clean'?{kind,text:'0',percent:0,bar:{filled:0,empty:100}}:{kind,text:'0'}}))}});
test('F98 awards client accepts exact public and owner DTO and empty street',async()=>{
 for(const guest of [false,true]){
  const wire=dto(guest);let calls=0;
  const api=createAccountEntryClient(async(path,options)=>{calls++;assert.equal(path,'/api/account/news-awards'+(guest?'/public':''));assert.equal(options.method,'GET');assert.equal(options.credentials,'same-origin');return {status:200,json:async()=>wire};});
  const view=await api.newsAwards({guest});assert.equal(view.kind,'ok');assert.equal(view.revision,5);assert.equal(view.rows.length,8);assert.equal(view.rows[0].comment,'<script>literal</script>');
  wire.awards.rows=[];assert.deepEqual((await api.newsAwards({guest})).rows,[]);assert.equal(calls,2);
 }
});
test('F98 awards client rejects foreign shape, private data, unsafe asset key, invalid bars and non-GET success',async()=>{
 for(const mutate of [v=>v.guest=true,v=>v.awards.rows.pop(),v=>v.awards.rows[0].password='secret',v=>v.awards.rows[0].icon='../x',v=>v.awards.rows[6].display.bar.filled=9,v=>v.awards.rows[0].key='other',v=>v.awards.rows[0].value=NaN]){
  const wire=dto();mutate(wire);const api=createAccountEntryClient(async()=>({status:200,json:async()=>wire}));assert.deepEqual(await api.newsAwards(),{kind:'unknown'});
 }
 const api=createAccountEntryClient(async()=>({status:404,json:async()=>dto()}));assert.deepEqual(await api.newsAwards(),{kind:'unknown'});
});
