import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewOriginalWholesaleMarket,describeOriginalWholesaleMarket} from '../src/original-r4-wholesale-market.mjs';
import {reviewNormalCommerceItems} from '../src/reviewed-normal-commerce-items.mjs';
import {calculateSourceWholesalePrice,quoteCompiledWholesaleRule} from '../src/standard-street-market-buy-registry.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8'),f=p=>read('./original-perl/'+p);
const sources={marketListSource:f('core-shop-m.cgi'),wholeSource:f('whole.cgi'),pageSource:f('core-page.cgi'),compilerSource:f('inc-makeitem.cgi'),itemDsl:read('../../custom/inc-item-data.cgi'),configSource:read('../../_config.cgi'),localeSource:f('core-news-zh_TW.po'),imageSource:f('core-img.cgi'),showcaseSource:f('sc-s.cgi'),turnSource:f('inc-turn.cgi')};
const reviewed=reviewOriginalWholesaleMarket(sources),normalCommerce=reviewNormalCommerceItems(sources);
const extract=(s,n)=>{const i=s.indexOf('sub '+n+'\n{'),j=s.indexOf('\n}',i);assert.ok(i>=0&&j>i,n);return s.slice(i,j+2)};
const readSource=f('inc-func.cgi');
const perl=[
 'use utf8;use JSON::PP;no strict;no warnings;local $/;my $in=decode_json(<STDIN>);',
 'sub l{my($s,@args)=@_;$s=$in->{labels}{$s}//$s;$s=~s/%([12])/$args[$1-1]/ge if @args;return $s;}',
 'sub DataRead{} sub CheckUserPass{$DT=$in->{owner}//{}} sub RequireFile{} sub OutSkin{}',
 extract(readSource,'GetMoneyString'),extract(readSource,'GetTagA'),
 'for my $k(qw(whole page image)){eval $in->{$k};die $@ if $@;}',
 '@ITEM=@{$in->{items}};@ITEMTYPE=@{$in->{types}};@DTwholestore=@{$in->{stock}};$MAX_ITEM=79;',
 '$MOBILE=$in->{mobile};$GUEST_USER=!defined($in->{owner});$LIST_PAGE_ROWS=$MOBILE?5:25;$Q{pg}=$in->{pg};$Q{key}="shop-m";',
 '$IMAGE_URL="/original";$IMAGE_EXT=".gif";$USERPASSURL="TEST";@term=(chr(92),"");$TB="<table>";$TR="<ROW>";$TD="<cell>";$TRE="</ROW>";$TBE="</table>";$disp="";',
 'eval $in->{handler};die $@ if $@;print encode_json($disp);'
].join('\n');
const itemMeta=Array(80).fill(null);
reviewed.items.forEach((x,i)=>{const m=normalCommerce.items[x.id-1];itemMeta[x.id]={no:x.id,name:x.name,code:x.code,scale:x.scale,sort:i,type:m.type,price:m.price,pricebase:x.priceBase,pricehalf:x.priceHalf,existimage:0}});
const types=Array.from({length:11},(_,i)=>'type'+i);
function original({wholesale,owner,mobile,page}){
 return JSON.parse(execFileSync('perl',['-e',perl],{encoding:'utf8',input:JSON.stringify({stock:wholesale,owner,mobile,pg:page,items:itemMeta,types,labels:reviewed.labels,whole:sources.wholeSource,page:sources.pageSource,image:sources.imageSource,handler:sources.marketListSource})}));
}
test('A51 source wholesale guest/owner listing, order, price and 5/25 pages match shop-m handler',()=>{
 const wholesale=Array.from({length:79},(_,i)=>i%2?100+i:0);
 // Include two actual source zero-price goods and a sparse early shelf.
 wholesale[12]=1;wholesale[62]=1;wholesale[0]=1;
 const owner={id:101,status:1,item:Array.from({length:79},(_,i)=>i%3),pass:'PRIVATE'};
 for(const c of [{owner:null,mobile:false,page:0},{owner,mobile:false,page:1},{owner:null,mobile:true,page:2},{owner,mobile:true,page:999},{owner:null,mobile:true,page:-1}]){
  const args={reviewed,normalCommerce,wholesale,...c},before=structuredClone(args.wholesale),view=describeOriginalWholesaleMarket(args),html=original(args);
  assert.ok(html.startsWith('<BIG>●'+view.title+'</BIG>'));
  const rows=view.rows.map(r=>{
   const icon=c.mobile?types[r.typeId]+':':'<IMG class="i" SRC="/original/item-type'+r.typeId+'.gif">';
   const name=icon+r.name,linked=r.purchaseLink?'<A HREF="action.cgi?key=buy&buy='+r.purchaseLink.buy+'&bk='+r.purchaseLink.bk+'&TEST">'+name+'</A>':name;
   return '<ROW><cell>'+linked+'<cell>'+r.priceText+'<cell>'+r.stockText+(r.ownedText?'<cell>'+r.ownedText:'')+'</ROW>';
  });
  assert.deepEqual(html.match(/<ROW>[\s\S]*?<\/ROW>/g)??[],rows);
  const url='action.cgi?key=shop-m&TEST&pg=',tag=(text,p,disabled=false)=>disabled?text+' ':'<a href="'+url+p+'">'+text+'</a> ';
  const nav=tag('≪',0)+tag('＜',view.pagePrev,view.pagePrev<0)+view.pageNumbers.map(p=>tag(p===view.page?'['+(p+1)+']':String(p+1),p,p===view.page)).join('')+tag('＞',view.pageNext,view.pageNext<=0)+tag('≫',view.pageMax)+'\n';
  assert.equal(html.split(nav).length,3);
  assert.deepEqual(wholesale,before);assert.ok(!JSON.stringify(view).includes('PRIVATE'));
 }
 const empty={reviewed,normalCommerce,wholesale:Array(79).fill(0),owner:null,mobile:false,page:99};
 assert.deepEqual(describeOriginalWholesaleMarket(empty).rows,[]);
 assert.ok(!original(empty).includes('<ROW>'));
});
test('A51 display price shares checked wholesale quote without widening purchase gates',()=>{
 for(const x of reviewed.items){
  const basePrice=normalCommerce.items[x.id-1].price,marketStock=100;
  const price=calculateSourceWholesalePrice({basePrice,marketStock,priceBase:x.priceBase,priceHalf:x.priceHalf});
  if(basePrice>0){const rule={classification:x.priceHalf?'common-dynamic':'common-static',basePrice,pricePolicy:x.priceHalf?{kind:'original-pricehalf',pricebase:x.priceBase,pricehalf:x.priceHalf}:{kind:'fixed'},marketTimeSeconds:600};
   assert.equal(quoteCompiledWholesaleRule(rule,marketStock).price,price);
  }
 }
 assert.throws(()=>quoteCompiledWholesaleRule({classification:'unsupported',basePrice:100,pricePolicy:{kind:'fixed'}},1),/unsupported rule/);
 assert.equal(calculateSourceWholesalePrice({basePrice:0,marketStock:1}),0);
});
