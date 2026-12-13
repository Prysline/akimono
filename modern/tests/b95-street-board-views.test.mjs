import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewStreetBoardViews,describeStreetBoardView as run} from '../src/b-street-board-views.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources={guildView:read('pinned-gd-bbs.cgi'),guildEdit:read('pinned-inc-gd-bbs.cgi'),street:read('pinned-treebbs.cgi'),streetConfig:read('pinned-inc-treebbs.cgi'),streetEdit:read('pinned-inc-treebbs-edit.cgi'),streetView:read('pinned-inc-treebbs-view.cgi'),decoder:read('pinned-inc-dec.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),guildMenu:read('pinned-inc-gd.cgi'),list:read('pinned-inc-treebbs-list.cgi'),all:read('pinned-inc-treebbs-all.cgi')};
const review=reviewStreetBoardViews(sources),now=1000000;
const line=(no,reno,lx,sub,tm,oya,cat=8)=>[no,reno,lx,sub,'town','shop','a&lt;b&gt;<br>c',tm,'private-host',oya,cat,0,''].join('<>')+'\n';
let bytes='101<>private-addr<>1000000<>\n';
for(let i=20;i<32;i++){
 bytes+=line(i,'no',0,i===20?'A'.repeat(41):'root '+i,i===20?now-86400:now-86400+1,i);
 if(i===20)bytes+=line(100,20,1,'Re: topic',now,20)+line(101,100,2,'Re^2: &lt;topic&gt;',now,20);
}
function fixture(view='list',page=0){
 const world={schema:'akimono.memory-world.v2',worldId:'w',streetId:'s',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:'owner',shopname:'shop'}]};
 const actor={worldId:'w',streetId:'s',revision:7,shopId:100,ownerName:'owner'};
 const commonScope={namespace:'shared',version:9};
 const board={worldId:'w',streetId:'s',revision:7,observedAtSeconds:now,namespace:'shared',commonVersion:9,sourceName:'treelog',file:{status:'present',bytes,mtime:now}};
 return {review,world,actor,commonScope,board,observedAtSeconds:now,body:{expectedRevision:7,page,view}};
}
// Execute only the fixed pinned original functions in a temporary fixture.
// Formatting/localization helpers are explicit stubs, not part of this test.
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempfile);
binmode STDIN,':raw';binmode STDOUT,':raw';
my $json=JSON::PP->new->utf8;my $in=$json->decode(do{local $/;<STDIN>});
our($datafile,$page,$mode,$disp,$NOW_TIME,$newmark,$i,$res_sub,%Q,@new);
sub l{return $_[0]} sub GetTime2FormatTime{return 'TIME'}
my($fh,$fn)=tempfile(UNLINK=>1);binmode $fh,':encoding(UTF-8)';print {$fh} $in->{bytes};close $fh;
$datafile=$fn;$NOW_TIME=$in->{now};$page=$in->{page};$disp='';
require './pinned-inc-treebbs.cgi';$newmark='NEW_MARK';
my %files=(list=>['pinned-inc-treebbs-list.cgi','sub Treelist'],thread=>['pinned-inc-treebbs-all.cgi','sub allread'],detail=>['pinned-inc-treebbs-view.cgi','sub Msgview']);
my $v=$in->{view};die 'fixed view' unless exists $files{$v};
open my $src,'<:encoding(UTF-8)',$files{$v}[0] or die $!;
my $s=do{local $/;<$src>};close $src;
my $offset=index($s,$files{$v}[1]);die 'missing routine' if $offset<0;
eval 'no strict;no warnings;'.substr($s,$offset)."\n1;" or die $@;
$Q{no}=$in->{number};$Q{oya}=$in->{rootNo};$mode='list';
my %out;
if($v eq 'list'){
 Treelist();$out{topicCount}=0+$i;move_list();
 my @rows;
 while($disp=~/no=(\d+)&reno=[^&]*&oya=[^&]*&mode=msgview&page=\d+">([^<]*)<\/a>([^\n]*)/g){
  # Copy the outer captures before another regex can reset Perl's $1..$3.
  my ($number,$subject,$tail)=(0+$1,"$2","$3");
  my $isnew=($tail=~/NEW_MARK/?JSON::PP::true:JSON::PP::false);
  push @rows,[$number,$subject,$isnew];
 }
 $out{rows}=\@rows;
 my @nav=map{0+$_}($disp=~/name=page value="(\d+)"/g);$out{nav}=\@nav;
}elsif($v eq 'thread'){
 allread();my @ids=map{0+$_}($disp=~/<table width=500 id="(\d+)">/g);$out{ids}=\@ids;
}else{
 Msgview();$out{reply}=$res_sub;
 my @ids=map{0+(split(/<>/,$_))[0]}@new;$out{related}=\@ids;
}
print $json->encode(\%out);
`;
function oracle(f){
 return JSON.parse(execFileSync('perl',['-e',perl],{cwd,encoding:'utf8',timeout:5000,input:JSON.stringify({bytes:f.board.file.bytes,now,...f.body,number:f.body.view==='thread'?f.body.rootNo:f.body.number})}));
}
test('B95 actual original Treelist counts topics not rows, source cut and strict new boundary',()=>{
 for(const page of [0,10,20]){
  const f=fixture('list',page),a=run(f),p=oracle(f);
  assert.equal(a.topicCount,p.topicCount);assert.equal(a.topicCount,12);
  assert.ok(p.rows.every(r=>typeof r[1]==='string'),'original list oracle must retain every captured title');
  assert.deepEqual(a.rows.map(r=>[r.number,r.subjectText.replace(/</g,'&lt;').replace(/>/g,'&gt;'),r.isNew]),p.rows);
  assert.deepEqual([a.previousPage,a.nextPage].filter(x=>x!==null),p.nav);
  assert.deepEqual(a.pages,[0,10]);
 }
 const a=run(fixture());assert.equal(a.rows.length,12);assert.equal(a.rows[0].subjectText.length,39);assert.equal(a.rows[0].isNew,false);assert.equal(a.rows[1].isNew,true);
 assert.equal(run(fixture('list',10)).rows.length,2);
});
test('B95 actual original allread and Msgview preserve thread and reply title',()=>{
 const f=fixture('thread');f.body.rootNo=20;const a=run(f);
 assert.deepEqual(a.rows.map(r=>r.number),oracle(f).ids);assert.deepEqual(a.rows.map(r=>r.number),[20,100,101]);
 assert.equal(a.rows[0].subjectText.length,41);assert.equal(a.summary[0].subjectText.length,39);
 for(const number of [20,100,101]){
  const d=fixture('detail');Object.assign(d.body,{rootNo:20,number});const v=run(d),p=oracle(d);
  assert.deepEqual(v.related.map(r=>r.number),p.related);
  assert.equal(v.replyDraft.subjectText,p.reply.replace(/&lt;/g,'<').replace(/&gt;/g,'>'));
  assert.equal(v.article.number,number);assert.equal(v.article.messageText,'a<b>\nc');
  assert.ok(!JSON.stringify(v).includes('private-'));assert.equal(v.submissionAvailable,false);
 }
 const g=fixture('detail');Object.assign(g.body,{rootNo:21,number:101});assert.equal(run(g).ok,false);
});
test('B95 scope, unknown vs absent, stale version and ambiguous rows fail closed',()=>{
 const f=fixture();f.board.file={status:'unknown'};assert.equal(run(f).ok,false);
 f.board.file={status:'absent'};assert.deepEqual(run(f).rows,[]);
 for(const change of [g=>g.body.sourceName='bbslog-alpha',g=>g.body.page=-1,g=>g.actor.ownerName='foreign',g=>g.board.commonVersion=8,g=>g.review={},g=>g.board.file.bytes+=line(20,'no',0,'duplicate',now,20),g=>g.board.file.bytes+=line(200,100,2,'wrong thread',now,20)]){
  const g=fixture();change(g);assert.throws(()=>run(g));
 }
 assert.throws(()=>reviewStreetBoardViews({...sources,list:'changed'}));
});
