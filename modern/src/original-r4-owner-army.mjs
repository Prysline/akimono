/** army-s.cgi plus/fire on an account street. The arithmetic, the army file and
 * the page quote are the already reviewed ones; this file binds them to one
 * owner command. Rebellions (rebelon, rside, lside) are not offered: they need
 * the rebel EVENT, which no Turn runs yet. */
import {STANDARD_STREET_PROFILE} from './platform/street-rule-profiles.mjs';
import {readOriginalDignityConfig,sourceDignityLevel} from './original-r4-balance-view.mjs';
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {reviewR4ArmyPersonnel,parseAccountArmyPersonnelCommand,materializeAccountArmyPersonnelAtSourceClock} from './original-r4-army-personnel.mjs';
import {reviewAccountArmy,projectAccountArmy} from './b-account-army-read.mjs';
import {formatOriginalBalanceDuration} from './original-r4-balance-view.mjs';
export const OWNER_ARMY_KIND='owner-army';
export const OWNER_ARMY_SOURCE='r4-frozen-army-s-personnel.v1';
export const ARMY_FILE='army.cgi';
const reviews=new WeakMap();
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const fail=m=>{throw new RangeError('R4 owner army: '+m)};
export function reviewOriginalOwnerArmy({command,...view}){
 const token=Object.freeze({committable:false});
 reviews.set(token,{dignity:readOriginalDignityConfig(view.config),personnel:reviewR4ArmyPersonnel({armyCommand:command,army:view.army,calc:view.calc,config:view.config}),view:reviewAccountArmy(view)});
 return token;
}
export function isOwnerArmyCommand(c){
 const clocked=c&&Object.hasOwn(c,'observedAtSeconds');
 if(c===null||typeof c!=='object'||Object.getPrototypeOf(c)!==Object.prototype||
  Object.keys(c).sort().join(',')!==(clocked?'expectedRevision,kind,observedAtSeconds,personnel,shopId':'expectedRevision,kind,personnel,shopId')||
  c.kind!==OWNER_ARMY_KIND||!safe(c.shopId)||c.shopId<100||clocked&&!safe(c.observedAtSeconds))return false;
 try{parseAccountArmyPersonnelCommand({expectedRevision:c.expectedRevision,command:c.personnel});return true}catch{return false}
}
// A street keeps no entry until the first soldier is hired.
const armyFile=world=>world.period.disk.streetLocalFiles[ARMY_FILE]??{status:'absent'};
/** army.cgi for the authenticated owner. */
export function readOwnerArmy({reviewed,world,actor,observedAtSeconds}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 const v=projectAccountArmy({review:r.view,world,actor,observedAtSeconds,armyFile:armyFile(world)});
 return v.ok===true?{...v,dignityName:r.dignity.names[sourceDignityLevel(v.dignity,r.dignity.points)]}:v;
}
/** null when accepted, otherwise the reason the original page shows. */
export function refuseOwnerArmy({personnel,...input}){
 const v=readOwnerArmy(input);
 if(v.ok!==true)fail('readable barracks required');
 const reason=personnel.kind==='hire-army'?v.hireReason:v.fireReason;
 return reason===null?null:{'dignity-capacity':'capacity','no-army':'none'}[reason]??reason;
}
export function projectOwnerArmy({reviewed,world,command}){
 const r=reviews.get(reviewed),multi=world?.shops?.length>1;
 if(!r||!isOwnerArmyCommand(command)||command.expectedRevision!==world.revision||Object.hasOwn(command,'observedAtSeconds')!==multi)fail('exact command');
 const s=selectOriginalOwnerReadShop({world,ownerId:command.shopId});
 if(!s||s.status!==1)fail('active owner shop');
 if(!isOrdinaryEventState(world.period?.eventState??null)||multi&&(world.events!==null||command.observedAtSeconds<s.lastlogin))fail('trusted actor or clock');
 const now=multi?originalOwnerReadNow({world,shop:s,observedAtSeconds:command.observedAtSeconds}):world.nowSeconds;
 const actor={worldId:world.worldId,streetId:world.streetId,revision:world.revision,shopId:s.id,ownerName:s.name};
 const e=materializeAccountArmyPersonnelAtSourceClock({reviewed:r.personnel,world,actor,armyFile:armyFile(world),observedAtSeconds:now,
  body:{expectedRevision:world.revision,command:command.personnel}});
 const {count,unitPrice,cost,armyAfter,timeSeconds}=e.receipt;
 return {shops:e.shops.map(row=>row.id===s.id?{...row,lastlogin:now}:row),
  receipt:{action:OWNER_ARMY_KIND,source:OWNER_ARMY_SOURCE,shopId:s.id,personnel:command.personnel.kind,count,unitPrice,cost,soldiers:armyAfter,timeSeconds,armyBytes:e.armyWrite.bytes}};
}
const money=(n,sign)=>sign+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
/** PushLog(0,id,...): only the owner reads it. The first sentence keeps the
 * frozen zh_TW wording, including its misplaced unit after the total. */
export function projectOwnerArmyLogRows({command,receipt:r,nowSeconds,profile=STANDARD_STREET_PROFILE}){
 if(!isOwnerArmyCommand(command)||r?.source!==OWNER_ARMY_SOURCE||r.shopId!==command.shopId||r.personnel!==command.personnel.kind||!safe(nowSeconds))fail('committed personnel required');
 const text=r.personnel==='hire-army'?'在軍營僱傭了 '+r.count+' 名矮人士兵 @'+money(r.unitPrice,profile.currencyPrefix)+'(合計'+money(r.cost,profile.currencyPrefix)+'名)':'解僱'+r.count+'名矮人士兵';
 return [[nowSeconds,0,r.shopId,text+'/消費時間'+formatOriginalBalanceDuration(r.timeSeconds)].join('\t')+'\n'];
}
/** WriteArmy: the whole file is replaced in the same commit as play.cgi. */
export function projectOwnerArmyFiles({files,receipt,nowSeconds}){
 if(receipt?.source!==OWNER_ARMY_SOURCE||typeof receipt.armyBytes!=='string'||!safe(nowSeconds))fail('committed personnel required');
 return {...files,[ARMY_FILE]:{status:'present',bytes:receipt.armyBytes,mtime:nowSeconds}};
}
