import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {reviewScopedDragonRaceFinish,materializeScopedDragonRaceFinishEffect} from '../src/b-dragon-race-finish-scope.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const pins={'inc-dr-edit2':'4085a0743b1a8e59d2d1eb0da62ca5af222f9f75','inc-dragon':'76bb00f247733630cbcc374a82f693638f653b71','drreadb':'1b13a1a855490c80c88b0fa117676c68b6440753','drreada':'01110533ae1a223f687f13b02f0aaeebd30c3155','drreadc':'f363bcdab6022581976b6b99dd5e095b51f5f238','drwrite':'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee','drlog':'e60cda027c87de25585ee59bf64a4cb24b9d1476'};
const read=name=>readFileSync(new URL('pinned-'+name+'.cgi',cwd));for(const [name,sha] of Object.entries(pins)){const b=read(name);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,name);}
const review=reviewScopedDragonRaceFinish({wrapper:read('slime').toString('utf8'),dragon:read('inc-dragon').toString('utf8'),config:readFileSync(new URL('../../_config.cgi',import.meta.url),'utf8'),auth:readFileSync(new URL('inc-func.cgi',cwd),'utf8'),handler:read('inc-dr-edit2').toString('utf8'),readA:read('drreada').toString('utf8'),readB:read('drreadb').toString('utf8'),readC:read('drreadc').toString('utf8'),writer:read('drwrite').toString('utf8'),log:read('drlog').toString('utf8')});
const perl=String.raw`use utf8; use JSON::PP; use File::Temp qw(tempdir);
our (@draws,@bounds,@events);BEGIN {*CORE::GLOBAL::rand=sub {my($n)=@_;push @bounds,$n;push @events,'draw:'.$n;die "NO_DRAW\n" unless @draws;return shift(@draws)*$n}}
my $in=JSON::PP->new->utf8->decode(do {local $/;<STDIN>});
our ($COMMON_DIR,$COTEMP_DIR,$MYDIR,$NOW_TIME,$DT,%id2idx,@DRTIME,@trace,$LOG_EXPIRE_TIME,$IMAGE_URL,$IMAGE_EXT,$i,$TZ_JST);
my $root=tempdir(CLEANUP=>1);$COMMON_DIR="$root/common";$COTEMP_DIR="$root/stage";mkdir $_ or die $! for ($COMMON_DIR,$COTEMP_DIR);
$MYDIR=$in->{street};$NOW_TIME=$in->{now};$LOG_EXPIRE_TIME=129600;@draws=@{$in->{draws}};$DT={id=>$in->{activeByStreet}{$MYDIR}[0]};$TZ_JST=32400;
$IMAGE_URL='./image';$IMAGE_EXT='.png';$i=$in->{sourceGlobalIndex};my $idx=0;for my $id(@{$in->{activeByStreet}{$MYDIR}}){$id2idx{$id}=$idx++}
sub GetPath {"$_[0]/$_[1].cgi"}
sub put {my($p,$s)=@_;open my $h,'>:encoding(UTF-8)',$p or die $!;print {$h} $s;close $h or die $!}
sub get {my($p)=@_;return '' unless -e $p;open my $h,'<:encoding(UTF-8)',$p or die $!;my $s=do {local $/;<$h>};close $h;return $s//''}
put(GetPath($COMMON_DIR,'dra-dr'),$in->{dragonText});put(GetPath($COMMON_DIR,'dra-jk'),$in->{jockeyText});put(GetPath($COMMON_DIR,'dra-rc'),$in->{ranchText});put(GetPath($COMMON_DIR,'dra-st'),$in->{stableText});for my $t(keys %{$in->{payoutByStreet}}){put(GetPath($COMMON_DIR,"drapay-$t"),$in->{payoutByStreet}{$t})}
for my $c(0,1){put(GetPath($COMMON_DIR,"dra-rd$c"),$in->{raceByCode}[$c]) if $in->{raceByCode}[$c] ne '';put(GetPath($COMMON_DIR,"dra-rlog$c"),$in->{raceLogByCode}[$c]) if defined $in->{raceLogByCode}[$c]}
for my $k(keys %{$in->{liveLogs}}){my $f=$in->{liveLogs}{$k};if(defined $f){my $p=GetPath($COMMON_DIR,$k);put($p,$f->{text});utime $f->{mtime},$f->{mtime},$p or die $!}}
if($in->{failPay}){my $p=GetPath($COMMON_DIR,'drapay-'.$in->{failPay});unlink $p if -f $p;mkdir $p or die $!}
if($in->{failCommentary}){my $p=GetPath($COMMON_DIR,'dra-rlog'.($NOW_TIME>$in->{drTime}[2]?1:0));unlink $p if -f $p;mkdir $p or die $!}
sub l {my($s,@args)=@_;for my $j(0..$#args){my $n=$j+1;my $v=$args[$j]//'';$s=~s/%$n/$v/g}return $s}
sub OpenAndCheck {my($p)=@_;my($f)=$p=~/([^\/]+)\.cgi$/;push @trace,$f;push @events,'stage:'.$f;die "B74_STAGE_FAILURE:$f\n" if ($in->{failStage}//'') eq $f;open(OUT,'>:encoding(UTF-8)',$p) or die $!}
sub RenameAndCheck {my($a,$b)=@_;my($f)=$a=~/([^\/]+)\.cgi$/;my($t)=$b=~/([^\/]+)\.cgi$/;push @events,'rename:'.$f.':'.$t;rename($a,$b) or die $!}
sub CoDataCA {push @trace,'common-commit';push @events,'common-commit';1}
sub CoUnLock {push @trace,'common-unlock';push @events,'common-unlock';1}
require './pinned-inc-dragon.cgi';require './pinned-drreadb.cgi';require './pinned-drreada.cgi';require './pinned-drreadc.cgi';require './pinned-drwrite.cgi';require './pinned-drlog.cgi';@DRTIME=@{$in->{drTime}};
{no warnings 'redefine';my $original=\&WritePayLog;*WritePayLog=sub{my($t,$id,$m)=@_;push @events,'pay:'.$t.':'.$id.':'.$m;$original->(@_);};}
my $ok=do './pinned-inc-dr-edit2.cgi';my $err=$@;die "unexpected finish failure $err $!" unless $ok || ($in->{failStage} && $err =~ /^B74_STAGE_FAILURE:/);
my(@r,@log);for my $c(0,1){my $p=GetPath($COTEMP_DIR,"dra-rd$c");push @r,get(-e $p?$p:GetPath($COMMON_DIR,"dra-rd$c"));$p=GetPath($COMMON_DIR,"dra-rlog$c");push @log,(-f $p?get($p):undef);}
my %pay;opendir(my $dir,$COMMON_DIR) or die $!;for my $f(readdir($dir)){if($f=~/^drapay-(.*)\.cgi$/){$pay{$1}=get("$COMMON_DIR/$f") if -f "$COMMON_DIR/$f"}}closedir($dir);
my %live;for my $k(qw(dra-log0 dra-log1 dra-log2)){my $p=GetPath($COMMON_DIR,$k);$live{$k}=-e $p?get($p):undef;}
my %stage;for my $k(qw(dra-dr dra-jk dra-rc dra-st dra-rd0 dra-rd1 dr-last dra-log0)){my $p=GetPath($COTEMP_DIR,$k);$stage{$k}=get($p) if -f $p;}
print JSON::PP->new->utf8->encode({failed=>$ok?JSON::PP::false:JSON::PP::true,error=>$err,stage=>\%stage,events=>\@events,liveLogs=>\%live,payoutByStreet=>\%pay,ranchText=>get(GetPath($COTEMP_DIR,'dra-rc')),stableText=>get(GetPath($COTEMP_DIR,'dra-st')),raceCode=>0+$rcode,raceByCode=>\@r,raceLogByCode=>\@log,dragonText=>get(GetPath($COTEMP_DIR,'dra-dr')),jockeyText=>get(GetPath($COTEMP_DIR,'dra-jk')),drTime=>\@DRTIME,drLastText=>get(GetPath($COTEMP_DIR,'dr-last')),newLogText=>get(GetPath($COTEMP_DIR,'dra-log0')),drawBounds=>\@bounds,trace=>\@trace});
`;
const oracle=input=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(input),encoding:'utf8'}));
const DF=["no","birth","fm","color","name","town","owner","stable","race","apt","sp","spp","sr","srp","ag","agp","pw","pwp","hl","hlp","fl","flp","con","wt","gr","prize","sdwin","g3win","g2win","g1win"],JF=["no","birth","name","town","owner","race","ahead","back","sp","sdwin","g3win","g2win","g1win"],SF=["no","birth","name","town","owner","emp","tr","con","wt","sp","sr","ag","pw","hl","fl","sdwin","g3win","g2win","g1win"],RC=["no","birth","name","town","owner","prize","sdwin","g3win","g2win","g1win"],RD=["no","dr","birth","fm","color","name","ranch","rcname","stable","stname","jock","jkname","prize","strate","sp1","sp2","sp3","sp4","pop","time","str","lose"];
const row=(keys,r)=>keys.map(k=>r[k]??'').join(',')+'\n';
const dragon=(n,over={})=>row(DF,{no:n,birth:5000000,fm:0,color:n-1,name:'Dragon '+n,town:n===2?'beta':'alpha',owner:100,stable:7,race:3,con:35,wt:40,gr:5,prize:0,...over});
const jockey=(over={})=>row(JF,{no:3,birth:5000000,name:'Jockey',town:'beta',owner:100,race:3,ahead:95,back:20,sp:0,...over});
const ranch=(over={})=>row(RC,{no:4,birth:5000000,name:'Ranch',town:'alpha',owner:100,prize:0,...over});
const stable=(over={})=>row(SF,{no:7,birth:5000000,name:'Stable',town:'alpha',owner:100,tr:95,con:80,wt:99,...over});
const entry=(n,over={})=>row(RD,{no:n,dr:n,birth:5000000,fm:0,color:n-1,name:'Dragon '+n,ranch:4,rcname:'Ranch',stable:7,stname:'Stable',jock:n===1?3:0,jkname:n===1?'Jockey':'',prize:0,strate:1,sp1:1000,sp2:1000,sp3:1000,sp4:1000,pop:n,time:100+n,str:1,lose:'実力不足',...over});
const now=6000000;
const fixture=(over={})=>({street:'alpha',activeByStreet:{alpha:[100],beta:[100]},now,drTime:[now+100,now-1,now+100],raceByCode:['4,0,0\n'+[1,2,3,4].map(n=>entry(n)).join(''),'0,0,0\n'],raceLogByCode:['old\n',null],dragonText:[1,2,3,4].map(n=>dragon(n)).join(''),jockeyText:jockey(),ranchText:ranch(),stableText:stable(),payoutByStreet:{alpha:'100\t500000\n'},draws:[.5,.9,.9,.9,.5],...over});

const present=(bytes,mtime=now)=>({status:'present',bytes,mtime});
const absent=()=>({status:'absent'});
const logs=['dra-log0','dra-log1','dra-log2'];
function scope(input,kind='guest'){
 const world={schema:'akimono.memory-world.v2',worldId:'world-a',streetId:'street-a',revision:7,nowSeconds:input.now-1,shops:[{id:100,status:1,name:'Owner'}]};
 const admission={worldId:world.worldId,streetId:world.streetId,revision:7,kind,...(kind==='player'?{shopId:100,ownerName:'Owner'}:{})};
 const commonScope={namespace:'common-a',version:11,sourceStreetCode:input.street};
 const clock=present('@DRTIME=('+input.drTime.join(',')+');\n1;\n',input.now);
 const files={'dr-last':clock};
 for(const [k,v] of [['dra-dr',input.dragonText],['dra-jk',input.jockeyText],['dra-rc',input.ranchText],['dra-st',input.stableText]])files[k]=v===''?absent():present(v);
 for(const c of [0,1]){files['dra-rd'+c]=input.raceByCode[c]===''?absent():present(input.raceByCode[c]);files['dra-rlog'+c]=input.raceLogByCode[c]===null?absent():present(input.raceLogByCode[c]);}
 for(const k of logs){const v=input.liveLogs[k];files[k]=v?present(v.text,v.mtime):absent();}
 for(const line of input.dragonText.split('\n').slice(0,-1)){const t=line.split(',')[5];files['drapay-'+t]=Object.hasOwn(input.payoutByStreet,t)?present(input.payoutByStreet[t]):absent();}
 const common={worldId:world.worldId,streetId:world.streetId,revision:7,observedAtSeconds:input.now,...commonScope,files,activeByStreet:input.activeByStreet};
 return {review,world,admission,commonScope,common,observedAtSeconds:input.now,prelockDrLast:structuredClone(clock),draws:input.draws};
}

const baseline=()=>fixture({liveLogs:{'dra-log0':{text:'old0\n',mtime:now-10},'dra-log1':{text:'old1\n',mtime:now-129601},'dra-log2':{text:'old2\n',mtime:now-200000}}});
function plan(x){const a=materializeScopedDragonRaceFinishEffect(scope(x));assert.equal(a.ok,true);assert.equal(a.atomic,false);assert.equal(a.committable,false);return a;}
test('B74 actual Race4 payout open failures do not abort, retry, refund or prevent later valid source effects',()=>{
 const x=baseline(),a=plan(x),ok=oracle(x);
 for(const street of ['alpha','beta']){
  const f=oracle({...x,failPay:street});assert.equal(f.failed,false);assert.deepEqual(f.events,ok.events);assert.deepEqual(f.drawBounds,ok.drawBounds);assert.deepEqual(f.stage,ok.stage);assert.deepEqual(f.raceLogByCode,ok.raceLogByCode);assert.deepEqual(f.liveLogs,ok.liveLogs);
  const expected={...ok.payoutByStreet};delete expected[street];assert.deepEqual(f.payoutByStreet,expected);
  assert.ok(a.operations.filter(v=>v.kind==='append-live'&&v.file==='drapay-'+street).every(v=>v.openFailure==='source-continues-without-append'));
 }
});
test('B74 actual Race4 stage failures preserve prefix payments, stop later weather or publication as source order dictates',()=>{
 const x=baseline(),a=plan(x),ok=oracle(x);
 const stages=a.operations.filter(v=>v.kind==='write-stage').map(v=>v.file);
 for(const file of stages){
  const f=oracle({...x,failStage:file});assert.equal(f.failed,true);assert.match(f.error,new RegExp('^B74_STAGE_FAILURE:'+file));
  const at=ok.events.indexOf('stage:'+file);assert.ok(at>=0);assert.deepEqual(f.events,ok.events.slice(0,at+1));
  const n=stages.indexOf(file),prefix=Object.fromEntries(stages.slice(0,n).map(k=>[k,ok.stage[k]]));assert.deepEqual(f.stage,prefix);
  assert.deepEqual(f.payoutByStreet,ok.payoutByStreet);
  assert.deepEqual(f.drawBounds,n<4?[8,20,20,20]:[8,20,20,20,2]);
  assert.deepEqual(f.raceLogByCode,n<4?x.raceLogByCode:ok.raceLogByCode);
  assert.deepEqual(f.liveLogs,file==='dra-log0'?ok.liveLogs:Object.fromEntries(logs.map(k=>[k,x.liveLogs[k].text])));
  assert.ok(!f.trace.includes('common-commit')&&!f.trace.includes('common-unlock'));
 }
});
test('B74 actual Race4 commentary open failure still stages and publishes all remaining source effects',()=>{
 const x=baseline(),a=plan(x),ok=oracle(x),f=oracle({...x,failCommentary:true});
 assert.equal(f.failed,false);assert.deepEqual(f.events,ok.events);assert.deepEqual(f.stage,ok.stage);assert.deepEqual(f.payoutByStreet,ok.payoutByStreet);assert.deepEqual(f.liveLogs,ok.liveLogs);
 assert.deepEqual(f.raceLogByCode,[null,x.raceLogByCode[1]]);
 assert.equal(a.operations.find(v=>v.kind==='append-live'&&v.file==='dra-rlog0').openFailure,'source-continues-without-append');
});
