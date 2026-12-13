import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewStreetBoardForm,describeStreetBoardForm as run} from '../src/b-street-board-form.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources={guildView:read('pinned-gd-bbs.cgi'),guildEdit:read('pinned-inc-gd-bbs.cgi'),street:read('pinned-treebbs.cgi'),streetConfig:read('pinned-inc-treebbs.cgi'),streetEdit:read('pinned-inc-treebbs-edit.cgi'),streetView:read('pinned-inc-treebbs-view.cgi'),decoder:read('pinned-inc-dec.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi'),guildMenu:read('pinned-inc-gd.cgi'),list:read('pinned-inc-treebbs-list.cgi'),all:read('pinned-inc-treebbs-all.cgi')};
const review=reviewStreetBoardForm(sources),now=1000000;
const line=(no,reno,lx,sub,oya)=>[no,reno,lx,sub,'other-town','other-shop','message',now,'private-host',oya,8,0,''].join('<>')+'\n';
const bytes='22<>private-addr<>1000000<>\n'+line(20,'no',0,'&lt;topic&gt;',20)+line(21,20,1,'Re: &lt;topic&gt;',20)+line(22,21,2,'Re^2: &lt;topic&gt;',20);
function fixture(kind='new',parentNo=20){
 const world={schema:'akimono.memory-world.v2',worldId:'w',streetId:'s',revision:7,nowSeconds:now,shops:[{id:100,status:1,name:'private-owner',shopname:'Shop A'}]};
 const actor={worldId:'w',streetId:'s',revision:7,shopId:100,ownerName:'private-owner'};
 const body={expectedRevision:7,page:10,kind,...(kind==='reply'?{rootNo:20,parentNo}:{})};
 const commonScope={namespace:'shared',version:9};
 const board={worldId:'w',streetId:'s',revision:7,observedAtSeconds:now,namespace:'shared',commonVersion:9,sourceName:'treelog',file:{status:'present',bytes,mtime:now}};
 return {review,world,actor,townTitle:'Town A',body,commonScope,board,observedAtSeconds:now};
}
// Fixed frozen routines only. l, image and time presentation are explicit stubs.
// New form is executed without opening the board, reply executes Msgview first.
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempfile);
binmode STDIN,':raw';binmode STDOUT,':raw';
my $j=JSON::PP->new->utf8;my $in=$j->decode(do{local $/;<STDIN>});
our($disp,$mode,$page,$DT,$TOWN_TITLE,$res_sub,$select_option,$datafile,%Q,@new);
sub l{return $_[0]} sub GetTagImgKao{return 'GUIDE_STUB'} sub GetTime2FormatTime{return 'TIME'}
require './pinned-inc-treebbs.cgi';
open my $src,'<:encoding(UTF-8)','pinned-inc-treebbs-view.cgi' or die $!;
my $s=do{local $/;<$src>};close $src;
my $off=index($s,'sub Msgview');die 'missing function' if $off<0;
eval 'no strict;no warnings;'.substr($s,$off)."\n1;" or die $@;
$disp='';$res_sub='';$select_option='';$page=$in->{page};$DT={shopname=>$in->{shop}};$TOWN_TITLE=$in->{town};
if($in->{kind} eq 'reply'){
 my($fh,$fn)=tempfile(UNLINK=>1);binmode $fh,':encoding(UTF-8)';print {$fh} $in->{bytes};close $fh;
 $datafile=$fn;$Q{no}=$in->{parentNo};$Q{oya}=$in->{rootNo};$mode='msgview';Msgview();$disp='';
}else{$mode='formview';$datafile='/not-opened-by-new-form';}
msg_form();
my %hidden=($disp=~/<input type=hidden name=(\w+) value="([^"]*)">/g);
my @categories;
while($disp=~/<option value=(\d+)>([^\n]*)/g){my($v,$label)=(0+$1,"$2");push @categories,{value=>$v,sourceLabel=>$label}}
my($size,$subject)=($disp=~/<input type=text name=sub size=(\d+) value="([^"]*)">/);
my($rows,$cols,$wrap,$message)=($disp=~/<textarea name=message rows=(\d+) cols=(\d+) wrap=(\w+)>(.*?)<\/textarea>/s);
my($submit)=($disp=~/<input type=submit value=" ([^"]*) ">/);
my @guide=($disp=~/◇([^<\n]*)/g);
my($heading)=($disp=~/<BIG>●([^<]*)<\/BIG>/);
print $j->encode({hidden=>\%hidden,categories=>\@categories,subject=>$subject,size=>0+$size,message=>$message,rows=>0+$rows,cols=>0+$cols,wrap=>$wrap,submit=>$submit,guide=>\@guide,heading=>$heading});`;
function oracle(f){
 return JSON.parse(execFileSync('perl',['-e',perl],{cwd,encoding:'utf8',timeout:5000,input:JSON.stringify({...f.body,shop:f.world.shops[0].shopname,town:f.townTitle,bytes})}));
}
function compare(f){
 const a=run(f),p=oracle(f);assert.equal(a.ok,true);
 assert.equal(p.hidden.mode,'form');assert.equal(Number(p.hidden.page),a.selection.page);
 assert.deepEqual(a.author,{shopName:p.hidden.name,town:p.hidden.town});
 assert.deepEqual(a.fields.subject,{value:p.subject.replace(/&lt;/g,'<').replace(/&gt;/g,'>'),size:p.size});
 assert.deepEqual(a.fields.message,{value:p.message,rows:p.rows,cols:p.cols,wrap:p.wrap});
 assert.deepEqual(a.fields.category,{value:0,options:p.categories});assert.equal(p.categories.length,11);
 assert.deepEqual(a.guideSourceText,p.guide);assert.equal(a.headingSourceText,p.heading);
 assert.equal(a.submitSourceText,p.submit);assert.equal(a.submissionAvailable,false);
 if(f.body.kind==='new'){assert.equal(p.hidden.no,'new');assert.ok(!Object.hasOwn(p.hidden,'action'));assert.ok(!Object.hasOwn(a.selection,'parentNo'))}
 else{assert.equal(p.hidden.action,'res_msg');assert.equal(a.selection.parentNo,Number(p.hidden.no));assert.equal(a.selection.rootNo,Number(p.hidden.oya))}
 assert.ok(!JSON.stringify(a).includes('private-'));return a;
}
test('B97 original new msg_form has exact fields and categories without any treelog observation',()=>{
 const f=fixture();delete f.commonScope;delete f.observedAtSeconds;
 Object.defineProperty(f,'board',{get(){throw Error('new form must not read board')}});
 const a=compare(f);assert.equal(a.fields.subject.value,'');assert.equal(a.fields.message.value,'');assert.equal(a.guideSourceText.length,2);
});
test('B97 original Msgview plus msg_form preserves reply titles and source selection',()=>{
 for(const [parent,expected] of [[20,'Re: <topic>'],[21,'Re^2: <topic>'],[22,'Re^3: <topic>']]){
  const a=compare(fixture('reply',parent));assert.equal(a.fields.subject.value,expected);
 }
});
test('B97 exact selection, owner and source pins, unknown and stale reply scope fail closed',()=>{
 for(const change of [f=>f.body.shopName='forged',f=>f.body.townTitle='forged',f=>f.body.category=8,f=>f.body.expectedRevision=6,f=>f.actor.ownerName='foreign',f=>f.actor.worldId='other',f=>f.world.shops[0].status=0,f=>f.review={},f=>f.townTitle='']){
  const f=fixture();change(f);assert.throws(()=>run(f));
 }
 const f=fixture('reply');f.board.file={status:'unknown'};assert.equal(run(f).ok,false);
 f.board.file={status:'absent'};assert.equal(run(f).ok,false);
 const g=fixture('reply');g.board.commonVersion=8;assert.throws(()=>run(g));
 const h=fixture('reply');h.body.rootNo=99;assert.equal(run(h).ok,false);
 assert.throws(()=>reviewStreetBoardForm({...sources,streetView:'changed'}));
});
