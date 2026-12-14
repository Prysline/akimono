use utf8;use JSON::PP;use FindBin;use File::Temp qw(tempdir);
my $in=decode_json(do{local $/;<STDIN>});
my $tmp=tempdir(CLEANUP=>1);$STATE=$in->{town};@DT=@{$in->{shops}};%id2idx=map{($DT[$_]{id}=>$_)}0..$#DT;
$DT=$in->{guest}?{}:$DT[$id2idx{$in->{actorId}}];$GUEST_USER=$in->{guest};$DTTaxrate=$in->{taxRate};$DTpeople=$in->{people};$DTusercount=$in->{userCount};$DTevent{rebel}=$in->{rebellion};$MOBILE=$in->{mobile};@term=@{$in->{terms}};$IMAGE_URL='/fixture';
$BAL_NAME='バルバロス';$BAL_JOB='山賊';@DIG_POINT=(0,1,2,4,8,16,32);@DIGNITY=('平民','士爵','子爵','伯爵','侯爵','公爵','大公');
$TB='<TABLE>';$TR='<ROW>';$TD='|';$TDB='|B|';$TDNW='|N|';$TRE='</ROW>';$TBE='</TABLE>';
sub GetPath {"$tmp/$_[0]"} sub l {my($s,@a)=@_;$s=~s/%(\d+)/$a[$1-1]/ge;return $s;}
sub GetTagImgKao {''} sub DataRead {} sub CheckUserPass {} sub OutSkin {}
sub OutError {die "source-refusal:$_[0]";}
if(defined $in->{armyBytes}){open(my $f,'>:encoding(UTF-8)',GetPath('army')) or die $!;print {$f}$in->{armyBytes};close $f;}
require "$FindBin::Bin/pinned-army.cgi";require "$FindBin::Bin/pinned-custom.cgi";
for my $pair(['inc-func.cgi','GetMoneyString'],['core-detail.cgi','GetRankMessage']){
 my($file,$name)=@$pair;open(my $src,'<:encoding(UTF-8)',"$FindBin::Bin/$file") or die $!;my $s=do{local $/;<$src>};close $src;
 my($code)=$s=~/^(sub $name\b.*?^\})/ms;die "missing $name" unless $code;eval $code;die $@ if $@;
}
if($in->{view} eq 'office'){$DTlasttime=$in->{lasttime};$TZ_JST=32400;$DATE_REVISE_TIME=21600;$ONE_DAY_TIME=129600;require "$FindBin::Bin/pinned-lord-f.cgi";}
else{require "$FindBin::Bin/pinned-lord-public.cgi";}
print encode_json({html=>$disp,armyExists=>0+(-e GetPath('army')?1:0),armyCount=>scalar(keys %ARMY),riotCount=>scalar(keys %RIOT)});
