use strict;
use warnings;
use utf8;
use JSON::PP;
use FindBin;
use lib $FindBin::Bin;
use OriginalGiftMapUseHarness;
use OriginalFullUseLostbookHarness;

# Original limits, GetWholeStore price, FUNCINIT/GetTimeDeal time and @@FUNCBUY
# voucher of the udon street. Reads requests as JSON on STDIN. No player data.
my $file=File::Spec->catfile($FindBin::Bin,'..','..','streets','uron','custom','inc-item-data.cgi');
open my $fh,'<:encoding(UTF-8)',$file or die "rule file: $!";
my $dsl=do {local $/;<$fh>};close $fh;
OriginalGiftMapUseHarness::bootstrap();
sub src {OriginalGiftMapUseHarness::source($_[0])}
sub part {OriginalFullUseLostbookHarness::section(src($_[0]),$_[1])}
my (%no,@rows);my $in=0;
my $flush=sub {
  return unless $in;
  my %r=%$main::g_item;$rows[$r{no}]={%r};$no{$r{name}}=$r{no};
};
for my $line(split /\n/,$dsl){
  if($line=~/^\s*\@\@(ITEM|USE|EVENT|FUNC\w+|END)\b/i){
    my $kind=uc $1;$flush->();$in=$kind eq 'ITEM';main::ClearBuffer('item') if $in;next;
  }
  next unless $in&&$line=~/^\s*(?:no|name|price|limit|base)\s+\S+/i;
  main::GetBuffer('item',OriginalGiftMapUseHarness::line_for_compiler($line));
}
die 'goods count' unless @rows==84;
my ($init)=$dsl=~/^\@\@FUNCINIT\s*\n(.*?)(?=^\@\@)/ms;
my ($buy)=$dsl=~/^\@\@FUNCBUY\s*\n(.*?)(?=^\@\@END)/ms;
die 'callbacks missing' unless $init&&$buy;
s/\@\@ITEMNO"([^"]+)"/$no{$1}\/\/die "item $1"/ge for $init,$buy;
my $code='package main; use utf8; no strict; no warnings;'.part('whole.cgi','GetWholeStore').part('item.cgi','GetTimeDeal').
  "sub uron_init {\n$init\n}\n".
  'package item; use utf8; no strict; no warnings; our($BUY,@LOG);sub WriteLog {push @LOG,[@_]}'.part('core-inc-item.cgi','AddItemSub').
  "sub uron_buy {\n$buy\n}\n1;";
eval $code or die $@;
no strict 'vars';no warnings;
$main::MAX_ITEM=83;
@main::ITEM=map {$rows[$_]?{%{$rows[$_]},sort=>$_}:undef} 0..83;
*main::l=sub {$_[0]} unless defined &main::l;
my $in_json=do {local $/;<STDIN>};
my $req=JSON::PP->new->utf8->decode($in_json);
my @quotes;
for my $q(@{$req->{quotes}}){
  $main::DT={item=>$q->{shop}{item},job=>$q->{shop}{job}};
  $main::TIME_SEND_ITEM=1200;main::uron_init();
  $main::TIME_SEND_ITEM=int($main::TIME_SEND_ITEM/2);
  @main::DTwholestore=(0) x 83;$main::DTwholestore[$q->{itemId}-1]=$q->{stock};
  my $price=main::GetWholeStore()->{price}[0];
  push @quotes,{price=>0+$price,timeSeconds=>0+main::GetTimeDeal($price*$q->{num},$q->{itemId},$q->{num})};
}
my @vouchers;
for my $v(@{$req->{vouchers}}){
  my $dt={id=>$v->{shopId},item=>[(0) x 83]};$dt->{item}[58]=$v->{owned};
  @item::LOG=();
  $item::BUY={whole=>1,num=>$v->{num},price=>$v->{price},dt=>$dt};
  item::uron_buy();
  push @vouchers,{owned=>0+$dt->{item}[58],log=>[map {[0+$_->[0],0+$_->[1],$_->[2]]} @item::LOG]};
}
binmode STDOUT,':raw';
print JSON::PP->new->utf8->canonical->encode({
  limits=>[map {{limit=>0+$rows[$_]{limit},wslimit=>0+$rows[$_]{wslimit}}} 1..83],quotes=>\@quotes,vouchers=>\@vouchers});
