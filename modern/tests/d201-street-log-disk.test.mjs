import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,writeFile,readFile,utimes,lstat,symlink,realpath} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {reviewPeriodLog,renewPeriodLogDisk} from '../src/original-r4-period-log-disk.mjs';
import {reviewStreetLogRenewal,projectStreetLogRenewal} from '../src/b-period-street-log-renewal.mjs';
const root=new URL('./original-perl/',import.meta.url),read=p=>readFile(new URL(p,root),'utf8');
const sources={log:await read('pinned-log.cgi'),period:await read('period.cgi'),dsl:await read('../../../custom/inc-item-data.cgi'),config:await read('../../../_config.cgi'),dragonLog:await read('pinned-drlog.cgi'),turn:await read('inc-turn.cgi'),lock:await read('lock.cgi')};
const reviewed=reviewPeriodLog(sources,{includeReviewedStreetRenewal:true});
const sourceReview=reviewStreetLogRenewal({log:sources.log,dragonLog:sources.dragonLog,turn:sources.turn});
const nowSeconds=1000000,expireSeconds=129600,rows=['1000000\t0\t1\t龍族收支 $1,000\n','1000000\t2\t0\t公告\n'];
const file=(text,mtime=nowSeconds-1)=>({text,mtime});
const base=()=>({log0:file('live\n'),log1:file('previous\n',nowSeconds-expireSeconds),log2:file('oldest\n',nowSeconds-200000)});
async function fixture(t,live,stageText,fn){
 const directory=await realpath(await mkdtemp(path.join(os.tmpdir(),'akimono-r4-period-disk-')));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const stage=path.join(directory,'stage');await mkdir(stage);
 for(const [k,v] of Object.entries(live))if(v!==null){const p=path.join(directory,k+'.cgi');await writeFile(p,v.text);await utimes(p,v.mtime,v.mtime);}
 const staged=path.join(stage,'log0.cgi');if(stageText!==null)await writeFile(staged,stageText);
 const observe=async p=>{try{const s=await lstat(p);return {text:await readFile(p,'utf8'),mtime:Math.floor(s.mtimeMs/1000)}}catch(e){if(e.code==='ENOENT')return null;throw e}};
 const actual=async()=>Object.fromEntries(await Promise.all(Object.keys(live).map(async k=>[k,await observe(path.join(directory,k+'.cgi'))])));
 const run=(q=rows)=>renewPeriodLogDisk({reviewed,directory,rows:q,nowSeconds});
 const compare=async(q=rows)=>{
  const expected=projectStreetLogRenewal({review:sourceReview,now:nowSeconds,expireSeconds,live,stagedText:stageText,queue:q});
  const got=await run(q);
  assert.deepEqual(await actual(),expected.live);
  assert.equal((await observe(staged))?.text??null,expected.stagedText);
  for(const k of ['queue','rotated','operations'])assert.deepEqual(got[k],expected[k]);
  assert.equal(got.bytes,expected.stagedText);assert.equal(got.committable,false);assert.equal(got.atomic,false);
  assert.equal(got.observations.every(x=>x.checked.mode==='success'),true);
  return got;
 };
 await fn({directory,stage,staged,run,compare,actual});
}
test('D201 physical equality threshold and existing staged text take source precedence',async t=>{
 for(const staged of [null,'staged\nlast',''])await fixture(t,base(),staged,async({compare})=>{
  const got=await compare();assert.equal(got.rotated,false);assert.equal(got.bytes,rows.join('')+(staged??'live\n'));
 });
});
test('D201 physical conditional rotation includes missing files and ignores old staged bytes',async t=>{
 for(const missing of [null,'log0','log1','log2','all']){
  const live=base();live.log1.mtime--;if(missing==='all')for(const k of Object.keys(live))live[k]=null;else if(missing)live[missing]=null;
  await fixture(t,live,'old stage\n',async({compare})=>{const got=await compare();assert.equal(got.rotated,true);assert.equal(got.bytes,rows.join(''));});
 }
});
test('D201 empty queue preserves live and existing stage, absent selected log remains absent',async t=>{
 const live=base();live.log1.mtime--;
 await fixture(t,live,'existing\n',async({compare})=>assert.deepEqual((await compare([])).operations,[]));
 const absent=base();absent.log0=null;
 await fixture(t,absent,null,async({compare})=>assert.equal((await compare()).bytes,rows.join('')));
});
test('D201 source review and unsafe stage or pending commit fail before live effects',async t=>{
 assert.throws(()=>reviewPeriodLog({...sources,lock:sources.lock+'\n'},{includeReviewedStreetRenewal:true}),/source drift/);
 const live=base();live.log1.mtime--;
 await fixture(t,live,null,async({directory,staged,run,actual})=>{
  await symlink(path.join(directory,'log0.cgi'),staged);
  await assert.rejects(run(),/regular unlinked log/);assert.deepEqual(await actual(),live);
  await rm(staged);await writeFile(path.join(directory,'commit.cgi'),'');
  await assert.rejects(run(),/pending log or commit/);assert.deepEqual(await actual(),live);
 });
});
