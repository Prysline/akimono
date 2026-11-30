use utf8;use JSON::PP;use File::Temp qw(tempdir);
my $in=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});
our(@DT,$DT,%id2idx,%Q,@ITEM,$NOW_TIME,$DTTaxrate,$MAX_MONEY,$MAX_ITEM,$MAX_BOX,$BOX_STOCK_TIME,$disp,@term,$TB,$TR,$TD,$TDB,$TRE,$TBE,$IMAGE_URL);
@DT=@{$in->{shops}};%id2idx=map{($DT[$_]{id}=>$_)}0..$#DT;$DT=$DT[$id2idx{$in->{actorId}}];
$NOW_TIME=$in->{nowSeconds};$DTTaxrate=$in->{townTaxRate};$MAX_MONEY=999999999;$MAX_ITEM=79;$MAX_BOX=5;$BOX_STOCK_TIME=172800;
@term=@{$in->{terms}};for my $i(@{$in->{items}}){$ITEM[$i->{id}]=$i;}
$TB='<table>';$TR='<tr>';$TD='<td>';$TDB='<td>';$TRE='</tr>';$TBE='</table>';$IMAGE_URL='/fixture';
my $root=tempdir(CLEANUP=>1);
sub GetPath {"$root/$_[0].cgi"}
sub l {my($s,@a)=@_;$s=~s/%(\d+)/$a[$1-1]/ge;return $s}
sub GetMenuTag {''}
sub GetTagImgKao {''}
sub GetTagImgItemType {''}
sub DataRead {}
sub CheckUserPass {}
sub OutSkin {}
my $reason;
sub OutError {$reason=$_[0];die "SOURCE_REFUSAL\n"}
sub RequireFile {my($n)=@_;my $ok=do "./pinned-$n";die "$@ $!" unless $ok;}
open my $f,'>:encoding(UTF-8)',GetPath('dwarf') or die $!;print {$f}$in->{dwarfBytes};close $f;
require './calc.cgi';
open my $src,'<:encoding(UTF-8)','./inc-func.cgi' or die $!;my $s=do{local $/;<$src>};
for my $name(qw(Get02D GetTime2HMS GetMoneyString)){my($code)=$s=~/^(sub $name\b.*?^\})/ms;die "missing $name" unless $code;eval $code;die $@ if $@;}
if($in->{view} ne 'list'){%Q=(form=>$in->{view} eq 'confirm'?'check':'make',to=>$in->{to}//-1,item=>$in->{item}//0,num=>$in->{num}//'',price=>$in->{price}//'',unit=>$in->{unit}?1:0,notice=>$in->{notice}?1:0);}
my $ok=eval {require './pinned-dwarf.cgi';1};my $err=$@;
if(!$ok){die ($err || 'unexpected original dwarf failure') unless defined $reason;}
print JSON::PP->new->utf8->encode({html=>$disp,reason=>$reason});
