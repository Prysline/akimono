/** Actual isolated period rotation + DataFilesBackup. Never a WorldState commit. */
import {createHash} from 'node:crypto';
import {readFile,writeFile,realpath,lstat,readdir,mkdir,rename,unlink,utimes,open} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';
import {reviewDataWritePrelude,projectDataWritePrelude} from './b-period-data-write-prelude.mjs';
import {CORE_LOCK_RETRY} from './world-lock-contract.mjs';
import {serializePeriodPlay} from './original-r4-period-play-file.mjs';
import {reviewDataWriteRows,projectDataWriteRows} from './b-period-data-write-rows.mjs';
import {reviewDataWriteOutput,projectDataWriteOutput} from './b-period-data-write-output.mjs';
import {calculateSourceShopPoint} from './original-period-solo-sort.mjs';
import path from 'node:path';
import os from 'node:os';
const pins={period:'6183e88e9dd69a16606a1064c8084e9a1411dbd5',write:'203f33b37511e838800a45b84183af98fcf46e4c',config:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'};
const files=Object.freeze(['log0.cgi','log1.cgi','log2.cgi','guildbal.cgi','play.cgi']);
const reviews=new WeakSet(),dataWriteReviews=new WeakMap(),dataWriteRowReviews=new WeakMap(),dataWriteOutputReviews=new WeakMap();
const fail=m=>{throw new RangeError('R4 backup disk: '+m)};
export function reviewBackupDisk(sources,{includeReviewedDataWrite=false,includeReviewedDataWriteRows=false,includeReviewedDataWriteOutput=false}={}){
  if(typeof includeReviewedDataWriteOutput!=='boolean'||includeReviewedDataWriteOutput&&!includeReviewedDataWriteRows)fail('explicit DataWrite output review requires row review');
  if(typeof includeReviewedDataWriteRows!=='boolean'||includeReviewedDataWriteRows&&!includeReviewedDataWrite)fail('explicit DataWrite row review requires prelude review');
  if(typeof includeReviewedDataWrite!=='boolean')fail('explicit DataWrite opt-in required');
  for(const [k,sha] of Object.entries(pins)){
    const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
  }
  const r=Object.freeze({committable:false});reviews.add(r);
  if(includeReviewedDataWrite)dataWriteReviews.set(r,reviewDataWritePrelude({write:sources.write,lock:sources.lock,config:sources.config}));
  if(includeReviewedDataWriteRows)dataWriteRowReviews.set(r,reviewDataWriteRows({write:sources.write,detail:sources.detail,read:sources.read}));
  if(includeReviewedDataWriteOutput)dataWriteOutputReviews.set(r,reviewDataWriteOutput({write:sources.write,turn:sources.turn}));
  return r;
}
async function rootFor(reviewed,directory){
  if(!reviews.has(reviewed))fail('source review required');
  const root=await realpath(directory);
  if(path.dirname(root)!==await realpath(os.tmpdir())||!path.basename(root).startsWith('akimono-r4-period-disk-'))fail('isolated sandbox required');
  return root;
}
async function existing(p){try{return await lstat(p)}catch(e){if(e.code==='ENOENT')return null;throw e}}
async function regular(p){const s=await lstat(p);if(!s.isFile())fail('regular file required '+path.basename(p));return s}
async function directory(p){if(!(await lstat(p)).isDirectory())fail('real directory required '+path.basename(p));}
async function liveBytes(root){
  const data={};
  for(const n of files){
    const p=path.join(root,n);await regular(p);
    const b=await readFile(p);new TextDecoder('utf-8',{fatal:true}).decode(b);data[n]=b;
  }
  return data;
}
async function checkDestination(dir){
  await directory(dir);
  for(const n of await readdir(dir)){
    if(!files.includes(n))fail('unreviewed backup entry '+n);
    await regular(path.join(dir,n));
  }
}
async function copyBytes(dir,data){
  for(const n of files)await writeFile(path.join(dir,n),data[n]);
}
function timestamp(n){if(!Number.isSafeInteger(n)||n<1)fail('explicit timestamp required');}
async function noMarker(root){if(await existing(path.join(root,'commit.cgi')))fail('pending commit requires recovery')}
export async function rotatePeriodBackupDisk({reviewed,directory:dir,nowSeconds}){
  timestamp(nowSeconds);
  const root=await rootFor(reviewed,dir);await noMarker(root);
  const data=await liveBytes(root);
  const base=path.join(root,'backup'),work=base+'_work',session=path.join(root,'session');
  if(await existing(work))fail('unfinished rotation requires manual recovery');
  for(const n of [1,2,3]){if(await existing(base+n))await checkDestination(base+n);}
  await directory(session);
  const expired=[];
  for(const n of await readdir(session)){
    const s=await regular(path.join(session,n));
    if(/^.+\.cgi$/.test(n)&&Math.floor(s.mtimeMs/1000)<nowSeconds-604800)expired.push(n);
  }
  // Missing generations are mkdir'd in the same source order. A rotation
  // is not atomic: after an OS error, stop and preserve evidence, not retry.
  if(!await existing(base+3))await mkdir(base+3);
  await rename(base+3,work);
  for(const n of [2,1]){
    if(!await existing(base+n))await mkdir(base+n);
    await rename(base+n,base+(n+1));
  }
  await rename(work,base+1);
  await copyBytes(base+1,data);
  for(const n of expired)await unlink(path.join(session,n));
  return {deletedSessions:expired,cutoffSeconds:nowSeconds-604800,committable:false};
}
/** DataWrite prelude: backup only when strictly older, then touch lasttime.
 * Read/validate all sources before copying so corrupt/missing input fails
 * closed rather than mimicking the original unchecked open/print.
 */
export async function dataWriteBackupDisk({reviewed,directory:dir,nowSeconds,lasttime}){
  timestamp(nowSeconds);timestamp(lasttime);
  const root=await rootFor(reviewed,dir);await noMarker(root);
  const backup=path.join(root,'backup'),clock=path.join(root,'lasttime.cgi');
  await checkDestination(backup);await regular(clock);
  const old=await regular(path.join(backup,'play.cgi'));
  const copied=Math.floor(old.mtimeMs/1000)<nowSeconds-3600;
  if(copied)await copyBytes(backup,await liveBytes(root));
  await utimes(clock,lasttime,lasttime);
  return {copied,committable:false};
}

/** Explicit source-fixture opt-in only. Empty original LOCKED is not proof
 * of modern lock ownership; the B15 production safety gate is unchanged.
 */
export function hasReviewedDataWritePrelude(reviewed){return dataWriteReviews.has(reviewed)}
/** Validate the explicit fixture cap before any B50 period effects. */
export function assertReviewedDataWriteRowCap(reviewed,maxMoney){
  if(dataWriteRowReviews.has(reviewed)){
    if(maxMoney!==1000000000)fail('explicit B50 DataWrite row fixture cap and zero/one active shop required');
  }else if(maxMoney!==undefined)fail('DataWrite row source review required for cap');
}
async function safeRegular(p){
  const s=await regular(p);
  if(s.nlink!==1||await realpath(p)!==p)fail('regular unlinked DataWrite file required '+path.basename(p));
  return s;
}
/** Split only already validated canonical B50 wire into frozen DataWrite
 * PRINT groups. This is not a second codec or a caller-supplied sink.
 */
function reviewedOutputGroups(bytes,ids){
  const lines=bytes.slice(0,-1).split('\n');
  if(!bytes.endsWith('\n')||lines.length!==6+2*ids.length||lines[5]!=='//')fail('DataWrite output layout');
  const groups=[lines[0]+'\n'+lines[1]+'\n',...lines.slice(2,6).map(x=>x+'\n')];
  for(let i=0;i<ids.length;i++){
    const segments=lines[7+2*i].split(':');
    if(segments.length!==7)fail('DataWrite output row layout');
    groups.push(lines[6+2*i]+'\n',...segments.map((x,j)=>x+(j<6?':':'')),'\n');
  }
  if(groups.join('')!==bytes)fail('DataWrite output wire mismatch');
  return groups.map(x=>Buffer.from(x,'utf8'));
}
/** Real sequential writes on the already opened exclusive stage file.
 * A Node exception is NOT a normally returning false Perl PRINT/CLOSE.
 * Preserve completed prefix, attempt close once, never invent unobserved
 * results or a source continuation. Modern safe stage stops on exception.
 */
async function writeReviewedOutput(fd,groups,review,ids){
  const p={attemptedGroups:0,completedGroups:0,completedBytes:0,closeAttempted:false,closeCompleted:false,publicationAllowed:false};
  let writeFailed=false,closeFailed=false,writeFailure,closeFailure,acknowledgedBytes=0;
  try{
    for(const group of groups){
      p.attemptedGroups++;
      let offset=0;
      while(offset<group.length){
        const {bytesWritten}=await fd.write(group,offset,group.length-offset,null);
        if(!Number.isSafeInteger(bytesWritten)||bytesWritten<=0||bytesWritten>group.length-offset)fail('invalid DataWrite write progress');
        offset+=bytesWritten;
        acknowledgedBytes+=bytesWritten;
      }
      p.completedGroups++;p.completedBytes+=group.length;
    }
  }catch(e){writeFailed=true;writeFailure=e}
  p.closeAttempted=true;
  try{await fd.close();p.closeCompleted=true}catch(e){closeFailed=true;closeFailure=e}
  const physicalOutput=Object.freeze({...p});
  if(writeFailed||closeFailed){
    const error=new RangeError('R4 backup disk: DataWrite output interrupted; preserve stage and prior effects',{cause:writeFailed?writeFailure:closeFailure});
    error.outputProgress=physicalOutput;
    // Positive syscall returns are a lower bound, not a durable size or
    // knowledge of bytes possibly written by a rejected syscall. Preserve
    // the distinction between complete PRINT groups and a short group.
    error.outputFault=Object.freeze({
      phase:writeFailed?'write':'close',
      acknowledgedBytes,
      incompleteGroupAcknowledgedBytes:acknowledgedBytes-p.completedBytes,
      writeFailed,closeFailed,
      writeErrorCode:typeof writeFailure?.code==='string'?writeFailure.code:null,
      closeErrorCode:typeof closeFailure?.code==='string'?closeFailure.code:null,
      durableBytesVerified:false,
    });
    // Never lose a second close failure behind the original write failure.
    if(writeFailed&&closeFailed)error.outputCloseCause=closeFailure;
    error.outputSourceObservation=null;throw error;
  }
  // Successful completed Node groups can be projected as normally returning
  // true calls in the source model, not as an actual Perl execution or fsync.
  const outputProjection=projectDataWriteOutput({review,sortedActiveIds:ids,headerPrintResults:Array(5).fill(true),rowPrintResults:ids.map(id=>({id,results:Array(9).fill(true)})),closeResult:true});
  return {physicalOutput,outputProjection};
}
/** Actual DataWrite backup -> clock -> checked stage open -> write in the
 * existing isolated period executor. Prevalidate the wire and all inputs;
 * never emulate unchecked corrupt backup copies or overwrite existing stage.
 * Source observations do not assert atomicity, lock proof, or publication.
 */
export async function stageReviewedDataWriteDisk({reviewed,directory:dir,nowSeconds,world,playReview,townReview,maxMoney}){
  const review=dataWriteReviews.get(reviewed);
  if(!review)fail('reviewed DataWrite source opt-in required');
  timestamp(nowSeconds);timestamp(world?.lasttime);
  // B86 is opt-in for the existing zero/one active B50 fixture only.
  // The fixture cap must be explicit and equal to the existing reviewed
  // wire ceiling; no new cap/clock policy or multiplayer authority.
  assertReviewedDataWriteRowCap(reviewed,maxMoney);
  const rowReview=dataWriteRowReviews.get(reviewed);
  let rowProjection=null,stagedWorld=world;
  if(rowReview){
    if(!Array.isArray(world.shops)||world.shops.length>1)fail('explicit B50 DataWrite row fixture cap and zero/one active shop required');
    const sortedRows=world.shops.map(shop=>({
      ...shop,point:calculateSourceShopPoint(shop),
    }));
    rowProjection=projectDataWriteRows({review:rowReview,sortedRows,nowSeconds,maxMoney});
    stagedWorld={...world,shops:world.shops.map((shop,i)=>({
      ...shop,point:rowProjection.rows[i].point,money:rowProjection.rows[i].money,foundation:rowProjection.rows[i].foundation,
    }))};
  }
  // Validate the projected wire BEFORE any external effects, preserving D203
  // safety. This does not model partial header/row writes on serialization fault.
  const bytes=serializePeriodPlay({reviewed:playReview,townReview,world:stagedWorld});
  const outputReview=dataWriteOutputReviews.get(reviewed);
  const outputIds=rowProjection?.rows.map(r=>r.id);
  const outputGroups=outputReview?reviewedOutputGroups(bytes,outputIds):null;
  const root=await rootFor(reviewed,dir);await noMarker(root);
  const backup=path.join(root,'backup'),clock=path.join(root,'lasttime.cgi'),stage=path.join(root,'stage');
  await directory(stage);await checkDestination(backup);await safeRegular(clock);
  for(const n of await readdir(backup))await safeRegular(path.join(backup,n));
  const old=await safeRegular(path.join(backup,'play.cgi'));
  const backupMtimeSeconds=Math.floor(old.mtimeMs/1000);
  const copied=backupMtimeSeconds<nowSeconds-3600;
  const state={review,lockState:'empty',nowSeconds,backupMtimeSeconds};
  let backupReturned=null,clockTouched=null,stageOpenAttempts=null;
  const observe=()=>projectDataWritePrelude({...state,backupReturned,clockTouched,stageOpenAttempts});
  const stop=(message,cause)=>{
    const error=new RangeError('R4 backup disk: '+message,{cause});
    error.sourceObservation=observe();throw error;
  };
  if(copied){
    // Preserve the existing fail-closed preflight before any backup write.
    for(const n of files)await safeRegular(path.join(root,n));
    const data=await liveBytes(root);
    try{await copyBytes(backup,data);backupReturned=true}catch(e){backupReturned=false;stop('DataWrite backup interrupted',e)}
    // Modern readback is separate from source return evidence.
    for(const n of files){
      await safeRegular(path.join(backup,n));
      if(!(await readFile(path.join(backup,n))).equals(data[n]))fail('DataWrite backup readback mismatch '+n);
    }
  }
  try{await utimes(clock,world.lasttime,world.lasttime);clockTouched=true}catch{clockTouched=false}
  stageOpenAttempts=[];
  let fd=null;
  for(let i=0;i<CORE_LOCK_RETRY.checkedOpenAttempts;i++){
    try{fd=await open(path.join(stage,'play.cgi'),'wx',0o600)}catch{
      stageOpenAttempts.push(false);
      if(i+1<CORE_LOCK_RETRY.checkedOpenAttempts)await sleep(CORE_LOCK_RETRY.waitAfterFailedOpenMs);
      continue;
    }
    stageOpenAttempts.push(true);break;
  }
  if(!fd)stop('checked DataWrite stage open failed; preserve prior effects');
  // Original proceeds to serialization even if utime failed. In this
  // isolated path retain that effect, but fail closed before any ready receipt.
  let output=null;
  if(outputReview){
    try{output=await writeReviewedOutput(fd,outputGroups,outputReview,outputIds)}
    catch(e){e.sourceObservation=observe();throw e}
  }else{
    try{await fd.writeFile(bytes,'utf8')}finally{await fd.close()}
  }
  if(!clockTouched)stop('DataWrite clock touch failed; explicit recovery required');
  if(Math.floor((await safeRegular(clock)).mtimeMs/1000)!==world.lasttime)stop('DataWrite clock readback mismatch');
  const staged=path.join(stage,'play.cgi');await safeRegular(staged);
  if(!(await readFile(staged)).equals(Buffer.from(bytes,'utf8')))fail('DataWrite stage readback mismatch');
  return {backup:{copied,committable:false,sourceObservation:observe(),backupReadbackVerified:copied},
    play:{bytes,committable:false,worldStateWritten:false,...(rowProjection?{rowProjection,stagedWorld}:{}),...(output||{})},exclusiveStageCreation:true};
}
