/** town.cgi on an account street: a read-only picture of the committed town.
 * The rebellion picture and an elected lord need states this street cannot
 * reach yet. The message board is shared by all streets and not open, so its
 * file time is that of a missing file. */
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {reviewTownScenery,projectTownScenery} from './original-r4-town-scenery.mjs';
const reviews=new WeakMap();
export function reviewAccountScenery(sources){
 const token=Object.freeze({committable:false});reviews.set(token,reviewTownScenery(sources));return token;
}
export function projectAccountScenery({review,world,guest,observedAtSeconds}){
 const reviewed=reviews.get(review),town=world?.period?.town;
 if(!reviewed||!Number.isSafeInteger(observedAtSeconds)||observedAtSeconds<world.nowSeconds)throw new RangeError('Account scenery: trusted committed town required');
 if(!isOrdinaryEventState(world.period.eventState??null)||town.leader!==0)return {ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'};
 const view=projectTownScenery({reviewed,nowSeconds:observedAtSeconds,develop:town.develop,safety:town.safety,rebel:false,leaderId:0,balanceName:'バルバロス',
  shops:world.shops.map(({id,name,shopname,lastlogin})=>({id,name,shopname,lastlogin})),guest,boardMtime:0});
 const {committable,...rest}=view;
 return {ok:true,code:'TOWN_SCENERY',revision:world.revision,guest,...rest};
}
