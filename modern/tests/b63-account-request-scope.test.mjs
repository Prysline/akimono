import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewScopedAccountRequest,projectScopedAccountRequestRead,materializeScopedAccountRequestEffect} from '../src/b-account-request-scope.mjs';
const cwd=new URL('./original-perl/',import.meta.url);
const read=p=>readFileSync(new URL(p,cwd),'utf8');
const sources=Object.fromEntries(Object.entries({handler:'pinned-req-s.cgi',reader:'pinned-inc-req.cgi',detail:'pinned-req-l.cgi',list:'pinned-req.cgi',form:'pinned-req-f.cgi',calc:'calc.cgi',config:'../../../_config.cgi',itemDsl:'../../../custom/inc-item-data.cgi',rebelDsl:'../../../custom/inc-rebel-data.cgi',action:'../../../action.cgi',func:'inc-func.cgi',write:'write.cgi',compiler:'inc-makeitem.cgi'}).map(([k,p])=>[k,read(p)]));
const review=reviewScopedAccountRequest(sources);
const perl=String.raw`use utf8;use JSON::PP;use File::Temp qw(tempdir);
my $in=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});
our(@DT,$DT,%id2idx,%name2idx,%name2pass,%Q,@ITEM,$NOW_TIME,$DTTaxrate,$REQUEST_LIMIT,$REQUEST_CAPACITY,$MAX_MONEY,$TEMP_DIR,$SESSION_DIR,$SESSION_TIMEOUT_TIME,$MASTER_USER,$id,@trace,@persisted);
@DT=@{$in->{shops}};%id2idx=map{($DT[$_]{id}=>$_)}0..$#DT;$DT=$DT[$id2idx{$in->{actorId}}];%name2idx=map{($DT[$_]{name}=>$_)}0..$#DT;%name2pass=map{($_->{name}=>'fixture')}@DT;
$NOW_TIME=$in->{nowSeconds};$DTTaxrate=$in->{townTaxRate};$REQUEST_LIMIT=172800;$REQUEST_CAPACITY=1;$MAX_MONEY=999999999;
$ITEM[1]={name=>'藥草',price=>50,limit=>4000,flag=>'',scale=>'份'};
$ITEM[40]={name=>'木刀',price=>1200,limit=>600,flag=>'',scale=>'把'};
my $root=tempdir(CLEANUP=>1);$TEMP_DIR="$root/stage";mkdir $TEMP_DIR or die $!;
sub GetPath {return @_==1?"$root/$_[0].cgi":"$_[0]/$_[1].cgi";}
open my $f,'>:encoding(UTF-8)',GetPath('request') or die $!;print {$f}$in->{requestBytes};close $f;
sub l {$_[0]}
sub GetTagImgKao {''}
sub GetTagImgJob {''}
sub GetMenuTag {''}
sub GetMoneyString {$_[0]}
sub OutError {die "SOURCE_REFUSAL:$_[0]"}
sub Lock {}
sub DataRead {}
$SESSION_DIR="$root/session";mkdir $SESSION_DIR or die $!;$SESSION_TIMEOUT_TIME=86400;$MASTER_USER=0;
my $name=$DT->{name};my $session="$SESSION_DIR/$name.cgi";open my $sf,'>:encoding(UTF-8)',$session or die $!;print {$sf}"fixture-session\n";close $sf;utime($NOW_TIME-1,$NOW_TIME-1,$session);
open my $src,'<:encoding(UTF-8)','inc-func.cgi' or die $!;my $source=do{local $/;<$src>};close $src;
my ($auth)=$source=~/(sub CheckUserPass\n\{.*?\n\})\n\nsub Get02D/s;die 'missing exact auth' unless $auth;eval $auth;die $@ if $@;
sub GetCookieSession {return ('','','')} sub SetCookieSession {}
sub RequireFile {die "unexpected include $_[0]" unless $_[0] eq 'inc-req.cgi';require './pinned-inc-req.cgi';}
sub OpenAndCheck {push @trace,'request-stage';open(OUT,'>:encoding(UTF-8)',$_[0]) or die $!}
sub DataWrite {push @trace,'data-write';@persisted=map{$_->{lastlogin}}@DT}
sub DataCommitOrAbort {push @trace,'commit-request'}
sub UnLock {push @trace,'unlock'}
sub OutSkin {}
require './calc.cgi';
my $c=$in->{command};
%Q=(nm=>$name,ss=>'fixture-session',mode=>$c->{kind},id=>$in->{actorId},idx=>$c->{no},it=>$c->{itemno},prn=>$c->{prn},num=>$c->{num},pr=>$c->{pr},unit=>$c->{unit});
my $ok=do './pinned-req-s.cgi';die "source handler $@ $!" unless $ok;
open my $out,'<:encoding(UTF-8)',GetPath($TEMP_DIR,'request') or die $!;my $bytes=do{local $/;<$out>};close $out;
print JSON::PP->new->utf8->encode({shops=>\@DT,requestBytes=>$bytes//'',stages=>\@trace,lastlogin=>\@persisted,globalIdDefined=>defined($id)?JSON::PP::true:JSON::PP::false});
`;
const oracle=input=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify(input),encoding:'utf8'}));

const shop=(id,name)=>({id,status:1,name,shopname:name+'店',money:100000,paytoday:0,saletoday:0,taxtoday:0,lastlogin:900000,item:Array.from({length:79},(_,i)=>i===0?100:i===39?5:i===62?1:0)});
const closed={id:103,status:0,archive:{money:123}};
const base=()=>{
 const scope={worldId:'one',streetId:'standard',revision:5,generation:8,observedAtSeconds:1000000};
 return {review,world:{schema:'akimono.memory-world.v2',worldId:'one',streetId:'standard',revision:5,nowSeconds:999000,shops:[shop(100,'甲'),closed,shop(101,'乙')]},actor:{worldId:'one',streetId:'standard',revision:5,shopId:100,ownerName:'甲'},generation:8,observedAtSeconds:1000000,requestFile:{...scope,sourceName:'request.cgi',file:{status:'absent'}},playHeader:{...scope,sourceName:'play.cgi',taxRate:10},body:{expectedRevision:5,command:{kind:'new',itemno:1,num:20,prn:-1,pr:50,unit:true}}};
};
const next=(x,e,shopId,command)=>{
 const revision=x.world.revision+1,generation=x.generation+1,observedAtSeconds=x.observedAtSeconds+10;
 const scope={revision,generation,observedAtSeconds};
 return {...x,world:{...x.world,revision,shops:e.shops},actor:{...x.actor,revision,shopId,ownerName:e.shops.find(s=>s.id===shopId).name},...scope,
  requestFile:{...x.requestFile,...scope,file:{status:'present',bytes:e.requestWrite.bytes,mtime:x.observedAtSeconds}},
  playHeader:{...x.playHeader,...scope},body:{expectedRevision:revision,command}};
};
function compare(x){
 const before=structuredClone({...x,review:null}),e=materializeScopedAccountRequestEffect(x);
 const o=oracle({shops:x.world.shops.filter(s=>s.status===1),actorId:x.actor.shopId,requestBytes:x.requestFile.file.bytes??'',nowSeconds:x.observedAtSeconds,townTaxRate:x.playHeader.taxRate,command:x.body.command});
 assert.deepEqual(e.shops.filter(s=>s.status===1),o.shops);assert.deepEqual(e.shops.filter(s=>s.status===1).map(s=>s.lastlogin),o.lastlogin);
 assert.equal(e.requestWrite.bytes,o.requestBytes);assert.deepEqual(e.stages.slice(4),o.stages);assert.deepEqual(e.shops[1],closed);
 assert.deepEqual({...x,review:null},before);assert.equal(e.committable,false);return e;
}
test('B63 exact original auth plus sale, fulfillment and collection persist only actor login at DataWrite',()=>{
 let x=base(),e=compare(x);assert.equal(e.shops[0].lastlogin,1000000);assert.equal(e.shops[0].money,99900);
 x=next(x,e,101,{kind:'plus',no:1});e=compare(x);assert.equal(e.shops[2].lastlogin,1000010);assert.equal(e.shops[0].lastlogin,1000000);
 x=next(x,e,100,{kind:'thank',no:1});e=compare(x);assert.equal(e.shops[0].money,100900);assert.equal(e.requestWrite.bytes,'');
});
test('B63 withdrawal retains tax, authoritative header tax only, refused effect leaves input unchanged',()=>{
 const x=base(),e=compare(x),y=next(x,e,100,{kind:'end',no:1}),b=compare(y);
 assert.equal(b.shops[0].money,99900);assert.equal(b.shops[0].item[0],100);
 const h={...x,playHeader:{...x.playHeader,taxRate:20}},d=compare(h);assert.equal(d.receipt.tax,200);
 const invalid={...x,body:{...x.body,command:{...x.body.command,num:10000}}},before=structuredClone({...invalid,review:null});
 assert.throws(()=>materializeScopedAccountRequestEffect(invalid));assert.deepEqual({...invalid,review:null},before);
});
test('B63 list/detail and three new forms use committed metadata, no hidden actor and no submission grant',()=>{
 const x=base(),e=compare(x),y=next(x,e,101,{kind:'plus',no:1});
 const list=projectScopedAccountRequestRead(y);assert.equal(list.requestBoard.rows[0].requested.amountLabel,'\\1,000');
 assert.equal(list.requestBoard.rows[0].reward.name,'藥草');assert.equal(list.requestBoard.rows[0].reward.listPrice,1000);
 const guest=projectScopedAccountRequestRead({...y,guest:true,actor:null});assert.equal(guest.shopId,null);assert.equal(guest.requestBoard.rows[0].link,null);assert.equal(guest.requestBoard.forms.length,0);
 const detail=projectScopedAccountRequestRead({...y,view:'detail',no:1});assert.equal(detail.requestBoard.forms[0].fields.find(f=>f.name==='mode').value,'plus');
 const form=projectScopedAccountRequestRead({...y,view:'new'});assert.equal(form.requestBoard.forms.length,3);assert.equal(form.requestBoard.conditions.taxRate,10);
 const wanted=form.requestBoard.forms[0].fields.find(f=>f.name==='prn').options;assert.ok(wanted.some(o=>o.value===1));assert.ok(!wanted.some(o=>o.value===63));
 assert.ok(form.requestBoard.forms.every(f=>!f.fields.some(z=>z.name==='id')));assert.equal(form.submissionAvailable,false);
 assert.equal(projectScopedAccountRequestRead({...y,guest:true,actor:null,view:'detail',no:1}).code,'OWNER_SESSION_DENIED');
});
test('B63 refuses cross-world file or play header, stale revision, unknown vs absent and forged tax command',()=>{
 const x=base();
 for(const key of ['requestFile','playHeader'])for(const patch of [{worldId:'other'},{streetId:'other'},{revision:4},{generation:7},{observedAtSeconds:999999}]){
   const y={...x,[key]:{...x[key],...patch}};assert.throws(()=>materializeScopedAccountRequestEffect(y),/scope/);assert.throws(()=>projectScopedAccountRequestRead(y),/scope/);
 }
 for(const requestFile of [null,{...x.requestFile,file:{status:'unknown'}}])assert.equal(materializeScopedAccountRequestEffect({...x,requestFile}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 assert.equal(projectScopedAccountRequestRead({...x,playHeader:null}).code,'ACCOUNT_TRANSITION_NOT_REVIEWED');
 const a=materializeScopedAccountRequestEffect(x),b=materializeScopedAccountRequestEffect({...x,requestFile:{...x.requestFile,file:{status:'present',bytes:'',mtime:999999}}});
 assert.equal(a.expectedRequestFile.file.status,'absent');assert.equal(b.expectedRequestFile.file.status,'present');assert.deepEqual(a.requestWrite,b.requestWrite);
 assert.throws(()=>materializeScopedAccountRequestEffect({...x,actor:{...x.actor,worldId:'other'}}),/owner scope/);
 assert.throws(()=>materializeScopedAccountRequestEffect({...x,body:{...x.body,townTaxRate:0}}),/envelope/);
 assert.throws(()=>reviewScopedAccountRequest({...sources,compiler:sources.compiler+'\n'}),/source drift/);
});
