use strict;
use warnings;
use utf8;
use JSON::PP;
use FindBin;
use lib $FindBin::Bin;
use OriginalNaturalSalePlusHarness;
use OriginalGiftMapUseHarness;
use OriginalFullUseLostbookHarness;

# Runs the udon street's own inc-turn.cgi sale region and its two FUNCTURN
# blocks on synthetic streets given on STDIN. Samples are millionths.
OriginalNaturalSalePlusHarness::bootstrap();
my $custom=File::Spec->catdir($FindBin::Bin,'..','..','streets','uron','custom');
my $read=sub {open my $fh,'<:encoding(UTF-8)',"$custom/$_[0]" or die "$_[0]: $!";local $/;my $t=<$fh>;$t=~s/\r\n/\n/g;return $t;};
my $turn=$read->('inc-turn.cgi');my $dsl=$read->('inc-item-data.cgi');
my $start=index($turn,"\t\t#店舗・商品別来客数計算処理");my $end=index($turn,"\t\t#\@\@item 処理準備",$start);
die 'sale region' unless $start>=0&&$end>$start&&index($turn,'item}[63-1]+=$sale',$start)<$end;
eval "package main; use utf8; no strict; no warnings; sub UronSale {my(\$timespan)=\@_;\n".substr($turn,$start,$end-$start)."\n1;}\n1;" or die $@;
my $inc=OriginalGiftMapUseHarness::source('core-inc-item.cgi');
my $helpers=join "\n",map {OriginalFullUseLostbookHarness::section($inc,$_)} qw(UseItemSub AddItemSub);
my %no;while($dsl=~/^\s*no\s+(\d+)[^\n]*\n(?:(?!^\@\@)[^\n]*\n)*?\s*name\s+(\S+)/mg){$no{$2}=$1;}
my @blocks;while($dsl=~/^\s*no\s+(\d+)[^\n]*\n((?:(?!^\@\@)[^\n]*\n)*?)\s*funct\s+_local_\s*\n([\s\S]*?)^\s*_local_\s*$/mg){push @blocks,[$1,$3];}
die 'two FUNCTURN blocks' unless join(',',map {$_->[0]} @blocks) eq '10,77';
our @LOG;$item::TIMESPAN=0;
eval "package item; use utf8; no strict; no warnings; sub WriteLog {push \@main::LOG,[0+\$_[0],0+\$_[1],\$_[2]];}\n$helpers\n1;" or die $@;
for my $b(@blocks){
  (my $body=$b->[1])=~s/\@\@ITEMNO\s*"([^"]+)"/$no{$1}\/\/die "goods $1"/ge;
  $body=~s/\brand\(/main::UronRand(/g;
  eval "package item; use utf8; no strict; no warnings; sub turn_$b->[0] {\n$body\n}\n1;" or die $@;
}
my $req=JSON::PP->new->utf8->decode(do {local $/;<STDIN>});
my (@samples,$used);
sub UronRand {my $n=shift;die 'missing sample' if $used>=@samples;return $samples[$used++]/1000000*$n;}
my @done;
for my $q(@{$req->{runs}}){
  @main::ITEM=(undef,map {+{%$_,no=>$_->{id}}} @{$req->{goods}});
  $main::MAX_ITEM=83;$main::DTpeople=$q->{population};$main::MAX_USER=50;$main::SALE_SPEED=12;$main::POP_DOWN_RATE=5;$main::DTTaxrate=0;%main::DTevent=();
  @main::DT=@{$q->{shops}};@main::B35_DRAWS=@{$q->{draws}};$main::B35_USED=0;
  # GetMarketStatus writes to $_, so the spans must not be aliased to it.
  for my $span(@{$q->{spans}}){main::UronSale($span);}
  my $sold=$main::B35_USED;
  @samples=@{$q->{turnDraws}};$used=0;@LOG=();$item::TIMESPAN=$q->{spans}[-1];
  my $before=JSON::PP->new->canonical->encode([map {$_->{item}} @main::DT]);
  for my $id(10,77){no strict 'refs';my @holders=grep {$_->{item}[$id-1]} @main::DT;&{"item::turn_$id"}($main::ITEM[$id],@holders);}
  push @done,{saleItem=>JSON::PP->new->decode($before),drawn=>$sold,turnDrawn=>$used,log=>[@LOG],shops=>[map {my $s=$_;+{(map {$_=>0+$s->{$_}} qw(id rank money trush saletoday taxtoday costtoday)),item=>[map {0+$_} @{$s->{item}}],itemtoday=>{map {$_=>0+$s->{itemtoday}{$_}} keys %{$s->{itemtoday}}}}} @main::DT]};
}
binmode STDOUT,':raw';print JSON::PP->new->utf8->canonical->encode(\@done);
