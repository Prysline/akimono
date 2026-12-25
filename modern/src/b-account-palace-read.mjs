/** B candidate: palace audience read from the existing D committed play wire.
 * No mission command, RNG, asset change, DTtown writer or new publisher. */
import {hasPlainGuildField} from './original-r4-street-guild.mjs';
import {reviewOriginalPalaceRules,describeOriginalPalaceForActor} from './original-r4-palace-mission.mjs';
import {reviewPeriodPlay,parsePeriodPlay} from './original-r4-period-play-file.mjs';
import {reviewTownFiles} from './original-r4-town-files.mjs';
import {selectOriginalOwnerReadShop,sameCommittedShops} from './original-r4-owner-read-scope.mjs';
import {describeAccountStreetItem} from './b-account-street-lists.mjs';
const reviews=new WeakMap();
const fail=()=>{throw new RangeError('Account palace: trusted committed play wire required');};
export function reviewAccountPalace(sources){
 const palace=reviewOriginalPalaceRules({viewSource:sources.view,handlerSource:sources.handler,
   configSource:sources.palaceConfig,readSource:sources.read});
 const townReview=reviewTownFiles({custom:sources.custom,read:sources.read,write:sources.write});
 const play=reviewPeriodPlay({writeSource:sources.write,incFuncSource:sources.read,
   detailSource:sources.detail,configSource:sources.config},{crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true,signedCash:true});
 const multiPlay=reviewPeriodPlay({writeSource:sources.write,incFuncSource:sources.read,detailSource:sources.detail,configSource:sources.config},
   {crossPeriod:true,ordinaryMultiShelf:true,stableMultiSource:true,signedCash:true});
 const token=Object.freeze({committable:false});
 reviews.set(token,{palace,townReview,play,multiPlay});return token;
}
export function projectAccountPalace({review,streetReview,world,actor}){
 const r=reviews.get(review),s=selectOriginalOwnerReadShop({world,ownerId:actor?.shopId});
 if(!r||!s||world.shops.some(x=>x.status!==1||!hasPlainGuildField(x))||
    s.id<100||actor?.revision!==world.revision||actor.worldId!==world.worldId||
    actor.streetId!==world.streetId||actor.shopId!==s.id||actor.ownerName!==s.name)fail();
 const entry=world.period?.disk?.live?.['play.cgi'];
 if(typeof entry?.bytes!=='string')fail();
 // D's independent validator binds this exact committed wire to WorldState.
 // Decode DTtown with the same source codec; do not invent townData or evt.
 const decoded=parsePeriodPlay({reviewed:world.shops.length>1?r.multiPlay:r.play,townReview:r.townReview,bytes:entry.bytes});
 if(decoded.lasttime!==world.nowSeconds||decoded.shops.length!==world.shops.length||
    !sameCommittedShops(decoded.shops,world.shops))fail();
 const status=describeOriginalPalaceForActor({reviewed:r.palace,townReview:r.townReview,
   town:decoded.town,shops:world.shops,actorId:actor.shopId});
 // Original palace.cgi refuses the audience before displaying the task.
 // Never leak the hidden task to an ineligible owner. The original form is
 // visible when audience is granted, even if the inventory is insufficient.
 return {ok:true,code:'PALACE_VIEW',revision:world.revision,scope:'stable-independent-desktop',
   shopName:s.shopname,ownerName:s.name,point:status.point,requiredPoint:status.requiredPoint,
   audience:status.canMeet?'granted':'denied',canMeet:status.canMeet,
   dignity:status.canMeet?status.dignity:null,
   mission:status.canMeet?{index:status.index,message:status.message,
     item:describeAccountStreetItem(streetReview,status.itemId),count:status.count,owned:status.owned}:null,
   canComplete:status.canComplete,sourceSubmitVisible:status.canMeet,submissionAvailable:false};
}
