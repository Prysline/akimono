import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {projectDragonPurchase} from '../src/original-r4-dragon-purchase.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const pins={'inc-dras-dredit':'3d995cc43a0c55c35903595ed2eb57805ece1578','inc-dragon':'76bb00f247733630cbcc374a82f693638f653b71','drreadb':'1b13a1a855490c80c88b0fa117676c68b6440753','drwrite':'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee','drlog':'e60cda027c87de25585ee59bf64a4cb24b9d1476','name':'ae3b3a862fc78b8775795ed88d5d1911861b3d80'};
const hash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
for(const [name,sha] of Object.entries(pins))assert.equal(hash(readFileSync(new URL('pinned-'+name+'.cgi',cwd))),sha,name);
const config=readFileSync(new URL('../../_config.cgi',import.meta.url));assert.equal(hash(config),'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0');
const ngNames=/@NG_SHOP_NAME\s*=\s*qw\(([^)]+)\)/.exec(config.toString('utf8'))[1].trim().split(/\s+/);
const perl=String.raw`use utf8; use JSON::PP; use File::Temp qw(tempdir);
our (@draws,@bounds);BEGIN {*CORE::GLOBAL::rand=sub {my($n)=@_;push @bounds,$n;die "NO_DRAW\n" unless @draws;return shift(@draws)*$n}}
my $in=JSON::PP->new->utf8->decode(do {local $/;<STDIN>});
our ($COMMON_DIR,$COTEMP_DIR,$MYDIR,$NOW_TIME,$DT,%id2idx,%Q,@NG_SHOP_NAME,$failStage,@trace);
my $root=tempdir(CLEANUP=>1);$COMMON_DIR="$root/common";$COTEMP_DIR="$root/stage";mkdir $_ or die $! for ($COMMON_DIR,$COTEMP_DIR);
$MYDIR=$in->{street};$NOW_TIME=$in->{now};$failStage=$in->{failStage};@NG_SHOP_NAME=@{$in->{ngNames}};@draws=@{$in->{draws}};
my $i=0;for my $row(@{$in->{shops}}){$id2idx{$row->{id}}=$i++;$DT=$row if $row->{id}==$in->{actorId}}
%Q=(code=>'new',map {$_=>$in->{command}{$_}} qw(name fm dist));
sub GetPath {"$_[0]/$_[1].cgi"}
sub put {my($p,$s)=@_;open my $h,'>:encoding(UTF-8)',$p or die $!;print {$h} $s;close $h or die $!}
sub get {my($p)=@_;return '' unless -e $p;open my $h,'<:encoding(UTF-8)',$p or die $!;my $s=do {local $/;<$h>};close $h;return $s//''}
my $pay=GetPath($COMMON_DIR,"drapay-$MYDIR");my $dragon=GetPath($COMMON_DIR,'dra-dr');my $stage=GetPath($COTEMP_DIR,'dra-dr');my $ranch=GetPath($COMMON_DIR,'dra-rc');
put($ranch,$in->{ranchText});put($dragon,$in->{dragonText});put($pay,$in->{payoutText});
sub l {$_[0]}
sub OutError {die "SOURCE_REFUSAL\n"}
sub OpenAndCheck {push @trace,'dragon-stage';die "STAGE_FAILURE\n" if $failStage;open(OUT,'>:encoding(UTF-8)',$_[0]) or die $!}
sub CoDataCA {push @trace,'common-commit';1}
require './pinned-inc-dragon.cgi';require './pinned-drreadb.cgi';require './pinned-drwrite.cgi';require './pinned-drlog.cgi';require './pinned-name.cgi';
my $ok=do './pinned-inc-dras-dredit.cgi';my $err=$@;die "unexpected dragon failure $err $!" unless $ok||$err eq "SOURCE_REFUSAL\n"||$err eq "STAGE_FAILURE\n";
print JSON::PP->new->utf8->encode({ok=>$ok?JSON::PP::true:JSON::PP::false,dragonText=>get($stage),liveDragon=>get($dragon),ranchText=>get($ranch),payoutText=>get($pay),actor=>$DT,drawBounds=>\@bounds,trace=>\@trace});
`;
const oracle=input=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(input),encoding:'utf8'}));
const ranch=(no,town,owner)=>[no,999999,'Ranch name',town,owner,'','','','',''].join(',')+'\n';
const fixture=(over={})=>({street:'alpha',shops:[{id:2,money:500000},{id:1,money:500000}],actorId:1,now:1000000,ranchText:ranch(1,'alpha',1),dragonText:'',payoutText:'',command:{kind:'dragon-new',name:'競技龍名稱測試',fm:1,dist:2},draws:Array(10).fill(0),ngNames,...over});
const compare=input=>{const before=structuredClone(input),o=oracle(input),a=projectDragonPurchase(input);assert.equal(o.ok,true);for(const k of ['dragonText','ranchText','payoutText','actor','drawBounds'])assert.deepEqual(a[k],o[k],k);assert.equal(o.liveDragon,input.dragonText);assert.deepEqual(o.trace,['dragon-stage','common-commit']);assert.equal(a.committable,false);assert.deepEqual(input,before);return a};

import {reviewScopedDragonPurchase,materializeScopedDragonPurchaseEffect,parseScopedDragonPurchaseCommand} from '../src/b-account-dragon-purchase-scope.mjs';
const read=n=>readFileSync(new URL(n,cwd),'utf8');
const sources={config:config.toString('utf8'),auth:read('inc-func.cgi'),handler:read('pinned-inc-dras-dredit.cgi'),name:read('pinned-name.cgi'),reader:read('pinned-drreadb.cgi'),writer:read('pinned-drwrite.cgi'),pay:read('pinned-drlog.cgi'),wrapper:read('pinned-slime-s.cgi'),dragon:read('pinned-inc-dragon.cgi')};
const review=reviewScopedDragonPurchase(sources);
const present=(bytes,mtime=999999)=>({status:'present',bytes,mtime});
function scoped(over={}){
 const world={schema:'akimono.memory-world.v2',worldId:'world-a',streetId:'operating-a',revision:7,nowSeconds:999999,shops:[{id:100,status:1,name:'Owner',money:500000,lastlogin:3},{id:101,status:0,name:'Closed',money:7}]};
 const actor={worldId:world.worldId,streetId:world.streetId,revision:7,shopId:100,ownerName:'Owner'};
 const commonScope={namespace:'common-a',version:8,sourceStreetCode:'alpha'};
 const observedAtSeconds=1000000;
 const common={worldId:world.worldId,streetId:world.streetId,revision:7,observedAtSeconds,...commonScope,files:{'dra-rc':present(ranch(1,'alpha',100)),'dra-dr':{status:'absent'},'drapay-alpha':present('101\t-2\n')}};
 return {review,world,actor,commonScope,common,observedAtSeconds,draws:Array(10).fill(.2),body:{expectedRevision:7,command:{kind:'dragon-new',name:'競技龍名稱測試',fm:1,dist:2}},...over};
}
const original=x=>fixture({street:x.commonScope.sourceStreetCode,shops:x.world.shops.filter(s=>s.status===1),actorId:x.actor.shopId,now:x.observedAtSeconds,ranchText:x.common.files['dra-rc'].bytes??'',dragonText:x.common.files['dra-dr'].bytes??'',payoutText:x.common.files['drapay-'+x.commonScope.sourceStreetCode].bytes??'',command:x.body.command,draws:x.draws});
test('B66 scoped dragon purchase matches pinned Perl bytes, ten draws and deferred live append',()=>{
 const x=scoped(),before=structuredClone(x.common),o=oracle(original(x)),a=materializeScopedDragonPurchaseEffect(x);
 assert.equal(o.ok,true);assert.deepEqual(a.drawBounds,o.drawBounds);assert.deepEqual(a.operations,[{kind:'append-live',file:'drapay-alpha',bytes:'100\t-500000\n',openFailure:'source-continues-without-append'},{kind:'write-stage',file:'dra-dr',bytes:o.dragonText},{kind:'common-commit'}]);
 assert.equal(o.payoutText,x.common.files['drapay-alpha'].bytes+a.payment.bytes);assert.deepEqual(a.shops,x.world.shops);assert.deepEqual(a.expectedCommon,before);assert.deepEqual(x.common,before);assert.equal(a.dataWrite,false);assert.equal(a.worldStateWritten,false);assert.equal(a.committable,false);assert.equal(a.atomic,false);assert.equal(a.requiresCleanCommonStage,true);assert.deepEqual(a.stages,['common-lock','street-read','player-auth','inc-dragon','inc-dras-dredit','append-live','write-stage','common-commit','common-unlock','render']);
});
test('B66 scoped purchase rejects stale and foreign scope, unknown is not absent',()=>{
 const x=scoped();for(const bad of [{...x,actor:{...x.actor,worldId:'world-b'}},{...x,actor:{...x.actor,shopId:101,ownerName:'Closed'}},{...x,common:{...x.common,version:9}},{...x,body:{...x.body,expectedRevision:6}},{...x,common:{...x.common,files:{...x.common.files,'dra-dr':present('',-1)}}}])assert.throws(()=>materializeScopedDragonPurchaseEffect(bad),/Scoped dragon purchase:/);
 assert.deepEqual(materializeScopedDragonPurchaseEffect({...x,common:{...x.common,files:{...x.common.files,'dra-dr':{status:'unknown'}}}}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 assert.throws(()=>parseScopedDragonPurchaseCommand({...x.body,draws:x.draws}),/exact command/);assert.throws(()=>reviewScopedDragonPurchase({...sources,handler:sources.handler+'\n'}),/source drift/);
});
test('B66 actual frozen purchase refusals and same numeric foreign ranch',()=>{
 for(const change of ['foreign','cash','name']){
  const x=scoped();if(change==='foreign')x.common.files['dra-rc']=present(ranch(1,'beta',100));if(change==='cash')x.world.shops[0].money=499999;if(change==='name')x.body.command.name='管理測試名稱';
  const o=oracle(original(x));assert.equal(o.ok,false);assert.deepEqual(o.drawBounds,[]);assert.equal(o.payoutText,original(x).payoutText);assert.throws(()=>materializeScopedDragonPurchaseEffect(x),/R4 dragon purchase:/);
 }
});
test('B66 original partial stage failure retains live payment and leaves dragon unchanged',()=>{
 const x=scoped(),a=materializeScopedDragonPurchaseEffect(x),o=oracle({...original(x),failStage:true});
 assert.equal(o.ok,false);assert.deepEqual(o.trace,['dragon-stage']);assert.equal(o.liveDragon,'');assert.equal(o.dragonText,'');assert.equal(o.payoutText,original(x).payoutText+a.operations[0].bytes);assert.equal(a.operations[1].kind,'write-stage');assert.equal(a.atomic,false);
});
