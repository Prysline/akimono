import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,writeFile,readFile,readdir,lstat,realpath} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {reviewExternalFiles,commitExternalFiles} from '../src/original-r4-external-files-sandbox.mjs';
const read=n=>readFile(new URL('./original-perl/'+n,import.meta.url),'utf8');
const sources={write:await read('write.cgi'),lock:await read('lock.cgi'),guild:await read('pinned-guild.cgi'),turn:await read('inc-turn.cgi')};
const reviewed=reviewExternalFiles(sources,{includeReviewedStreetCommit:true}),expectedFiles=['play.cgi','guildbal.cgi'];
async function fixture(t){
 const directory=await realpath(await mkdtemp(path.join(os.tmpdir(),'akimono-r4-period-disk-')));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const stage=path.join(directory,'stage'),marker=path.join(directory,'commit.cgi');await mkdir(stage);
 for(const n of expectedFiles){await writeFile(path.join(stage,n),'new-'+n);await writeFile(path.join(directory,n),'old-'+n);}
 return {directory,stage,marker,run:(abort=false)=>commitExternalFiles({reviewed,directory,expectedFiles,abort})};
}
test('D202 actual B84 commit follows observed readdir and clears marker',async t=>{
 const {directory,stage,marker,run}=await fixture(t),order=await readdir(stage),got=await run();
 assert.deepEqual(got.sourceObservation.verifiedRenames,order);assert.equal(got.sourceObservation.sourceReturned,true);
 assert.equal(got.sourceObservation.markerUnlinkResult,true);assert.equal(got.committable,false);assert.deepEqual(await readdir(stage),[]);
 await assert.rejects(lstat(marker),{code:'ENOENT'});
 for(const n of order)assert.equal(await readFile(path.join(directory,n),'utf8'),'new-'+n);
});
test('D202 actual late rename failure preserves prefix and marker, explicit recovery moves remaining stage only',async t=>{
 const {directory,stage,marker,run}=await fixture(t),order=await readdir(stage),[first,second]=order;
 await rm(path.join(directory,second));await mkdir(path.join(directory,second));
 await assert.rejects(run(),error=>{
  assert.deepEqual(error.sourceObservation.verifiedRenames,[first]);
  assert.deepEqual(error.sourceObservation.failure,{phase:'rename',name:second,effectUncertain:true});
  assert.equal(error.sourceObservation.markerCleanupReached,false);return true;
 });
 assert.equal(await readFile(path.join(directory,first),'utf8'),'new-'+first);
 assert.deepEqual(await readdir(stage),[second]);assert.equal((await lstat(marker)).isFile(),true);
 await rm(path.join(directory,second),{recursive:true});
 const got=await run(true);assert.deepEqual(got.sourceObservation.verifiedRenames,[second]);assert.equal(got.mode,'recover');
 assert.equal(await readFile(path.join(directory,second),'utf8'),'new-'+second);await assert.rejects(lstat(marker),{code:'ENOENT'});
});
test('D202 actual abort with no marker discards stage, retains live bytes',async t=>{
 const {directory,stage,run}=await fixture(t),order=await readdir(stage),got=await run(true);
 assert.deepEqual(got.sourceObservation.discardAttempts,order.map(name=>({name,unlinked:true})));
 assert.deepEqual(await readdir(stage),[]);for(const n of order)assert.equal(await readFile(path.join(directory,n),'utf8'),'old-'+n);
});
test('D202 exact review and marker-only explicit recovery preserve current safety boundary',async t=>{
 assert.throws(()=>reviewExternalFiles({...sources,lock:sources.lock+'\n'},{includeReviewedStreetCommit:true}),/source drift/);
 const {stage,marker,run}=await fixture(t);for(const n of expectedFiles)await rm(path.join(stage,n));await writeFile(marker,'');
 await assert.rejects(run(),/explicit recovery/);
 const got=await run(true);assert.deepEqual(got.sourceObservation.verifiedRenames,[]);assert.equal(got.sourceObservation.markerUnlinkResult,true);await assert.rejects(lstat(marker),{code:'ENOENT'});
});
