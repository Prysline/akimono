/** Isolated source-success transition for canonical stable multi-shop play.
 * Not registration admission, not a publisher, and not a world time advance.
 * The server will eventually provide one trusted request NOW_TIME; never
 * derive it from the last completed simulation (DTlasttime).
 */
import {createHash} from 'node:crypto';
import {reviewRegistrationState,projectRegistrationState} from './original-r4-registration-state.mjs';
import {reviewPeriodPlay,serializePeriodPlay,parsePeriodPlay} from './original-r4-period-play-file.mjs';
import {reviewTownFiles} from './original-r4-town-files.mjs';
const reviews=new WeakMap();
const fail=m=>{throw new RangeError('R4 stable registration play: '+m)};
export function reviewStableRegistrationPlay(sources){
 const config=sources?.config;
 if(typeof config!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(config)+'\0'+config).digest('hex')!=='87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0')fail('source config drift');
 const state=reviewRegistrationState(sources);
 const reviewed=reviewPeriodPlay({writeSource:sources.write,incFuncSource:sources.read,detailSource:sources.detail,configSource:config},{crossPeriod:true,ordinaryMultiShelf:true,stableMultiSource:true});
 const townReview=reviewTownFiles({custom:sources.custom,read:sources.read,write:sources.write});
 const token=Object.freeze({committable:false});
 reviews.set(token,{state,reviewed,townReview});return token;
}
export function projectStableRegistrationPlay({reviewed,beforeBytes,observedAtSeconds,identity}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 const codec={reviewed:r.reviewed,townReview:r.townReview};
 const before=parsePeriodPlay({...codec,bytes:beforeBytes});
 if(before.shops.length>=50)fail('source capacity');
 if(before.nextid<100||before.shops.some(s=>s.pass!==''))fail('canonical credential-free stable play required');
 if(!Number.isSafeInteger(observedAtSeconds)||observedAtSeconds<before.lasttime)fail('request NOW_TIME precedes DTlasttime');
 // Successful source projection only. Directory/IP/name admission is still
 // owned by the account service, and must happen before invoking this.
 const {headerEffect,shop}=projectRegistrationState({reviewed:r.state,
   header:{lasttime:before.lasttime,nextid:before.nextid,blockip:before.blockip},
   shops:before.shops,nowSeconds:observedAtSeconds,identity});
 const afterBytes=serializePeriodPlay({...codec,world:{...before,...headerEffect.canonicalReloadHeader,shops:[...before.shops,shop]}});
 const after=parsePeriodPlay({...codec,bytes:afterBytes});
 return Object.freeze({beforeBytes,afterBytes,allocatedId:headerEffect.allocatedId,
  rawWrittenHeader:headerEffect.rawWrittenHeader,canonicalReloadHeader:headerEffect.canonicalReloadHeader,
  sourceOrder:Object.freeze(after.shops.map(s=>s.id)),observedAtSeconds,lasttimeMtime:after.lasttime,
  committable:false,worldStateWritten:false});
}
