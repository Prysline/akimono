/** B89 observation of normally returning frozen DataWrite output calls.
 * Not an IO executor, serializer, lock, transaction, or publisher.
 * A successful Perl print/close result is NOT a durable-write receipt.
 */
import {createHash} from 'node:crypto';
const pins={write:'203f33b37511e838800a45b84183af98fcf46e4c',turn:'b8a4980275f475a952846a8d6072fad45f8dff50'};
const reviews=new WeakSet();
const fail=m=>{throw new RangeError('DataWrite output observation: '+m)};
export function reviewDataWriteOutput(sources){
  if(!sources||Object.keys(sources).length!==2)fail('exact source set required');
  for(const [k,sha] of Object.entries(pins)){
    const s=sources[k];
    if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
  }
  const r=Object.freeze({committable:false});reviews.add(r);return r;
}
const bools=(a,n)=>Array.isArray(a)&&a.length===n&&[...a].every(x=>typeof x==='boolean');
const headerNames=['lasttime-and-state','wholesale','events','town','separator'];
const rowNames=['index-fields','showcase','price','item','itemyesterday','itemtoday','exp','user','newline'];
/** This slice starts AFTER a successful checked open. It covers false
 * return values, not thrown exceptions, aborted execution or unknown results.
 * Supply the actual post-SortDT active ID order and every print/close result.
 */
export function projectDataWriteOutput({review,sortedActiveIds,headerPrintResults,rowPrintResults,closeResult}={}){
  if(!reviews.has(review))fail('source review required');
  if(!Array.isArray(sortedActiveIds)||![...sortedActiveIds].every(id=>Number.isSafeInteger(id)&&id>0)||new Set(sortedActiveIds).size!==sortedActiveIds.length)fail('explicit unique active order required');
  if(!bools(headerPrintResults,5)||!Array.isArray(rowPrintResults)||rowPrintResults.length!==sortedActiveIds.length||typeof closeResult!=='boolean')fail('complete output observation required');
  const failedPrints=[];
  for(const [i,ok] of headerPrintResults.entries())if(!ok)failedPrints.push({phase:'header',field:headerNames[i]});
  for(const [i,id] of sortedActiveIds.entries()){
    const row=rowPrintResults[i];
    if(row?.id!==id||!bools(row.results,9))fail('actual row order and nine print results required');
    for(const [j,ok] of row.results.entries())if(!ok)failedPrints.push({phase:'row',id,field:rowNames[j]});
  }
  return {committable:false,worldStateWritten:false,durabilityVerified:false,
    printAttempts:5+9*sortedActiveIds.length,failedPrints,closeAttempted:true,closeResult,
    sourceReturned:true,sourceReturnTruthy:closeResult,
    sourceChecksPrintResult:false,turnChecksDataWriteReturn:false,
    turnNextCall:'RenewLog',laterCallsGuaranteed:false};
}
