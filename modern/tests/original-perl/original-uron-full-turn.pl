use strict;
use warnings;
use utf8;
use JSON::PP;
use FindBin;
use File::Temp ();
use File::Copy ();

# Whole turns of the udon street by the original program: its rule files are
# compiled by the original inc-makeitem.cgi into a temporary folder, then its
# own inc-turn.cgi runs with the original settlement, market and closing code.
# Shops, times and random samples come on STDIN. "l" returns the frozen
# zh_TW wording of the few lines that JavaScript logs already translated.
my $here=$FindBin::Bin;my $street="$here/../../streets/uron/custom";
sub text {open my $f,'<:encoding(UTF-8)',$_[0] or die "$_[0] $!";local $/;my $t=<$f>;$t=~s/\r\n/\n/g;return $t;}
BEGIN {no warnings 'redefine';*CORE::GLOBAL::rand=sub (;$) {return main::Sample($_[0]||1);};}
our (@S,$U,@LOG,@CLOSED);
sub Sample {
  my $n=shift;die 'missing sample' if $U>=@S;my ($value,$range)=@{$S[$U++]};
  if($range!=1000000){die "sample $n for $range" if $n!=$range;return $value;}
  return $value/1000000*$n;
}
my %wording=('経営者不在'=>'沒有上線','%1が経営者不在のため閉店しました。'=>'%1因為沒有上線所以店鋪被關閉了。','ドラゴンレースの収支'=>'賽龍收支');
sub l {my ($t,@v)=@_;$t=$wording{$t}//$t;$t=~s/%(\d)/$v[$1-1]/g;return $t;}
sub OutHeader {}
sub OutError {die "OutError @_"}
sub settings {
  my $t=text("$here/../../../_config.cgi");$t=~s/^sub RequireFile\n\{[\s\S]*?^\}\n//m or die 'config';
  eval "no strict; no warnings;\n$t" or die "config $@";
  no strict 'vars';no warnings 'once';$CUSTOM_DIR='./custom';$MYDIR='uron';@term=("\x{ffe5}",'');
}
if(@ARGV&&$ARGV[0] eq 'compile'){
  chdir $ARGV[1] or die $!;settings();no strict 'vars';no warnings 'once';
  $Q{admin}=$MASTER_PASSWORD;$Q{mode}='';$ENV{HTTP_REFERER}='';$ENV{SCRIPT_NAME}='/uron/admin.cgi';
  open STDOUT,'>',File::Spec->devnull or die $!;
  my $t=text("$here/inc-makeitem.cgi");$t=~s/^exit;$/return 1;/m or die 'compiler end';
  eval "no strict; no warnings;\n$t" or die "compiler $@";
  die join("\n",@errormsg) if @errormsg;
  exit 0;
}
my $dir=File::Temp->newdir('uron-turn-XXXXXX',TMPDIR=>1);
mkdir "$dir/$_" or die $! for qw(custom data common data/lock data/session data/subdata);
for my $name(qw(inc-item-data.cgi inc-rebel-data.cgi)){
  my $t=text("$street/$name");
  if($name eq 'inc-item-data.cgi'){
    # The two approved lottery corrections, as in original-uron-events.pl.
    $t=~s/\{moneystock\}\+=/{money}+=/ or die 'moneystock';
    my $row=sub {my ($head,$below,$n)=@_;return "$head (\$rnd<$below) {\$hit=$n;\$hit$n++;}\n"};
    my $new=join '',$row->('if',1,1),$row->('elsif',6,2),$row->('elsif',216,3),$row->('elsif',10000,4),$row->('elsif',152411,5);
    $t=~s/if \(\$rnd<152411\).*?\$hit1\+\+;\}/$new/s or die 'lottery order';
  }
  open my $f,'>:encoding(UTF-8)',"$dir/custom/$name" or die $!;print $f $t;close $f;
}
system($^X,"$here/original-uron-full-turn.pl",'compile',"$dir")==0 or die 'compile failed';
settings();
my $req=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});
die "one turn for each process" unless @{$req->{runs}}==1;
END {chdir $here;}
chdir "$dir" or die $!;
sub section {my ($t,$name)=@_;my ($s)=$t=~/(^sub $name\n\{[\s\S]*?^\}\n)/m;die $name unless $s;return $s;}
my $func=text("$here/inc-func.cgi");
eval "no strict; no warnings;\n".join('',map{section($func,$_)}qw(GetPath GetDTPoint GetMoneyString)).section(text("$here/write.cgi"),'CloseShop').section(text("$here/use.cgi"),'AddItem').section(text("$here/item.cgi"),'GetSaleTax')."1;" or die $@;
my %file=map{$_=>text($_)}"$here/whole.cgi","$here/core-detail.cgi","$here/market.cgi";
eval "package main; no strict; no warnings;\n$file{$_}\n1;" or die "$_ $@" for sort keys %file;
my $turn=text("$street/inc-turn.cgi");my $period=text("$here/period.cgi");my $item=text("$here/core-inc-item.cgi");
eval "no strict; no warnings;\n$item\n1;" or die "item $@";
{ package event; no strict 'vars'; no warnings;
  sub WriteLog {main::PushLog(@_[0,1,2]);return 0;} sub GetMoneyString {return main::GetMoneyString(@_);} }
{ no strict 'vars';no warnings qw(once redefine);
  sub PushLog {push @LOG,[0+$_[0],0+$_[1],$_[2]];return;}
  sub WriteLog {push @LOG,[0+$_[0],0+$_[1],$_[3]];return;}
  sub SetUserData {} sub MakeGuildFile {} sub EditGuildMoney {die 'guild'}
  sub WriteErrorLog {push @CLOSED,$_[0];}
  # A settlement file is read again for each settlement of one command.
  sub RequireFile {
    return 1 if $_[0] eq 'inc-item.cgi';
    if($_[0] eq 'inc-event.cgi'){load("$ITEM_DIR/funcevent.cgi") unless defined &event::loto;return 1;}
    die $_[0] unless $_[0] eq 'inc-period.cgi';
    no strict;no warnings;eval "$period" or die "period $@";return 1;
  }
  sub load {no strict;no warnings;delete $INC{$_[0]};my $r=do $_[0];die "$_[0] $@$!" unless $r;}
  my (@out,$q);
  @DTindexnamelist=qw(id);
  sub Lock {} sub UnLock {} sub ReadGuild {} sub ReadGuildData {} sub WriteGuildData {} sub DataWrite {SortDT();} sub RenewLog {} sub DataCommitOrAbort {} sub GetGuildDirFiles {return;}
  load("$ITEM_DIR/item.cgi");
  # The turn reads its event list first and calls this right after it.
  *DataRead=sub {
    $DTlasttime=$q->{start};$DTpeople=$q->{people};$DTTaxrate=0;$STATE={%{$q->{town}}};
    @DTwholestore=split(/,/,$q->{market},$MAX_ITEM);%DTevent=split(/,/,$q->{events});
    load("$ITEM_DIR/event/$_.cgi") for keys %DTevent;
    @DT=@{$q->{shops}};$DTusercount=@DT;%id2idx=map{$DT[$_]{id}=>$_}0..$#DT;
  };
  for(@{$req->{runs}}){
    $q=$_;$NOW_TIME=$q->{now};@S=@{$q->{samples}};$U=0;@LOG=();@CLOSED=();
    { no strict;no warnings;eval "$turn\n1;" or die "turn $@"; }
    push @out,{used=>$U,logs=>[@LOG],closed=>[@CLOSED],people=>0+$DTpeople,town=>{map{$_=>0+($STATE->{$_}||0)}keys %{$q->{town}}},
      market=>[map{0+($_||0)}@DTwholestore[0..$MAX_ITEM-1]],events=>{map{$_=>0+$DTevent{$_}}keys %DTevent},
      shops=>[map{my $s=$_;+{(map{$_=>0+($s->{$_}||0)}qw(id money rank saletoday saleyesterday paytoday payyesterday taxtoday taxyesterday costtoday costyesterday profitstock rankingcount rankingyesterday trush time dignity)),
        item=>[map{0+$_}@{$s->{item}}],map{my $k=$_;$k=>{map{$_=>0+$s->{$k}{$_}}keys %{$s->{$k}}}}qw(itemtoday itemyesterday exp)}}@DT]};
  }
  chdir $here;
  binmode STDOUT,':raw';print JSON::PP->new->utf8->canonical->encode(\@out);
}
