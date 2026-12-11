/** B85 frozen DataWrite prelude observation, never an IO executor or authority.
 * B15's conservative write gate is separate and MUST remain in force.
 */
import {createHash} from 'node:crypto';
import {BACKUP_SOURCE_NAMES,CORE_BACKUP_INTERVAL_SECONDS} from './world-backup-preflight.mjs';
import {projectCheckedOpenAttempts} from './world-lock-contract.mjs';
const pins={write:'203f33b37511e838800a45b84183af98fcf46e4c',lock:'84382170f1b7f70348c4e2a91bf30b1d1043b964',config:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'};
const reviews=new WeakSet();
const fail=m=>{throw new RangeError('DataWrite prelude observation: '+m)};
export function reviewDataWritePrelude(sources){
  if(!sources||Object.keys(sources).length!==3)fail('exact source review required');
  for(const [k,sha] of Object.entries(pins)){
    const s=sources[k];
    if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
  }
  const review=Object.freeze({committable:false});reviews.add(review);return review;
}
const safe=n=>Number.isSafeInteger(n)&&n>=0;
/** All values are explicit observations; null mtime means confirmed missing,
 * not unknown. No lock proof or successful backup copy is inferred from
 * the original returning. A failed utime does not prevent original staging.
 */
export function projectDataWritePrelude({review,lockState,nowSeconds,backupMtimeSeconds,backupReturned=null,clockTouched=null,stageOpenAttempts=null}={}){
  if(!reviews.has(review))fail('source review required');
  if(!['empty','present','missing'].includes(lockState)||!safe(nowSeconds))fail('definite lock observation and source time required');
  const result={committable:false,worldStateWritten:false,atomic:false,lockOwnershipVerified:false,backupCopiesVerified:false,
    lockCheckPassed:lockState!=='missing',backupRequested:false,backupFiles:[],backupReturned:null,clockTouchAttempted:false,clockTouched:null,
    stageOpenAttempted:false,stageOpened:false,stageTruncatesFile:false,reachedSerialization:false,stop:null};
  if(lockState==='missing'){
    if(backupMtimeSeconds!==undefined||backupReturned!==null||clockTouched!==null||stageOpenAttempts!==null)fail('observations after lock rejection');
    return {...result,stop:'lock-check'};
  }
  if(backupMtimeSeconds!==null&&!safe(backupMtimeSeconds))fail('definite backup mtime or confirmed absence required');
  // Source stat missing is numerically zero. B15's missing/future safe gate
  // intentionally differs: do not reuse this observation as write admission.
  const backupRequested=(backupMtimeSeconds??0)<nowSeconds-CORE_BACKUP_INTERVAL_SECONDS;
  result.backupRequested=backupRequested;
  if(backupRequested){
    if(typeof backupReturned!=='boolean')fail('backup return observation required');
    result.backupFiles=[...BACKUP_SOURCE_NAMES];result.backupReturned=backupReturned;
    if(!backupReturned){
      if(clockTouched!==null||stageOpenAttempts!==null)fail('observations after interrupted backup');
      return {...result,stop:'backup-interrupted'};
    }
  }else if(backupReturned!==null)fail('unexpected backup observation');
  if(typeof clockTouched!=='boolean')fail('actual utime result required');
  result.clockTouchAttempted=true;result.clockTouched=clockTouched;
  const open=projectCheckedOpenAttempts(stageOpenAttempts);
  result.stageOpenAttempted=true;result.stageOpened=open.mode==='success';result.stageTruncatesFile=result.stageOpened;
  result.reachedSerialization=result.stageOpened;result.stop=result.stageOpened?null:'stage-open';
  return result;
}
