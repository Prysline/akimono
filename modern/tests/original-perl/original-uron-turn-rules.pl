use strict;
use warnings;
use utf8;
use JSON::PP;
use FindBin;
use File::Spec;

# The udon street's EVENT declarations and their goods changes, compiled by the
# original compiler functions, and its own market refill loop followed by the
# original CheckWholeStore. Goods caps and refill runs come on STDIN; samples
# are millionths.
sub source{open my $fh,'<:encoding(UTF-8)',File::Spec->catfile($FindBin::Bin,$_[0]) or die "$_[0] $!";local $/;my $t=<$fh>;$t=~s/\r\n/\n/g;return $t;}
no warnings "once";
our ($g_define,@out_item,@errormsg)=({});our (@ITEM,@DT,@DTwholestore,$DTpeople,$MAX_USER,$MAX_ITEM,@S,$U);
sub Sample {my $n=shift||1;die 'missing sample' if $U>=@S;return $S[$U++]/1000000*$n;}
my $compiler=source('inc-makeitem.cgi');
my ($functions)=$compiler=~/(^sub GetTime\n\{[\s\S]*?)^sub GetDefineString/m;
my $from=index($compiler,'foreach my $param (@{$event->{param}})');my $to=index($compiler,'print EOUTSUB "1;\n";',$from);
die 'compiler' unless $functions&&$from>=0&&$to>$from;
eval "no strict; no warnings;\n$functions\nsub Params {my \$event=shift;\n".substr($compiler,$from,$to-$from)."\n}\n1;" or die $@;
my $folder='../../streets/uron/custom/';
my $turn=source($folder.'inc-turn.cgi');
$from=index($turn,"\t\t#市場商品数のUP/DOWN処理");$to=index($turn,"\t\t#市場在庫上限下限チェック＆補正",$from);
die 'turn' unless $from>=0&&$to>$from;
(my $loop=substr($turn,$from,$to-$from))=~s/\brand\(/Sample(/g;
my ($check)=source('whole.cgi')=~/(^sub CheckWholeStore\n\{[\s\S]*?^\}\n)/m;
eval "no strict; no warnings;\n$check\nsub Refill {my \$timespan=shift;\n$loop\nCheckWholeStore();}\n1;" or die $@;
my (@events,@plus);
for my $file(map{$folder.$_}qw(inc-item-data.cgi inc-rebel-data.cgi)){
  my $text=source($file);
  for my $block(split /^(?=\@\@)/m,$text){
    last if $block=~/^\@\@END/;
    my $value=sub{my ($v)=$block=~/^\s*$_[0]\s+([^\s#]+)/mi;return $v;};
    if($block=~/^\@\@ITEM\b/i){
      my $no=$value->('no');push @out_item,{no=>$no,name=>$value->('name'),code=>$value->('code')};
      my $time=$value->('plus');$plus[$no-1]=$time?0+GetTime($time):0;
    }elsif($block=~/^\@\@EVENT\b/i){
      push @events,{code=>$value->('code'),group=>$value->('group')//''.(@events+1),chance=>0+GetNumber($value->('start')),
        base=>0+GetTime($value->('basetime')//0),more=>0+GetTime($value->('plustime')//0),
        param=>[map {my @p=split;"$p[0]\t$p[1]"} $block=~/^\s*param\s+(\S+\s+\S+)/mgi]};
    }
  }
}
@out_item=sort{$a->{no}<=>$b->{no}}@out_item;
for my $event(@events){
  @ITEM=(undef,map{{popular=>5000+20*$_,point=>100+$_,plus=>$plus[$_-1]}}1..@out_item);
  my $code='';open my $out,'>',\$code or die $!;{no strict 'refs';local *EOUTSUB=$out;Params($event);}close $out;
  eval "no strict; no warnings; $code 1;" or die $@;
  $event->{items}=[map{[map{0+$_}@{$_}{qw(popular point plus)}]}@ITEM[1..$#ITEM]];delete $event->{param};
}
die "@errormsg" if @errormsg;
my $req=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});my @runs;
$MAX_ITEM=@out_item;$MAX_USER=50;
for my $q(@{$req->{runs}}){
  @ITEM=(undef,map{{code=>1,wslimit=>$req->{caps}[$_],plus=>$q->{plus}[$_]}}0..$MAX_ITEM-1);
  @DT=map{{item=>$_}}@{$q->{stocks}};@DTwholestore=@{$q->{wholesale}};$DTpeople=$q->{people};@S=@{$q->{draws}};$U=0;
  Refill($q->{span});push @runs,{wholesale=>[map{0+$_}@DTwholestore],drawn=>$U};
}
binmode STDOUT,':raw';print JSON::PP->new->utf8->canonical->encode({events=>\@events,plus=>\@plus,runs=>\@runs});
