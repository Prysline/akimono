import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewDataWriteOutput,projectDataWriteOutput} from '../src/b-period-data-write-output.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources={write:read('write.cgi'),turn:read('inc-turn.cgi')};
const review=reviewDataWriteOutput(sources);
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
# First use the actual checked open on an isolated stage. Then attach a
# controlled tied sink to observe false PRINT/CLOSE return values; no real
# filesystem failure or commit is claimed by this injection.
my (@events,@prints);
my %failed=map{$_=>1}@{$x->{failedPrints}};
{package B89Sink;
 sub TIEHANDLE{my($class,$results,$failed,$closeOk,$events)=@_;return bless {results=>$results,failed=>$failed,closeOk=>$closeOk,events=>$events},$class}
 sub PRINT{my $s=shift;my $n=1+@{$s->{results}};my $ok=$s->{failed}{$n}?0:1;push @{$s->{results}},$ok;return $ok}
 sub CLOSE{my $s=shift;push @{$s->{events}},'close';return $s->{closeOk}?1:0}
}
my $originalOpen=\&OpenAndCheck;
my $originalWrite=\&DataWrite;
my $writeReturn;
{no warnings 'redefine';
 *OpenAndCheck=sub{$originalOpen->(@_);push @events,'checked-open';close(OUT) or die $!;tie *OUT,'B89Sink',\@prints,\%failed,$x->{closeOk},\@events or die 'tie';};
 *DataWrite=sub{push @events,'DataWrite';my $ret=$originalWrite->(@_);$writeReturn=$ret?1:0;push @events,'DataWrite-return';return $ret;};
 *WriteGuildData=sub{push @events,'WriteGuildData'};
 *RenewLog=sub{push @events,'RenewLog';die 'injected RenewLog stop' if $x->{stopAtRenewLog}};
 *DataCommitOrAbort=sub{push @events,'DataCommitOrAbort'};
 *UnLock=sub{push @events,'UnLock'};
}
my $turn=get('inc-turn.cgi');
my($tail)=$turn=~/(WriteGuildData\(\);\s*DataWrite\(\);\s*RenewLog\(\);\s*DataCommitOrAbort\(\);\s*undef \$TIMESPAN;\s*UnLock\(\);)\s*1;\s*$/s;
die 'source turn tail missing' unless $tail;
our $TIMESPAN=123;
my $tailOk=eval "package main;no strict;no warnings;\n$tail\n1;";
my $tailError=$@;
untie *OUT;
my @rows=map{my $s=$_;+{id=>0+$s->{id},money=>0+$s->{money},foundation=>0+$s->{foundation}}}@DT;
print $json->encode({events=>\@events,prints=>\@prints,rows=>\@rows,writeReturn=>$writeReturn,tailReturned=>$tailOk?1:0,tailError=>$tailError,timespanDefined=>defined($TIMESPAN)?1:0});
`;

const row=(id,status=1)=>({id,name:'shop-'+id,status,money:26,foundation:0,rank:100,rankingcount:0,profitstock:0,saletoday:0,taxtoday:0,paytoday:0,rankingyesterday:0});
const run=({rows,failedPrints=[],closeOk=true,stopAtRenewLog=false})=>{
  const o=JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify({rows,failedPrints,closeOk,stopAtRenewLog,nowSeconds:7000,maxMoney:25}),encoding:'utf8'}));
  const ids=rows.filter(r=>r.status).map(r=>r.id);
  assert.deepEqual(o.rows,ids.map(id=>({id,money:25,foundation:7000})));
  assert.equal(o.prints.length,5+9*ids.length);
  assert.deepEqual(o.prints,o.prints.map((_,i)=>failedPrints.includes(i+1)?0:1));
  assert.equal(o.writeReturn,Number(closeOk));
  const p=projectDataWriteOutput({review,sortedActiveIds:ids,headerPrintResults:o.prints.slice(0,5).map(Boolean),rowPrintResults:ids.map((id,i)=>({id,results:o.prints.slice(5+9*i,14+9*i).map(Boolean)})),closeResult:Boolean(o.writeReturn)});
  assert.equal(p.printAttempts,o.prints.length);
  assert.equal(p.failedPrints.length,failedPrints.length);
  assert.equal(p.sourceReturnTruthy,closeOk);
  assert.equal(p.committable,false);assert.equal(p.worldStateWritten,false);assert.equal(p.durabilityVerified,false);
  assert.equal(p.turnNextCall,'RenewLog');assert.equal(p.laterCallsGuaranteed,false);
  const prefix=['WriteGuildData','DataWrite','checked-open','close','DataWrite-return','RenewLog'];
  assert.deepEqual(o.events,stopAtRenewLog?prefix:[...prefix,'DataCommitOrAbort','UnLock']);
  assert.equal(o.tailReturned,Number(!stopAtRenewLog));assert.equal(o.timespanDefined,Number(stopAtRenewLog));
  return {o,p};
};
test('B89 unchecked header PRINT failure continues even with no active rows',()=>{
  const {p}=run({rows:[row(1,0)],failedPrints:[1,5]});
  assert.deepEqual(p.failedPrints,[{phase:'header',field:'lasttime-and-state'},{phase:'header',field:'separator'}]);
  assert.equal(p.sourceReturnTruthy,true);
});
test('B89 unchecked row PRINT failures do not skip later fields or active rows',()=>{
  const {p}=run({rows:[row(9),row(3),row(2,0)],failedPrints:[6,14,15,22,23]});
  assert.deepEqual(p.failedPrints,[{phase:'row',id:9,field:'index-fields'},{phase:'row',id:9,field:'newline'},{phase:'row',id:3,field:'index-fields'},{phase:'row',id:3,field:'user'},{phase:'row',id:3,field:'newline'}]);
});
test('B89 false CLOSE is DataWrite return but original turn continues',()=>{
  const {p}=run({rows:[row(1)],closeOk:false});
  assert.equal(p.failedPrints.length,0);assert.equal(p.sourceReturnTruthy,false);assert.equal(p.turnChecksDataWriteReturn,false);
});
test('B89 all PRINT and CLOSE false still attempt RenewLog; later throw stops tail',()=>{
  const {p,o}=run({rows:[row(1)],failedPrints:Array.from({length:14},(_,i)=>i+1),closeOk:false,stopAtRenewLog:true});
  assert.equal(p.failedPrints.length,14);assert.match(o.tailError,/injected RenewLog stop/);
});
test('B89 drift, missing result, wrong row order and unknown close fail closed',()=>{
  assert.throws(()=>reviewDataWriteOutput({...sources,turn:sources.turn+' '}),/source drift/);
  const x={review,sortedActiveIds:[1],headerPrintResults:Array(5).fill(true),rowPrintResults:[{id:1,results:Array(9).fill(true)}],closeResult:true};
  for(const patch of [{review:{}},{sortedActiveIds:[1,1]},{headerPrintResults:Array(5)},{rowPrintResults:[{id:2,results:Array(9).fill(true)}]},{rowPrintResults:[{id:1,results:Array(8).fill(true)}]},{closeResult:null}])assert.throws(()=>projectDataWriteOutput({...x,...patch}),/DataWrite output observation/);
});
