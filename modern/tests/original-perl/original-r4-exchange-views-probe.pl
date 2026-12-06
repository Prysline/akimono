use utf8;use JSON::PP;use FindBin;use File::Temp qw(tempdir);
my $in=decode_json(do{local $/;<STDIN>});
my $tmp=tempdir(CLEANUP=>1);
$COMMON_DIR=$tmp;$NOW_TIME=$in->{nowSeconds};$TZ_JST=$in->{tzSeconds}//32400;$DT=$in->{actor};@DT=@{$in->{shops}//[]};$TOWN_TITLE=$in->{townTitle};
$GUILD{$DT->{guild}}=[$in->{definition}{name}];$GUILDIDX_name=0;$RANKING_PAGE_ROWS=10;
$TB='<TABLE>';$TR='<ROW>';$TD='|';$TDB='|B|';$TRE='</ROW>';$TBE='</TABLE>';$TRT=$TR;$TBT=$TB;$USERPASSURL='fixture';
sub GetPath {join('/',@_)}
sub l {my($s,@a)=@_;$s=~s/%(\d+)/$a[$1-1]/ge;return $s;}
sub DataRead {} sub CheckUserPass {} sub OutSkin {}
sub GetMenuTag {''} sub GetTagImgKao {''} sub GetTagImgGuild {''}
sub GetTagA {my($label,$url,$disabled)=@_;return $disabled?"<span>$label</span>":"<a href=\"$url\">$label</a>";}
sub RequireFile {return if $_[0] eq 'inc-gd.cgi';require "$FindBin::Bin/pinned-$_[0]";}
my $reason;sub OutError {$reason=$_[0];die "source-refusal\n";}
require "$FindBin::Bin/pinned-time.cgi";require "$FindBin::Bin/pinned-street-shop-page.cgi";
my $v=$in->{view};
my $path=$v eq 'guild'?"$tmp/bbslog-$DT->{guild}":"$tmp/treelog";
open(my $f,'>:encoding(UTF-8)',$path) or die $!;print {$f}$in->{boardBytes}//'';close $f;
my $ok=eval{
 if($v eq 'street'){%Q=(mode=>$in->{mode},page=>$in->{page}//0,list=>$in->{list}//'',no=>$in->{no},oya=>$in->{oya});require "$FindBin::Bin/pinned-treebbs.cgi";}
 elsif($v eq 'guild'){%Q=(key=>'gd-bbs',lpg=>$in->{page}//0);require "$FindBin::Bin/pinned-gd-bbs.cgi";}
 elsif($v eq 'wis'){require "$FindBin::Bin/pinned-wis.cgi";}
 else{die "unknown view";}
 1;
};die $@ unless $ok||defined $reason;
print encode_json({html=>$disp//'',reason=>$reason});
