// C114 exact source candidates, controlled only. A51 Perl harness reused, new all-pages/ACL assertions.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const [aRoot,bRoot]=process.argv.slice(2).map(x=>path.resolve(x));
assert.ok(aRoot&&bRoot&&aRoot!==bRoot);
import {execFileSync} from 'node:child_process';
const {reviewOriginalWholesaleMarket,describeOriginalWholesaleMarket}=await import(pathToFileURL(path.join(aRoot,'modern/src/original-r4-wholesale-market.mjs')).href);
const {reviewNormalCommerceItems}=await import(pathToFileURL(path.join(aRoot,'modern/src/reviewed-normal-commerce-items.mjs')).href);
const {calculateSourceWholesalePrice,quoteCompiledWholesaleRule}=await import(pathToFileURL(path.join(aRoot,'modern/src/standard-street-market-buy-registry.mjs')).href);
const read=p=>readFileSync(path.resolve(aRoot,'modern/tests',p),'utf8'),f=p=>read('./original-perl/'+p);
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

const {reviewGuildPeerPurchase,projectGuildPeerPurchase}=await import(pathToFileURL(path.join(bRoot,'modern/src/original-r4-guild-peer-purchase.mjs')).href);
const bRead=p=>readFileSync(path.resolve(bRoot,'modern/tests',p),'utf8');
const peerSources={buy:bRead('original-perl/buy-s.cgi'),calc:bRead('original-perl/calc.cgi'),item:bRead('original-perl/item.cgi'),detail:bRead('original-perl/core-detail.cgi'),guild:bRead('original-perl/pinned-guild.cgi'),itemDsl:bRead('../../custom/inc-item-data.cgi'),rebelDsl:bRead('../../custom/inc-rebel-data.cgi')};
const peerReview=reviewGuildPeerPurchase(peerSources);
test('C114 A51 all source market pages preserve guest isolation and owner link coordinates',t=>{
 const wholesale=Array.from({length:79},(_,i)=>i+1),owner={id:101,status:1,item:Array.from({length:79},(_,i)=>i%3),pass:'PRIVATE'};
 const before=structuredClone({wholesale,owner});let comparisons=0;
 for(const mobile of [false,true]){
  const guestRows=[],ownerRows=[],pageRows=mobile?5:25;
  for(let page=0;page<Math.ceil(79/pageRows);page++){
   const g={reviewed,normalCommerce,wholesale,owner:null,mobile,page},o={...g,owner};
   const gv=describeOriginalWholesaleMarket(g),ov=describeOriginalWholesaleMarket(o);
   const gh=original(g),oh=original(o);
   assert.equal(gv.pageRows,pageRows);assert.equal(ov.pageRows,pageRows);assert.equal(gv.guest,true);assert.equal(ov.guest,false);
   assert.equal(gv.rows.length,ov.rows.length);assert.equal(gv.rows.length,Math.min(pageRows,79-page*pageRows));
   assert.ok(!gh.includes('key=buy&'));assert.ok(!JSON.stringify(gv).includes('PRIVATE'));assert.ok(!JSON.stringify(ov).includes('PRIVATE'));
   for(const [i,r] of gv.rows.entries()){
    const q=ov.rows[i],shelf=page*pageRows+i;
    assert.equal(r.shelf,shelf);assert.equal(q.shelf,shelf);assert.equal(r.itemId,q.itemId);assert.equal(r.price,q.price);
    assert.equal(r.owned,null);assert.equal(r.ownedText,null);assert.equal(r.purchaseLink,null);
    assert.equal(q.owned,owner.item[q.itemId-1]);assert.deepEqual(q.purchaseLink,{kind:'buy',buy:'0!'+shelf+'!'+q.itemId,bk:'m!'+page});
    assert.ok(oh.includes('key=buy&buy='+q.purchaseLink.buy+'&bk='+q.purchaseLink.bk+'&TEST'));
    assert.ok(gh.includes(r.priceText));assert.ok(gh.includes(r.stockText));
    guestRows.push(r.itemId);ownerRows.push(q.itemId);comparisons++;
   }
  }
  assert.deepEqual(guestRows,reviewed.items.map(x=>x.id));assert.deepEqual(ownerRows,guestRows);
 }
 assert.deepEqual({wholesale,owner},before);
 t.diagnostic('C114_MARKET '+JSON.stringify({rowPairs:comparisons,formalAuthority:false}));
});
test('C114 B actual FUNCINIT transport uses shelf base, not discounted buyer payment',t=>{
 const probe=path.join(bRoot,'modern/tests/original-perl/original-r4-guild-peer-buy-probe.pl');
 const {cases}=JSON.parse(execFileSync('perl',[probe,'--transport'],{encoding:'utf8'}));
 assert.equal(cases.length,5);const times=[];
 for(const c of cases){
  const {spec,before,receipt,after}=c,originalBefore=structuredClone(before);
  const command={itemId:spec.itemId??79,shelf:spec.shelf??0,offeredPrice:spec.offer,requestedCount:spec.want};
  const input={reviewed:peerReview,before,definitions:{alpha:{dealrate:150},beta:{dealrate:250}},command,rebelActive:!!spec.rebel,nowSeconds:1000000,townTaxRate:10,sendItemTime:1200,rankDraws:spec.draws??[]};
  const r=projectGuildPeerPurchase(input);assert.equal(r.ok,true);assert.equal(r.committable,false);
  assert.deepEqual(r.receipt,receipt);assert.deepEqual(r.after,after);assert.deepEqual(before,originalBefore);
  assert.equal(r.after.buyer.time-before.buyer.time,receipt.usetime);assert.equal(before.buyer.money-r.after.buyer.money,receipt.saleprice*receipt.count);
  assert.equal(r.after.seller.saletoday-before.seller.saletoday,receipt.baseprice*receipt.count);
  const stale=projectGuildPeerPurchase({...input,command:{...command,offeredPrice:command.offeredPrice+1}});
  assert.equal(stale.ok,false);assert.deepEqual(stale.after,before);assert.equal(stale.receipt,null);
  times.push(receipt.usetime);
  if(spec.name==='peer-both-discount-base-price-time'){assert.equal(receipt.baseprice,5000);assert.equal(receipt.saleprice,4250);assert.equal(receipt.usetime,675);}
 }
 assert.deepEqual(times,[1200,900,600,450,675]);
 t.diagnostic('C114_TRANSPORT '+JSON.stringify({times,formalAuthority:false}));
});
