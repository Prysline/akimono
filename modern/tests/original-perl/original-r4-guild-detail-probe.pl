use utf8;
use JSON::PP;
use FindBin;
use File::Temp qw(tempdir);
use File::Path qw(make_path);
use Cwd qw(getcwd);
my $x=decode_json(do {local $/;<STDIN>});
@DT=@{$x->{shops}};
for my $i(0..$#DT){$id2idx{$DT[$i]{id}}=$i;$DT[$i]{user}={_so_e=>$DT[$i]{title}};}
$ITEM[$_->{no}]=$_ for @{$x->{catalog}};
$MYDIR=$x->{street};$GUEST_USER=$x->{guest};$NOW_TIME=$x->{now};$RANKING_PAGE_ROWS=10;
%Q=(key=>'gd-o',g=>$x->{guild},pg=>$x->{page});
my %d=%{$x->{detail}};$d{$MYDIR}=$d{representative};$GUILD_DETAIL{$Q{g}}=\%d;$Tname{$d{leadt}}=$x->{townName};
$TR='<ROW>';$TRE='</ROW>';$TD='|';$TDB='|';$TDNW='|';$TB='<TABLE>';$TBE='</TABLE>';
sub DataRead {} sub CheckUserPass {} sub RequireFile {} sub OutSkin {}
sub l {return $_[0];}
sub GetTagImgGuild {return 'G'.$_[0].':';}
sub GetTagImgKao {return 'K'.$_[0].':'.$_[1];}
sub GetTagImgJob {return 'J'.$_[0].':'.$_[1];}
sub GetTagImgItemType {return @_>1?'C'.$_[1]:$_[0]?'I'.$_[0]:'';}
sub GetTopCountImage {return 'T'.$_[0];}
sub DignityDefine {return 'D'.$_[0];}
sub GetTagA {push @links,{label=>''.$_[0],page=>0+($_[1]=~/&pg=(-?\d+)$/)[0],disabled=>$_[2]?JSON::PP::true:JSON::PP::false};return '';}
require "$FindBin::Bin/pinned-street-shop-page.cgi";
require "$FindBin::Bin/pinned-time.cgi";
require "$FindBin::Bin/pinned-plug-letter.cgi";
my $getpage=\&GetPage;
{no warnings 'redefine';*GetPage=sub {my @a=$getpage->(@_);$pageinfo=\@a;return @a;};}
# Actual ReadLetterName opens isolated ordered directory files; no real accounts.
my $cwd=getcwd();my $tmp=tempdir(CLEANUP=>1);make_path("$tmp/current","$tmp/$d{leadt}/data");
open(my $fh,'>:encoding(UTF-8)',"$tmp/$d{leadt}/data/user.cgi") or die $!;
for my $e(@{$x->{leaderDirectory}}){print $fh "fixture\t$e->{name}\t$e->{id}\n";}close $fh;
@OtherDir=($x->{missingBefore}?'missing':(),$d{leadt});
chdir "$tmp/current" or die $!;
require "$FindBin::Bin/pinned-gd-o.cgi";
chdir $cwd or die $!;
my @rows=$disp=~m!<ROW>(.*?)</ROW>!gs;
my @members=grep {/^<td align=right>/} @rows;
print encode_json({head=>[@rows[0..4]],rows=>\@members,pageInfo=>$pageinfo,links=>\@links});
