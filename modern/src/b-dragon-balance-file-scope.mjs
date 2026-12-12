/** B80 source-only DragonBalance boundary. D owns the actual period,
 * lock, unlink, DataWrite and recovery; E owns trusted source identity.
 * No filesystem, scheduler, new ledger, receipt or publication authority.
 */
import {createHash} from 'node:crypto';
import {reviewR4DragonBalance,projectR4DragonBalance} from './original-r4-dragon-balance.mjs';

const reviews=new WeakMap();
const fail=m=>{throw new RangeError('Scoped DragonBalance: '+m)};
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const nonempty=x=>typeof x==='string'&&x.length>0;
const town=x=>nonempty(x)&&/^[A-Za-z][A-Za-z0-9_]*$/.test(x)&&!['constructor','prototype'].includes(x);
const sha=x=>createHash('sha1').update('blob '+Buffer.byteLength(x)+'\0').update(x).digest('hex');
export function reviewScopedDragonBalance({periodSource,turnSource}={}){
 for(const [v,pin] of [[periodSource,'6183e88e9dd69a16606a1064c8084e9a1411dbd5'],[turnSource,'b8a4980275f475a952846a8d6072fad45f8dff50']]){
  if(typeof v!=='string'||sha(v)!==pin)fail('frozen period/turn source drift');
 }
 const review=reviewR4DragonBalance({periodSource});
 const token=Object.freeze({committable:false});reviews.set(token,review);return token;
}

/** Called only with D's already sorted source DT rows and a trusted E/D
 * observation for the SAME period invocation. Shape validation cannot prove
 * either origin or the held lock. Do not expose this to clients.
 *
 * The source opens the live payout file, accumulates into DT.dragon, then
 * attempts unlink (ignores unlink return). No CoLock or common-commit is
 * inserted into the original trace. Unknown/open failure is not absence.
 * D must fence races with appenders and handle partial side effects; this
 * projection does not authorize retry, mark deletion or claim completion.
 */
export function projectScopedDragonBalanceFile({review,periodScope,commonScope,common,sortedShops}={}){
 const r=reviews.get(review);
 const keys=['worldId','streetId','revision','generation','periodBoundarySeconds','observedAtSeconds'];
 if(!r||!exact(periodScope,keys)||!nonempty(periodScope.worldId)||!nonempty(periodScope.streetId)||
    !nat(periodScope.revision)||!nat(periodScope.generation)||periodScope.generation<1||
    !nat(periodScope.periodBoundarySeconds)||!nat(periodScope.observedAtSeconds)||
    periodScope.periodBoundarySeconds>periodScope.observedAtSeconds)fail('trusted current period scope');
 if(!exact(commonScope,['namespace','version','sourceStreetCode'])||!nonempty(commonScope.namespace)||
    !(nat(commonScope.version)||nonempty(commonScope.version))||!town(commonScope.sourceStreetCode))fail('trusted common scope');
 const scope={...periodScope,...commonScope};
 if(common==null)return {ok:false,code:'COMMON_OBSERVATION_REQUIRED'};
 if(!exact(common,[...Object.keys(scope),'files'])||Object.entries(scope).some(([k,v])=>common[k]!==v))fail('common period/version mismatch');
 const file='drapay-'+scope.sourceStreetCode;
 if(!exact(common.files,[file]))fail('exact source payout file required');
 const f=common.files[file];
 if(exact(f,['status'])&&f.status==='unknown')return {ok:false,code:'COMMON_OBSERVATION_REQUIRED'};
 const absent=exact(f,['status'])&&f.status==='absent';
 if(!absent&&(!exact(f,['status','bytes','mtime'])||f.status!=='present'||typeof f.bytes!=='string'||!nat(f.mtime)))fail('source payout observation');
 if(!Array.isArray(sortedShops)||!sortedShops.every(plain))fail('sorted source DT rows required');
 // Do not filter by active status or sort again: id2idx belongs to the
 // original post-SortDT DT snapshot, including every row supplied by D.
 const result=projectR4DragonBalance({reviewed:r,shops:sortedShops,payoutText:absent?null:f.bytes,applyShopLedger:false});
 return {ok:true,code:'DRAGON_BALANCE_FILE_SOURCE_EFFECT',committable:false,atomic:false,
   worldStateWritten:false,commonWritten:false,dataWrite:false,scope,expectedCommon:structuredClone(common),
   shopDragonChanges:result.shops.map((s,i)=>({id:s.id,before:sortedShops[i].dragon,after:s.dragon})),
   operations:absent?[]:[{kind:'unlink-live-attempt',file,sourceIgnoresReturn:true}],
   stages:absent?['source-open-absent-return']:['source-read-live','source-accumulate-dragon','source-unlink-attempt'],
   // D must execute the intervening original period stages; only then
   // invoke the existing projectR4DragonShopLedger on each current row.
   nextSourceStages:['UpdateResetBefore','per-shop-expiry-CloseShop','dragon-shop-ledger','prior-period-history'],
   requiresTrustedPeriodLock:true,requiresCommonRevalidation:true,
   requiresPartialFailureRecovery:!absent};
}
