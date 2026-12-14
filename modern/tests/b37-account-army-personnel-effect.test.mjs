import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewR4ArmyPersonnel,materializeAccountArmyPersonnelEffect,parseAccountArmyPersonnelCommand} from '../src/original-r4-army-personnel.mjs';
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
 const before=structuredClone(x.world),a=materializeAccountArmyPersonnelEffect(x);
 const shops=x.world.shops.filter(s=>s.status===1),ids=shops.map(s=>s.id);
 const o=JSON.parse(execFileSync('perl',['-e',perl],{cwd:dir,input:JSON.stringify({active:shops,actorId:x.actor.shopId,nowSeconds:x.world.nowSeconds,events:x.world.period.eventState,armyBytes:x.armyFile.status==='absent'?null:x.armyFile.bytes,mode:x.body.command.kind==='hire-army'?'plus':'fire',count:x.body.command.requestedCount}),encoding:'utf8'}));
 assert.deepEqual(a.shops.filter(s=>s.status===1),o.active);
 assert.deepEqual(parseArmyFile(a.armyWrite.bytes,ids),parseArmyFile(o.armyBytes,ids));
 assert.deepEqual(a.stages,o.stages);
 assert.deepEqual(a.logCalls.map(([level,id,l])=>[level,id,renderPart(l.message)+l.separator+renderPart(l.suffix)]),o.logs);
 assert.deepEqual(a.shops[1],closed);assert.deepEqual(x.world,before);assert.equal(a.committable,false);return a;
}
test('B37 stable multi-shop hire: peer armies and riot survive, closed and stale source IDs are pruned',()=>{
 const x=base(),a=compare(x);
 assert.equal(a.shops[0].money,492000);assert.equal(a.shops[0].time,959200);
 assert.deepEqual(a.shops[2],x.world.shops[2]);assert.equal(a.shops[0].paytoday,19);
 assert.deepEqual(parseArmyFile(a.armyWrite.bytes,[100,102]),{armyById:{100:1008,102:100},riotIds:[102]});
 assert.deepEqual(a.expectedArmyFile,x.armyFile);
});
test('B37 true source rebel hire price, cash clamp, and peer firing retain other event keys and original log',()=>{
 const x=base();x.world.period.eventState={rebel:1250000,other:123};x.world.shops[0].money=5000;
 const a=compare(x);assert.equal(a.receipt.count,3);assert.equal(a.receipt.unitPrice,1500);
 const y={...x,actor:{...x.actor,shopId:102,ownerName:'乙'},body:{expectedRevision:5,command:{kind:'fire-army',requestedCount:999}}};
 const f=compare(y);assert.equal(f.receipt.count,100);assert.equal(f.shops[2].money,500000);
 assert.deepEqual(parseArmyFile(f.armyWrite.bytes,[100,102]),{armyById:{100:1000},riotIds:[102]});
});
test('B37 confirmed absence follows frozen handler, not unknown or malformed file',()=>{
 const x=base();x.armyFile={status:'absent'};
 assert.equal(compare(x).receipt.armyBefore,0);
 for(const armyFile of [{status:'unknown'},{status:'present',bytes:'',mtime:0},{status:'present',bytes:'\n\n',mtime:null}])assert.throws(()=>materializeAccountArmyPersonnelEffect({...x,armyFile}));
});
test('B37 normal UI full-time gate differs explicitly from raw handler time debt',()=>{
 const x=base();x.world.shops[0].time=x.world.nowSeconds-2399;
 assert.throws(()=>materializeAccountArmyPersonnelEffect(x),/normal facility time/);
 x.world.shops[0].time=x.world.nowSeconds-2400;
 assert.equal(compare(x).shops[0].time,x.world.nowSeconds);
});
test('B37 authenticated stable actor and exact revision are required; no forged IDs, cost or source clock',()=>{
 const x=base();
 for(const patch of [{actor:{...x.actor,ownerName:'乙'}},{actor:{...x.actor,shopId:101}},{actor:{...x.actor,revision:4}},{actor:{...x.actor,streetId:'wrong'}},{world:{...x.world,revision:6}}])assert.throws(()=>materializeAccountArmyPersonnelEffect({...x,...patch}));
 for(const body of [{...x.body,shopId:102},{...x.body,command:{...x.body.command,cost:0}},{...x.body,command:{...x.body.command,nowSeconds:1}},{...x.body,command:{...x.body.command,requestedCount:0}}])assert.throws(()=>parseAccountArmyPersonnelCommand(body));
});
