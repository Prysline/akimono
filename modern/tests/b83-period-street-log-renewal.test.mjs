import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewStreetLogRenewal,projectStreetLogRenewal} from '../src/b-period-street-log-renewal.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources={log:read('pinned-log.cgi'),dragonLog:read('pinned-drlog.cgi'),turn:read('inc-turn.cgi')};
const review=reviewStreetLogRenewal(sources);
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);
my $x=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});
our($NOW_TIME,$LOG_EXPIRE_TIME,$TEMP_DIR,@LOG,@ops);
my $root=tempdir(CLEANUP=>1);$TEMP_DIR="$root/stage";mkdir $TEMP_DIR or die $!;
$NOW_TIME=$x->{now};$LOG_EXPIRE_TIME=$x->{expireSeconds};@LOG=@{$x->{queue}};
sub GetPath{return @_==1?"$root/$_[0].cgi":"$_[0]/$_[1].cgi"}
sub put{my($p,$s)=@_;open my $h,'>:encoding(UTF-8)',$p or die $!;print {$h}$s;close $h}
sub get{my($p)=@_;return undef unless -e $p;open my $h,'<:encoding(UTF-8)',$p or die $!;local $/;return <$h>//''}
sub name{my($p)=@_;$p=~s{.*/}{};$p=~s{\.cgi$}{};return $p}
sub RenameAndCheck{my($a,$b)=@_;push @ops,{kind=>'rename-live',from=>name($a),to=>name($b)};rename($a,$b) or die $!}
sub OpenAndCheck{my($p)=@_;push @ops,{kind=>'write-stage',file=>name($p)};die "STAGE_FAILURE\n" if $x->{failStage};open(OUT,'>:encoding(UTF-8)',$p) or die $!}
for my $k(qw(log0 log1 log2)){my $v=$x->{live}{$k};next unless defined $v;my $p=GetPath($k);put($p,$v->{text});utime($v->{mtime},$v->{mtime},$p) or die $!}
my $stage=GetPath($TEMP_DIR,'log0');put($stage,$x->{stagedText}) if defined $x->{stagedText};
require './pinned-log.cgi';my $ok=eval{RenewLog();1};die $@ unless $ok||$@ eq "STAGE_FAILURE\n";
my %live;for my $k(qw(log0 log1 log2)){my $p=GetPath($k);$live{$k}=-e $p?{text=>get($p),mtime=>(stat($p))[9]}:undef}
for my $o(@ops){$o->{text}=get($stage) if $o->{kind} eq 'write-stage'&&$ok}
print JSON::PP->new->utf8->encode({ok=>$ok?JSON::PP::true:JSON::PP::false,live=>\%live,stagedText=>get($stage),queue=>\@LOG,operations=>\@ops});`;
const oracle=x=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify({...x,review:null}),encoding:'utf8'}));
const now=1000000,expireSeconds=129600,f=(text,mtime=now-1)=>({text,mtime});
const make=()=>({review,now,expireSeconds,live:{log0:f('old\n'),log1:f('previous\n',now-expireSeconds),log2:f('oldest\n',now-200000)},stagedText:null,queue:['1000000\t0\t100\t龍族収支 \\-1,000\n','1000000\t2\t0\t公告\n']});
function compare(x){const prior=structuredClone({...x,review:null}),a=projectStreetLogRenewal(x),o=oracle(x);assert.equal(o.ok,true);for(const k of ['live','stagedText','queue','operations'])assert.deepEqual(a[k],o[k],k);assert.deepEqual({...x,review:null},prior);assert.equal(a.committable,false);assert.equal(a.atomic,false);return a}
test('B83 actual street RenewLog equality and existing stage precedence preserve queue bytes',()=>{
 const x=make();assert.equal(compare(x).stagedText,x.queue.join('')+'old\n');
 x.stagedText='staged\nlast';assert.equal(compare(x).stagedText,x.queue.join('')+'staged\nlast');
 x.stagedText='';assert.equal(compare(x).stagedText,x.queue.join(''));
 x.stagedText=null;x.live.log0=null;assert.equal(compare(x).stagedText,x.queue.join(''));
});
test('B83 original strict rotation, absent log1 and conditional live renames',()=>{
 const x=make();x.live.log1.mtime--;x.stagedText='old stage\n';const a=compare(x);
 assert.deepEqual(a.operations.slice(0,2),[{kind:'rename-live',from:'log1',to:'log2'},{kind:'rename-live',from:'log0',to:'log1'}]);assert.equal(a.stagedText,x.queue.join(''));
 for(const missing of [null,'log0','log1','log2']){const y=make();y.live.log1.mtime--;if(missing)y.live[missing]=null;compare(y)}
 const z=make();z.live={log0:null,log1:null,log2:null};compare(z);
});
test('B83 empty queue no-op and actual stage failure leaves original live rename effects',()=>{
 const x=make();x.queue=[];x.live.log1.mtime--;assert.deepEqual(compare(x).operations,[]);
 const y=make();y.live.log1.mtime--;const a=projectStreetLogRenewal(y),o=oracle({...y,failStage:true});assert.equal(o.ok,false);assert.deepEqual(o.live,a.live);assert.equal(o.stagedText,null);assert.deepEqual(o.operations,a.operations.map(({text,...v})=>v));assert.deepEqual(o.queue,y.queue);
});
test('B83 source review, exact street observations and original tail order',()=>{
 const x=make();assert.deepEqual(compare(x).sourceOrder,['WriteGuildData','DataWrite','RenewLog','DataCommitOrAbort','UnLock']);
 assert.throws(()=>reviewStreetLogRenewal({...sources,turn:sources.turn+'\n'}),/source drift/);
 assert.throws(()=>projectStreetLogRenewal({...x,review:{committable:false}}),/reviewed exact/);
 assert.throws(()=>projectStreetLogRenewal({...x,live:{...x.live,log0:{status:'unknown'}}}),/definite source/);
 assert.throws(()=>projectStreetLogRenewal({...x,live:{...x.live,'dra-log0':null}}),/exact street/);
});
