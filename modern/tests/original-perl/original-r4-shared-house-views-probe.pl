use utf8;
use JSON::PP;
use FindBin;
use File::Temp qw(tempdir);
my $x=decode_json(do {local $/;<STDIN>});
@DT=@{$x->{shops}};%id2idx=map{($DT[$_]{id}=>$_)}0..$#DT;
$GUEST_USER=$x->{guest};$DT=$GUEST_USER?{}:$DT[$id2idx{$x->{actorId}}];
$NOW_TIME=$x->{nowSeconds};$STATE=$x->{city};$HouseMax=5;$MAX_ITEM=79;$IMAGE_URL='/fixture';
@term=@{$x->{terms}};$ITEM[$_->{id}]=$_ for @{$x->{items}};
my $tmp=tempdir(CLEANUP=>1);
open(my $fh,'>:encoding(UTF-8)',"$tmp/bride") or die $!;print $fh $x->{brideBytes}//'';close $fh;
sub GetPath {return "$tmp/$_[0]";}
sub l {my ($s,@args)=@_;$s=~s/%(\d+)/$args[$1-1]/ge;return $s;}
sub GetTagImgKao {''}
sub GetTagImgItemType {$_[0]?'[I:'.$_[0].']':''}
sub GetMenuTag {my($key,$label,$params)=@_;return '<a href="action.cgi?key='.$key.($params//'').'">'.$label.'</a>';}
sub DataRead {} sub CheckUserPass {} sub OutSkin {}
sub RequireFile {
  my $p=$_[0] eq 'inc-hometown.cgi'?"$FindBin::Bin/../../../custom/inc-hometown.cgi":"$FindBin::Bin/pinned-$_[0]";
  require $p;
}
sub OutError {$error=$_[0];die "source-denied\n";}
$TB='<TABLE>';$TR='<ROW>';$TD='|';$TDB='|B|';$TRE='</ROW>';$TBE='</TABLE>';$TRT=$TR;$TBT=$TB;
$DISP{TOP}="<Style Type=\"text/css\">\n<!--\n";
$USERPASSURL='fixture';
for my $pair(['inc-func.cgi','GetMoneyString'],['pinned-time.cgi','GetTime2found'],['core-detail.cgi','GetMoneyMessage']){
  my($file,$name)=@$pair;
  open(my $f,'<:encoding(UTF-8)',"$FindBin::Bin/$file") or die $!;
  my $s=do {local $/;<$f>};close $f;
  my ($body)=$s=~/(^sub $name\n\{.*?^\})/ms;die "missing helper $name" unless defined $body;
  eval "use utf8;\n$body\n1;" or die $@;
}
$Q{no}=$x->{no} if $x->{view} eq 'detail';
$Q{d}=$x->{divorce} if $x->{divorce};
$Q{form}='pro' if $x->{view} eq 'propose';
($Q{form},$Q{idx})=($x->{place},$x->{no}) if $x->{view} eq 'construct';
my $handler=$x->{view} eq 'town'?'hometown':'bride';
my $ok=eval {require "$FindBin::Bin/pinned-$handler.cgi";1};
die $@ if !$ok&&!defined $error;
print encode_json({error=>$error,html=>$disp//'',style=>$DISP{TOP}});
