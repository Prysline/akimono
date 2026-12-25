use strict;
use warnings;
use utf8;
use JSON::PP;
use FindBin;
use lib $FindBin::Bin;
use OriginalGiftMapUseHarness;
use OriginalFullUseLostbookHarness;

# Runs the frozen original ITEM compiler on another street's rule file.
# Usage: original-street-item-compiler.pl <inc-item-data.cgi> <goods count>
# Only ITEM header fields are compiled; no USE, callback, world or player.
my ($file,$count)=@ARGV;
die 'rule file and goods count required' unless defined $file&&($count//'')=~/^\d+$/;
open my $fh,'<:encoding(UTF-8)',$file or die "rule file: $!";
my $dsl=do {local $/;<$fh>};close $fh;
OriginalGiftMapUseHarness::bootstrap();
my $type=OriginalFullUseLostbookHarness::section(OriginalGiftMapUseHarness::source('inc-makeitem.cgi'),'GetTypeNumber');
eval "package main; use utf8; no strict; no warnings; $type\n1;" or die $@;
my ($define)=$dsl=~/^\@\@DEFINE\b[^\n]*\n([\s\S]*?)(?=^\@\@ITEM\b)/mi;
die 'missing DEFINE' unless defined $define;
for my $line(split /\n/,$define){
  next unless $line=~/^\s*type\d+\s+\S+/i;
  main::GetBuffer('define',OriginalGiftMapUseHarness::line_for_compiler($line));
}
my @rows;my $in=0;my $id;
my $flush=sub {
  return unless $in;
  my $r=$main::g_item;
  die 'incomplete ITEM row' unless $r->{no}&&defined $r->{type};
  $rows[$r->{no}-1]={id=>0+$r->{no},(map {$_=>0+($r->{$_}//0)} qw(price popular point cost type)),flag=>$r->{flag}//''};
};
for my $line(split /\n/,$dsl){
  if($line=~/^\s*\@\@(ITEM|USE|EVENT|FUNC\w+|END)\b/i){
    my $kind=uc $1;$flush->();$in=$kind eq 'ITEM';main::ClearBuffer('item') if $in;next;
  }
  next unless $in&&$line=~/^\s*(?:no|price|pop|point|cost|type|flag)\s+\S+/i;
  main::GetBuffer('item',OriginalGiftMapUseHarness::line_for_compiler($line));
}
die 'goods count' unless @rows==$count&&!grep {!defined $_} @rows;
binmode STDOUT,':raw';
print JSON::PP->new->utf8->canonical->encode(\@rows);
