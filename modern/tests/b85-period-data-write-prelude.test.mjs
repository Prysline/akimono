import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewDataWritePrelude,projectDataWritePrelude} from '../src/b-period-data-write-prelude.mjs';
import {reviewWorldWritePreconditions} from '../src/world-backup-preflight.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources={write:read('write.cgi'),lock:read('lock.cgi'),config:read('../../../_config.cgi')};
const review=reviewDataWritePrelude(sources);
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);
my $x=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});
our($DATA_DIR,$TEMP_DIR,$BACKUP_DIR,$FILE_EXT,$DATA_FILE,$LASTTIME_FILE,$LOCKED,$LOG_ERROR_FILE,$NOW_TIME,$BACKUP_TIME,$DTlasttime,@BACKUP_FILES);
$DATA_DIR=tempdir(CLEANUP=>1);$TEMP_DIR="$DATA_DIR/stage";$BACKUP_DIR="$DATA_DIR/backup";
mkdir $TEMP_DIR or die $!;mkdir $BACKUP_DIR or die $!;
$FILE_EXT='.cgi';$DATA_FILE='play';$LASTTIME_FILE='lasttime';$NOW_TIME=$x->{now};$BACKUP_TIME=3600;$DTlasttime=1234;
@BACKUP_FILES=qw(log0 log1 log2 guildbal play);
sub GetPath{return @_==1?"$DATA_DIR/$_[0].cgi":"$_[0]/$_[1].cgi"}
sub put{my($p,$s)=@_;open my $h,'>:encoding(UTF-8)',$p or die $!;print {$h}$s;close $h or die $!}
sub get{my($p)=@_;return undef unless -f $p;open my $h,'<:encoding(UTF-8)',$p or die $!;local $/;return <$h>//''}
sub WriteErrorLog{} sub l{return $_[0]} sub OutError{die "SOURCE_ERROR\n"}
$LOCKED=$x->{lock} eq 'empty'?'':"$DATA_DIR/owned-lock";
put($LOCKED,'held') if $x->{lock} eq 'present';
for my $n(@BACKUP_FILES){put(GetPath($n),"live-$n");put(GetPath($BACKUP_DIR,$n),"old-$n")}
my $bp=GetPath($BACKUP_DIR,'play');
if(defined $x->{mtime}){utime($x->{mtime},$x->{mtime},$bp) or die $!}else{unlink $bp or die $!}
unlink GetPath('log1') if $x->{missingSource};
my $clock=GetPath('lasttime');
if(!$x->{missingClock}){put($clock,'clock');utime(1,1,$clock) or die $!}
my $stage=GetPath($TEMP_DIR,'play');
if($x->{failOpen}){mkdir $stage or die $!}else{put($stage,'old-stage')}
require './write.cgi';require './lock.cgi';
open my $src,'<:encoding(UTF-8)','write.cgi' or die $!;my $s=do{local $/;<$src>};close $src;
my($prelude)=$s=~/(CheckLockStatus\(\);\s*DataFilesBackup\(\) if[^\n]*\n\s*utime\([^\n]*\n\s*OpenAndCheck\(GetPath\(\$TEMP_DIR,\$DATA_FILE\)\);)/;
die 'source prelude moved' unless $prelude;
eval "no strict;no warnings;sub OriginalPrelude {\n$prelude\n}1;" or die $@;
my($check,$backup,$open)=(\&CheckLockStatus,\&DataFilesBackup,\&OpenAndCheck);
my @events;my $clockAtOpen;
{no warnings 'redefine';
 *CheckLockStatus=sub{push @events,'lock';$check->(@_)};
 *DataFilesBackup=sub{push @events,'backup';$backup->(@_)};
 *OpenAndCheck=sub{push @events,'open';$clockAtOpen=-e $clock?0+(stat($clock))[9]:undef;$open->(@_)};
}
my $ok=eval{OriginalPrelude();1};die $@ unless $ok||$@ eq "SOURCE_ERROR\n";
close OUT if $ok;
print JSON::PP->new->utf8->encode({ok=>$ok?JSON::PP::true:JSON::PP::false,events=>\@events,clock=>-e $clock?0+(stat($clock))[9]:undef,clockAtOpen=>$clockAtOpen,stage=>get($stage),backup=>{map{$_=>get(GetPath($BACKUP_DIR,$_))}@BACKUP_FILES}});
`;
const oracle=x=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(x),encoding:'utf8'}));
const make=()=>({lock:'present',now:1000000,mtime:996399,missingClock:false,missingSource:false,failOpen:false});
function project(x,o){
 const passed=x.lock!=='missing',backup=o.events.includes('backup'),open=o.events.includes('open');
 return projectDataWritePrelude({review,lockState:x.lock,nowSeconds:x.now,
 ...(passed?{backupMtimeSeconds:x.mtime,backupReturned:backup?true:null,clockTouched:open&&o.clockAtOpen===1234,stageOpenAttempts:open?(o.ok?[true]:Array(6).fill(false)):null}:{})});
}
test('B85 actual missing owned lock stops before backup, timestamp or stage; empty lock is source only',()=>{
 const x={...make(),lock:'missing'},o=oracle(x),p=project(x,o);
 assert.equal(o.ok,false);assert.deepEqual(o.events,['lock']);assert.equal(o.clock,1);assert.equal(o.stage,'old-stage');assert.equal(o.backup.play,'old-play');assert.equal(p.stop,'lock-check');
 const y={...make(),lock:'empty'},q=oracle(y),v=project(y,q);
 assert.equal(q.ok,true);assert.deepEqual(q.events,['lock','backup','open']);assert.equal(v.lockCheckPassed,true);assert.equal(v.lockOwnershipVerified,false);assert.equal(v.committable,false);
 assert.equal(reviewWorldWritePreconditions({ownershipVerified:false,ownedLockPathExists:false,heldDepth:0,recoveryComplete:false,nowSeconds:y.now,backupMtimeSeconds:y.mtime}).allowNextIsolatedStep,false);
});
test('B85 source strict stat comparison and missing/future mtime are not the B15 safe gate',()=>{
 for(const [now,mtime,selected] of [[1000000,996399,true],[1000000,996400,false],[1000000,1000001,false],[1000000,null,true],[3600,null,false]]){
  const x={...make(),now,mtime},o=oracle(x),p=project(x,o);
  assert.equal(o.ok,true);assert.equal(p.backupRequested,selected);assert.deepEqual(o.events,selected?['lock','backup','open']:['lock','open']);
  assert.equal(o.backup.play,selected?'live-play':mtime===null?null:'old-play');assert.equal(o.clockAtOpen,1234);assert.equal(o.stage,'');assert.equal(p.reachedSerialization,true);
 }
});
test('B85 actual unchecked backup and utime failures continue to stage open without proof of safe copy',()=>{
 const x={...make(),missingSource:true,missingClock:true},o=oracle(x),p=project(x,o);
 assert.equal(o.ok,true);assert.deepEqual(o.events,['lock','backup','open']);assert.equal(o.backup.log1,'');assert.equal(o.backup.log2,'live-log2');
 assert.equal(o.clock,null);assert.equal(o.clockAtOpen,null);assert.equal(o.stage,'');assert.equal(p.backupReturned,true);assert.equal(p.backupCopiesVerified,false);
 assert.equal(p.clockTouched,false);assert.equal(p.stageTruncatesFile,true);assert.equal(p.reachedSerialization,true);
});
test('B85 actual stage open refusal leaves prior backups and clock effect, without serialization',()=>{
 const x={...make(),failOpen:true},o=oracle(x),p=project(x,o);
 assert.equal(o.ok,false);assert.deepEqual(o.events,['lock','backup','open']);assert.equal(o.backup.play,'live-play');assert.equal(o.clock,1234);assert.equal(o.clockAtOpen,1234);
 assert.equal(o.stage,null);assert.equal(p.stop,'stage-open');assert.equal(p.stageOpened,false);assert.equal(p.reachedSerialization,false);
});
test('B85 exact source and explicit observations fail closed without changing existing safety gate',()=>{
 assert.throws(()=>reviewDataWritePrelude({...sources,lock:sources.lock+'\n'}),/source drift/);
 const x={review,lockState:'present',nowSeconds:1000000,backupMtimeSeconds:996399};
 assert.throws(()=>projectDataWritePrelude({...x,lockState:'unknown'}),/definite lock/);
 assert.throws(()=>projectDataWritePrelude({...x,backupMtimeSeconds:undefined}),/definite backup/);
 assert.throws(()=>projectDataWritePrelude({...x,backupReturned:true,clockTouched:null}),/utime result/);
 assert.throws(()=>projectDataWritePrelude({...x,backupReturned:false,clockTouched:true}),/interrupted backup/);
 assert.equal(projectDataWritePrelude({...x,backupReturned:false}).stop,'backup-interrupted');
 assert.throws(()=>projectDataWritePrelude({...x,review:{committable:false}}),/source review/);
});
