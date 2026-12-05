use utf8;
use JSON::PP;
use FindBin;
use File::Temp qw(tempdir);
use File::Path qw(make_path);
use Cwd qw(getcwd);
my $x=decode_json(do {local $/;<STDIN>});
$DT=$x->{actor};$MYDIR=$x->{street};$NOW_TIME=$x->{now};$DTevent{guildbattle}=$x->{guildbattle};
@DT=@{$x->{shops}//[]};
for my $g(keys %{$x->{definitions}//{}}){
  my %d=%{$x->{definitions}{$g}};
  my $reps=delete $d{representatives};
  $GUILD_DETAIL{$g}={%d,%{$reps//{}}};
}
$Q{mode}=$x->{mode};
%Q=(%Q,%{$x->{selections}//{}});
my $cwd=getcwd();my $tmp=tempdir(CLEANUP=>1);make_path("$tmp/current");
$COMMON_DIR=$tmp;
if(defined $x->{entryText}){
  open(my $fh,'>:encoding(UTF-8)',"$tmp/entry") or die $!;
  print $fh $x->{entryText};close $fh;
}
for my $t(@{$x->{towns}//[]}){
  my $code=$t->{code};push @OtherDir,$code;$Tname{$code}=$t->{name};
  next unless defined $t->{rows};make_path("$tmp/$code/data");
  open(my $fh,'>:encoding(UTF-8)',"$tmp/$code/data/user.cgi") or die $!;
  for my $r(@{$t->{rows}}){print $fh "fixture\t$r->{name}\t$r->{id}\n";}close $fh;
}
sub DataRead {} sub CheckUserPass {} sub RequireFile {} sub OutSkin {}
sub Lock {} sub CoLock {}
sub GetPath {return join('/',@_);}
sub l {my ($s,@args)=@_;$s=~s/%(\d+)/$args[$1-1]/ge;return $s;}
sub OutError {$error=$_[0];die "source-denied\n";}
$TB='<TABLE>';$TR='<ROW>';$TD='|';$TDB='|';$TRE='</ROW>';$TBE='</TABLE>';
require "$FindBin::Bin/pinned-plug-letter.cgi";
# Execute the exact two helper bodies without inc-func's unrelated CGI bootstrap.
open(my $fh,'<:encoding(UTF-8)',"$FindBin::Bin/inc-func.cgi") or die $!;
my $func=do {local $/;<$fh>};close $fh;
for my $name(qw(Get02D GetTime2HMS)){
  my ($body)=$func=~/(^sub $name\n\{.*?^\})/ms;
  die "missing helper $name" unless defined $body;
  eval "use utf8;\n$body\n1;" or die $@;
}
my $handler=$x->{handler};
die "unexpected handler" unless $handler eq 'gd-e'||$handler eq 'gd-m';
chdir "$tmp/current" or die $!;
my $ok=eval {require "$FindBin::Bin/pinned-$handler.cgi";1};
chdir $cwd or die $!;
die $@ if !$ok&&!defined $error;
print encode_json({error=>$error,html=>$disp//''});
