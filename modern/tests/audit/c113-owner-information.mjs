// C113: reuse A49 pinned Perl execution harness (not its Node assertions).
// Actual A DTOs -> exact F client -> actual renderer in controlled DOM. No HTTP or human acceptance.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const [aRoot,fRoot]=process.argv.slice(2).map(x=>path.resolve(x));
assert.ok(aRoot&&fRoot&&aRoot!==fRoot);
import {execFileSync} from 'node:child_process';
const {reviewOriginalBalanceView,describeOriginalOwnerBalance}=await import(pathToFileURL(path.join(aRoot,'modern/src/original-r4-balance-view.mjs')).href);
const {reviewOriginalShowcaseView,describeOriginalOwnerShowcase}=await import(pathToFileURL(path.join(aRoot,'modern/src/original-r4-showcase-view.mjs')).href);
const {reviewNormalCommerceItems}=await import(pathToFileURL(path.join(aRoot,'modern/src/reviewed-normal-commerce-items.mjs')).href);
const read=p=>readFileSync(path.resolve(aRoot,'modern/tests',p),'utf8');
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

const clientSource=readFileSync(path.join(fRoot,'modern/local-ui/account-entry-client.js'),'utf8');
const ui=readFileSync(path.join(fRoot,'modern/local-ui/account-entry.js'),'utf8');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(clientSource).toString('base64'));
const node=(tag,textContent='')=>({tag,textContent,children:[],append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n},addEventListener(_event,fn){this.click=fn}});
const cases=[{mode:0,rebel:0,feeRate:125,mobile:false},{mode:1,rebel:0,feeRate:null,mobile:false},{mode:2,rebel:0,feeRate:125,mobile:false},{mode:2,rebel:1,feeRate:null,mobile:false},{mode:1,rebel:0,feeRate:125,mobile:true}];
const displayShop=s=>({id:s.id,ownerName:s.name,shopName:s.shopname,money:s.money,time:s.time,garbage:s.trush,showcaseCount:s.showcasecount,showcase:s.showcase,prices:s.price});
function input(c){
 const s={...structuredClone(shop),taxmode:c.mode},expected=oracle(s,c);
 const b=describeOriginalOwnerBalance({reviewed:balance,shop:s,nowSeconds:1000000,rankPosition:4,effectiveTaxRate:expected.taxRate,guildFeeRate:c.feeRate,mobile:c.mobile});
 const sc=describeOriginalOwnerShowcase({reviewed:shelves,shop:s,normalCommerce,effectiveTaxRate:expected.taxRate,mobile:c.mobile});
 return {s,expected,b,sc,dto:{ok:true,code:'OWNER_COMMERCE',revision:7,shop:displayShop(s),nowSeconds:1000000,ownerClock:b.clock,balance:b,showcase:sc}};
}
function client(dto){return createAccountEntryClient(async(url,opts)=>{assert.equal(url,'/api/account/commerce');assert.equal(opts.method,'GET');return {status:200,json:async()=>structuredClone(dto)}})}
test('C113 actual A49 fiscal DTO through exact F client and renderer versus frozen Perl',async t=>{
 let rows;
 const start=ui.indexOf('function renderAccountBalance('),end=ui.indexOf('function ownerView(',start);
 assert.ok(start>=0&&end>start);
 const render=new Function('tableRows','moneyText',ui.slice(start,end)+';return renderAccountBalance')((_p,_h,r)=>{rows=Object.fromEntries(r)},n=>String(n)+' G');
 const rates=[];
 for(const c of cases){
  const {s,expected,b,dto}=input(c),before=structuredClone(s);
  rates.push(expected.taxRate);
  const actual=await client(dto).commerce();assert.equal(actual.kind,'ok');assert.ok(actual.balance);
  assert.equal(actual.balance.baseTaxRate,expected.taxRate);assert.equal(actual.balance.point,expected.point);
  assert.equal(actual.balance.guildFee?.amount??null,expected.guildFee);assert.deepEqual(actual.ownerClock,b.clock);
  assert.equal(actual.ownerClock.remainingSeconds,-125);assert.equal(actual.balance.foundedSeconds,999900);
  assert.ok(expected.html.includes(money(b.salesToday)));assert.ok(expected.html.includes(money(b.payToday)));
  assert.ok(expected.html.includes(money(b.accruedMaintenance)+'+'+money(b.shelfMaintenance)));
  if(!c.mobile)assert.ok(expected.html.includes('基本売却税率<cell>'+expected.taxRate+'%'));
  render(node('div'),actual.balance);
  assert.equal(rows['本期銷售額'],b.salesToday+' G');assert.equal(rows['本期支出'],b.payToday+' G');
  assert.equal(rows['本期維持費'],b.accruedMaintenance+' G + '+b.shelfMaintenance+' G');
  assert.equal(rows['前期銷售額'],c.mobile?undefined:b.salesYesterday+' G');
  assert.equal(rows['公會會費（決算時徵收）'],!c.mobile&&b.guildFee?b.guildFee.amount+' G／銷售額 '+b.guildFee.ratePercent+'%':undefined);
  assert.ok(!JSON.stringify(b).includes('PRIVATE'));assert.ok(!JSON.stringify(actual).includes('PRIVATE'));assert.deepEqual(s,before);
  for(const edit of [v=>v.balance.shopId=100,v=>v.balance.ownerName='other',v=>v.balance.money=0,v=>v.balance.clock.label='wrong',v=>v.balance.garbage=0]){
   const bad=JSON.parse(JSON.stringify(dto));edit(bad);assert.equal((await client(bad).commerce()).balance,null);
  }
 }
 assert.deepEqual(rates,[13,0,26,0,0]);t.diagnostic('C113_FISCAL '+JSON.stringify({cases:cases.length,rates,controlled:true}));
});
test('C113 actual A49 shelf DTO stock gate, removal and exact F renderer versus frozen Perl',async t=>{
 let cells,headers,requests=[];
 const start=ui.indexOf('function renderAccountShelves('),end=ui.indexOf('function renderAccountBalance(',start);
 assert.ok(start>=0&&end>start);
 const render=new Function('element','tableRows','moneyText','sourceItemName','api','exclusive','mutate','let mode="owner",pending=false,revision=7;'+ui.slice(start,end)+';return renderAccountShelves;')(node,(_p,h,r)=>{headers=h;cells=r},n=>String(n)+' G',id=>'物品'+id,{showcase:body=>requests.push(body)},fn=>fn(),fn=>fn());
 for(const c of cases.filter(c=>!c.mobile)){
  const {s,expected,sc,dto}=input(c),p=oracle(s,{...c,handler:sources.showcaseViewSource});
  assert.equal(p.taxRate,expected.taxRate);assert.ok(p.html.includes('key=item&TEST&no=40&sc=1&pr=1000&bk=sc'));assert.ok(!p.html.includes('key=item&TEST&no=41'));
  const actual=await client(dto).commerce();assert.equal(actual.kind,'ok');assert.ok(actual.showcase);
  assert.equal(actual.showcase.rows[0].itemLink.sc,1);assert.equal(actual.showcase.rows[1].itemLink,null);
  assert.equal(actual.showcase.rows[1].removeLink.no,1);assert.equal(actual.showcase.rows[2].removeLink,null);
  for(const r of sc.rows.filter(r=>r.itemId)){
   assert.ok(p.html.includes(money(r.tax)+' (税率'+r.taxRate+'%)'));
   assert.ok(p.html.includes('key=sc-s&TEST&item=0&no='+r.shelf+'&bk=sc'));
   assert.equal(actual.showcase.rows[r.shelf].tax,r.tax);assert.equal(actual.showcase.rows[r.shelf].taxRate,r.taxRate);
  }
  render(node('div'),actual);
  assert.equal(headers[4],'販售稅'+sc.taxModeLabel);assert.equal(cells[0][1].children.length,0,'no warehouse detail must not fabricate detail');
  assert.equal(cells[1][1].children.length,0);assert.equal(cells[1][5],'0');assert.equal(cells[1][8].children.length,1);assert.equal(cells[2][8].children.length,0);
  cells[1][8].children[0].click();assert.deepEqual(requests.pop(),{expectedRevision:7,shelf:1,itemId:0,per:100,priceOverride:0});
  for(const edit of [v=>v.showcase.shopId=100,v=>v.showcase.rows[0].itemLink.sc=0,v=>v.showcase.rows[1].itemLink={kind:'item',no:41,sc:2,pr:1500,bk:'sc'},v=>v.showcase.rows[2].removeLink={kind:'sc-s',item:0,no:2,bk:'sc'},v=>v.showcase.rows[1].removeLink.no=0]){
   const bad=structuredClone(dto);edit(bad);assert.equal((await client(bad).commerce()).showcase,null);
  }
  assert.ok(!JSON.stringify(sc).includes('PRIVATE'));
 }
 t.diagnostic('C113_SHELF '+JSON.stringify({cases:4,controlled:true,actionAuthority:false}));
});
