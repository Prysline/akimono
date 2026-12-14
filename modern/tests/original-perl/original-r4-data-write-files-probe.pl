use strict;
use warnings;
use utf8;
use FindBin;
use File::Temp qw(tempdir);
use File::Spec;
use File::Path qw(make_path);
use JSON::PP;
binmode STDOUT, ':raw';
my $signed_multi=@ARGV==1 && $ARGV[0] eq '--stable-multi-signed';
my $stable_multi=$signed_multi || (@ARGV==1 && $ARGV[0] eq '--stable-multi');
my $two_active=$stable_multi || (@ARGV==1 && $ARGV[0] eq '--two-active');
my $stable_single=@ARGV==1 && $ARGV[0] eq '--stable-single';
die 'unknown probe arguments' if @ARGV && !$two_active && !$stable_single;
# Controlled codec oracle: the caller supplies the debt already produced by
# the separate native settlement oracle. This does not simulate a debt Turn.
my $source_debt;
if($signed_multi){
  local $/;
  my $fixture=JSON::PP->new->decode(<STDIN>);
  die 'native settlement debt fixture required' unless ref($fixture) eq 'HASH' &&
    keys(%$fixture)==1 && defined($fixture->{sourceDebtCash}) &&
    $fixture->{sourceDebtCash}=~/^-([1-9][0-9]*)$/ && $fixture->{sourceDebtCash}>=-9007199254740991;
  $source_debt=0+$fixture->{sourceDebtCash};
}

# Executes pinned ORIGINAL write.cgi DataWrite + DataCommitOrAbort,
# original inc-func.cgi AutoVar::Get, DataRead, GetDTPoint, GetPath and
# original core-detail.cgi SortDT. Physical files never leave File::Temp.
our ($DATA_DIR,$TEMP_DIR,$BACKUP_DIR,$FILE_EXT,$DATA_FILE,$COMMIT_FILE,
  $LASTTIME_FILE,$NOW_TIME,$BACKUP_TIME,$DTlasttime,$DTpeople,$DTnextid,
  $DTblockip,$DTTaxrate,$DTState,$DTtown,$MAX_ITEM,$MAX_MONEY,$LOCKED,
  $DTusercount,$STATE,$ITEM_DIR,@EVENTMSG,@STATEnamelist,@DTindexnamelist,
  @DTwholestore,%DTevent,@DT,%id2idx,%name2idx,%name2pass);
my $root=tempdir('akimono-r4-dw-perl-XXXX',TMPDIR=>1,CLEANUP=>1);
$DATA_DIR=$root;
$TEMP_DIR=File::Spec->catdir($root,'temp');
$BACKUP_DIR=File::Spec->catdir($root,'backup');
make_path($TEMP_DIR,$BACKUP_DIR);
$FILE_EXT='.cgi';
$DATA_FILE='play';
$COMMIT_FILE='commit';
$LASTTIME_FILE='lasttime';
$BACKUP_TIME=3600;
$NOW_TIME=1000000;
$MAX_ITEM=79;
$MAX_MONEY=1000000000;
$DTlasttime=1000;
$DTpeople=500000;
$DTnextid=$stable_multi?102:$stable_single?100:3;
$DTblockip='';
$DTTaxrate=0;
$LOCKED=File::Spec->catfile($root,'owned-lock');
$DTtown={};
$DTusercount=$stable_single?1:2;

sub readSource {
  my ($name)=@_;
  open my $fh,'<:encoding(UTF-8)',File::Spec->catfile($FindBin::Bin,$name)
    or die "source read $name: $!";
  local $/;
  my $data=<$fh>;
  close $fh;
  return $data;
}
sub originalBlock {
  my ($source,$start,$end)=@_;
  my $i=index($source,$start);
  my $j=index($source,$end,$i+length($start));
  die "pinned original source block missing: $start" if $i<0||$j<0;
  return substr($source,$i,$j-$i);
}
my $func=readSource('inc-func.cgi');
my $detail=readSource('core-detail.cgi');
my ($names)=$func=~/\@DTindexnamelist=\s*qw\s*\(([^)]*)\)/s;
my ($stateNames)=$func=~/\@STATEnamelist=\s*qw\s*\(([^)]*)\)/s;
die 'original 32/11 schema missing' unless defined $names && defined $stateNames;
@DTindexnamelist=split(/\s+/,$names=~s/^\s+|\s+$//gr);
@STATEnamelist=split(/\s+/,$stateNames=~s/^\s+|\s+$//gr);
die 'schema drift' unless @DTindexnamelist==32 && @STATEnamelist==11;

for my $block (
  originalBlock($func,"sub GetPath\n{", "#携帯端末系"),
  originalBlock($func,"sub DataRead\n{","sub GetDTPoint"),
  originalBlock($func,"sub GetDTPoint\n{","sub CheckUserPass"),
  originalBlock($detail,"sub SortDT\n{","sub GetRankMessage"),
  substr($func,index($func,'package AutoVar;')),
) {
  my $ok=eval "package main; no strict; no warnings; use utf8;\n".
    $block."\n1;";
  die "pinned Perl original block did not compile: $@" unless $ok;
}
require File::Spec->catfile($FindBin::Bin,'write.cgi');
require File::Spec->catfile($FindBin::Bin,'lock.cgi');

sub putFile {
  my($file,$content)=@_;
  open my $fh,'>:raw',$file or die "write $file: $!";
  print {$fh} $content;
  close $fh or die "close $file: $!";
}
sub readFile {
  my($file)=@_;
  open my $fh,'<:raw',$file or die "read $file: $!";
  local $/;my $s=<$fh>;close $fh;
  return Encode::decode('UTF-8',$s,Encode::FB_CROAK());
}
sub copyData {
  my($value)=@_;
  return JSON::PP->new->utf8->decode(
    JSON::PP->new->canonical->utf8->encode($value)
  );
}
# DataRead requires the generated event/<code>.cgi for every active EVENT.
# Generate happy's actual info-only file through the pinned compiler's
# emitter (not a no-op require stub); no EVENT Turn callback is invoked.
my $happyInfo;
if($stable_multi){
  $ITEM_DIR=File::Spec->catdir($root,'item');
  make_path(File::Spec->catdir($ITEM_DIR,'event'));
  my $dsl=readSource('../../../custom/inc-item-data.cgi');
  my @blocks=split(/^\@\@EVENT\b[^\r\n]*\r?\n/mi,$dsl);
  shift @blocks;
  for(@blocks){s/^\@\@(ITEM|DEFINE|END|FUNC[A-Z]+)\b[\s\S]*$//mi;}
  my @happy=grep(/^\s*code\s+happy\s*$/m,@blocks);
  die 'original happy EVENT not unique' unless @happy==1;
  my @info=$happy[0]=~/^[ \t]*info[ \t]+([^\r\n]+)$/mg;
  die 'original happy EVENT info/param drift' unless @info==1 &&
    $info[0] eq '街上因感謝祭而熱鬧非凡。' && $happy[0]!~/^[ \t]*param\b/m;
  $happyInfo=$info[0];
  my $event={code=>'happy',info=>$happyInfo,param=>[]};
  my $compiler=readSource('inc-makeitem.cgi');
  my $start=index($compiler,'open(EOUTSUB,">:encoding(utf8)","$ITEM_DIR/event/$event->{code}$FILE_EXT");');
  my $end=index($compiler,'close(EOUTSUB);',$start);
  die 'original EVENT emitter missing' unless $start>=0 && $end>$start;
  my $emit=substr($compiler,$start,$end-$start+length('close(EOUTSUB);'));
  my $ok=eval "no strict; no warnings;\n".$emit."\n1;";
  die "original EVENT emitter failed: $@" unless $ok;
  my $file=GetPath($ITEM_DIR,'event','happy');
  die 'original happy generated file missing' unless -f $file &&
    readFile($file) eq "use utf8;\npush(\@EVENTMSG,'$happyInfo');\n1;\n";
}
putFile($LOCKED,'held');
my $lasttimeFile=File::Spec->catfile($root,'lasttime.cgi');
putFile($lasttimeFile,'old mtime');
my $backupFile=File::Spec->catfile($BACKUP_DIR,'play.cgi');
putFile($backupFile,'fresh backup');
utime($NOW_TIME-100,$NOW_TIME-100,$backupFile) or die "backup utime $!";
my %initial=map{$_=>0}@DTindexnamelist;
$initial{id}=($stable_single||$stable_multi)?100:1;
$initial{status}=1;
$initial{name}='alice';
$initial{shopname}='source shop';
$initial{money}=$signed_multi?$source_debt:17200;
$initial{foundation}=100;
$initial{rank}=1;
$initial{rankingcount}=1;
$initial{showcasecount}=1;
$initial{showcase}=[0];
$initial{price}=[100];
$initial{item}=[(0)x79];
$initial{itemyesterday}={};
$initial{itemtoday}={};
$initial{exp}={};
$initial{user}={};
$initial{guild}='';
if($two_active){
  $initial{$_}='' for qw(pass comment remoteaddr blocklogin nocheckip);
  $initial{guild}='alpha';
  $initial{rank}=1000;
}
if($stable_single){
  $initial{$_}='' for qw(pass comment remoteaddr blocklogin nocheckip guild job);
  $initial{remoteaddr}='192.0.2.6';
  $DTblockip=$initial{remoteaddr};
  $initial{showcasecount}=2;
  $initial{showcase}=[10,0];$initial{price}=[100,0];
  $initial{item}[9]=2;
  $initial{itemtoday}={10=>1};
}
my %closed=%initial;
$closed{id}=$stable_multi?101:2;
$closed{name}='closed';
$closed{status}=0;
$closed{money}=0;
if($two_active){
  $closed{status}=1;
  $closed{name}='bob';
  $closed{shopname}='second source shop';
  $closed{money}=23000;
  $closed{guild}='beta';
  $closed{rank}=100;
  $closed{rankingyesterday}=1;
  $closed{item}=[(0)x79];
  $closed{item}[78]=2;
  $closed{showcase}=[79];
  $closed{price}=[10000];
}
if($stable_multi){
  $initial{job}='';$closed{job}='';
  $initial{guild}='';$closed{guild}='';
  $initial{remoteaddr}='192.0.2.6';$closed{remoteaddr}='192.0.2.7';
  $DTblockip=$closed{remoteaddr};
  $initial{showcasecount}=2;$initial{showcase}=[10,0];$initial{price}=[100,0];
  $initial{item}[9]=2;$initial{itemtoday}={10=>1};
}
my $first_id=$initial{id};my $second_id=$closed{id};
if($stable_single){
  @DT=(\%initial);%id2idx=(100=>0);%name2idx=(alice=>0);
}else{
  @DT=(\%initial,\%closed);
  %id2idx=($first_id=>0,$second_id=>1);
  %name2idx=(alice=>0,($two_active?'bob':'closed')=>1);
}
@DTwholestore=(0)x79;
if($stable_single||$stable_multi){$DTwholestore[9]=7;$DTwholestore[78]=2;}
%DTevent=$stable_multi?('happy'=>2000000):();
$STATE={map{($_,0)}@STATEnamelist};
my @cases;
for my $round(1..2) {
  if($round==2) {
    # Truly load the first committed play.cgi with pinned original DataRead;
    # continue the SAME shop/state rather than reset or use a second fixture.
    @DT=();%id2idx=();%name2idx=();%name2pass=();
    DataRead();
    if($stable_multi){
      die 'original DataRead did not load active EVENT info' unless @EVENTMSG==1 && $EVENTMSG[0] eq $happyInfo && $DTevent{happy}==2000000;
    }
    if($two_active){
      die 'source reload did not retain two sorted active shops'
        unless @DT==2 && $DT[0]{id}==$second_id && $DT[1]{id}==$first_id
          && $id2idx{$first_id}==1 && $id2idx{$second_id}==0
          && $name2idx{alice}==1 && $name2idx{bob}==0 && $DTnextid==($stable_multi?102:3);
      die 'signed debt lost on first DataRead' if $signed_multi && $DT[$id2idx{$first_id}]{money}!=$source_debt;
      $DT[$id2idx{$first_id}]{money}=16900 unless $signed_multi;
      $DT[$id2idx{$first_id}]{saletoday}=100;
      $DT[$id2idx{$first_id}]{rankingyesterday}=1;
      $DT[$id2idx{$first_id}]{rank}=1500;
      die 'second shop inventory lost' unless $DT[$id2idx{$second_id}]{item}[78]==2;
    }else{
      die 'source reload did not retain one active shop'
        unless @DT==1 && $DT[0]{id}==($stable_single?100:1);
      die 'stable source DataRead did not repair allocated header' if $stable_single && ($DTnextid!=101 || $id2idx{100}!=0 || $name2idx{alice}!=0 || $DT[0]{item}[9]!=2);
      $DT[0]{money}=16900;
      $DT[0]{saletoday}=100;
    }
    $DTlasttime=2000;
  }
  my $input=copyData({
    lasttime=>0+$DTlasttime,people=>0+$DTpeople,
    nextid=>0+$DTnextid,blockip=>"$DTblockip",
    taxRate=>0+$DTTaxrate,state=>$STATE,
    wholesale=>\@DTwholestore,events=>\%DTevent,town=>$DTtown,
    shops=>\@DT,
  });
  DataWrite();
  my $staged=readFile(File::Spec->catfile($TEMP_DIR,'play.cgi'));
  DataCommitOrAbort(0);
  my $live=readFile(File::Spec->catfile($root,'play.cgi'));
  die 'actual frozen Perl staging differs from committed bytes'
    unless $live eq $staged;
  push @cases,{
    input=>$input,staged=>$staged,live=>$live,
    commitMarkerGone=>(!-e File::Spec->catfile($root,'commit.cgi'))
      ? JSON::PP::true : JSON::PP::false,
    stagedMoved=>(!-e File::Spec->catfile($TEMP_DIR,'play.cgi'))
      ? JSON::PP::true : JSON::PP::false,
  };
}
if($stable_single){
  @DT=();%id2idx=();%name2idx=();%name2pass=();DataRead();
  die 'stable second reload drift' unless @DT==1 && $DT[0]{id}==100 && $DTnextid==101 && $DT[0]{showcasecount}==2 && $DT[0]{money}==16900;
}
if($two_active){
  @DT=();%id2idx=();%name2idx=();%name2pass=();
  DataRead();
  die 'second reload lost EVENT or duplicated require effect' if $stable_multi &&
    (@EVENTMSG!=1 || $EVENTMSG[0] ne $happyInfo || $DTevent{happy}!=2000000);
  die 'second committed reload lost the sorted two shops'
    unless @DT==2 && $DT[0]{id}==$first_id && $DT[1]{id}==$second_id &&
      $id2idx{$first_id}==0 && $id2idx{$second_id}==1 && $name2idx{alice}==0 &&
      $name2idx{bob}==1 && $DT[0]{money}==($signed_multi?$source_debt:16900) &&
      $DT[1]{money}==23000 && $DT[1]{item}[78]==2;
}
print JSON::PP->new->canonical->utf8->encode({
  source=>'pinned write.cgi::DataWrite/DataCommitOrAbort with pinned inc-func DataRead, GetPath, AutoVar and original SortDT',
  scope=>'two real isolated play.cgi staged/renamed filesystem writes and original DataRead restart; no guild/army/archive IO or production atomic CAS',
  cases=>\@cases,
});
