/** B74: original absent dr-last initialization, before street read/auth.
 * Trusted D/E request/namespace observations only; no IO, clock, scheduler,
 * admission, common commit authority or automatic activation. */
import {createHash} from 'node:crypto';
import {reviewDragonDispatchSources,projectDragonDispatch} from './original-r4-dragon-dispatch.mjs';
const reviews=new WeakMap();
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const text=x=>typeof x==='string'&&x.length>0;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const town=x=>text(x)&&/^[A-Za-z][A-Za-z0-9_]*$/.test(x)&&!['constructor','prototype'].includes(x);
const fail=m=>{throw new RangeError('Scoped dragon clock initialization: '+m)};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
export function reviewScopedDragonClockInitialization(s){
 for(const [k,sha] of Object.entries({writer:'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee',auth:'e7a8add7b0291901e71fe797783b664dff1568a0'})){
  const v=s?.[k];if(typeof v!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(v)+'\0').update(v).digest('hex')!==sha)fail('source drift '+k);
 }
 const dispatch=reviewDragonDispatchSources({wrapper:s.wrapper,dragon:s.dragon,config:s.config});
 const token=Object.freeze({committable:false});reviews.set(token,dispatch);return token;
}
function observation(f){
 if(exact(f,['status'])&&['absent','unknown'].includes(f.status))return;
 if(!exact(f,['status','bytes','mtime'])||f.status!=='present'||typeof f.bytes!=='string'||!nat(f.mtime))fail('common file evidence');
}
export function materializeScopedDragonClockInitializationEffect({review,requestScope,common,observedAtSeconds,prelockDrLast}={}){
 const r=reviews.get(review);
 // No actor authentication or DataRead at this source position. Scope is
 // supplied by trusted server routing, not an HTTP body or a player identity.
 if(!r||!exact(requestScope,['worldId','streetId','namespace','version','sourceStreetCode'])||
    ![requestScope.worldId,requestScope.streetId,requestScope.namespace].every(text)||
    !(nat(requestScope.version)||text(requestScope.version))||!town(requestScope.sourceStreetCode)||
    !nat(observedAtSeconds))fail('trusted pre-auth request scope');
 observation(prelockDrLast);
 if(common==null)return deny();
 const scope={...requestScope,observedAtSeconds};
 if(!exact(common,[...Object.keys(scope),'files'])||Object.entries(scope).some(([k,v])=>common[k]!==v)||
    !exact(common.files,['dr-last']))fail('common scope or file observation');
 const locked=common.files['dr-last'];observation(locked);
 // Conservative modern recheck: never overwrite a clock created by another
 // request between the original pre-lock absence test and lock acquisition.
 if(prelockDrLast.status!=='absent'||locked.status!=='absent')return deny();
 const e=projectDragonDispatch({review:r,now:observedAtSeconds,drTime:null});
 if(e.dispatch!=='initialize'||!e.clock.every(t=>nat(t)&&t>observedAtSeconds))fail('source clock result');
 const bytes='@DRTIME=('+e.clock.join(',')+');\n1;\n';
 return {ok:true,code:'DRAGON_CLOCK_INITIALIZATION_SOURCE_EFFECT',committable:false,atomic:false,worldStateWritten:false,dataWrite:false,
  requiresCleanCommonStage:true,requiresUnderLockAbsenceRecheck:true,preAuth:true,actorAuthenticated:false,
  expectedCommon:structuredClone(common),scope,clock:[...e.clock],
  operations:[{kind:'write-stage',file:'dr-last',bytes},{kind:'common-commit'},{kind:'common-unlock'}],
  stages:[...e.trace],continuation:['street-read','guest-allowed-auth','view','render']};
}
