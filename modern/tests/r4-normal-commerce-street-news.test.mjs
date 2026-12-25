import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewOriginalStreetNews,describeOriginalStreetNews} from '../src/original-r4-news-view.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8'),f=p=>read('./original-perl/'+p);
const sources={newsViewSource:f('core-log-view.cgi'),newsHtmlSource:f('core-inc-html-log.cgi'),newsPageSource:f('core-page.cgi'),newsTimeSource:f('core-time.cgi'),logSource:f('pinned-log.cgi'),configSource:read('../../_config.cgi'),itemDsl:read('../../custom/inc-item-data.cgi'),rebelDsl:read('../../custom/inc-rebel-data.cgi'),compilerSource:f('inc-makeitem.cgi'),ownerMainSource:f('core-main.cgi'),readSource:f('inc-func.cgi'),localeSource:f('core-news-zh_TW.po')};
const reviewed=reviewOriginalStreetNews(sources);
const shops=[{id:102,status:1,shopname:'Peer'},{id:101,status:1,shopname:'Owner'}];
const log0=Array.from({length:47},(_,i)=>[1000-i,i%4,[0,101,102][i%3],'Owner [a] '+i+(i%3===1?' SECRET_OWNER':i%3===2?' Peer SECRET_PEER':'')].join('\t')+'\n').join('');
const live={'log0.cgi':{bytes:log0},'log1.cgi':{bytes:'500\t2\t0\tOther public\n400\t0\t101\tOwner last\n300\t0\t102\tPeer SECRET_PEER\n'},'log2.cgi':{bytes:'200\t1\t0\tARCHIVE\n'}};
const labels={};for(const key of ['●新聞：速報','%1の出来事','全','重要','情報','行動','秘','検索','情報はありません']){
 const marker='msgid '+JSON.stringify(key)+'\nmsgstr ',i=sources.localeSource.indexOf(marker);
 labels[key]=JSON.parse(sources.localeSource.slice(i+marker.length).split('\n')[0]);
}
const perl=[
 'use utf8;use JSON::PP;use File::Temp qw(tempdir);no strict;no warnings;local $/;my $in=decode_json(<STDIN>);$dir=tempdir(CLEANUP=>1);',
 'sub GetPath{return "$dir/$_[0].cgi"} sub l{my($s,@a)=@_;$s=$in->{labels}{$s}//$s;$s=~s/%1/$a[0]/g if @a;return $s;}',
 'for my $name (qw(log0 log1 log2)){open(my $fh,">:encoding(UTF-8)",GetPath($name)) or die $!;print $fh $in->{live}{$name.".cgi"}{bytes};close($fh);}',
 'for my $k(qw(log page time)){eval $in->{$k};die $@ if $@;}',
 '@DT=@{$in->{shops}};$DT=defined($in->{ownerId})?(grep{$_->{id}==$in->{ownerId}}@DT)[0]:{id=>-1};$TZ_JST=9*3600;',
 '$MOBILE=$in->{mobile};$LIST_PAGE_ROWS=$MOBILE?5:25;$MAIN_LOG_PAGE_ROWS=10;$Q{key}=$in->{topic}?"main":"log";',
 '$Q{lmd}=$in->{mode};$Q{kw}=$in->{keyword};$Q{tgt}=$in->{target};$Q{lpg}=$in->{pg};',
 '$TB="<table>";$TR="<ROW>";$TD="<cell>";$TDB="<head>";$TRE="</ROW>";$TBE="</table>";$disp="";',
 'sub GetTagA{push @navigation,[@_];return $_[0]} @EVENTMSG=@{$in->{eventMessages}};',
 'local $/="\\n";if($in->{topic}){ReadLog($DT->{id},0,"",$DT->{shopname})}else{ReadLog($DT->{id},$Q{lmd},$Q{kw},$Q{tgt})}',
 'my @paging=$in->{topic}?(0,0,$MAIN_LOG_PAGE_ROWS-1,0,0,0):GetPage($Q{lpg},$LIST_PAGE_ROWS,scalar(@MESSAGE));',
 'eval $in->{html};die $@ if $@;print encode_json({html=>$disp,paging=>\\@paging,navigation=>\\@navigation,matched=>scalar(@MESSAGE)});',
].join('\n');
const args={reviewed,shops,live,nowSeconds:1000,eventState:{'boom-posyon':1100}};
function original(a,v){
 return JSON.parse(execFileSync('perl',['-e',perl],{encoding:'utf8',input:JSON.stringify({...a,pg:a.page,reviewed:undefined,labels,log:sources.logSource,page:sources.newsPageSource,time:sources.newsTimeSource,html:sources.newsHtmlSource,eventMessages:v.eventMessages})}));
}
test('A53 original guest and authenticated street newspaper preserve visibility and exact message rendering',()=>{
 const before=structuredClone({shops,live});
 const cases=[{ownerId:null,mobile:false},{ownerId:null,mobile:true,page:1},{ownerId:101,mobile:false,keyword:'OWNER [A]',page:99},{ownerId:101,mobile:true,mode:2,target:'Owner'},{ownerId:102,mobile:false,topic:true,page:99,mode:2,keyword:'ARCHIVE'},{ownerId:101,mobile:true,topic:true,page:-1},{ownerId:null,mobile:true,page:-1},{ownerId:null,mobile:false,keyword:'ARCHIVE'}];
 for(const c of cases){
  const a={...args,mode:0,keyword:'',target:'',page:0,topic:false,...c},v=describeOriginalStreetNews(a),oracle=original(a,v),html=oracle.html;
  const [page,, ,pageNext,pagePrev,pageMax]=oracle.paging;
  assert.deepEqual([v.page,v.pageNext,v.pagePrev,v.pageMax],[page,pageNext,pagePrev,pageMax]);
  assert.equal(oracle.matched,v.total||1);
  assert.deepEqual(v.pageNumbers,oracle.navigation.slice(2,-2).map(x=>Number(x[1].match(/&lpg=(\d+)$/)[1])));
  assert.ok(html.includes('<BIG>'+v.title+'</BIG>'));
  assert.ok(!JSON.stringify(v).includes('ARCHIVE')||c.keyword==='ARCHIVE'&&v.rows.length===0);
  assert.ok(!JSON.stringify(v.rows).includes(c.ownerId===102?'SECRET_OWNER':'SECRET_PEER'));
  if(c.ownerId===null)assert.ok(!JSON.stringify(v.rows).includes('SECRET_'));
  if(!a.topic){assert.deepEqual(v.search.targets.map(x=>x.name),['','Peer','Owner']);assert.ok(html.includes('治療劑相關商品人氣提升'));}
  else {assert.deepEqual(v.eventMessages,[]);assert.equal(v.search,null);assert.equal(v.pageRows,10);assert.equal(v.rows.length,10);}
  const rows=v.rows.length?v.rows:[v.emptyRow];
  const expected=rows.map(r=>{
   if(a.mobile)return r.mobilePrefix+r.message+'<BR>';
   if(r.private)return '<FONT COLOR="#666666">'+r.message+'('+r.label+')</FONT><BR>';
   const time='<small>'+r.timeLabel+'</small> ';
   return time+(r.kind==='important'?'<BIG>['+r.label+']'+r.message+'</BIG>':r.kind==='info'?'<SPAN>['+r.label+']'+r.message+'</SPAN>':r.kind==='action'?'['+r.label+']<B>'+r.message+'</B>':r.message)+'<BR>';
  }).join('');
  assert.ok(html.includes(expected),JSON.stringify(c));
  assert.ok(html.includes('<ROW><cell>'+expected+'</ROW>'),JSON.stringify(c));
  assert.ok(v.rows.every(r=>!Object.hasOwn(r,'wire')&&!Object.hasOwn(r,'id')));
 }
 assert.deepEqual({shops,live},before);
 assert.throws(()=>describeOriginalStreetNews({...args,ownerId:999}),/authenticated news owner/);
 assert.throws(()=>describeOriginalStreetNews({...args,topic:true}),/authenticated news owner/);
});
