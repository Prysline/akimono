import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../local-ui/account-entry-client.js',import.meta.url));
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+code.toString('base64'));
const f={page:0,tp:0,itn:0,senditem:0};
const dto=()=>({ok:true,code:'MARKET_SURVEY',guest:true,revision:4,filters:{...f},survey:{source:'r4-frozen-market-survey.v1',title:'商店街：顯示市場價格',mobile:false,pageRows:25,total:1,page:0,pageMax:0,start:0,end:0,pagePrev:-1,pageNext:0,pageNumbers:[],pageLink:{kind:'shop-c',t:3},headings:Array(7).fill('source'),types:Array.from({length:10},(_,i)=>({id:i+1,name:String(i)})),productSearch:{kind:'shop-a',label:'搜尋商品',tp:0,options:[{itemId:0,name:'無',selected:true},{itemId:79,name:'禮物卷',selected:false}]},shopSearch:{kind:'shop-b',label:'搜尋店名',options:[{shopId:null,name:'全部',selected:false},{shopId:100,name:'source shop',selected:false}]},surveyAction:{kind:'shop-c',label:'市場調查'},rows:[{itemId:79,name:'禮物卷',typeId:1,soldToday:0,soldYesterday:0,lowestPrice:10000,highestPrice:10000,marketPrice:10000,missingMarketPriceText:null,standardPrice:10000,supplyPoint:100,balance:{label:'平衡',percent:null},graph:{type:0,left:50,bar:0,right:50},graphDisplay:{text:'平衡 ',segments:[{kind:'image',asset:'t.gif',width:50,height:12},{kind:'text',text:' 平衡 '},{kind:'image',asset:'t.gif',width:50,height:12}]},itemLink:{kind:'shop-a',itn:79}}]}});
test('F89 strict market survey client keeps read only graph and rejects arbitrary source asset or private fields',async()=>{
 const read=v=>createAccountEntryClient(async(url,opts)=>{assert.equal(url,'/api/account/market-survey/public');assert.equal(opts.method,'GET');return {status:200,json:async()=>v};}).marketSurvey({guest:true});
 const v=await read(dto());assert.equal(v.kind,'ok');assert.equal(v.rows[0].marketPrice,10000);assert.equal(Object.hasOwn(v.rows[0],'itemLink'),false);
 for(const mutate of [v=>v.guest=false,v=>v.filters.page=1,v=>v.survey.rows[0].graphDisplay.segments[0].asset='../private',v=>v.survey.rows[0].owned=3,v=>v.survey.rows[0].itemLink.itn=1,v=>v.survey.pageMax=1]){const d=dto();mutate(d);assert.deepEqual(await read(d),{kind:'unknown'});}
 const empty=dto();empty.survey.rows=[];empty.survey.total=0;empty.survey.end=-1;empty.survey.productSearch.options.pop();assert.deepEqual((await read(empty)).rows,[]);
});
