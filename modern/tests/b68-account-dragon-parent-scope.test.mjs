import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {projectDragonParent} from '../src/original-r4-dragon-parent.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const pins={'inc-dras-predit':'4030330b0a2faf4d45158dbee22df62c91870ca7','name':'ae3b3a862fc78b8775795ed88d5d1911861b3d80','inc-dragon':'76bb00f247733630cbcc374a82f693638f653b71','drreadb':'1b13a1a855490c80c88b0fa117676c68b6440753','drreada':'01110533ae1a223f687f13b02f0aaeebd30c3155','drreadc':'f363bcdab6022581976b6b99dd5e095b51f5f238','drwrite':'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee','drlog':'e60cda027c87de25585ee59bf64a4cb24b9d1476'};
const read=name=>readFileSync(new URL('pinned-'+name+'.cgi',cwd));for(const [name,sha] of Object.entries(pins)){const b=read(name);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,name);}
const config=readFileSync(new URL('../../_config.cgi',import.meta.url));assert.equal(createHash('sha1').update('blob '+config.length+'\0').update(config).digest('hex'),'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0');
const ngNames=/@NG_SHOP_NAME\s*=\s*qw\(([^)]+)\)/.exec(config.toString('utf8'))[1].trim().split(/\s+/);
const perl=String.raw`use utf8; use JSON::PP; use File::Temp qw(tempdir);
our (@draws,@bounds);BEGIN {*CORE::GLOBAL::rand=sub {my($n)=@_;push @bounds,$n;die "NO_DRAW\n" unless @draws;return shift(@draws)*($n||1)}}
my $in=JSON::PP->new->utf8->decode(do {local $/;<STDIN>});
our ($COMMON_DIR,$COTEMP_DIR,$MYDIR,$NOW_TIME,$DT,%id2idx,@DRTIME,@trace,$LOG_EXPIRE_TIME,$IMAGE_URL,$IMAGE_EXT,$i,$TZ_JST,%Q,@NG_SHOP_NAME);
my $root=tempdir(CLEANUP=>1);$COMMON_DIR="$root/common";$COTEMP_DIR="$root/stage";mkdir $_ or die $! for ($COMMON_DIR,$COTEMP_DIR);
$MYDIR=$in->{street};$NOW_TIME=$in->{now};$LOG_EXPIRE_TIME=129600;@draws=@{$in->{draws}};$DT={id=>$in->{actorId}};@NG_SHOP_NAME=@{$in->{ngNames}};%Q=(%{$in->{command}},code=>$in->{command}{kind});$TZ_JST=32400;
$IMAGE_URL='./image';$IMAGE_EXT='.png';$i=$in->{sourceGlobalIndex};my $idx=0;for my $id(@{$in->{activeShopIds}}){$id2idx{$id}=$idx++}
sub GetPath {"$_[0]/$_[1].cgi"}
sub put {my($p,$s)=@_;open my $h,'>:encoding(UTF-8)',$p or die $!;print {$h} $s;close $h or die $!}
sub get {my($p)=@_;return '' unless -e $p;open my $h,'<:encoding(UTF-8)',$p or die $!;my $s=do {local $/;<$h>};close $h;return $s//''}
put(GetPath($COMMON_DIR,'dra-dr'),$in->{dragonText});put(GetPath($COMMON_DIR,'dra-pr'),$in->{parentText});
for my $k(keys %{$in->{live}//{}}){my $f=$in->{live}{$k};next unless defined $f;my $p=GetPath($COMMON_DIR,$k);put($p,$f->{text});utime($f->{mtime},$f->{mtime},$p) or die $!}
sub OutError {die "SOURCE_REFUSAL\n"}
sub l {my($s,@args)=@_;for my $j(0..$#args){my $n=$j+1;my $v=$args[$j]//'';$s=~s/%$n/$v/g}return $s}
sub OpenAndCheck {my($p)=@_;my($f)=$p=~/([^\/]+)\.cgi$/;push @trace,$f;die "STAGE_FAILURE\n" if $in->{failLog}&&$f eq 'dra-log0';open(OUT,'>:encoding(UTF-8)',$p) or die $!}
sub RenameAndCheck {my($a,$b)=@_;my($f)=$a=~/([^\/]+)\.cgi$/;my($t)=$b=~/([^\/]+)\.cgi$/;push @trace,"$f->$t";rename($a,$b) or die $!}
sub CoDataCA {push @trace,'common-commit';1}
sub CoUnLock {push @trace,'common-unlock';1}
require './pinned-inc-dragon.cgi';require './pinned-drreadb.cgi';require './pinned-drwrite.cgi';require './pinned-drlog.cgi';require './pinned-name.cgi';
my $ok=do './pinned-inc-dras-predit.cgi';my $err=$@;die "unexpected parent failure $err $!" unless $ok||$err eq "SOURCE_REFUSAL\n"||$err eq "STAGE_FAILURE\n";
my $d=GetPath($COTEMP_DIR,'dra-dr');my $p=GetPath($COTEMP_DIR,'dra-pr');
my %live;for my $k(qw(dra-log0 dra-log1 dra-log2)){my $p=GetPath($COMMON_DIR,$k);$live{$k}=-e $p?{text=>get($p),mtime=>(stat($p))[9]}:undef}
print JSON::PP->new->utf8->encode({live=>\%live,ok=>$ok?JSON::PP::true:JSON::PP::false,dragonText=>get(-e $d?$d:GetPath($COMMON_DIR,'dra-dr')),parentText=>get(-e $p?$p:GetPath($COMMON_DIR,'dra-pr')),parentChanged=>-e $p?JSON::PP::true:JSON::PP::false,newLogText=>get(GetPath($COTEMP_DIR,'dra-log0')),drawBounds=>\@bounds,trace=>\@trace});
`;
const oracle=input=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(input),encoding:'utf8'}));
const DF=["no","birth","fm","color","name","town","owner","stable","race","apt","sp","spp","sr","srp","ag","agp","pw","pwp","hl","hlp","fl","flp","con","wt","gr","prize","sdwin","g3win","g2win","g1win"],PF=["no","birth","fm","color","name","town","owner","apt","hr","preg","sp","sr","ag","pw","hl","fl","prize","sdwin","g3win","g2win","g1win"],now=6000000;
const row=(keys,r)=>keys.map(k=>r[k]??'').join(',')+'\n';
const dragon=(over={})=>row(DF,{no:1,birth:now-864001,fm:1,color:2,name:'Dragon name',town:'alpha',owner:1,race:0,apt:2200,sp:50,spp:10,sr:30,srp:5,ag:20,pw:40,hl:20,fl:10,prize:300,...over});
const parent=(n,over={})=>row(PF,{no:n,birth:now-2000000,fm:n===1?1:0,color:0,name:'Parent '+n,town:n===1?'alpha':'beta',owner:1,apt:n===1?1400:2600,hr:n===1?20:80,sp:40,sr:30,ag:20,pw:40,hl:20,fl:10,prize:300,...over});
const fixture=(over={})=>({street:'alpha',activeShopIds:[1],actorId:1,now,dragonText:dragon(),parentText:parent(2)+parent(1),command:{kind:'retire',dr:1,check:'retire'},draws:[.5],ngNames:['管理','支','11','12','aa','http','?'],...over});
function compare(input){const before=structuredClone(input),o=oracle(input),a=projectDragonParent(input);assert.equal(o.ok,true);for(const k of ['dragonText','parentText','parentChanged','newLogText','drawBounds'])assert.deepEqual(a[k],o[k],k);assert.deepEqual(o.trace,[...(a.newLogText?['dra-log0']:[]),...(a.parentChanged?['dra-pr']:[]),'dra-dr','common-commit']);assert.deepEqual(a.payments,[]);assert.deepEqual(input,before);return a;}

import {reviewScopedDragonParent,materializeScopedDragonParentEffect,parseScopedDragonParentCommand} from '../src/b-account-dragon-parent-scope.mjs';
const sources={config:config.toString('utf8'),auth:readFileSync(new URL('inc-func.cgi',cwd),'utf8'),handler:read('inc-dras-predit').toString('utf8'),detail:read('dragon-detail').toString('utf8'),parentView:read('dragon-pr').toString('utf8'),name:read('name').toString('utf8'),log:read('drlog').toString('utf8'),readA:read('drreada').toString('utf8'),readB:read('drreadb').toString('utf8'),readC:read('drreadc').toString('utf8'),writer:read('drwrite').toString('utf8'),wrapper:read('slime-s').toString('utf8'),dragon:read('inc-dragon').toString('utf8')};
const review=reviewScopedDragonParent(sources);
const present=(bytes,mtime=now-1)=>({status:'present',bytes,mtime});
function scoped(command={kind:'retire',dr:1,check:'retire'}){
 const world={schema:'akimono.memory-world.v2',worldId:'world-a',streetId:'operating-a',revision:7,nowSeconds:now-1,shops:[{id:100,status:1,name:'Owner',money:7,lastlogin:3},{id:101,status:0,name:'Closed',money:-8}]};
 const actor={worldId:world.worldId,streetId:world.streetId,revision:7,shopId:100,ownerName:'Owner'};
 const commonScope={namespace:'common-a',version:8,sourceStreetCode:'alpha'};
 const files={'dra-dr':command.kind==='preg'?{status:'absent'}:present(dragon({owner:100})),'dra-pr':present(parent(2,{owner:100})+parent(1,{owner:100}))};
 if(command.kind==='retire')Object.assign(files,{'dra-log0':present('current\n'), 'dra-log1':present('previous\n',now-129601),'dra-log2':present('older\n',now-200000)});
 return {review,world,actor,commonScope,common:{worldId:world.worldId,streetId:world.streetId,revision:7,observedAtSeconds:now,...commonScope,files},observedAtSeconds:now,draws:command.kind==='preg'?Array(10).fill(.5):[.5],body:{expectedRevision:7,command}};
}
const original=x=>fixture({street:x.commonScope.sourceStreetCode,activeShopIds:[100],actorId:100,now,dragonText:x.common.files['dra-dr'].bytes??'',parentText:x.common.files['dra-pr'].bytes??'',command:x.body.command,draws:x.draws,ngNames,live:Object.fromEntries(['dra-log0','dra-log1','dra-log2'].map(k=>[k,x.common.files[k]?.status==='present'?{text:x.common.files[k].bytes,mtime:x.common.files[k].mtime}:null]))});
const opName=o=>o.kind==='rename-live'?o.from+'->'+o.to:o.file??o.kind;
function verify(x){
 const prior=structuredClone(x.common),a=materializeScopedDragonParentEffect(x),o=oracle(original(x));
 assert.equal(o.ok,true);assert.deepEqual(a.operations.map(opName),o.trace);assert.deepEqual(a.drawBounds,o.drawBounds);
 for(const v of a.operations.filter(v=>v.kind==='write-stage'))assert.equal(v.bytes,v.file==='dra-dr'?o.dragonText:v.file==='dra-pr'?o.parentText:o.newLogText);
 assert.deepEqual(a.expectedCommon,prior);assert.deepEqual(x.common,prior);assert.deepEqual(a.shops,x.world.shops);
 assert.equal(a.dataWrite,false);assert.equal(a.worldStateWritten,false);assert.equal(a.committable,false);assert.equal(a.atomic,false);assert.equal(a.requiresCleanCommonStage,true);assert.deepEqual(a.payments,[]);
 return a;
}
test('B68 retirement threshold keeps literal log and live rotation before rand95 and parent stage',()=>{
 const x=scoped(),a=verify(x);assert.deepEqual(a.operations.map(opName),['dra-log1->dra-log2','dra-log0->dra-log1','dra-log0','dra-pr','dra-dr','common-commit']);assert.deepEqual(a.drawBounds,[95]);assert.equal(a.drawBeforeOperation,3);assert.match(a.operations[2].bytes,/%1/);
 x.common.files['dra-log1']=present('previous\n',now-129600);const equal=verify(x);assert.deepEqual(equal.operations.map(opName),['dra-log0','dra-pr','dra-dr','common-commit']);assert.ok(equal.operations[0].bytes.endsWith('current\n'));assert.equal(equal.drawBeforeOperation,1);
});
test('B68 lower-prize retirement deletes only dragon with no draw or log; source form equality stays denied',()=>{
 const x=scoped();x.common.files['dra-dr']=present(dragon({owner:100,prize:299}));x.draws=[];const a=verify(x);assert.deepEqual(a.operations.map(opName),['dra-dr','common-commit']);assert.equal(a.drawBeforeOperation,null);
 x.common.files['dra-dr']=present(dragon({owner:100,birth:now-864000,prize:299}));assert.equal(oracle(original(x)).ok,true);assert.throws(()=>materializeScopedDragonParentEffect(x),/normal retire/);
});
test('B68 breeding uses cross-street sire, exact ten draws including zero trait and no fee',()=>{
 const x=scoped({kind:'preg',dr:1,pr:2,name:'新生競技龍名稱'});const a=verify(x);assert.deepEqual(a.operations.map(opName),['dra-pr','dra-dr','common-commit']);assert.equal(a.drawBeforeOperation,0);assert.equal(a.drawBounds.length,10);assert.equal(a.operations[1].bytes.split(',')[9],'2360');
 x.common.files['dra-pr']=present(parent(2,{owner:100,sp:0})+parent(1,{owner:100,sp:0}));const z=verify(x);assert.equal(z.drawBounds[2],0);
 x.common.files['dra-pr']=present(parent(2,{owner:100})+parent(1,{owner:100,preg:now-259200}));assert.equal(oracle(original(x)).ok,true);assert.throws(()=>materializeScopedDragonParentEffect(x),/normal breeding/);
});
test('B68 scope refuses foreign owner, unknown log, stale revision and unreviewed name or source',()=>{
 const x=scoped();for(const bad of [{...x,actor:{...x.actor,worldId:'world-b'}},{...x,common:{...x.common,version:9}},{...x,body:{...x.body,expectedRevision:6}}])assert.throws(()=>materializeScopedDragonParentEffect(bad),/Scoped dragon parent:/);
 assert.deepEqual(materializeScopedDragonParentEffect({...x,common:{...x.common,files:{...x.common.files,'dra-log1':{status:'unknown'}}}}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 assert.throws(()=>parseScopedDragonParentCommand({...x.body,draws:x.draws}),/exact command/);assert.throws(()=>reviewScopedDragonParent({...sources,parentView:sources.parentView+'\n'}),/source drift/);
 const b=scoped({kind:'preg',dr:1,pr:2,name:'管理測試名稱'});assert.equal(oracle(original(b)).ok,false);assert.throws(()=>materializeScopedDragonParentEffect(b),/invalid name/);
 b.body.command.name='新生競技龍名稱';b.common.files['dra-pr']=present(parent(2,{owner:100})+parent(1,{owner:100,town:'beta'}));assert.equal(oracle(original(b)).ok,false);assert.throws(()=>materializeScopedDragonParentEffect(b),/normal breeding/);
});
test('B68 original log-stage failure leaves live renames but consumes no retirement RNG and no parent/dragon stage',()=>{
 const x=scoped(),a=materializeScopedDragonParentEffect(x),o=oracle({...original(x),failLog:true});
 assert.equal(o.ok,false);assert.deepEqual(o.trace,['dra-log1->dra-log2','dra-log0->dra-log1','dra-log0']);assert.deepEqual(o.drawBounds,[]);assert.equal(o.parentChanged,false);assert.equal(o.dragonText,original(x).dragonText);assert.equal(o.live['dra-log0'],null);assert.equal(o.live['dra-log1'].text,'current\n');assert.equal(o.live['dra-log2'].text,'previous\n');assert.equal(a.drawBeforeOperation,3);assert.equal(a.atomic,false);
});
