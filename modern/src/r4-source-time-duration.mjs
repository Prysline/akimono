/** Candidate duration: preserve old minute identity, never round seconds. */
export function sourceTimeDuration({minutes,exactSeconds}){
  const valid=(n,max)=>Number.isSafeInteger(n)&&n>=1&&n<=max;
  if(exactSeconds===undefined){
    if(!valid(minutes,60))throw new RangeError('bounded server world/command identity');
    return Object.freeze({seconds:minutes*60,identity:minutes});
  }
  if(minutes!==undefined||!valid(exactSeconds,3600))throw new RangeError('exclusive bounded exact source seconds required');
  return Object.freeze({seconds:exactSeconds,identity:exactSeconds%60===0?exactSeconds/60:Object.freeze(['seconds',exactSeconds])});
}
