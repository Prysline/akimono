import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const src=readFileSync(new URL('../local-ui/account-entry-client.js',import.meta.url),'utf8');
const ui=readFileSync(new URL('../local-ui/account-entry.js',import.meta.url),'utf8');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const shop={id:101,ownerName:'店主',shopName:'商店',money:-1234,time:1000125,garbage:50000};
const clock={source:'r4-frozen-owner-clock.v1',remainingSeconds:-125,displaySeconds:125,label:'距離可以行動還有 2分'};
const common={foundedLabel:'11日',accruedMaintenance:77,shelfMaintenance:4000,previousMaintenance:44,previousTax:50,baseTaxRate:26,taxModeLabel:'（倍稅）',totalExperiencePercent:12,jobName:'自由業',dignityName:'一般',dignity:2,rankingCount:3};
const owner=()=>({...common,source:'r4-frozen-inc-info-owner.v1',shopId:101,ownerName:'店主',shopName:'商店',rankPosition:4,point:4477,rank:5010,garbage:50000,money:-1234,clock:{...clock},foundedSeconds:999900,guildCode:'g',salesToday:123456,salesYesterday:10000,payToday:300,payYesterday:200,taxToday:100,guildFee:{ratePermille:125,ratePercent:12.5,amount:15432},mobile:false,moneyStyle:'negative-before-currency'});
test('F54 A49 authenticated balance binds owner and required clock; independent DTO unchanged',async()=>{
 let balance=owner();
 const api=createAccountEntryClient(async()=>({status:200,json:async()=>({ok:true,code:'OWNER_COMMERCE',revision:7,shop,nowSeconds:1000000,ownerClock:clock,balance})}));
 let r=await api.commerce();assert.equal(r.kind,'ok');assert.equal(r.balance.salesToday,123456);
 assert.deepEqual(r.balance.guildFee,{ratePermille:125,ratePercent:12.5,amount:15432});assert.equal(r.balance.point,4477);
 for(const bad of [{shopId:100},{ownerName:'他人'},{money:0},{clock:{...clock,label:'錯誤'}},{garbage:0},{guildFee:{ratePermille:125,ratePercent:13,amount:15432}},{taxModeLabel:'（免稅）'},{salesToday:-1}]){
  balance={...owner(),...bad};assert.equal((await api.commerce()).balance,null);
 }
 balance={...common,source:'r4-frozen-inc-info-independent.v1'};assert.deepEqual((await api.commerce()).balance,common);
});
test('F54 actual account balance shows A49 source ledger and fee, not a fabricated value for independent DTO',()=>{
 let rows;
 const start=ui.indexOf('function renderAccountBalance('),end=ui.indexOf('function ownerView(',start);
 const render=new Function('tableRows','moneyText',ui.slice(start,end)+';return renderAccountBalance')((_p,_h,r)=>{rows=Object.fromEntries(r)},n=>String(n)+' G');
 render({},owner());assert.equal(rows['本期銷售額'],'123456 G');assert.equal(rows['前期支出'],'200 G');assert.equal(rows['本期販售稅'],'100 G');
 assert.equal(rows['公會會費（決算時徵收）'],'15432 G／銷售額 12.5%');assert.equal(rows['點數'],'4477');
 render({},{...owner(),guildFee:null});assert.equal(rows['公會會費（決算時徵收）'],undefined);
 render({},{...owner(),mobile:true});assert.equal(rows['前期銷售額'],undefined);assert.equal(rows['本期銷售額'],'123456 G');
 render({},common);assert.equal(rows['本期銷售額'],undefined);assert.equal(rows['前期維持費'],'44 G');
});

test('F124 scene raw garbage is optional validated owner wire, never guessed from rounded kg',async()=>{
 let wire={...shop};const api=createAccountEntryClient(async()=>({status:200,json:async()=>({ok:true,code:'OWNER_COMMERCE',revision:7,shop:wire,nowSeconds:1000000,ownerClock:clock})}));
 assert.equal((await api.commerce()).sceneGarbage,50000);
 for(const raw of [undefined,null,-1,0.25,'100000',Number.MAX_SAFE_INTEGER+1]){wire={...shop,garbage:raw};assert.equal(Object.hasOwn(await api.commerce(),'sceneGarbage'),false);}
 wire={...shop,garbage:0};assert.equal((await api.commerce()).sceneGarbage,0);
 const start=ui.indexOf('function accountSceneBagCount('),end=ui.indexOf('function renderAccountScene(',start);
 assert.ok(start>=0&&end>start);const count=new Function(ui.slice(start,end)+';return accountSceneBagCount')();
 for(const [raw,n] of [[undefined,null],[-1,null],[0,0],[99999,0],[100001,1],[1100001,2],[3100001,4],[5100001,6],[99000000,6]])assert.equal(count(raw),n);
});


test('F200 native owner metric matches actual frozen Perl rank and clean messages including exact thresholds',()=>{
 const root=new URL('./original-perl/',import.meta.url);
 const pin=(file,sha)=>{const s=readFileSync(new URL(file,root),'utf8');assert.equal(createHash('sha1').update('blob '+Buffer.byteLength(s)+'\\0').update(s).digest('hex'),sha);return s;};
 const detail=pin('core-detail.cgi','9a83d26fb29edee4032958f1e6de837a250f3384');
 const custom=pin('pinned-custom.cgi','93d7f77df648df0c46e5c4763afd3d2c48654b');
 const locale=pin('core-news-zh_TW.po','a512f6887cee214e66828769a382ad2b18bcd5b3');
 const clean=['綺麗','清潔','普通','不潔','汚屋敷'];
 const labels=Object.fromEntries(clean.map(k=>{const key='msgid '+JSON.stringify(k)+'\\nmsgstr ';const i=locale.indexOf(key);assert.ok(i>=0);return [k,JSON.parse(locale.slice(i+key.length).split('\\n')[0])];}));
 const rankFn=detail.match(/sub GetRankMessage\\n\\{[\\s\\S]*?\\n\\}/)?.[0],cleanFn=custom.match(/sub GetCleanMessage\\n\\{[\\s\\S]*?\\n\\}/)?.[0];assert.ok(rankFn&&cleanFn);
 const cases=[...([0,1,99,100,5010,9999,10000].map(v=>['rank',v])),...([0,49999,50000,999999,1000000,1999999,2000000,2999999,3000000,3999999,4000000,4999999,5000000,9000000].map(v=>['clean',v]))].flatMap(([k,v])=>[false,true].map(m=>[k,v,m]));
 const perl='use utf8; use JSON::PP; our ($MOBILE,$IMAGE_URL); $IMAGE_URL="/image"; my $j=JSON::PP->new->utf8; my $input=$j->decode(do{local $/;<STDIN>}); our %labels=%{$input->{labels}}; sub l { return $labels{$_[0]} }\\n'+rankFn+'\\n'+cleanFn+'\\n'+String.raw`my @out; for my $c (@{$input->{cases}}){my($k,$v,$m)=@$c;$MOBILE=$m;my $s=$k eq 'rank'?GetRankMessage($v):GetCleanMessage($v);my @seg;while($s=~m{<img src="/image/([brt])\.gif" width="(\d+)" height="12">}g){push @seg,[$1,0+$2]}$s=~s/<[^>]+>//g;$s=~s/^\s+|\s+$//g;push @out,{label=>$s,segments=>\@seg};} print $j->encode(\@out);`;
 const expected=JSON.parse(execFileSync('perl',['-e',perl],{input:JSON.stringify({labels,cases}),encoding:'utf8',timeout:5000}));
 const start=ui.indexOf('function sourceOwnerMetric('),end=ui.indexOf('function renderOwnerMetric(',start);assert.ok(start>=0&&end>start);
 const metric=new Function(ui.slice(start,end)+';return sourceOwnerMetric')();
 assert.deepEqual(cases.map(c=>metric(...c)),expected);
 for(const v of [undefined,null,-1,0.1,'5000',Number.MAX_SAFE_INTEGER+1])assert.equal(metric('rank',v),null);
 assert.equal(metric('rank',10001),null);assert.equal(metric('other',0),null);
});
