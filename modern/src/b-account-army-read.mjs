/** B24: source-backed owner-only mercenary facility quote.
 * D's authenticated current committed WorldState is the only authority.
 * No army mutation, file IO, RNG, clock advancement or publication here. */
import {reviewR4ArmyView,describeR4StableAccountArmyView,hasReviewedIndependentAbsentArmyScope} from './original-r4-army-view.mjs';
import {reviewArmyFiles} from './original-r4-army-files.mjs';
import {reviewPeriodPlay,parsePeriodPlay} from './original-r4-period-play-file.mjs';
import {reviewTownFiles} from './original-r4-town-files.mjs';
const reviews=new WeakMap();
const fail=()=>{throw new RangeError('Account army: trusted committed play wire required');};
export function reviewAccountArmy(sources){
 const view=reviewR4ArmyView({viewSource:sources.view,calcSource:sources.calc,configSource:sources.config});
 reviewArmyFiles({army:sources.army,turn:sources.turn,write:sources.write});
 const townReview=reviewTownFiles({custom:sources.custom,read:sources.read,write:sources.write});
 const play=reviewPeriodPlay({writeSource:sources.write,incFuncSource:sources.read,detailSource:sources.detail,configSource:sources.config},
   {crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true,signedCash:true});
 const token=Object.freeze({committable:false});reviews.set(token,{view,townReview,play});return token;
}
export function projectAccountArmy({review,world,actor}){
 const r=reviews.get(review),s=world?.shops?.[0];
 if(!r||!actor||!Array.isArray(world?.shops)||actor.revision!==world.revision||
    actor.worldId!==world.worldId||actor.streetId!==world.streetId||
    !world.shops.some(x=>x.id===actor.shopId&&x.name===actor.ownerName&&x.status===1&&x.id>=100))fail();
 const unsupported=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 const disk=world.period?.disk,entry=disk?.live?.['play.cgi'];
 if(disk?.source!=='r4-independent-source-disk.v1'||typeof entry?.bytes!=='string')fail();
 // Unknown or nonempty military authority must not be reported as zero.
 if(world.shops.length!==1||s.guild!==''||!hasReviewedIndependentAbsentArmyScope(world)||
    world.period.town?.leader!==0||world.period.town?.army!==0||
    world.period.town?.robinb!==0||world.period.eventState?.rebel)return unsupported();
 const decoded=parsePeriodPlay({reviewed:r.play,townReview:r.townReview,bytes:entry.bytes});
 if(decoded.lasttime!==world.nowSeconds||decoded.people!==world.period.dtPeople||
    decoded.shops.length!==1||Object.keys(decoded.state).some(k=>decoded.state[k]!==world.period.town[k])||
    ['id','name','shopname','status','guild','dignity','money','time'].some(k=>decoded.shops[0][k]!==s[k]))fail();
 if(decoded.state.leader!==0||decoded.state.army!==0||decoded.state.robinb!==0||
    decoded.events.rebel||decoded.taxRate!==0)return unsupported();
 const quote=describeR4StableAccountArmyView({reviewed:r.view,world,actor});
 // Source display conditions are not permission to submit.
 return {ok:true,code:'ARMY_FACILITY_VIEW',revision:world.revision,scope:'stable-independent-absent-army',
   shopId:s.id,shopName:s.shopname,armyFilePresent:false,submissionAvailable:false,
   militaryMutationAvailable:false,...quote};
}
