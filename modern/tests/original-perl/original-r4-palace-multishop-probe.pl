use strict;
use warnings;
use utf8;
use FindBin;
use JSON::PP;
our (@DT,$DT,$DTtown,@msg,@itemno,@count,@ITEM,@DIG_POINT,@DIGNITY,@image,
 $deny_point,$IMAGE_URL,$IMAGE_EXT,$disp,$TRE,$TBE,$evt,$level,$shopname,$name,$need,
 @TRACE,@LOGS,$sample,$drawCount);
BEGIN { *CORE::GLOBAL::rand=sub { $main::drawCount++; return ($_[0]//1)*$main::sample/1000000; }; }
sub l { return $_[0] }
sub GetTagImgKao { '' }
sub GetTagImgItemType { '' }
sub Lock { push @TRACE,'lock';1 }
sub DataRead { push @TRACE,'read-adapter';1 }
sub CheckUserPass { push @TRACE,'auth-adapter';1 }
sub PushLog { push @LOGS,[@_];1 }
sub RenewLog { push @TRACE,'renew-log';1 }
sub DataWrite { push @TRACE,'data-write';1 }
sub DataCommitOrAbort { push @TRACE,'commit-request';1 }
sub UnLock { push @TRACE,'unlock';1 }
sub OutSkin { push @TRACE,'render';1 }
sub RequireFile { die 'unknown include' unless $_[0] eq 'inc-palace.cgi'; require "$FindBin::Bin/../../../custom/inc-palace.cgi"; }
require "$FindBin::Bin/pinned-custom.cgi";
open my $h,'<:encoding(UTF-8)',"$FindBin::Bin/inc-func.cgi" or die $!;
my $src=do {local $/;<$h>}; close $h;
my ($fn)=$src=~/(sub GetDTPoint\n\{[\s\S]*?\n\})/;
die 'GetDTPoint source' unless $fn;
eval "$fn\n1;" or die $@;
binmode STDIN,':raw';binmode STDOUT,':raw';
my $in=do {local $/;decode_json(<STDIN>)};
@DT=@{$in->{shops}};$DTtown=$in->{town};
($DT)=grep {$_->{id}==$in->{actorId}} @DT;die 'actor' unless $DT;
$DT->{point}=GetDTPoint($DT);
$sample=$in->{sample};$drawCount=0;
$TRE=$TBE='';$IMAGE_URL='fixture';$IMAGE_EXT='.png';
@DIG_POINT=(0,3,10);@DIGNITY=('base','first','second');
@ITEM=map {{name=>'fixture',scale=>''}} 0..79;
my $view=do "$FindBin::Bin/pinned-palace.cgi";die "view $@ $!" unless defined $view;
my $canMeet=$DT->{point}>=$deny_point;
my $task=$evt;my $canComplete=$canMeet && $DT->{item}[$itemno[$task]-1]>=$count[$task];
@TRACE=();@LOGS=();
if($canMeet){my $result=do "$FindBin::Bin/pinned-palace-s.cgi";die "submit $@ $!" unless defined $result;}
# DataRead is an adapter; cached point is not part of the mutation.
$DT->{point}=$in->{cachedPoint};
# Native Perl numeric scalars and persisted town wire are distinct representations.
# GetTownData/SetTownData preserve the wire text; normalize only the oracle DTO.
my %town_wire=map {$_=>sprintf('%s',$DTtown->{$_})} keys %$DTtown;
print encode_json({shops=>\@DT,town=>\%town_wire,canMeet=>$canMeet?1:0,canComplete=>$canComplete?1:0,drawCount=>$drawCount,trace=>\@TRACE,logs=>\@LOGS,task=>0+$task});
