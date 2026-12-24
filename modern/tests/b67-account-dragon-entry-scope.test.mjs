import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {projectDragonEntry,reviewDragonEntryConfig} from '../src/original-r4-dragon-entry.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const pins={'inc-dras-dredit':'3d995cc43a0c55c35903595ed2eb57805ece1578','inc-dragon':'76bb00f247733630cbcc374a82f693638f653b71','drreadb':'1b13a1a855490c80c88b0fa117676c68b6440753','drreada':'01110533ae1a223f687f13b02f0aaeebd30c3155','drreadc':'f363bcdab6022581976b6b99dd5e095b51f5f238','drwrite':'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee'};
const read=name=>readFileSync(new URL('pinned-'+name+'.cgi',cwd));for(const [name,sha] of Object.entries(pins)){const b=read(name);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,name);}
const review=reviewDragonEntryConfig(read('inc-dragon').toString('utf8'));
const perl=String.raw`use utf8; use JSON::PP; use File::Temp qw(tempdir);
BEGIN {*CORE::GLOBAL::rand=sub {die "UNEXPECTED_RNG\n"}}
my $in=JSON::PP->new->utf8->decode(do {local $/;<STDIN>});
our ($COMMON_DIR,$COTEMP_DIR,$MYDIR,$NOW_TIME,$DT,%id2idx,%Q,@trace);
my $root=tempdir(CLEANUP=>1);$COMMON_DIR="$root/common";$COTEMP_DIR="$root/stage";mkdir $_ or die $! for ($COMMON_DIR,$COTEMP_DIR);
$MYDIR=$in->{street};$NOW_TIME=6000000;$DT={id=>$in->{actorId}};
my $i=0;for my $id(@{$in->{activeShopIds}}){$id2idx{$id}=$i++}
%Q=(%{$in->{command}},code=>$in->{command}{kind});my $rcode=$Q{rcode}//0;
sub GetPath {"$_[0]/$_[1].cgi"}
sub put {my($p,$s)=@_;open my $h,'>:encoding(UTF-8)',$p or die $!;print {$h} $s;close $h or die $!}
sub get {my($p)=@_;return '' unless -e $p;open my $h,'<:encoding(UTF-8)',$p or die $!;my $s=do {local $/;<$h>};close $h;return $s//''}
my %files=(dragonText=>'dra-dr',stableText=>'dra-st',ranchText=>'dra-rc',jockeyText=>'dra-jk',raceText=>"dra-rd$rcode");for my $k(keys %files){put(GetPath($COMMON_DIR,$files{$k}),$in->{$k}) if $in->{$k} ne ''}
sub l {$_[0]}
sub OutError {die "SOURCE_REFUSAL\n"}
sub OpenAndCheck {my($p)=@_;my($f)=$p=~/([^\/]+)\.cgi$/;push @trace,$f;open(OUT,'>:encoding(UTF-8)',$p) or die $!}
sub CoDataCA {push @trace,'common-commit';1}
require './pinned-inc-dragon.cgi';require './pinned-drreadb.cgi';require './pinned-drreada.cgi';require './pinned-drreadc.cgi';require './pinned-drwrite.cgi';
my $ok=do './pinned-inc-dras-dredit.cgi';my $err=$@;die "unexpected entry failure $err $!" unless $ok||$err eq "SOURCE_REFUSAL\n";
my %out;for my $k(keys %files){my $p=GetPath($COTEMP_DIR,$files{$k});$out{$k}=get(-e $p?$p:GetPath($COMMON_DIR,$files{$k}));}
print JSON::PP->new->utf8->encode({ok=>$ok?JSON::PP::true:JSON::PP::false,%out,trace=>\@trace});
`;
const oracle=input=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(input),encoding:'utf8'}));
const DF='no birth fm color name town owner stable race apt sp spp sr srp ag agp pw pwp hl hlp fl flp con wt gr prize sdwin g3win g2win g1win'.split(' ');
const SF='no birth name town owner emp tr con wt sp sr ag pw hl fl sdwin g3win g2win g1win'.split(' ');
const JF='no birth name town owner race ahead back sp sdwin g3win g2win g1win'.split(' ');
const RF='no birth name town owner prize sdwin g3win g2win g1win'.split(' ');
const row=(keys,r)=>keys.map(k=>r[k]??'').join(',')+'\n';
const dragon=(over={})=>row(DF,{no:1,birth:5000000,fm:0,color:0,name:'Dragon name',town:'alpha',owner:1,stable:7,race:0,apt:1400,sp:25,sr:30,ag:10,pw:40,hl:20,fl:10,con:70,wt:49,prize:0,...over});
const stable=(over={})=>row(SF,{no:7,birth:5000000,name:'Stable name',town:'beta',owner:1,emp:0,tr:20,con:25,wt:0,sp:1,sr:1,...over});
const jockey=(over={})=>row(JF,{no:3,birth:5000000,name:'Jockey name',town:'beta',owner:1,race:0,ahead:20,back:5,...over});
const ranch=(over={})=>row(RF,{no:4,birth:5000000,name:'Ranch name',town:'alpha',owner:1,...over});
const fixture=(over={})=>({street:'alpha',activeShopIds:[1,2],actorId:1,dragonText:dragon(),stableText:stable(),ranchText:ranch(),jockeyText:jockey(),raceText:'',command:{kind:'torace',dr:1,rcode:0,jock:0,str:1},...over});
const project=input=>projectDragonEntry({...input,review});
function compare(input){const before=structuredClone(input),o=oracle(input),a=project(input);assert.equal(o.ok,true);for(const k of ['dragonText','stableText','ranchText','jockeyText','raceText'])assert.deepEqual(a[k],o[k],k);assert.deepEqual(a.payments,[]);assert.deepEqual(a.drawBounds,[]);assert.equal(a.committable,false);assert.deepEqual(input,before);return {a,o};}

import {reviewScopedDragonEntry,materializeScopedDragonEntryEffect,parseScopedDragonEntryCommand} from '../src/b-account-dragon-entry-scope.mjs';
const sources={config:readFileSync(new URL('../../_config.cgi',import.meta.url),'utf8'),auth:readFileSync(new URL('inc-func.cgi',cwd),'utf8'),handler:read('inc-dras-dredit').toString('utf8'),detail:read('dragon-detail').toString('utf8'),readA:read('drreada').toString('utf8'),readB:read('drreadb').toString('utf8'),readC:read('drreadc').toString('utf8'),writer:read('drwrite').toString('utf8'),wrapper:read('slime-s').toString('utf8'),dragon:read('inc-dragon').toString('utf8')};
const scopedReview=reviewScopedDragonEntry(sources);
const present=(bytes,mtime=5999999)=>({status:'present',bytes,mtime});
function scoped(command={kind:'ent',dr:1,ent:7}){
 const world={schema:'akimono.memory-world.v2',worldId:'world-a',streetId:'operating-a',revision:7,nowSeconds:5999999,shops:[{id:100,status:1,name:'Owner',money:500000,lastlogin:3},{id:101,status:0,name:'Closed',money:7}]};
 const actor={worldId:world.worldId,streetId:world.streetId,revision:7,shopId:100,ownerName:'Owner'};
 const commonScope={namespace:'common-a',version:8,sourceStreetCode:'alpha'};
 const observedAtSeconds=6000000;
 const files={'dra-dr':present(dragon({owner:100,stable:''})),'dra-st':present(stable({owner:100}))};
 if(command.kind==='torace'){files['dra-rc']=present(ranch({owner:100}));files['dra-rd'+command.rcode]={status:'absent'};if(command.jock)files['dra-jk']=present(jockey({owner:100}));}
 const common={worldId:world.worldId,streetId:world.streetId,revision:7,observedAtSeconds,...commonScope,files};
 return {review:scopedReview,world,actor,commonScope,common,observedAtSeconds,body:{expectedRevision:7,command}};
}
const original=x=>fixture({street:x.commonScope.sourceStreetCode,activeShopIds:x.world.shops.filter(s=>s.status===1).map(s=>s.id),actorId:x.actor.shopId,dragonText:x.common.files['dra-dr'].bytes??'',stableText:x.common.files['dra-st'].bytes??'',ranchText:x.common.files['dra-rc']?.bytes??'',jockeyText:x.common.files['dra-jk']?.bytes??'',raceText:x.common.files['dra-rd'+x.body.command.rcode]?.bytes??'',command:x.body.command});
function verify(x){
 const prior=structuredClone(x.common),o=oracle(original(x)),a=materializeScopedDragonEntryEffect(x);
 assert.equal(o.ok,true);assert.deepEqual(a.operations.map(v=>v.file??v.kind),o.trace);
 for(const v of a.operations.filter(v=>v.kind==='write-stage'))assert.equal(v.bytes,v.file==='dra-dr'?o.dragonText:v.file==='dra-jk'?o.jockeyText:o.raceText);
 assert.deepEqual(a.expectedCommon,prior);assert.deepEqual(x.common,prior);assert.deepEqual(a.shops,x.world.shops);
 assert.equal(a.dataWrite,false);assert.equal(a.worldStateWritten,false);assert.equal(a.committable,false);assert.equal(a.atomic,false);assert.equal(a.requiresCleanCommonStage,true);assert.deepEqual(a.payments,[]);assert.deepEqual(a.drawBounds,[]);
 return a;
}
test('B67 scoped boarding uses only current dragon and stable observations, foreign same-ID stable remains valid',()=>{
 const x=scoped(),a=verify(x);assert.deepEqual(a.operations.map(v=>v.file??v.kind),['dra-dr','common-commit']);
 assert.deepEqual(a.stages,['common-lock','street-read','player-auth','inc-dragon','inc-dras-dredit','write-stage','common-commit','common-unlock','render']);
 x.common.files['dra-st']=present(stable({town:'alpha',owner:101}));assert.throws(()=>materializeScopedDragonEntryEffect(x),/source form/);
 x.common.files['dra-st']=present(stable({town:'beta',owner:101}));verify(x);
});
test('B67 scoped race entry matches frozen both race types and jockey-first stage order, no payment or RNG',()=>{
 for(const rcode of [0,1])for(const str of [0,1,2,3]){
  const x=scoped({kind:'torace',dr:1,rcode,jock:3,str});
  x.common.files['dra-rd'+rcode]=present('0,2,1\n');x.common.files['dra-dr']=present(dragon({owner:100,stable:7,race:1,prize:125,apt:2800,wt:57,con:50}));
  const a=verify(x);assert.deepEqual(a.operations.map(v=>v.file??v.kind),['dra-jk','dra-rd'+rcode,'dra-dr','common-commit']);
 }
});
test('B67 absent race initializes source header; no-jockey path does not read or write jockey, present empty denied',()=>{
 const x=scoped({kind:'torace',dr:1,rcode:1,jock:0,str:1});const a=verify(x);
 assert.deepEqual(a.operations.map(v=>v.file??v.kind),['dra-rd1','dra-dr','common-commit']);
 assert.ok(a.operations[0].bytes.startsWith('0,0,0\n'));
 x.common.files['dra-rd1']=present('');assert.deepEqual(materializeScopedDragonEntryEffect(x),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
});
test('B67 rejects stale, foreign and unknown common observations, wrong race file or extra inputs',()=>{
 const x=scoped({kind:'torace',dr:1,rcode:1,jock:0,str:1});
 for(const bad of [{...x,actor:{...x.actor,worldId:'world-b'}},{...x,actor:{...x.actor,shopId:101,ownerName:'Closed'}},{...x,common:{...x.common,version:9}},{...x,body:{...x.body,expectedRevision:6}},{...x,common:{...x.common,files:{...x.common.files,'dra-rd0':{status:'absent'}}}}])assert.throws(()=>materializeScopedDragonEntryEffect(bad),/Scoped dragon entry:/);
 assert.deepEqual(materializeScopedDragonEntryEffect({...x,common:{...x.common,files:{...x.common.files,'dra-rd1':{status:'unknown'}}}}),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 assert.throws(()=>parseScopedDragonEntryCommand({...x.body,draws:[]}),/exact command/);assert.throws(()=>reviewScopedDragonEntry({...sources,detail:sources.detail+'\n'}),/source drift/);
});
test('B67 preserves normal form policy for busy dragons and unknown jockey, original closed-race denial',()=>{
 const b=scoped();b.common.files['dra-dr']=present(dragon({owner:100,race:2}));assert.equal(oracle(original(b)).ok,true);assert.throws(()=>materializeScopedDragonEntryEffect(b),/currently racing/);
 const x=scoped({kind:'torace',dr:1,rcode:0,jock:99,str:1});assert.equal(oracle(original(x)).ok,true);assert.throws(()=>materializeScopedDragonEntryEffect(x),/jockey not in current source form/);
 const c=scoped({kind:'torace',dr:1,rcode:0,jock:0,str:1});c.common.files['dra-rd0']=present('1,0,0\n');const o=oracle(original(c));assert.equal(o.ok,false);assert.deepEqual(o.trace,[]);assert.throws(()=>materializeScopedDragonEntryEffect(c),/race closed/);
});
