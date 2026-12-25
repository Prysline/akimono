/** Pages of the udon street that show the noodles a shop named: its own
 * ranking and hall, compared with the original pages run by Perl. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewOriginalNewsRanking,describeOriginalNewsRanking,describeNoodleHall} from '../src/original-r4-news-ranking.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8').replaceAll('\r\n','\n'),fixture=p=>read('./original-perl/'+p),own=p=>read('../streets/uron/custom/'+p);
const shared={
 newsSource:fixture('core-log-view.cgi'),awardSource:fixture('core-inc-html-ranking-3.cgi'),
 readSource:fixture('inc-func.cgi'),detailSource:fixture('core-detail.cgi'),customSource:fixture('pinned-custom.cgi'),
 configSource:read('../../_config.cgi'),localeSource:fixture('core-news-zh_TW.po'),
 rankingSource:fixture('core-inc-html-ranking.cgi'),topSource:fixture('core-inc-html-top.cgi'),
 pageSource:fixture('core-page.cgi'),timeSource:fixture('core-time.cgi'),imageSource:fixture('core-img.cgi'),
 compilerSource:fixture('inc-makeitem.cgi'),showcaseSource:fixture('sc-s.cgi'),turnSource:fixture('inc-turn.cgi'),
};
const sources={...shared,itemDsl:own('inc-item-data.cgi')},reviewed=reviewOriginalNewsRanking(sources);
const words={'オリジナルうどん開発店':'原創烏龍麵店','オリジナルそば開発店':'原創蕎麥麵店',' （他店のオリジナルうどん）':' （其它店鋪的原創烏龍麵）',' （他店のオリジナルそば）':'（其它店鋪的原創蕎麥麵）'};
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
 '$Q{mode}=$in->{mode};sub DataRead{} sub CheckUserPass{} sub OutSkin{} $disp="";eval $in->{page_source};die $@ if $@;print encode_json($disp);',
].join('\n');
const run=(file,shops,opts={})=>JSON.parse(execFileSync('perl',['-e',perl],{encoding:'utf8',input:JSON.stringify({page_source:own(file),sources:{...sources,configSource:sources.configSource.replace("'\\\\',","'￥',")},shops,labels:{...reviewed.labels,...words},dignityNames:[],dignityPoints:[],
 items:Object.values(reviewed.items),types:reviewed.types,jobs:reviewed.jobs,guildNames:{},now:1000000,page:0,mobile:false,guest:true,mode:'',...opts})}));
const names=['','手打麵','0','讚岐:特製','極上麵'];
const shops=Array.from({length:26},(_,i)=>({id:100+i,status:1,name:'店長'+i,shopname:'店鋪'+i,icon:1+i%25,rank:5010,rankingcount:0,rankingyesterday:0,money:100000,saletoday:10000,taxtoday:200,paytoday:100,profitstock:1000,
 foundation:100,showcasecount:1+i%3,showcase:[[44],[56,56],[12,44,56]][i%3],price:[[900],[800,700],[10,20,30]][i%3],exp:{},job:['','udon','soba'][i%3],guild:'',comment:'評語'+i,pass:'PRIVATE',
 user:{...(names[i%5]?{udon:names[i%5]}:{}),...(names[(i+2)%5]?{soba:names[(i+2)%5]}:{})}}));
test('the ranking names a shop\'s own noodles as the original does',()=>{
 for(const page of [0,1,2]){
  const view=describeOriginalNewsRanking({reviewed,shops,nowSeconds:1000000,page}),rows=run('inc-html-ranking.cgi',shops,{page}).match(/<ROW><td align=right>[\s\S]*?<\/ROW>/g);
  assert.equal(rows.length,view.rows.length);
  view.rows.forEach((r,i)=>assert.ok(rows[i].endsWith('>'+(r.representative.name.startsWith('（其它店鋪的原創蕎')?'':' ')+r.representative.name+' '+r.representative.priceText+'<BR>【11日】'+r.comment+'</ROW>'),rows[i]+' | '+r.representative.name));
 }
 const seen=[0,1,2].flatMap(page=>describeOriginalNewsRanking({reviewed,shops,nowSeconds:1000000,page}).rows).map(r=>r.representative.name);
 for(const n of ['讚岐:特製','（其它店鋪的原創烏龍麵）','（其它店鋪的原創蕎麥麵）'])assert.ok(seen.includes(n),n+' '+seen);
});
test('the hall lists the shops with noodles of their own as the original does',()=>{
 for(const [kind,item] of [['udon',44],['soba',56]])for(const page of [0,1,9]){
  const view=describeNoodleHall({reviewed,shops,kind,page}),type=reviewed.items[item].typeId,actual=run('orilist.cgi',shops,{mode:kind,page});
  assert.ok(actual.includes('<BIG>●'+view.title+'</BIG>'));assert.ok(!JSON.stringify(view).includes('PRIVATE'));
  assert.deepEqual(actual.match(/<ROW>[\s\S]*?<\/ROW>/g),view.rows.map(r=>'<ROW><td nowrap><IMG ALT="'+r.ownerName+'" WIDTH=48 HEIGHT=48 BORDER="0" SRC="/original/kao/kao'+r.icon+'.png"><td><IMG class="i" SRC="/original/item-type'+type+'.gif"> <SPAN>'+r.noodle+'</SPAN><br><b>'+
   (r.specialtyTypeId?'<IMG class="s" SRC="/original/item-typesign'+r.specialtyTypeId+'.gif"> ':'')+r.shopName+'</b><td>'+r.comment+'</ROW>'));
 }
 assert.equal(describeNoodleHall({reviewed,shops:[shops[0]],kind:'udon'}).total,0);
 const standard=reviewOriginalNewsRanking({...shared,itemDsl:read('../../custom/inc-item-data.cgi')});
 assert.throws(()=>describeNoodleHall({reviewed:standard,shops:[],kind:'udon'}),/unavailable/);
});
