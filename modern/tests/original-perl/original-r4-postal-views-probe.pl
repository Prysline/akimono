use utf8;
use JSON::PP;
use File::Temp qw(tempdir);
my $in=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});
our($COMMON_DIR,$BOX_FILE,$BOX_STOCK_TIME,$MAX_BOX,$NOW_TIME,$TZ_JST,$MYDIR,$DT,%Q,@OtherDir,$WriteFlag,$disp,$TB,$TR,$TD,$TDB,$TRE,$TBE,%Tname,%Ncount,%LID,%LNAME);
my $root=tempdir(CLEANUP=>1);$COMMON_DIR=$root;$BOX_FILE='box';$BOX_STOCK_TIME=172800;$MAX_BOX=5;$NOW_TIME=$in->{nowSeconds};$TZ_JST=$in->{tzSeconds}//32400;$MYDIR=$in->{street};$DT=$in->{actor};
sub GetPath {"$_[0]/$_[1].cgi"}
sub l {my($s,@a)=@_;$s=~s/%(\d+)/$a[$1-1]/ge;return $s}
sub GetMenuTag {''}
sub GetTime2HMS {$_[0]}
$TB='<table>';$TR='<tr>';$TD='<td>';$TDB='<td>';$TRE='</tr>';$TBE='</table>';
for my $t(@{$in->{directory}}){my $c=$t->{code};push @OtherDir,$c;$Tname{$c}=$t->{label};$Ncount{$c}=$#{$t->{shops}};$LID{$c}=[map{$_->{id}}@{$t->{shops}}];$LNAME{$c}=[map{$_->{name}}@{$t->{shops}}];}
open my $f,'>:encoding(UTF-8)',GetPath($COMMON_DIR,$BOX_FILE) or die $!;print {$f}$in->{letterBytes};close $f;
require './pinned-plug-letter.cgi';require './pinned-time.cgi';
ReadLetter();$WriteFlag=0;
my $v=$in->{view};
if($v eq 'inbox'||$v eq 'sent'){%Q=(old=>$v eq 'sent'?'list':'');my $ok=do './pinned-inc-letter.cgi';die "$@ $!" unless $ok;}
else{
 %Q=(form=>$v eq 'confirm'?'check':'make',title=>$in->{title}//'',msg=>$in->{msg}//'',map{($_=>($in->{selection}{$_}//-1))}@OtherDir);
 my $ok=do './pinned-inc-letter-form.cgi';die "$@ $!" unless $ok;
}
print JSON::PP->new->utf8->encode({html=>$disp,writeRequired=>$WriteFlag?JSON::PP::true:JSON::PP::false});
