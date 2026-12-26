use strict;
use warnings;no warnings 'once';
our @DRAWS;our $DRAWN;
# rand(n) takes the next given sample (millionths), as the port does.
BEGIN {*CORE::GLOBAL::rand=sub (;$) {my $n=@_&&$_[0]?$_[0]:1;return CORE::rand($n) if !defined $DRAWN;die 'missing sample' if $DRAWN>=@DRAWS;return $DRAWS[$DRAWN++]/1000000*$n;};}
use utf8;
use JSON::PP;
use FindBin;
use lib $FindBin::Bin;
use OriginalGiftMapUseHarness;
use OriginalFullUseLostbookHarness;
use File::Temp qw(tempdir);

# Compiles all @@USE rows of the sea street with the original GetBuffer and
# runs the original CheckUseItem/UseItem on synthetic shops given on STDIN.
my $path=File::Spec->catfile($FindBin::Bin,'..','..','streets','watlas','custom','inc-item-data.cgi');
open my $fh,'<:encoding(UTF-8)',$path or die "rule file: $!";
my $dsl=do {local $/;<$fh>};close $fh;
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
  if($raw=~/^\s*funcb\s+(\w+)/){$main::g_use->{before_name}=$1;next;}
  if($raw=~/^\s*(needjob|needpoint)\s+(\S+)/){$main::g_use->{"own_$1"}=$2;next;}
  next if $raw=~/^\s*argmessage\s/;
  if($raw=~/^\s*func\s+(\w+)/){$main::g_use->{func}=$1;next;}
  my $l=OriginalGiftMapUseHarness::line_for_compiler($raw);
  next unless defined $l;
  next if $mode eq 'item'&&$l!~/^\s*(?:no|code|name|price|limit|scale)\s/i;
  main::GetBuffer($mode,$l);
}
my ($own)=$dsl=~/^\@\@FUNCITEM[^\n]*\n([\s\S]*?)^\@\@FUNCUPDATE/m;die 'functions' unless $own;
$own=~s/\@\@ITEMNO\s*"([^"]+)"/$no{$1}\/\/die "goods $1"/ge;
eval "package item; use utf8; no strict; no warnings;\n$own\n1;" or die $@;
# The files of the seas, fleets and voyages live in a directory of their own.
my $root=tempdir('akimono-sea-XXXXXX',TMPDIR=>1,CLEANUP=>1);mkdir "$root/$_" for qw(temp subdata);
($main::DATA_DIR,$main::TEMP_DIR,$main::SUBDATA_DIR,$main::FILE_EXT,$main::IMAGE_URL)=($root,"$root/temp","$root/subdata",'.cgi','img');
{my $p=File::Spec->catfile($FindBin::Bin,'..','..','streets','watlas','custom','inc-sea.cgi');open my $s,'<:encoding(UTF-8)',$p or die $!;local $/;my $sea=<$s>;close $s;
 eval "package main; no strict; no warnings;\n$sea" or die "sea $@";}
{no warnings 'redefine','once';
 *main::RequireFile=sub {1};*main::GetPath=sub {return "$main::DATA_DIR/$_[0].cgi" if @_==1;return join('/',@_).'.cgi';};
 *main::OpenAndCheck=sub {open(main::OUT,'>:encoding(UTF-8)',$_[0]) or die "$_[0] $!"};
 *main::GetTagImgKao=sub {"<kao $_[1]>"};*main::GetTagImgItemType=sub {''};*main::GetMarketStatusGraph=sub {int($_[0])};
 ($main::TB,$main::TR,$main::TDB,$main::TD,$main::TRE)=('','','',"\x{ff1a}",'%<br>');}
my %title=map {split /=/} split / /,"shipb=\x{9020}\x{8239}\x{5c4b} pirate=\x{6d77}\x{76dc} pros=\x{6d77}\x{8ecd}\x{53f8}\x{4ee4} explore=\x{5192}\x{96aa}\x{5bb6} trader=\x{8cbf}\x{6613}\x{5546}";
%main::JOBTYPE=%title;
sub put {my($name,$bytes)=@_;my $p=$name=~/^sea/?"$root/$name.cgi":"$root/subdata/$name.cgi";open my $o,'>:encoding(UTF-8)',$p or die $!;print $o $bytes;close $o;}
sub files {
  my %f;for my $d("$root","$root/temp","$root/subdata"){for my $p(glob "$d/*.cgi"){my($n)=$p=~m{([^/\\]+)\.cgi$};open my $o,'<:encoding(UTF-8)',$p or die $!;local $/;$f{$n}=<$o>;close $o;}}return \%f;
}
my $check=OriginalFullUseLostbookHarness::section(OriginalGiftMapUseHarness::source('use.cgi'),'CheckUseItem');
eval "package main; use utf8; no strict; no warnings;\n$check\n1;" or die $@;
my $rows=sub {[map {my @v=split /\t/;{no=>0+$no{$v[1]},count=>0+$v[0],proba=>0+$v[2],(($v[3]//'') ne ''?(message=>$v[3]):())}} @{$_[0]||[]}]};
my %jobcode=map {$main::g_define->{"job-$_"}=>$_} qw(shipb pirate pros explore trader);
my (%byid);
for my $u(@uses){
  $byid{$u->{itemno}.':'.$u->{no}}=$u;$u->{useRows}=$rows->($u->{use});$u->{getRows}=$rows->($u->{get});
  for my $j(@{$u->{job}}){my($name,$rule)=split /\t/,$j;my($var)=$rule=~m{^times/([\d.]+)$} or die 'job rule';$u->{jobs}{$jobcode{$name}//die 'job'}=$var;}
  $u->{own_needjob}=$jobcode{$u->{own_needjob}}//die 'needed job' if $u->{own_needjob};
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
$main::MAX_ITEM=88;$main::MAX_STOCK_TIME=259200;$main::LIMIT_EXP=3600;$main::USER='synthetic';%main::DTevent=();
@main::ITEM=@goods;
my @done;
for my $q(@{$req->{runs}}){
  my $u=$byid{"$q->{itemId}:$q->{useId}"} or die 'use';
  @DRAWS=@{$q->{draws}};$DRAWN=0;
  $main::NOW_TIME=$q->{now};
  $main::DT={%{$q->{shop}},item=>[@{$q->{shop}{item}}],exp=>{%{$q->{shop}{exp}}}};
  my @others=map {my $s=$_;+{%$s,exp=>{%{$s->{exp}||{}}},map {$_=>[@{$s->{$_}}]} qw(item showcase price)}} @{$q->{others}||[]};
  $main::DT->{$_}=[@{$main::DT->{$_}||[]}] for qw(showcase price);$main::DT->{user}={%{$main::DT->{user}||{}}};
  @main::DT=($main::DT,@others);%main::id2idx=map {$main::DT[$_]{id}=>$_} 0..$#main::DT;%main::GUILD=(aka=>["\x{7d05}\x{4e4b}\x{6703}"]);$main::STATE={safety=>$q->{safety}//5000};
  @item::ship=();unlink glob("$root/*.cgi"),glob("$root/temp/*.cgi"),glob("$root/subdata/*.cgi");put($_,$q->{files}{$_}) for keys %{$q->{files}||{}};
  @item::DT=@main::DT;$item::DT=$main::DT;@item::ITEM=@main::ITEM;@LOG=();@main::DTwholestore=@{$q->{wholesale}};
  # _job_use_<no>_<job>_, else _job_use_0_<job>_: int(time/rate), int(exptime/rate).
  my ($time,$exptime)=@$u{qw(time exptime)};
  my $rate=$u->{jobs}{$main::DT->{job}}//$byid{"$q->{itemId}:0"}{jobs}{$main::DT->{job}};
  if($rate){$_=int($_/$rate) for $time,$exptime;}
  no warnings 'redefine';
  my $before=$u->{before_name}//'';
  if($u->{local_before}){$before='before_probe';eval "package item; use utf8; no strict; no warnings; sub before_probe {\n$u->{local_before}\n}\n1;" or die $@;}
  my $U={no=>$u->{no},itemno=>$u->{itemno},param1=>$u->{param1},param2=>$u->{param2},param3=>$u->{param3},param4=>$u->{param4},name=>$u->{name},info=>$u->{info}//'',needjob=>$u->{own_needjob},needpoint=>$u->{own_needpoint},exp=>$u->{exp},needexp=>$u->{needexp},money=>$u->{money},time=>$time,exptime=>$exptime,
    use=>[map {{%$_}} @{$u->{useRows}}],functionbefore=>$before,arg=>{targetidx=>$q->{targetIndex}//0,message=>$q->{message},select=>$q->{select}},
    result=>{function=>$u->{func}//'',create=>[map {{%$_}} @{$u->{getRows}}],message=>{resultok=>$u->{okmsg}}}};
  my $ok=main::CheckUseItem($U);
  $item::USE=$U;my %prepared=(name=>$U->{name},info=>$U->{info},uses=>[map {{no=>0+$_->{no},count=>0+$_->{count}}} @{$U->{use}}],options=>$U->{argselect}//'');
  my $refused='';
  if($ok==1){eval {main::UseItem($U,$q->{count});1} or do {die $@ unless $@=~/^REFUSED:(.*)\n/;$refused=$1;};}
  my $r=$U->{result};
  my %exp=map {$_=>0+$main::DT->{exp}{$_}} keys %{$main::DT->{exp}};
  my $view=sub {my $s=$_[0];return undef unless $s;return {id=>0+$s->{id},exp=>{map {$_=>0+$s->{exp}{$_}} keys %{$s->{exp}}},money=>0+$s->{money},paytoday=>0+($s->{paytoday}//0),saletoday=>0+($s->{saletoday}//0),rank=>0+($s->{rank}//0),item=>[map {0+$_} @{$s->{item}}],showcasecount=>0+($s->{showcasecount}//0),
    showcase=>[map {0+$_} @{$s->{showcase}}],price=>[map {0+$_} @{$s->{price}}]};};
  push @done,{refused=>$refused,log=>[@LOG],returned=>$r->{function_return},own=>$view->($main::DT),shops=>[map {$view->($_)} @main::DT],prepared=>\%prepared,files=>files(),safety=>0+$main::STATE->{safety},job=>$main::DT->{job},
    user=>{map {$_=>"$main::DT->{user}{$_}"} keys %{$main::DT->{user}}},ok=>0+$ok,count=>0+($r->{count}//0),item=>[map {0+$_} @{$main::DT->{item}}],wholesale=>[map {0+$_} @main::DTwholestore],
    money=>0+$main::DT->{money},paytoday=>0+$main::DT->{paytoday},time=>0+$main::DT->{time},exp=>\%exp,
    useitem=>[map {[0+$_->[0],0+$_->[1]]} @{$r->{useitem}||[]}],usemsg=>$r->{usemsg}||[],
    additem=>[map {[0+$_->[0],0+$_->[1]]} @{$r->{additem}||[]}],addmsg=>$r->{addmsg}||[],ok_message=>$r->{message}{resultok},drawn=>$DRAWN};
}
binmode STDOUT,':raw';
print JSON::PP->new->utf8->canonical->encode({runs=>\@done,uses=>[map {my $u=$_;{
  itemId=>0+$u->{itemno},useId=>0+$u->{no},name=>$u->{name},info=>$u->{info}//'',scale=>$u->{scale},action=>$u->{action}//'',
  time=>0+$u->{time},exptime=>0+$u->{exptime},exp=>0+($u->{exp}//0),money=>0+($u->{money}//0),needExperience=>0+($u->{needexp}//0),
  arg=>$u->{arg}//'',needJob=>$u->{own_needjob}//'',needPoint=>0+($u->{own_needpoint}//0),params=>[map {"$_"} grep {defined $_&&$_ ne ''} @$u{qw(param1 param2 param3 param4)}],
  resultOk=>$u->{okmsg},resultNg=>$u->{ngmsg},uses=>$u->{useRows},creates=>$u->{getRows}}} @uses]});
