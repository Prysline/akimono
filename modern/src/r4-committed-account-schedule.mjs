/** Source-reviewed schedule projection, not a scheduler or game command.
 * Only the publisher / reserved-world inspection can attest a committed
 * snapshot. This helper performs the source arithmetic and DTO validation.
 */
import {streetSourcePins,streetProfileOf} from './platform/street-rule-profiles.mjs';
import {isStreetRule} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {reviewOriginalR4TurnTrigger,projectOriginalR4TurnTrigger} from './original-r4-turn-trigger.mjs';
import {reviewOriginalR4TimeSlices,projectOriginalR4TimeSlices} from './original-r4-time-slices.mjs';
const reviews=new WeakMap();
const fail=()=>{throw new RangeError('R4 committed schedule: reviewed source clock required');};
const sec=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>sec(n)&&n>0;
const hash=s=>typeof s==='string'?createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex'):null;
export function reviewCommittedAccountSchedule(sources){
 const pins={turnSource:'b8a4980275f475a952846a8d6072fad45f8dff50'};
 if(hash(sources?.turnSource)!==streetSourcePins(pins,streetProfileOf(pins,sources)).turnSource)fail();
 const gate=reviewOriginalR4TurnTrigger(sources);
 const partition=reviewOriginalR4TimeSlices(sources);
 const token=Object.freeze({});reviews.set(token,{gate,partition});return token;
}
export function projectCommittedAccountSchedule({reviewed,snapshot,streetModule}={}){
 const r=reviews.get(reviewed),world=snapshot?.world,p=world?.period;
 if(!r||!isStreetRule(streetModule?.id)||world?.streetId!==streetModule.id||
    typeof world.worldId!=='string'||!world.worldId||!positive(world.revision)||
    !positive(snapshot.generation)||typeof streetModule.readReviewedLifecycleHeader!=='function'||
    !p||p.periodSeconds!==r.partition.periodSeconds||p.clockShiftSeconds!==r.partition.shiftSeconds||
    !sec(p.settledCount)||(p.settledCount===0?p.lastSettledBoundarySeconds!==null:!sec(p.lastSettledBoundarySeconds)))fail();
 // The caller has authenticated the actual physical period files and
 // replayed the same slot. Do not accept an independent mtime or clock.
 const last=streetModule.readReviewedLifecycleHeader(world).lasttime;
 const mtime=p.disk?.live?.['lasttime.cgi']?.mtime;
 if(!positive(last)||last!==world.nowSeconds||mtime!==last||
    !sec(last+r.partition.shiftSeconds))fail();
 const nextSourceCheckAtSeconds=mtime+r.gate.updateSeconds+1;
 const span=r.partition.periodSeconds-((last+r.partition.shiftSeconds)%r.partition.periodSeconds);
 const nextSettlementAtSeconds=last+span;
 if(!positive(nextSourceCheckAtSeconds)||!positive(nextSettlementAtSeconds))fail();
 // Verify the exact strict gate and original partition at the boundaries.
 if(projectOriginalR4TurnTrigger({reviewed:r.gate,nowSeconds:nextSourceCheckAtSeconds-1,lasttimeMtime:mtime}).due||
    !projectOriginalR4TurnTrigger({reviewed:r.gate,nowSeconds:nextSourceCheckAtSeconds,lasttimeMtime:mtime}).due)fail();
 const plan=projectOriginalR4TimeSlices({reviewed:r.partition,lastSeconds:last,nowSeconds:nextSettlementAtSeconds});
 if(plan.effectiveSlices.length!==1||plan.effectiveSlices[0].dateupdate!==1||
    plan.effectiveSlices[0].timespanSeconds!==span)fail();
 if(p.lastSettledBoundarySeconds!==null&&(p.lastSettledBoundarySeconds>last||
    !sec(p.lastSettledBoundarySeconds+r.partition.shiftSeconds)||
    (p.lastSettledBoundarySeconds+r.partition.shiftSeconds)%r.partition.periodSeconds!==0))fail();
 return Object.freeze({worldId:world.worldId,ruleModuleId:streetModule.id,worldRevision:world.revision,
  generation:snapshot.generation,nextSourceCheckAtSeconds,nextSettlementAtSeconds,
  settledCount:p.settledCount,lastSettledBoundarySeconds:p.lastSettledBoundarySeconds,state:'verified'});
}
