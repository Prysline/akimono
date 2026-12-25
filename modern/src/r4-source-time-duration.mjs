/** Candidate duration: preserve old minute identity, never round seconds. */
// Frozen inc-turn has no cap of its own: it cuts any elapsed time into one
// slice per 36h settlement. The bound below is a resource limit of this
// projection, not a game rule: it is well past EXPIRE_TIME (7 days), so the
// first settlement of a bounded Turn already closes every absent owner.
export const SOURCE_PERIOD_SECONDS=129600;
export const MAX_SOURCE_TURN_SECONDS=1209600;
export const MAX_SOURCE_TURN_SLICES=11;
export function sourceTimeDuration({minutes,exactSeconds}){
  const valid=(n,max)=>Number.isSafeInteger(n)&&n>=1&&n<=max;
  if(exactSeconds===undefined){
    if(!valid(minutes,60))throw new RangeError('bounded server world/command identity');
    return Object.freeze({seconds:minutes*60,identity:minutes});
  }
  if(minutes!==undefined||!valid(exactSeconds,MAX_SOURCE_TURN_SECONDS))throw new RangeError('exclusive bounded exact source seconds required');
  return Object.freeze({seconds:exactSeconds,identity:exactSeconds%60===0?exactSeconds/60:Object.freeze(['seconds',exactSeconds])});
}
