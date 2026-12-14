import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {projectIndependentSourceFileWrite,R4_INDEPENDENT_DISK} from '../src/original-r4-independent-world-disk.mjs';

test('D112 original registration file order: NOW_TIME backup/log gates, DTlasttime mtime and actual native commit',()=>{
 const source=p=>readFileSync(new URL(p,import.meta.url));
 const pin=(p,expected)=>{const b=source(p);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),expected);};
 pin('./original-perl/lock.cgi','84382170f1b7f70348c4e2a91bf30b1d1043b964');
 pin('./original-perl/write.cgi','203f33b37511e838800a45b84183af98fcf46e4c');
 pin('./original-perl/new.cgi','9f0a590a6f1d4e93d2534056a0dc96c4d5c80ba7');
 pin('./original-perl/pinned-log.cgi','0f9143c49d1552233f27754e3937e1cdc2740f0a');
 pin('./original-perl/inc-func.cgi','e7a8add7b0291901e71fe797783b664dff1568a0');
 pin('./original-perl/core-detail.cgi','9a83d26fb29edee4032958f1e6de837a250f3384');
 pin('../../_config.cgi','87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0');
 const probe=fileURLToPath(new URL('./original-perl/original-r4-registration-file-order-probe.pl',import.meta.url));
 const {cases}=JSON.parse(execFileSync('perl',[probe],{encoding:'utf8',maxBuffer:2*1024*1024}));
 assert.equal(cases.length,4);
 for(const c of cases){
  const old={source:R4_INDEPENDENT_DISK,...c.before};
  const original=structuredClone(old);
  const args={old,play:c.after.live['play.cgi'].bytes,observedAtSeconds:c.observedAtSeconds,
   lasttimeSeconds:c.lasttimeSeconds,crossings:0,logRows:c.logRows,commandKind:'register-owner'};
  const got=projectIndependentSourceFileWrite(args);
  assert.deepEqual(projectIndependentSourceFileWrite({...args,commandKind:'discard-item'}),got,'item-t RenewLog before DataWrite, including rotated backup');
  assert.deepEqual(projectIndependentSourceFileWrite({...args,commandKind:'market-buy'}),got,'buy-s RenewLog before DataWrite, including rotated backup');
  const rotate=c.logAge>129600,copy=c.backupAge>3600;
  assert.equal(c.logRows[0],c.observedAtSeconds+'\t1\t0\tnew shop announcement\n');
  assert.equal(got.live['lasttime.cgi'].mtime,c.lasttimeSeconds);
  assert.equal(c.after.live['lasttime.cgi'].mtime,c.lasttimeSeconds);
  assert.equal(got.live['play.cgi'].mtime,c.observedAtSeconds);
  assert.equal(got.live['log0.cgi'].mtime,c.observedAtSeconds);
  assert.equal(c.observedAtSeconds-c.lasttimeSeconds,7200);
  for(const area of ['live','backup'])for(const [name,entry] of Object.entries(got[area])){
   const native=c.after[area][name];
   assert.equal(entry.bytes,native.bytes,area+'/'+name+' exact native bytes');
   // OS-generated mtime is the physical write time in this controlled
   // probe, not the simulated NOW_TIME. The deterministic journal maps
   // only those newly written file mtimes to the observed request instant.
   const newlyWritten=area==='backup'?copy:['play.cgi','log0.cgi'].includes(name);
   if(newlyWritten){
    assert.ok(native.mtime>=c.wallStart&&native.mtime<=c.wallEnd,area+'/'+name+' actual write mtime');
    assert.equal(entry.mtime,c.observedAtSeconds);
   }else assert.equal(entry.mtime,native.mtime,area+'/'+name+' preserved or explicit native mtime');
  }
  if(rotate){
   assert.deepEqual(got.live['log1.cgi'],old.live['log0.cgi']);
   assert.deepEqual(got.live['log2.cgi'],old.live['log1.cgi']);
   assert.equal(got.live['log0.cgi'].bytes,c.logRows.join(''));
  }else assert.equal(got.live['log0.cgi'].bytes,c.logRows.join('')+old.live['log0.cgi'].bytes);
  if(copy){
   assert.equal(got.backup['play.cgi'].bytes,old.live['play.cgi'].bytes);
   assert.equal(got.backup['log0.cgi'].bytes,rotate?'':old.live['log0.cgi'].bytes);
   assert.equal(got.backup['log1.cgi'].bytes,rotate?old.live['log0.cgi'].bytes:old.live['log1.cgi'].bytes);
  }else assert.deepEqual(got.backup,old.backup);
  assert.deepEqual(got.generations,old.generations);
  assert.deepEqual(old,original);
  assert.throws(()=>projectIndependentSourceFileWrite({...args,lasttimeSeconds:c.observedAtSeconds+1}),/source file write clock/);
  assert.throws(()=>projectIndependentSourceFileWrite({...args,crossings:1}),/source file write clock/);
  const missing=structuredClone(old);delete missing.live['log0.cgi'];
  assert.throws(()=>projectIndependentSourceFileWrite({...args,old:missing}),/prior file set/);
  const missingBackup=structuredClone(old);delete missingBackup.backup['guildbal.cgi'];
  assert.throws(()=>projectIndependentSourceFileWrite({...args,old:missingBackup}),/prior file set/);
  const future=structuredClone(old);future.live['play.cgi'].mtime=c.observedAtSeconds+1;
  assert.throws(()=>projectIndependentSourceFileWrite({...args,old:future}),/prior file clock/);
  assert.throws(()=>projectIndependentSourceFileWrite({...args,lasttimeSeconds:old.live['lasttime.cgi'].mtime-1}),/clock regression/);
 }
});
