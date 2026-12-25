use utf8;
use JSON::PP;
use FindBin;
use File::Temp qw(tempdir);
use File::Path qw(make_path);
use Cwd qw(getcwd);
my $x=decode_json(do {local $/;<STDIN>});
$DT=$x->{actor};$DIG_FORGUILD=16;
$id2idx{$x->{localShopIds}[$_]}=$_ for 0..$#{$x->{localShopIds}};
my $g=$DT->{guild};$GUILD{$g}=[$x->{guildLabel}];$GUILDIDX_name=0;
my %d=%{$x->{detail}//{}};$GUILD_DETAIL{$g}=\%d;
my $cwd=getcwd();my $tmp=tempdir(CLEANUP=>1);make_path("$tmp/current");
for my $t(@{$x->{towns}}){
  my $code=$t->{code};push @OtherDir,$code;$Tname{$code}=$t->{name};$d{$code}=$t->{representative};
  next unless defined $t->{rows};make_path("$tmp/$code/data");
  open(my $fh,'>:encoding(UTF-8)',"$tmp/$code/data/user.cgi") or die $!;
  for my $r(@{$t->{rows}}){print $fh "fixture\t$r->{name}\t$r->{id}\n";}close $fh;
}
sub DataRead {} sub CheckUserPass {} sub RequireFile {} sub OutSkin {}
sub GetTagImgGuild {return 'G'.$_[0].':';}
sub l {my ($s,@args)=@_;$s=~s/%(\d+)/$args[$1-1]/ge;return $s;}
sub OutError {$error=$_[0];die "source-denied\n";}
$TB='<TABLE>';$TR='<ROW>';$TD='|';$TDB='|';$TRE='</ROW>';$TBE='</TABLE>';
require "$FindBin::Bin/pinned-plug-letter.cgi";
chdir "$tmp/current" or die $!;
my $ok=eval {require "$FindBin::Bin/pinned-gd-f.cgi";1};
chdir $cwd or die $!;
die $@ if !$ok&&!defined $error;
my ($mode)=$disp=~/<INPUT TYPE=hidden NAME=mode VALUE="([^"]+)"/;
my @fields;
while($disp=~/<input\s+type=(hidden|text|file)\s+name=(\w+)(?:\s+size=(\d+))?(?:\s+value="([^"]*)")?>/ig){my($type,$name,$size,$value)=(lc($1),$2,$3,$4);next if $name eq 'key'||$name eq 'mode';push @fields,{type=>$type,name=>$name,size=>defined $size?0+$size:undef,value=>$value};}
my @selectors;
while($disp=~/<SELECT NAME=(\w+)>(.*?)<\/SELECT>/gs){my($name,$body)=($1,$2);my @o;while($body=~/<OPTION VALUE="([^"]*)"( SELECTED)?>([^<]*)/g){push @o,{value=>$1 eq ''?undef:0+$1,label=>$3,selected=>$2?JSON::PP::true:JSON::PP::false};}push @selectors,{name=>$name,options=>\@o};}
my $reason=$error//(!$mode&&$disp=~/条件を満たしていません/?'条件を満たしていません':undef);
print encode_json({mode=>$mode//'denied',reason=>$reason,fields=>\@fields,selectors=>\@selectors,html=>$disp});
