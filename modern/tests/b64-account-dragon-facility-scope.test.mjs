import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewScopedDragonFacility,materializeScopedDragonFacilityEffect} from '../src/b-account-dragon-facility-scope.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources=Object.fromEntries(Object.entries({config:'../../../_config.cgi',auth:'inc-func.cgi',wrapper:'pinned-slime-s.cgi',dragon:'pinned-inc-dragon.cgi',ranch:'pinned-inc-dras-rcedit.cgi',stable:'pinned-inc-dras-stedit.cgi',jockey:'pinned-inc-dras-jkedit.cgi',readA:'pinned-drreada.cgi',readB:'pinned-drreadb.cgi',writer:'pinned-drwrite.cgi',pay:'pinned-drlog.cgi'}).map(([k,p])=>[k,read(p)]));
const review=reviewScopedDragonFacility(sources);
const f=(bytes,mtime=999999)=>({status:'present',bytes,mtime});
const absent=()=>({status:'absent'});
const shop=(id,name)=>({id,status:1,name,shopname:name+'店',money:2000000,lastlogin:900000});
const base=(kind='ranch-new')=>{
 const scope={worldId:'one',streetId:'standard',revision:5,observedAtSeconds:1000000,namespace:'dragon-common',version:8,sourceStreetCode:'alpha'};
 const file=kind==='ranch-new'?'dra-rc':kind==='jockey-new'?'dra-jk':'dra-st';
 const command=kind==='stable-large'?{kind,lar:0}:kind==='stable-new'?{kind,name:'abcdef',emp:5}:{kind,name:'abcdef'};
 return {review,world:{schema:'akimono.memory-world.v2',worldId:'one',streetId:'standard',revision:5,nowSeconds:999000,shops:[shop(100,'甲'),{id:103,status:0},shop(101,'乙')]},actor:{worldId:'one',streetId:'standard',revision:5,shopId:100,ownerName:'甲'},commonScope:{namespace:scope.namespace,version:8,sourceStreetCode:'alpha'},observedAtSeconds:1000000,common:{...scope,files:{[file]:absent(),'drapay-alpha':f('101\t500000\n'),'dra-log0':f('old\n',999000),'dra-log1':f('older\n',870400),'dra-log2':f('oldest\n',700000)}},body:{expectedRevision:5,command},draws:kind==='stable-new'?[0,.5,.99]:kind==='jockey-new'?[.5,.5]:[],checkNGName:()=>false};
};
// Execute actual frozen handlers and actual drlog/reader/writer, with
// isolated common and stage dirs. Capture partial live writes separately.
// Wrapper authentication/publication are controlled, not native authority.
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);
our(@draws,@bounds);BEGIN{*CORE::GLOBAL::rand=sub{my($n)=@_;push @bounds,$n;die "NO_DRAW" unless @draws;return shift(@draws)*$n}}
my $in=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});
our($COMMON_DIR,$COTEMP_DIR,$MYDIR,$NOW_TIME,$DT,%id2idx,%Q,$LOG_EXPIRE_TIME,@trace);
my $root=tempdir(CLEANUP=>1);$COMMON_DIR="$root/common";$COTEMP_DIR="$root/stage";mkdir $_ or die $! for($COMMON_DIR,$COTEMP_DIR);
$MYDIR=$in->{street};$NOW_TIME=$in->{now};$LOG_EXPIRE_TIME=36*3600;@draws=@{$in->{draws}};
my $i=0;for my $s(@{$in->{shops}}){$id2idx{$s->{id}}=$i++;$DT=$s if $s->{id}==$in->{actorId}}
my $kind=$in->{command}{kind};my $file=$kind eq 'ranch-new'?'dra-rc':$kind eq 'jockey-new'?'dra-jk':'dra-st';my $handler=$kind eq 'ranch-new'?'rcedit':$kind eq 'jockey-new'?'jkedit':'stedit';
%Q=(code=>$kind eq 'stable-large'?'large':'new',name=>$in->{command}{name},emp=>$in->{command}{emp},lar=>$in->{command}{lar});
sub GetPath {"$_[0]/$_[1].cgi"}
sub put {my($p,$s)=@_;open my $h,'>:encoding(UTF-8)',$p or die $!;print {$h}$s;close $h or die $!}
sub get {my($p)=@_;return undef unless -e $p;open my $h,'<:encoding(UTF-8)',$p or die $!;my $s=do{local $/;<$h>};close $h;return $s//''}
sub l {my($s,@args)=@_;for my $j(0..$#args){my $n=$j+1;$s=~s/%$n/$args[$j]/g}return $s}
sub CheckNGName {0} sub OutError {die "SOURCE_REFUSAL"}
sub basename {my($p)=@_;$p=~s{.*/}{};$p=~s{\.cgi$}{};return $p}
sub OpenAndCheck {my($p)=@_;push @trace,{kind=>'write-stage',file=>basename($p)};die "STAGE_FAILURE" if $in->{failStage}&&basename($p) eq $file;open(OUT,'>:encoding(UTF-8)',$p) or die $!}
sub RenameAndCheck {my($a,$b)=@_;push @trace,{kind=>'rename-live',from=>basename($a),to=>basename($b)};rename($a,$b) or die $!}
sub CoDataCA {push @trace,{kind=>'common-commit'};1}
for my $k(keys %{$in->{files}}){my $f=$in->{files}{$k};next unless $f->{status} eq 'present';my $p=GetPath($COMMON_DIR,$k);put($p,$f->{bytes});utime($f->{mtime},$f->{mtime},$p) or die $!}
# A directory at the real append target forces open to fail even as root.
# Do not stub WritePayLog or alter the frozen handler.
if($in->{failPayOpen}){my $p=GetPath($COMMON_DIR,"drapay-$MYDIR");die "pay fixture must be absent" if -e $p;mkdir $p or die $!}
require './pinned-inc-dragon.cgi';require './pinned-drreada.cgi';require './pinned-drreadb.cgi';require './pinned-drwrite.cgi';require './pinned-drlog.cgi';
my $ok=do "./pinned-inc-dras-$handler.cgi";my $err=$@;die "unexpected source $err $!" unless $ok||$err=~/STAGE_FAILURE/;
for my $o(@trace){$o->{bytes}=get(GetPath($COTEMP_DIR,$o->{file})) if $o->{kind} eq 'write-stage'}
my %live;for my $k(qw(dra-log0 dra-log1 dra-log2)){$live{$k}=get(GetPath($COMMON_DIR,$k))}
print JSON::PP->new->utf8->encode({ok=>$ok?JSON::PP::true:JSON::PP::false,payout=>$in->{failPayOpen}?undef:get(GetPath($COMMON_DIR,"drapay-$MYDIR")),payDirectory=>(-d GetPath($COMMON_DIR,"drapay-$MYDIR")?JSON::PP::true:JSON::PP::false),actor=>$DT,trace=>\@trace,drawBounds=>\@bounds,live=>\%live});`;
const apply=x=>{const {checkNGName,...rest}=x,before=structuredClone({...rest,review:null});const e=materializeScopedDragonFacilityEffect(x);assert.deepEqual({...rest,review:null},before);return e};
const oracle=(x,failStage=false,failPayOpen=false)=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify({street:x.commonScope.sourceStreetCode,now:x.observedAtSeconds,shops:x.world.shops.filter(s=>s.status===1),actorId:x.actor.shopId,files:x.common.files,command:x.body.command,draws:x.draws,failStage,failPayOpen}),encoding:'utf8'}));
function compare(x){
 const a=apply(x),o=oracle(x);assert.equal(o.ok,true);assert.deepEqual(a.operations.slice(1),o.trace);
 assert.equal(o.payout,(x.common.files['drapay-alpha'].bytes??'')+a.operations[0].bytes);
 assert.deepEqual(a.drawBounds,o.drawBounds);assert.deepEqual(a.drawBounds,x.draws.map(()=>15));assert.deepEqual(a.shops,x.world.shops);assert.deepEqual(o.actor,x.world.shops[0]);
 assert.equal(a.dataWrite,false);assert.equal(a.atomic,false);assert.equal(a.committable,false);return a;
}
test('B64 ranch and stable source payments append before common stage, preserve local money and source log equality',()=>{
 for(const kind of ['ranch-new','stable-new','jockey-new']){
  const x=base(kind),a=compare(x);assert.equal(a.operations[0].file,'drapay-alpha');assert.equal(a.operations[0].bytes,kind==='ranch-new'?'100\t-1000000\n':'100\t-500000\n');
  assert.equal(a.operations.at(-2).file,'dra-log0');assert.ok(a.operations.at(-2).bytes.endsWith('old\n'));assert.equal(a.operations[0].openFailure,'source-continues-without-append');
 }
});
test('B64 source log rotation keeps live rename order and stable enlargement has no log writes',()=>{
 const x=base();x.common.files['dra-log1'].mtime--;const a=compare(x);
 assert.deepEqual(a.operations.slice(2,4),[{kind:'rename-live',from:'dra-log1',to:'dra-log2'},{kind:'rename-live',from:'dra-log0',to:'dra-log1'}]);
 const y=base('stable-large');y.common.files['dra-st']=f([3,999999,'Stable ranch','alpha',100,0,0,0,0,1,0,0,0,0,0,0,0,0,0].join(',')+'\n');
 const b=compare(y);assert.deepEqual(b.operations.map(o=>o.kind),['append-live','write-stage','common-commit']);assert.equal(b.operations[1].bytes.split(',')[9],'2');
});
test('B64 actual payment survives a failed facility stage, no source atomicity or immediate debit',()=>{
 const x=base(),a=apply(x),o=oracle(x,true);
 assert.equal(o.ok,false);assert.equal(o.payout,x.common.files['drapay-alpha'].bytes+a.operations[0].bytes);assert.equal(o.trace.length,1);assert.equal(o.trace[0].file,'dra-rc');assert.equal(o.trace[0].bytes,null);assert.deepEqual(o.actor,x.world.shops[0]);
});
test('B64 common version and actor street identity, unknown and absent observations remain distinct',()=>{
 const x=base();for(const patch of [{version:7},{sourceStreetCode:'beta'},{namespace:'other'},{worldId:'other'},{streetId:'other'},{revision:4}])assert.throws(()=>apply({...x,common:{...x.common,...patch}}),/scope|version/);
 assert.throws(()=>apply({...x,actor:{...x.actor,ownerName:'乙'}}),/owner scope/);
 for(const k of Object.keys(x.common.files)){const y={...x,common:{...x.common,files:{...x.common.files,[k]:{status:'unknown'}}}};assert.equal(apply(y).code,'ACCOUNT_TRANSITION_NOT_REVIEWED')}
 const y=base();y.common.files['drapay-alpha']=absent();const a=compare(y);assert.equal(a.expectedCommon.files['drapay-alpha'].status,'absent');
 assert.throws(()=>apply({...x,body:{...x.body,command:{...x.body.command,amount:0}}}),/selection/);
 assert.throws(()=>reviewScopedDragonFacility({...sources,auth:sources.auth+'\n'}),/source drift/);
});

test('B65 actual payout append open failure still stages facility and log then reaches common commit',()=>{
 const x=base();x.common.files['drapay-alpha']=absent();
 const a=apply(x),o=oracle(x,false,true);
 assert.equal(o.ok,true);assert.equal(o.payDirectory,true);assert.equal(o.payout,null);
 assert.equal(a.operations[0].openFailure,'source-continues-without-append');
 assert.deepEqual(a.operations.slice(1),o.trace);
 assert.deepEqual(a.drawBounds,[]);assert.deepEqual(o.drawBounds,[]);
 assert.deepEqual(o.actor,x.world.shops[0]);assert.deepEqual(a.shops,x.world.shops);
 assert.equal(a.dataWrite,false);assert.equal(a.atomic,false);assert.equal(a.committable,false);
});
