/** Candidate duration: preserve old minute identity, never round seconds. */
// Frozen inc-turn has no cap of its own: it cuts any elapsed time into one
// slice per 36h settlement. A shop unattended for more than EXPIRE_TIME
// (7 days) is closed by period.cgi, which is not part of this projection.
export const SOURCE_PERIOD_SECONDS=129600;
export const MAX_SOURCE_TURN_SECONDS=604800;
export const MAX_SOURCE_TURN_SLICES=6;
export function sourceTimeDuration({minutes,exactSeconds}){
  const valid=(n,max)=>Number.isSafeInteger(n)&&n>=1&&n<=max;
  if(exactSeconds===undefined){
    if(!valid(minutes,60))throw new RangeError('bounded server world/command identity');
    return Object.freeze({seconds:minutes*60,identity:minutes});
  }
  if(minutes!==undefined||!valid(exactSeconds,MAX_SOURCE_TURN_SECONDS))throw new RangeError('exclusive bounded exact source seconds required');
  return Object.freeze({seconds:exactSeconds,identity:exactSeconds%60===0?exactSeconds/60:Object.freeze(['seconds',exactSeconds])});
}
