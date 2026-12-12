import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const cwd=new URL('./original-perl/',import.meta.url);
const source=readFileSync(new URL('inc-func.cgi',cwd),'utf8');
assert.equal(createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex'),'e7a8add7b0291901e71fe797783b664dff1568a0');
// Run only frozen routines and fixed synthetic event modules in a temporary
// directory. No source-world paths, arbitrary event names or credentials.
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);
my $json=JSON::PP->new->utf8;
my $mode=$ARGV[0];
die 'unknown fixture' unless $mode eq 'lazy' || $mode eq 'events' || $mode eq 'failure';
our($DATA_DIR,$DATA_FILE,$MAX_ITEM,$ITEM_DIR,$DTlasttime,$DTpeople,$DTnextid,$DTblockip,$DTTaxrate,$DTState,$STATE,$DTtown,$DTusercount,@STATEnamelist,@DTindexnamelist,@DTwholestore,@DT,%DTevent,%id2idx,%name2idx,%name2pass,@loads);
$DATA_DIR=tempdir(CLEANUP=>1);$DATA_FILE='play';$ITEM_DIR='fixed';$MAX_ITEM=79;
sub GetPath {
 return "$DATA_DIR/play.cgi" if @_==1 && $_[0] eq 'play';
 die 'unreviewed event path' unless @_==3 && $_[0] eq 'fixed' && $_[1] eq 'event' && ($_[2] eq 'fixture-a' || $_[2] eq 'fixture-b' || $_[2] eq 'fixture-fail');
 return "$DATA_DIR/$_[2].pl";
}
sub OutError{die $_[0]}
open my $fh,'<:encoding(UTF-8)','inc-func.cgi' or die $!;
my $src=do{local $/;<$fh>};close $fh;
my($names)=$src=~/\@DTindexnamelist=\s*qw\s*\(([^)]*)\)/s;
my($state)=$src=~/\@STATEnamelist=\s*qw\s*\(([^)]*)\)/s;
@DTindexnamelist=split /\s+/,$names=~s/^\s+|\s+$//gr;
@STATEnamelist=split /\s+/,$state=~s/^\s+|\s+$//gr;
die 'schema drift' unless @DTindexnamelist==32 && @STATEnamelist==11;
my($dr)=$src=~/(sub DataRead\n\{.*?)(?=sub GetDTPoint)/s;
my($pt)=$src=~/(sub GetDTPoint\n\{.*?)(?=sub CheckUserPass)/s;
my $auto=substr($src,index($src,'package AutoVar;'));
die 'source block missing' unless $dr && $pt && $auto=~/^package AutoVar;/;
for my $block($dr,$pt,$auto){eval "package main;no strict;no warnings;\n$block\n1;" or die $@}
sub put {
 my($file,$bytes)=@_;
 open my $out,'>:encoding(UTF-8)',$file or die $!;
 print {$out} $bytes or die $!;close $out or die $!;
}
sub world {
 my($events,$user)=@_;
 my %s=map{$_=>0}@DTindexnamelist;
 @s{qw(id name rank pass)}=(7,'fixture',100,'synthetic');
 my @lines=('1234',join(',',500000,8,0,0,join(':',(0)x11)),join(',',(0)x79),$events,'townkey,townvalue','//',join(',',map{$s{$_}}@DTindexnamelist),"1,2:100,200:5,,0,:1,2:3,4:5,6:$user");
 put(GetPath('play'),join("\n",@lines)."\n");
}
local $SIG{ALRM}=sub{die 'guarded timeout'};
alarm 3;
if($mode eq 'lazy'){
 world('',"key\tvalue,other,second");DataRead();
 my $s=$DT[0];
 my $before={town=>tied($DTtown)?1:0,item=>tied($s->{item})?1:0,user=>tied($s->{user})?1:0};
 my $raw={town=>AutoVar::Get(\$DTtown),item=>AutoVar::Get(\$s->{item}),user=>AutoVar::Get(\$s->{user})};
 my $afterGet={town=>tied($DTtown)?1:0,item=>tied($s->{item})?1:0,user=>tied($s->{user})?1:0};
 my $materialized={town=>$DTtown,item=>$s->{item},user=>$s->{user}};
 my $afterFetch={town=>tied($DTtown)?1:0,item=>tied($s->{item})?1:0,user=>tied($s->{user})?1:0};
 my $immediate={showcase=>$s->{showcase},price=>$s->{price},yesterday=>$s->{itemyesterday},today=>$s->{itemtoday},exp=>$s->{exp}};
 # Replace a fresh tie without reading: STORE unties and keeps the new reference.
 world('','');DataRead();my $next=$DT[0];
 my $emptyUser={tied=>tied($next->{user})?1:0,value=>$next->{user}};
 $next->{item}=[9,8];
 print $json->encode({before=>$before,raw=>$raw,afterGet=>$afterGet,materialized=>$materialized,afterFetch=>$afterFetch,immediate=>$immediate,emptyUser=>$emptyUser,stored=>$next->{item},storedTied=>tied($next->{item})?1:0});
}elsif($mode eq 'events'){
 put("$DATA_DIR/fixture-a.pl",q{push @main::loads, ['a',scalar @main::DT,$main::DTlasttime];1;});
 put("$DATA_DIR/fixture-b.pl",q{push @main::loads, ['b',scalar @main::DT,$main::DTlasttime];1;});
 @DT=({id=>99},{id=>98});world('fixture-a,10,fixture-b,20','');DataRead();
 my @first=@loads;my $firstCount=$DTusercount;
 DataRead();
 print $json->encode({first=>\@first,all=>\@loads,firstCount=>$firstCount,secondCount=>$DTusercount,events=>\%DTevent});
}else{
 put("$DATA_DIR/fixture-fail.pl",q{die 'fixed synthetic require failure';});
 @DT=({id=>99});%id2idx=(99=>0);$DTtown='old-town';$DTusercount=42;
 world('fixture-fail,10','');
 my $ok=eval{DataRead();1};my $error=$@;
 print $json->encode({ok=>$ok?1:0,error=>$error,lasttime=>$DTlasttime,events=>\%DTevent,oldId=>$DT[0]{id},oldIndex=>$id2idx{99},oldTown=>$DTtown,oldCount=>$DTusercount});
}
alarm 0;
`;
function run(mode){
  return JSON.parse(execFileSync('perl',['-e',perl,mode],{cwd,encoding:'utf8',timeout:6000}));
}
test('B92 DataRead AutoVar preserves raw wire until actual FETCH and retains immediate arrays/maps',()=>{
  const p=run('lazy');
  assert.deepEqual(p.before,{town:1,item:1,user:1});
  assert.deepEqual(p.raw,{town:'townkey,townvalue',item:'5,,0,',user:'key\tvalue,other,second'});
  assert.deepEqual(p.afterGet,p.before);
  assert.deepEqual(p.materialized,{town:{townkey:'townvalue'},item:['5','','0'],user:{key:'value',other:'second'}});
  assert.deepEqual(p.afterFetch,{town:0,item:0,user:0});
  assert.deepEqual(p.immediate,{showcase:['1','2'],price:['100','200'],yesterday:{1:'2'},today:{3:'4'},exp:{5:'6'}});
  assert.deepEqual(p.emptyUser,{tied:0,value:{}});
  assert.deepEqual(p.stored,[9,8]);assert.equal(p.storedTied,0);
});
test('B92 DataRead requires fixed active-event modules before row reset and caches require within process',()=>{
  const p=run('events');
  assert.deepEqual(p.first.map(x=>x[0]).sort(),['a','b']);
  for(const entry of p.first)assert.deepEqual(entry.slice(1),[2,'1234']);
  assert.deepEqual(p.all,p.first);
  assert.equal(p.firstCount,1);assert.equal(p.secondCount,1);
  assert.deepEqual(p.events,{'fixture-a':'10','fixture-b':'20'});
});
test('B92 failed fixed event require leaves header updated but prior town and identity rows untouched',()=>{
  const p=run('failure');
  assert.equal(p.ok,0);assert.match(p.error,/fixed synthetic require failure/);
  assert.equal(p.lasttime,'1234');assert.deepEqual(p.events,{'fixture-fail':'10'});
  assert.equal(p.oldId,99);assert.equal(p.oldIndex,0);
  assert.equal(p.oldTown,'old-town');assert.equal(p.oldCount,42);
});
