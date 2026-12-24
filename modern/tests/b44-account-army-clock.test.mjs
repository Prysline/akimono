import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewR4ArmyPersonnel,materializeAccountArmyPersonnelEffect,materializeAccountArmyPersonnelAtSourceClock,parseAccountArmyPersonnelCommand} from '../src/original-r4-army-personnel.mjs';
import {parseArmyFile} from '../src/original-r4-army-files.mjs';
const dir=new URL('./original-perl/',import.meta.url);
const read=p=>readFileSync(new URL(p,dir),'utf8');
const reviewed=reviewR4ArmyPersonnel({armyCommand:read('pinned-army-s.cgi'),army:read('pinned-army.cgi'),calc:read('calc.cgi'),config:read('../../../_config.cgi')});
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);
my $x=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});
our (@DT,%Q,%ARMY,%RIOT,%DTevent,%id2idx,$DT,$NOW_TIME,$MAX_STOCK_TIME,$USER,$TEMP_DIR,$num,$ret,$disp,$TBT,$TRT,$TD,$TRE,$TBE,$NOMENU,@trace,@logs);
@DT=@{$x->{active}};%id2idx=map{($DT[$_]{id}=>$_)}0..$#DT;
$DT=$DT[$id2idx{$x->{actorId}}];$NOW_TIME=$x->{nowSeconds};$MAX_STOCK_TIME=259200;$USER='fixture';%DTevent=%{$x->{events}};
my $root=tempdir(CLEANUP=>1);$TEMP_DIR="$root/stage";mkdir $TEMP_DIR or die $!;
sub GetPath {return @_==1?"$root/$_[0].cgi":"$_[0]/$_[1].cgi"}
sub OpenAndCheck {push @trace,'army-stage';open(OUT,'>:encoding(UTF-8)',$_[0]) or die $!}
sub l {my($s,@args)=@_;$s=~s/%([1-9])/$args[$1-1]/ge;return $s}
sub GetMoneyString {'M('.$_[0].')'}
sub GetTime2HMS {'T('.$_[0].')'}
sub GetTagImgJob {''} sub GetMenuTag {''} sub OutSkin {}
sub OutError {die "SOURCE_REFUSAL:$_[0]"}
sub Lock {} sub DataRead {} sub CheckUserPass {}
sub PushLog {push @trace,'push-log';push @logs,[@_]}
sub RenewLog {push @trace,'renew-log'} sub DataWrite {push @trace,'data-write'}
sub DataCommitOrAbort {push @trace,'commit-request'} sub UnLock {push @trace,'unlock'}
if(defined $x->{armyBytes}){open my $f,'>:encoding(UTF-8)',GetPath('army') or die $!;print {$f}$x->{armyBytes};close $f;}
require './calc.cgi';require './pinned-army.cgi';
%Q=(mode=>$x->{mode},cnt1=>$x->{count},cnt2=>0);
my $r=do './pinned-army-s.cgi';die "$@ $!" unless $r;
open my $f,'<:encoding(UTF-8)',GetPath($TEMP_DIR,'army') or die $!;my $wire=do{local $/;<$f>};close $f;
print JSON::PP->new->utf8->encode({active=>\@DT,armyBytes=>$wire,stages=>\@trace,logs=>\@logs});
`;
const active=(id,name)=>({id,name,shopname:name+'店',status:1,dignity:3,money:500000,time:956800,paytoday:19,saletoday:27,other:{shelf:7}});
const closed={id:101,status:0,archive:{money:123}};
const base=()=>({reviewed,world:{schema:'akimono.memory-world.v2',worldId:'fixture',streetId:'standard',revision:5,nowSeconds:1000000,events:null,shops:[active(100,'甲'),closed,active(102,'乙')],period:{eventState:{}}},actor:{worldId:'fixture',streetId:'standard',revision:5,shopId:100,ownerName:'甲'},armyFile:{status:'present',bytes:'100,1000,101,90,102,100,999,70\n101,102,999\n',mtime:999999},body:{expectedRevision:5,command:{kind:'hire-army',requestedCount:8}}});
function renderPart(p){return p.key.replace(/%([1-9])/g,(_,i)=>{const a=p.args[Number(i)-1];return typeof a==='number'?String(a):Object.hasOwn(a,'money')?'M('+a.money+')':'T('+a.seconds+')'})}
function compare(x){
 const before=structuredClone(x.world),a=materializeAccountArmyPersonnelAtSourceClock(x);
 const shops=x.world.shops.filter(s=>s.status===1),ids=shops.map(s=>s.id);
 const o=JSON.parse(execFileSync('perl',['-e',perl],{cwd:dir,input:JSON.stringify({active:shops,actorId:x.actor.shopId,nowSeconds:x.observedAtSeconds,events:x.world.period.eventState,armyBytes:x.armyFile.status==='absent'?null:x.armyFile.bytes,mode:x.body.command.kind==='hire-army'?'plus':'fire',count:x.body.command.requestedCount}),encoding:'utf8'}));
 assert.deepEqual(a.shops.filter(s=>s.status===1),o.active);
 assert.deepEqual(parseArmyFile(a.armyWrite.bytes,ids),parseArmyFile(o.armyBytes,ids));
 assert.deepEqual(a.stages,o.stages);
 assert.deepEqual(a.logCalls.map(([level,id,l])=>[level,id,renderPart(l.message)+l.separator+renderPart(l.suffix)]),o.logs);
 assert.deepEqual(a.shops[1],closed);assert.deepEqual(x.world,before);assert.equal(a.committable,false);return a;
}
test('B44 exact NOW_TIME rather than DTlasttime controls legitimate hire and fire with later file mtime',()=>{
 const x=base();x.observedAtSeconds=1000061;x.armyFile.mtime=1000001;x.world.shops[0].time=997661;
 assert.throws(()=>materializeAccountArmyPersonnelEffect(x),/normal facility time/);
 assert.throws(()=>materializeAccountArmyPersonnelAtSourceClock({...x,observedAtSeconds:1000060}),/normal facility time/);
 const a=compare(x);assert.equal(a.shops[0].time,1000061);assert.equal(a.observedAtSeconds,1000061);
 assert.deepEqual(a.expectedArmyFile,x.armyFile);
 const y={...x,actor:{...x.actor,shopId:102,ownerName:'乙'},body:{expectedRevision:5,command:{kind:'fire-army',requestedCount:20}}};
 y.world.shops[2].time=999461;
 assert.throws(()=>materializeAccountArmyPersonnelAtSourceClock({...y,observedAtSeconds:1000060}),/normal facility time/);
 const b=compare(y);assert.equal(b.shops[2].time,1000061);assert.equal(b.receipt.armyAfter,80);
});
test('B44 source 72 hour cap uses observed clock without modifying committed lasttime or other events',()=>{
 const x=base();x.observedAtSeconds=1000061;x.world.shops[0].time=700000;x.world.period.eventState={rebel:1200000,other:1100000};
 const a=compare(x);assert.equal(a.shops[0].time,743261);assert.equal(a.receipt.unitPrice,1500);assert.equal(x.world.nowSeconds,1000000);
 assert.deepEqual(x.world.period.eventState,{rebel:1200000,other:1100000});
});
test('B44 no missing/stale clock or future file mtime, no clock or file data in client body, exact old clock parity',()=>{
 const x=base();x.observedAtSeconds=x.world.nowSeconds;
 const {observedAtSeconds,...a}=compare(x);
 assert.deepEqual(a,materializeAccountArmyPersonnelEffect(x));assert.equal(observedAtSeconds,x.world.nowSeconds);
 for(const observedAtSeconds of [undefined,null,999999,1000000.5])assert.throws(()=>materializeAccountArmyPersonnelAtSourceClock({...x,observedAtSeconds}),/source clock/);
 assert.throws(()=>materializeAccountArmyPersonnelAtSourceClock({...x,armyFile:{...x.armyFile,mtime:1000001}}),/army file authority/);
 for(const body of [{...x.body,observedAtSeconds:1000061},{...x.body,command:{...x.body.command,observedAtSeconds:1000061}},{...x.body,armyFile:x.armyFile}])
  assert.throws(()=>parseAccountArmyPersonnelCommand(body));
});
