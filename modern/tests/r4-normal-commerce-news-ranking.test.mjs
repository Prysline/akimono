import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewOriginalNewsRanking,describeOriginalNewsRanking,reviewOriginalNewsInformation,describeOriginalNewsDignity,describeOriginalNewsOwnerInfo} from '../src/original-r4-news-ranking.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const fixture=p=>read('./original-perl/'+p);
const sources={
 newsSource:fixture('core-log-view.cgi'),awardSource:fixture('core-inc-html-ranking-3.cgi'),
 readSource:fixture('inc-func.cgi'),detailSource:fixture('core-detail.cgi'),customSource:fixture('pinned-custom.cgi'),
 configSource:read('../../_config.cgi'),localeSource:fixture('core-news-zh_TW.po'),
 rankingSource:fixture('core-inc-html-ranking.cgi'),topSource:fixture('core-inc-html-top.cgi'),
 pageSource:fixture('core-page.cgi'),timeSource:fixture('core-time.cgi'),imageSource:fixture('core-img.cgi'),
 itemDsl:read('../../custom/inc-item-data.cgi'),compilerSource:fixture('inc-makeitem.cgi'),showcaseSource:fixture('sc-s.cgi'),turnSource:fixture('inc-turn.cgi'),
};
sources.dignitySource=fixture('core-inc-html-ranking-2.cgi');
sources.ownerInfoSource=fixture('core-inc-html-ownerinfo.cgi');
const reviewed=reviewOriginalNewsRanking(sources);
const information=reviewOriginalNewsInformation(sources);
const shop=(id,extra={})=>({id,status:1,name:'店長'+id,shopname:'店鋪'+id,icon:id,rank:5010,rankingcount:0,rankingyesterday:0,
 money:100000,saletoday:10000,taxtoday:200,paytoday:100,profitstock:1000,foundation:100,showcasecount:1,showcase:[0],price:[0],exp:{},job:'',guild:'',comment:'評語'+id,pass:'PRIVATE',user:{private:'PRIVATE'},...extra});
const perl=[
 'use utf8;use JSON::PP;no strict;no warnings;local $/;my $in=decode_json(<STDIN>);',
 'sub l {my ($k,@v)=@_;my $s=$in->{labels}{$k}//$k;$s=~s/%1/$v[0]/g if @v;return $s;}',
 'for my $name (qw(GetMoneyString GetTagImgKao GetTagImgJob GetDTPoint GetTagA GetMenuTag GetTime2HMS Get02D)){my ($sub)=$in->{sources}{readSource}=~/(^sub \\Q$name\\E\\n\\{\\n.*?^\\})/ms;die "helper $name" if !$sub;eval $sub;die $@ if $@;}',
 'for my $k (qw(detailSource pageSource timeSource imageSource customSource)){eval $in->{sources}{$k};die $@ if $@;}',
 'my ($s)=$in->{sources}{configSource}=~/(\\@term=\\([\\s\\S]*?\\);)/;die "config term" if !$s;eval $s;die $@ if $@;',
 '@DIGNITY=@{$in->{dignityNames}};@DIG_POINT=@{$in->{dignityPoints}};$MAX_STOCK_TIME=72*3600;',
 '@DT=@{$in->{shops}};foreach(0..$#DT){$DT[$_]{point}=GetDTPoint($DT[$_]);$id2idx{$DT[$_]{id}}=$_;}$DTusercount=@DT;$DT=$DT[$id2idx{$in->{ownerId}}] if defined $in->{ownerId};',
 '@ITEM=({},map{{no=>$_->{itemId},type=>$_->{typeId},name=>$_->{name},code=>$_->{code},existimage=>0}}@{$in->{items}});',
 '@ITEMTYPE=@{$in->{types}};%JOBTYPE=%{$in->{jobs}};$GUILDIDX_name=0;%GUILD=map{($_,[$in->{guildNames}{$_}])}keys %{$in->{guildNames}};',
 '$IMAGE_URL="/original";$COMMON_URL="/guild";$IMAGE_EXT=".gif";$ICON_SIZE="WIDTH=48 HEIGHT=48";$USERPASSURL="TESTTOKEN";',
 '$TB="<table>";$TR="<ROW>";$TDB="<td>";$TDNW="<td nowrap>";$TD="<td>";$TRE="</ROW>";$TBE="</table>";$TDE="</td>";',
 '$RANKING_PAGE_ROWS=10;$TOP_RANKING_PAGE_ROWS=5;$Q{pg}=$in->{page};$Q{key}="log";$NOW_TIME=$in->{now};$MOBILE=$in->{mobile};$GUEST_USER=$in->{guest};',
 '$disp="";eval $in->{sources}{$in->{source}};die $@ if $@;print encode_json($disp);',
].join('\n');
function html(source,shops,opts={}){
 return JSON.parse(execFileSync('perl',['-e',perl],{encoding:'utf8',input:JSON.stringify({source,sources,shops,labels:{...reviewed.labels,...information.labels},dignityNames:information.dignity.names,dignityPoints:information.dignity.points,items:Object.values(reviewed.items),types:reviewed.types,jobs:reviewed.jobs,
 guildNames:{g:'真公會'},now:1000000,page:0,mobile:false,guest:true,...opts})}));
}
function expectedRankingRow(r,mobile,guest,homepage=false){
 const labels=reviewed.labels,tag=k=>!homepage&&mobile?labels[k]+':':'';
 const img=(kind,width)=>'<img src="/original/'+kind+'.gif" width="'+width+'" height="12">';
 const popularity=r.popularity.bar?'<nobr>'+(r.popularity.bar.filled?img('b',r.popularity.bar.filled):'')+(r.popularity.bar.empty?img('t',r.popularity.bar.empty):'')+' '+r.popularity.text+'</nobr><br>':r.popularity.text;
 const change=r.rankChange.previousRank===null?r.rankChange.text:'<small>('+r.rankChange.text+')</small>';
 const itemIcon=i=>mobile?i.typeName+':':'<IMG class="i" SRC="/original/item-type'+i.typeId+'.gif">';
 const specialty=r.specialtyTypeId?(mobile?r.specialtyTypeName+labels['専門店']+':':'<IMG class="s" SRC="/original/item-typesign'+r.specialtyTypeId+'.gif">')+' ':'';
 const itemList=r.showcase.map(itemIcon).join('')+(r.representative?' '+r.representative.name+' '+r.representative.priceText:'');
 const guild=r.guild?(mobile?r.guild.name:'<IMG class="s" ALT="'+r.guild.name+'" SRC="/guild/'+r.guild.code+'.gif"> '):'';
 const wins=r.wins?(mobile?r.wins.text:'<IMG class="i" SRC="/original/rank'+r.wins.level+'.gif" ALT="'+r.wins.text+'">'):'';
 const money=r.wealth.kind==='debt'?'<font color="#cc2266"><b>'+r.wealth.text+'</b></FONT>':r.wealth.kind==='ceiling'?r.wealth.text.replace(/^(\d+)(.*)$/,'$1<font size="-3">$2</font>'):'';
 const link=guest?'':'<a href="'+(homepage?'shop.cgi?ds=':'action.cgi?key=shop-b&ds=')+r.shopId+'&TESTTOKEN">';
 return '<ROW><td align=right><b>No.'+r.rankPosition+'</b>'+change+'<br>'+r.point+
  '<td nowrap>'+tag('点数')+'<IMG ALT="'+r.ownerName+'" WIDTH=48 HEIGHT=48 BORDER="0" SRC="/original/kao/kao'+r.icon+'.png">'+
  '<td align=center><IMG ALT="'+r.job.name+'" class="j" SRC="/original/job/job'+r.job.code+'.gif">'+
  '<td>'+tag('店名')+link+guild+r.shopName+(guest?'':'</a>')+wins+'<BR>'+popularity+
  '<td nowrap>'+tag('本売')+r.salesTodayText+'<td nowrap>'+tag('資金')+money+'<td nowrap>'+tag('熟練')+r.experiencePercent+'%'+
  '<td>'+tag('一押')+specialty+itemList+'<BR>'+tag('創業')+'【'+r.foundedText+'】'+(r.comment&&r.comment!=='0'?tag('一言')+r.comment:'')+'</ROW>';
}
test('A45 ranking and source homepage preserve DataRead order, page bounds, source HTML and privacy',()=>{
 const shops=Array.from({length:13},(_,i)=>shop(30-i,{rankingyesterday:i===0?3:i===1?1:0,money:i===0?-12345:i===1?100001:999999999,
  showcasecount:i%2?2:1,showcase:i%2?[40,40]:[0],price:i%2?[1200,1800]:[0],
  rank:i%2?10000:5010,rankingcount:i%2?3:0,exp:{'40':123},guild:i%2?'g':'',job:i%2?'tool':''}));
 shops[2]={...shops[2],showcasecount:2,showcase:[0,40],price:[0,1200]};
 shops[3]={...shops[3],showcase:[1,40],price:[100,1200]};
 const before=structuredClone(shops);
 for(const guest of [true,false])for(const mobile of [true,false])for(const page of [0,99]){
  const view=describeOriginalNewsRanking({reviewed,shops,nowSeconds:1000000,guest,mobile,page,guildNames:{g:'真公會'}});
  const actual=html('rankingSource',shops,{guest,mobile,page});
  const expected=view.rows.map(r=>expectedRankingRow(r,mobile,guest));
  assert.deepEqual(actual.match(/<ROW><td align=right>[\s\S]*?<\/ROW>/g),expected);
  assert.equal(view.rows[0].shopId,page?20:30);
  assert.ok(!JSON.stringify(view).includes('PRIVATE'));
  assert.equal(Object.hasOwn(view.rows[0],'money'),false);
  assert.ok(view.rows.every(r=>!Object.hasOwn(r,'foundedSeconds')&&r.showcase.every(s=>!Object.hasOwn(s,'price'))));
 }
 const top=describeOriginalNewsRanking({reviewed,shops,nowSeconds:1000000,guest:false,homepage:true,guildNames:{g:'真公會'}});
 assert.equal(top.rows.length,5);assert.equal(top.rows[0].shopLink.kind,'unavailable-original-handler');
 assert.deepEqual(html('topSource',shops,{guest:false}).match(/<ROW><td align=right>[\s\S]*?<\/ROW>/g),top.rows.map(r=>expectedRankingRow(r,false,false,true)));
 assert.deepEqual(shops,before);
 assert.deepEqual(describeOriginalNewsRanking({reviewed,shops:[],nowSeconds:1000000}).rows,[]);
 assert.throws(()=>describeOriginalNewsRanking({reviewed,shops:[shops[0],shops[0]],nowSeconds:1000000}),/duplicate/);
 assert.throws(()=>reviewOriginalNewsRanking({...sources,rankingSource:sources.rankingSource+'\n'}),/source drift/);
});

test('A46 dignity uses descending source groups, persisted order, and omits zero',()=>{
 const shops=[shop(7,{dignity:32}),shop(3,{dignity:1}),shop(1,{dignity:0}),shop(2,{dignity:33}),shop(5,{dignity:7}),shop(6,{dignity:2})];
 const before=structuredClone(shops),view=describeOriginalNewsDignity({reviewed:information,shops});
 const actual=html('dignitySource',shops);
 const rows=view.rows.map(g=>'<ROW><td><IMG class="i" SRC="/original/dig'+g.level+'.gif" ALT="'+g.name+'">'+g.name+'<td>'+g.shopNamesText+'</ROW>');
 assert.deepEqual(actual.match(/<ROW><td><IMG[^]*?<\/ROW>/g),rows);
 assert.deepEqual(view.rows[0].shops,['店鋪7','店鋪2']);
 assert.equal(view.rows.length,6);assert.ok(!view.rows.some(r=>r.shops.includes('店鋪1')));
 assert.ok(describeOriginalNewsDignity({reviewed:information,shops:[]}).rows.every(r=>r.shops.length===0));
 assert.deepEqual(shops,before);
});
test('A46 owner desktop rank, signed cash and available time match source header',()=>{
 const now=1000000;
 for(const time of [now+125,now,now-3601,now-999999]){
  const shops=[shop(8),shop(2,{time,money:-12345})],view=describeOriginalNewsOwnerInfo({reviewed:information,shops,ownerId:2,nowSeconds:now,guest:false});
  const actual=html('ownerInfoSource',shops,{ownerId:2,guest:false,now});
  for(const value of ['<SPAN>RANK</SPAN> '+view.rankPosition,view.labels.shopName+'：</SPAN>'+view.shopName,view.labels.point+'：</SPAN>'+view.point,view.labels.money+'：</SPAN>'+view.moneyText,view.labels.time+'：</SPAN>'+view.clock.label])assert.ok(actual.includes(value),value+' absent');
  assert.equal(view.rankPosition,2);
  assert.equal(describeOriginalNewsOwnerInfo({reviewed:information,shops,guest:true}),null);
  assert.equal(describeOriginalNewsOwnerInfo({reviewed:information,shops,guest:false,mobile:true}),null);
  assert.equal(html('ownerInfoSource',shops,{ownerId:2,guest:true,now}),'');
  assert.equal(html('ownerInfoSource',shops,{ownerId:2,guest:false,mobile:true,now}),'');
  assert.throws(()=>describeOriginalNewsOwnerInfo({reviewed:information,shops,guest:false,ownerId:99,nowSeconds:now}),/outside street/);
 }
});
