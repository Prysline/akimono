/** B91 source-only projection of normally completed DataRead row identity.
 * Not a reader, parser, authentication index, ID allocator or publication port.
 * Caller supplies already observed, ordered source rows and header nextid.
 * Duplicate original identities are observable, never authorized for runtime.
 */
import {createHash} from 'node:crypto';
const pin='e7a8add7b0291901e71fe797783b664dff1568a0';
const reviews=new WeakSet();
const fail=m=>{throw new RangeError('DataRead identity observation: '+m)};
export function reviewDataReadIdentity(source){
  if(typeof source!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex')!==pin)fail('source drift');
  const r=Object.freeze({committable:false});reviews.add(r);return r;
}
const integer=x=>Number.isSafeInteger(x)&&x>=0;
export function projectDataReadIdentity({review,headerNextId,observedRows}={}){
  if(!reviews.has(review))fail('source review required');
  if(!integer(headerNextId)||!Array.isArray(observedRows))fail('explicit header and ordered rows required');
  let nextId=headerNextId;const ids=new Map(),names=new Map(),duplicateIds=[],duplicateNames=[];
  const rows=[];
  for(const [index,row] of observedRows.entries()){
    if(!row||!integer(row.id)||row.id===0||row.id===Number.MAX_SAFE_INTEGER||typeof row.name!=='string'||!row.name||/[\u0000-\u001f\u007f,]/.test(row.name)||row.status!==1||!Number.isSafeInteger(row.point))fail('reviewed canonical row required');
    if(ids.has(row.id))duplicateIds.push({id:row.id,priorIndex:ids.get(row.id),index});
    if(names.has(row.name))duplicateNames.push({name:row.name,priorIndex:names.get(row.name),index});
    ids.set(row.id,index);names.set(row.name,index);
    if(nextId<=row.id)nextId=row.id+1;
    rows.push({id:row.id,name:row.name,status:row.status,point:row.point});
  }
  return {rows,nextId,userCount:rows.length,idToIndex:Object.fromEntries(ids),nameToIndex:Object.fromEntries(names),
    duplicateIds,duplicateNames,ambiguous:duplicateIds.length>0||duplicateNames.length>0,
    committable:false,identityAuthorized:false,allocationAuthorized:false,pointRecomputed:false,credentialIndexProduced:false};
}
