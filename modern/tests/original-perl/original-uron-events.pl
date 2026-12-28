use strict;
use warnings;
use utf8;
use JSON::PP;
use FindBin;
use File::Spec;
use lib $FindBin::Bin;
use OriginalGiftMapUseHarness;
use OriginalFullUseLostbookHarness;

# Runs the udon street's STARTFUNC blocks, the FUNC of its sale, its prizes and
# its lottery on synthetic shops given on STDIN. Samples are millionths, for
# the lottery whole numbers. "loto" is the lottery with the two approved
# corrections put into the original text; "loto-original" is untouched.
my $path=File::Spec->catfile($FindBin::Bin,'..','..','streets','uron','custom','inc-item-data.cgi');
open my $fh,'<:encoding(UTF-8)',$path or die $!;my $dsl=do {local $/;<$fh>};close $fh;$dsl=~s/\r\n/\n/g;
# Approved correction CORE-25: the sale reads the time of the turn.
$dsl=~s/my \$time=\$TIMESPAN;/my \$time=\$main::TIMESPAN;/ or die 'sale time';
my %no;while($dsl=~/^\s*no\s+(\d+)[^\n]*\n(?:(?!^\@\@)[^\n]*\n)*?\s*name\s+(\S+)/mg){$no{$2}=$1;}
my $section=\&OriginalFullUseLostbookHarness::section;my $source=\&OriginalGiftMapUseHarness::source;
our (@LOG,@S,$U);our $MAX_MONEY=999999999;our @term=("\x{ffe5}",'');our (@DT,@ITEM);
sub UronRand {my $n=shift||1;die 'missing sample' if $U>=@S;my $s=$S[$U++];return $n==6096454?$s:$s/1000000*$n;}
my $fix=sub {my $t=shift;$t=~s/\@\@ITEMNO\s*"([^"]+)"/$no{$1}\/\/die "goods $1"/ge;$t=~s/\brand\(/main::UronRand(/g;return $t;};
eval "package main; no strict; no warnings;\n".$section->($source->('inc-func.cgi'),'GetMoneyString')."\n".$section->($source->('use.cgi'),'AddItem')."\nsub WriteLog {push \@LOG,[0+\$_[0],0+\$_[1],\@_>3?\$_[3]:\$_[2]];}\n1;" or die $@;
my ($loto)=$dsl=~/(^sub loto\n\{[\s\S]*?^\}\n)/m;die 'loto' unless $loto;
(my $fixed=$loto)=~s/\{moneystock\}\+=/{money}+=/ or die 'moneystock';
my $chain=qr/if \(\$rnd<152411\).*?\$hit1\+\+;\}/s;
$fixed=~s/$chain/if (\$rnd<1) {\$hit=1;\$hit1++;} elsif (\$rnd<6) {\$hit=2;\$hit2++;} elsif (\$rnd<216) {\$hit=3;\$hit3++;} elsif (\$rnd<10000) {\$hit=4;\$hit4++;} elsif (\$rnd<152411) {\$hit=5;\$hit5++;}/ or die 'chain';
(my $asis=$loto)=~s/sub loto/sub loto_original/;
my %run;my $eventpackage="package event; use utf8; no strict; no warnings; *DT=\\\@main::DT; *ITEM=\\\@main::ITEM; sub WriteLog {main::WriteLog(\@_)} sub GetMoneyString {main::GetMoneyString(\@_)}\n";
eval $eventpackage.$fix->($fixed.$asis)."1;" or die $@;
$run{'loto'}=\&event::loto;$run{'loto-original'}=\&event::loto_original;
while($dsl=~/^\@\@event\s*\n((?:(?!^\@\@)[^\n]*\n)*)/mig){
  my $block=$1;my ($code)=$block=~/^\s*code\s+(\S+)/m;
  next unless $block=~/^\s*(startfunc|func)\s+_local_(?:\(([\d,]*)\))?\s*\n([\s\S]*?)^\s*_local_\s*$/m;
  my ($kind,$args,$body)=($1,$2//'',$3);(my $name=$code)=~s/\W/_/g;
  eval $eventpackage."sub u_$name {\n".$fix->($body)."\n}\n1;" or die "$code $@";
  my $code_ref=\&{"event::u_$name"};my @args=split /,/,$args;
  $run{$code}=sub {return $code_ref->(@args);};
}
my ($prize)=$dsl=~/^\@\@FUNCUPDATE\s*\n([\s\S]*?)(?=^\@\@FUNCNEW)/m;
eval "package main; use utf8; no strict; no warnings;\n".$fix->($prize)."\n1;" or die $@;
$run{prizes}=\&main::UpdateResetBefore;
my $req=JSON::PP->new->utf8->decode(do {local $/;<STDIN>});
@ITEM=(undef,@{$req->{goods}});my @out;
for my $q(@{$req->{runs}}){
  @DT=@{$q->{shops}};@S=@{$q->{draws}};$U=0;@LOG=();$main::TIMESPAN=$main::TIMESPAN=$q->{span};
  my ($ret,$msg)=($run{$q->{code}}//die $q->{code})->();
  push @LOG,[2,0,$msg] if $q->{code} ne 'prizes'&&$msg;
  push @out,{log=>[@LOG],drawn=>$U,shops=>[map {my $s=$_;+{(map {$_=>0+$s->{$_}} qw(id rank money time)),stock=>0+($s->{moneystock}//0),black=>0+($s->{user}{black}//0),item=>[map {0+$_} @{$s->{item}}]}} @DT]};
}
binmode STDOUT,':raw';print JSON::PP->new->utf8->canonical->encode({codes=>[sort keys %run],runs=>\@out});
