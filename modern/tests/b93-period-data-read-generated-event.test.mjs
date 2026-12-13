import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const cwd=new URL('./original-perl/',import.meta.url);
for(const [file,pin] of [
  ['inc-func.cgi','e7a8add7b0291901e71fe797783b664dff1568a0'],
  ['inc-makeitem.cgi','1da8cce1e76ad6159325a37faec68efaa82c7f69'],
  ['../../../custom/inc-item-data.cgi','7a18185e98b32aee82ca1ce30d6f3c395157dbcb'],
]){
  const bytes=readFileSync(new URL(file,cwd));
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),pin);
}
// Fixed reviewed DSL subset only. The original compiler emits the event
// files; the original DataRead loads them from a temporary private directory.
// No arbitrary path/code input, no production codec or event dispatcher.
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);
my $json=JSON::PP->new->utf8;
my $selected=$ARGV[0];
die 'unreviewed case' unless $selected eq 'boom-posyon' || $selected eq 'priceup-yakusou';
our($DATA_DIR,$DATA_FILE,$FILE_EXT,$MAX_ITEM,$ITEM_DIR,$DTlasttime,$DTpeople,$DTnextid,$DTblockip,$DTTaxrate,$DTState,$STATE,$DTtown,$DTusercount,@STATEnamelist,@DTindexnamelist,@DTwholestore,@DT,%DTevent,%id2idx,%name2idx,%name2pass);
our(@ITEM,@EVENTMSG,%EVENT,@out_item,@out_event,@errormsg,@dispmsg,%g_define_event,$g_define);
$g_define={};$DATA_DIR=tempdir(CLEANUP=>1);$ITEM_DIR="$DATA_DIR/items";$DATA_FILE='play';$FILE_EXT='.cgi';$MAX_ITEM=79;
mkdir $ITEM_DIR or die $!;mkdir "$ITEM_DIR/event" or die $!;
sub readSource{my($p)=@_;open my $f,'<:encoding(UTF-8)',$p or die $!;my $s=do{local $/;<$f>};close $f;return $s;}
sub l{die 'unexpected compiler error: '.$_[0]}
sub OutError{die $_[0]}
sub GetFuncItemNo{die 'unexpected local callback compiler'}
my $compiler=readSource('inc-makeitem.cgi');
my $inc=readSource('inc-func.cgi');
my $dsl=readSource('../../../custom/inc-item-data.cgi');
sub extractBlock {
 my($source,$pattern,$label)=@_;
 $source=~$pattern or die "missing source block: $label";
 return $1;
}
my @blocks=(
 extractBlock($compiler,qr/(^sub GetTime\n\{[\s\S]*?^\}\n)(?=\nsub GetNumber)/m,'GetTime'),
 extractBlock($compiler,qr/(^sub GetNumber\n\{[\s\S]*?^\}\n)(?=\nsub GetTypeNumber)/m,'GetNumber'),
 extractBlock($compiler,qr/(^sub GetItemNumber\n\{[\s\S]*?^\}\n)(?=\nsub GetString)/m,'GetItemNumber'),
 extractBlock($compiler,qr/(^sub GetString\n\{[\s\S]*?^\}\n)(?=\nsub GetDefineString)/m,'GetString'),
 extractBlock($compiler,qr/(^sub OutEventData\n\{[\s\S]*?^\}\n)(?=\nsub GetFuncItemNo)/m,'OutEventData'),
 extractBlock($inc,qr/(^sub GetPath\n\{[\s\S]*?^\}\n)/m,'GetPath'),
 extractBlock($inc,qr/(sub DataRead\n\{.*?)(?=sub GetDTPoint)/s,'DataRead'),
 extractBlock($inc,qr/(sub GetDTPoint\n\{.*?)(?=sub CheckUserPass)/s,'GetDTPoint'),
 substr($inc,index($inc,'package AutoVar;'))
);
die 'extracted routine count drift' unless @blocks==9;
for my $block(@blocks){eval "package main;no strict;no warnings;\n$block\n1;" or die $@;}
my($names)=$inc=~/\@DTindexnamelist=\s*qw\s*\(([^)]*)\)/s;
my($state)=$inc=~/\@STATEnamelist=\s*qw\s*\(([^)]*)\)/s;
@DTindexnamelist=split /\s+/,$names=~s/^\s+|\s+$//gr;
@STATEnamelist=split /\s+/,$state=~s/^\s+|\s+$//gr;
die 'schema drift' unless @DTindexnamelist==32 && @STATEnamelist==11;
my @itemBlocks=split /^\s*\@\@ITEM\b[^\r\n]*\r?\n/mi,$dsl;shift @itemBlocks;
for my $block(@itemBlocks){
 my($id)=$block=~/^\s*no\s+(\d+)\b/m;
 my($name)=$block=~/^\s*name\s+([^\r\n#]+?)(?:\s*#.*)?$/m;
 my($code)=$block=~/^\s*code\s+([^\s#]+)/m;
 next unless defined($id)&&defined($name)&&defined($code);
 $name=~s/\s+$//;push @out_item,{no=>0+$id,name=>$name,code=>$code};
}
# Only selected event item names are needed; original GetItemNumber maps them.
die 'missing item declarations' unless @out_item;
my @eventBlocks=split /^\s*\@\@EVENT\b[^\r\n]*\r?\n/mi,$dsl;shift @eventBlocks;
for my $block(@eventBlocks){
 $block=~s/^\s*\@\@(ITEM|USE|EVENT|DEFINE|FUNC[A-Z]+|END)\b[\s\S]*$//mi;
 my($code)=$block=~/^\s*code\s+([^\s#]+)/mi;
 next unless defined($code)&&($code eq 'boom-posyon'||$code eq 'priceup-yakusou');
 my @starts=$block=~/^\s*start\s+([^\s#]+)/gmi;
 my %e=(code=>$code,startproba=>GetNumber($starts[-1]),group=>1,param=>[]);
 for my $line(split /\r?\n/,$block){
  if($line=~/^\s*param\s+([^\s#]+)\s+([^\s#]+)/i){push @{$e{param}},"$1\t$2";}
  elsif($line=~/^\s*(info|startmsg|endmsg|startfunc|endfunc|func|basetime|plustime)\s+([^#]+?)\s*(?:#.*)?$/i){
   my($k,$v)=(lc($1),$2);
   $e{$k eq 'func'?'nowfunc':$k}=($k eq 'basetime'||$k eq 'plustime')?GetTime($v):$v;
  }
 }
 die 'local callback out of scope' if grep{$_ eq '_local_'} values %e;
 push @out_event,\%e;
}
die 'selected source events drift' unless @out_event==2;
local $SIG{ALRM}=sub{die 'guarded original timeout'};alarm 3;
OutEventData();
die 'compiler errors' if @errormsg;
my $index=GetPath($ITEM_DIR,'event');require($index);
my @compiled=sort keys %EVENT;
my @files=map {my $p=GetPath($ITEM_DIR,'event',$_);die 'generated event missing' unless -f $p;$_} ('boom-posyon','priceup-yakusou');
my $selectedFile=GetPath($ITEM_DIR,'event',$selected);
my $generated=readSource($selectedFile);
@ITEM=(undef,map {{price=>1000+5*$_,popular=>5000+20*$_,point=>100+$_}} 1..79);
my @before=map {{%$_}} @ITEM[1..79];
my $herb=GetItemNumber('藥草');
die 'herb mapping' unless $herb==1;
my @world=('1234',join(',',500000,8,0,0,join(':',(0)x11)),join(',',(0)x79),"$selected,100",'//');
open my $fh,'>:encoding(UTF-8)',GetPath('play') or die $!;
print {$fh} join("\n",@world)."\n" or die $!;close $fh or die $!;
DataRead();
my @first=map {{%$_}} @ITEM[1..79];my @firstMessages=@EVENTMSG;
DataRead();my @second=map {{%$_}} @ITEM[1..79];
alarm 0;
print $json->encode({compiled=>\@compiled,files=>\@files,selected=>$selected,generated=>$generated,before=>\@before,first=>\@first,second=>\@second,messages=>\@firstMessages,afterMessages=>\@EVENTMSG,events=>\%DTevent,userCount=>$DTusercount,lasttime=>$DTlasttime,herb=>$herb});
`;
function run(code){
  return JSON.parse(execFileSync('perl',['-e',perl,code],{cwd,encoding:'utf8',timeout:6000}));
}
test('B93 actual compiler emits and DataRead requires a reviewed active EVENT once per process',()=>{
  const p=run('boom-posyon');
  assert.deepEqual(p.compiled,['boom-posyon']);
  assert.deepEqual(p.files,['boom-posyon','priceup-yakusou']);
  assert.match(p.generated,/push\(@EVENTMSG,/);
  assert.equal(p.herb,1);
  assert.equal(p.first[0].popular,Math.trunc(p.before[0].popular/1.5));
  assert.equal(p.first[0].point,p.before[0].point*2);
  assert.equal(p.first[0].price,p.before[0].price);
  assert.deepEqual(p.messages,['治療劑相關商品人氣提升']);
  assert.deepEqual(p.second,p.first);assert.deepEqual(p.afterMessages,p.messages);
  assert.deepEqual(p.events,{'boom-posyon':'100'});
  assert.equal(p.lasttime,'1234');assert.equal(p.userCount,0);
});
test('B93 disabled original EVENT omitted from compiled registry still emits raw module; raw DataRead is not runtime authorization',()=>{
  const p=run('priceup-yakusou');
  assert.deepEqual(p.compiled,['boom-posyon']);
  assert.deepEqual(p.files,['boom-posyon','priceup-yakusou']);
  assert.equal(p.first[0].price,p.before[0].price*2);
  assert.equal(p.first[0].popular,p.before[0].popular*2);
  assert.equal(p.first[0].point,p.before[0].point);
  assert.deepEqual(p.messages,['藥草供不應求，相關產品的價格上漲了']);
  assert.deepEqual(p.second,p.first);assert.deepEqual(p.afterMessages,p.messages);
  assert.deepEqual(p.events,{'priceup-yakusou':'100'});
});
