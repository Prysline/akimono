import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewScopedAccountHouse,materializeScopedAccountHouseEffect} from '../src/b-account-shared-house-scope.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources=Object.fromEntries(Object.entries({wrapper:'pinned-bride.cgi',town:'pinned-hometown.cgi',edit:'pinned-inc-html-bride-edit.cgi',form:'pinned-inc-html-bride.cgi',view:'pinned-inc-html-bride-list.cgi',map:'../../../custom/inc-hometown.cgi',calc:'calc.cgi',config:'../../../_config.cgi',itemDsl:'../../../custom/inc-item-data.cgi',rebelDsl:'../../../custom/inc-rebel-data.cgi',func:'inc-func.cgi',write:'write.cgi'}).map(([k,p])=>[k,read(p)]));
const review=reviewScopedAccountHouse(sources);
const shop=(id,name)=>({id,status:1,name,shopname:name+'店',point:100,money:100000000,lastlogin:900000,item:Array.from({length:79},(_,i)=>i===0?100:0)});
const closed={id:103,status:0,archive:{money:123}};
const base=()=>({review,world:{schema:'akimono.memory-world.v2',worldId:'world-one',streetId:'standard-street',revision:5,nowSeconds:999000,shops:[shop(100,'甲'),closed,shop(101,'乙'),shop(102,'丙')]},actor:{worldId:'world-one',streetId:'standard-street',revision:5,shopId:100,ownerName:'甲'},generation:8,observedAtSeconds:1000000,bride:{worldId:'world-one',streetId:'standard-street',revision:5,generation:8,observedAtSeconds:1000000,sourceName:'bride.cgi',file:{status:'absent'}},body:{expectedRevision:5,command:{kind:'new',targetId:101}}});
const next=(x,e,shopId,command)=>{
 const revision=x.world.revision+1,generation=x.generation+1,observedAtSeconds=x.observedAtSeconds+10;
 return {...x,world:{...x.world,revision,shops:e.shops},actor:{...x.actor,revision,shopId,ownerName:e.shops.find(s=>s.id===shopId).name},generation,observedAtSeconds,bride:{...x.bride,revision,generation,observedAtSeconds,file:{status:'present',bytes:e.brideWrite.bytes,mtime:x.observedAtSeconds}},body:{expectedRevision:revision,command}};
};
const apply=x=>{const before=structuredClone({...x,review:null});const e=materializeScopedAccountHouseEffect(x);assert.deepEqual({...x,review:null},before);assert.equal(e.committable,false);assert.deepEqual(e.shops[1],closed);assert.deepEqual(e.shops[3],x.world.shops[3]);return e;};
// Controlled oracle: evaluate the exact pinned CheckUserPass subroutine,
// authenticate against an isolated session file, then run frozen bride.cgi.
// DataWrite captures the DT rows at its real invocation boundary; it is
// deliberately not a disk/publication oracle. Non-DataWrite actions preserve
// the prior persisted rows even though request-local DT.lastlogin changed.
const perl=[
 'use utf8;use JSON::PP;use File::Temp qw(tempdir);',
 'my $in=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});',
 'our(@DT,$DT,%id2idx,%name2idx,%name2pass,%Q,@ITEM,$NOW_TIME,$MAX_MONEY,$HouseMax,$TEMP_DIR,$SESSION_DIR,$SESSION_TIMEOUT_TIME,$MASTER_USER,@trace,@logs,@persisted);',
 '@DT=@{$in->{shops}}; %id2idx=map{($DT[$_]{id}=>$_)}0..$#DT; %name2idx=map{($DT[$_]{name}=>$_)}0..$#DT; %name2pass=map{($_->{name}=>"fixture")}@DT;',
 '$NOW_TIME=$in->{observedAtSeconds};$MAX_MONEY=999999999;$HouseMax=5;$SESSION_TIMEOUT_TIME=86400;$MASTER_USER=0;',
 '$ITEM[1]={name=>"herb",price=>50,limit=>4000,flag=>"",scale=>"unit"};',
 'my $root=tempdir(CLEANUP=>1);$TEMP_DIR="$root/stage";mkdir $TEMP_DIR or die $!;$SESSION_DIR="$root/session";mkdir $SESSION_DIR or die $!;',
 'my $name=$DT[$id2idx{$in->{actorId}}]{name};my $session="$SESSION_DIR/$name.cgi";open my $sf,">:encoding(UTF-8)",$session or die $!;print {$sf} "fixture-session\\n";close $sf;utime($NOW_TIME-1,$NOW_TIME-1,$session);',
 'open my $src,"<:encoding(UTF-8)","inc-func.cgi" or die $!;my $source=do{local $/;<$src>};close $src;my ($auth)=$source=~/(sub CheckUserPass\\n\\{.*?\\n\\})\\n\\nsub Get02D/s;die "missing exact auth" unless $auth;eval $auth;die $@ if $@;',
 'sub GetCookieSession {return ("","","")} sub SetCookieSession {}',
 'sub GetPath {return @_==1?"$root/$_[0].cgi":"$_[0]/$_[1].cgi";}',
 'open my $f,">:encoding(UTF-8)",GetPath("bride") or die $!;print {$f}$in->{brideBytes};close $f;',
 'sub l {my($key,@args)=@_;return {key=>$key,args=>\\@args};} sub GetTagImgKao {""} sub OutError {die "SOURCE_REFUSAL"}',
 'sub Lock {} sub DataRead {} sub RequireFile {my($name)=@_;if($name eq "inc-html-bride-edit.cgi"){my $ok=do "./pinned-inc-html-bride-edit.cgi";die "$@ $!" unless $ok;}elsif($name ne "inc-html-bride.cgi"&&$name ne "inc-html-bride-list.cgi"){die "unexpected include $name";}}',
 'sub OpenAndCheck {push @trace,"bride-stage";open(OUT,">:encoding(UTF-8)",$_[0]) or die $!}',
 'sub DataWrite {push @trace,"data-write";@persisted=map{$_->{lastlogin}}@DT} sub PushLog {push @logs,[@_]} sub RenewLog {push @trace,"renew-log"} sub DataCommitOrAbort {push @trace,"commit-request"} sub UnLock {push @trace,"unlock"} sub OutSkin {}',
 '@persisted=map{$_->{lastlogin}}@DT;require "./calc.cgi";my $c=$in->{command};%Q=(nm=>$name,ss=>"fixture-session",mode=>$c->{kind},tg=>$c->{targetId},idx=>$c->{no},place=>$c->{place},it=>$c->{item},num=>$c->{count});',
 'my $ok=do "./pinned-bride.cgi";die "source wrapper $@ $!" unless $ok;',
 'open my $out,"<:encoding(UTF-8)",GetPath($TEMP_DIR,"bride") or die $!;my $bytes=do{local $/;<$out>}//"";close $out;',
 'print JSON::PP->new->utf8->encode({lastlogin=>\\@persisted,transient=>$DT->{lastlogin},brideBytes=>$bytes,stages=>\\@trace,logCalls=>\\@logs});'
].join('\n');
function compare(x){
 const e=apply(x),o=JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify({shops:x.world.shops.filter(s=>s.status===1),actorId:x.actor.shopId,observedAtSeconds:x.observedAtSeconds,brideBytes:x.bride.file.bytes??'',command:x.body.command}),encoding:'utf8'}));
 assert.equal(o.transient,x.observedAtSeconds);
 assert.deepEqual(e.shops.filter(s=>s.status===1).map(s=>s.lastlogin),o.lastlogin);
 assert.equal(e.brideWrite.bytes,o.brideBytes);assert.deepEqual(e.stages.slice(4),o.stages);assert.deepEqual(e.logCalls,o.logCalls);return e;
}
test('B61 original login effect persists only with DataWrite: both members, storage, construction, divorce',()=>{
 let x=base(),e=compare(x);
 assert.equal(e.shops[0].lastlogin,1000000);
 const step=(id,c)=>{x=next(x,e,id,c);e=compare(x);return e;};
 step(101,{kind:'agree',no:1});
 step(100,{kind:'plus',no:1,item:-1,count:10000000});
 const prior=x.world.shops[0].lastlogin;
 const construction=step(100,{kind:'con',no:1,place:101});assert.equal(construction.dataWrite,false);assert.notEqual(construction.shops[0].lastlogin,x.observedAtSeconds);
 step(100,{kind:'plus',no:1,item:1,count:0});assert.equal(e.receipt.count,100);
 step(101,{kind:'minus',no:1,item:0,count:0});assert.equal(e.receipt.count,100);
 const divorce=step(101,{kind:'divorce',no:1});assert.equal(divorce.dataWrite,false);assert.equal(divorce.brideWrite.bytes,'');assert.notEqual(divorce.shops[2].lastlogin,x.observedAtSeconds);
});
test('B61 original refusal is bride-only and withdrawal alone persists actor login',()=>{
 const x=base(),e=compare(x);
 const rejected=compare(next(x,e,101,{kind:'dis',no:1}));assert.equal(rejected.shops[0].money,95000000);assert.equal(rejected.shops[2].lastlogin,900000);
 const withdrawn=compare(next(x,e,100,{kind:'end',no:1}));assert.equal(withdrawn.shops[0].money,100000000);assert.equal(withdrawn.shops[0].lastlogin,1000010);
});
test('B61 same numeric owner or file from another world, old revision or generation is refused',()=>{
 const x=base();
 for(const actor of [{...x.actor,worldId:'other-world'},{...x.actor,streetId:'other-street'},{...x.actor,revision:4},{...x.actor,ownerName:'乙'},{...x.actor,shopId:103}])assert.throws(()=>materializeScopedAccountHouseEffect({...x,actor}),/owner/);
 for(const patch of [{worldId:'other-world'},{streetId:'other-street'},{revision:4},{generation:7},{observedAtSeconds:999999},{sourceName:'common.box'}])assert.throws(()=>materializeScopedAccountHouseEffect({...x,bride:{...x.bride,...patch}}),/scope/);
 assert.throws(()=>materializeScopedAccountHouseEffect({...x,observedAtSeconds:998999}),/world/);
 assert.throws(()=>materializeScopedAccountHouseEffect({...x,body:{...x.body,actorId:101}}),/envelope/);
 assert.throws(()=>reviewScopedAccountHouse({...sources,func:sources.func+'\n'}),/source drift/);
});
test('B61 unknown is not absent; present empty is distinct; unrelated actor cannot move shared assets',()=>{
 const x=base();
 for(const bride of [null,{...x.bride,file:{status:'unknown'}}])assert.deepEqual(materializeScopedAccountHouseEffect({...x,bride}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 const a=apply(x),b=apply({...x,bride:{...x.bride,file:{status:'present',bytes:'',mtime:999999}}});
 assert.equal(a.expectedBride.file.status,'absent');assert.equal(b.expectedBride.file.status,'present');
 assert.deepEqual(a.brideWrite,b.brideWrite);
 assert.throws(()=>materializeScopedAccountHouseEffect(next(x,a,102,{kind:'agree',no:1})),/member/);
 const y=next(x,a,101,{kind:'agree',no:1}),m=apply(y);
 for(const c of [{kind:'plus',no:1,item:1,count:0},{kind:'minus',no:1,item:-1,count:0},{kind:'divorce',no:1},{kind:'con',no:1,place:101}])assert.throws(()=>materializeScopedAccountHouseEffect(next(y,m,102,c)),/member/);
});
