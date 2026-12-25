import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,mkdir,rm,utimes,readdir,stat,open} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {loadStandardStreetModel} from '../src/standard-street-model.mjs';
import {compileReviewedGiftMapUse} from '../src/reviewed-gift-map-use.mjs';
import {
  reviewOriginalSoloPeriodPhaseChain,projectOriginalSoloPeriodPhaseChain,
} from '../src/original-period-solo-chain.mjs';
import {
  reviewR4CloseShopArchiveSource,
} from '../src/original-r4-close-shop-archive-file.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const sourcePaths={
  periodSource:'modern/tests/original-perl/period.cgi',
  writeSource:'modern/tests/original-perl/write.cgi',
  configSource:'_config.cgi',
  itemDsl:'custom/inc-item-data.cgi',
  rebelDsl:'custom/inc-rebel-data.cgi',
  compilerSource:'modern/tests/original-perl/inc-makeitem.cgi',
  originalAddItemSource:'modern/tests/original-perl/use.cgi',
  detailSource:'modern/tests/original-perl/core-detail.cgi',
  readSource:'modern/tests/original-perl/inc-func.cgi',
  adminSource:'modern/tests/original-perl/core-inc-admin-func.cgi',
  errorSource:'modern/tests/original-perl/pinned-error.cgi',
  userSource:'modern/tests/original-perl/pinned-user.cgi',
};
const sources=Object.fromEntries(await Promise.all(Object.entries(sourcePaths).map(
  async([key,p])=>[key,await readFile(path.join(root,p),'utf8')],
)));
const model=loadStandardStreetModel(sources.itemDsl,sources.rebelDsl);
const compiled=compileReviewedGiftMapUse({
  itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,model,
});
const reviewed=reviewOriginalSoloPeriodPhaseChain({
  ...sources,model,
  bootstrapMeta:'500000,100,,0,0:0:0:0:5001:0:5001:0:0:2000:0',
  compiledLimits:compiled.limits.map(x=>x.limit),
  includeReviewedDragon:true,includeReviewedDignity:true,
  includeReviewedGuild:true,includeReviewedPostTech:true,
  includeReviewedShopExpiry:true,includeReviewedActualCloseShop:true,
});
const archiveReviewed=reviewR4CloseShopArchiveSource(sources);
const probe=name=>JSON.parse(execFileSync('perl',[name],{
  cwd:path.join(root,'modern/tests/original-perl'),
  encoding:'utf8',maxBuffer:4*1024*1024,
}));


import {reviewPeriodPlay,serializePeriodPlay,parsePeriodPlay,readPeriodPlay,readPeriodPlayWithIdentity} from '../src/original-r4-period-play-file.mjs';
import {reviewDataReadIdentity} from '../src/b-period-data-read-identity.mjs';
import {reviewTownFiles} from '../src/original-r4-town-files.mjs';
import {reviewGuildFiles,parseGuildEventLedgers,parseGuildLedgers,parseGuildDefinition} from '../src/original-r4-guild-files.mjs';
import {reviewBackupDisk,stageReviewedDataWriteDisk} from '../src/original-r4-backup-disk.mjs';
import {reviewExternalFiles} from '../src/original-r4-external-files-sandbox.mjs';
import {reviewPeriodLog} from '../src/original-r4-period-log-disk.mjs';
import {stageB50PeriodDisk,commitB50PeriodDisk} from '../src/original-r4-b50-period-disk.mjs';
const perl=path.join(root,'modern/tests/original-perl');
const read=n=>readFile(path.join(perl,n),'utf8');
const guildSources=Object.fromEntries(await Promise.all(['guildsub','config','sub','guild','write','turn','period'].map(async k=>[k,await read(k==='turn'?'inc-turn.cgi':['write','period'].includes(k)?k+'.cgi':'pinned-'+k+'.cgi')])));
const reviews={period:reviewed,archive:archiveReviewed,
  play:reviewPeriodPlay({writeSource:sources.writeSource,incFuncSource:sources.readSource,detailSource:sources.detailSource,configSource:sources.configSource}),
  town:reviewTownFiles({custom:await read('pinned-custom.cgi'),read:sources.readSource,write:sources.writeSource}),
  guild:reviewGuildFiles(guildSources),
  backup:reviewBackupDisk({period:sources.periodSource,write:sources.writeSource,config:sources.configSource}),
  log:reviewPeriodLog({log:await read('pinned-log.cgi'),period:sources.periodSource,dsl:sources.itemDsl,config:sources.configSource}),
  external:reviewExternalFiles({write:sources.writeSource,guild:guildSources.guild,turn:guildSources.turn})};
const oracle=first=>JSON.parse(execFileSync('perl',['original-r4-b50-period-disk-probe.pl',...(first==='failure'?['--fail-rename']:first?['--first-only']:[])],{cwd:perl,encoding:'utf8',maxBuffer:8*1024*1024}));
const wire=bytes=>parsePeriodPlay({reviewed:reviews.play,townReview:reviews.town,bytes});
const serialize=world=>serializePeriodPlay({reviewed:reviews.play,townReview:reviews.town,world});
const equalPlay=(actual,expected)=>assert.deepEqual(wire(actual),wire(expected));
async function seed(dir,files){await mkdir(dir,{recursive:true});for(const [k,v] of Object.entries(files))await writeFile(path.join(dir,k+'.cgi'),v)}
async function fixture(first,fn){
  const o=oracle(first),directory=await mkdtemp(path.join(os.tmpdir(),'akimono-r4-period-disk-'));
  try{
    await seed(directory,{...o.initialLogs,play:o.initialPlay,guildbal:o.initialLedger,guild:o.initialDefinition,lasttime:'clock'});
    await utimes(path.join(directory,'log1.cgi'),o.initialWorld.lasttime,o.initialWorld.lasttime);
    await seed(path.join(directory,'backup'),o.initialBackup);
    await utimes(path.join(directory,'backup','play.cgi'),o.initialWorld.lasttime,o.initialWorld.lasttime);
    await utimes(path.join(directory,'lasttime.cgi'),o.initialWorld.lasttime,o.initialWorld.lasttime);
    for(const [i,files] of o.initialGenerations.entries())await seed(path.join(directory,'backup'+(i+1)),files);
    for(const n of ['stage','subdata','session','common','log'])await mkdir(path.join(directory,n));
    for(const n of o.cases[0].input.sessionFileNames)await writeFile(path.join(directory,'subdata',n),'session');
    for(const s of o.initialExpiry){const p=path.join(directory,'session',s.name);await writeFile(p,'session');await utimes(p,s.modifiedSeconds,s.modifiedSeconds)}
    await writeFile(path.join(directory,'common','guild_a.pl'),o.guildConfig);
    const periods=o.cases.map(r=>Object.fromEntries(['nowSeconds','awardDrawMillionths','territoryDrawMillionths','dignityDrawMillionths','postTechDraws','payoutText'].map(k=>[k,r.input[k]])));
    await fn({o,directory,args:{directory,reviews,periods,logContext:o.logContext}});
  }finally{await rm(directory,{recursive:true,force:true})}
}
async function assertStages({o,directory,args}){
  equalPlay(serialize(o.initialWorld),o.initialPlay);
  const got=await stageB50PeriodDisk(args);
  assert.equal(got.committable,false);assert.equal(got.worldStateWritten,false);
  assert.equal(got.steps.length,o.cases.length);
  for(const [i,step] of got.steps.entries()){
    const r=o.cases[i];
    assert.deepEqual(step.result.shop,r.output.shop);
    assert.deepEqual(step.result.closedShop??null,r.output.closedShop);
    assert.deepEqual(step.result.town,r.output.town);
    assert.equal(step.result.dtPeople,r.output.dtPeople);
    assert.deepEqual(step.result.guildMoneyEdits,r.output.guildMoneyEdits);
    assert.deepEqual(step.result.guildContext,r.output.guildContext);
    assert.deepEqual(step.ledger,r.ledgerAfter);
    assert.equal(step.definition,r.definitionStage);
    assert.deepEqual(step.logRows,r.logRows,'exact original chronological PushLog/WriteLog accumulation');
    assert.deepEqual(step.generations,r.generations,'actual period '+i+' backup of LIVE files');
    assert.deepEqual(step.expiry,r.expiry);
    assert.deepEqual(step.subdata,[...r.output.closeRemainingSessions].sort());
  }
  assert.deepEqual(parseGuildLedgers(await readFile(path.join(directory,'stage','guildbal.cgi'),'utf8')),parseGuildLedgers(o.staged.guildbal));
  assert.deepEqual(parseGuildDefinition(await readFile(path.join(directory,'stage','guild.cgi'),'utf8')),parseGuildDefinition(o.staged.guild));
  equalPlay(got.play.bytes,o.staged.play);
  equalPlay(await readFile(path.join(directory,'stage','play.cgi'),'utf8'),o.staged.play);
  assert.equal(await readFile(path.join(directory,'play.cgi'),'utf8'),o.initialPlay);
  assert.equal(await readFile(path.join(directory,'guildbal.cgi'),'utf8'),o.initialLedger);
  assert.equal(got.backup.copied,true);
  assert.equal(got.log.rotated,o.cases.length===2);
  assert.equal(await readFile(path.join(directory,'stage','log0.cgi'),'utf8'),o.staged.log0);
  for(const [k,v] of Object.entries(o.beforeCommitLogs)){
    if(v===null)await assert.rejects(readFile(path.join(directory,k+'.cgi')),{code:'ENOENT'});
    else assert.equal(await readFile(path.join(directory,k+'.cgi'),'utf8'),v);
  }
  for(const [k,v] of Object.entries(o.finalBackup))assert.equal(await readFile(path.join(directory,'backup',k+'.cgi'),'utf8'),v);
  assert.equal(Math.floor((await stat(path.join(directory,'lasttime.cgi'))).mtimeMs/1000),o.lasttimeMtime);
  if(o.archive===null)await assert.rejects(readFile(path.join(directory,'log','delete.cgi')),{code:'ENOENT'});
  else assert.equal(await readFile(path.join(directory,'log','delete.cgi'),'utf8'),o.archive);
  assert.deepEqual(await readdir(path.join(directory,'common')),['guild_a.pl']);
  return got;
}
for(const first of [true,false])test('B50 actual source '+(first?'one period active shop':'two continuous periods including close')+' plus backup, archive, main/guild commit and DataRead',()=>fixture(first,async ctx=>{
  const {o,directory}=ctx;
  await assertStages(ctx);
  await commitB50PeriodDisk({directory,reviewed:reviews.external});
  const read=await readPeriodPlay({reviewed:reviews.play,townReview:reviews.town,directory});
  assert.deepEqual(read,wire(o.finalPlay));
  equalPlay(serialize(o.reloaded),o.finalPlay);
  assert.equal(read.shops.length,first?1:0);
  if(first){assert.equal(Object.hasOwn(read.shops[0],'dragon'),false,'temporary field not persisted');assert.equal(Object.hasOwn(read.state,'people'),false,'temporary CITY people not persisted')}
  assert.deepEqual(parseGuildLedgers(await readFile(path.join(directory,'guildbal.cgi'),'utf8')),parseGuildLedgers(o.finalLedger));
  assert.deepEqual(parseGuildLedgers(o.finalLedger).guild_a,o.reloadedLedger);
  assert.equal(Object.hasOwn(parseGuildLedgers(o.finalLedger).guild_a,'guild'),false,'period removes transient guild field');
  for(const [k,v] of Object.entries(o.finalLogs))assert.equal(await readFile(path.join(directory,k+'.cgi'),'utf8'),v);
  assert.deepEqual(await readdir(path.join(directory,'stage')),[]);
  await assert.rejects(stat(path.join(directory,'period-ready')),{code:'ENOENT'});
  await assert.rejects(stat(path.join(directory,'period-attempt')),{code:'ENOENT'});
}));
test('B50 actual staged files recover after fourth rename failure without redoing archive or rotations',()=>fixture(false,async ctx=>{
  const {directory,o,args}=ctx;await assertStages(ctx);
  const live=path.join(directory,'play.cgi');await rm(live);await mkdir(live);
  await assert.rejects(commitB50PeriodDisk({directory,reviewed:reviews.external}));
  assert.deepEqual(await readdir(path.join(directory,'stage')),['play.cgi']);
  await assert.rejects(stageB50PeriodDisk(args),/prior attempt/);
  await assert.rejects(readPeriodPlay({reviewed:reviews.play,townReview:reviews.town,directory}),/pending commit/);
  await rm(live,{recursive:true});
  assert.equal((await commitB50PeriodDisk({directory,reviewed:reviews.external,recover:true})).mode,'recover');
  equalPlay(await readFile(live,'utf8'),o.finalPlay);
  assert.equal(await readFile(path.join(directory,'log','delete.cgi'),'utf8'),o.archive);
  for(const [k,v] of Object.entries(o.finalLogs))assert.equal(await readFile(path.join(directory,k+'.cgi'),'utf8'),v);
  for(const [i,files] of o.cases.at(-1).generations.entries())for(const [k,v] of Object.entries(files))assert.equal(await readFile(path.join(directory,'backup'+(i+1),k+'.cgi'),'utf8'),v);
}));
test('B50 failure before marker retains explicit attempt, incomplete stage cannot masquerade as success',()=>fixture(false,async({directory,args,o})=>{
  await rm(path.join(directory,'log'),{recursive:true});
  await assert.rejects(stageB50PeriodDisk(args),{code:'ENOENT'});
  await assert.rejects(stageB50PeriodDisk(args),/prior attempt/);
  await assert.rejects(commitB50PeriodDisk({directory,reviewed:reviews.external}),/incomplete stage/);
  assert.equal(await readFile(path.join(directory,'play.cgi'),'utf8'),o.initialPlay);
  assert.equal(await readFile(path.join(directory,'guildbal.cgi'),'utf8'),o.initialLedger);
  await assert.rejects(stat(path.join(directory,'commit.cgi')),{code:'ENOENT'});
}));
test('B50 wire rejects unknown EVENT, absent index field and unreviewed multi-key maps',()=>{
  const o=oracle(true),world=o.initialWorld;
  assert.throws(()=>serialize({...world,events:null}),/explicit empty EVENT/);
  assert.throws(()=>serialize({...world,events:{rebel:5}}),/explicit empty EVENT/);
  assert.throws(()=>serialize({...world,shops:[{...world.shops[0],pass:undefined}]}),/invalid text/);
  assert.throws(()=>serialize({...world,shops:[{...world.shops[0],exp:{1:1,2:2}}]}),/one-key/);
  assert.throws(()=>wire(o.initialPlay.replace(/\n\/\/\n/,'\n//\nextra\n')),/unreviewed play layout/);
});

test('actual original B50 source commit injected third rename failure recovers remaining files without replay',()=>{
  const o=oracle('failure');
  assert.equal(o.failure.marker,true);
  assert.equal(o.failure.pending.length,2);
  equalPlay(o.staged.play,o.finalPlay);
  assert.equal(o.staged.guildbal,o.finalLedger);
  assert.equal(o.staged.guild,o.finalDefinition);
  assert.equal(o.staged.log0,o.finalLogs.log0);
  equalPlay(serialize(o.reloaded),o.finalPlay);
  assert.ok(o.archive.includes(o.cases[1].output.closeArchived));
  assert.equal(o.finalLogs.log1,o.initialLogs.log0);
  assert.equal(o.finalLogs.log2,o.initialLogs.log1);
});

test('B50 ready receipt detects changed stage or already moved file; no marker or recovery success on mismatch',()=>fixture(false,async ctx=>{
  const {directory,o}=ctx;await assertStages(ctx);
  const args={directory,reviewed:reviews.external},stage=path.join(directory,'stage','play.cgi'),live=path.join(directory,'play.cgi');
  const bytes=await readFile(stage);
  await writeFile(stage,Buffer.concat([bytes,Buffer.from('changed')]));
  await assert.rejects(commitB50PeriodDisk(args),/differs from ready receipt/);
  await assert.rejects(stat(path.join(directory,'commit.cgi')),{code:'ENOENT'});
  await writeFile(stage,bytes);
  await rm(live);await mkdir(live);
  await assert.rejects(commitB50PeriodDisk(args));
  const moved=path.join(directory,'guildbal.cgi'),ledger=await readFile(moved);
  await writeFile(moved,Buffer.concat([ledger,Buffer.from('changed')]));
  await rm(live,{recursive:true});
  await assert.rejects(commitB50PeriodDisk({...args,recover:true}),/differs from ready receipt/);
  assert.equal(await readFile(path.join(directory,'commit.cgi'),'utf8'),'');
  await writeFile(moved,ledger);
  await commitB50PeriodDisk({...args,recover:true});
  equalPlay(await readFile(live,'utf8'),o.finalPlay);
}));


test('R4 cross-period play codec preserves sparse wholesale, ordered EVENT and multiple source history/EXP keys',()=>{
  const cross=reviewPeriodPlay({writeSource:sources.writeSource,incFuncSource:sources.readSource,detailSource:sources.detailSource,configSource:sources.configSource},{crossPeriod:true});
  const original=oracle(true).initialWorld;
  const world={...original,wholesale:Array(79).fill(0),wholesaleCsv:'0,,2,',events:{happy:1030000,'plusup-tetu':1031000},shops:[{...original.shops[0],job:'weapon',exp:{14:20,37:200},itemtoday:{10:1,40:2},itemyesterday:{41:3,42:4},user:{first:'a',second:'b'}}]};
  world.wholesale[2]=2;
  const write=w=>serializePeriodPlay({reviewed:cross,townReview:reviews.town,world:w});
  const read=bytes=>parsePeriodPlay({reviewed:cross,townReview:reviews.town,bytes});
  const bytes=write(world);
  assert.equal(bytes.split('\n')[2],'0,,2,');
  assert.equal(bytes.split('\n')[3],'happy,1030000,plusup-tetu,1031000');
  const got=read(bytes);
  assert.equal(got.wholesaleCsv,world.wholesaleCsv);assert.deepEqual(got.wholesale,world.wholesale);assert.deepEqual(got.events,world.events);
  for(const key of ['job','exp','itemtoday','itemyesterday','user'])assert.deepEqual(got.shops[0][key],world.shops[0][key]);
  assert.deepEqual(read(bytes.replace('14,20,37,200','37,200,14,20')),got);
  assert.throws(()=>read(bytes.replace('14,20,37,200','14,20,14,200')),/invalid map/);
  assert.throws(()=>write({...world,events:null}),/explicit empty EVENT/);
  assert.throws(()=>write({...world,events:{guildbattle:123}}),/unreviewed EVENT/);
  assert.throws(()=>write({...world,wholesaleCsv:'0'}),/numeric view mismatch/);
  assert.throws(()=>serialize(world),/explicit empty EVENT/);
});

test('D200 later source prize refusal preserves earlier actual payout unlink and blocks blind retry',()=>fixture(true,async({directory,args,o})=>{
 const payout=path.join(directory,'common','drapay-street.cgi');
 args.periods[0].awardDrawMillionths=1000000;
 await assert.rejects(stageB50PeriodDisk(args),/rand must be below 1/);
 await assert.rejects(stat(payout),{code:'ENOENT'});
 assert.equal(await readFile(path.join(directory,'play.cgi'),'utf8'),o.initialPlay);
 assert.equal(await readFile(path.join(directory,'guildbal.cgi'),'utf8'),o.initialLedger);
 await assert.rejects(stageB50PeriodDisk(args),/prior attempt/);
 await assert.rejects(commitB50PeriodDisk({directory,reviewed:reviews.external}),/incomplete stage/);
}));
test('D200 malformed source payout refuses before actual unlink, no later stage or commit',()=>fixture(true,async({directory,args,o})=>{
 const payout=path.join(directory,'common','drapay-street.cgi');
 args.periods[0].payoutText='1\tbad\n';
 await assert.rejects(stageB50PeriodDisk(args),/original DragonBalance/);
 assert.equal(await readFile(payout,'utf8'),'1\tbad\n');
 assert.equal(await readFile(path.join(directory,'play.cgi'),'utf8'),o.initialPlay);
 await assert.rejects(stageB50PeriodDisk(args),/prior attempt/);
 await assert.rejects(commitB50PeriodDisk({directory,reviewed:reviews.external}),/incomplete stage/);
}));
test('D200 B82 reviewed effective terms reach actual staged period log without changing original finances',()=>fixture(true,async({directory,args,o})=>{
 const period=reviewOriginalSoloPeriodPhaseChain({...sources,model,
  bootstrapMeta:'500000,100,,0,0:0:0:0:5001:0:5001:0:0:2000:0',
  compiledLimits:compiled.limits.map(x=>x.limit),includeReviewedDragon:true,includeReviewedDragonLog:true,
  includeReviewedDignity:true,includeReviewedGuild:true,includeReviewedPostTech:true,
  includeReviewedShopExpiry:true,includeReviewedActualCloseShop:true});
 args.reviews={...args.reviews,period};args.periods[0].dragonFormat={prefix:'$',suffix:' 元',label:'龍族競賽收支'};
 const got=await stageB50PeriodDisk(args),step=got.steps[0];
 assert.deepEqual(step.result.shop,o.cases[0].output.shop);
 assert.deepEqual(step.payoutUnlink,{attempted:true,unlinked:true});
 assert.deepEqual(step.result.dragonLogs,[[0,1,'龍族競賽收支 $500 元']]);
 assert.ok((await readFile(path.join(directory,'stage','log0.cgi'),'utf8')).includes('\t0\t1\t龍族競賽收支 $500 元\n'));
 assert.equal(await readFile(path.join(directory,'play.cgi'),'utf8'),o.initialPlay);
 assert.equal(got.committable,false);
}));

test('D201 B83 actual street renewal executes inside existing two-period B50 stage and commit',()=>fixture(false,async ctx=>{
 const {args,directory,o}=ctx;
 args.reviews={...args.reviews,log:reviewPeriodLog({log:await read('pinned-log.cgi'),period:sources.periodSource,dsl:sources.itemDsl,config:sources.configSource,dragonLog:await read('pinned-drlog.cgi'),turn:guildSources.turn,lock:await read('lock.cgi')},{includeReviewedStreetRenewal:true})};
 const got=await assertStages(ctx);
 assert.deepEqual(got.log.operations.map(x=>x.kind),['rename-live','rename-live','write-stage']);
 assert.equal(got.log.observations.every(x=>x.checked.mode==='success'),true);
 await commitB50PeriodDisk({directory,reviewed:reviews.external});
 for(const [k,v] of Object.entries(o.finalLogs))assert.equal(await readFile(path.join(directory,k+'.cgi'),'utf8'),v);
}));

test('D202 B84 reviewed actual commit runs through existing B50 ready receipt and original final bytes',()=>fixture(false,async ctx=>{
 const {directory,o}=ctx;
 await assertStages(ctx);
 const external=reviewExternalFiles({write:sources.writeSource,guild:guildSources.guild,turn:guildSources.turn,lock:await read('lock.cgi')},{includeReviewedStreetCommit:true});
 const order=await readdir(path.join(directory,'stage'));
 const result=await commitB50PeriodDisk({directory,reviewed:external});
 assert.deepEqual(result.sourceObservation.verifiedRenames,order);
 assert.equal(result.sourceObservation.markerUnlinkResult,true);
 assert.deepEqual(await readdir(path.join(directory,'stage')),[]);
 for(const [k,v] of Object.entries(o.finalLogs))assert.equal(await readFile(path.join(directory,k+'.cgi'),'utf8'),v);
 assert.deepEqual(wire(await readFile(path.join(directory,'play.cgi'),'utf8')),wire(o.finalPlay));
}));

const reviewD203Backup=async()=>reviewBackupDisk({period:sources.periodSource,write:sources.writeSource,config:sources.configSource,lock:await read('lock.cgi')},{includeReviewedDataWrite:true});
test('D203 B85 actual DataWrite prelude participates in B50 stage, B83 RenewLog and B84 commit',()=>fixture(false,async ctx=>{
 const {args,directory,o}=ctx;
 args.reviews={...args.reviews,backup:await reviewD203Backup(),log:reviewPeriodLog({log:await read('pinned-log.cgi'),period:sources.periodSource,dsl:sources.itemDsl,config:sources.configSource,dragonLog:await read('pinned-drlog.cgi'),turn:guildSources.turn,lock:await read('lock.cgi')},{includeReviewedStreetRenewal:true})};
 const got=await assertStages(ctx),p=got.backup.sourceObservation;
 assert.equal(p.backupRequested,true);assert.equal(got.backup.backupReadbackVerified,true);
 assert.equal(p.clockTouched,true);assert.equal(p.reachedSerialization,true);assert.equal(p.lockOwnershipVerified,false);
 assert.equal(p.committable,false);assert.equal(p.backupCopiesVerified,false);
 const external=reviewExternalFiles({write:sources.writeSource,guild:guildSources.guild,turn:guildSources.turn,lock:await read('lock.cgi')},{includeReviewedStreetCommit:true});
 await commitB50PeriodDisk({directory,reviewed:external});
 equalPlay(await readFile(path.join(directory,'play.cgi'),'utf8'),o.finalPlay);
 for(const [k,v] of Object.entries(o.finalLogs))assert.equal(await readFile(path.join(directory,k+'.cgi'),'utf8'),v);
}));
test('D203 actual strict backup equality skips copying but writes clock and exclusive stage',()=>fixture(true,async({directory,o})=>{
 const reviewed=await reviewD203Backup(),nowSeconds=o.initialWorld.lasttime+3600,world={...o.initialWorld,lasttime:nowSeconds};
 const prior=await readFile(path.join(directory,'backup','play.cgi'),'utf8');
 const got=await stageReviewedDataWriteDisk({reviewed,directory,nowSeconds,world,playReview:reviews.play,townReview:reviews.town});
 assert.equal(got.backup.copied,false);assert.equal(got.backup.sourceObservation.backupRequested,false);
 assert.equal(got.backup.sourceObservation.clockTouched,true);assert.equal(got.exclusiveStageCreation,true);
 assert.equal(await readFile(path.join(directory,'backup','play.cgi'),'utf8'),prior);
 assert.equal(Math.floor((await stat(path.join(directory,'lasttime.cgi'))).mtimeMs/1000),nowSeconds);
 equalPlay(await readFile(path.join(directory,'stage','play.cgi'),'utf8'),serialize(world));
 assert.equal(await readFile(path.join(directory,'play.cgi'),'utf8'),o.initialPlay);
 await assert.rejects(stat(path.join(directory,'period-ready')),{code:'ENOENT'});
}));
test('D203 actual checked stage-open failure retains prior backup and clock, refuses unsafe overwrite or ready receipt',()=>fixture(true,async({directory,o})=>{
 const reviewed=await reviewD203Backup(),nowSeconds=o.initialWorld.lasttime+3601,world={...o.initialWorld,lasttime:nowSeconds};
 const staged=path.join(directory,'stage','play.cgi');await writeFile(staged,'prior stage');
 const call={reviewed,directory,nowSeconds,world,playReview:reviews.play,townReview:reviews.town};
 await assert.rejects(stageReviewedDataWriteDisk(call),e=>{
  assert.equal(e.sourceObservation.backupReturned,true);assert.equal(e.sourceObservation.clockTouched,true);
  assert.equal(e.sourceObservation.stop,'stage-open');assert.equal(e.sourceObservation.reachedSerialization,false);return true;
 });
 assert.equal(await readFile(staged,'utf8'),'prior stage');
 assert.equal(await readFile(path.join(directory,'backup','play.cgi'),'utf8'),o.initialPlay);
 assert.equal(Math.floor((await stat(path.join(directory,'lasttime.cgi'))).mtimeMs/1000),nowSeconds);
 assert.equal(await readFile(path.join(directory,'play.cgi'),'utf8'),o.initialPlay);
 await assert.rejects(stat(path.join(directory,'period-ready')),{code:'ENOENT'});
 await rm(path.join(directory,'lasttime.cgi'));
 await assert.rejects(stageReviewedDataWriteDisk(call),{code:'ENOENT'});
 assert.equal(await readFile(staged,'utf8'),'prior stage');
}));

const reviewD204Backup=async()=>reviewBackupDisk({period:sources.periodSource,write:sources.writeSource,config:sources.configSource,lock:await read('lock.cgi'),detail:sources.detailSource,read:sources.readSource},{includeReviewedDataWrite:true,includeReviewedDataWriteRows:true});
for(const first of [true,false])test('D204 B86 actual DataWrite row stage and original final wire '+(first?'active shop':'zero shops'),()=>fixture(first,async ctx=>{
 const {args,directory,o}=ctx;
 args.reviews={...args.reviews,backup:await reviewD204Backup()};
 args.dataWriteMaxMoney=1000000000;
 const got=await assertStages(ctx);
 assert.equal(got.play.rowProjection.rows.length,first?1:0);
 assert.equal(got.play.rowProjection.committable,false);
 assert.equal(got.play.rowProjection.sortRecomputed,false);
 assert.equal(got.play.rowProjection.identityMapsRecomputed,false);
 assert.deepEqual(got.world,got.play.stagedWorld);
 await commitB50PeriodDisk({directory,reviewed:reviews.external});
 equalPlay(await readFile(path.join(directory,'play.cgi'),'utf8'),o.finalPlay);
}));
test('D204 actual capped cash and initialized foundation persist only to stage; invalid cap fails before disk effects',()=>fixture(true,async({directory,o})=>{
 const reviewed=await reviewD204Backup(),nowSeconds=o.initialWorld.lasttime+3601;
 const world={...o.initialWorld,lasttime:nowSeconds-1,shops:[{...o.initialWorld.shops[0],money:1000000001,foundation:0}]};
 const call={reviewed,directory,nowSeconds,world,playReview:reviews.play,townReview:reviews.town};
 await assert.rejects(stageReviewedDataWriteDisk({...call,maxMoney:25}),/explicit B50 DataWrite row fixture cap/);
 assert.equal(Math.floor((await stat(path.join(directory,'lasttime.cgi'))).mtimeMs/1000),o.initialWorld.lasttime);
 assert.deepEqual(await readdir(path.join(directory,'stage')),[]);
 const got=await stageReviewedDataWriteDisk({...call,maxMoney:1000000000});
 const row=got.play.rowProjection.rows[0],staged=wire(await readFile(path.join(directory,'stage','play.cgi'),'utf8'));
 assert.equal(row.capped,true);assert.equal(row.initialized,true);
 assert.equal(staged.shops[0].money,1000000000);
 assert.equal(staged.shops[0].foundation,nowSeconds);
 assert.equal(staged.lasttime,nowSeconds-1);
 assert.equal(world.shops[0].money,1000000001);assert.equal(world.shops[0].foundation,0);
 assert.equal(await readFile(path.join(directory,'play.cgi'),'utf8'),o.initialPlay);
 await assert.rejects(stat(path.join(directory,'period-ready')),{code:'ENOENT'});
}));

test('D204.1 B50 rejects absent or invalid explicit row fixture cap before period effects',()=>fixture(true,async({directory,o,args})=>{
 const reviewed=await reviewD204Backup(),rowArgs={...args,reviews:{...args.reviews,backup:reviewed}};
 for(const call of [rowArgs,{...rowArgs,dataWriteMaxMoney:25},{...args,dataWriteMaxMoney:1000000000}]){
  await assert.rejects(stageB50PeriodDisk(call),/DataWrite row/);
  await assert.rejects(stat(path.join(directory,'period-attempt')),{code:'ENOENT'});
  await assert.rejects(stat(path.join(directory,'period-ready')),{code:'ENOENT'});
  assert.deepEqual(await readdir(path.join(directory,'stage')),[]);
  assert.deepEqual(await readdir(path.join(directory,'common')),['guild_a.pl']);
  assert.equal(await readFile(path.join(directory,'play.cgi'),'utf8'),o.initialPlay);
  assert.equal(Math.floor((await stat(path.join(directory,'lasttime.cgi'))).mtimeMs/1000),o.initialWorld.lasttime);
 }
}));

const reviewD205Backup=async()=>reviewBackupDisk({period:sources.periodSource,write:sources.writeSource,config:sources.configSource,lock:await read('lock.cgi'),detail:sources.detailSource,read:sources.readSource,turn:guildSources.turn},{includeReviewedDataWrite:true,includeReviewedDataWriteRows:true,includeReviewedDataWriteOutput:true});
for(const first of [true,false])test('D205 B89 actual grouped DataWrite output and original final wire '+(first?'active shop':'zero shops'),()=>fixture(first,async ctx=>{
 const {args,directory,o}=ctx;
 args.reviews={...args.reviews,backup:await reviewD205Backup()};
 args.dataWriteMaxMoney=1000000000;
 const got=await assertStages(ctx),p=got.play.physicalOutput,q=got.play.outputProjection;
 const n=first?14:5;
 assert.deepEqual(p,{attemptedGroups:n,completedGroups:n,completedBytes:Buffer.byteLength(got.play.bytes),closeAttempted:true,closeCompleted:true,publicationAllowed:false});
 assert.equal(q.printAttempts,n);assert.deepEqual(q.failedPrints,[]);
 assert.equal(q.closeResult,true);assert.equal(q.durabilityVerified,false);assert.equal(q.turnNextCall,'RenewLog');
 assert.equal(q.committable,false);assert.equal(q.worldStateWritten,false);
 await commitB50PeriodDisk({directory,reviewed:reviews.external});
 equalPlay(await readFile(path.join(directory,'play.cgi'),'utf8'),o.finalPlay);
}));
test('D205 controlled third output write exception retains real prefix and denies B50 ready or later effects',async t=>fixture(true,async({directory,o,args})=>{
 args.reviews={...args.reviews,backup:await reviewD205Backup()};
 args.dataWriteMaxMoney=1000000000;
 // Test-only controlled exception after two real writes; not a physical OS
 // failure or a false Perl return. No product injection API.
 const probe=await open(path.join(directory,'output-probe'),'wx');
 const proto=Object.getPrototypeOf(probe),originalWrite=proto.write;
 await probe.close();await rm(path.join(directory,'output-probe'));
 let calls=0;
 t.mock.method(proto,'write',async function(...a){
   if(Buffer.isBuffer(a[0])&&a[3]===null&&++calls===3)throw Object.assign(new Error('controlled DataWrite write exception'),{code:'EIO'});
   return originalWrite.apply(this,a);
 });
 const prefix=o.staged.play.split('\n').slice(0,3).join('\n')+'\n';
 try{
   await assert.rejects(stageB50PeriodDisk(args),e=>{
     assert.equal(e.cause?.code,'EIO');
     assert.deepEqual(e.outputProgress,{attemptedGroups:3,completedGroups:2,completedBytes:Buffer.byteLength(prefix),closeAttempted:true,closeCompleted:true,publicationAllowed:false});
     assert.equal(e.outputSourceObservation,null);
     assert.equal(e.sourceObservation.reachedSerialization,true);
     return true;
   });
 }finally{t.mock.restoreAll()}
 assert.equal(calls,3);
 assert.equal(await readFile(path.join(directory,'stage','play.cgi'),'utf8'),prefix);
 assert.equal(await readFile(path.join(directory,'play.cgi'),'utf8'),o.initialPlay);
 assert.equal(Math.floor((await stat(path.join(directory,'lasttime.cgi'))).mtimeMs/1000),args.periods.at(-1).nowSeconds);
 await assert.rejects(stat(path.join(directory,'stage','log0.cgi')),{code:'ENOENT'});
 await assert.rejects(stat(path.join(directory,'period-ready')),{code:'ENOENT'});
 assert.equal((await stat(path.join(directory,'period-attempt'))).isFile(),true);
 await assert.rejects(commitB50PeriodDisk({directory,reviewed:reviews.external}),/incomplete stage/);
 await assert.rejects(stageB50PeriodDisk(args),/prior attempt/);
}));

test('D206 controlled short write then write and close exceptions retain acknowledged partial group and both failures',async t=>fixture(true,async({directory,o,args})=>{
 args.reviews={...args.reviews,backup:await reviewD205Backup()};
 args.dataWriteMaxMoney=1000000000;
 const probe=await open(path.join(directory,'output-probe'),'wx');
 const proto=Object.getPrototypeOf(probe),originalWrite=proto.write;
 await probe.close();await rm(path.join(directory,'output-probe'));
 let calls=0,closeCalls=0,target;
 t.mock.method(proto,'write',async function(...a){
   if(Buffer.isBuffer(a[0])&&a[3]===null){
     if(!target){
       target=this;const originalClose=target.close;
       t.mock.method(target,'close',async function(...a){
         closeCalls++;await originalClose.apply(this,a);
         throw Object.assign(new Error('controlled close rejection after real close'),{code:'EIO'});
       });
     }
     // The stock vector (second PRINT group) is always longer than one byte.
     if(++calls===2)return originalWrite.call(this,a[0],a[1],1,a[3]);
     if(calls===3)throw Object.assign(new Error('controlled subsequent write rejection'),{code:'ENOSPC'});
   }
   return originalWrite.apply(this,a);
 });
 const prefix=Buffer.from(o.staged.play.split('\n').slice(0,2).join('\n')+'\n');
 const expected=Buffer.concat([prefix,Buffer.from(o.staged.play).subarray(prefix.length,prefix.length+1)]);
 try{
   await assert.rejects(stageB50PeriodDisk(args),e=>{
     assert.equal(e.cause?.code,'ENOSPC');assert.equal(e.outputCloseCause?.code,'EIO');
     assert.deepEqual(e.outputProgress,{attemptedGroups:2,completedGroups:1,completedBytes:prefix.length,closeAttempted:true,closeCompleted:false,publicationAllowed:false});
     assert.deepEqual(e.outputFault,{phase:'write',acknowledgedBytes:expected.length,incompleteGroupAcknowledgedBytes:1,writeFailed:true,closeFailed:true,writeErrorCode:'ENOSPC',closeErrorCode:'EIO',durableBytesVerified:false});
     assert.equal(e.outputSourceObservation,null);assert.equal(e.sourceObservation.reachedSerialization,true);return true;
   });
 }finally{t.mock.restoreAll()}
 assert.equal(calls,3);assert.equal(closeCalls,1);
 assert.deepEqual(await readFile(path.join(directory,'stage','play.cgi')),expected);
 assert.equal(await readFile(path.join(directory,'play.cgi'),'utf8'),o.initialPlay);
 await assert.rejects(stat(path.join(directory,'stage','log0.cgi')),{code:'ENOENT'});
 await assert.rejects(stat(path.join(directory,'period-ready')),{code:'ENOENT'});
 await assert.rejects(commitB50PeriodDisk({directory,reviewed:reviews.external}),/incomplete stage/);
 await assert.rejects(stageB50PeriodDisk(args),/prior attempt/);
}));
test('D206 controlled close-only rejection after real writes retains full stage without ready or publication',async t=>fixture(true,async({directory,o,args})=>{
 args.reviews={...args.reviews,backup:await reviewD205Backup()};
 args.dataWriteMaxMoney=1000000000;
 const probe=await open(path.join(directory,'output-probe'),'wx');
 const proto=Object.getPrototypeOf(probe),originalWrite=proto.write;
 await probe.close();await rm(path.join(directory,'output-probe'));
 let calls=0,closeCalls=0,target;
 t.mock.method(proto,'write',async function(...a){
   if(Buffer.isBuffer(a[0])&&a[3]===null){
     if(!target){
       target=this;const originalClose=target.close;
       t.mock.method(target,'close',async function(...a){
         closeCalls++;await originalClose.apply(this,a);
         throw Object.assign(new Error('controlled close rejection'),{code:'EIO'});
       });
     }
     calls++;
   }
   return originalWrite.apply(this,a);
 });
 let acknowledged;
 try{
   await assert.rejects(stageB50PeriodDisk(args),e=>{
     assert.equal(e.cause?.code,'EIO');assert.equal(e.outputCloseCause,undefined);
     acknowledged=e.outputProgress.completedBytes;
     assert.deepEqual(e.outputProgress,{attemptedGroups:14,completedGroups:14,completedBytes:acknowledged,closeAttempted:true,closeCompleted:false,publicationAllowed:false});
     assert.deepEqual(e.outputFault,{phase:'close',acknowledgedBytes:acknowledged,incompleteGroupAcknowledgedBytes:0,writeFailed:false,closeFailed:true,writeErrorCode:null,closeErrorCode:'EIO',durableBytesVerified:false});
     assert.equal(e.outputSourceObservation,null);assert.equal(e.sourceObservation.reachedSerialization,true);return true;
   });
 }finally{t.mock.restoreAll()}
 // Original PRINT of an empty user segment is a group, not a write syscall.
 assert.equal(o.staged.play.split('\n')[7].split(':')[6],'');
 assert.equal(calls,13);assert.equal(closeCalls,1);
 const actual=await readFile(path.join(directory,'stage','play.cgi'));
 assert.equal(actual.length,acknowledged);equalPlay(actual.toString('utf8'),o.staged.play);
 assert.equal(await readFile(path.join(directory,'play.cgi'),'utf8'),o.initialPlay);
 await assert.rejects(stat(path.join(directory,'stage','log0.cgi')),{code:'ENOENT'});
 await assert.rejects(stat(path.join(directory,'period-ready')),{code:'ENOENT'});
 await assert.rejects(commitB50PeriodDisk({directory,reviewed:reviews.external}),/incomplete stage/);
 await assert.rejects(stageB50PeriodDisk(args),/prior attempt/);
}));

const b91Review=reviewDataReadIdentity(sources.readSource);
for(const first of [true,false])test('D207 B91 actual B50 live identity observation and original DataRead reload '+(first?'active':'closed'),()=>fixture(first,async ctx=>{
 const {args,directory,o}=ctx;
 args.reviews={...args.reviews,dataReadIdentity:b91Review};
 const got=await assertStages(ctx);
 const identity=got.initialIdentity;
 assert.equal(identity.ambiguous,false);assert.equal(identity.nextId,o.initialWorld.nextid);
 assert.equal(identity.userCount,1);assert.equal(identity.rows[0].id,o.initialWorld.shops[0].id);
 assert.equal(identity.identityAuthorized,false);assert.equal(identity.allocationAuthorized,false);
 assert.equal(identity.credentialIndexProduced,false);assert.equal(identity.committable,false);
 await commitB50PeriodDisk({directory,reviewed:reviews.external});
 const actual=await readPeriodPlayWithIdentity({directory,reviewed:reviews.play,townReview:reviews.town,identityReview:b91Review});
 assert.deepEqual(actual.world,wire(o.finalPlay));
 const expected=o.reloaded.shops.map(s=>({id:Number(s.id),name:s.name,status:Number(s.status),point:Number(s.point)}));
 assert.deepEqual(actual.identity.rows,expected);
 assert.equal(actual.identity.nextId,o.reloaded.nextid);
 assert.equal(actual.identity.userCount,expected.length);
 assert.deepEqual(actual.identity.idToIndex,Object.fromEntries(expected.map((s,i)=>[s.id,i])));
 assert.deepEqual(actual.identity.nameToIndex,Object.fromEntries(expected.map((s,i)=>[s.name,i])));
 assert.equal(actual.identity.credentialIndexProduced,false);
 assert.equal(actual.identity.committable,false);
}));
test('D207 B91 stale header observed without allocation; B50 admission refuses before any period effects',()=>fixture(true,async({args,directory,o})=>{
 const p=path.join(directory,'play.cgi'),world=wire(o.initialPlay);
 world.nextid=world.shops[0].id;
 const stale=serialize(world);await writeFile(p,stale);
 const actual=await readPeriodPlayWithIdentity({directory,reviewed:reviews.play,townReview:reviews.town,identityReview:b91Review});
 assert.equal(actual.world.nextid,world.nextid);
 assert.equal(actual.identity.nextId,world.nextid+1);
 assert.equal(actual.identity.allocationAuthorized,false);
 assert.equal(await readFile(p,'utf8'),stale);
 for(const review of [b91Review,{}]){
   await assert.rejects(stageB50PeriodDisk({...args,reviews:{...args.reviews,dataReadIdentity:review}}),/DataRead identity/);
   assert.equal(await readFile(p,'utf8'),stale);
   assert.deepEqual(await readdir(path.join(directory,'stage')),[]);
   assert.deepEqual(await readdir(path.join(directory,'common')),['guild_a.pl']);
   assert.equal(Math.floor((await stat(path.join(directory,'lasttime.cgi'))).mtimeMs/1000),o.initialWorld.lasttime);
   await assert.rejects(stat(path.join(directory,'period-attempt')),{code:'ENOENT'});
   await assert.rejects(stat(path.join(directory,'period-ready')),{code:'ENOENT'});
 }
}));
