/** army-s.cgi rebelon/rside/lside and lord-s.cgi on an account street. The
 * arithmetic is the already reviewed one; this file binds it to one owner
 * command. Both change the shared town, so a Turn must be able to go on from
 * every state they leave: see original-r4-street-lord.mjs. */
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {reviewR4ArmyConflict,parseAccountArmyConflictCommand,describeAccountArmyConflict,materializeAccountArmyConflictEffect} from './original-r4-army-conflict.mjs';
import {reviewAccountLordOffice,parseAccountLordOfficeCommand,describeAccountLordOffice,materializeAccountLordOfficeEffect} from './b-account-lord-office-effect.mjs';
import {reviewPeriodPlay,parsePeriodPlay} from './original-r4-period-play-file.mjs';
import {reviewTownFiles} from './original-r4-town-files.mjs';
import {ARMY_FILE} from './original-r4-owner-army.mjs';
export const OWNER_REBELLION_KIND='owner-rebellion',OWNER_REBELLION_SOURCE='r4-frozen-army-s-conflict.v1';
export const OWNER_LORD_KIND='owner-lord',OWNER_LORD_SOURCE='r4-frozen-lord-s.v1';
const reviews=new WeakMap();
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const fail=m=>{throw new RangeError('R4 owner lord: '+m)};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function reviewOriginalOwnerLord({conflict,office,play:{read,write,custom,detail,config}}){
 const token=Object.freeze({committable:false});
 const play=many=>reviewPeriodPlay({writeSource:write,incFuncSource:read,detailSource:detail,configSource:config},{crossPeriod:true,ordinaryMultiShelf:true,signedCash:true,...many});
 reviews.set(token,{conflict:reviewR4ArmyConflict(conflict),office:reviewAccountLordOffice(office),town:reviewTownFiles({custom,read,write}),play:play({stableSingleSource:true}),multiPlay:play({stableMultiSource:true})});
 return token;
}
// The save layer keeps play.cgi equal to the world, so its tax is committed.
export function committedTownTaxRate({reviewed,world}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 return parsePeriodPlay({reviewed:world.shops.length>1?r.multiPlay:r.play,townReview:r.town,bytes:world.period.disk.live['play.cgi'].bytes}).taxRate;
}
const accepts=(kind,field,parse)=>c=>{
 const clocked=c&&Object.hasOwn(c,'observedAtSeconds');
 if(c===null||typeof c!=='object'||Object.getPrototypeOf(c)!==Object.prototype||
  Object.keys(c).sort().join(',')!==['expectedRevision','kind',...(clocked?['observedAtSeconds']:[]),field,'shopId'].sort().join(',')||
  c.kind!==kind||!safe(c.shopId)||c.shopId<100||clocked&&!safe(c.observedAtSeconds))return false;
 try{parse({expectedRevision:c.expectedRevision,command:c[field]});return true}catch{return false}
};
export const isOwnerRebellionCommand=accepts(OWNER_REBELLION_KIND,'conflict',parseAccountArmyConflictCommand);
export const isOwnerLordCommand=accepts(OWNER_LORD_KIND,'office',parseAccountLordOfficeCommand);
const armyFile=world=>world.period.disk.streetLocalFiles[ARMY_FILE]??{status:'absent'};
/** What the barracks offer besides hiring: null where the page shows nothing. */
export function readOwnerRebellion({reviewed,world,actor,observedAtSeconds}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 const q=describeAccountArmyConflict({reviewed:r.conflict,world,actor,armyFile:armyFile(world),observedAtSeconds:observedAtSeconds??world.nowSeconds});
 const start=!q.armyCount||q.rebellion||q.isLeader?null:q.armyCount<2500?'soldiers':q.stockTimeSeconds<1800?'time':'ready';
 const side=!q.armyCount||!q.rebellion||q.riot?null:q.stockTimeSeconds<1200?'time':'ready';
 return {start,side};
}
/** null when accepted, otherwise the reason the original page shows. */
export function refuseOwnerRebellion({conflict,...input}){
 const v=readOwnerRebellion(input),state=conflict.kind==='start-rebellion'?v.start:v.side;
 return state==='ready'?null:state??'unavailable';
}
/** lord-f.cgi, for the elected owner only. */
export function readOwnerLord({reviewed,world,actor,taxRate}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 if(world.period.town.leader!==actor.shopId)return null;
 return describeAccountLordOffice({review:r.office,world,actor,taxRate});
}
export function refuseOwnerLord({office:c,...input}){
 const v=readOwnerLord(input);
 if(v===null)return 'leader';
 if(c.kind==='lord-inside')return Number(c.taxrate)>40?'rate':Number(c.devem)>10000000||Number(c.safem)>10000000?'budget':null;
 if(c.kind==='lord-tax-reset')return null;
 if(c.kind==='lord-outside'||c.kind==='lord-outdel'){
  const hiring=c.kind==='lord-outside';
  if(!(hiring?v.canHire:v.canFire))return v.exposeReason==='rebellion'?'rebellion':'funds';
  return Math.min(c.cnt2||c.cnt1,hiring?Math.trunc(v.money/1200):v.regularArmy)>0?null:'quantity';
 }
 const target=v.targetShops.find(s=>s.shopId===c.targetShopId);
 if(!target)return 'target';
 return c.kind==='lord-expose'?v.exposeReason??(target.canExpose?null:'rank'):null;
}
function scene({world,command,accepted}){
 const multi=world?.shops?.length>1;
 if(!accepted||command.expectedRevision!==world.revision||Object.hasOwn(command,'observedAtSeconds')!==multi)fail('exact command');
 const s=selectOriginalOwnerReadShop({world,ownerId:command.shopId});
 if(!s||s.status!==1)fail('active owner shop');
 if(!isOrdinaryEventState(world.period?.eventState??null)||multi&&(world.events!==null||command.observedAtSeconds<s.lastlogin))fail('trusted actor or clock');
 const now=multi?originalOwnerReadNow({world,shop:s,observedAtSeconds:command.observedAtSeconds}):world.nowSeconds;
 return {s,now,actor:{worldId:world.worldId,streetId:world.streetId,revision:world.revision,shopId:s.id,ownerName:s.name}};
}
const stamp=(shops,id,now)=>shops.map(row=>row.id===id?{...row,lastlogin:now}:row);
// Frozen zh_TW.po. A row for everyone has shop 0; modes 2 and 3 are news.
const conflictNews={'start-rebellion':s=>[2,'矮人士兵武裝起義。叛亂開始了！在'+s.shopname+'的指揮下'],
 'join-rebellion':s=>[3,s.shopname+'響應了叛亂，加入了戰爭！'],'dispatch-guard':s=>[3,s.shopname+' 站在領主一邊並派出義勇軍。']};
export function projectOwnerRebellion({reviewed,world,command}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 const {s,now,actor}=scene({world,command,accepted:isOwnerRebellionCommand(command)}),{kind}=command.conflict;
 const e=materializeAccountArmyConflictEffect({reviewed:r.conflict,world,actor,armyFile:armyFile(world),observedAtSeconds:now,
  body:{expectedRevision:world.revision,command:command.conflict}});
 return {shops:stamp(e.shops,s.id,now),period:{...world.period,town:e.town,eventState:e.eventState},
  receipt:{action:OWNER_REBELLION_KIND,source:OWNER_REBELLION_SOURCE,shopId:s.id,conflict:kind,soldiers:e.receipt.armyAfter,timeSeconds:e.receipt.timeSeconds,
   news:e.logCalls.length?[conflictNews[kind](s)]:[],armyBytes:e.armyWrite.bytes}};
}
// The four sentences of taxside, by the word that tells them apart.
const taxSide=[[/税を免除しました/,n=>'已免除'+n+'的稅金。'],[/税率を倍にしました/,n=>'已將'+n+'的稅率加倍。'],
 [/免税を取りやめました/,n=>'已取消'+n+'的免稅，稅率回到一般狀態。'],[/倍税を取りやめました/,n=>'已取消'+n+'的倍稅，稅率回到一般狀態。']];
export function projectOwnerLord({reviewed,world,command,taxRate}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 const {s,now,actor}=scene({world,command,accepted:isOwnerLordCommand(command)}),c=command.office;
 const refusal=refuseOwnerLord({reviewed,world,actor,taxRate,office:c});
 if(refusal)fail('refused '+refusal);
 const e=materializeAccountLordOfficeEffect({review:r.office,world,actor,taxRate,body:{expectedRevision:world.revision,command:c}});
 // taxside hands its text to PushLog without l(), so the original shows the
 // untranslated sentence with its place holders. A deliberate difference: the
 // street prints what the sentence was meant to say.
 const target=world.shops.find(x=>x.id===c.targetShopId)?.shopname;
 const side=text=>{const said=taxSide.find(([pattern])=>pattern.test(text));if(!said)fail('tax announcement');return '領主'+s.name+said[1](target)};
 const news=e.logCalls.map(([mode,,text])=>[mode,typeof text==='string'?side(text):c.kind==='lord-inside'?
  '領主'+s.name+'已經將稅率'+(taxRate>e.taxRate?'降低':'提高')+'為'+e.taxRate+'%了。':c.kind==='lord-tax-reset'?
  '領主'+s.name+'已取消所有加倍稅收和免稅。':'領主'+s.name+'已經將'+world.shops.find(x=>x.id===c.targetShopId).shopname+'鎮壓了。']);
 // This save writes an ordinary shop as 0, where the original removes the key.
 const shops=e.shops.map(row=>({...row,taxmode:row.taxmode||0}));
 return {shops:stamp(shops.map((row,i)=>(world.shops[i].taxmode||0)===row.taxmode&&world.shops[i].rank===row.rank?world.shops[i]:row),s.id,now),
  // The office knows the lord's own fields; the settled population stays.
  period:{...world.period,town:{...world.period.town,...e.town}},
  receipt:{action:OWNER_LORD_KIND,source:OWNER_LORD_SOURCE,shopId:s.id,office:c.kind,taxRate:e.taxRate,news}};
}
const rows=({receipt,nowSeconds})=>{
 if(!safe(nowSeconds)||!Array.isArray(receipt.news))fail('committed command required');
 return receipt.news.map(([mode,text])=>[nowSeconds,mode,0,text].join('\t')+'\n');
};
export function projectOwnerRebellionLogRows({command,receipt,nowSeconds}){
 if(!isOwnerRebellionCommand(command)||receipt?.source!==OWNER_REBELLION_SOURCE||receipt.conflict!==command.conflict.kind)fail('committed conflict required');
 return rows({receipt,nowSeconds});
}
export function projectOwnerLordLogRows({command,receipt,nowSeconds}){
 if(!isOwnerLordCommand(command)||receipt?.source!==OWNER_LORD_SOURCE||receipt.office!==command.office.kind)fail('committed office required');
 return rows({receipt,nowSeconds});
}
export function projectOwnerRebellionFiles({files,receipt,nowSeconds}){
 if(receipt?.source!==OWNER_REBELLION_SOURCE||typeof receipt.armyBytes!=='string'||!safe(nowSeconds))fail('committed conflict required');
 return {...files,[ARMY_FILE]:{status:'present',bytes:receipt.armyBytes,mtime:nowSeconds}};
}
const without=(o,...keys)=>Object.fromEntries(Object.entries(o).filter(([k])=>!keys.includes(k)));
/** Only the town moves, and for a rebellion its event as well. */
export const keepsOwnerRebellionPeriod=({before,after})=>same(without(before,'town','eventState'),without(after,'town','eventState'))&&
 same(without(before.eventState,'rebel'),without(after.eventState,'rebel'));
export const keepsOwnerLordPeriod=({before,after})=>same(without(before,'town'),without(after,'town'));
/** The lord changes another shop's tax or, by force, its popularity. */
export function keepsOwnerLordPeer({command,before,after}){
 const c=command.office,target=before.id===c.targetShopId;
 if(c.kind==='lord-tax-reset'||c.kind==='lord-tax-side'&&target)return same(without(before,'taxmode'),without(after,'taxmode'))&&[0,1,2].includes(after.taxmode);
 return c.kind==='lord-expose'&&target&&same(without(before,'rank','point'),without(after,'rank','point'))&&after.rank===Math.trunc(before.rank/10);
}
