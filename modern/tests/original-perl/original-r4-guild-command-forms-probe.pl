use utf8;
use JSON::PP;
use FindBin;
my $in=decode_json(do {local $/;<STDIN>});
$MYDIR=$in->{street}; $DT={%{$in->{actor}},user=>{_so_e=>$in->{actor}{title}},time=>0};
$GUILDIDX_name=0;
for my $g (@{$in->{guilds}}) {
  my $c=$g->{code}; $GUILD{$c}=[$g->{name}]; $GUILD_DATA{$c}={money=>$g->{money},atk=>$g->{atk}};
  if ($g->{detail}) {my %d=%{$g->{detail}}; $d{$MYDIR}=$d{representative}; $GUILD_DETAIL{$c}=\%d;}
}
my @order=keys %GUILD;
sub l {my ($s,@a)=@_; for my $i (0..$#a) {my $n=$i+1;$s=~s/%$n/$a[$i]/g;} return $s;}
sub GetStockTime {return $in->{stockSeconds};} sub GetTime2HMS {return $_[0];}
require "$FindBin::Bin/pinned-inc-guild-cmd.cgi";
my @sections=grep {length} split /<hr width=500 noshade size=1>/,$disp;
my @out;
for my $i (0..$#sections) {
  my $s=$sections[$i]; my ($reason)=$s=~m!</BIG>：\s*([^<]+)$!s;
  $reason=~s/\s+$// if defined $reason;
  my @opts;
  while ($s=~m!<OPTION VALUE="([^"]*)"(?: SELECTED)?>([^<]*)!ig) {my ($v,$label)=($1,$2);$label=~s/\s+$//;push @opts,{value=>$i==0?0+$v:$v,label=>$label};}
  my ($time)=$s=~/消費時間:(\d+)/;
  if ($i==0) {push @out,{reason=>$reason,options=>\@opts};}
  elsif ($i==1) {push @out,{reason=>$reason,targets=>\@opts,timeSeconds=>defined($time)?0+$time:undef};}
  else {push @out,{reason=>$reason,timeSeconds=>defined($time)?0+$time:undef,treasuryDivisor=>$s=~/ギルド資金4分の1消費/?4:undef};}
}
print encode_json({order=>\@order,fund=>$out[0],break=>$out[1],force=>$out[2]});
