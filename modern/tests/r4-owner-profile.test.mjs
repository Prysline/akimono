import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {reviewOriginalOwnerProfile,isOwnerProfileCommand,planOwnerProfile,projectOwnerProfile,projectOwnerProfileLogRows} from '../src/original-r4-owner-profile.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const f=n=>read('./original-perl/'+n);
const reviewed=reviewOriginalOwnerProfile({formSource:f('pinned-other.cgi'),submitSource:f('pinned-membership-user.cgi'),nameSource:f('core-name.cgi'),configSource:read('../../_config.cgi'),
 readSource:f('inc-func.cgi'),writeSource:f('write.cgi'),logSource:f('pinned-log.cgi'),loginSource:f('pinned-login.cgi'),ownerMainSource:f('core-inc-main.cgi'),
 listSource:f('core-icon.cgi'),imagePluginSource:f('core-img.cgi'),newSource:f('new.cgi'),newFormSource:read('../../custom/inc-new.cgi'),
 itemDsl:read('../../custom/inc-item-data.cgi'),compilerSource:f('inc-makeitem.cgi'),userSource:f('pinned-user.cgi'),detailSource:f('core-detail.cgi')});
const shop=(id,more={})=>({id,status:1,name:'店主'+id,shopname:'小店'+id+'號',pass:'',guild:'',comment:'',icon:3,money:100000,time:0,foundation:0,lastlogin:90,...more});
const world=shops=>({revision:7,nowSeconds:100,events:null,period:{eventState:{}},shops});
const command=(mode,value,more={})=>({kind:'edit-owner-profile',expectedRevision:7,shopId:100,mode,value,...more});

test('owner settings change only the own row, with the original fee and announcement',()=>{
 for(const [mode,value,change,spent] of [['comment','歡迎光臨',{comment:'歡迎光臨'},0],['comment','',{comment:''},0],['icon',25,{icon:25},0],['shopname','嶄新小店',{shopname:'嶄新小店',money:50000},50000],['owname','新店主',{name:'新店主',money:50000},50000]]){
  const single=projectOwnerProfile({reviewed,world:world([shop(100)]),command:command(mode,value)});
  assert.deepEqual(single.shops,[{...shop(100),...change,lastlogin:100}]);assert.equal(single.receipt.moneySpent,spent);
  const before=world([shop(101),shop(100)]),c=command(mode,value,{observedAtSeconds:150}),multi=projectOwnerProfile({reviewed,world:before,command:c});
  assert.deepEqual(multi.shops,[shop(101),{...shop(100),...change,lastlogin:150}]);
  assert.deepEqual(projectOwnerProfileLogRows({before:before.shops[1],after:multi.shops[1],command:c,receipt:multi.receipt,nowSeconds:150}),
   mode==='shopname'?['150\t1\t0\t小店100號將店鋪名稱改成嶄新小店了。\n']:mode==='owname'?['150\t1\t0\t店主100將店鋪名稱改成新店主了。\n']:[]);
 }
});
test('owner settings keep the original refusals and an exact command',()=>{
 const reason=(mode,value,more={},duplicateName=()=>false)=>planOwnerProfile({reviewed,shop:shop(100,more),mode,value,nowSeconds:100,duplicateName}).reason;
 assert.equal(reason('comment','ab'.repeat(18)),undefined);assert.equal(reason('comment','店'.repeat(37)),'too-long');
 for(const value of ['a<b','a,b','a\tb','a\u0000b'])for(const mode of ['comment','shopname'])assert.equal(reason(mode,value),'characters');
 assert.equal(reason('shopname','三個字'),'too-short');assert.equal(reason('shopname','店'.repeat(21)),'too-long');
 assert.equal(reason('owname','我'),'too-short');assert.equal(reason('owname','我'.repeat(13)),'too-long');assert.equal(reason('shopname','嶄新小店',{money:49999}),'funds');assert.equal(reason('shopname','嶄新小店',{money:-1}),'funds');
 assert.equal(reason('shopname','嶄新小店',{},({name})=>name==='嶄新小店'),'duplicate');
 for(const bad of [command('icon',0),command('icon','3'),command('owner','新的名字'),command('comment',3),{...command('comment','x'),actor:100},command('comment','x',{shopId:1})])assert.equal(isOwnerProfileCommand(bad),false);
 const two=world([shop(100),shop(101)]);
 for(const c of [command('comment','x'),command('comment','x',{observedAtSeconds:89}),command('comment','x',{shopId:102,observedAtSeconds:150}),command('comment','a<b',{observedAtSeconds:150}),command('owname','店主101',{observedAtSeconds:150})])
  assert.throws(()=>projectOwnerProfile({reviewed,world:two,command:c}),RangeError);
 assert.throws(()=>reviewOriginalOwnerProfile({}),/source drift/);
});
test('restarting keeps only the identity and waits three hours, as in user.cgi',()=>{
 const late=100000,used={foundation:late-10801,lastlogin:late-50,money:-7,guild:'',comment:'舊評論',remoteaddr:'ip',rankingcount:4,exp:{5:100},item:Array(79).fill(3)};
 const before={...world([shop(100,used),shop(101)]),nowSeconds:late-20},c=command('restart','restart',{observedAtSeconds:late}),after=projectOwnerProfile({reviewed,world:before,command:c});
 const row=after.shops[0],item=Array(79).fill(0);item[62]=1;item[78]=5;
 assert.deepEqual([row.id,row.name,row.shopname,row.icon,row.money,row.rank,row.foundation,row.lastlogin,row.time,row.comment,row.remoteaddr,row.rankingcount],
  [100,'店主100','小店100號',3,100000,5010,late,late,late-43200,'','',0]);
 assert.deepEqual([row.item,row.showcase,row.exp],[item,[0],{}]);assert.deepEqual(after.shops[1],shop(101));assert.equal(after.receipt.moneySpent,0);
 assert.deepEqual(projectOwnerProfileLogRows({before:before.shops[0],after:row,command:c,receipt:after.receipt,nowSeconds:late}),[late+'\t1\t0\t小店100號重新出發了。\n']);
 const plan=(value,foundation)=>planOwnerProfile({reviewed,shop:shop(100,{...used,foundation}),mode:'restart',value,nowSeconds:late}).reason;
 assert.equal(plan('Restart',1),'confirmation');assert.equal(plan('restart',late-10800),'age');
 assert.equal(isOwnerProfileCommand(command('restart','yes')),false);
});
test('names, comment and restart gate match the frozen user.cgi run by Perl',()=>{
 const src=f('pinned-membership-user.cgi'),sub=n=>src.match(new RegExp('sub '+n+'\\n\\{[\\s\\S]*?\\n\\}'))[0];
 const ng=f('core-name.cgi').match(/sub CheckNGName\n\{[\s\S]*?\n\}/)[0],config=read('../../_config.cgi').match(/@NG_SHOP_NAME\s*=\s*qw\([^)]+\);/)[0];
 const names=['','我','店主','新的店主名','新的店主名稱','店'.repeat(12),'店'.repeat(13),'店'.repeat(20),'店'.repeat(21),'😀'.repeat(12),'同名同名','管理者們','a,bcd','a<bcd','四 個字'],cases=[];
 for(const money of [-5,49999,50000,100000])for(const value of names)for(const mode of ['shopname','owname'])cases.push({mode,value,money,foundation:0});
 for(const value of names)cases.push({mode:'comment',value,money:0,foundation:0});
 const now=100000;
 for(const value of ['restart','Restart',''])for(const age of [10799,10801,50000])cases.push({mode:'restart',value,money:7,foundation:now-age});
 const oracle='use utf8;use JSON::PP;'+config+'\n'+ng+'\n'+['comment','shopname','owname'].map(sub).join('\n')+'\n'+sub('restart').replace(/opendir\(SESS[\s\S]*?unlink \$_;\s*\}/,'')+'\n'+
  'sub l{my($s,@a)=@_;$s=~s/%([12])/$a[$1-1]/g;return $s;}sub OutError{die "refused\\n";}sub PushLog{push @log,[@_];}sub GetDoubleName{return $_[0] eq "同名同名"?("x"):();}'+
  '%name2pass=("同名同名"=>"x");$NOW_TIME='+now+';local $/;my @out;for my $c(@{decode_json(<STDIN>)}){@log=();$disp="";'+
  '$DT={id=>100,name=>"舊店主",shopname=>"舊的小店",money=>$c->{money},foundation=>$c->{foundation},comment=>"舊"};$Q{$_}=$c->{value} for qw(cmt rename owname rss);'+
  'my $ok=eval{no strict "refs";&{$c->{mode}}();1};push @out,[$ok?1:0,$DT->{name},$DT->{shopname},$DT->{money}+0,$DT->{comment}//"",scalar(@log)];}print encode_json(\\@out);';
 const native=JSON.parse(execFileSync('perl',['-e',oracle],{input:JSON.stringify(cases),encoding:'utf8'}));
 cases.forEach((c,i)=>{
  const own=shop(100,{name:'舊店主',shopname:'舊的小店',money:c.money,foundation:c.foundation,comment:'舊'});
  const plan=planOwnerProfile({reviewed,shop:own,mode:c.mode,value:c.value,nowSeconds:now,duplicateName:({name})=>name==='同名同名'}),s=plan.ok?plan.shop:own;
  assert.deepEqual([plan.ok?1:0,s.name,s.shopname,s.money,s.comment,plan.ok&&c.mode!=='comment'?1:0],native[i],JSON.stringify(c));
 });
 assert.ok(native.some(r=>r[0])&&native.some(r=>!r[0]));
});
