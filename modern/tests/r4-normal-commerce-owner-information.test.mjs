import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewOriginalBalanceView,describeOriginalOwnerBalance} from '../src/original-r4-balance-view.mjs';
import {reviewOriginalShowcaseView,describeOriginalOwnerShowcase} from '../src/original-r4-showcase-view.mjs';
import {reviewNormalCommerceItems} from '../src/reviewed-normal-commerce-items.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const f=p=>read('./original-perl/'+p);
const sources={readSource:f('inc-func.cgi'),balanceViewSource:f('core-balance.cgi'),infoViewSource:f('core-inc-info.cgi'),detailSource:f('core-detail.cgi'),customSource:f('pinned-custom.cgi'),itemDsl:read('../../custom/inc-item-data.cgi'),rebelDsl:read('../../custom/inc-rebel-data.cgi'),configSource:read('../../_config.cgi'),compilerSource:f('inc-makeitem.cgi'),periodSource:f('period.cgi'),showcaseViewSource:f('core-inc-sc.cgi'),saleTaxSource:f('item.cgi'),showcaseSource:f('sc-s.cgi'),turnSource:f('inc-turn.cgi')};
const balance=reviewOriginalBalanceView(sources),shelves=reviewOriginalShowcaseView(sources),normalCommerce=reviewNormalCommerceItems(sources);
const stock=Array(79).fill(0);stock[39]=3;
const shop={id:101,status:1,name:'店主',shopname:'商店',icon:1,job:'',guild:'g',taxmode:2,money:-1234,time:1000125,rank:5010,trush:50000,foundation:100,saletoday:123456,saleyesterday:10000,paytoday:300,payyesterday:200,taxtoday:100,taxyesterday:50,costtoday:77.9,costyesterday:44,profitstock:100,rankingcount:3,dignity:2,exp:{'40':123},showcasecount:3,showcase:[40,41,0],price:[1000,1500,0],item:stock,itemtoday:{'40':5},itemyesterday:{'40':6},pass:'PRIVATE'};
const perl=String.raw`use utf8;use JSON::PP;no strict;no warnings;local $/;my $in=decode_json(<STDIN>);
sub l {my($s,@args)=@_;$s=~s/%(\d+)/$args[$1-1]/ge if @args;return $s;}
for my $n (qw(GetDTPoint GetMoneyString Get02D GetTime2HMS GetTagImgKao GetTagImgJob)){my($code)=$in->{read}=~/(^sub \Q$n\E\n\{\n.*?^\})/ms;die $n if !$code;eval $code;die $@ if $@;}
for my $key (qw(detail custom img)){eval $in->{$key};die $@ if $@;}
my($sale)=$in->{item}=~/(^sub GetSaleTax\n\{\n.*?^\})/ms;eval $sale;die $@ if $@;
$DT=$in->{shop};$DT->{point}=GetDTPoint($DT);$id2idx{$DT->{id}}=$in->{rankPosition}-1;$NOW_TIME=$in->{now};
$MAX_STOCK_TIME=72*3600;$DTTaxrate=$in->{townTax};$DTevent{rebel}=$in->{rebel};$GUILDIDX_name=0;$GUILDIDX_feerate=1;
$GUILD{g}=['Guild',$in->{feeRate}] if defined $in->{feeRate};@DIGNITY=@{$in->{names}};@DIG_POINT=@{$in->{points}};@SHOWCASE_COST=@{$in->{costs}};@term=(chr(92),'');
@ITEM=({},@{$in->{items}});@ITEMTYPE=('',map {"type$_"} 1..10);
$MOBILE=$in->{mobile};$IMAGE_URL="/original";$IMAGE_EXT=".gif";$USERPASSURL="TEST";$Q{key}="sc";
$TB="<table>";$TR="<ROW>";$TDB="<head>";$TD="<cell>";$TDNW="<cell>";$TRE="</ROW>";$TBE="</table>";$disp="";
eval $in->{handler};die $@ if $@;print encode_json({html=>$disp,point=>$DT->{point},taxRate=>GetUserTaxRate($DT,$DTTaxrate),guildFee=>defined($in->{feeRate})?int($DT->{saletoday}*$in->{feeRate}/1000):undef});`;
const money=n=>'\\'+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
function oracle(s,{mobile=false,townTax=13,rebel=0,feeRate=125,handler=sources.infoViewSource}={}){
 return JSON.parse(execFileSync('perl',['-e',perl],{encoding:'utf8',input:JSON.stringify({shop:s,mobile,townTax,rebel,feeRate,handler,now:1000000,rankPosition:4,read:sources.readSource,detail:sources.detailSource,custom:sources.customSource,img:f('core-img.cgi'),item:sources.saleTaxSource,names:balance.names,points:balance.points,costs:balance.shelfCosts,items:normalCommerce.items.map(i=>({no:i.id,name:'item'+i.id,type:i.type,price:i.price,scale:'u'}))})}));
}
test('A49 inc-info authenticated fiscal read projection matches original owner HTML',()=>{
 const before=structuredClone(shop);
 for(const {mobile,rebel,mode,feeRate} of [{mobile:false,rebel:0,mode:2,feeRate:125},{mobile:false,rebel:1,mode:0,feeRate:null},{mobile:true,rebel:0,mode:1,feeRate:125}]){
  const s={...shop,taxmode:mode},p=oracle(s,{mobile,rebel,feeRate}),v=describeOriginalOwnerBalance({reviewed:balance,shop:s,nowSeconds:1000000,rankPosition:4,effectiveTaxRate:p.taxRate,guildFeeRate:feeRate,mobile});
  assert.equal(v.point,p.point);assert.equal(v.guildFee?.amount??null,p.guildFee);
  assert.equal(v.baseTaxRate,p.taxRate);assert.equal(v.shelfMaintenance,4000);
  assert.equal(v.accruedMaintenance,77);assert.equal(v.clock.remainingSeconds,-125);
  assert.equal(v.rankPosition,4);assert.ok(!JSON.stringify(v).includes('PRIVATE'));
  assert.ok(p.html.includes(mobile?'資金:'+money(v.money):'-'+money(-v.money)));
  assert.ok(p.html.includes(money(v.salesToday)));assert.ok(p.html.includes(money(v.payToday)));
  assert.ok(p.html.includes(money(v.accruedMaintenance)+'+'+money(v.shelfMaintenance)));
  if(!mobile){assert.ok(p.html.includes('基本売却税率<cell>'+v.baseTaxRate+'%'));if(v.guildFee)assert.ok(p.html.includes('\\'+v.guildFee.amount));}
 }
 assert.deepEqual(shop,before);
});
test('A49 inc-sc owner rows use original effective tax and stock/link gates',()=>{
 for(const mode of [0,1,2]){
  const s={...shop,taxmode:mode},p=oracle(s,{handler:sources.showcaseViewSource}),v=describeOriginalOwnerShowcase({reviewed:shelves,shop:s,normalCommerce,effectiveTaxRate:p.taxRate});
  assert.ok(p.html.includes('key=item&TEST&no=40&sc=1&pr=1000&bk=sc'));
  assert.ok(!p.html.includes('key=item&TEST&no=41'));
  assert.equal(v.rows[1].itemLink,null);assert.equal(v.rows[1].removeLink.no,1);assert.equal(v.rows[2].removeLink,null);
  for(const row of v.rows.filter(r=>r.itemId)){
   assert.ok(p.html.includes(money(row.tax)+' (税率'+row.taxRate+'%)'));
   assert.ok(p.html.includes('key=sc-s&TEST&item=0&no='+row.shelf+'&bk=sc'));
  }
  assert.ok(!JSON.stringify(v).includes('PRIVATE'));
 }
 assert.throws(()=>describeOriginalOwnerShowcase({reviewed:shelves,shop:{...shop,taxmode:1},normalCommerce,effectiveTaxRate:1}),/source shelf input/);
});
