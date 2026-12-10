import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewDragonShopLedgerLog,projectDragonShopLedgerLog} from '../src/b-dragon-shop-ledger-log.mjs';
const cwd=new URL('./original-perl/',import.meta.url),read=p=>readFileSync(new URL(p,cwd),'utf8');
const source={periodSource:read('period.cgi'),funcSource:read('inc-func.cgi')};
const review=reviewDragonShopLedgerLog(source);
const perl=String.raw`use utf8;use JSON::PP;
my $in=JSON::PP->new->utf8->decode(do{local $/;<STDIN>});
sub readsource{my($name)=@_;open my $h,'<:encoding(UTF-8)',$name or die $!;local $/;return <$h>}
my $s=readsource('inc-func.cgi');my $a=index($s,"sub GetMoneyString\n");my $b=index($s,"\nrequire ",$a);die 'formatter missing' unless $a>=0&&$b>$a;
my $p=readsource('period.cgi');my $c=index($p,"\t\t#ドラゴンレース清算\n");my $d=index($p,"\t\t#前期の情報を保存",$c);die 'ledger missing' unless $c>=0&&$d>$c;
our @term=($in->{format}{prefix},$in->{format}{suffix});our @logs;our @atLog;
sub l{die 'unexpected translation key' unless $_[0] eq 'ドラゴンレースの収支';return $in->{format}{label}}
our $DT;
sub PushLog{push @logs,[@_];push @atLog,{%$DT};1}
eval(substr($s,$a,$b-$a)."\n1;") or die $@;
eval("sub ledger {\n".substr($p,$c,$d-$c)."\n1;}\n1;") or die $@;
$DT=$in->{shop};ledger();
print JSON::PP->new->canonical->utf8->encode({shop=>$DT,logs=>\@logs,atLog=>\@atLog});`;
const oracle=x=>JSON.parse(execFileSync('perl',['-e',perl],{cwd,input:JSON.stringify({shop:x.currentShop,format:x.format}),encoding:'utf8'}));
const fixture=(dragon,format={prefix:'\\',suffix:'',label:'ドラゴンレースの収支'})=>({review,currentShop:{id:100,status:0,money:10000000,dragon,drmoney:-20,saletoday:300,paytoday:400},format});
function compare(x){
 const before=structuredClone(x.currentShop),a=projectDragonShopLedgerLog(x),o=oracle(x);
 assert.deepEqual(a.shop,o.shop);assert.deepEqual(a.logs,o.logs);assert.deepEqual(o.atLog,x.currentShop.dragon?[before]:[]);
 assert.deepEqual(x.currentShop,before);assert.equal(a.committable,false);assert.equal(a.dataWrite,false);return a;
}
test('B82 actual Perl GetMoneyString and original ledger match signed and grouped amounts',()=>{
 for(const n of [0,1,-1,999,-999,1000,-1000,1234567,-1234567,1000000000000,-1000000000000])compare(fixture(n));
 assert.deepEqual(compare(fixture(-1234567)).logs,[[0,100,'ドラゴンレースの収支 \\-1,234,567']]);
});
test('B82 current effective currency and translated label are supplied by the trusted caller',()=>{
 for(const format of [{prefix:'$',suffix:' 元',label:'龍族競賽收支'},{prefix:'',suffix:'円',label:'ドラゴンレースの収支'},{prefix:'',suffix:'',label:'原版'}])for(const n of [0,1000,-1000])compare(fixture(n,format));
});
test('B82 current post-expiry row remains closed, log precedes ledger, no reset or file operation',()=>{
 const x=fixture(-1200),a=compare(x);assert.equal(a.shop.status,0);assert.equal(a.shop.money,9998800);assert.equal(a.shop.paytoday,1600);assert.deepEqual(a.stages,['PushLog','money','drmoney','paytoday']);assert.equal(a.nextSourceStage,'prior-period-history');assert.deepEqual(compare(fixture(0)).stages,[]);
});
test('B82 source drift, fake review, unsafe arithmetic and unreviewed format fail closed',()=>{
 assert.throws(()=>reviewDragonShopLedgerLog({...source,funcSource:source.funcSource+'\n'}),/source drift/);
 assert.throws(()=>reviewDragonShopLedgerLog({...source,periodSource:source.periodSource+'\n'}),/source drift/);
 const x=fixture(1000);assert.throws(()=>projectDragonShopLedgerLog({...x,review:{committable:false}}),/reviewed effective/);
 assert.throws(()=>projectDragonShopLedgerLog({...x,format:{...x.format,extra:true}}),/reviewed effective/);
 assert.throws(()=>projectDragonShopLedgerLog({...x,currentShop:{...x.currentShop,money:Number.MAX_SAFE_INTEGER}}),/overflow/);
});
