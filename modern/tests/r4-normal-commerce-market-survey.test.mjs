import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewNormalCommerceItems} from '../src/reviewed-normal-commerce-items.mjs';
import {reviewOriginalMarketSurvey,describeOriginalMarketSurvey,describeOriginalMarketGraph} from '../src/original-r4-warehouse-view.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const fixture=p=>read('./original-perl/'+p);
const sources={itemDsl:read('../../custom/inc-item-data.cgi'),configSource:read('../../_config.cgi'),compilerSource:fixture('inc-makeitem.cgi'),showcaseSource:fixture('sc-s.cgi'),turnSource:fixture('inc-turn.cgi'),stockViewSource:fixture('core-stock.cgi'),marketSource:fixture('market.cgi'),marketSurveySource:fixture('core-shop-c.cgi'),localeSource:fixture('core-news-zh_TW.po'),pageSource:fixture('core-page.cgi')};
const normalCommerce=reviewNormalCommerceItems(sources),reviewed=reviewOriginalMarketSurvey(sources),overlay={saleRules:normalCommerce.saleRules};
const list=Object.keys(overlay.saleRules).map(Number);
const shop=(id,showcase,price,stock,itemtoday={},itemyesterday={})=>({id,status:1,shopname:'店鋪'+id,showcasecount:showcase.length,showcase,price,item:Array.from({length:79},(_,i)=>stock[i+1]??0),itemtoday,itemyesterday,pass:'PRIVATE'});
const perl=String.raw`use utf8;use JSON::PP;no strict;no warnings;
local $/;my $in=decode_json(<STDIN>);eval $in->{market};die $@ if $@;
@DT=@{$in->{shops}};@ITEM=({},@{$in->{items}});$SALE_SPEED=12;$DTpeople=$in->{population};
GetMarketStatus();
my @rows=map{{itemId=>$_->{no},soldToday=>$_->{todaysale},soldYesterday=>$_->{yesterdaysale},lowestPrice=>$_->{marketprice}?$_->{marketpricelow}:undef,highestPrice=>$_->{marketprice}?$_->{marketpricehigh}:undef,marketPrice=>$_->{marketprice}||undef,standardPrice=>$_->{price},supplyPoint=>$_->{uppoint}}}sort{$a->{sort}<=>$b->{sort}}values(%marketitemlist);
print encode_json(\@rows);`;
function original(shops,population){
 const order=new Map(reviewed.items.map((r,i)=>[r.id,i]));
 const items=normalCommerce.items.map(x=>({no:x.id,sort:order.get(x.id),price:x.price,popular:x.popular}));
 return JSON.parse(execFileSync('perl',['-e',perl],{encoding:'utf8',input:JSON.stringify({shops,population,items,market:sources.marketSource})}));
}
test('A47 same-street market matches real Perl aggregation across shelves and shop rows',()=>{
 const [a,b,c]=list;
 const shops=[shop(7,[a,a,b],[0,120,0],{[a]:3,[b]:4},{[a]:5,[c]:12},{[a]:2}),
 shop(2,[a,b,c],[40,0,70],{[a]:7,[b]:1,[c]:0},{[a]:2,[b]:3},{[b]:4}),shop(9,[0],[0],{}, {[a]:1},{[a]:8})];
 const before=structuredClone(shops),population=5000;
 const view=describeOriginalMarketSurvey({reviewed,shops,normalCommerce,overlay,population,viewerId:7,tp:normalCommerce.items[a-1].type,itn:a,senditem:2});
 const fields=['itemId','soldToday','soldYesterday','lowestPrice','highestPrice','marketPrice','standardPrice','supplyPoint'];
 assert.deepEqual(view.rows.map(r=>Object.fromEntries(fields.map(k=>[k,r[k]]))),original(shops,population));
 assert.equal(view.rows.find(r=>r.itemId===a).soldToday,8);
 assert.equal(view.rows.find(r=>r.itemId===b).missingMarketPriceText,' ');
 assert.equal(view.rows.some(r=>r.itemId===c),false);
 assert.equal(view.shopSearch.options.some(r=>r.shopId===7),false);assert.equal(view.shopSearch.options.find(r=>r.shopId===2).selected,true);
 assert.ok(view.productSearch.options.slice(1).every(r=>normalCommerce.items[r.itemId-1].type===view.productSearch.tp));
 assert.ok(!JSON.stringify(view).includes('PRIVATE'));
 assert.deepEqual(shops,before);
 const mobile=describeOriginalMarketSurvey({reviewed,shops,normalCommerce,overlay,population,mobile:true});
 assert.equal(mobile.rows.find(r=>r.itemId===b).missingMarketPriceText,'0');
 assert.equal(mobile.rows.find(r=>r.itemId===b).graph,null);
 assert.deepEqual(describeOriginalMarketSurvey({reviewed,shops:[],normalCommerce,overlay,population}).rows,[]);
 assert.throws(()=>describeOriginalMarketSurvey({reviewed,shops:[shops[0],shops[0]],normalCommerce,overlay,population}),/active same-street/);
});
test('A47 source ordering and 5/25 row pages are independent of product selector',()=>{
 const shops=list.slice(0,28).map((id,i)=>shop(i+1,[id],[100],{[id]:1}));
 const args={reviewed,shops,normalCommerce,overlay,population:5000,tp:10};
 const pc=describeOriginalMarketSurvey({...args,page:99}),mobile=describeOriginalMarketSurvey({...args,page:99,mobile:true});
 const expected=original(shops,5000).map(r=>r.itemId);
 assert.deepEqual(pc.rows.map(r=>r.itemId),expected.slice(25));
 assert.deepEqual(mobile.rows.map(r=>r.itemId),expected.slice(25));
 assert.equal(pc.page,1);assert.equal(mobile.page,5);
 assert.equal(pc.total,28);assert.equal(mobile.total,28);
});

/** Real shop-c.cgi, including original selector, pagination and graph HTML.
 * Only request/session and final skin boundaries are isolated. */
const sourceLabels={...reviewed.labels,'均衡':'平衡','飽和':'飽和','不足':'不足'};
const sourcePagePerl=[
 'use utf8;use JSON::PP;no strict;no warnings;local $/;my $in=decode_json(<STDIN>);',
 'sub l {return $in->{labels}{$_[0]}//$_[0]}',
 'sub DataRead {} sub CheckUserPass {} sub OutSkin {}',
 'for my $name (qw(GetMoneyString GetTagA)){my ($sub)=$in->{read}=~/(^sub \\Q$name\\E\\n\\{\\n.*?^\\})/ms;die "helper $name" if !$sub;eval $sub;die $@ if $@;}',
 'for my $key (qw(market page img)){eval $in->{$key};die $@ if $@;}',
 '@term=(chr(92),"");@DT=@{$in->{shops}};@ITEM=@{$in->{items}};@ITEMTYPE=@{$in->{types}};',
 '$SALE_SPEED=12;$DTpeople=$in->{population};$MOBILE=$in->{mobile};$LIST_PAGE_ROWS=$MOBILE?5:25;',
 '$DT={id=>0};for(@DT){$DT=$_ if $_->{id}==($in->{viewerId}//0);}',
 '$tp=$in->{tp};$itn=$in->{itn};$Q{senditem}=$in->{senditem};$Q{pg}=$in->{pg};$Q{key}="shop-c";',
 '$IMAGE_URL="/original";$IMAGE_EXT=".gif";$USERPASSURL="TEST";$USERPASSFORM="";$METHOD="POST";',
 '$TBT="<formtable>";$TRT="<formrow>";$TB="<table>";$TR="<ROW>";$TDNW="<cell>";$TDB="<headcell>";$TRE="</ROW>";$TBE="</table>";$disp="";',
 'eval $in->{handler};die $@ if $@;print encode_json($disp);',
].join('\n');
const money=n=>'\\'+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
function sourceGraphHtml(display,mobile){
 return mobile?display.text:display.segments.map(s=>s.kind==='text'?s.text:'<img src="/original/'+s.asset+'" width="'+s.width+'" height="'+s.height+'">').join('');
}
function originalPage({shops,population,mobile=false,viewerId=null,tp=0,itn=0,senditem=0,page=0}){
 const order=new Map(reviewed.items.map((r,i)=>[r.id,i])),names=new Map(reviewed.items.map(r=>[r.id,r.name]));
 const items=[{name:reviewed.labels['なし'],price:0},...normalCommerce.items.map(x=>({no:x.id,name:names.get(x.id),type:x.type,sort:order.get(x.id),price:x.price,popular:x.popular,existimage:0}))];
 return JSON.parse(execFileSync('perl',['-e',sourcePagePerl],{encoding:'utf8',input:JSON.stringify({shops,population,mobile,viewerId,tp,itn,senditem,pg:page,items,types:['',...reviewed.warehouse.types.map(t=>t.name)],labels:sourceLabels,read:fixture('inc-func.cgi'),market:sources.marketSource,page:sources.pageSource,img:fixture('core-img.cgi'),handler:sources.marketSurveySource})}));
}
test('A48 original shop-c handler selectors, complete table rows, graph and pagination',()=>{
 const ids=list.slice(0,28),shops=ids.map((id,i)=>shop(i+1,[id],[i===1?0:1000+i],{[id]:i+1},{[id]:i+2},{[id]:i+3}));
 const before=structuredClone(shops);
 for(const mode of [{mobile:false,viewerId:1,page:0},{mobile:true,viewerId:null,page:99},{mobile:true,viewerId:1,page:0}]){
  const args={reviewed,shops,normalCommerce,overlay,population:5000,tp:normalCommerce.items[ids[0]-1].type,itn:ids[0],senditem:2,...mode};
  const view=describeOriginalMarketSurvey(args),html=originalPage(args);
  assert.ok(html.startsWith('<BIG>●'+view.title+'</BIG>'));
  const itemOptions='<select name=itn>'+view.productSearch.options.map(o=>'<option value="'+(o.itemId||'')+'"'+(o.selected?' SELECTED':'')+'>'+o.name).join('')+'</select>';
  const shopOptions='<select name=ds>'+view.shopSearch.options.map(o=>o.shopId===null?'<option value="">'+o.name:'<OPTION VALUE="'+o.shopId+'"'+(o.selected?' SELECTED':'')+'>'+o.name).join('')+'</select>';
  assert.ok(html.includes(itemOptions));assert.ok(html.includes(shopOptions));
  assert.ok(html.includes('name=tp value="'+view.productSearch.tp+'"'));
  for(const action of [view.productSearch,view.shopSearch,view.surveyAction]){
   assert.ok(html.includes('name=key value="'+action.kind+'"'));assert.ok(html.includes('value="'+action.label+'"'));
  }
  const expected=view.rows.map(row=>{
   const icon=mode.mobile?reviewed.warehouse.types.find(t=>t.id===row.typeId).name+':':'<IMG class="i" SRC="/original/item-type'+row.typeId+'.gif">';
   const prices=[row.lowestPrice,row.highestPrice,row.marketPrice].map(n=>n===null?row.missingMarketPriceText:money(n));
   return '<ROW><cell><A HREF=\'action.cgi?key=shop-a&TEST&itn='+row.itemLink.itn+'\'>'+icon+row.name+'</A><cell>'+row.soldToday+'<small>/'+row.soldYesterday+'</small><cell>'+[...prices,money(row.standardPrice),sourceGraphHtml(row.graphDisplay,mode.mobile)].join('<cell>')+'</ROW>';
  });
  assert.deepEqual(html.match(/<ROW><cell><A HREF=[\s\S]*?<\/ROW>/g)??[],expected);
  const headings=[view.headings[0],sourceLabels['今期']+'<small>/'+sourceLabels['前期']+'</small><br>'+sourceLabels['総売上数'],...view.headings.slice(2)];
  assert.ok(html.includes('<ROW>'+headings.map(h=>'<headcell>'+h).join('')+'</ROW>'));
  const base='action.cgi?key='+view.pageLink.kind+'&TEST&t='+view.pageLink.t+'&pg=';
  const tag=(text,p,disabled=false)=>disabled?text+' ':'<a href="'+base+p+'">'+text+'</a> ';
  const nav=tag('≪',0)+tag('＜',view.pagePrev,view.pagePrev<0)+view.pageNumbers.map(p=>tag(p===view.page?'['+(p+1)+']':String(p+1),p,p===view.page)).join('')+tag('＞',view.pageNext,view.pageNext<=0)+tag('≫',view.pageMax)+'\n';
  assert.equal(html.split(nav).length,3);
 }
 assert.deepEqual(shops,before);
 const empty={reviewed,shops:[],normalCommerce,overlay,population:5000};
 assert.equal(describeOriginalMarketSurvey(empty).rows.length,0);
 assert.ok(!originalPage(empty).includes('<ROW><cell><A HREF='));
});
test('A48 exact GetMarketStatusGraph desktop, mobile and noimage boundary parity',()=>{
 const cases=[0,9,10,89,90,91,100,109,110,111,999,1000].flatMap(per=>[{per,mobile:false,noimage:false},{per,mobile:true,noimage:false},{per,mobile:false,noimage:true}]);
 const program='use utf8;use JSON::PP;no strict;no warnings;local $/;my $in=decode_json(<STDIN>);sub l {return $in->{labels}{$_[0]}//$_[0]} eval $in->{market};die $@ if $@;$IMAGE_URL="/original";my @out;for my $c (@{$in->{cases}}){$MOBILE=$c->{mobile};push @out,GetMarketStatusGraph($c->{per},$c->{noimage})}print encode_json(\\@out);';
 const actual=JSON.parse(execFileSync('perl',['-e',program],{encoding:'utf8',input:JSON.stringify({market:sources.marketSource,labels:sourceLabels,cases})}));
 assert.deepEqual(cases.map(c=>sourceGraphHtml(describeOriginalMarketGraph(c.per,c),c.mobile||c.noimage)),actual);
});
