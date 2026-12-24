import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewScopedDragonClockInitialization,materializeScopedDragonClockInitializationEffect} from '../src/b-dragon-clock-initialization-scope.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const read=p=>readFileSync(new URL(p,cwd),'utf8');
const review=reviewScopedDragonClockInitialization({wrapper:read('pinned-slime.cgi'),dragon:read('pinned-inc-dragon.cgi'),config:read('../../../_config.cgi'),writer:read('pinned-drwrite.cgi'),auth:read('inc-func.cgi')});
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);
my $in=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});
our($NOW_TIME,$TZ_JST,$COMMON_DIR,$COTEMP_DIR,@DRTIME,@DRTIMESET,@trace,%Q,$GUEST_USER,$i);
$NOW_TIME=$in->{now};$TZ_JST=32400;$GUEST_USER=1;
my $root=tempdir(CLEANUP=>1);$COMMON_DIR="$root/common";$COTEMP_DIR="$root/stage";
mkdir $_ or die $! for($COMMON_DIR,$COTEMP_DIR);
sub GetPath {"$_[0]/$_[1].cgi"}
sub put {my($p,$s)=@_;open my $h,'>:encoding(UTF-8)',$p or die $!;print {$h}$s;close $h or die $!}
put(GetPath($COMMON_DIR,'dr-last'),'@DRTIME=('.join(',',@{$in->{drTime}}).");\n1;\n") if defined $in->{drTime};
sub l {$_[0]}
sub GetMenuTag {''}
sub DataRead {push @trace,'street-read';1}
sub CheckUserPass {die 'expected guest allowed' unless $_[0]==1;push @trace,'guest-allowed-auth';die "B74_AUTH_REJECT\n" if $in->{rejectAuth};1}
sub CoLock {push @trace,'common-lock';1}
sub CoUnLock {push @trace,'common-unlock';1}
sub CoDataCA {push @trace,'common-commit';1}
sub OpenAndCheck {push @trace,'dr-last-stage';open(OUT,'>:encoding(UTF-8)',$_[0]) or die $!}
sub OutSkin {push @trace,'render';1}
sub RequireFile {my($n)=@_;if($n eq 'inc-dragon.cgi'){push @trace,'inc-dragon';require './pinned-inc-dragon.cgi'}
 elsif($n eq 'inc-dr-edit1.cgi'){push @trace,'inc-dr-edit1'}
 elsif($n eq 'inc-dr-edit2.cgi'){push @trace,'inc-dr-edit2'}
 elsif($n eq 'inc-dragon-info.cgi'){push @trace,'view'}
 else{die "unexpected source include $n"}return 1;}
require './pinned-drwrite.cgi';
my $ok=do './pinned-slime.cgi';my $err=$@;die "source wrapper $err $!" unless $ok || ($in->{rejectAuth} && $err =~ /B74_AUTH_REJECT/);
my $p=GetPath($COTEMP_DIR,'dr-last');my $stage; if(-f $p){open my $h,'<:encoding(UTF-8)',$p or die $!;$stage=do{local $/;<$h>};close $h;}
print JSON::PP->new->utf8->encode({clock=>\@DRTIME,trace=>\@trace,stage=>$stage,failed=>$ok?JSON::PP::false:JSON::PP::true,globalIndexDefined=>defined($i)?JSON::PP::true:JSON::PP::false});
`;
const oracle=input=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(input),encoding:'utf8'}));

const absent=()=>({status:'absent'});
function input(now){
 const requestScope={worldId:'world-a',streetId:'street-a',namespace:'common-a',version:7,sourceStreetCode:'alpha'};
 return {review,requestScope,observedAtSeconds:now,prelockDrLast:absent(),common:{...requestScope,observedAtSeconds:now,files:{'dr-last':absent()}}};
}
test('B74 actual slime absent clock bytes and strict next-day JST schedule before street read and auth',()=>{
 for(const now of [6000000,64800,86400+50400,86400+46800]){
  const x=input(now),before=structuredClone({...x,review:null}),a=materializeScopedDragonClockInitializationEffect(x),o=oracle({now,drTime:null});
  assert.equal(a.ok,true);assert.deepEqual(a.clock,o.clock);assert.deepEqual(a.stages,o.trace);assert.equal(a.operations[0].bytes,o.stage);
  assert.deepEqual(a.operations.map(v=>v.kind),['write-stage','common-commit','common-unlock']);
  assert.equal(a.actorAuthenticated,false);assert.equal(a.preAuth,true);assert.equal(a.committable,false);assert.equal(a.atomic,false);
  assert.deepEqual({...x,review:null},before);
 }
});
test('B74 original clock stage and common commit precede rejected guest authentication',()=>{
 const now=6000000,a=materializeScopedDragonClockInitializationEffect(input(now)),o=oracle({now,drTime:null,rejectAuth:true});
 assert.equal(o.failed,true);assert.equal(o.stage,a.operations[0].bytes);
 assert.deepEqual(o.trace,a.stages.slice(0,-2));assert.equal(a.actorAuthenticated,false);
});
test('B74 conservative initialization denies present or unknown before or under lock and mismatched namespace',()=>{
 for(const f of [{status:'unknown'},{status:'present',bytes:'',mtime:0}]){
  const x=input(6000000);x.prelockDrLast=f;assert.equal(materializeScopedDragonClockInitializationEffect(x).ok,false);
  const y=input(6000000);y.common.files['dr-last']=f;assert.equal(materializeScopedDragonClockInitializationEffect(y).ok,false);
 }
 const x=input(6000000);x.common.version++;assert.throws(()=>materializeScopedDragonClockInitializationEffect(x),/scope/);
 const y=input(6000000);y.common.files.extra={status:'absent'};assert.throws(()=>materializeScopedDragonClockInitializationEffect(y),/observation/);
 const z=input(6000000);z.requestScope.actor='forged';assert.throws(()=>materializeScopedDragonClockInitializationEffect(z),/scope/);
});
