import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {reviewScopedDragonRaceClosure,materializeScopedDragonRaceClosureEffect} from '../src/b-dragon-race-closure-scope.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const pins={'inc-dr-edit2':'4085a0743b1a8e59d2d1eb0da62ca5af222f9f75','inc-dragon':'76bb00f247733630cbcc374a82f693638f653b71','drreadb':'1b13a1a855490c80c88b0fa117676c68b6440753','drreada':'01110533ae1a223f687f13b02f0aaeebd30c3155','drreadc':'f363bcdab6022581976b6b99dd5e095b51f5f238','drwrite':'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee','drlog':'e60cda027c87de25585ee59bf64a4cb24b9d1476'};
const read=name=>readFileSync(new URL('pinned-'+name+'.cgi',cwd));for(const [name,sha] of Object.entries(pins)){const b=read(name);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,name);}
const review=reviewScopedDragonRaceClosure({wrapper:read('slime').toString('utf8'),dragon:read('inc-dragon').toString('utf8'),config:readFileSync(new URL('../../_config.cgi',import.meta.url),'utf8'),auth:readFileSync(new URL('inc-func.cgi',cwd),'utf8'),handler:read('inc-dr-edit2').toString('utf8'),readA:read('drreada').toString('utf8'),readB:read('drreadb').toString('utf8'),readC:read('drreadc').toString('utf8'),writer:read('drwrite').toString('utf8'),log:read('drlog').toString('utf8')});
const perl=String.raw`use utf8; use JSON::PP; use File::Temp qw(tempdir);
our (@draws,@bounds);BEGIN {*CORE::GLOBAL::rand=sub {my($n)=@_;push @bounds,$n;die "NO_DRAW\n" unless @draws;return shift(@draws)*$n}}
my $in=JSON::PP->new->utf8->decode(do {local $/;<STDIN>});
our ($COMMON_DIR,$COTEMP_DIR,$MYDIR,$NOW_TIME,$DT,%id2idx,@DRTIME,@trace,$LOG_EXPIRE_TIME);
my $root=tempdir(CLEANUP=>1);$COMMON_DIR="$root/common";$COTEMP_DIR="$root/stage";mkdir $_ or die $! for ($COMMON_DIR,$COTEMP_DIR);
$MYDIR=$in->{street};$NOW_TIME=$in->{now};$LOG_EXPIRE_TIME=129600;@draws=@{$in->{draws}};$DT={id=>$in->{activeShopIds}[0]};
my $i=0;for my $id(@{$in->{activeShopIds}}){$id2idx{$id}=$i++}
sub GetPath {"$_[0]/$_[1].cgi"}
sub put {my($p,$s)=@_;open my $h,'>:encoding(UTF-8)',$p or die $!;print {$h} $s;close $h or die $!}
sub get {my($p)=@_;return '' unless -e $p;open my $h,'<:encoding(UTF-8)',$p or die $!;my $s=do {local $/;<$h>};close $h;return $s//''}
put(GetPath($COMMON_DIR,'dra-dr'),$in->{dragonText});put(GetPath($COMMON_DIR,'dra-jk'),$in->{jockeyText});
for my $c(0,1){put(GetPath($COMMON_DIR,"dra-rd$c"),$in->{raceByCode}[$c]) if $in->{raceByCode}[$c] ne '';put(GetPath($COMMON_DIR,"dra-rlog$c"),$in->{raceLogByCode}[$c]) if defined $in->{raceLogByCode}[$c]}
for my $k (keys %{$in->{live}}){my $f=$in->{live}{$k};next unless defined $f;my $p=GetPath($COMMON_DIR,$k);put($p,$f->{text});utime($f->{mtime},$f->{mtime},$p) or die $!}
sub l {my($s,@args)=@_;for my $j(0..$#args){my $n=$j+1;my $v=$args[$j]//'';$s=~s/%$n/$v/g}return $s}
sub OpenAndCheck {my($p)=@_;my($f)=$p=~/([^\/]+)\.cgi$/;push @trace,$f;open(OUT,'>:encoding(UTF-8)',$p) or die $!}
sub RenameAndCheck {my($a,$b)=@_;my($from)=$a=~/([^\/]+)\.cgi$/;my($to)=$b=~/([^\/]+)\.cgi$/;push @trace,"rename:$from:$to";rename($a,$b) or die $!}
sub CoDataCA {push @trace,'common-commit';1}
sub CoUnLock {push @trace,'common-unlock';1}
require './pinned-inc-dragon.cgi';require './pinned-drreadb.cgi';require './pinned-drreada.cgi';require './pinned-drreadc.cgi';require './pinned-drwrite.cgi';require './pinned-drlog.cgi';@DRTIME=@{$in->{drTime}};
my $ok=do './pinned-inc-dr-edit2.cgi';die "unexpected closure failure $@ $!" unless $ok;
my(@r,@log);for my $c(0,1){my $p=GetPath($COTEMP_DIR,"dra-rd$c");push @r,get(-e $p?$p:GetPath($COMMON_DIR,"dra-rd$c"));$p=GetPath($COMMON_DIR,"dra-rlog$c");push @log,(-e $p?get($p):undef);}
print JSON::PP->new->utf8->encode({raceCode=>0+$rcode,raceByCode=>\@r,raceLogByCode=>\@log,dragonText=>get(GetPath($COTEMP_DIR,'dra-dr')),jockeyText=>get(GetPath($COTEMP_DIR,'dra-jk')),drTime=>\@DRTIME,drLastText=>get(GetPath($COTEMP_DIR,'dr-last')),newLogText=>get(GetPath($COTEMP_DIR,'dra-log0')),drawBounds=>\@bounds,trace=>\@trace});
`;
const oracle=input=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(input),encoding:'utf8'}));
const DF='no birth fm color name town owner stable race apt sp spp sr srp ag agp pw pwp hl hlp fl flp con wt gr prize sdwin g3win g2win g1win'.split(' ');
const JF='no birth name town owner race ahead back sp sdwin g3win g2win g1win'.split(' ');
const RF='no dr birth fm color name ranch rcname stable stname jock jkname prize strate sp1 sp2 sp3 sp4 pop time str lose'.split(' ');
const now=6000000,row=(keys,r)=>keys.map(k=>r[k]??'').join(',')+'\n';
const dragon=i=>row(DF,{no:i,birth:5000000,fm:0,color:0,name:'Dragon '+i,town:'alpha',owner:100,race:2,prize:i});
const jockey=i=>row(JF,{no:i,birth:5000000,name:'Jockey '+i,town:i===2?'alpha':'beta',owner:i===2?199:100,race:2});
const entry=i=>row(RF,{no:i,dr:i,birth:5000000,name:'Dragon '+i,jock:i,prize:i,sp1:1000,sp2:1000,sp3:1000,sp4:1000,str:1});
const fixture=(n,over={})=>({street:'alpha',activeShopIds:[100],now,drTime:[now+100,now-1,now+100],dragonText:Array.from({length:n},(_,i)=>dragon(i+1)).join(''),jockeyText:Array.from({length:n},(_,i)=>jockey(i+1)).join(''),raceByCode:['0,11,0\n'+Array.from({length:n},(_,i)=>entry(i+1)).join(''),'0,0,1\n'],raceLogByCode:['old race','other race'],draws:n<3?[.75]:n>10?Array(n).fill(.5):[],...over});

const present=(bytes,mtime=now)=>({status:'present',bytes,mtime});
const absent=()=>({status:'absent'});
const liveDefault={'dra-log0':{text:'current\n',mtime:now-10},'dra-log1':{text:'older\n',mtime:now-129601},'dra-log2':{text:'oldest\n',mtime:now-200000}};
function scope(input,kind='guest'){
 const world={schema:'akimono.memory-world.v2',worldId:'world-a',streetId:'street-a',revision:7,nowSeconds:now-1,shops:[{id:100,status:1,name:'Owner'}]};
 const admission={worldId:world.worldId,streetId:world.streetId,revision:7,kind,...(kind==='player'?{shopId:100,ownerName:'Owner'}:{})};
 const commonScope={namespace:'common-a',version:11,sourceStreetCode:input.street};
 const drLast=present('@DRTIME=('+input.drTime.join(',')+');\n1;\n');
 const files={'dr-last':drLast,'dra-dr':present(input.dragonText),'dra-jk':present(input.jockeyText)};
 for(const c of [0,1]){files['dra-rd'+c]=input.raceByCode[c]===''?absent():present(input.raceByCode[c]);files['dra-rlog'+c]=input.raceLogByCode[c]===null?absent():present(input.raceLogByCode[c]);}
 for(const [k,v] of Object.entries(input.live))files[k]=v===null?absent():present(v.text,v.mtime);
 const common={worldId:world.worldId,streetId:world.streetId,revision:7,observedAtSeconds:input.now,...commonScope,files,activeByStreet:{alpha:[100],beta:[100]}};
 return {review,world,admission,commonScope,common,observedAtSeconds:input.now,prelockDrLast:structuredClone(drLast),draws:input.draws};
}
function compare(input,kind){
 const x={...input,live:input.live??structuredClone(liveDefault)}, args=scope(x,kind), before=structuredClone({...args,review:null});
 const a=materializeScopedDragonRaceClosureEffect(args),o=oracle(x);
 assert.equal(a.ok,true);assert.equal(a.raceCode,o.raceCode);assert.deepEqual(a.drawBounds,o.drawBounds);assert.deepEqual(a.nextDrTime,o.drTime);
 const stage=Object.fromEntries(a.operations.filter(v=>v.kind==='write-stage').map(v=>[v.file,v.bytes]));
 assert.deepEqual(stage,{'dra-dr':o.dragonText,'dra-jk':o.jockeyText,['dra-rd'+a.raceCode]:o.raceByCode[a.raceCode],'dr-last':o.drLastText,'dra-log0':o.newLogText});
 const trace=a.operations.filter(v=>!['draw','unlink-live'].includes(v.kind)).map(v=>v.kind==='write-stage'?v.file:v.kind==='rename-live'?'rename:'+v.from+':'+v.to:v.kind);
 assert.deepEqual(trace,o.trace);assert.deepEqual(a.payments,[]);assert.equal(a.committable,false);assert.equal(a.atomic,false);assert.equal(a.dataWrite,false);
 const unlink=a.operations.filter(v=>v.kind==='unlink-live');assert.equal(unlink.length,x.raceLogByCode[a.raceCode]===null?0:1);assert.equal(o.raceLogByCode[a.raceCode],null);assert.equal(o.raceLogByCode[1-a.raceCode],x.raceLogByCode[1-a.raceCode]);
 if(unlink.length)assert.equal(a.operations[a.drawBounds.length].kind,'unlink-live');
 assert.deepEqual({...args,review:null},before);return a;
}
test('B71 scoped full Perl phase-zero cancellation and missing race preserve old deadline and log order',()=>{
 for(const n of [0,1,2]){const a=compare(fixture(n));assert.equal(a.nextDrTime[1],now-1+172800);assert.equal(a.rejectedDragonIds.length,n);}
 compare(fixture(0,{raceByCode:['','0,0,1\n'],raceLogByCode:[null,'other race']}));
});
test('B71 scoped full Perl closure normal and oversubscribed both due race, exact draws and log equality',()=>{
 for(const n of [3,10]){const a=compare(fixture(n),'player');assert.equal(a.selectedDragonIds.length,n);assert.deepEqual(a.drawBounds,[]);}
 const x=fixture(12), ordinary=compare(x);assert.deepEqual(ordinary.selectedDragonIds,[1,2,3,4,5,6,7,8,9,10]);
 const live=structuredClone(liveDefault);live['dra-log1'].mtime=now-129600;
 const major=compare({...x,live,drTime:[now+100,now-1,now-1],raceByCode:[x.raceByCode[1],x.raceByCode[0]]});
 assert.equal(major.raceCode,1);assert.deepEqual(major.selectedDragonIds,[12,11,10,9,8,7,6,5,4,3]);
 assert.equal(major.operations.some(v=>v.kind==='rename-live'),false);
});
test('B71 scoped closure refuses stale observation, training priority, nonzero phase and untrusted directory',()=>{
 const x={...fixture(3),live:structuredClone(liveDefault)};
 for(const input of [{...x,drTime:[now-1,now-1,now-1]},{...x,drTime:[now,now,now]},{...x,raceByCode:['1,0,0\n','0,0,0\n']}]){
  assert.equal(materializeScopedDragonRaceClosureEffect(scope(input)).ok,false);
 }
 const a=scope(x);a.prelockDrLast.mtime--;assert.equal(materializeScopedDragonRaceClosureEffect(a).ok,false);
 const b=scope(x);b.common.files['dra-log2']={status:'unknown'};assert.equal(materializeScopedDragonRaceClosureEffect(b).ok,false);
 const c=scope(x,'player');c.admission.ownerName='Other';assert.throws(()=>materializeScopedDragonRaceClosureEffect(c),/admission/);
 const d=scope(x);d.common.activeByStreet.alpha=[];assert.throws(()=>materializeScopedDragonRaceClosureEffect(d),/directory/);
 const e=scope(x);e.common.version++;assert.throws(()=>materializeScopedDragonRaceClosureEffect(e),/version/);
});
