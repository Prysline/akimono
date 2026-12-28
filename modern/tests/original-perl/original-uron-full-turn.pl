use strict;
use warnings;
use utf8;
use JSON::PP;
use FindBin;
use File::Temp ();
use File::Copy ();

# Whole turns of the udon street, or with AKIMONO_STREET=watlas of the sea
# street (shared inc-turn.cgi, its own seas), by the original program: its rule files are
# compiled by the original inc-makeitem.cgi into a temporary folder, then its
# own inc-turn.cgi runs with the original settlement, market and closing code.
# Shops, times and random samples come on STDIN. "l" returns the frozen
# zh_TW wording of the few lines that JavaScript logs already translated.
my $here=$FindBin::Bin;my $name=$ENV{AKIMONO_STREET}||'uron';die "street $name" unless $name=~/^(uron|watlas)$/;my $street="$here/../../streets/$name/custom";
sub text {open my $f,'<:encoding(UTF-8)',$_[0] or die "$_[0] $!";local $/;my $t=<$f>;$t=~s/\r\n/\n/g;return $t;}
BEGIN {no warnings 'redefine';*CORE::GLOBAL::rand=sub (;$) {return main::Sample($_[0]||1);};}
our (@S,$U,@LOG,@CLOSED);
sub Sample {
  my $n=shift;die 'missing sample' if $U>=@S;my ($value,$range)=@{$S[$U++]};
  if($range!=1000000){die "sample $n for $range" if $n!=$range;return $value;}
  return $value/1000000*$n;
}
my %wording=('経営者不在'=>'沒有上線','%1が経営者不在のため閉店しました。'=>'%1因為沒有上線所以店鋪被關閉了。','ドラゴンレースの収支'=>'賽龍收支',
  '都市%1は，産物が底を突き交易価値を失いました。'=>'城市 %1 產品見底了並失去了貿易價值。',
  '%1%2が不穏な動きを見せています。'=>'%1%2已經開始出現不穩定的跡象了。','%1%2が街に攻め込み，反乱を起こしました！'=>'%1%2入侵了街道，叛亂發生了！',
  '%1%2が攻める時機をうかがっているようです。'=>'%1%2似乎在等待合適的攻擊時機。','ギルド「%1」は滅びました。'=>'商會「%1」已被消滅。','ギルド「%1」が結成されました。'=>'商會「%1」被建立了。');
sub l {my ($t,@v)=@_;$t=$wording{$t}//$t;$t=~s/%(\d)/$v[$1-1]/g;return $t;}
sub OutHeader {}
sub OutError {die "OutError @_"}
sub settings {
  my $t=text("$here/../../../_config.cgi");$t=~s/^sub RequireFile\n\{[\s\S]*?^\}\n//m or die 'config';
  eval "no strict; no warnings;\n$t" or die "config $@";
  no strict 'vars';no warnings 'once';$CUSTOM_DIR='./custom';$MYDIR=$name;@term=("\x{ffe5}",'');
}
if(@ARGV&&$ARGV[0] eq 'compile'){
  chdir $ARGV[1] or die $!;settings();no strict 'vars';no warnings 'once';
  $Q{admin}=$MASTER_PASSWORD;$Q{mode}='';$ENV{HTTP_REFERER}='';$ENV{SCRIPT_NAME}="/$name/admin.cgi";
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
  if($name eq 'inc-item-data.cgi'&&($ENV{AKIMONO_STREET}//'') ne 'watlas'){
    # The two approved lottery corrections, as in original-uron-events.pl.
    $t=~s/\{moneystock\}\+=/{money}+=/ or die 'moneystock';
    my $row=sub {my ($head,$below,$n)=@_;return "$head (\$rnd<$below) {\$hit=$n;\$hit$n++;}\n"};
    my $new=join '',$row->('if',1,1),$row->('elsif',6,2),$row->('elsif',216,3),$row->('elsif',10000,4),$row->('elsif',152411,5);
    $t=~s/if \(\$rnd<152411\).*?\$hit1\+\+;\}/$new/s or die 'lottery order';
    # Approved correction CORE-25: the sale reads the time of the turn.
    $t=~s/my \$time=\$TIMESPAN;/my \$time=\$main::TIMESPAN;/ or die 'sale time';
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
{my $t=join "\n",map{text("$here/$_")}qw(pinned-guild.cgi pinned-guildsub.cgi pinned-army.cgi);$t.=section(text("$here/pinned-config.cgi"),'ReadConfig').section(text("$here/pinned-sub.cgi"),'GetString');
  $t=~s/^1;$//mg;eval "no strict; no warnings;\n$t\n1;" or die "guild and army $@";}
my %file=map{$_=>text($_)}"$here/whole.cgi","$here/core-detail.cgi","$here/market.cgi";
eval "package main; no strict; no warnings;\n$file{$_}\n1;" or die "$_ $@" for sort keys %file;
my $turn=text($name eq 'uron'?"$street/inc-turn.cgi":"$here/inc-turn.cgi");my $period=text("$here/period.cgi");my $item=text("$here/core-inc-item.cgi");
eval "no strict; no warnings;\n$item\n1;" or die "item $@";
{ package event; no strict 'vars'; no warnings;
  sub WriteLog {main::PushLog(@_[0,1,2]);return 0;} sub GetMoneyString {return main::GetMoneyString(@_);} }
{ no strict 'vars';no warnings qw(once redefine);
  sub PushLog {push @LOG,[0+$_[0],0+$_[1],$_[2]];return;}
  sub WriteLog {push @LOG,[0+$_[0],0+$_[1],$_[3]];return;}
  sub SetUserData {}
  # The guild and army files keep their original readers and writers.
  sub OpenAndCheck {open(OUT,'>:encoding(UTF-8)',$_[0]) or die "$_[0] $!";}
  sub put {my ($name,$bytes)=@_;open my $f,'>:encoding(UTF-8)',$name or die "$name $!";print $f $bytes;close $f;}
  sub staged {my $name=shift;my $new=GetPath($TEMP_DIR,$name);return -e $new?text($new):-e GetPath($name)?text(GetPath($name)):undef;}
  sub WriteErrorLog {push @CLOSED,$_[0];}
  # A settlement file is read again for each settlement of one command.
  sub RequireFile {
    return 1 if $_[0] eq 'inc-item.cgi';
    if($_[0] eq 'inc-event.cgi'){load("$ITEM_DIR/funcevent.cgi") if -e "$ITEM_DIR/funcevent.cgi"&&!defined &event::loto;return 1;}
    if($_[0] eq 'inc-atlas.cgi'){no strict;no warnings;my $sea=text("$street/inc-atlas.cgi");eval "package main;\n$sea" or die "atlas $@";return 1;}
    die $_[0] unless $_[0] eq 'inc-period.cgi';
    no strict;no warnings;eval "$period" or die "period $@";return 1;
  }
  sub load {no strict;no warnings;delete $INC{$_[0]};my $r=do $_[0];die "$_[0] $@$!" unless $r;}
  my (@out,$q);
  @DTindexnamelist=qw(id);
  sub Lock {} sub UnLock {} sub DataWrite {SortDT();} sub RenewLog {} sub DataCommitOrAbort {}
  $COMMON_DIR='./common';mkdir $TEMP_DIR;
  load("$ITEM_DIR/item.cgi");
  # The turn reads its event list first and calls this right after it.
  *DataRead=sub {
    $DTlasttime=$q->{start};$DTpeople=$q->{people};$DTTaxrate=0+($q->{taxRate}||0);$STATE={%{$q->{town}}};
    @DTwholestore=split(/,/,$q->{market},$MAX_ITEM);%DTevent=split(/,/,$q->{events});
    load("$ITEM_DIR/event/$_.cgi") for grep{$_ ne 'rebel'} keys %DTevent;
    @DT=@{$q->{shops}};$DTusercount=@DT;%id2idx=map{$DT[$_]{id}=>$_}0..$#DT;
  };
  for(@{$req->{runs}}){
    $q=$_;$NOW_TIME=$q->{now};
    put(GetPath($_),$q->{seas}{$_}) for keys %{$q->{seas}||{}};
    put(GetPath('army'),$q->{army}) if defined $q->{army};put(GetPath($COMMON_DIR,"drapay-$MYDIR"),$q->{arena}) if defined $q->{arena};
    if(my $g=$q->{guild}){
      put(GetPath($GUILD_FILE),$g->{definitions});put(GetPath($GUILDBAL_FILE),$g->{ledger});load(GetPath($GUILD_FILE));
      utime($NOW_TIME-10,$NOW_TIME-10,GetPath($GUILD_FILE)) or die $!;
      for my $c(keys %{$g->{common}}){my $at=$NOW_TIME-($g->{rebuild}?5:20);put("$COMMON_DIR/$c.pl",$g->{common}{$c});utime($at,$at,"$COMMON_DIR/$c.pl") or die $!;}
    }@S=@{$q->{samples}};$U=0;@LOG=();@CLOSED=();
    { no strict;no warnings;eval "$turn\n1;" or die "turn $@"; }
    my %files=(($q->{seas}?(seas=>{map{$_=>staged($_)}grep{defined staged($_)}map{"sea$_"}1..6}):()),($q->{guild}?(guild=>{definitions=>staged($GUILD_FILE),ledger=>staged($GUILDBAL_FILE),common=>[GetGuildDirFiles()]}):()),(defined $q->{army}?(army=>staged('army'),taxRate=>0+$DTTaxrate):()));
    push @out,{%files,used=>$U,logs=>[@LOG],closed=>[@CLOSED],people=>0+$DTpeople,town=>{map{$_=>0+($STATE->{$_}||0)}keys %{$q->{town}}},
      market=>[map{0+($_||0)}@DTwholestore[0..$MAX_ITEM-1]],events=>{map{$_=>0+$DTevent{$_}}keys %DTevent},
      shops=>[map{my $s=$_;+{(map{$_=>0+($s->{$_}||0)}qw(id money rank saletoday saleyesterday drmoney paytoday payyesterday taxtoday taxyesterday costtoday costyesterday profitstock rankingcount rankingyesterday trush time dignity)),
        guild=>$s->{guild},rankName=>$s->{user}{_so_e},item=>[map{0+$_}@{$s->{item}}],map{my $k=$_;$k=>{map{$_=>0+$s->{$k}{$_}}keys %{$s->{$k}}}}qw(itemtoday itemyesterday exp)}}@DT]};
  }
  chdir $here;
  binmode STDOUT,':raw';print JSON::PP->new->utf8->canonical->encode(\@out);
}
