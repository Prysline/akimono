import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewNormalCommerceItems} from '../src/reviewed-normal-commerce-items.mjs';
import {reviewOriginalMarketSurvey,describeOriginalOwnerWarehouse} from '../src/original-r4-warehouse-view.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8'),f=p=>read('./original-perl/'+p);
const sources={itemDsl:read('../../custom/inc-item-data.cgi'),configSource:read('../../_config.cgi'),compilerSource:f('inc-makeitem.cgi'),showcaseSource:f('sc-s.cgi'),turnSource:f('inc-turn.cgi'),stockViewSource:f('core-stock.cgi'),marketSource:f('market.cgi'),marketSurveySource:f('core-shop-c.cgi'),localeSource:f('core-news-zh_TW.po'),pageSource:f('core-page.cgi'),itemDetailViewSource:f('core-item-detail.cgi')};
const normalCommerce=reviewNormalCommerceItems(sources),reviewed=reviewOriginalMarketSurvey(sources),overlay={saleRules:normalCommerce.saleRules};
const limits=Array.from({length:79},()=>({limit:1000}));
const owner={id:101,status:1,shopname:'owner',trush:5000000,showcasecount:3,showcase:[40,40,41],price:[1200,1800,1300],item:Array(79).fill(0),itemtoday:{41:2},itemyesterday:{41:1,42:3},exp:{43:29},pass:'PRIVATE'};
owner.item[39]=10;owner.item[8]=2;
const peer={id:102,status:1,shopname:'peer',showcasecount:2,showcase:[40,44],price:[2400,1500],item:Array(79).fill(0),itemtoday:{40:99,44:5},itemyesterday:{40:88},exp:{44:1000},pass:'PEER_PRIVATE'};
peer.item[39]=20;peer.item[43]=5;
const readSource=f('inc-func.cgi');
const extract=(s,n)=>{const i=s.indexOf('sub '+n+'\n{'),j=s.indexOf('\n}',i);assert.ok(i>=0&&j>i,n);return s.slice(i,j+2)};
const perl=[
 'use utf8;use JSON::PP;no strict;no warnings;local $/;my $in=decode_json(<STDIN>);',
 'sub l {my($s,@a)=@_;$s=$in->{labels}{$s}//$s;$s=~s/%([12])/$a[$1-1]/ge if @a;return $s}',
 'sub DataRead{} sub CheckUserPass{} sub RequireFile{} sub OutSkin{} sub GetMenuTag{return "[MENU]"} sub GetTagImgKao{return "[HELP]"}',
 extract(readSource,'GetMoneyString'),
 'eval $in->{market};die $@ if $@;eval $in->{image};die $@ if $@;',
 '@ITEM=@{$in->{items}};@DT=@{$in->{shops}};$DT=(grep{$_->{id}==$in->{ownerId}}@DT)[0];',
 '$DTpeople=$in->{population};$SALE_SPEED=12;$MAX_ITEM=79;$Q{tp}=$in->{tp};$MOBILE=$in->{mobile};@ITEMTYPE=@{$in->{types}};',
 '$IMAGE_URL="/original";$IMAGE_EXT=".gif";$USERPASSURL="TEST";@term=(chr(92),"");',
 '$TB="<table>";$TR="<ROW>";$TD="<cell>";$TDB="<head>";$TDNW="<cell>";$TRE="</ROW>";$TBE="</table>";$disp="";',
 'END {print encode_json($disp)} eval $in->{handler};die $@ if $@;'
].join('\n');
const items=Array(80).fill(null);
reviewed.items.forEach((x,i)=>{const m=normalCommerce.items[x.id-1];items[x.id]={no:x.id,name:x.name,sort:i,type:m.type,price:m.price,cost:m.cost,popular:m.popular,flag:m.flag,limit:limits[x.id-1].limit,existimage:0}});
const labels={};for(const k of ['均衡','飽和','不足','棚']){const m='msgid '+JSON.stringify(k)+'\nmsgstr ',i=sources.localeSource.indexOf(m);if(i>=0)labels[k]=JSON.parse(sources.localeSource.slice(i+m.length).split('\n')[0]);}
const types=['all',...reviewed.warehouse.types.map(t=>t.name)];
function original(args){
 return JSON.parse(execFileSync('perl',['-e',perl],{encoding:'utf8',input:JSON.stringify({shops:args.shops,ownerId:args.ownerId,population:args.population,tp:args.tp,mobile:args.mobile,items,types,labels,handler:sources.stockViewSource,market:sources.marketSource,image:f('core-img.cgi')})}));
}
const money=n=>'\\'+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const args={reviewed,shops:[owner,peer],ownerId:101,normalCommerce,overlay,population:5000,limits};
test('A52 source owner stock.cgi keeps private rows local and GetMarketStatus same-street',()=>{
 const before=structuredClone(args.shops);
 for(const c of [{mobile:false,tp:0},{mobile:true,tp:0},{mobile:false,tp:normalCommerce.items[39].type},{mobile:true,tp:10}]){
  const a={...args,...c},view=describeOriginalOwnerWarehouse(a),html=original(a),row40=view.marketItems.find(x=>x.itemId===40);
  assert.equal(row40.displayedStock,40);assert.equal(row40.marketPrice,1950);
  assert.equal(row40.count,10);assert.equal(row40.soldToday,0);assert.equal(row40.soldYesterday,0);
  assert.equal(view.marketItems.find(x=>x.itemId===44).marketPrice,1500);
  assert.equal(view.rows.some(x=>x.itemId===42||x.itemId===44),false);
  assert.deepEqual(view.storageRows.map(x=>x.itemId),[9]);
  // Real source row fragments: stocked links, count/limit, price, shelf
  // listing even when sold out, and source zero experience/market blanks.
  const rowStarts=html.split('<ROW><cell>').slice(1);
  const ids=rowStarts.flatMap(part=>reviewed.items.filter(x=>part.includes(x.name+'<cell>')||part.includes(x.name+'</A><cell>')).map(x=>x.id)).filter(id=>view.rows.some(r=>r.itemId===id));
  assert.deepEqual(ids,view.rows.map(r=>r.itemId));
  for(const row of view.rows){
   const part=rowStarts.find(p=>p.includes(row.name+'<cell>')||p.includes(row.name+'</A><cell>'));
   assert.ok(part,row.name);assert.ok(part.includes(money(row.standardPrice)));assert.ok(part.includes(money(row.compiledCost)));
   assert.ok(part.includes(row.count+'<small>/'+row.stockLimit+'</small>'));
   assert.equal(part.includes('key=item&no='+row.itemId+'&bk=s&TEST'),Boolean(row.itemLink));
   if(!row.storage){
    for(const listing of row.shelfListings)assert.ok(part.includes((labels['棚']??'棚')+listing.number+money(listing.price)));
    if(row.marketPrice!==null)assert.ok(part.includes(money(row.marketPrice)));
    const graph=c.mobile?row.graphDisplay.text:row.graphDisplay.segments.map(s=>s.kind==='text'?s.text:'<img src="/original/'+s.asset+'" width="'+s.width+'" height="'+s.height+'">').join('');
    assert.ok(part.includes(graph));
   }
  }
  assert.ok(!JSON.stringify(view).includes('PRIVATE'));
 }
 assert.deepEqual(args.shops,before);
 const blocked={...args,shops:[{...owner,trush:5000001},peer],mobile:false,tp:0};
 assert.deepEqual(describeOriginalOwnerWarehouse(blocked).rows,[]);
 assert.ok(!original(blocked).includes('key=item&no='));
 assert.equal(describeOriginalOwnerWarehouse(blocked).marketItems.find(x=>x.itemId===40).marketPrice,1950);
 assert.throws(()=>describeOriginalOwnerWarehouse({...args,ownerId:999}),/source warehouse owner/);
});
