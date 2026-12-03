use strict;
use warnings;
use utf8;
use FindBin;
use File::Temp qw(tempdir);
use File::Path qw(make_path);
use JSON::PP;
binmode STDOUT, ':raw';

# Controlled filesystem oracle for the actual frozen new.cgi tail.
# Full shop creation is exercised separately by the D109 native oracle.
our ($DATA_DIR,$TEMP_DIR,$BACKUP_DIR,$FILE_EXT,$DATA_FILE,$COMMIT_FILE,
     $LASTTIME_FILE,$NOW_TIME,$BACKUP_TIME,$LOG_EXPIRE_TIME,$DTlasttime,
     $DTpeople,$DTnextid,$DTblockip,$DTTaxrate,$DTState,$DTtown,$STATE,
     $LOCKED,$MAX_MONEY,@STATEnamelist,@DTindexnamelist,@DTwholestore,
     @DT,%DTevent,%id2idx,%name2idx,@LOG,@BACKUP_FILES);
sub read_text {
 my($file)=@_;open my $fh,'<:encoding(UTF-8)',$file or die "read $file: $!";
 local $/;my $s=<$fh>;close $fh;return $s//'';
}
sub put_text {
 my($file,$s)=@_;open my $fh,'>:encoding(UTF-8)',$file or die "write $file: $!";
 print {$fh} $s;close $fh or die "close $file: $!";
}
sub original_block {
 my($s,$start,$end)=@_;my $i=index($s,$start);my $j=index($s,$end,$i+length($start));
 die 'missing pinned source block' if $i<0||$j<0;return substr($s,$i,$j-$i);
}
sub WriteErrorLog { die 'native source IO failure: '.join(' ',@_); }
sub OutError { die 'native source rejected: '.join(' ',@_); }
my $func=read_text("$FindBin::Bin/inc-func.cgi");
my $detail=read_text("$FindBin::Bin/core-detail.cgi");
for my $block(original_block($func,"sub GetPath\n{","#携帯端末系"),
 original_block($detail,"sub SortDT\n{","sub GetRankMessage"),
 substr($func,index($func,'package AutoVar;'))){
 my $ok=eval "package main; no strict; no warnings; use utf8;\n".$block."\n1;";
 die "source helper compile: $@" unless $ok;
}
require "$FindBin::Bin/write.cgi";
require "$FindBin::Bin/lock.cgi";
require "$FindBin::Bin/pinned-log.cgi";
my $new=read_text("$FindBin::Bin/new.cgi");
my ($tail)=$new=~/(RenewLog\(\);\s*DataWrite\(\);\s*DataCommitOrAbort\(\);)\s*UnLock\(\);/;
die 'original registration order missing' unless defined $tail;
$FILE_EXT='.cgi';$DATA_FILE='play';$COMMIT_FILE='commit';$LASTTIME_FILE='lasttime';
$BACKUP_TIME=3600;$LOG_EXPIRE_TIME=129600;
@BACKUP_FILES=qw(log0 log1 log2 guildbal play);
my @files=map {"$_.cgi"} @BACKUP_FILES;
my @all=(@files,'guild.cgi','lasttime.cgi');
sub state {
 my($dir,$names)=@_;
 return {map {my $p="$dir/$_";$_=>{bytes=>read_text($p),mtime=>0+(stat($p))[9]}} @$names};
}
my @cases;
for my $ages([3600,129600],[3601,129600],[3600,129601],[3601,129601]){
 my $root=tempdir('akimono-r4-register-order-XXXX',TMPDIR=>1,CLEANUP=>1);
 $DATA_DIR=$root;$TEMP_DIR="$root/stage";$BACKUP_DIR="$root/backup";
 make_path($TEMP_DIR,$BACKUP_DIR);$LOCKED="$root/held-lock";put_text($LOCKED,'held');
 $NOW_TIME=2_000_000;$DTlasttime=$NOW_TIME-7200;
 $DTpeople=500000;$DTnextid=102;$DTblockip='';$DTTaxrate=0;
 $STATE={};$DTtown={};@STATEnamelist=();@DTindexnamelist=();@DTwholestore=(0)x79;
 @DT=();%DTevent=();@LOG=();
 for my $n(@all){
  my $bytes=$n eq 'lasttime.cgi'?'':$n eq 'log0.cgi'?"1900000\t1\t0\tprior log0\n":
    $n eq 'log1.cgi'?"1800000\t1\t0\tprior log1\n":
    $n eq 'log2.cgi'?"1700000\t1\t0\tprior log2\n":"prior $n\n";
  my $mtime=$n eq 'lasttime.cgi'?$DTlasttime:$n eq 'log1.cgi'?$NOW_TIME-$ages->[1]:$NOW_TIME-10;
  put_text("$root/$n",$bytes);utime($mtime,$mtime,"$root/$n") or die "live utime: $!";
 }
 for my $n(@files){
  put_text("$BACKUP_DIR/$n","backup $n\n");
  my $mtime=$NOW_TIME-$ages->[0];utime($mtime,$mtime,"$BACKUP_DIR/$n") or die "backup utime: $!";
 }
 my $before={live=>state($root,\@all),backup=>state($BACKUP_DIR,\@files),generations=>[undef,undef,undef]};
 PushLog(1,0,'new shop announcement');
 my @rows=@LOG;
 my $wallStart=time;
 my $ok=eval "no strict; no warnings;\n".$tail."\n1;";
 die "source registration tail failed: $@" unless $ok;
 my $wallEnd=time;
 die 'source commit did not remove stage/marker' if -e "$TEMP_DIR/play.cgi"||-e "$TEMP_DIR/log0.cgi"||-e "$root/commit.cgi";
 push @cases,{before=>$before,after=>{live=>state($root,\@all),backup=>state($BACKUP_DIR,\@files)},
  observedAtSeconds=>$NOW_TIME,lasttimeSeconds=>$DTlasttime,logRows=>\@rows,
  backupAge=>$ages->[0],logAge=>$ages->[1],wallStart=>$wallStart,wallEnd=>$wallEnd};
}
print JSON::PP->new->canonical->utf8->encode({cases=>\@cases});
