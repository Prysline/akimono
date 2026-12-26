use strict;
use warnings;no warnings 'once';
use utf8;
use JSON::PP;
use FindBin;
use File::Spec;
use File::Temp qw(tempdir);

# Runs the original inc-dock.cgi on shops given on STDIN. As it stands the file
# does not compile, reads its counter from an undeclared variable and looks for
# the voyage under a name that is never written, so those three places are
# corrected here; everything else is the original text.
open my $fh,'<:encoding(UTF-8)',File::Spec->catfile($FindBin::Bin,'..','..','streets','watlas','custom','inc-dock.cgi') or die "dock: $!";
my $code=do {local $/;<$fh>};close $fh;
$code=~s/^OutError\(l\("([^"]+)"\) if -e \(GetPath\(\$SUBDATA_DIR,\$DT->\{id\}\."-exp"\)\.\$Q\{ship\}\)\);$/OutError(l("$1")) if -e GetPath(\$SUBDATA_DIR,\$DT->{id}."-exp".\$Q{ship});/m or die 'voyage check';
$code=~s/my \$csr=0;/\$scr=0;/ or die 'counter';
my @out;
for my $q(@{decode_json(do {local $/;<STDIN>})}){
  my $dir=tempdir(CLEANUP=>1);
  no warnings 'redefine';
  { package dock; our ($SUBDATA_DIR,$DT,%Q,@subdata,$scr); }
  $dock::SUBDATA_DIR=$dir;$dock::DT={%{$q->{shop}},item=>[@{$q->{shop}{item}}]};
  %dock::Q=(ship=>$q->{fleet},map {$_=>1} @{$q->{boxes}});
  @dock::subdata=defined $q->{file}?split(',',$q->{file}):();
  *dock::GetPath=sub {File::Spec->catfile($_[0],$_[1].'.cgi')};
  *dock::l=sub {$_[0]};*dock::OutError=sub {die "REFUSED $_[0]\n"};
  *dock::OpenAndCheck=sub {no strict 'refs';open(*{'dock::OUT'},'>:encoding(UTF-8)',$_[0]) or die $!};
  *dock::DataWrite=*dock::DataCommitOrAbort=*dock::UnLock=sub {};
  my $abi=dock::GetPath($dir,$q->{shop}{id}.'-abi'.$q->{fleet});
  if(defined $q->{file}){open my $o,'>',$abi or die;print $o $q->{file};close $o}
  if($q->{atSea}){open my $o,'>',dock::GetPath($dir,$q->{shop}{id}.'-exp'.$q->{fleet}) or die;close $o}
  my $ok=eval "package dock;no strict;no warnings;our(\$SUBDATA_DIR,\$DT,\%Q,\@subdata,\$scr);$code";
  my $why=$@;
  if(!$ok){die $why unless $why=~/^REFUSED (.*)$/m;push @out,{refused=>$1};next}
  my $file;if(-e $abi){open my $i,'<',$abi or die;local $/;$file=<$i>;close $i}
  push @out,{item=>[map {$_+0} @{$dock::DT->{item}}],file=>$file};
}
print encode_json(\@out);
