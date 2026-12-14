import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createPhysicalDragonBalanceReader} from '../src/r4-physical-dragon-balance.mjs';
const root=new URL('./original-perl/',import.meta.url),read=p=>fs.readFileSync(new URL(p,root),'utf8');
const sources={periodSource:read('period.cgi'),turnSource:read('inc-turn.cgi'),funcSource:read('inc-func.cgi'),configSource:read('../../../_config.cgi')};
const worldId='11111111-1111-4111-8111-111111111111',operatingStreetId='street-a',refusal=/DRAGON_PAYOUT_OBSERVATION_UNAVAILABLE/;
const row={operatingStreetId,worldId,ruleModuleId:'standard-street',settingsVersionId:'standard-street-source-v1',state:'active',lifecycleRevision:1};
function fixture(t){
 const p=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'d199-payout-')));
 t.after(()=>fs.rmSync(p,{recursive:true,force:true}));
 const commonDirectory=path.join(p,'common'),sourceConfigurationFile=path.join(p,'source.json');
 fs.mkdirSync(commonDirectory,{mode:0o700});
 const original=JSON.stringify({version:1,bindings:[{operatingStreetId,worldId,scriptName:'/game/old_a/main.cgi'}],otherDirs:[{operatingStreetId,otherDir:['old_a']}]});
 fs.writeFileSync(sourceConfigurationFile,original,{mode:0o600});
 const file=path.join(commonDirectory,'drapay-old_a.cgi'),other=path.join(commonDirectory,'drapay-old_b.cgi');
 const ctx={periodScope:{worldId,streetId:'stan',revision:9,generation:4,periodBoundarySeconds:129600,observedAtSeconds:129605},
 commonScope:{namespace:'common',version:7,sourceStreetCode:'old_a'},sortedShops:[{id:2,money:1000,dragon:0,drmoney:0,saletoday:0,paytoday:0},{id:1,money:2000,dragon:250,drmoney:0,saletoday:0,paytoday:0}]};
 let calls=0,hook=null;
 const options={commonDirectory,sourceConfigurationFile,operatingStreetId,readActiveStreet:()=>({...row}),readPeriodContext(){calls++;hook?.(calls);return ctx;},sources};
 const open=overrides=>createPhysicalDragonBalanceReader({...options,...overrides});
 const write=(s,p=file)=>{fs.writeFileSync(p,s,{mode:0o600});fs.utimesSync(p,129599,129599);};
 return {commonDirectory,sourceConfigurationFile,original,file,other,ctx,open,write,hook:f=>{calls=0;hook=f;}};
}
test('D199 physical scoped bytes and mtime reach B80, no unlink or ledger write',t=>{
 const f=fixture(t);f.write('1\t100\n2\t-300\n99\t200\n');f.write('1\t999\n',f.other);
 const before=structuredClone(f.ctx),got=f.open().read();
 assert.deepEqual(got.shopDragonChanges,[{id:2,before:0,after:-300},{id:1,before:250,after:350}]);
 assert.deepEqual(got.expectedCommon.files,{'drapay-old_a':{status:'present',bytes:'1\t100\n2\t-300\n99\t200\n',mtime:129599}});
 assert.deepEqual(got.operations,[{kind:'unlink-live-attempt',file:'drapay-old_a',sourceIgnoresReturn:true}]);
 assert.deepEqual(f.ctx,before);assert.equal(got.committable,false);assert.equal(got.dataWrite,false);
 assert.equal(fs.readFileSync(f.file,'utf8'),'1\t100\n2\t-300\n99\t200\n');assert.equal(fs.readFileSync(f.other,'utf8'),'1\t999\n');
});
test('D199 definite absence differs from empty physical file and ignores another street',t=>{
 const f=fixture(t);f.write('1\t999\n',f.other);
 const reader=f.open(),a=reader.read();assert.deepEqual(a.expectedCommon.files,{'drapay-old_a':{status:'absent'}});assert.deepEqual(a.operations,[]);
 f.write('');const b=reader.read();assert.equal(b.expectedCommon.files['drapay-old_a'].status,'present');assert.equal(b.operations.length,1);assert.equal(fs.existsSync(f.file),true);
});
test('D199 malformed unsafe and linked files refuse instead of fabricating absence',t=>{
 const f=fixture(t),reader=f.open();
 f.write('1\tbad\n');assert.throws(()=>reader.read(),/original DragonBalance/);
 f.write(Buffer.from([0xff]));assert.throws(()=>reader.read(),refusal);
 fs.unlinkSync(f.file);f.write('1\t10\n',f.other);fs.symlinkSync(f.other,f.file);assert.throws(()=>reader.read(),refusal);
 fs.unlinkSync(f.file);fs.linkSync(f.other,f.file);assert.throws(()=>reader.read(),refusal);
 fs.unlinkSync(f.file);f.write('1\t10\n');fs.chmodSync(f.file,0o644);
 if(process.platform!=='win32')assert.throws(()=>reader.read(),refusal);
});
test('D199 observes file and scope drift, no unlink or retry',t=>{
 const f=fixture(t);f.write('1\t10\n');const reader=f.open();
 f.hook(n=>{if(n===2)f.write('1\t20\n')});assert.throws(()=>reader.read(),refusal);assert.equal(fs.readFileSync(f.file,'utf8'),'1\t20\n');
 f.hook(n=>{if(n===2)f.ctx.commonScope.version++});assert.throws(()=>reader.read(),refusal);
 f.hook(null);f.ctx.periodScope.worldId='other';assert.throws(()=>reader.read(),refusal);
 f.ctx.periodScope.worldId=worldId;f.ctx.commonScope.sourceStreetCode='old_b';assert.throws(()=>reader.read(),refusal);
});
test('D199 observed config or root replacement fences old instance, exact source pins',t=>{
 const f=fixture(t),reader=f.open();
 f.hook(n=>{if(n===2){const cfg=JSON.parse(f.original);cfg.bindings[0].scriptName='/game/old_b/main.cgi';fs.writeFileSync(f.sourceConfigurationFile,JSON.stringify(cfg));}});
 assert.throws(()=>reader.read(),refusal);fs.writeFileSync(f.sourceConfigurationFile,f.original);f.hook(null);assert.throws(()=>reader.read(),refusal);
 const next=f.open();assert.equal(next.read().ok,true);
 fs.renameSync(f.commonDirectory,f.commonDirectory+'-old');fs.mkdirSync(f.commonDirectory,{mode:0o700});assert.throws(()=>next.read(),refusal);
 assert.throws(()=>f.open({sources:{...sources,configSource:sources.configSource+'\n'}}),refusal);
});
