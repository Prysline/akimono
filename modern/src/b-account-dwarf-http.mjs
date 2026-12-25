/** B33: narrow local parcel HTTP DTO boundary for D's existing account
 * router and sole publisher. No session resolution, IO, CAS, fake receipt
 * or authority here. Caller must run the existing host/origin/body guards.
 * The publisher must resolve request against committed authority and return
 * a post-publication owner projection (never a private source effect).
 */
import {MAX_GOODS_ID,STANDARD_STREET_PROFILE} from './platform/street-rule-profiles.mjs';
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const pos=n=>nat(n)&&n>0;
const fail=()=>{throw new RangeError('Account dwarf HTTP: invalid local DTO');};
/** maxItem: the goods of the street that receives the request. */
export function decodeAccountDwarfLocalBody(body,maxItem=STANDARD_STREET_PROFILE.itemCount){
 if(!exact(body,['expectedRevision','command'])||!nat(body.expectedRevision))fail();
 const c=body.command;
 if(!plain(c))fail();
 if(c.kind==='new'){
  if(!exact(c,['kind','toId','itemId','count','price','unit','notice'])||
     !pos(c.toId)||c.toId===99||!pos(c.itemId)||c.itemId>maxItem||
     !nat(c.count)||!pos(c.price)||typeof c.unit!=='boolean'||typeof c.notice!=='boolean')fail();
  // NoticeDwarf is a different, non-atomic source transaction. Do not
  // silently strip a notice or turn it into the local-only command.
  if(c.notice)return {ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'};
  return {ok:true,expectedRevision:body.expectedRevision,command:{kind:c.kind,toId:c.toId,itemId:c.itemId,count:c.count,price:c.price,unit:c.unit,notice:false}};
 }
 if(!exact(c,['kind','numbers'])||!['receive','reject','delete'].includes(c.kind)||
    !Array.isArray(c.numbers)||!Array.from(c.numbers).every(pos)||new Set(c.numbers).size!==c.numbers.length)fail();
 // Empty selection has original DataWrite semantics. Do not collapse to
 // a no-op, deduplicate, sort, or infer inventory from the request.
 return {ok:true,expectedRevision:body.expectedRevision,command:{kind:c.kind,numbers:[...c.numbers]}};
}
const rowKeys=['no','itemId','itemLabel','referencePrice','priceLabel','peerId','peerName','mode','status','asset','remainingLabel'];
function publicRow(row){
 if(!plain(row)||!pos(row.no)||!pos(row.itemId)||row.itemId>MAX_GOODS_ID||!pos(row.peerId)||
    ![1,2,3].includes(row.mode)||rowKeys.filter(k=>!['no','itemId','peerId','mode'].includes(k)).some(k=>typeof row[k]!=='string'))fail();
 return Object.fromEntries(rowKeys.map(k=>[k,row[k]]));
}
export function projectAccountDwarfHttpResult(result){
 if(!plain(result)||result.ok!==true||result.code!=='DWARF_LIST_VIEW'||!nat(result.revision)||
    !pos(result.shopId)||result.shopId<100||typeof result.submissionAvailable!=='boolean')fail();
 const p=result.parcels;
 if(!plain(p)||p.view!=='list'||p.reason!==null||!Array.isArray(p.incoming)||!Array.isArray(p.outgoing)||
    !nat(p.newCount)||p.capacity!==5||!nat(p.remaining)||p.remaining>5||!nat(p.taxRate)||p.taxRate>40)fail();
 const incoming=Array.from(p.incoming,publicRow),outgoing=Array.from(p.outgoing,publicRow);
 if(p.newCount!==incoming.filter(r=>r.mode===1).length||p.remaining!==Math.max(0,5-outgoing.length))fail();
 return {ok:true,code:'DWARF_LIST_VIEW',revision:result.revision,shopId:result.shopId,
  submissionAvailable:result.submissionAvailable,parcels:{view:'list',reason:null,incoming,outgoing,newCount:p.newCount,capacity:5,remaining:p.remaining,taxRate:p.taxRate}};
}
// Exact routes only. Existing router handles origin, host, JSON limit,
// error status mapping and uncertainty/recovery. No retries or fallback.
// A route is unavailable until D explicitly provides its real method.
export async function dispatchAccountDwarfHttp({method,path,publisher,request,body}){
 if(path!=='/dwarf'&&path!=='/dwarf/local')return null;
 if(path==='/dwarf'){
  if(method!=='GET'||typeof publisher?.readOwnerDwarf!=='function')return {ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'};
  const r=await publisher.readOwnerDwarf({request});
  return r?.ok===false?{ok:false,code:r.code}:projectAccountDwarfHttpResult(r);
 }
 if(method!=='POST'||typeof publisher?.mutateOwnerDwarfLocal!=='function')return {ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'};
 let decoded;try{decoded=decodeAccountDwarfLocalBody(body,publisher.goodsCount);}catch{return {ok:false,code:'BAD_REQUEST'};}
 if(!decoded.ok)return decoded;
 const r=await publisher.mutateOwnerDwarfLocal({request,body:{expectedRevision:decoded.expectedRevision,command:decoded.command}});
 return r?.ok===false?{ok:false,code:r.code}:projectAccountDwarfHttpResult(r);
}
