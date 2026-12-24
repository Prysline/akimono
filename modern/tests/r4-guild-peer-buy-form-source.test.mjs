import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewGuildPeerPurchase,describeGuildPeerBuyForm} from '../src/original-r4-guild-peer-purchase.mjs';
import {reviewOriginalBuyForm} from '../src/original-r4-buy-form.mjs';
const load=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const sources={buy:load('./original-perl/buy-s.cgi'),calc:load('./original-perl/calc.cgi'),
 item:load('./original-perl/item.cgi'),detail:load('./original-perl/core-detail.cgi'),
 guild:load('./original-perl/pinned-guild.cgi'),itemDsl:load('../../custom/inc-item-data.cgi'),
 rebelDsl:load('../../custom/inc-rebel-data.cgi')};
const formSource=load('./original-perl/core-buy-view.cgi');
const reviewed=reviewGuildPeerPurchase(sources);
const reviewedForm=reviewOriginalBuyForm({formSource,submitSource:sources.buy,calcSource:sources.calc,
 itemSource:sources.item,configSource:load('../../_config.cgi')});
const extract=(s,name)=>{
 const start=s.indexOf('sub '+name+'\n'),end=s.indexOf('\n}',start);
 assert.ok(start>=0&&end>start,name);return s.slice(start,end+2);
};
const init=sources.itemDsl.match(/^@@FUNCINIT\s*\n(.*?)(?=^@@FUNCITEM)/ms)?.[1]?.replaceAll('@@ITEMNO"行家的精隨"','24');
assert.ok(init&&!init.includes('@@ITEMNO'));
const perl=[
 'use utf8;use JSON::PP;no strict;no warnings;local $/;my $in=decode_json(<STDIN>);',
 'sub DataRead{} sub CheckUserPass{} sub RequireFile{} sub OutSkin{} sub GetTagImgGuild{} sub GetTagImgItemType{}',
 'sub GetTime2HMS{$_[0]} sub GetMoneyString{$_[0]} sub l{$_[0]} sub OutError{die "SOURCE:".$_[0]}',
 'sub CheckUserID{die "SOURCE:identity" unless $_[0]==$DT[1]{id};return(1,1)}',
 extract(sources.detail,'CheckShowCaseNumber'),extract(sources.item,'CheckShowCaseItem'),
 extract(sources.item,'GetTimeDeal'),extract(sources.calc,'GetStockTime'),extract(sources.guild,'CheckGuild'),
 '$DT=$in->{before}{buyer};@DT=($DT,$in->{before}{seller});%GUILD_DATA=%{$in->{before}{ledgers}}; $GUILDIDX_dealrate=1;for $g(keys %{$in->{definitions}}){$GUILD{$g}=["",$in->{definitions}{$g}{dealrate}]}',
 '$ITEM[79]={price=>10000,limit=>10,name=>"Gift",scale=>"x",flag=>"",popular=>1};$MAX_MONEY=999999999;$MAX_STOCK_TIME=259200;$TIME_SEND_ITEM=1200;$NOW_TIME=$in->{nowSeconds};',
 init,
 '$Q{buy}=join("!",$DT[1]{id},$in->{shelf},$in->{itemId});$Q{bk}="test";eval $in->{source};if($@){die $@ unless $@=~/^SOURCE:/;print encode_json({error=>1});exit}',
 'my @opts;while($disp=~/<OPTION VALUE="(\\d+)">([^<]+)/g){my($n,$l)=($1,$2);push @opts,{count=>0+$n,label=>$l}}',
 'my %fields;for $k(qw(key id pr sc it)){$fields{$k}=$1 if $disp=~/<INPUT TYPE=HIDDEN NAME=$k VALUE="([^"]*)">/}',
 'my $time=GetTimeDeal($DT[1]{price}[$in->{shelf}],79,1);my($type,$rate,$margin)=CheckGuild($DT,$DT[1],$DT[1]{price}[$in->{shelf}]);print encode_json({available=>$disp=~/<SELECT NAME=num1/?1:0,options=>\\@opts,fields=>\\%fields,time=>$time,type=>$type,rate=>$rate,margin=>$margin});'
].join('\n');
const definitions={alpha:{dealrate:150},beta:{dealrate:250}},nowSeconds=1000000;
const fixture=({bg='',sg='',treasury=20000,base=10000,stock=8,held=0,money=100000,remaining=3600,appraiser=0,job='',shelf=0,itemId=79,invalidShelf=false}={})=>{
 const buyer={id:17,status:1,guild:bg,money,time:nowSeconds-remaining,item:Array(79).fill(0),job};
 buyer.item[78]=held;buyer.item[23]=appraiser;
 const seller={id:38,status:1,guild:sg,money:100000,time:nowSeconds,item:Array(79).fill(0),showcasecount:shelf+1,showcase:Array(shelf+1).fill(0),price:Array(shelf+1).fill(0)};
 seller.item[78]=stock;seller.showcase[shelf]=79;seller.price[shelf]=base;
 return {reviewed,reviewedForm,before:{buyer,seller,ledgers:{alpha:{money:treasury},beta:{money:20000}}},definitions,shelf:invalidShelf?shelf+1:shelf,itemId,nowSeconds,sendItemTime:1200};
};
for(const params of [{},{stock:1},{stock:10},{bg:'alpha',sg:'alpha',base:5000,appraiser:1,job:'peddle',remaining:675,shelf:7},
 {bg:'alpha',sg:'alpha',treasury:9999},{bg:'alpha',sg:'beta',money:12499},{bg:'alpha',sg:'beta',money:25000},
 {held:10},{remaining:1199},{remaining:1200},{remaining:-1},{remaining:300000},{base:0,money:-1},{stock:0},{itemId:40},{invalidShelf:true}]){
 test('R4 peer buy form original read differential '+JSON.stringify(params),()=>{
  const input=fixture(params),before=structuredClone(input.before);
  const result=describeGuildPeerBuyForm(input);
  assert.deepEqual(input.before,before);assert.equal(result.committable,false);
  const expected=JSON.parse(execFileSync('perl',['-e',perl],{input:JSON.stringify({...input,source:formSource}),encoding:'utf8'}));
  if(expected.error){assert.equal(result.quote,null);assert.equal(result.submit,null);assert.equal(result.form.available,false);return;}
  assert.equal(Number(result.form.available),expected.available);
  assert.deepEqual(result.form.options,expected.options.map(o=>({count:o.count,label:o.label.replace('(','（').replace(')','）').replace('倉庫最大','倉庫最多').replace('資金最大','資金最多')})));
  assert.deepEqual([result.quote.type,result.quote.rate,result.quote.margin,result.quote.timeSeconds],[expected.type,expected.rate,expected.margin,expected.time]);
  if(expected.available){
   const {countFields,...fields}=result.submit;
   assert.deepEqual(countFields,['num1','num2']);
   assert.deepEqual(Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,String(v)])),expected.fields);
  }else assert.equal(result.submit,null);
 });
}
test('R4 peer form requires exact source review and authoritative guild inputs',()=>{
 const input=fixture();
 assert.throws(()=>describeGuildPeerBuyForm({...input,reviewedForm:{...reviewedForm}}),/source review required/);
 assert.throws(()=>describeGuildPeerBuyForm({...input,reviewed:{...reviewed}}),/explicit reviewed/);
 assert.throws(()=>describeGuildPeerBuyForm({...input,definitions:{}}),/explicit reviewed/);
});
