use utf8;
use JSON::PP;
use FindBin;
use File::Temp qw(tempdir);
my $x=decode_json(do {local $/;<STDIN>});
@DT=@{$x->{shops}};%id2idx=map{($DT[$_]{id}=>$_)}0..$#DT;
$GUEST_USER=$x->{guest};$DT=$GUEST_USER?{}:$DT[$id2idx{$x->{actorId}}];
$NOW_TIME=$x->{nowSeconds};$DTTaxrate=$x->{townTaxRate};$REQUEST_LIMIT=172800;$REQUEST_CAPACITY=1;$MAX_ITEM=79;
@term=@{$x->{terms}};
$ITEM[$_->{id}]=$_ for @{$x->{items}};
my $tmp=tempdir(CLEANUP=>1);
if(defined $x->{requestBytes}){
  open(my $fh,'>:encoding(UTF-8)',"$tmp/request") or die $!;
  print $fh $x->{requestBytes};close $fh;
}
sub GetPath {return "$tmp/$_[0]";}
sub l {my ($s,@args)=@_;$s=~s/%(\d+)/$args[$1-1]/ge;return $s;}
sub GetMenuTag {''}
sub GetTagImgKao {''}
sub GetTagImgItemType {'[I:'.$_[0].']'}
sub DataRead {} sub CheckUserPass {} sub OutSkin {}
sub RequireFile {
  require "$FindBin::Bin/pinned-inc-req.cgi" if $_[0] eq 'inc-req.cgi';
  return if $_[0] eq 'inc-req.cgi'||$_[0] eq 'inc-html-ownerinfo.cgi';
  die "unexpected source include $_[0]";
}
sub OutError {$error=$_[0];die "source-denied\n";}
$TB='<TABLE>';$TR='<ROW>';$TD='|';$TDB='|B|';$TRE='</ROW>';$TBE='</TABLE>';
$USERPASSURL='fixture';$Q{no}=$x->{no};
open(my $fh,'<:encoding(UTF-8)',"$FindBin::Bin/inc-func.cgi") or die $!;
my $func=do {local $/;<$fh>};close $fh;
for my $name(qw(Get02D GetTime2HMS GetMoneyString)){
  my ($body)=$func=~/(^sub $name\n\{.*?^\})/ms;
  die "missing helper $name" unless defined $body;
  eval "use utf8;\n$body\n1;" or die $@;
}
my %handlers=(list=>'req',detail=>'req-l',new=>'req-f');
my $handler=$handlers{$x->{view}} or die "unexpected view";
my $ok=eval {require "$FindBin::Bin/pinned-$handler.cgi";1};
die $@ if !$ok&&!defined $error;
print encode_json({error=>$error,html=>$disp//''});
