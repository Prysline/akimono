import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const ui=readFileSync(new URL('../local-ui/account-entry.js',import.meta.url),'utf8');
const {createAccountEntryClient,allowsCommerceMutation}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
test('F51 frozen buy form preserves exact source options; malformed present form never falls back to custom entry',async()=>{
 const shop={id:100,shopName:'店',ownerName:'主',money:100000,time:1};
 const offer={itemId:9,name:'地圖',price:10000,marketStock:3,shelf:0,owned:0,canBuy:true};
 const form={source:'r4-frozen-buy-form.v1',available:true,reason:null,options:[{count:1,label:'1'},{count:3,label:'3（倉庫最多）'}]};
 let row=offer;
 const api=createAccountEntryClient(async()=>({status:200,json:async()=>({ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds:43201,ownerClock:{source:'r4-frozen-owner-clock.v1',remainingSeconds:43200,displaySeconds:43200,label:'12小時'},marketOffers:[row]})}));
 assert.equal((await api.commerce()).marketOffers[0].form,null);
 assert.equal((await api.commerce()).marketOffers[0].formInvalid,undefined);
 row={...offer,form};assert.deepEqual((await api.commerce()).marketOffers[0].form,form);
 row={...offer,form:{...form,available:false,reason:'倉庫已滿',options:[]}};
 assert.equal((await api.commerce()).marketOffers[0].form.available,false);
 for(const malformed of [null,{...form,source:'foreign'},{...form,options:[form.options[0],form.options[0]]},
   {...form,options:[{count:4,label:'4'}]},{...form,options:[...form.options].reverse()},{...form,available:false}]){
  row={...offer,form:malformed};
  const result=(await api.commerce()).marketOffers[0];assert.equal(result.form,null);assert.equal(result.formInvalid,true);
 }
});
test('F51 actual renderCommerce refuses malformed or denied form, keeps valid source presets and D94 custom-only',()=>{
 const start=ui.indexOf('function renderCommerce('),end=ui.indexOf('function tableRows(',start);
 assert.ok(start>=0&&end>start);
 const host={'account-refresh':{hidden:true}};const forms=[];
 const recovery=ui.match(/function requestAccountRecovery\(\)\{[^\n]+\}/)?.[0];assert.ok(recovery,'actual renderer recovery helper');
 const node=(tag,textContent='')=>({tag,textContent,children:[],attributes:{},setAttribute(k,v){this.attributes[k]=String(v)},append(...n){this.children.push(...n)},replaceChildren(){this.children=[]}});
 const render=new Function('$','element','commerceForm','api','allowsCommerceMutation','let approvedScene=false,accountUseSelection=null,accountMarketSelection=null,accountMarketReceipt=null,accountMarketDetails=new WeakMap(),recoveryNeeded=false;'+recovery+';'+ui.match(/^const moneyText=.+$/m)[0]+ui.slice(start,end)+';return renderCommerce')(
  id=>host[id]??(host[id]=node('div')),node,(_row,label,_submit,opts)=>forms.push({label,opts}),{},allowsCommerceMutation);
 const base={itemId:9,name:'地圖',price:10000,marketStock:3,shelf:0,owned:0,canBuy:true,form:null};
 const view=(o,capabilities)=>{const commerce={kind:'ok',revision:7,shop:{id:100},marketOffers:[o],useOffers:[],...(capabilities?{capabilities}:{})};render(commerce);return commerce;};
 view({...base,formInvalid:true});assert.equal(forms.length,0);assert.equal(host['account-refresh'].hidden,false,'malformed source form exposes recovery, never purchase');
 host['account-refresh'].hidden=true;
 view({...base,form:{available:false,reason:'倉庫已滿',options:[]}});assert.equal(forms.length,0);assert.equal(host['account-refresh'].hidden,true,'ordinary source denial does not expose recovery');
 const custom=view(base);assert.deepEqual(forms.pop().opts,{options:[],commerce:custom,action:'buy'});
 assert.equal(host['account-market-rows'].children[0].children[0].attributes['data-account-item-id'],'9');
 const options=[{count:1,label:'1'},{count:3,label:'3（倉庫最多）'}];
 const preset=view({...base,form:{available:true,reason:null,options}});assert.deepEqual(forms.pop().opts,{options,commerce:preset,action:'buy'});
 view(base,{buyMutationReviewed:false,showcaseMutationReviewed:true});assert.equal(forms.length,0,'unreviewed multi buy cannot render form');
 const reviewed=view(base,{buyMutationReviewed:true});assert.deepEqual(forms.pop().opts,{options:[],commerce:reviewed,action:'buy'});
});
