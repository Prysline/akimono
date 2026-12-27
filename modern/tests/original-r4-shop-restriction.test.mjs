/** The restriction of one shop against the frozen admin-sub.cgi lines. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {isFreezeReason,isShopRestrictionCommand,projectShopRestriction,stampsRestrictedShop} from '../src/original-r4-shop-restriction.mjs';
const source=readFileSync(new URL('original-perl/core-admin-sub.cgi',import.meta.url),'utf8');
const shop={id:100,status:1,lastlogin:5000,blocklogin:'',nocheckip:'',money:7},other={id:101,status:1,lastlogin:6000,blocklogin:'stop',nocheckip:'1',money:8};
// What the original form sends for each choice.
const forms={freeze:['blocklogin','連續違規'],stop:['blocklogin','stop'],release:['blocklogin','off'],'allow-sharing':['nocheckip','nocheck'],'check-sharing':['nocheckip','check']};

test('every restriction changes the shop as the original administration does',()=>{
 assert.equal(createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex'),'37019da0a22486e06bb9662bf1bd5a6440aa6e67');
 const from=source.indexOf("if($Q{nocheckip})"),block=source.slice(from,source.indexOf("if($Q{closeshop} eq 'closeshop')"));assert.ok(from>0&&block.includes("$DT->{lastlogin}=$NOW_TIME;"));
 const perl="use strict;use utf8;use open qw(:std :utf8);our(%Q,$DT,$disp,$NOW_TIME);$NOW_TIME=9000;sub l{$_[0]}\nwhile(my $line=<STDIN>){chomp $line;my($k,$v,$b,$n)=split /\\t/,$line,-1;%Q=($k=>$v);$DT={lastlogin=>5000,blocklogin=>$b,nocheckip=>$n};$disp='';\n"+block+"\nprint join(\"\\t\",@$DT{qw(lastlogin blocklogin nocheckip)}).\"\\n\";}\n";
 const rows=Object.keys(forms).flatMap(mode=>[['',''],['stop','1'],['另一個原因','']].map(([block,sharing])=>({mode,block,sharing})));
 const expected=execFileSync('perl',['-e',perl],{input:rows.map(r=>[...forms[r.mode],r.block,r.sharing].join('\t')+'\n').join(''),encoding:'utf8'}).split('\n').slice(0,-1).map(l=>l.replace(/\r$/,'').split('\t'));
 assert.equal(expected.length,rows.length);
 rows.forEach(({mode,block,sharing},i)=>{
  const before={...shop,blocklogin:block,nocheckip:sharing},restriction=mode==='freeze'?{mode,reason:forms.freeze[1]}:{mode};
  const command={kind:'restrict-shop',expectedRevision:3,shopId:100,restriction,observedAtSeconds:9000},result=projectShopRestriction({world:{revision:3,nowSeconds:8000,shops:[before,other]},command});
  const [after,peer]=result.shops;
  assert.deepEqual([String(after.lastlogin),after.blocklogin,after.nocheckip],expected[i],mode);
  assert.deepEqual({...after,lastlogin:5000,blocklogin:block,nocheckip:sharing},before);assert.equal(peer,other);
  assert.equal(stampsRestrictedShop({command,before,after,nowSeconds:9000}),true);
  assert.equal(stampsRestrictedShop({command,before,after:{...after,money:8},nowSeconds:9000}),false);
 });
});
test('only exact commands and reasons that fit the save are accepted',()=>{
 for(const reason of ['連續違規','spam / 廣告'])assert.equal(isFreezeReason(reason),true,reason);
 for(const reason of ['',' a','a,b','a:b','a\nb','<b>','stop','mark','off','0','x'.repeat(41),7,'\ud800'])assert.equal(isFreezeReason(reason),false,String(reason));
 const command={kind:'restrict-shop',expectedRevision:3,shopId:100,restriction:{mode:'stop'}},world={revision:3,nowSeconds:8000,shops:[shop]};
 assert.equal(isShopRestrictionCommand(command),true);assert.equal(projectShopRestriction({world,command}).shops[0].blocklogin,'stop');
 for(const bad of [{...command,restriction:{mode:'mark'}},{...command,restriction:{mode:'stop',reason:'x'}},{...command,restriction:{mode:'freeze'}},{...command,shopId:1},{...command,extra:1}])assert.equal(isShopRestrictionCommand(bad),false);
 for(const bad of [{...command,observedAtSeconds:9000},{...command,expectedRevision:2},{...command,shopId:102}])assert.throws(()=>projectShopRestriction({world,command:bad}));
});
