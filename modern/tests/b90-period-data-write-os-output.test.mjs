import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const cwd=new URL('./original-perl/',import.meta.url);
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);
my $json=JSON::PP->new->utf8;
my $x=$json->decode(do{local $/;<STDIN>});
our($DATA_DIR,$TEMP_DIR,$BACKUP_DIR,$FILE_EXT,$DATA_FILE,$LASTTIME_FILE,$LOCKED,$NOW_TIME,$BACKUP_TIME,$DTlasttime,$MAX_MONEY,$DTpeople,$DTnextid,$DTblockip,$DTTaxrate,$DTState,$STATE,$DTtown,@STATEnamelist,@DTindexnamelist,@DTwholestore,%DTevent,@DT,%id2idx,%name2idx);
$DATA_DIR=tempdir(CLEANUP=>1);$TEMP_DIR="$DATA_DIR/stage";$BACKUP_DIR="$DATA_DIR/backup";mkdir $TEMP_DIR or die $!;mkdir $BACKUP_DIR or die $!;
$FILE_EXT='.cgi';$DATA_FILE='play';$LASTTIME_FILE='lasttime';$LOCKED='';$NOW_TIME=$x->{nowSeconds};$MAX_MONEY=$x->{maxMoney};$BACKUP_TIME=3600;$DTlasttime=1234;$DTpeople=500000;$DTnextid=99;$DTblockip='';$DTTaxrate=0;$DTtown={};
sub GetPath{return @_==1?"$DATA_DIR/$_[0].cgi":"$_[0]/$_[1].cgi"}
sub put{my($p,$s)=@_;open my $h,'>:encoding(UTF-8)',$p or die $!;print {$h}$s;close $h or die $!}
sub get{my($p)=@_;open my $h,'<:encoding(UTF-8)',$p or die $!;local $/;return <$h>}
sub WriteErrorLog{die 'unexpected error'} sub l{return $_[0]} sub OutError{die $_[0]}
my $read=get('inc-func.cgi');my $detail=get('core-detail.cgi');
my($names)=$read=~/\@DTindexnamelist=\s*qw\s*\(([^)]*)\)/s;my($state)=$read=~/\@STATEnamelist=\s*qw\s*\(([^)]*)\)/s;
@DTindexnamelist=split /\s+/,$names=~s/^\s+|\s+$//gr;@STATEnamelist=split /\s+/,$state=~s/^\s+|\s+$//gr;
die 'schema drift' unless @DTindexnamelist==32&&@STATEnamelist==11;
my($point)=$read=~/(sub GetDTPoint\n\{.*?)(?=sub CheckUserPass)/s;
my($sort)=$detail=~/(sub SortDT\n\{.*?)(?=sub GetRankMessage)/s;
die 'source block missing' unless $point&&$sort;
my $auto=substr($read,index($read,'package AutoVar;'));
# Do not name this lexical $a or $b: string eval would capture it
# and shadow Perl sort's package comparator variables in frozen SortDT.
for my $sourceBlock($point,$sort,$auto){eval "package main;no strict;no warnings;\n$sourceBlock\n1;" or die $@}
require './write.cgi';require './lock.cgi';
$STATE={map{$_=>0}@STATEnamelist};@DTwholestore=(0)x79;
for my $in(@{$x->{rows}}){
 my %s=map{$_=>0}@DTindexnamelist;
 @s{keys %$in}=values %$in;
 $s{showcase}=[0];$s{price}=[100];$s{item}=[(0)x79];$s{itemyesterday}={};$s{itemtoday}={};$s{exp}={};$s{user}={};
 push @DT,\%s;
}
put(GetPath($BACKUP_DIR,'play'),'fresh');utime($NOW_TIME,$NOW_TIME,GetPath($BACKUP_DIR,'play')) or die $!;
put(GetPath('lasttime'),'clock');
# A Linux kernel ENOSPC sink, not a tied handle or fabricated return value.
# Only the isolated staging pathname is a symlink. No rename or real commit.
use Errno qw(ENOSPC);
my $stage=GetPath($TEMP_DIR,'play');
my $full=$x->{device} eq 'full';
die 'invalid device fixture' unless $full||$x->{device} eq 'regular';
if($full){die 'Linux /dev/full character device required' unless -c '/dev/full';symlink('/dev/full',$stage) or die $!;}
# Separate small-write probe on the same kind of sink, not instrumentation
# of the original PRINT calls. Its result must not be attributed to each
# DataWrite print. For a regular control use a separate temporary file.
my $probePath=$full?'/dev/full':"$DATA_DIR/probe";
open my $probe,'>:encoding(UTF-8)',$probePath or die $!;
my $selected=select($probe);$|=$x->{autoflush}?1:0;select($selected);
$!=0;my $probePrint=print {$probe} 'small';my $probePrintErrno=0+$!;
$!=0;my $probeClose=close($probe);my $probeCloseErrno=0+$!;
my @events;
my $originalOpen=\&OpenAndCheck;
my $originalWrite=\&DataWrite;
my($writeReturn,$writeErrno);
{no warnings 'redefine';
 *OpenAndCheck=sub{$originalOpen->(@_);push @events,'checked-open';if($x->{autoflush}){my $selected=select(OUT);$|=1;select($selected);}};
 *DataWrite=sub{push @events,'DataWrite';$!=0;my $ret=$originalWrite->(@_);$writeErrno=0+$!;$writeReturn=$ret?1:0;push @events,'DataWrite-return';return $ret;};
 *WriteGuildData=sub{push @events,'WriteGuildData'};
 *RenewLog=sub{push @events,'RenewLog'};
 *DataCommitOrAbort=sub{push @events,'DataCommitOrAbort'};
 *UnLock=sub{push @events,'UnLock'};
}
my $turn=get('inc-turn.cgi');
my($tail)=$turn=~/(WriteGuildData\(\);\s*DataWrite\(\);\s*RenewLog\(\);\s*DataCommitOrAbort\(\);\s*undef \$TIMESPAN;\s*UnLock\(\);)\s*1;\s*$/s;
die 'source turn tail missing' unless $tail;
our $TIMESPAN=123;
my $tailOk=eval "package main;no strict;no warnings;\n$tail\n1;";
my $tailError=$@;
my @rows=map{my $s=$_;+{id=>0+$s->{id},money=>0+$s->{money},foundation=>0+$s->{foundation}}}@DT;
my $bytes=$full?undef:get($stage);
print $json->encode({events=>\@events,rows=>\@rows,writeReturn=>$writeReturn,writeErrno=>$writeErrno,tailReturned=>$tailOk?1:0,tailError=>$tailError,timespanDefined=>defined($TIMESPAN)?1:0,probePrint=>$probePrint?1:0,probeClose=>$probeClose?1:0,probePrintErrno=>$probePrintErrno,probeCloseErrno=>$probeCloseErrno,enospc=>0+ENOSPC,stageIsSymlink=>-l $stage?1:0,bytes=>$bytes});
`;

const row=(id,status=1)=>({id,name:'shop-'+id,status,money:26,foundation:0,rank:100,rankingcount:0,profitstock:0,saletoday:0,taxtoday:0,paytoday:0,rankingyesterday:0});
function run(device,autoflush,rows=[row(9),row(3),row(2,0)]){
  const o=JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify({device,autoflush,rows,nowSeconds:7000,maxMoney:25}),encoding:'utf8'}));
  const ids=rows.filter(r=>r.status).map(r=>r.id);
  console.log('B90 OS OUTPUT OBSERVATION '+JSON.stringify({device,autoflush,probePrint:o.probePrint,probePrintErrno:o.probePrintErrno,probeClose:o.probeClose,probeCloseErrno:o.probeCloseErrno,enospc:o.enospc,writeReturn:o.writeReturn,writeErrno:o.writeErrno,events:o.events,rows:o.rows,stageIsSymlink:o.stageIsSymlink,tailReturned:o.tailReturned,stageBytes:o.bytes?.length??null}));
  assert.deepEqual(o.rows,ids.map(id=>({id,money:25,foundation:7000})));
  assert.deepEqual(o.events,['WriteGuildData','DataWrite','checked-open','DataWrite-return','RenewLog','DataCommitOrAbort','UnLock']);
  assert.equal(o.tailReturned,1);assert.equal(o.tailError,'');assert.equal(o.timespanDefined,0);
  assert.equal(o.stageIsSymlink,Number(device==='full'));
  return o;
}
test('B90 regular buffered output control reaches source return and writes active rows',()=>{
  const o=run('regular',false);
  assert.equal(o.probePrint,1);assert.equal(o.probeClose,1);assert.equal(o.writeReturn,1);
  const lines=o.bytes.trimEnd().split('\n');
  assert.equal(lines.length,10);assert.equal(lines[5],'//');
  assert.ok(lines[6].includes('shop-9'));assert.ok(lines[8].includes('shop-3'));assert.ok(!o.bytes.includes('shop-2'));
});
test('B90 actual Linux ENOSPC deferred to close leaves DataWrite false but tail continues',()=>{
  const o=run('full',false);
  assert.equal(o.probePrint,1);assert.equal(o.probeClose,0);assert.equal(o.probeCloseErrno,o.enospc);
  assert.equal(o.writeReturn,0);assert.equal(o.writeErrno,o.enospc);assert.equal(o.bytes,null);
});
test('B90 actual Linux ENOSPC on autoflushed print can still yield true DataWrite close',()=>{
  const o=run('full',true);
  assert.equal(o.probePrint,0);assert.equal(o.probePrintErrno,o.enospc);assert.equal(o.probeClose,1);
  assert.equal(o.writeReturn,1);assert.equal(o.bytes,null);
});
