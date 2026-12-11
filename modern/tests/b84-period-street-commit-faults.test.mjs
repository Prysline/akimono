import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewStreetCommitFaults,projectStreetCommitFaults} from '../src/b-period-street-commit-faults.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources={write:read('write.cgi'),lock:read('lock.cgi'),turn:read('inc-turn.cgi')};
const review=reviewStreetCommitFaults(sources);
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);
my $x=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});
our($DATA_DIR,$TEMP_DIR,$FILE_EXT,$COMMIT_FILE,$LOG_ERROR_FILE);
$DATA_DIR=tempdir(CLEANUP=>1);$TEMP_DIR="$DATA_DIR/stage";mkdir $TEMP_DIR or die $!;
$FILE_EXT='.cgi';$COMMIT_FILE='commit';
sub GetPath{return "$DATA_DIR/$_[0].cgi"}
sub WriteErrorLog{} sub l{return $_[0]} sub OutError{die "SOURCE_ERROR\n"}
sub put{my($p,$s)=@_;open my $h,'>:raw',$p or die $!;print {$h}$s;close $h or die $!}
my $marker=GetPath('commit');
for my $n(@{$x->{names}}){put("$TEMP_DIR/$n",'new');put("$DATA_DIR/$n",'old')}
if($x->{marker} eq 'file'){put($marker,'old marker')}
if($x->{marker} eq 'dir'){mkdir $marker or die $!}
opendir(my $d,$TEMP_DIR) or die $!;my @order=grep(/.$FILE_EXT$/,readdir($d));closedir($d);
if($x->{fault} eq 'rename'){my $p="$DATA_DIR/$order[1]";unlink $p or die $!;mkdir $p or die $!;put("$p/keep",'x')}
if($x->{fault} eq 'discard'){my $p="$TEMP_DIR/$order[0]";unlink $p or die $!;mkdir $p or die $!}
require './write.cgi';require './lock.cgi';
my $original=\&RenameAndCheck;my @verified;my @attempted;
{no warnings 'redefine';*RenameAndCheck=sub{my($a,$b)=@_;my $n=$a;$n=~s{.*/}{};push @attempted,$n;$original->(@_);push @verified,$n}}
my $ok=eval{DataCommitOrAbort($x->{abort});1};die $@ unless $ok||$@ eq "SOURCE_ERROR\n";
my @left=grep{-e "$TEMP_DIR/$_"}@order;
print JSON::PP->new->utf8->encode({order=>\@order,verified=>\@verified,attempted=>\@attempted,left=>\@left,marker=>-e $marker?JSON::PP::true:JSON::PP::false,ok=>$ok?JSON::PP::true:JSON::PP::false});
`;
const oracle=x=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(x),encoding:'utf8'}));
const success={renamed:true,sourceExists:false,destinationExists:true};
const failed=Array.from({length:5},()=>({renamed:false}));
const project=(o,x,extra)=>projectStreetCommitFaults({review,abort:x.abort,markerExists:x.marker!=='absent',stagedFilenames:o.order,...extra});
test('B84 frozen multi-file rename failure preserves prefix and marker, later files not attempted',()=>{
 const x={names:['z.cgi','a.cgi','m.cgi'],marker:'absent',fault:'rename',abort:false},o=oracle(x);
 const p=project(o,x,{markerOpenAttempts:[true],renameAttempts:[{name:o.order[0],probes:[success]},{name:o.order[1],probes:failed}]});
 assert.equal(o.ok,false);assert.equal(o.marker,true);assert.deepEqual(o.verified,p.verifiedRenames);
 assert.deepEqual(o.attempted,o.order.slice(0,2));assert.deepEqual(o.left,o.order.slice(1));
 assert.deepEqual(p.unattemptedRenames,o.order.slice(2));assert.equal(p.failure.effectUncertain,true);assert.equal(p.markerCleanupReached,false);
});
test('B84 frozen marker open failure stops before any rename; recovery marker commits without open',()=>{
 const x={names:['a.cgi','z.cgi'],marker:'dir',fault:'none',abort:false},o=oracle(x);
 const p=project(o,x,{markerOpenAttempts:Array(6).fill(false)});
 assert.equal(o.ok,false);assert.equal(o.marker,true);assert.deepEqual(o.left,o.order);assert.deepEqual(o.attempted,[]);assert.equal(p.failure.phase,'marker-open');
 const y={...x,marker:'file',abort:true},q=oracle(y),v=project(q,y,{renameAttempts:q.order.map(name=>({name,probes:[success]})),markerUnlinkResult:true});
 assert.equal(q.ok,true);assert.equal(q.marker,false);assert.deepEqual(q.left,[]);assert.deepEqual(v.verifiedRenames,q.verified);assert.equal(v.mode,'recover');
});
test('B84 frozen abort unlink and empty marker unlink failures do not throw or imply durability',()=>{
 const x={names:['a.cgi','z.cgi'],marker:'absent',fault:'discard',abort:true},o=oracle(x);
 const p=project(o,x,{discardResults:o.order.map(name=>({name,unlinked:!o.left.includes(name)}))});
 assert.equal(o.ok,true);assert.deepEqual(o.left,o.order.slice(0,1));assert.equal(p.discardAttempts[0].unlinked,false);assert.equal(p.sourceReturned,true);assert.equal(p.committable,false);
 for(const marker of ['file','dir']){const y={names:[],marker,fault:'none',abort:true},q=oracle(y),v=project(q,y,{markerUnlinkResult:!q.marker});
 assert.equal(q.ok,true);assert.equal(q.marker,marker==='dir');assert.equal(v.markerUnlinkAttempted,true);assert.equal(v.markerUnlinkResult,!q.marker)}
});
test('B84 source pin drift, actual order, extra or unknown observations fail closed',()=>{
 assert.throws(()=>reviewStreetCommitFaults({...sources,write:sources.write+'\n'}),/source drift/);
 const x={review,abort:false,markerExists:false,stagedFilenames:['z.cgi','a.cgi'],markerOpenAttempts:[true]};
 assert.throws(()=>projectStreetCommitFaults({...x,renameAttempts:[{name:'a.cgi',probes:[success]}]}),/actual readdir/);
 assert.throws(()=>projectStreetCommitFaults({...x,renameAttempts:[{name:'z.cgi',probes:failed},{name:'a.cgi',probes:[success]}]}),/unexpected rename/);
 assert.throws(()=>projectStreetCommitFaults({...x,review:{committable:false}}),/source review/);
 const p=projectStreetCommitFaults({...x,renameAttempts:[{name:'z.cgi',probes:[success]},{name:'a.cgi',probes:[success]}],markerUnlinkResult:false});
 assert.deepEqual(p.verifiedRenames,['z.cgi','a.cgi']);assert.equal(p.markerUnlinkResult,false);assert.equal(p.atomic,false);
});
