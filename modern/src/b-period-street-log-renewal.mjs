/** B83 street RenewLog source intent, not a publisher or filesystem.
 * The frozen street and dragon renewal algorithms differ only in paths
 * and queue name. Reuse the reviewed algorithm, never the common files.
 */
import {createHash} from 'node:crypto';
import {projectDragonLogRenewal} from './original-r4-dragon-log-rotation.mjs';
const reviews=new WeakSet();
const fail=m=>{throw new RangeError('Street RenewLog: '+m)};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const pins={log:'0f9143c49d1552233f27754e3937e1cdc2740f0a',dragonLog:'e60cda027c87de25585ee59bf64a4cb24b9d1476',turn:'b8a4980275f475a952846a8d6072fad45f8dff50'};
export function reviewStreetLogRenewal(sources){
 if(!exact(sources,Object.keys(pins)))fail('exact source review required');
 for(const [k,sha] of Object.entries(pins)){
  const v=sources[k];if(typeof v!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(v)+'\0').update(v).digest('hex')!==sha)fail('source drift '+k);
 }
 const token=Object.freeze({committable:false});reviews.add(token);return token;
}
/** D supplies actual already-accumulated @LOG (newest first), source NOW_TIME,
 * effective LOG_EXPIRE_TIME, and definite live/stage observations under its
 * existing street transaction. Unknown must not be represented as null.
 * Retains @LOG after RenewLog; does not imply that DataWrite or rename succeeded.
 */
export function projectStreetLogRenewal({review,now,expireSeconds,live,stagedText,queue}={}){
 if(!reviews.has(review)||!exact(live,['log0','log1','log2']))fail('reviewed exact street observation required');
 for(const f of Object.values(live))if(f!==null&&!exact(f,['text','mtime']))fail('definite source observation required');
 const r=projectDragonLogRenewal({now,expireSeconds,live:Object.fromEntries(Object.entries(live).map(([k,v])=>['dra-'+k,v])),stagedText,queue});
 const strip=k=>k.slice(4);
 const ops=r.operations.map(o=>o.kind==='rename-live'?{kind:o.kind,from:strip(o.from),to:strip(o.to)}:{kind:o.kind,file:strip(o.file),text:o.text});
 return {committable:false,worldStateWritten:false,atomic:false,live:Object.fromEntries(Object.entries(r.live).map(([k,v])=>[strip(k),v])),stagedText:r.stagedText,queue:r.queue,rotated:r.rotated,operations:ops,
   sourceOrder:['WriteGuildData','DataWrite','RenewLog','DataCommitOrAbort','UnLock']};
}
