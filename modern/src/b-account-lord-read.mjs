/** B read-only candidate: original lord.cgi on D's committed independent source wire.
 * No office mutation, army file publisher, fiscal authority or RNG. */
import {hasPlainGuildField} from './original-r4-street-guild.mjs';
import {reviewLordViews,projectLordPublicView} from './original-r4-lord-views.mjs';
import {reviewPeriodPlay,parsePeriodPlay} from './original-r4-period-play-file.mjs';
import {reviewTownFiles} from './original-r4-town-files.mjs';
import {selectOriginalOwnerReadShop,sameCommittedShops} from './original-r4-owner-read-scope.mjs';
import {findStreetRuleProfile,STANDARD_STREET_PROFILE} from './platform/street-rule-profiles.mjs';
const reviews=new WeakMap();
const fail=()=>{throw new RangeError('Account lord: trusted committed play wire required');};
export function reviewAccountLord(sources){
 const lord=reviewLordViews(sources);
 const townReview=reviewTownFiles({custom:sources.custom,read:sources.func,write:sources.write});
 const play=reviewPeriodPlay({writeSource:sources.write,incFuncSource:sources.func,detailSource:sources.detail,configSource:sources.config},
   {crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true,signedCash:true});
 const multiPlay=reviewPeriodPlay({writeSource:sources.write,incFuncSource:sources.func,detailSource:sources.detail,configSource:sources.config},
   {crossPeriod:true,ordinaryMultiShelf:true,stableMultiSource:true,signedCash:true});
 const token=Object.freeze({committable:false});reviews.set(token,{lord,townReview,play,multiPlay});return token;
}
// armyFile is the committed street file (present or known absent) when the
// street keeps one: then any lord, tax or rebellion can be shown.
export function projectAccountLord({review,world,actor=null,guest=false,armyFile=null}){
 const r=reviews.get(review),s=guest?null:selectOriginalOwnerReadShop({world,ownerId:actor?.shopId});
 if(!r||!Array.isArray(world?.shops)||typeof guest!=='boolean')fail();
 if(guest?actor!==null:(!s||actor?.revision!==world.revision||actor.worldId!==world.worldId||
   actor.streetId!==world.streetId||actor.shopId!==s.id||actor.ownerName!==s.name))fail();
 const disk=world.period?.disk,entry=disk?.live?.['play.cgi'];
 if(disk?.source!=='r4-independent-source-disk.v1'||typeof entry?.bytes!=='string')fail();
 const unsupported=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 if(world.shops.length>50||world.shops.some(x=>x.status!==1||!hasPlainGuildField(x)||x.id<100)||
    Object.hasOwn(disk.live,'army.cgi'))return unsupported();
 const decoded=parsePeriodPlay({reviewed:world.shops.length>1?r.multiPlay:r.play,townReview:r.townReview,bytes:entry.bytes});
 if(decoded.lasttime!==world.nowSeconds||decoded.people!==world.period.dtPeople||
    decoded.shops.length!==world.shops.length||!sameCommittedShops(decoded.shops,world.shops)||
    Object.keys(decoded.state).some(k=>decoded.state[k]!==world.period.town[k]))fail();
 // The independent D disk validator explicitly excludes army.cgi; original
 // ReadArmy clears ARMY/RIOT before trying to open that absent file. The
 // blank two-line value below is only the source projector's representation
 // of that read result, never a manufactured persisted file or army authority.
 // Do not extrapolate this empty independent scope to a real military world.
 if(armyFile===null&&(decoded.state.leader!==0||decoded.state.army!==0||decoded.state.robinb!==0||
    decoded.events.rebel||decoded.taxRate!==0))return unsupported();
 const view=projectLordPublicView({review:r.lord,shops:world.shops,town:decoded.state,
   actorId:guest?null:actor.shopId,guest,taxRate:decoded.taxRate,people:decoded.people,
   userCount:decoded.shops.length,armyBytes:armyFile?.status==='present'?armyFile.bytes:'\n\n',rebellion:Boolean(decoded.events.rebel),mobile:false,
   terms:[(findStreetRuleProfile(world.streetId)??STANDARD_STREET_PROFILE).currencyPrefix,'','円','サラ金生活']});
 return {ok:true,code:'LORD_PUBLIC_VIEW',revision:world.revision,scope:armyFile===null?'stable-independent-unled-desktop':'stable-street-desktop',
   guest,officeAvailable:false,militaryMutationAvailable:false,...view};
}
