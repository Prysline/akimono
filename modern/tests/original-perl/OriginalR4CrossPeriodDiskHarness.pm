package OriginalR4CrossPeriodDiskHarness;
use strict;
use warnings;
use utf8;
use FindBin;
use File::Temp qw(tempdir);
use File::Path qw(make_path);
use JSON::PP;
use OriginalGiftMapUseHarness;
our ($root,$callbackRoot,@rows,@files);
sub source {OriginalGiftMapUseHarness::source($_[0])}
sub get {
  open my $f,'<:encoding(UTF-8)',$_[0] or die "$_[0]: $!";
  local $/;my $v=<$f>;close $f or die $!;return $v//'';
}
sub put {
  my($p,$v)=@_;open my $f,'>:encoding(UTF-8)',$p or die "$p: $!";
  print $f $v;close $f or die $!;
}
sub compileFn {
  my($s,$name,$new)=@_;
  my($fn)=$s=~/(^sub \Q$name\E\n\{[\s\S]*?^\}\n)/m;
  die "source disk helper missing $name" unless $fn;
  $fn=~s/^sub \Q$name\E\b/sub $new/ if $new;
  eval "package main;no strict;no warnings;use utf8;\n$fn\n1;" or die "$name: $@";
}
sub snapshot {
  my($dir)=@_;return {map {$_=>get("$dir/$_")} @files};
}
sub prepare {
  my($in,$generated)=@_;
  die 'explicit independent source disk fixture' unless $in->{disk}{initialPlay}&&$in->{settlement};
  $root=tempdir('akimono-r4-cross-source-XXXXXX',TMPDIR=>1,CLEANUP=>1);
  $callbackRoot=$main::ITEM_DIR; # prepare_items installs disabled path; caller restores actual callback directory.
  @files=qw(log0.cgi log1.cgi log2.cgi guildbal.cgi play.cgi);
  @rows=();
  $main::DATA_DIR=$root;$main::TEMP_DIR="$root/stage";$main::BACKUP_DIR="$root/backup";
  $main::COMMON_DIR="$root/common";$main::SESSION_DIR="$root/session";
  $main::DATA_FILE='play';$main::GUILDBAL_FILE='guildbal';$main::GUILD_FILE='guild';
  $main::LASTTIME_FILE='lasttime';$main::COMMIT_FILE='commit';$main::FILE_EXT='.cgi';
  $main::MYDIR='street';$main::BACKUP=3;$main::DIR_PERMISSION=0700;
  @main::BACKUP_FILES=qw(log0 log1 log2 guildbal play);
  $main::BACKUP_TIME=3600;$main::LOG_EXPIRE_TIME=129600;$main::LOCKED='';
  $main::MAX_MONEY=1000000000;
  $main::DTlasttime=$in->{startSeconds};$main::DTnextid=$in->{disk}{nextid};
  $main::DTblockip='';$main::DTTaxrate=0;$main::DTtown={};%main::GUILD_DETAIL=();
  %main::id2idx=map{$main::DT[$_]{id}=>$_}0..$#main::DT;
  make_path(map{"$root/$_"} qw(stage backup backup1 backup2 backup3 common session events));
  put("$root/play.cgi",$in->{disk}{initialPlay});
  put("$root/guild.cgi","use utf8;\n".'$GUILDIDX_name=0;$GUILDIDX_dealrate=1;$GUILDIDX_feerate=2;%GUILD=();1;');
  if(my $g=$in->{settlement}{guild}){
    put("$root/guild.cgi",$g->{definitions});put("$root/common/$_.pl",$g->{common}{$_}) for keys %{$g->{common}};
  }
  put("$root/common/drapay-street.cgi",$in->{settlement}{arena}) if defined $in->{settlement}{arena};
  put("$root/guildbal.cgi",$in->{settlement}{guild}?$in->{settlement}{guild}{ledger}:'');put("$root/lasttime.cgi",'clock');
  for my $i(0..2){put("$root/log$i.cgi","live-$i\n");}
  for my $g('',1,2,3){for my $n(@files){put("$root/backup$g/$n","prior-$g/$n\n");}}
  my $start=$in->{startSeconds};
  utime($start-7200,$start-7200,"$root/backup/play.cgi") or die $!;
  utime($start-129600,$start-129600,"$root/log1.cgi") or die $!;
  for my $n('old.cgi','edge.cgi','keep.txt'){
    put("$root/session/$n",'source session');
    my $t=$in->{settlement}{commandNowSeconds}-604800-($n eq 'old.cgi'?1:0);
    utime($t,$t,"$root/session/$n") or die $!;
  }
  if($in->{settlement}{closure}){
    make_path("$root/log","$root/subdata");
    $main::LOG_DIR="$root/log";$main::SUBDATA_DIR="$root/subdata";$main::LOG_DELETESHOP_FILE='delete';$main::LOG_SIZE_MAX=30000;
    @ENV{qw(SCRIPT_NAME REMOTE_ADDR REMOTE_HOST)}=('','','');$main::USER='';
    {no warnings 'redefine';*main::GetTrueIP=sub {''};}
    put("$root/subdata/$_",'subdata') for @{$in->{settlement}{subdata}};
  }
  my $read=source('inc-func.cgi');my $write=source('write.cgi');
  my($fields)=$read=~/\@DTindexnamelist=\s*qw\(([^)]*)\)/s;
  my($state)=$read=~/\@STATEnamelist=\s*qw\(([^)]*)\)/s;
  @main::DTindexnamelist=grep{length}split(/\s+/,$fields);
  @main::STATEnamelist=grep{length}split(/\s+/,$state);
  die 'source disk columns' unless @main::DTindexnamelist==32&&@main::STATEnamelist==11;
  for my $k(@main::DTindexnamelist){die "explicit original shop field $k required" if grep{!exists $_->{$k}}@main::DT;}
  compileFn($read,'GetPath','R4DiskGetPath');compileFn($read,'DataRead');
  for my $n(qw(DataWrite DataFilesBackup DataCommitOrAbort CheckLockStatus)){compileFn($write,$n)}
  eval 'package main;no strict;no warnings;'.substr($read,index($read,'package AutoVar;')) or die $@;
  compileFn(source('period.cgi')."\n",'DragonBalance');
  # The probe reads its sources whole; the real CGI reads this file by lines.
  {no warnings 'redefine';my $balance=\&main::DragonBalance;*main::DragonBalance=sub {local $/="\n";$balance->()};}
  my $guild=source('pinned-guildsub.cgi');
  compileFn($guild,'GetGuildDirFiles');compileFn($guild,'MakeGuildFile');
  compileFn(source('pinned-guild.cgi'),'WriteGuildData');
  if(my $g=$in->{settlement}{guild}){
    # The original list file, definitions and money of this street.
    my $guildData=source('pinned-guild.cgi');
    {no warnings 'redefine';compileFn($guildData,'ReadGuildData','R4DiskReadGuildData');compileFn($guildData,'EditGuildMoney');
      compileFn($guild,'ReadGuild','R4DiskReadGuild');compileFn(source('pinned-config.cgi'),'ReadConfig');compileFn(source('pinned-sub.cgi'),'GetString','R4DiskGetString');*main::GetString=\&main::R4DiskGetString;}
    my $made=eval "package main;no strict;no warnings;".get("$root/guild.cgi");die "guild file $@" unless $made;
    {local $/="\n";no warnings 'once';my $path=\&main::GetPath;no warnings 'redefine';local *main::GetPath=\&main::R4DiskGetPath;
      main::R4DiskReadGuild();main::R4DiskReadGuildData();}
    my $now=$in->{settlement}{commandNowSeconds};
    utime($now-10,$now-10,"$root/guild.cgi") or die $!;
    for my $c(keys %{$g->{common}}){my $t=$g->{rebuild}?$now-5:$now-20;utime($t,$t,"$root/common/$c.pl") or die $!;}
  }
  my $log=source('pinned-log.cgi');
  compileFn($log,'PushLog','R4DiskPushLog');compileFn($log,'RenewLog');
  my $priorPath=\&main::GetPath;
  {
    no warnings 'redefine';
    *main::GetPath=sub {
      return $priorPath->(@_) if @_==3&&$_[1]=~/^event-[sne]$/;
      return "$root/events/$_[2].cgi" if @_==3&&$_[1] eq 'event';
      return main::R4DiskGetPath(@_);
    };
    *main::OpenAndCheck=sub {open(main::OUT,'>:encoding(UTF-8)',$_[0]) or die $!};
    *main::RenameAndCheck=sub {rename($_[0],$_[1]) or die $!};
    *main::OutError=sub {die "source disk error $_[0]"};
    *main::l=sub {my($v,@args)=@_;$v=$in->{translations}{$v} if exists $in->{translations}{$v};$v=~s/%([1-9]\d*)/defined($args[$1-1])?$args[$1-1]:''/gex;return $v};
    *main::PushLog=sub {
      push @main::LOG,[@_];
      local @main::LOG=@rows;main::R4DiskPushLog(@_);@rows=@main::LOG;1;
    };
    *main::WriteLog=sub {
      push @main::LOG,[@_];
      local @main::LOG=@rows;main::R4DiskPushLog($_[0],$_[1],$_[3]);@rows=@main::LOG;1;
    };
  }
  for my $code(keys %$generated){put("$root/events/$code.cgi","use utf8;\n".$generated->{$code}."\n1;\n")}
  put("$root/events/happy.cgi","1;\n");
  if(my $lord=$in->{settlement}{lord}){
    # A street with a lord: its tax rate, army.cgi and the real file helpers.
    put("$root/events/rebel.cgi","1;\n");put("$root/army.cgi",$lord->{armyBytes});
    $main::DTTaxrate=$lord->{taxRate};
    my $config=OriginalGiftMapUseHarness::source('../../../_config.cgi');
    ($main::BAL_NAME)=$config=~/^\$BAL_NAME\s*='([^']+)';/m or die 'rebel name';
    ($main::BAL_JOB)=$config=~/^\$BAL_JOB\s*='([^']+)';/m or die 'rebel job';
    no warnings 'redefine';
    my $army=source('pinned-army.cgi');compileFn($army,'ReadArmy','R4DiskReadArmy');compileFn($army,'WriteArmy');
    *main::ReadArmy=sub {local $/="\n";main::R4DiskReadArmy()};
  }
}
sub finish {
  my($now,$in)=@_;
  $main::DTlasttime=$now;
  if($in&&$in->{settlement}{guild}){
    my($make)=source('inc-turn.cgi')=~/(\tmy \$guildfilelasttime=0;[\s\S]*?MakeGuildFile\(\) if [^\n]*\n)/;
    die 'source guild refresh moved' unless $make;
    eval "package main;no strict;no warnings;use utf8;\n$make\n1;" or die $@;
  }
  main::WriteGuildData();main::DataWrite();
  {local @main::LOG=@rows;main::RenewLog();}
  my $stage={map {$_=>get("$root/stage/$_")} grep{-e "$root/stage/$_"||!$in->{shops}} qw(guild.cgi guildbal.cgi play.cgi log0.cgi)};
  main::DataCommitOrAbort(0);
  die 'commit marker left behind' if -e "$root/commit.cgi";
  my $live={map {$_=>get("$root/$_")} grep{-e "$root/$_"||!$in->{shops}} qw(guild.cgi guildbal.cgi play.cgi log0.cgi log1.cgi log2.cgi)};
  my @generations=map{snapshot("$root/backup$_")}1..3;
  my $backup=snapshot("$root/backup");
  my $mtime=0+(stat("$root/lasttime.cgi"))[9];
  opendir my $d,"$root/session" or die $!;my @sessions=sort grep{$_ ne '.'&&$_ ne '..'}readdir $d;closedir $d;
  @main::DT=();%main::DTevent=();@main::DTwholestore=();$main::STATE={};$main::DTtown={};
  main::DataRead(); # actual original DataRead and AutoVar, including active event require
  if($in&&$in->{settlement}{closure}){
    opendir my $s,"$root/subdata" or die $!;my @sub=sort grep{!/^\./}readdir $s;closedir $s;
    return {live=>$live,generations=>\@generations,backup=>$backup,sessions=>\@sessions,rows=>\@rows,subdata=>\@sub,
      archive=>{map{$_=>get("$root/log/$_")}grep{-e "$root/log/$_"}qw(delete.cgi delete-old.cgi)},shops=>scalar(@main::DT),
      ($in->{settlement}{guild}?(common=>[sort map{/^(\w+)\.pl$/?$1:()}do{opendir my $c,"$root/common" or die $!;readdir $c}],
        members=>{map{$_->{id}=>[$_->{guild},$_->{user}{_so_e}]}@main::DT}):()),
      ($in->{settlement}{lord}?(lord=>{taxRate=>0+$main::DTTaxrate,army=>get("$root/army.cgi")}):())};
  }
  my $shop=$main::DT[0];my %scalars=map{$_=>"$shop->{$_}"}@main::DTindexnamelist;
  no warnings 'uninitialized';
  return {stage=>$stage,live=>$live,generations=>\@generations,backup=>$backup,lasttimeMtime=>$mtime,sessions=>\@sessions,
    rows=>\@rows,reloaded=>{lasttime=>0+$main::DTlasttime,people=>0+$main::DTpeople,events=>{map{$_=>0+$main::DTevent{$_}}keys %main::DTevent},
      state=>{map{$_=>0+$main::STATE->{$_}}@main::STATEnamelist},
      csv=>join(',',@main::DTwholestore),shop=>\%scalars,
      item=>[map{0+$_}@{$shop->{item}}],exp=>{map{$_=>0+$shop->{exp}{$_}}keys %{$shop->{exp}}},
      itemtoday=>{map{$_=>0+$shop->{itemtoday}{$_}}keys %{$shop->{itemtoday}}},
      itemyesterday=>{map{$_=>0+$shop->{itemyesterday}{$_}}keys %{$shop->{itemyesterday}}},
      user=>$shop->{user}}};
}
1;
