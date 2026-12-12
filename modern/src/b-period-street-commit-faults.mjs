/** B84 source-only interpretation of observed DataCommitOrAbort effects.
 * Never performs IO or supplies lock, transaction, publication or recovery authority.
 * Caller supplies the actual readdir order under its existing street lock.
 */
import {createHash} from 'node:crypto';
import {planWorldCommit} from './world-commit-plan.mjs';
import {projectCheckedOpenAttempts,projectCheckedRenameAttempts} from './world-lock-contract.mjs';
const pins={write:'203f33b37511e838800a45b84183af98fcf46e4c',lock:'84382170f1b7f70348c4e2a91bf30b1d1043b964',turn:'b8a4980275f475a952846a8d6072fad45f8dff50'};
const reviews=new WeakSet();
const fail=m=>{throw new RangeError('DataCommitOrAbort observation: '+m)};
export function reviewStreetCommitFaults(sources){
  if(!sources||Object.keys(sources).length!==3)fail('exact source pins required');
  for(const [k,sha] of Object.entries(pins)){
    const s=sources[k];
    if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
  }
  const review=Object.freeze({committable:false});reviews.add(review);return review;
}
/** No caller may interpret sourceReturned as durable commit. Failed checked
 * rename can have changed the destination before verification failed.
 * An unchecked unlink failure does not throw in the frozen source.
 */
export function projectStreetCommitFaults({review,abort,markerExists,stagedFilenames,markerOpenAttempts=null,renameAttempts=[],discardResults=[],markerUnlinkResult=null}={}){
  if(!reviews.has(review))fail('source review required');
  const plan=planWorldCommit({abort,markerExists,stagedFilenames});
  const ordered=stagedFilenames.filter(n=>plan.matchedFilenames.includes(n));
  if(!Array.isArray(renameAttempts)||!Array.isArray(discardResults))fail('explicit observations required');
  const verifiedRenames=[],discardAttempts=[];
  let failure=null;
  if(plan.createMarker){
    if(projectCheckedOpenAttempts(markerOpenAttempts).mode==='error')failure={phase:'marker-open'};
  }else if(markerOpenAttempts!==null)fail('unexpected marker open');
  if(!failure&&plan.renameFilenames.length){
    for(const name of ordered){
      const step=renameAttempts[verifiedRenames.length];
      if(step?.name!==name)fail('actual readdir order or missing rename observation');
      if(projectCheckedRenameAttempts(step.probes).mode==='error'){
        failure={phase:'rename',name,effectUncertain:true};break;
      }
      verifiedRenames.push(name);
    }
  }
  if(renameAttempts.length!==verifiedRenames.length+(failure?.phase==='rename'?1:0))fail('unexpected rename observations after stop');
  if(plan.mode==='discard'){
    if(discardResults.length!==ordered.length)fail('each discard observation required');
    for(const [i,name] of ordered.entries()){
      const step=discardResults[i];
      if(step?.name!==name||typeof step.unlinked!=='boolean')fail('ordered discard result required');
      discardAttempts.push({name,unlinked:step.unlinked});
    }
  }else if(discardResults.length)fail('unexpected discard observations');
  const markerCleanupReached=failure===null;
  const markerUnlinkAttempted=markerCleanupReached&&plan.removeMarkerOnSuccess;
  if(markerUnlinkAttempted?typeof markerUnlinkResult!=='boolean':markerUnlinkResult!==null)fail('marker unlink observation mismatch');
  const attempted=verifiedRenames.length+(failure?.phase==='rename'?1:0);
  return {committable:false,worldStateWritten:false,atomic:false,mode:plan.mode,ordered,verifiedRenames,discardAttempts,failure,
    unattemptedRenames:plan.renameFilenames.length?ordered.slice(attempted):[],
    markerCleanupReached,markerUnlinkAttempted,markerUnlinkResult,sourceReturned:failure===null};
}
