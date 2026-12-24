import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewR4ArmyConflict,materializeAccountArmyConflictEffect,describeAccountArmyConflict,parseAccountArmyConflictCommand} from '../src/original-r4-army-conflict.mjs';
import {parseArmyFile} from '../src/original-r4-army-files.mjs';
const dir=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,dir),'utf8');
const reviewed=reviewR4ArmyConflict({armyCommand:read('pinned-army-s.cgi'),army:read('pinned-army.cgi'),calc:read('calc.cgi'),config:read('../../../_config.cgi'),view:read('pinned-army-view.cgi')});
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);
my $x=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});
our (@DT,%Q,%ARMY,%RIOT,%DTevent,%id2idx,$DT,$STATE,$NOW_TIME,$MAX_STOCK_TIME,$USER,$TEMP_DIR,$num,$ret,$disp,$TBT,$TRT,$TD,$TRE,$TBE,$NOMENU,@trace,@logs);
@DT=@{$x->{active}};%id2idx=map{($DT[$_]{id}=>$_)}0..$#DT;$DT=$DT[$id2idx{$x->{actorId}}];
$STATE=$x->{town};$NOW_TIME=$x->{now};$MAX_STOCK_TIME=259200;$USER='fixture';%DTevent=%{$x->{events}};
my $root=tempdir(CLEANUP=>1);$TEMP_DIR="$root/stage";mkdir $TEMP_DIR or die $!;
sub GetPath {return @_==1?"$root/$_[0].cgi":"$_[0]/$_[1].cgi"}
sub OpenAndCheck {push @trace,'army-stage';open(OUT,'>:encoding(UTF-8)',$_[0]) or die $!}
sub l {my($s,@a)=@_;$s=~s/%([1-9])/$a[$1-1]/ge;return $s}
sub GetTime2HMS {$_[0]} sub GetTagImgJob {''} sub GetMenuTag {''} sub OutSkin {}
sub OutError {die "SOURCE_REFUSAL:$_[0]"}
sub Lock {} sub DataRead {} sub CheckUserPass {}
sub PushLog {push @trace,'push-log';push @logs,[@_]}
sub RenewLog {push @trace,'renew-log'} sub DataWrite {push @trace,'data-write'}
sub DataCommitOrAbort {push @trace,'commit-request'} sub UnLock {push @trace,'unlock'}
if(defined $x->{armyBytes}){open my $f,'>:encoding(UTF-8)',GetPath('army') or die $!;print {$f}$x->{armyBytes};close $f}
require './calc.cgi';require './pinned-army.cgi';%Q=(mode=>$x->{mode},cmd=>$x->{confirmation});
my $r=do './pinned-army-s.cgi';die "$@ $!" unless $r;
open my $f,'<:encoding(UTF-8)',GetPath($TEMP_DIR,'army') or die $!;my $wire=do{local $/;<$f>};close $f;
print JSON::PP->new->utf8->encode({active=>\@DT,town=>$STATE,events=>\%DTevent,armyBytes=>$wire,stages=>\@trace,logs=>\@logs});`;
const closed={id:101,status:0,archive:{money:7}};
const base=()=>({reviewed,world:{schema:'akimono.memory-world.v2',worldId:'w',streetId:'s',revision:9,nowSeconds:1000000,events:null,shops:[
 {id:100,status:1,name:'A',shopname:'A shop',time:998261,money:1000},closed,
 {id:102,status:1,name:'B',shopname:'B shop',time:998861,money:2000}],period:{town:{leader:102,money:2000000,in:0,out:0,develop:5001,devem:0,safety:5001,safem:0,army:1000,robina:100,robinb:0},eventState:{other:1100000}}},
 actor:{worldId:'w',streetId:'s',revision:9,shopId:100,ownerName:'A'},observedAtSeconds:1000061,
 armyFile:{status:'present',bytes:'100,2500,101,90,102,300,999,80\n101,999\n',mtime:1000001},
 body:{expectedRevision:9,command:{kind:'start-rebellion',confirmation:'rebel'}}});
const mode={'start-rebellion':'rebelon','join-rebellion':'rside','dispatch-guard':'lside'};
function render(m){return m.key.replace(/%([1-9])/g,(_,i)=>{const a=m.args[Number(i)-1];return typeof a==='object'?render(a):String(a)})}
function compare(x){
 const before=structuredClone(x.world),a=materializeAccountArmyConflictEffect(x),active=x.world.shops.filter(s=>s.status===1),ids=active.map(s=>s.id);
 const o=JSON.parse(execFileSync('perl',['-e',perl],{cwd:dir,input:JSON.stringify({active,actorId:x.actor.shopId,town:x.world.period.town,events:x.world.period.eventState,now:x.observedAtSeconds,armyBytes:x.armyFile.bytes??null,mode:mode[x.body.command.kind],confirmation:x.body.command.confirmation??''}),encoding:'utf8'}));
 assert.deepEqual(a.shops.filter(s=>s.status===1),o.active);assert.deepEqual(a.shops[1],closed);assert.deepEqual(a.town,o.town);assert.deepEqual(a.eventState,o.events);
 assert.deepEqual(parseArmyFile(a.armyWrite.bytes,ids),parseArmyFile(o.armyBytes,ids));assert.deepEqual(a.stages,o.stages);
 assert.deepEqual(a.logCalls.map(([level,id,m])=>[level,id,render(m)]),o.logs);assert.deepEqual(x.world,before);
 assert.equal(a.committable,false);assert.equal(a.dataWrite,true);assert.deepEqual(a.expectedArmyFile,x.armyFile);return a;
}
test('B41 stable start uses source clock, safety, event preservation and closed-row pruning',()=>{
 const x=base(),q=describeAccountArmyConflict(x);assert.equal(q.canStart,true);assert.equal(q.submissionAvailable,false);
 const a=compare(x);assert.equal(a.eventState.rebel,1259261);assert.equal(a.eventState.other,1100000);assert.equal(a.town.safety,4500);
 assert.deepEqual(parseArmyFile(a.armyWrite.bytes,[100,102]),{armyById:{100:2500,102:300},riotIds:[100]});
});
test('B41 join preserves level 3 and unrelated event, peer and army',()=>{
 const x=base();x.world.period.eventState.rebel=1200000;x.body.command={kind:'join-rebellion',confirmation:'rebel'};
 const a=compare(x);assert.equal(a.logCalls[0][0],3);assert.equal(a.eventState.rebel,1200000);assert.equal(a.town.robina,100);
});
test('B41 volunteer and leader dispatch have different original town fields and log calls',()=>{
 const x=base();x.world.period.eventState.rebel=1200000;x.body.command={kind:'dispatch-guard'};
 const a=compare(x);assert.equal(a.town.robina,2600);assert.equal(a.logCalls[0][0],3);
 const b=compare({...x,actor:{...x.actor,shopId:102,ownerName:'B'}});assert.equal(b.town.army,1300);assert.equal(b.logCalls.length,0);
});
test('B41 normal facility refuses raw-only debt, inactive or already-riot joins and invalid authority',()=>{
 const x=base();
 for(const patch of [{observedAtSeconds:1000060},{actor:{...x.actor,shopId:101}},{actor:{...x.actor,ownerName:'B'}},{armyFile:{status:'unknown'}},{armyFile:{status:'absent'}},{body:{...x.body,expectedRevision:8}}])
 assert.throws(()=>materializeAccountArmyConflictEffect({...x,...patch}));
 x.body.command={kind:'join-rebellion',confirmation:'rebel'};assert.throws(()=>materializeAccountArmyConflictEffect(x),/facility eligibility/);
 x.world.period.eventState.rebel=1200000;x.armyFile.bytes='100,2500,102,300\n100\n';
 assert.throws(()=>materializeAccountArmyConflictEffect(x),/facility eligibility/);
 for(const body of [{...x.body,shopId:100},{...x.body,command:{...x.body.command,nowSeconds:1}},{...x.body,command:{kind:'join-rebellion',confirmation:'REBEL'}}])assert.throws(()=>parseAccountArmyConflictCommand(body));
});
