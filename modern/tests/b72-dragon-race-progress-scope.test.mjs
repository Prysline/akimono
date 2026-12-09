import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {reviewScopedDragonRaceProgress,materializeScopedDragonRaceProgressEffect} from '../src/b-dragon-race-progress-scope.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const pins={'slime':'2eccc7ccc5bc493596b51542509c0244795abdd0','inc-dr-edit2':'4085a0743b1a8e59d2d1eb0da62ca5af222f9f75','inc-dragon':'76bb00f247733630cbcc374a82f693638f653b71','drreadb':'1b13a1a855490c80c88b0fa117676c68b6440753','drreada':'01110533ae1a223f687f13b02f0aaeebd30c3155','drreadc':'f363bcdab6022581976b6b99dd5e095b51f5f238','drwrite':'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee','drlog':'e60cda027c87de25585ee59bf64a4cb24b9d1476'};
const read=name=>readFileSync(new URL('pinned-'+name+'.cgi',cwd));for(const [name,sha] of Object.entries(pins)){const b=read(name);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,name);}
const review=reviewScopedDragonRaceProgress({wrapper:read('slime').toString('utf8'),dragon:read('inc-dragon').toString('utf8'),config:readFileSync(new URL('../../_config.cgi',import.meta.url),'utf8'),auth:readFileSync(new URL('inc-func.cgi',cwd),'utf8'),handler:read('inc-dr-edit2').toString('utf8'),readA:read('drreada').toString('utf8'),readB:read('drreadb').toString('utf8'),readC:read('drreadc').toString('utf8'),writer:read('drwrite').toString('utf8'),log:read('drlog').toString('utf8')});
const perl=String.raw`use utf8; use JSON::PP; use File::Temp qw(tempdir);
our (@draws,@bounds);BEGIN {*CORE::GLOBAL::rand=sub {my($n)=@_;push @bounds,$n;die "NO_DRAW\n" unless @draws;return shift(@draws)*$n}}
my $in=JSON::PP->new->utf8->decode(do {local $/;<STDIN>});
our ($COMMON_DIR,$COTEMP_DIR,$MYDIR,$NOW_TIME,$DT,%id2idx,@DRTIME,@trace,$LOG_EXPIRE_TIME,$IMAGE_URL,$IMAGE_EXT,$i);
my $root=tempdir(CLEANUP=>1);$COMMON_DIR="$root/common";$COTEMP_DIR="$root/stage";mkdir $_ or die $! for ($COMMON_DIR,$COTEMP_DIR);
$MYDIR=$in->{street};$NOW_TIME=$in->{now};$LOG_EXPIRE_TIME=129600;@draws=@{$in->{draws}};$DT={id=>$in->{activeShopIds}[0]};
$IMAGE_URL='./image';$IMAGE_EXT='.png';$i=$in->{sourceGlobalIndex};my $idx=0;for my $id(@{$in->{activeShopIds}}){$id2idx{$id}=$idx++}
sub GetPath {"$_[0]/$_[1].cgi"}
sub put {my($p,$s)=@_;open my $h,'>:encoding(UTF-8)',$p or die $!;print {$h} $s;close $h or die $!}
sub get {my($p)=@_;return '' unless -e $p;open my $h,'<:encoding(UTF-8)',$p or die $!;my $s=do {local $/;<$h>};close $h;return $s//''}
put(GetPath($COMMON_DIR,'dra-dr'),$in->{dragonText});put(GetPath($COMMON_DIR,'dra-jk'),$in->{jockeyText});
for my $c(0,1){put(GetPath($COMMON_DIR,"dra-rd$c"),$in->{raceByCode}[$c]) if $in->{raceByCode}[$c] ne '';put(GetPath($COMMON_DIR,"dra-rlog$c"),$in->{raceLogByCode}[$c]) if defined $in->{raceLogByCode}[$c]}
if($in->{failAppend}){my $p=GetPath($COMMON_DIR,'dra-rlog'.($NOW_TIME>$in->{drTime}[2]?1:0));unlink $p if -e $p;mkdir $p or die $!}
sub l {my($s,@args)=@_;for my $j(0..$#args){my $n=$j+1;my $v=$args[$j]//'';$s=~s/%$n/$v/g}return $s}
sub OpenAndCheck {my($p)=@_;my($f)=$p=~/([^\/]+)\.cgi$/;push @trace,$f;die "B72_STAGE_FAILURE\n" if ($in->{failStage}//'') eq $f;open(OUT,'>:encoding(UTF-8)',$p) or die $!}
sub RenameAndCheck {rename($_[0],$_[1]) or die $!}
sub CoDataCA {push @trace,'common-commit';1}
sub CoUnLock {push @trace,'common-unlock';1}
require './pinned-inc-dragon.cgi';require './pinned-drreadb.cgi';require './pinned-drreada.cgi';require './pinned-drreadc.cgi';require './pinned-drwrite.cgi';require './pinned-drlog.cgi';@DRTIME=@{$in->{drTime}};
my $ok;
if($in->{outer}){
  undef $i;
  put(GetPath($COMMON_DIR,'dr-last'),'@DRTIME=('.join(',',@DRTIME).");\n1;\n");
  $ok=eval {do './pinned-slime.cgi'};
}else{$ok=do './pinned-inc-dr-edit2.cgi';}
my $error=$@;die "unexpected progress failure $error $!" unless $ok || ($in->{failStage} && $error =~ /B72_STAGE_FAILURE/);
sub CoLock {push @trace,'common-lock';1}
sub DataRead {push @trace,'street-read';1}
sub CheckUserPass {die 'expected guest allowed' unless $_[0]==1;push @trace,'guest-allowed-auth';1}
sub GetMenuTag {''}
sub OutSkin {push @trace,'render';1}
sub RequireFile {my($n)=@_;if($n eq 'inc-dragon.cgi'){require './pinned-inc-dragon.cgi'}
 elsif($n eq 'inc-dr-edit2.cgi'){my $ok=do './pinned-inc-dr-edit2.cgi';die($@||$!||'source race returned false') unless $ok}
 elsif($n eq 'inc-dragon-info.cgi'){push @trace,'view'}
 else{die "unexpected outer include $n"}return 1;}

my(@r,@log);for my $c(0,1){my $p=GetPath($COTEMP_DIR,"dra-rd$c");push @r,get(-e $p?$p:GetPath($COMMON_DIR,"dra-rd$c"));$p=GetPath($COMMON_DIR,"dra-rlog$c");push @log,(-f $p?get($p):undef);}
print JSON::PP->new->utf8->encode({failed=>$ok?JSON::PP::false:JSON::PP::true,globalIndexDefined=>defined($i)?JSON::PP::true:JSON::PP::false,raceCode=>0+$rcode,raceByCode=>\@r,raceLogByCode=>\@log,dragonText=>get(GetPath($COTEMP_DIR,'dra-dr')),jockeyText=>get(GetPath($COTEMP_DIR,'dra-jk')),drTime=>\@DRTIME,drLastText=>get(GetPath($COTEMP_DIR,'dr-last')),newLogText=>get(GetPath($COTEMP_DIR,'dra-log0')),drawBounds=>\@bounds,trace=>\@trace});
`;
const oracle=input=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(input),encoding:'utf8'}));
const RF='no dr birth fm color name ranch rcname stable stname jock jkname prize strate sp1 sp2 sp3 sp4 pop time str lose'.split(' ');
const now=6000000;
const row=(n,over={})=>RF.map(k=>({no:n,dr:n,birth:5000000,fm:0,color:n-1,name:'Dragon '+n,prize:n,strate:n-1,sp1:1000+n*100,sp2:1500-n*100,sp3:1000,sp4:1000,str:1,...over})[k]??'').join(',')+'\n';
const fixture=(over={})=>({street:'alpha',activeShopIds:[100],now,drTime:[now+100,now-1,now+100],dragonText:'',jockeyText:'',raceByCode:['1,0,0\n'+row(1)+row(2)+row(3),'0,0,0\n'],raceLogByCode:['old\n',null],draws:[.1,.2,.3,.5],...over});

const present=(bytes,mtime=now)=>({status:'present',bytes,mtime});
const absent=()=>({status:'absent'});
function scope(input,kind='guest'){
 const world={schema:'akimono.memory-world.v2',worldId:'world-a',streetId:'street-a',revision:7,nowSeconds:input.now-1,shops:[{id:100,status:1,name:'Owner'}]};
 const admission={worldId:world.worldId,streetId:world.streetId,revision:7,kind,...(kind==='player'?{shopId:100,ownerName:'Owner'}:{})};
 const commonScope={namespace:'common-a',version:11,sourceStreetCode:input.street};
 const drLast=present('@DRTIME=('+input.drTime.join(',')+');\n1;\n',input.now);
 const files={'dr-last':drLast};
 for(const c of [0,1]){files['dra-rd'+c]=input.raceByCode[c]===''?absent():present(input.raceByCode[c]);files['dra-rlog'+c]=input.raceLogByCode[c]===null?absent():present(input.raceLogByCode[c]);}
 const common={worldId:world.worldId,streetId:world.streetId,revision:7,observedAtSeconds:input.now,...commonScope,files,activeByStreet:{alpha:[100],beta:[100]}};
 return {review,world,admission,commonScope,common,observedAtSeconds:input.now,prelockDrLast:structuredClone(drLast),draws:input.draws};
}
function compare(input,kind){
 const x={...input,outer:true},args=scope(x,kind),before=structuredClone({...args,review:null});
 const a=materializeScopedDragonRaceProgressEffect(args),o=oracle(x);
 assert.equal(a.ok,true);assert.equal(o.failed,false);assert.equal(o.globalIndexDefined,false);assert.equal(a.raceCode,o.raceCode);assert.deepEqual(a.drawBounds,o.drawBounds);assert.deepEqual(a.nextDrTime,o.drTime);
 const stage=Object.fromEntries(a.operations.filter(v=>v.kind==='write-stage').map(v=>[v.file,v.bytes]));
 assert.deepEqual(stage,{['dra-rd'+a.raceCode]:o.raceByCode[a.raceCode],'dr-last':o.drLastText});
 const append=a.operations[a.drawBounds.length];assert.equal(append.kind,'append-live');assert.equal(append.file,'dra-rlog'+a.raceCode);
 assert.equal((x.raceLogByCode[a.raceCode]??'')+append.bytes,o.raceLogByCode[a.raceCode]);assert.equal(o.raceLogByCode[1-a.raceCode],x.raceLogByCode[1-a.raceCode]);
 assert.deepEqual(a.operations.slice(a.drawBounds.length+1).map(v=>v.kind==='write-stage'?v.file:v.kind),o.trace.slice(3,-2));
 assert.equal(o.newLogText,'');assert.deepEqual(a.payments,[]);assert.equal(a.atomic,false);assert.equal(a.committable,false);assert.equal(a.dataWrite,false);assert.equal(a.commentaryIsTrustedHtml,false);
 assert.deepEqual({...args,review:null},before);return {a,o};
}
test('B72 actual wrapper Race1–3 successive due observations preserve cumulative ranking, commentary and old clock',()=>{
 let x=fixture();
 for(let phase=1;phase<=3;phase++){
  const {a,o}=compare(x,phase===2?'player':'guest');assert.equal(a.phase,phase);
  assert.equal(a.nextDrTime[1],x.drTime[1]+(phase===3?21600:28800));
  if(phase===1)assert.deepEqual(a.drawBounds,[100,100,100,2]);else assert.deepEqual(a.drawBounds,[2]);
  x={...x,now:o.drTime[1]+1,drTime:[o.drTime[1]+100,o.drTime[1],o.drTime[1]+100],raceByCode:o.raceByCode,raceLogByCode:o.raceLogByCode,draws:[.5]};
 }
 assert.equal(x.raceByCode[0].split('\n')[0],'4,0,0');
});
test('B72 actual wrapper both due major, absent commentary, original global and one race only',()=>{
 const x=fixture({raceByCode:['0,0,0\n','1,9,1\n'+row(1)+row(2)+row(3)],drTime:[now+100,now-1,now-1],raceLogByCode:['other\n',null]});
 const {a}=compare(x);assert.equal(a.raceCode,1);assert.equal(a.commentaryContext,'frozen-source-text-undefined-global-i');
});
test('B72 frozen WriteRaceLog open failure continues and subsequent race stage failure keeps live append',()=>{
 const x=fixture(),{a,o}=compare(x);
 const failedOpen=oracle({...x,outer:true,failAppend:true});assert.equal(failedOpen.failed,false);assert.equal(failedOpen.raceLogByCode[0],null);assert.deepEqual(failedOpen.raceByCode,o.raceByCode);assert.equal(failedOpen.drLastText,o.drLastText);assert.deepEqual(failedOpen.drawBounds,a.drawBounds);assert.deepEqual(failedOpen.trace,o.trace);
 const failedStage=oracle({...x,outer:true,failStage:'dra-rd0'});assert.equal(failedStage.failed,true);assert.equal(failedStage.raceLogByCode[0],o.raceLogByCode[0]);assert.deepEqual(failedStage.raceByCode,x.raceByCode);assert.equal(failedStage.drLastText,'');assert.deepEqual(failedStage.trace,['common-lock','street-read','guest-allowed-auth','dra-rd0']);assert.deepEqual(failedStage.drawBounds,a.drawBounds);
 assert.equal(a.operations[a.drawBounds.length].openFailure,'source-continues-without-append');
});
test('B72 scoped progress refuses stale clock, unknown, wrong phase, training priority and forged actor',()=>{
 const x=fixture();
 for(const input of [fixture({drTime:[now-1,now-1,now-1]}),fixture({drTime:[now,now,now]}),fixture({raceByCode:['4,0,0\n','0,0,0\n']}),fixture({raceByCode:['','0,0,0\n']})])assert.equal(materializeScopedDragonRaceProgressEffect(scope(input)).ok,false);
 const a=scope(x);a.prelockDrLast.mtime--;assert.equal(materializeScopedDragonRaceProgressEffect(a).ok,false);
 const b=scope(x);b.common.files['dra-rlog1']={status:'unknown'};assert.equal(materializeScopedDragonRaceProgressEffect(b).ok,false);
 const c=scope(x,'player');c.admission.ownerName='Other';assert.throws(()=>materializeScopedDragonRaceProgressEffect(c),/admission/);
 const d=scope(x);d.common.activeByStreet.alpha=[];assert.throws(()=>materializeScopedDragonRaceProgressEffect(d),/directory/);
 const e=scope(x);e.common.version++;assert.throws(()=>materializeScopedDragonRaceProgressEffect(e),/version/);
 assert.throws(()=>materializeScopedDragonRaceProgressEffect(scope(fixture({draws:[]}))),/R4 race progress:/);
});
