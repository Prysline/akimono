import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewOriginalUseResult,describeOriginalUseResult} from '../src/original-r4-use-result.mjs';
import {parseDsl} from '../src/parse-dsl.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8'),f=p=>read('./original-perl/'+p);
const sources={submitSource:f('core-item-submit.cgi'),useSource:f('use.cgi'),itemDsl:read('../../custom/inc-item-data.cgi'),compilerSource:f('inc-makeitem.cgi'),calcSource:f('calc.cgi'),readSource:f('inc-func.cgi'),localeSource:f('core-news-zh_TW.po')};
const reviewed=reviewOriginalUseResult(sources);
const b=parseDsl(sources.itemDsl,'custom/inc-item-data.cgi').blocks,field=(b,k)=>b.fields[k]?.at(-1)?.value;
const defaultScale=field(b.find(x=>x.kind==='DEFINE'),'scale'),items=Array(80).fill(null),uses=new Map();
for(const item of b.filter(x=>x.kind==='ITEM')){
 const id=Number(field(item,'no')),scale=field(item,'scale')??defaultScale;
 items[id]={name:field(item,'name'),scale};
 let useScale=scale;for(const [i,u] of b.filter(x=>x.kind==='USE'&&x.ownerItemLine===item.startLine).entries()){
  useScale=field(u,'scale')??useScale;uses.set(id+':'+i,useScale);
 }
}
const labels={};for(const key of ['結果','実行できませんでした','費用','時間#A','入手','消費','残%1','これ以上持てないので%1を%2%3破棄しました','秒','分','時間','日']){
 const m='msgid '+JSON.stringify(key)+'\nmsgstr ',i=sources.localeSource.indexOf(m);
 if(i>=0)labels[key]=JSON.parse(sources.localeSource.slice(i+m.length).split('\n')[0]);
}
const extract=(s,n)=>{const i=s.indexOf('sub '+n+'\n{'),j=s.indexOf('\n}',i);assert.ok(i>=0&&j>i,n);return s.slice(i,j+2)};
const start=sources.submitSource.indexOf('my $count=$USE->{result}->{count};'),end=sources.submitSource.indexOf('\n\tRenewLog();',start);assert.ok(start>=0&&end>start);
const perl=[
 'use utf8;use JSON::PP;no strict;no warnings;local $/;my $in=decode_json(<STDIN>);',
 'sub l{my($s,@args)=@_;$s=$in->{labels}{$s}//$s;$s=~s/%([1-9])/$args[$1-1]/ge if @args;return $s;}',
 extract(sources.readSource,'GetMoneyString'),extract(sources.readSource,'Get02D'),extract(sources.readSource,'GetTime2HMS'),extract(sources.calcSource,'GetItemUseTime'),
 '@term=(chr(92),"");@ITEM=@{$in->{items}};$DT=$in->{shop};$USE=$in->{use};$disp="";',
 'eval $in->{handler};die $@ if $@;print encode_json($disp);'
].join('\n');
function original(receipt,shop){
 const trashmsg=receipt.discarded.map(([id,n])=>labels['これ以上持てないので%1を%2%3破棄しました'].replace(/%([123])/g,(_,i)=>[items[id].name,n,items[id].scale][Number(i)-1]));
 const result={count:receipt.effectiveCount,function_return:receipt.originalFunctionReturn,addmsg:receipt.originalAddMsg,additem:receipt.originalAddItem,usemsg:receipt.originalUseMsg,useitem:receipt.originalUseItem,trashmsg,message:{resultok:receipt.originalResultOk,resultng:receipt.originalResultNg},expold:0};
 return JSON.parse(execFileSync('perl',['-e',perl],{encoding:'utf8',input:JSON.stringify({items,labels,shop,use:{itemno:receipt.itemId,scale:uses.get(receipt.itemId+':'+receipt.useId),money:receipt.effectiveCount?receipt.moneySpent/receipt.effectiveCount:0,time:receipt.useTimeSeconds,exptime:receipt.useTimeSeconds,result},handler:sources.submitSource.slice(start,end)})}));
}
test('A50 original item-s result preserves ordered messages, overflow and final remaining stock',()=>{
 const shop={id:101,status:1,item:Array(79).fill(0),exp:{'79':500},pass:'PRIVATE'};shop.item[8]=100;shop.item[78]=2;
 const base={action:'use-item',shopId:101,itemId:79,useId:0,effectiveCount:2,moneySpent:123456,useTimeSeconds:1800,timeSpentSeconds:3600,originalFunctionReturn:'回呼',originalAddMsg:['產出',null],originalResultOk:'成功',originalResultNg:'失敗',originalUseMsg:['材料'],originalUseItem:[[79,2]],originalAddItem:[[9,0],[9,1]],discarded:[[9,2]]};
 const cases=[base,{...base,originalAddItem:[],originalAddMsg:[],discarded:[],moneySpent:0},{...base,effectiveCount:0}];
 for(const receipt of cases){
  const before=structuredClone({receipt,shop}),view=describeOriginalUseResult({reviewed,receipt,shop});
  const expected='<BIG>●'+view.title+'</BIG><br><br>'+view.lines.map(l=>l.text+(view.performed?(l.kind==='time'?'<BR><BR>':'<BR>'):'')).join('');
  const actual=original(receipt,shop);
  assert.equal(expected,actual);
  assert.ok(!actual.includes('剩下%1'));
  if(receipt===base){assert.ok(actual.includes('剩下100'));assert.ok(actual.includes('剩下2'));}
  assert.deepEqual({receipt,shop},before);assert.ok(!JSON.stringify(view).includes('PRIVATE'));
 }
 const emptyShop={...shop,item:Array(79).fill(0)},emptyView=describeOriginalUseResult({reviewed,receipt:base,shop:emptyShop});
 const emptyHtml=original(base,emptyShop);
 assert.equal('<BIG>●'+emptyView.title+'</BIG><br><br>'+emptyView.lines.map(l=>l.text+(l.kind==='time'?'<BR><BR>':'<BR>')).join(''),emptyHtml);
 assert.equal((emptyHtml.match(/剩下0/g)??[]).length,3);
 assert.throws(()=>describeOriginalUseResult({reviewed,receipt:base,shop:{...shop,id:102}}),/committed full-commerce/);
 assert.throws(()=>describeOriginalUseResult({reviewed,receipt:{...base,timeSpentSeconds:1},shop}),/committed full-commerce/);
 for(const key of Object.keys(sources))assert.throws(()=>reviewOriginalUseResult({...sources,[key]:sources[key]+'\n'}),/source drift/);
});
