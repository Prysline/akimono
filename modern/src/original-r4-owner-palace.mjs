/** palace-s.cgi on an account street: one owner hands in the current task of
 * the whole street. The rule and its single draw are the already reviewed
 * ones; this file binds them to a stable shop ID and one command. The shared
 * task index is DTtown "evt", which lives only in the committed play wire. */
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {PALACE_COMMAND,reviewOriginalPalaceRules,describeOriginalPalaceForActor,projectOriginalPalaceForActor} from './original-r4-palace-mission.mjs';
import {reviewTownFiles,setTownData} from './original-r4-town-files.mjs';
import {reviewPeriodPlay,parsePeriodPlay} from './original-r4-period-play-file.mjs';
import {sourceCommandDraws} from './local-source-command-draws.mjs';
export const OWNER_PALACE_KIND=PALACE_COMMAND;
export const OWNER_PALACE_SOURCE='r4-frozen-palace-mission.v1';
const reviews=new WeakMap();
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const fail=m=>{throw new RangeError('R4 owner palace: '+m)};
export function reviewOriginalOwnerPalace({viewSource,handlerSource,palaceConfigSource,readSource,writeSource,customSource,detailSource,configSource}){
 const play=options=>reviewPeriodPlay({writeSource,incFuncSource:readSource,detailSource,configSource},{crossPeriod:true,ordinaryMultiShelf:true,signedCash:true,...options});
 const token=Object.freeze({committable:false});
 reviews.set(token,{palace:reviewOriginalPalaceRules({viewSource,handlerSource,configSource:palaceConfigSource,readSource}),
  town:reviewTownFiles({custom:customSource,read:readSource,write:writeSource}),
  play:play({stableSingleSource:true}),multiPlay:play({stableMultiSource:true})});
 return token;
}
export function isOwnerPalaceCommand(c){
 const clocked=c&&Object.hasOwn(c,'observedAtSeconds');
 return c!==null&&typeof c==='object'&&Object.getPrototypeOf(c)===Object.prototype&&
  Object.keys(c).sort().join(',')===(clocked?'expectedRevision,kind,observedAtSeconds,shopId':'expectedRevision,kind,shopId')&&
  c.kind===OWNER_PALACE_KIND&&safe(c.expectedRevision)&&safe(c.shopId)&&c.shopId>=100&&(!clocked||safe(c.observedAtSeconds));
}
/** The save layer keeps this wire equal to the world, so its town line is the
 * committed one. */
function readTown(r,world){
 return parsePeriodPlay({reviewed:world.shops.length>1?r.multiPlay:r.play,townReview:r.town,bytes:world.period.disk.live['play.cgi'].bytes}).town;
}
/** null when the owner may hand in the task, otherwise the original refusal. */
export function refuseOwnerPalace({reviewed,world,shopId}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 const s=describeOriginalPalaceForActor({reviewed:r.palace,townReview:r.town,town:readTown(r,world),shops:world.shops,actorId:shopId});
 return !s.canMeet?'audience':!s.canComplete?'stock':null;
}
export function projectOwnerPalace({reviewed,world,command}){
 const r=reviews.get(reviewed),multi=world?.shops?.length>1;
 if(!r||!isOwnerPalaceCommand(command)||command.expectedRevision!==world.revision||Object.hasOwn(command,'observedAtSeconds')!==multi)fail('exact command');
 const s=selectOriginalOwnerReadShop({world,ownerId:command.shopId});
 if(!s||s.status!==1)fail('active owner shop');
 if(multi&&(world.events!==null||!isOrdinaryEventState(world.period?.eventState??null)||command.observedAtSeconds<s.lastlogin))fail('trusted actor or clock');
 const now=multi?originalOwnerReadNow({world,shop:s,observedAtSeconds:command.observedAtSeconds}):world.nowSeconds;
 // A refusal comes before the only draw, as in the original.
 const refusal=refuseOwnerPalace({reviewed,world,shopId:s.id});
 if(refusal)fail('source refusal '+refusal);
 const [sample]=sourceCommandDraws({world,kind:PALACE_COMMAND,args:{shopId:s.id},count:1});
 const effect=projectOriginalPalaceForActor({reviewed:r.palace,townReview:r.town,town:readTown(r,world),shops:world.shops,actorId:s.id,sample});
 const next=effect.shops.find(row=>row.id===s.id),{nextMissionIndex,missionIndex,itemId,consumedCount,dignityAfter}=effect.receipt;
 return {shops:world.shops.map(row=>row.id===s.id?{...next,lastlogin:now}:row),
  receipt:{action:OWNER_PALACE_KIND,source:OWNER_PALACE_SOURCE,shopId:s.id,missionIndex,nextMissionIndex,itemId,consumedCount,dignity:dignityAfter}};
}
export function projectOwnerPalaceLogRows({before,command,receipt,nowSeconds}){
 if(!isOwnerPalaceCommand(command)||receipt?.action!==OWNER_PALACE_KIND||receipt.source!==OWNER_PALACE_SOURCE||
  receipt.shopId!==command.shopId||before?.id!==command.shopId||!safe(nowSeconds))fail('committed mission required');
 return [[nowSeconds,0,0,before.shopname+'達成了國王的使命'].join('\t')+'\n'];
}
/** SetTownData('evt',...) of the committed receipt, for the play writer. */
export function projectOwnerPalaceTown({townReview,town,receipt,taskCount=6}){
 if(!safe(receipt?.nextMissionIndex)||receipt.nextMissionIndex>=taskCount)fail('committed mission required');
 return setTownData({reviewed:townReview,town,key:'evt',value:String(receipt.nextMissionIndex)}).town;
}
