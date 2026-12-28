use strict;
use warnings;
our @DRAWS;our $DRAWN;
# rand(n) takes the next given sample (millionths), as the port does.
BEGIN {*CORE::GLOBAL::rand=sub (;$) {my $n=@_&&$_[0]?$_[0]:1;die 'missing sample' if $DRAWN>=@DRAWS;return $DRAWS[$DRAWN++]/1000000*$n;};}
use utf8;
use JSON::PP;
use FindBin;
use lib $FindBin::Bin;
use OriginalGiftMapUseHarness;
use OriginalFullUseLostbookHarness;

# Compiles all @@USE rows of the udon street with the original GetBuffer and
# runs the original CheckUseItem/UseItem on synthetic shops given on STDIN.
my $path=File::Spec->catfile($FindBin::Bin,'..','..','streets','uron','custom','inc-item-data.cgi');
open my $fh,'<:encoding(UTF-8)',$path or die "rule file: $!";
my $dsl=do {local $/;<$fh>};close $fh;
# Approved corrections CORE-25: the cap of the swapped noodles looks at those
# noodles, and renaming udon says udon.
$dsl=~s/(\@\@ITEMNO"暗黑蕎麥麵"-1\]=2000 if \$DTS->\{item\}\[)\$itemno2-1/$1\@\@ITEMNO"暗黑蕎麥麵"-1/ or die 'soba cap';
$dsl=~s/(\@\@ITEMNO"暗黑烏龍麵"-1\]=2000 if \$DTS->\{item\}\[)\$itemno-1/$1\@\@ITEMNO"暗黑烏龍麵"-1/ or die 'udon cap';
$dsl=~s/(請先開發原創烏龍麵[\s\S]{0,400}?原創)蕎麥麵(的名稱變成)/$1烏龍麵$2/ or die 'udon name';
OriginalGiftMapUseHarness::bootstrap();
my ($define)=$dsl=~/^\@\@DEFINE\b[^\n]*\n([\s\S]*?)(?=^\@\@ITEM\b)/mi;
for my $line(split /\n/,$define){
  my $l=OriginalGiftMapUseHarness::line_for_compiler($line);
  main::GetBuffer('define',$l) if defined $l&&$l=~/^\s*(?:set|scale|job|itemusetimerate)\s/i;
}
my (@goods,@uses,%no,$mode,$local,%body);
my $close=sub {
  if($mode eq 'item'){$goods[$main::g_item->{no}]={%$main::g_item};$no{$main::g_item->{name}}=$no{$main::g_item->{code}}=$main::g_item->{no};}
  if($mode eq 'use'){push @uses,{%$main::g_use,local_before=>$body{funcb},local_func=>$body{func}};}
};
$mode='';
for my $raw(split /\n/,$dsl){
  if($local){if($raw=~/^\s*_local_\s*$/){$local=undef;}else{$body{$local}.=$raw."\n";}next;}
  if($raw=~/^\s*\@\@(ITEM|USE|EVENT|FUNC\w+|END)\b/i){
    my $kind=lc $1;$close->();$mode=$kind=~/^(item|use)$/?$kind:'';%body=();
    main::ClearBuffer($mode) if $mode;next;
  }
  next unless $mode;
  # _local_7 names the function of an earlier use and has no body here.
  if($raw=~/^\s*(funcb?|funci)\s+_local_(?:\(|\s|$)/){$local=$1;$body{$1}='';next;}
  # _local_7 is the block of the 7th use of the same goods.
  if($raw=~/^\s*func\s+_local_(\d+)/){$main::g_use->{local_of}=$1-1;next;}
  if($raw=~/^\s*func\s+(\w+)/){$main::g_use->{func}=$1;next;}
  my $l=OriginalGiftMapUseHarness::line_for_compiler($raw);
  next unless defined $l;
  next if $mode eq 'item'&&$l!~/^\s*(?:no|code|name|price|limit|scale)\s/i;
  main::GetBuffer($mode,$l);
}
my ($lostman)=$dsl=~/(^sub lostman\s*\n\{[\s\S]*?^\}\n)/m;
eval "package item; use utf8; no strict; no warnings;\n$lostman\n1;" or die $@;
my $check=OriginalFullUseLostbookHarness::section(OriginalGiftMapUseHarness::source('use.cgi'),'CheckUseItem');
eval "package main; use utf8; no strict; no warnings;\n$check\n1;" or die $@;
my $rows=sub {[map {my @v=split /\t/;{no=>0+$no{$v[1]},count=>0+$v[0],proba=>0+$v[2],(($v[3]//'') ne ''?(message=>$v[3]):())}} @{$_[0]||[]}]};
my %jobcode=map {$main::g_define->{"job-$_"}=>$_} qw(agri fish temp udon soba man black);
my (%byid);
for my $u(@uses){
  $byid{$u->{itemno}.':'.$u->{no}}=$u;$u->{useRows}=$rows->($u->{use});$u->{getRows}=$rows->($u->{get});
  for my $j(@{$u->{job}}){my($name,$rule)=split /\t/,$j;my($var)=$rule=~m{^times/(\w+)$} or die 'job rule';$u->{jobs}{$jobcode{$name}//die 'job'}=$main::g_define->{$var};}
}
my $func_sub=OriginalFullUseLostbookHarness::section(OriginalGiftMapUseHarness::source('inc-func.cgi'),'GetMoneyString');
my $inc=OriginalGiftMapUseHarness::source('core-inc-item.cgi');
my $item_subs=join "\n",map {OriginalFullUseLostbookHarness::section($inc,$_)} qw(WriteLog GetMoneyString);
our @LOG;
eval "package main; use utf8; no strict; no warnings; our \@term=('\x{ffe5}','');\nsub PushLog {push \@main::LOG,[0+\$_[0],0+\$_[1],\$_[2]];}\n$func_sub\npackage item;\n$item_subs\n1;" or die $@;
{no warnings 'redefine';*main::OutError=sub {die "REFUSED:".join(' ',@_)."\n";};}
for my $u(@uses){
  my $body=$u->{local_func};
  $body=$byid{"$u->{itemno}:$u->{local_of}"}{local_func} if defined $u->{local_of};
  next unless defined $body;
  $body=~s/\@\@ITEMNO\s*"([^"]+)"/$no{$1}\/\/die "goods $1"/ge;
  my $name="own_$u->{itemno}_$u->{no}";$u->{func}=$name;
  eval "package item; use utf8; no strict; no warnings;\nsub $name {\n$body\n}\n1;" or die "$name $@";
}
my $req=JSON::PP->new->utf8->decode(do {local $/;<STDIN>});
$main::MAX_ITEM=83;$main::MAX_STOCK_TIME=259200;$main::LIMIT_EXP=3600;$main::USER='synthetic';%main::DTevent=();
@main::ITEM=@goods;
my @done;
for my $q(@{$req->{runs}}){
  my $u=$byid{"$q->{itemId}:$q->{useId}"} or die 'use';
  @DRAWS=@{$q->{draws}};$DRAWN=0;
  $main::NOW_TIME=$q->{now};
  $main::DT={%{$q->{shop}},item=>[@{$q->{shop}{item}}],exp=>{%{$q->{shop}{exp}}}};
  my $other=$q->{other}?{%{$q->{other}},map {$_=>[@{$q->{other}{$_}}]} qw(item showcase price)}:undef;
  $main::DT->{$_}=[@{$main::DT->{$_}||[]}] for qw(showcase price);$main::DT->{user}={%{$main::DT->{user}||{}}};
  @main::DT=($main::DT,$other?$other:());@LOG=();@main::DTwholestore=@{$q->{wholesale}};
  # _job_use_<no>_<job>_, else _job_use_0_<job>_: int(time/rate), int(exptime/rate).
  my ($time,$exptime)=@$u{qw(time exptime)};
  my $rate=$u->{jobs}{$main::DT->{job}}//$byid{"$q->{itemId}:0"}{jobs}{$main::DT->{job}};
  if($rate){$_=int($_/$rate) for $time,$exptime;}
  no warnings 'redefine';
  my $before='';
  if($u->{local_before}){$before='before_probe';eval "package item; use utf8; no strict; no warnings; sub before_probe {\n$u->{local_before}\n}\n1;" or die $@;}
  my $U={no=>$u->{no},itemno=>$u->{itemno},param1=>$u->{param1},param2=>$u->{param2},exp=>$u->{exp},needexp=>$u->{needexp},money=>$u->{money},time=>$time,exptime=>$exptime,
    use=>$u->{useRows},functionbefore=>$before,arg=>{targetidx=>$q->{targetIndex}//0,message=>$q->{message}},
    result=>{function=>$u->{func}//'',create=>[map {{%$_}} @{$u->{getRows}}],message=>{resultok=>$u->{okmsg}}}};
  my $ok=main::CheckUseItem($U);
  my $refused='';
  if($ok==1){eval {main::UseItem($U,$q->{count});1} or do {die $@ unless $@=~/^REFUSED:(.*)\n/;$refused=$1;};}
  my $r=$U->{result};
  my %exp=map {$_=>0+$main::DT->{exp}{$_}} keys %{$main::DT->{exp}};
  my $view=sub {my $s=$_[0];return undef unless $s;return {rank=>0+($s->{rank}//0),item=>[map {0+$_} @{$s->{item}}],showcasecount=>0+($s->{showcasecount}//0),
    showcase=>[map {0+$_} @{$s->{showcase}}],price=>[map {0+$_} @{$s->{price}}]};};
  push @done,{refused=>$refused,log=>[@LOG],returned=>$r->{function_return},own=>$view->($main::DT),other=>$view->($other),job=>$main::DT->{job},
    user=>{map {$_=>"$main::DT->{user}{$_}"} keys %{$main::DT->{user}}},ok=>0+$ok,count=>0+($r->{count}//0),item=>[map {0+$_} @{$main::DT->{item}}],wholesale=>[map {0+$_} @main::DTwholestore],
    money=>0+$main::DT->{money},paytoday=>0+$main::DT->{paytoday},time=>0+$main::DT->{time},exp=>\%exp,
    useitem=>[map {[0+$_->[0],0+$_->[1]]} @{$r->{useitem}||[]}],usemsg=>$r->{usemsg}||[],
    additem=>[map {[0+$_->[0],0+$_->[1]]} @{$r->{additem}||[]}],addmsg=>$r->{addmsg}||[],ok_message=>$r->{message}{resultok},drawn=>$DRAWN};
}
binmode STDOUT,':raw';
print JSON::PP->new->utf8->canonical->encode({runs=>\@done,uses=>[map {my $u=$_;{
  itemId=>0+$u->{itemno},useId=>0+$u->{no},name=>$u->{name},info=>$u->{info}//'',scale=>$u->{scale},action=>$u->{action}//'',
  time=>0+$u->{time},exptime=>0+$u->{exptime},exp=>0+($u->{exp}//0),money=>0+($u->{money}//0),needExperience=>0+($u->{needexp}//0),
  arg=>$u->{arg}//'',params=>[map {"$_"} grep {defined $_&&$_ ne ''} @$u{qw(param1 param2 param3 param4)}],
  resultOk=>$u->{okmsg},resultNg=>$u->{ngmsg},uses=>$u->{useRows},creates=>$u->{getRows}}} @uses]});
