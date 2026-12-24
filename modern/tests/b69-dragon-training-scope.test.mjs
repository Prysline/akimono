import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {projectDragonTrainingApprovedA as project} from '../src/original-r4-dragon-training.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const pins={'inc-dr-edit1':'e1b7319efb20ff56b5a2a04783906ca3b649bf2e','inc-dragon':'76bb00f247733630cbcc374a82f693638f653b71','drreadb':'1b13a1a855490c80c88b0fa117676c68b6440753','drreada':'01110533ae1a223f687f13b02f0aaeebd30c3155','drwrite':'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee','drlog':'e60cda027c87de25585ee59bf64a4cb24b9d1476'};
for(const [name,sha] of Object.entries(pins)){const b=readFileSync(new URL('pinned-'+name+'.cgi',cwd));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,name);}
const perl=String.raw`use utf8; use JSON::PP; use File::Temp qw(tempdir);
our (@draws,@bounds,@execution);BEGIN {*CORE::GLOBAL::rand=sub {my($n)=@_;push @execution,{kind=>'draw',bound=>$n};push @bounds,$n;die "NO_DRAW\n" unless @draws;return shift(@draws)*$n}}
my $in=JSON::PP->new->utf8->decode(do {local $/;<STDIN>});
our ($COMMON_DIR,$COTEMP_DIR,$MYDIR,$NOW_TIME,$DT,%id2idx,$TZ_JST,$LOG_EXPIRE_TIME,@DRTIME,@trace,$failStage);
my $root=tempdir(CLEANUP=>1);$COMMON_DIR="$root/common";$COTEMP_DIR="$root/stage";mkdir $_ or die $! for ($COMMON_DIR,$COTEMP_DIR);
$MYDIR=$in->{street};$NOW_TIME=$in->{now};$TZ_JST=32400;$LOG_EXPIRE_TIME=129600;$failStage=$in->{failStage};@draws=@{$in->{draws}};
my $i=0;for my $id(@{$in->{activeShopIds}}){$id2idx{$id}=$i++}$DT={id=>$in->{activeShopIds}[0]};
sub GetPath {"$_[0]/$_[1].cgi"}
sub put {my($p,$s)=@_;open my $h,'>:encoding(UTF-8)',$p or die $!;print {$h} $s;close $h or die $!}
sub get {my($p)=@_;return '' unless -e $p;open my $h,'<:encoding(UTF-8)',$p or die $!;my $s=do {local $/;<$h>};close $h;return $s//''}
put(GetPath($COMMON_DIR,'dra-dr'),$in->{dragonText});put(GetPath($COMMON_DIR,'dra-st'),$in->{stableText});put(GetPath($COMMON_DIR,'dra-rc'),$in->{ranchText});
for my $t(keys %{$in->{payoutByStreet}}){put(GetPath($COMMON_DIR,"drapay-$t"),$in->{payoutByStreet}{$t})}
sub l {my($s,@args)=@_;for my $j(0..$#args){my $n=$j+1;my $v=$args[$j]//'';$s=~s/%$n/$v/g}return $s}
sub OpenAndCheck {my($p)=@_;my($f)=$p=~/([^\/]+)\.cgi$/;push @trace,$f;die "STAGE_FAILURE\n" if $failStage&&$f eq 'dra-dr';open(OUT,'>:encoding(UTF-8)',$p) or die $!}
sub RenameAndCheck {rename($_[0],$_[1]) or die $!}
sub CoDataCA {push @trace,'common-commit';1}
sub CoUnLock {push @trace,'common-unlock';1}
require './pinned-inc-dragon.cgi';require './pinned-drreadb.cgi';require './pinned-drreada.cgi';require './pinned-drwrite.cgi';require './pinned-drlog.cgi';my $originalPay=\&WritePayLog;{no warnings 'redefine';*WritePayLog=sub {my($t,$id,$money)=@_;push @execution,{kind=>'payment',street=>$t//'',shopId=>defined($id)&&$id ne ''?0+$id:undef,amount=>0+$money};$originalPay->(@_)}};@DRTIME=@{$in->{drTime}};
my $ok=do './pinned-inc-dr-edit1.cgi';my $err=$@;die "unexpected training failure $err $!" unless $ok||$err eq "STAGE_FAILURE\n";
my %pay;opendir(my $dir,$COMMON_DIR) or die $!;for my $f(readdir($dir)){if($f=~/^drapay-(.*)\.cgi$/){$pay{$1}=get("$COMMON_DIR/$f")}}closedir($dir);
my $st=GetPath($COTEMP_DIR,'dra-st');
print JSON::PP->new->utf8->encode({execution=>\@execution,ok=>$ok?JSON::PP::true:JSON::PP::false,dragonText=>get(GetPath($COTEMP_DIR,'dra-dr')),liveDragon=>get(GetPath($COMMON_DIR,'dra-dr')),stableText=>get(-e $st?$st:GetPath($COMMON_DIR,'dra-st')),stableChanged=>-e $st?JSON::PP::true:JSON::PP::false,ranchText=>get(GetPath($COMMON_DIR,'dra-rc')),payoutByStreet=>\%pay,drawBounds=>\@bounds,drTime=>\@DRTIME,drLastText=>get(GetPath($COTEMP_DIR,'dr-last')),newLogText=>get(GetPath($COTEMP_DIR,'dra-log0')),trace=>\@trace});
`;
const oracle=input=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(input),encoding:'utf8'}));
const DF='no birth fm color name town owner stable race apt sp spp sr srp ag agp pw pwp hl hlp fl flp con wt gr prize sdwin g3win g2win g1win'.split(' ');
const SF='no birth name town owner emp tr con wt sp sr ag pw hl fl sdwin g3win g2win g1win'.split(' ');
const now=6000000,day=86400;
const row=(keys,r)=>keys.map(k=>r[k]??'').join(',')+'\n';
const dragon=(over={})=>row(DF,{no:1,birth:now-5*day,fm:0,color:0,name:'Dragon name',town:'alpha',owner:1,stable:7,race:0,apt:1400,sp:10,sr:10,ag:10,pw:10,hl:20,fl:10,con:99,wt:49,gr:75,...over});
const stable=(over={})=>row(SF,{no:7,birth:now-3*day,name:'Stable name',town:'beta',owner:1,emp:0,tr:20,con:25,wt:0,sp:1,sr:1,ag:0,pw:0,hl:0,fl:0,...over});
const fixture=(over={})=>({street:'alpha',activeShopIds:[1],now,drTime:[now-1,now+100,now+200],dragonText:dragon(),stableText:stable(),ranchText:'',payoutByStreet:{alpha:'1\t-100000\n'},draws:[.5,.5,0,0,.99,0,.99,.99,.99,.99,.99,.99],...over});

import {reviewScopedDragonTraining,materializeScopedDragonTrainingEffect} from '../src/b-dragon-training-scope.mjs';
import {projectDragonTrainingApprovedAWithTrace} from '../src/original-r4-dragon-training.mjs';
const read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources={auth:read('inc-func.cgi'),handler:read('pinned-inc-dr-edit1.cgi'),readA:read('pinned-drreada.cgi'),readB:read('pinned-drreadb.cgi'),writer:read('pinned-drwrite.cgi'),log:read('pinned-drlog.cgi'),wrapper:read('pinned-slime.cgi'),dragon:read('pinned-inc-dragon.cgi'),config:read('../../../_config.cgi')};
const review=reviewScopedDragonTraining(sources),present=(bytes,mtime=now-1)=>({status:'present',bytes,mtime});
function scoped(){
 const world={schema:'akimono.memory-world.v2',worldId:'world-a',streetId:'operating-a',revision:7,nowSeconds:now-1,shops:[{id:100,status:1,name:'Owner',money:7},{id:101,status:0,name:'Closed',money:-8}]};
 const admission={worldId:world.worldId,streetId:world.streetId,revision:7,kind:'guest'};
 const commonScope={namespace:'common-a',version:8,sourceStreetCode:'alpha'},clock=present('@DRTIME=('+[now-1,now-1,now-1].join(',')+');\n1;\n');
 const files={'dr-last':clock,'dra-dr':present(dragon({owner:100})),'dra-st':present(stable({owner:100})),'dra-rc':{status:'absent'},'dra-log0':{status:'absent'},'dra-log1':{status:'absent'},'dra-log2':{status:'absent'},'drapay-alpha':present('100\t-100000\n'),'drapay-beta':{status:'absent'}};
 return {review,world,admission,commonScope,common:{worldId:world.worldId,streetId:world.streetId,revision:7,observedAtSeconds:now,...commonScope,files,activeByStreet:{alpha:[100],beta:[100]}},observedAtSeconds:now,prelockDrLast:structuredClone(clock),draws:fixture().draws};
}
const original=x=>fixture({street:x.commonScope.sourceStreetCode,activeShopIds:x.world.shops.filter(s=>s.status===1).map(s=>s.id),now,drTime:[now-1,now-1,now-1],dragonText:x.common.files['dra-dr'].bytes??'',stableText:x.common.files['dra-st'].bytes??'',ranchText:x.common.files['dra-rc'].bytes??'',payoutByStreet:Object.fromEntries(Object.entries(x.common.files).filter(([k,v])=>k.startsWith('drapay-')&&v.status==='present').map(([k,v])=>[k.slice(7),v.bytes])),draws:x.draws,activeByStreet:x.common.activeByStreet});
function verify(x){
 const before=structuredClone(x.common),a=materializeScopedDragonTrainingEffect(x),input=original(x),o=oracle(input),old=project(input),traced=projectDragonTrainingApprovedAWithTrace(input);
 const {sourceExecutionTrace,...rest}=traced;assert.deepEqual(rest,old);assert.equal(o.ok,true);
 const p=a.sourcePayments;const raw=sourceExecutionTrace.map(v=>v.kind==='draw'?{kind:'draw',bound:v.bound}:{kind:'payment',street:p[v.ordinal].street,shopId:p[v.ordinal].shopId,amount:p[v.ordinal].amount});
 assert.deepEqual(raw,o.execution);assert.deepEqual(a.drawBounds,o.drawBounds);assert.deepEqual(a.nextDrTime,o.drTime);
 const attempted={...input.payoutByStreet};for(const v of p)attempted[v.street]=(attempted[v.street]??'')+v.bytes;assert.deepEqual(attempted,o.payoutByStreet);
 const actual={...input.payoutByStreet};for(const v of a.operations.filter(v=>v.kind==='append-live')){const t=v.file.slice(7);actual[t]=(actual[t]??'')+v.bytes;}assert.deepEqual(actual,old.payoutByStreet);
 for(const v of a.operations.filter(v=>v.kind==='write-stage'))assert.equal(v.bytes,{'dra-dr':o.dragonText,'dra-st':o.stableText,'dr-last':o.drLastText,'dra-log0':o.newLogText}[v.file]);
 assert.deepEqual(a.operations.filter(v=>v.kind==='write-stage'||v.kind.startsWith('common-')).map(v=>v.file??v.kind),o.trace);
 assert.deepEqual(a.expectedCommon,before);assert.deepEqual(x.common,before);assert.deepEqual(a.shops,x.world.shops);assert.equal(a.committable,false);assert.equal(a.atomic,false);assert.equal(a.dataWrite,false);return a;
}
test('B69 source guest trigger training priority, interleaved RNG and cross-street same-ID payments',()=>{
 const x=scoped(),a=verify(x);assert.deepEqual(a.operations.slice(0,5).map(v=>v.kind),['draw','draw','append-live','append-live','draw']);assert.equal(a.quarantinedPayments.length,0);assert.deepEqual(a.sourcePayments.map(v=>[v.street,v.shopId,v.amount]),[['alpha',100,-100000],['beta',100,100000],['beta',100,-200000]]);assert.equal(a.nextDrTime[1],now-1);
 x.admission={...x.admission,kind:'player',shopId:100,ownerName:'Owner'};verify(x);
});
test('B69 approved A local stale slot keeps debit and closure, quarantines empty recipient in original order',()=>{
 const x=scoped();x.common.files['dra-st']=present(stable({town:'alpha',owner:101}));delete x.common.files['drapay-beta'];x.common.files['dra-dr']=present(dragon({owner:100,gr:0}));x.draws=[.5,.5,0,0];const a=verify(x);
 assert.equal(a.quarantinedPayments[0].reason,'missing-source-recipient');assert.equal(a.operations[3].kind,'quarantine-payment-evidence');assert.equal(a.operations.find(v=>v.file==='dra-st').bytes,'');assert.ok(!a.operations.some(v=>v.file==='drapay-'));
});
test('B69 approved A foreign stale stable preserves source growth and quarantines income and maintenance',()=>{
 const x=scoped();x.common.activeByStreet.beta=[];x.common.files['dra-st']=present(stable({owner:101}));x.common.files['drapay-beta']=present('101\t-2\n');const a=verify(x);assert.deepEqual(a.quarantinedPayments.map(v=>v.amount),[100000,-200000]);assert.equal(a.operations.filter(v=>v.kind==='append-live').length,1);
});
test('B69 scope rejects stale clocks, unknown files, missing directory, foreign admission and source drift',()=>{
 const x=scoped();const denied={ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'};
 assert.deepEqual(materializeScopedDragonTrainingEffect({...x,prelockDrLast:present('different')}),denied);
 assert.deepEqual(materializeScopedDragonTrainingEffect({...x,common:{...x.common,files:{...x.common.files,'drapay-beta':{status:'unknown'}}}}),denied);
 const eq=present('@DRTIME=('+[now,now-1,now-1].join(',')+');\n1;\n');assert.deepEqual(materializeScopedDragonTrainingEffect({...x,prelockDrLast:eq,common:{...x.common,files:{...x.common.files,'dr-last':eq}}}),denied);
 assert.throws(()=>materializeScopedDragonTrainingEffect({...x,admission:{...x.admission,streetId:'foreign'}}),/admission/);
 assert.throws(()=>materializeScopedDragonTrainingEffect({...x,common:{...x.common,activeByStreet:{alpha:[100]}}}),/directory/);
 assert.throws(()=>reviewScopedDragonTraining({...sources,handler:sources.handler+'\n'}),/source drift/);
});
test('B69 original dragon stage failure retains prior live append and exact RNG/pay attempt order',()=>{
 const x=scoped(),a=verify(x),o=oracle({...original(x),failStage:true});assert.equal(o.ok,false);assert.equal(o.liveDragon,original(x).dragonText);assert.equal(o.dragonText,'');assert.deepEqual(o.trace,['dra-dr']);assert.deepEqual(o.drawBounds,a.drawBounds);assert.deepEqual(o.payoutByStreet,project(original(x)).payoutByStreet);assert.deepEqual(o.execution,oracle(original(x)).execution);
});
