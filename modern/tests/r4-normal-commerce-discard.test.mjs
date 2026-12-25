import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {loadNormalCommerceAuditSources as loadBaseSources} from './support/r4-source-inputs.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
async function loadNormalCommerceAuditSources(){
 const read=async n=>normalizeLocalSourceText(await readFile(new URL('./original-perl/'+n,import.meta.url),'utf8'));
 const base=Object.fromEntries(Object.entries(await loadBaseSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
 return {...base,originalDiscardFormSource:await read('core-inc-item-throw.cgi'),originalDiscardSubmitSource:await read('core-item-t.cgi')};
}
import {createStandardStreetModule} from '../src/standard-street-module.mjs';
import {createPeriodMemoryWorld,createSourceReviewedMemoryWorldAdapter,executeMemoryCommand} from '../src/game-core-contract.mjs';
import {reviewOriginalPeriodBootstrap,createOriginalPeriodSeed} from '../src/original-period-world-seed.mjs';
import {parseDsl} from '../src/parse-dsl.mjs';
import {writeGuildFile,writeGuildLedger,parseGuildLedger} from '../src/original-r4-street-guild.mjs';
const sourceSub=(s,n)=>{const i=s.indexOf('sub '+n+'\n{'),j=s.indexOf('\n}',i);assert.ok(i>=0&&j>i,n);return s.slice(i,j+2);};
const root=new URL('./original-perl/',import.meta.url);
// Run actual item-t.cgi, actual CheckCount and CheckItemNo. Lock, auth,
// log, output and disk are explicit boundary stubs; this is not CGI E2E.
const oracle=[
 'use utf8;use JSON::PP;no strict;no warnings;',
 'local $/;my $in=decode_json(<STDIN>);my @calls;',
 'sub Lock {push @calls,"Lock"} sub DataRead {push @calls,"DataRead"}',
 'sub CheckUserPass {push @calls,"CheckUserPass";$DT->{lastlogin}=$NOW_TIME}',
 'sub OutError {die "DENIED $_[0]"} sub l {my($m,@p)=@_;$m=~s/%([1-3])/$p[$1-1]/ge;return $m}',
 'sub PushLog {push @calls,"PushLog";$log=[@_]} sub RenewLog {push @calls,"RenewLog"}',
 'sub DataWrite {push @calls,"DataWrite"} sub DataCommitOrAbort {push @calls,"DataCommitOrAbort"}',
 'sub UnLock {push @calls,"UnLock"} sub OutSkin {push @calls,"OutSkin"}',
 'eval $in->{check};die $@ if $@;eval $in->{item};die $@ if $@;',
 'if($in->{guild}){eval $in->{guild}{edit};die $@ if $@;%GUILD=%{$in->{guild}{rows}};%GUILD_DATA=%{$in->{guild}{data}};$GUILDIDX_dealrate=1;}',
 'sub ReadGuild {} sub ReadGuildData {} sub WriteGuildData {push @calls,"WriteGuildData"} sub GetMoneyString {$_[0]}',
 '$MAX_ITEM=79;$NOW_TIME=$in->{now};$DT=$in->{shop};@DT=($DT);if(exists $in->{shops}){@DT=@{$in->{shops}};$DT=$DT[$in->{actorIndex}];}',
 '@DTwholestore=split(/,/,$in->{wire},$MAX_ITEM);$ITEM[$in->{id}]=$in->{meta};',
 '%Q=(item=>$in->{id},cnt1=>$in->{count},cnt2=>0);',
 'my $ok=eval $in->{submit};my $error=$@;',
 'print encode_json({ok=>$ok?1:0,error=>$error,calls=>\\@calls,stock=>0+$DT->{item}[$in->{id}-1],trush=>0+$DT->{trush},lastlogin=>0+$DT->{lastlogin},wire=>join(",",@DTwholestore),log=>$log,money=>0+$DT->{money},guilds=>\\%GUILD_DATA});',
].join('\n');
test('R4 discard/cleaning source blobs and actual no-guild item-t.cgi versus GameCore CAS',async()=>{
 const input=await loadNormalCommerceAuditSources();
 for(const [name,sha] of Object.entries({'core-inc-item-throw.cgi':'714e623b9fd1f40ce7c51b89503d2a801330f1bb','core-item-t.cgi':'ded6d1efc44003b000e4f76562c6eb4ddcda4b29','core-sweep.cgi':'720d950c288c44b2ac664193a7c9e96c5a2b18d0','core-sweep-s.cgi':'cecf6b31bfb231ca4b98b37082076171b1e9577c'})){
   const bytes=await readFile(new URL(name,root));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha);
 }
 const options={...input,enableReviewedNormalTime:true,enableReviewedDiscard:true};
 const street=createStandardStreetModule(options);assert.equal(street.reviewedDiscard,true);
 assert.throws(()=>createStandardStreetModule({...options,originalDiscardSubmitSource:input.originalDiscardSubmitSource+'\n'}),/frozen source drift/);
 const period=createOriginalPeriodSeed(reviewOriginalPeriodBootstrap({periodSource:input.originalPeriodSource,adminSource:input.originalAdminInitSource,readSource:input.originalDataReadSource,writeSource:input.originalDataWriteSource,reviewedB41:street.reviewedB41}));
 const repo=createSourceReviewedMemoryWorldAdapter({initialWorld:createPeriodMemoryWorld({worldId:'controlled-discard',streetId:street.id,nowSeconds:1000000,period}),streetModule:street});
 const run=(repository,kind,fields={})=>executeMemoryCommand({repository,streetModule:street,command:{kind,expectedRevision:repository.read().revision,...fields}});
 for(const [kind,fields] of [['initialize-source-market',{}],['open-shop',{shopId:1,ownerName:'來源測試',shopName:'受控丟棄'}]])assert.equal(run(repo,kind,fields).ok,true);
 const numeric=JSON.parse(execFileSync('perl',['original-normal-commerce-item-compiler.pl'],{cwd:root,encoding:'utf8'}));
 const blocks=parseDsl(input.itemDsl,'custom/inc-item-data.cgi').blocks.filter(b=>b.kind==='ITEM');
 for(const [id,owned,requested,initialWholesale,explicit] of [[9,3,1,0,false],[9,1,9,2,true],[66,2,1,1,true],[20,1,1,0,false],[63,1,1,0,false],[79,5,5,0,false],[9,0,1,0,false]]){
   const seed=structuredClone(repo.read()),shop=seed.shops[0],i=id-1;
   shop.item[i]=owned;shop.trush=123;shop.lastlogin=seed.nowSeconds-60;
   const market=seed.market;market.wholesale[i]=initialWholesale;
   const positions=new Set(market.sparseWrittenSlots);if(explicit)positions.add(i);else positions.delete(i);
   market.sparseWrittenSlots=[...positions].sort((a,b)=>a-b);
   const last=market.sourceWriteShape==='whole-store-79'?78:(market.sparseWrittenSlots.at(-1)??-1);
   market.originalWholesaleCsv=Array.from({length:last+1},(_,j)=>positions.has(j)?String(market.wholesale[j]):'').join(',');
   const b=blocks.find(x=>Number(x.fields.no[0].value)===id),raw=b.fields.limit[0].value.split('/');
   const meta={...numeric[i],name:b.fields.name[0].value,scale:b.fields.scale[0].value,wslimit:Number(raw[1]??raw[0])};
   const original=JSON.parse(execFileSync('perl',['-e',oracle],{encoding:'utf8',input:JSON.stringify({now:seed.nowSeconds,shop,id,count:requested,wire:market.originalWholesaleCsv,meta,check:sourceSub(input.originalBuyCalcSource,'CheckCount'),item:sourceSub(input.originalBuyItemSource,'CheckItemNo'),submit:input.originalDiscardSubmitSource})}));
   const trial=createSourceReviewedMemoryWorldAdapter({initialWorld:seed,streetModule:street}),before=trial.read();
   const result=run(trial,'discard-item',{shopId:1,itemId:id,count:requested});
   if(!owned){assert.equal(original.ok,0);assert.equal(result.ok,false);assert.deepEqual(trial.read(),before);continue;}
   assert.equal(original.ok,1,original.error);assert.equal(result.ok,true,JSON.stringify(result.details));
   const after=trial.read();
   assert.deepEqual(original.calls,['Lock','DataRead','CheckUserPass','PushLog','RenewLog','DataWrite','DataCommitOrAbort','UnLock','OutSkin']);
   assert.deepEqual([after.shops[0].item[i],after.shops[0].trush,after.shops[0].lastlogin,after.market.originalWholesaleCsv],[original.stock,original.trush,original.lastlogin,original.wire]);
   assert.deepEqual(original.log.slice(0,2),[0,1]);
   assert.equal(result.details.discardedCount,Math.min(owned,requested));assert.equal(result.details.timeSpentSeconds,0);
   assert.equal(after.shops[0].time,before.shops[0].time);assert.equal(after.shops[0].money,before.shops[0].money);assert.deepEqual(after.shops[0].showcase,before.shops[0].showcase);
   assert.equal(after.revision,before.revision+1);assert.equal(after.nowSeconds,before.nowSeconds);
   const stale=executeMemoryCommand({repository:trial,streetModule:street,command:{kind:'discard-item',shopId:1,itemId:id,count:1,expectedRevision:before.revision}});
   assert.equal(stale.code,'REVISION_CONFLICT');assert.deepEqual(trial.read(),after);
 }
});

import {reviewOriginalDiscard,projectOriginalDiscard} from '../src/original-r4-discard.mjs';
test('D177 frozen item-t.cgi three-store holding cap and non-first actor source differential',async()=>{
 const input=await loadNormalCommerceAuditSources();
 const street=createStandardStreetModule({...input,enableReviewedNormalTime:true,enableReviewedDiscard:true});
 const review=reviewOriginalDiscard({
  itemDsl:input.itemDsl,compilerSource:input.originalCompilerSource,showcaseSource:input.originalShowcaseSource,turnSource:input.originalTurnSource,
  formSource:input.originalDiscardFormSource,submitSource:input.originalDiscardSubmitSource,calcSource:input.originalBuyCalcSource,
  readSource:input.originalDataReadSource,writeSource:input.originalDataWriteSource,logSource:input.originalLogSource,
  catalog:street.catalog,limits:street.reviewedGiftMapUse.limits
 },{stableSingleSource:true});
 const period=createOriginalPeriodSeed(reviewOriginalPeriodBootstrap({periodSource:input.originalPeriodSource,adminSource:input.originalAdminInitSource,readSource:input.originalDataReadSource,writeSource:input.originalDataWriteSource,reviewedB41:street.reviewedB41}));
 const repo=createSourceReviewedMemoryWorldAdapter({initialWorld:createPeriodMemoryWorld({worldId:'controlled-discard-multi',streetId:street.id,nowSeconds:1000000,period}),streetModule:street});
 const run=(kind,fields={})=>executeMemoryCommand({repository:repo,streetModule:street,command:{kind,expectedRevision:repo.read().revision,...fields}});
 assert.equal(run('initialize-source-market').ok,true);
 assert.equal(run('open-shop',{shopId:1,ownerName:'owner',shopName:'source shop'}).ok,true);
 const numeric=JSON.parse(execFileSync('perl',['original-normal-commerce-item-compiler.pl'],{cwd:root,encoding:'utf8'}));
 const blocks=parseDsl(input.itemDsl,'custom/inc-item-data.cgi').blocks.filter(b=>b.kind==='ITEM');
 for(const [id,held,requested,initialWholesale] of [[9,[3,2,3],1,3],[63,[1,1,1],99,1],[79,[5,3,5],1,0]]){
  const world=structuredClone(repo.read()),base=world.shops[0],i=id-1;
  world.shops=held.map((n,k)=>({...structuredClone(base),id:100+k,name:'owner'+k,shopname:'shop'+k,pass:'',guild:'',item:base.item.map((v,j)=>j===i?n:v)}));
  world.events=null;world.period.eventState={};
  const market=world.market;market.wholesale[i]=initialWholesale;
  const positions=new Set([...market.sparseWrittenSlots,i]);market.sparseWrittenSlots=[...positions].sort((a,b)=>a-b);
  const last=market.sourceWriteShape==='whole-store-79'?78:market.sparseWrittenSlots.at(-1);
  market.originalWholesaleCsv=Array.from({length:last+1},(_,j)=>positions.has(j)?String(market.wholesale[j]):'').join(',');
  const b=blocks.find(x=>Number(x.fields.no[0].value)===id),raw=b.fields.limit[0].value.split('/');
  const meta={...numeric[i],name:b.fields.name[0].value,scale:b.fields.scale[0].value,wslimit:Number(raw[1]??raw[0])};
  const observed=world.nowSeconds+120;
  const original=JSON.parse(execFileSync('perl',['-e',oracle],{encoding:'utf8',input:JSON.stringify({now:observed,shop:world.shops[1],shops:world.shops,actorIndex:1,id,count:requested,wire:market.originalWholesaleCsv,meta,check:sourceSub(input.originalBuyCalcSource,'CheckCount'),item:sourceSub(input.originalBuyItemSource,'CheckItemNo'),submit:input.originalDiscardSubmitSource})}));
  assert.equal(original.ok,1,original.error);
  const before=structuredClone(world),command={kind:'discard-item',expectedRevision:world.revision,shopId:101,itemId:id,count:requested,observedAtSeconds:observed};
  const effect=projectOriginalDiscard({reviewed:review,world,command}),next=effect.shops[1];
  assert.deepEqual(original.calls,['Lock','DataRead','CheckUserPass','PushLog','RenewLog','DataWrite','DataCommitOrAbort','UnLock','OutSkin']);
  assert.deepEqual([next.item[i],next.trush,next.lastlogin,effect.market.originalWholesaleCsv],[original.stock,original.trush,original.lastlogin,original.wire]);
  assert.deepEqual(original.log.slice(0,2),[0,101]);
  assert.deepEqual(effect.shops[0],world.shops[0]);assert.deepEqual(effect.shops[2],world.shops[2]);assert.deepEqual(world,before);
  assert.throws(()=>projectOriginalDiscard({reviewed:review,world,command:{...command,observedAtSeconds:world.nowSeconds-1}}));
 }
 // The guild of a member pays its discount rate back, as far as its fund reaches.
 const edit=sourceSub(await readFile(new URL('pinned-guild.cgi',root),'utf8'),'EditGuildMoney');
 const guilds=new Map([['aka',{shortname:'紅會',dealrate:305,feerate:30}],['ao',{shortname:'青會',dealrate:10,feerate:50}]]);
 let paid=0;
 for(const [code,row,id,requested] of [['aka',{money:9000000,in:5},9,3],['aka',{money:9000000,out:7},10,1],['aka',{money:3},10,2],['aka',{money:0},10,1],['aka',{money:-20},10,1],['aka',{},10,1],['ao',{money:500},9,1],['ko',{money:500},10,1],['aka',{money:9000000},63,1]]){
  const world=structuredClone(repo.read()),base=world.shops[0],i=id-1;
  world.shops=[0,1].map(k=>({...structuredClone(base),id:100+k,name:'owner'+k,shopname:'shop'+k,pass:'',guild:k?code:'',item:base.item.map((v,j)=>j===i?3:v)}));
  world.events=null;world.period.eventState={};
  const data=new Map([['aka',code==='aka'?row:{money:1}],['ao',code==='ao'?row:{money:1}]]);
  world.period.disk={live:{'guild.cgi':{bytes:writeGuildFile(guilds)},'guildbal.cgi':{bytes:writeGuildLedger(data,guilds.keys())}}};
  const b=blocks.find(x=>Number(x.fields.no[0].value)===id),raw=b.fields.limit[0].value.split('/');
  const meta={...numeric[i],name:b.fields.name[0].value,scale:b.fields.scale[0].value,wslimit:Number(raw[1]??raw[0])},observed=world.nowSeconds+120;
  const original=JSON.parse(execFileSync('perl',['-e',oracle],{encoding:'utf8',input:JSON.stringify({now:observed,shop:world.shops[1],shops:world.shops,actorIndex:1,id,count:requested,wire:world.market.originalWholesaleCsv,meta,
   guild:{edit,rows:Object.fromEntries([...guilds].map(([c,g])=>[c,[g.shortname,g.dealrate,g.feerate]])),data:Object.fromEntries(data)},
   check:sourceSub(input.originalBuyCalcSource,'CheckCount'),item:sourceSub(input.originalBuyItemSource,'CheckItemNo'),submit:input.originalDiscardSubmitSource})}));
  assert.equal(original.ok,1,original.error);
  const {shops,receipt}=projectOriginalDiscard({reviewed:review,world,command:{kind:'discard-item',expectedRevision:world.revision,shopId:101,itemId:id,count:requested,observedAtSeconds:observed}});
  const name=code+JSON.stringify(row)+id;
  assert.deepEqual([shops[1].item[i],shops[1].trush??0,shops[1].money],[original.stock,original.trush,original.money],name);
  assert.equal(original.calls.includes('WriteGuildData'),receipt.guildLedger!==undefined,name);
  const after=receipt.guildLedger===undefined?data:parseGuildLedger(receipt.guildLedger);
  for(const c of guilds.keys())for(const k of ['money','in','out'])assert.equal(after.get(c)[k]??0,original.guilds[c]?.[k]??0,name+c+k);
  paid+=receipt.guildSubsidy??0;
 }
 assert.ok(paid>0);
});
