use strict;
use warnings;
use utf8;
use JSON::PP;
use FindBin;
use File::Spec;
use File::Temp qw(tempdir);
binmode STDOUT, ':raw';
our ($NOW_TIME,$DTlasttime,$LASTTIME_FILE,$UPDATE_TIME,$called,$path);
sub GetPath { die 'unexpected path' unless $_[0] eq $LASTTIME_FILE; return $path; }
sub RequireFile { die 'unexpected require' unless $_[0] eq 'inc-turn.cgi'; $called++; }
sub read_source {
 my ($file)=@_; open my $fh,'<:encoding(UTF-8)',$file or die $!;
 local $/; my $s=<$fh>; close $fh; return $s;
}
my $read=read_source(File::Spec->catfile($FindBin::Bin,'inc-func.cgi'));
my ($body)=$read=~/(sub Turn\s*\{.*?\n\})/s;
die 'frozen Turn extraction drift' unless $body;
my $config=read_source(File::Spec->catfile($FindBin::Bin,'..','..','..','_config.cgi'));
my ($expr)=$config=~/\$UPDATE_TIME\s*=\s*(60\*5)\s*;/;
die 'frozen update expression drift' unless defined $expr;
$UPDATE_TIME=eval $expr; die $@ if $@;
eval $body; die $@ if $@;
$LASTTIME_FILE='lasttime';
my $tmp=tempdir(CLEANUP=>1);
$path=File::Spec->catfile($tmp,'lasttime.cgi');
my @cases=(['missing',1000000,undef],['zero',1000000,0],
 ['future',1000000,1000001],['equal',1000000,1000000],
 ['299',1000000,999701],['300',1000000,999700],['301',1000000,999699],
 ['long-gap',1000000,700000]);
my @rows;
for my $case (@cases){
 my ($name,$now,$mtime)=@$case;
 unlink $path if -e $path;
 if(defined $mtime){open my $fh,'>',$path or die $!; close $fh; utime($mtime,$mtime,$path)==1 or die $!;}
 ($NOW_TIME,$called,$DTlasttime)=($now,0,undef);
 {no warnings 'uninitialized'; Turn();}
 push @rows,{name=>$name,nowSeconds=>$now,lasttimeMtime=>$mtime,due=>$called?JSON::PP::true:JSON::PP::false};
}
print JSON::PP->new->utf8->canonical->encode({updateSeconds=>$UPDATE_TIME,cases=>\@rows});
