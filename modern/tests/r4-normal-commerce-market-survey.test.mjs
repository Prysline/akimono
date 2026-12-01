import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewNormalCommerceItems} from '../src/reviewed-normal-commerce-items.mjs';
import {reviewOriginalMarketSurvey,describeOriginalMarketSurvey} from '../src/original-r4-warehouse-view.mjs';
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
