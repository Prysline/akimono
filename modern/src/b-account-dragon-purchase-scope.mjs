/** B66: source-only purchase effect under a trusted common snapshot.
 * No IO, actor issuance, RNG generation, CAS, or publication authority.
 * Caller must evaluate under the real CoLock and consume draws only for
 * a successful source operation. The payment is a live append, not a debit.
 */
import {createHash} from 'node:crypto';
import {projectDragonPurchase} from './original-r4-dragon-purchase.mjs';
import {reviewDragonWriteDispatchSources,projectDragonWriteDispatch} from './original-r4-dragon-dispatch.mjs';
const reviews=new WeakMap();
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const text=x=>typeof x==='string',nonempty=x=>text(x)&&x.length>0;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const fail=m=>{throw new RangeError('Scoped dragon purchase: '+m)};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
const pins={config:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0',auth:'e7a8add7b0291901e71fe797783b664dff1568a0',handler:'3d995cc43a0c55c35903595ed2eb57805ece1578',name:'ae3b3a862fc78b8775795ed88d5d1911861b3d80',reader:'1b13a1a855490c80c88b0fa117676c68b6440753',writer:'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee',pay:'e60cda027c87de25585ee59bf64a4cb24b9d1476'};
const bounds=[5,3,20,20,20,20,40,20,20,3];
export function reviewScopedDragonPurchase(s){
 for(const [k,sha] of Object.entries(pins)){
  const v=s?.[k];if(!text(v)||createHash('sha1').update('blob '+Buffer.byteLength(v)+'\0').update(v).digest('hex')!==sha)fail('source drift '+k);
 }
 const dispatch=reviewDragonWriteDispatchSources({wrapper:s.wrapper,dragon:s.dragon});
 const match=/@NG_SHOP_NAME\s*=\s*qw\(([^)]+)\)/.exec(s.config);
 if(!match)fail('source name list');
 const token=Object.freeze({committable:false});reviews.set(token,{dispatch,ngNames:match[1].trim().split(/\s+/)});return token;
}
export function parseScopedDragonPurchaseCommand(body){
 if(!exact(body,['expectedRevision','command'])||!nat(body.expectedRevision)||!exact(body.command,['kind','name','fm','dist']))fail('exact command envelope');
 const c=body.command;
 if(c.kind!=='dragon-new'||!nonempty(c.name)||![0,1].includes(c.fm)||![0,1,2].includes(c.dist))fail('purchase selection');
 return structuredClone(body);
}
export function materializeScopedDragonPurchaseEffect({review,world,actor,commonScope,common,observedAtSeconds,draws,body}={}){
 const r=reviews.get(review),{expectedRevision,command}=parseScopedDragonPurchaseCommand(body);
 if(!r||world?.schema!=='akimono.memory-world.v2'||!nonempty(world.worldId)||!nonempty(world.streetId)||
    !nat(world.revision)||world.revision!==expectedRevision||!nat(world.nowSeconds)||!nat(observedAtSeconds)||observedAtSeconds<world.nowSeconds||
    !Array.isArray(world.shops)||world.shops.some(s=>!plain(s)||!nat(s.id)||s.id<100||!nat(s.status))||new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('current committed world');
 const shops=world.shops.filter(s=>s.status===1);
 if(!actor||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.revision!==expectedRevision||!nonempty(actor.ownerName)||
    !shops.some(s=>s.id===actor.shopId&&s.name===actor.ownerName))fail('trusted owner scope');
 if(!exact(commonScope,['namespace','version','sourceStreetCode'])||!nonempty(commonScope.namespace)||
    !(nat(commonScope.version)||nonempty(commonScope.version))||!text(commonScope.sourceStreetCode)||!/^[A-Za-z][A-Za-z0-9_]*$/.test(commonScope.sourceStreetCode))fail('trusted common scope');
 if(common==null)return deny();
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,observedAtSeconds,namespace:commonScope.namespace,version:commonScope.version,sourceStreetCode:commonScope.sourceStreetCode};
 if(!exact(common,[...Object.keys(scope),'files'])||Object.entries(scope).some(([k,v])=>common[k]!==v))fail('common version or street mismatch');
 const payment='drapay-'+scope.sourceStreetCode;
 if(!exact(common.files,['dra-rc','dra-dr',payment]))fail('exact common file observation');
 for(const f of Object.values(common.files)){
  if(exact(f,['status'])&&['unknown','absent'].includes(f.status))continue;
  if(!exact(f,['status','bytes','mtime'])||f.status!=='present'||!text(f.bytes)||!nat(f.mtime))fail('common file evidence');
 }
 if(Object.values(common.files).some(f=>f.status==='unknown'))return deny();
 const bytes=k=>common.files[k].status==='absent'?'':common.files[k].bytes;
 const e=projectDragonPurchase({street:scope.sourceStreetCode,shops,actorId:actor.shopId,now:observedAtSeconds,ranchText:bytes('dra-rc'),dragonText:bytes('dra-dr'),payoutText:bytes(payment),command,draws,ngNames:r.ngNames});
 if(e.payoutText!==bytes(payment)+e.payment.bytes||e.payment.street!==scope.sourceStreetCode||e.payment.shopId!==actor.shopId||
    e.ranchText!==bytes('dra-rc')||!Array.isArray(e.drawBounds)||e.drawBounds.length!==bounds.length||e.drawBounds.some((n,i)=>n!==bounds[i]))fail('source effect mismatch');
 const operations=[
  {kind:'append-live',file:payment,bytes:e.payment.bytes,openFailure:'source-continues-without-append'},
  {kind:'write-stage',file:'dra-dr',bytes:e.dragonText},
  {kind:'common-commit'}
 ];
 const dispatch=projectDragonWriteDispatch({review:r.dispatch,mode:'dredit'});
 return {ok:true,code:'DRAGON_PURCHASE_SOURCE_EFFECT',committable:false,worldStateWritten:false,dataWrite:false,
  expectedCommon:structuredClone(common),scope:{...scope,shopId:actor.shopId},payment:structuredClone(e.payment),drawBounds:[...e.drawBounds],
  shops:structuredClone(world.shops),operations,requiresCleanCommonStage:true,atomic:false,
  stages:[...dispatch.trace.slice(0,5),...operations.map(o=>o.kind),...dispatch.trace.slice(5)]};
}
