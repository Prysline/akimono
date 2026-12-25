/** Isolated original-style multi-file commit, not a production lock/transaction. */
import {createHash} from 'node:crypto';
import {realpath,lstat,readdir,writeFile,rename,unlink,mkdir,readFile,open} from 'node:fs/promises';
import {serializeGuildEventLedgers,parseGuildEventLedgers} from './original-r4-guild-files.mjs';
import {setTimeout as sleep} from 'node:timers/promises';
import {reviewStreetCommitFaults,projectStreetCommitFaults} from './b-period-street-commit-faults.mjs';
import {planWorldCommit} from './world-commit-plan.mjs';
import {CORE_LOCK_RETRY,projectCheckedRenameAttempts} from './world-lock-contract.mjs';
import path from 'node:path';
import os from 'node:os';
const pins={write:'203f33b37511e838800a45b84183af98fcf46e4c',guild:'6593aa8a3ae4a1695c2418f12a3776f0053454ac',turn:'b8a4980275f475a952846a8d6072fad45f8dff50'};
const files=['army.cgi','guild.cgi','guildbal.cgi','log0.cgi','play.cgi'];
const reviews=new WeakSet(),streetReviews=new WeakMap();
const fail=m=>{throw new RangeError('R4 external sandbox: '+m)};
export function reviewExternalFiles(sources,{includeReviewedStreetCommit=false}={}){
  if(typeof includeReviewedStreetCommit!=='boolean')fail('explicit street commit opt-in');
  for(const [k,sha] of Object.entries(pins)){const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k)}
  const r=Object.freeze({committable:false});reviews.add(r);
  if(includeReviewedStreetCommit)streetReviews.set(r,reviewStreetCommitFaults({write:sources.write,lock:sources.lock,turn:sources.turn}));
  return r;
}
async function rootFor(reviewed,directory){
  if(!reviews.has(reviewed))fail('source review required');
  const root=await realpath(directory);
  if(path.dirname(root)!==await realpath(os.tmpdir())||!['akimono-r4-external-','akimono-r4-period-disk-'].some(p=>path.basename(root).startsWith(p)))fail('isolated external sandbox required');
  return root;
}
async function exists(p){try{return await lstat(p)}catch(e){if(e.code==='ENOENT')return null;throw e}}
async function stageFor(root){const stage=path.join(root,'stage');await mkdir(stage,{recursive:true});if(!(await lstat(stage)).isDirectory())fail('real stage required');return stage}
export async function stageEventGuildLedger({reviewed,directory,ledgers}){
  const root=await rootFor(reviewed,directory);
  if(await exists(path.join(root,'commit.cgi')))fail('pending commit requires recovery');
  const live=path.join(root,'guildbal.cgi');
  if(!(await lstat(live)).isFile())fail('regular live ledger required');
  const prior=parseGuildEventLedgers(new TextDecoder('utf8',{fatal:true}).decode(await readFile(live)));
  const sorted=o=>JSON.stringify(Object.keys(o).sort());
  if(!ledgers||sorted(prior)!==sorted(ledgers))fail('event ledger membership mismatch');
  for(const [id,row] of Object.entries(prior))for(const k of ['money','in','out','atk','def'])if(ledgers[id]?.[k]!==row[k])fail('event callback may not invent guild money');
  const bytes=serializeGuildEventLedgers(ledgers),stage=await stageFor(root);
  await writeFile(path.join(stage,'guildbal.cgi'),bytes,{flag:'wx'});
  return {bytes,committable:false};
}
export async function commitExternalFiles({reviewed,directory,expectedFiles,abort=false}){
  const root=await rootFor(reviewed,directory),stage=await stageFor(root),marker=path.join(root,'commit.cgi');
  if(typeof abort!=='boolean'||!Array.isArray(expectedFiles)||!expectedFiles.includes('play.cgi')||!expectedFiles.includes('guildbal.cgi')||new Set(expectedFiles).size!==expectedFiles.length||expectedFiles.some(n=>!files.includes(n)))fail('explicit reviewed file set required');
  if(expectedFiles.includes('log0.cgi')&&!path.basename(root).startsWith('akimono-r4-period-disk-'))fail('log stage requires period sandbox');
  const pending=await readdir(stage),m=await exists(marker);
  if(m&&!m.isFile())fail('invalid marker');
  if(pending.some(n=>!expectedFiles.includes(n)))fail('unreviewed staged file');
  for(const n of pending)if(!(await lstat(path.join(stage,n))).isFile())fail('regular staged file required');
  const streetReview=streetReviews.get(reviewed);
  if(streetReview){
    if(!abort&&m)fail('existing commit marker requires explicit recovery');
    if(!abort&&pending.length!==expectedFiles.length)fail('incomplete stage; do not commit');
    return commitReviewedStreet({review:streetReview,root,stage,marker,pending,abort,markerExists:Boolean(m)});
  }
  if(abort&&!m){for(const n of pending)await unlink(path.join(stage,n));return {mode:'discard',committable:false}}
  if(!m&&pending.length!==expectedFiles.length)fail('incomplete stage; do not commit');
  if(!m)await writeFile(marker,'',{flag:'wx'});
  // Explicit order for this test adapter only. Original uses readdir order.
  for(const n of files.filter(n=>pending.includes(n)))await rename(path.join(stage,n),path.join(root,n));
  await unlink(marker);
  return {mode:abort?'recover':'commit',committable:false,worldStateWritten:false};
}

/** Actual B84 readdir order inside the existing isolated executor.
 * Preserve prior effects and marker after failure; never retry a whole period.
 * Exclusive marker creation and fail-closed unchecked unlink are modern guards.
 */
async function commitReviewedStreet({review,root,stage,marker,pending,abort,markerExists}){
  const plan=planWorldCommit({abort,markerExists,stagedFilenames:pending});
  let markerOpenAttempts=null,markerUnlinkResult=null;
  const renameAttempts=[],discardResults=[];
  const observation=()=>projectStreetCommitFaults({review,abort,markerExists,stagedFilenames:pending,markerOpenAttempts,renameAttempts,discardResults,markerUnlinkResult});
  const stop=(message,effect)=>{
    const error=new RangeError('R4 external sandbox: '+message);
    error.sourceObservation=effect;throw error;
  };
  if(plan.createMarker){
    markerOpenAttempts=[];
    for(let i=0;i<CORE_LOCK_RETRY.checkedOpenAttempts;i++){
      let fd;
      try{fd=await open(marker,'wx',0o600)}catch{
        markerOpenAttempts.push(false);
        if(i+1<CORE_LOCK_RETRY.checkedOpenAttempts)await sleep(CORE_LOCK_RETRY.waitAfterFailedOpenMs);
        continue;
      }
      markerOpenAttempts.push(true);await fd.close();break;
    }
    if(!markerOpenAttempts.includes(true))stop('checked marker open failed',observation());
  }
  if(plan.renameFilenames.length){
    for(const name of pending){
      const from=path.join(stage,name),to=path.join(root,name),probes=[];
      for(let i=0;i<CORE_LOCK_RETRY.checkedRenameAttempts;i++){
        try{await rename(from,to)}catch{
          probes.push({renamed:false});await sleep(CORE_LOCK_RETRY.waitAfterFailedRenameMs);continue;
        }
        const sourceExists=Boolean(await exists(from)),destinationExists=Boolean(await exists(to));
        probes.push({renamed:true,sourceExists,destinationExists});
        if(!sourceExists&&destinationExists)break;
      }
      renameAttempts.push({name,probes});
      if(projectCheckedRenameAttempts(probes).mode==='error')stop('checked rename failed; preserve marker and completed prefix',observation());
    }
  }
  if(plan.mode==='discard'){
    for(const name of pending){
      let unlinked=false;try{await unlink(path.join(stage,name));unlinked=true}catch{}
      discardResults.push({name,unlinked});
    }
  }
  if(plan.removeMarkerOnSuccess){
    markerUnlinkResult=false;try{await unlink(marker);markerUnlinkResult=true}catch{}
  }
  const effect=observation();
  if(effect.markerUnlinkResult===false||effect.discardAttempts.some(x=>!x.unlinked))stop('unchecked unlink failed; explicit recovery required',effect);
  return {mode:abort?(markerExists?'recover':'discard'):'commit',committable:false,worldStateWritten:false,sourceObservation:effect};
}
