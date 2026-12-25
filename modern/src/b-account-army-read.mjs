/** B24: source-backed owner-only mercenary facility quote.
 * D's authenticated current committed WorldState is the only authority.
 * No army mutation, file IO, RNG, clock advancement or publication here. */
import {hasPlainGuildField} from './original-r4-street-guild.mjs';
import {reviewR4ArmyView,describeR4StableAccountArmyView,describeR4AccountArmyPersonnelView,hasReviewedIndependentAbsentArmyScope} from './original-r4-army-view.mjs';
import {reviewArmyFiles} from './original-r4-army-files.mjs';
import {reviewPeriodPlay,parsePeriodPlay} from './original-r4-period-play-file.mjs';
import {reviewTownFiles} from './original-r4-town-files.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow,sameCommittedShops} from './original-r4-owner-read-scope.mjs';
const reviews=new WeakMap();
const fail=()=>{throw new RangeError('Account army: trusted committed play wire required');};
export function reviewAccountArmy(sources){
 const view=reviewR4ArmyView({viewSource:sources.view,calcSource:sources.calc,configSource:sources.config});
 reviewArmyFiles({army:sources.army,turn:sources.turn,write:sources.write});
 const townReview=reviewTownFiles({custom:sources.custom,read:sources.read,write:sources.write});
 const play=reviewPeriodPlay({writeSource:sources.write,incFuncSource:sources.read,detailSource:sources.detail,configSource:sources.config},
   {crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true,signedCash:true});
 const multiPlay=reviewPeriodPlay({writeSource:sources.write,incFuncSource:sources.read,detailSource:sources.detail,configSource:sources.config},
   {crossPeriod:true,ordinaryMultiShelf:true,stableMultiSource:true,signedCash:true});
 const token=Object.freeze({committable:false});reviews.set(token,{view,townReview,play,multiPlay});return token;
}
// armyFile is the committed street file (present or known absent) when the
// street keeps one; without it only the original seven-file generation, which
// proves the absence by itself, can be read.
export function projectAccountArmy({review,world,actor,observedAtSeconds,armyFile=null}){
 const r=reviews.get(review);
 if(!r||!actor||!Array.isArray(world?.shops)||actor.revision!==world.revision||
    actor.worldId!==world.worldId||actor.streetId!==world.streetId||
    !world.shops.some(x=>x.id===actor.shopId&&x.name===actor.ownerName&&x.status===1&&x.id>=100))fail();
 const unsupported=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 const disk=world.period?.disk,entry=disk?.live?.['play.cgi'];
 if(disk?.source!=='r4-independent-source-disk.v1'||typeof entry?.bytes!=='string')fail();
 // Only the exact already-reviewed independent seven-file generation can
 // establish absent army authority. Present or unknown remains unsupported.
 const multi=world.shops.length>1;
 const s=multi?selectOriginalOwnerReadShop({world,ownerId:actor.shopId}):world.shops[0];
 if(!s||world.shops.some(row=>!hasPlainGuildField(row))||(armyFile===null&&!hasReviewedIndependentAbsentArmyScope(world))||
    armyFile===null&&(world.period.town?.leader!==0||world.period.town?.army!==0||
    world.period.town?.robinb!==0||world.period.eventState?.rebel))return unsupported();
 const decoded=parsePeriodPlay({reviewed:multi?r.multiPlay:r.play,townReview:r.townReview,bytes:entry.bytes});
 if(decoded.lasttime!==world.nowSeconds||decoded.people!==world.period.dtPeople||
    decoded.shops.length!==world.shops.length||Object.keys(decoded.state).some(k=>decoded.state[k]!==world.period.town[k])||
    !sameCommittedShops(decoded.shops,world.shops,['id','name','shopname','status','guild','dignity','money','time','foundation']))fail();
 if(armyFile===null&&(decoded.state.leader!==0||decoded.state.army!==0||decoded.state.robinb!==0||
    decoded.events.rebel||decoded.taxRate!==0))return unsupported();
 if(armyFile!==null){
   let now;
   try{now=multi?originalOwnerReadNow({world,shop:s,observedAtSeconds}):world.nowSeconds;}catch{return unsupported();}
   return {...describeR4AccountArmyPersonnelView({reviewed:r.view,world,actor,armyFile,observedAtSeconds:now}),scope:'stable-street-army'};
 }
 if(multi){
   let now;
   try{now=originalOwnerReadNow({world,shop:s,observedAtSeconds});}catch{return unsupported();}
   const dto=describeR4AccountArmyPersonnelView({reviewed:r.view,world,actor,armyFile:{status:'absent'},observedAtSeconds:now});
   return {...dto,scope:'stable-multi-independent-absent-army'};
 }
 const quote=describeR4StableAccountArmyView({reviewed:r.view,world,actor});
 // Source display conditions are not permission to submit.
 return {ok:true,code:'ARMY_FACILITY_VIEW',revision:world.revision,scope:'stable-independent-absent-army',
   shopId:s.id,shopName:s.shopname,armyFilePresent:false,submissionAvailable:false,
   militaryMutationAvailable:false,...quote};
}
