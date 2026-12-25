/** bride.cgi and hometown.cgi on an account street: proposals, marriage, the
 * shared store and the houses. The rule, its file and its pages are the
 * already reviewed ones; this file binds them to one owner command. */
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {reviewSharedHouse,projectSharedHouse,parseSharedHouses} from './original-r4-shared-house.mjs';
import {parseAccountSharedHouseCommand} from './b-account-shared-house-effect.mjs';
import {reviewAccountSharedHouseRead,projectAccountSharedHouseRead} from './b-account-shared-house-read.mjs';
export const OWNER_HOUSE_KIND='owner-house';
export const OWNER_HOUSE_SOURCE='r4-frozen-bride-edit.v1';
export const HOUSE_FILE='bride.cgi';
const FEE=5000000,BUILDING=15000000,MAX_MONEY=999999999;
const reviews=new WeakMap();
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const fail=m=>{throw new RangeError('R4 owner house: '+m)};
export function reviewOriginalOwnerHouse(sources){
 const token=Object.freeze({committable:false});
 reviews.set(token,{rule:reviewSharedHouse(sources),view:reviewAccountSharedHouseRead(sources)});return token;
}
export function isHouseCommand(command,profile){
 try{parseAccountSharedHouseCommand({expectedRevision:0,command},profile?.itemCount);return command.kind!=='new'||command.targetId>=100}catch{return false}
}
export function isOwnerHouseCommand(c,profile){
 const clocked=c&&Object.hasOwn(c,'observedAtSeconds');
 return c!==null&&typeof c==='object'&&Object.getPrototypeOf(c)===Object.prototype&&
  Object.keys(c).sort().join(',')===(clocked?'expectedRevision,house,kind,observedAtSeconds,shopId':'expectedRevision,house,kind,shopId')&&
  c.kind===OWNER_HOUSE_KIND&&safe(c.expectedRevision)&&safe(c.shopId)&&c.shopId>=100&&(!clocked||safe(c.observedAtSeconds))&&isHouseCommand(c.house,profile);
}
/** inc-html-bride-edit.cgi calls DataWrite only where money or goods move. The
 * other commands change the marriage file alone and leave the shop's row,
 * its last login included, as it was. */
export const houseCommandSavesShop=command=>['new','agree','end','plus','minus'].includes(command.house.kind);
const houseFile=world=>world.period.disk.streetLocalFiles[HOUSE_FILE];
const houseBytes=world=>houseFile(world).bytes??'';
const live=world=>parseSharedHouses(houseBytes(world)).filter(r=>[r.ida,r.idb].every(id=>world.shops.some(s=>s.id===id)));
const member=(r,id)=>r.ida===id||r.idb===id;
function effect(r,{world,shopId,house,nowSeconds}){
 const e=projectSharedHouse({reviewed:r.rule,shops:world.shops,actorId:shopId,brideBytes:houseBytes(world),nowSeconds,command:house});
 if(e.shops.some(s=>s.money>MAX_MONEY))fail('cash ceiling');
 return e;
}
const refusals=[[/marriage cash/,'funds'],[/normal expansion form/,'expand'],[/storage slot|stock or cash capacity/,'space'],[/store item selection/,'goods'],
 [/member house|proposal action|married house|stored slot selection|normal construction/,'gone'],[/cash ceiling/,'ceiling']];
/** null when accepted, otherwise the reason the original page shows. */
export function refuseOwnerHouse({reviewed,...input}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 const {world,shopId,house}=input,rows=live(world);
 if(house.kind==='new'){
  if(rows.some(x=>member(x,shopId)))return 'married';
  if(!(world.shops.find(s=>s.id===shopId)?.money>=FEE))return 'funds';
  if(house.targetId===shopId)return 'self';
  if(!world.shops.some(s=>s.id===house.targetId))return 'gone';
  if(rows.some(x=>member(x,house.targetId)))return 'taken';
 }
 if(house.kind==='con'){
  const own=rows.find(x=>x.no===house.no&&member(x,shopId));
  if(own?.mode===1&&own.money<BUILDING)return 'building';
  if(own&&(own.place||rows.some(x=>x.place===house.place)))return 'place';
 }
 try{effect(r,input);return null}
 catch(error){const known=error instanceof RangeError&&refusals.find(([pattern])=>pattern.test(error.message));if(!known)throw error;return known[1]}
}
export function projectOwnerHouse({reviewed,world,command}){
 const r=reviews.get(reviewed),multi=world?.shops?.length>1;
 if(!r||!isOwnerHouseCommand(command)||command.expectedRevision!==world.revision||Object.hasOwn(command,'observedAtSeconds')!==multi)fail('exact command');
 const s=selectOriginalOwnerReadShop({world,ownerId:command.shopId});
 if(!s||s.status!==1)fail('active owner shop');
 if(multi&&(world.events!==null||!isOrdinaryEventState(world.period?.eventState??null)||command.observedAtSeconds<s.lastlogin))fail('trusted actor or clock');
 const now=multi?originalOwnerReadNow({world,shop:s,observedAtSeconds:command.observedAtSeconds}):world.nowSeconds;
 const e=effect(r,{world,shopId:s.id,house:command.house,nowSeconds:now}),saves=houseCommandSavesShop(command);
 if(saves!==e.stages.includes('data-write'))fail('source write stages');
 return {shops:saves?e.shops.map(row=>row.id===s.id?{...row,lastlogin:now}:row):world.shops,
  receipt:{action:OWNER_HOUSE_KIND,source:OWNER_HOUSE_SOURCE,shopId:s.id,house:command.house.kind,count:e.receipt.count??0,brideBytes:e.brideBytes,announcements:e.logCalls.map(([level,,m])=>[level,announce(m)])}};
}
// Frozen zh_TW.po. The withdrawn proposal keeps its mistaken translation.
const sentences={
 '%1 (%2)が %3 (%4)に結婚を申し込みました。':'%1 (%2)已向 %3 (%4)求婚。',
 '%1 (%2)は %3 (%4)の結婚の申し込みを受けました。':'%1 (%2)接受 %3 (%4)的結婚申請了。',
 '%1 (%2)と %3 (%4) が結婚しました。':'%1 (%2)與 %3 (%4)結婚了。',
 '%1 (%2)は %3 (%4)への結婚の申し込みをとりやめました。':'%1 (%2)向 %3 (%4)提出結婚申請。',
 '%1 (%2)は %3 (%4)の結婚の申し込みを断りました。':'%1 (%2)拒絕 %3 (%4)的結婚申請了。',
 '%1＆%2夫妻が住宅を建てました。':'%1＆%2夫妻蓋了房子。',
 '%1＆%2夫妻が住宅を増築しました。':'%1＆%2夫妻將房子擴建了。',
 '%1 (%2)と %3 (%4) が離婚しました。':'%1 (%2)與 %3 (%4)離婚了。'};
function announce({key,args}){
 if(!Object.hasOwn(sentences,key))fail('unknown announcement');
 return sentences[key].replace(/%([1-4])/g,(_,n)=>args[n-1]);
}
/** PushLog(level,0,...): the whole street reads it, the later one first. */
export function projectOwnerHouseLogRows({command,receipt:r,nowSeconds}){
 if(!isOwnerHouseCommand(command)||r?.source!==OWNER_HOUSE_SOURCE||r.shopId!==command.shopId||r.house!==command.house.kind||!safe(nowSeconds))fail('committed marriage command required');
 return r.announcements.map(([level,text])=>[nowSeconds,level,0,text].join('\t')+'\n').reverse();
}
/** WriteBride: the whole file is replaced in the same commit. */
export function projectOwnerHouseFiles({files,receipt,nowSeconds}){
 if(receipt?.source!==OWNER_HOUSE_SOURCE||typeof receipt.brideBytes!=='string'||!safe(nowSeconds))fail('committed marriage command required');
 return {...files,[HOUSE_FILE]:{status:'present',bytes:receipt.brideBytes,mtime:nowSeconds}};
}
export function validateHouseFileBytes(bytes){
 return typeof bytes==='string'&&Buffer.byteLength(bytes)<=16384&&parseSharedHouses(bytes).every(r=>r.ida>=100&&r.idb>=100);
}
const money=label=>label.replace(/\\(-?[\d,]+)/g,'￥$1');
/** The street of houses, the couples and what the owner may do next. */
const coupleRows=church=>church.rows.map(({rank,no,point,status,couple,owned,ageLabel,moneyBand,storedItemIds})=>({rank,no,point,status,couple,owned,age:ageLabel,fund:moneyBand,items:storedItemIds}));
/** What the church shows to somebody without a shop: the couples, no steps. */
export function readChurchCouples({reviewed,world,nowSeconds}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,generation:1,observedAtSeconds:Math.max(world.nowSeconds,nowSeconds),sourceName:HOUSE_FILE};
 const v=projectAccountSharedHouseRead({review:r.view,world,guest:true,...scope,bride:{...scope,file:houseFile(world)},view:'church'});
 if(v.ok!==true)fail('committed church view');
 return {ok:true,code:'CHURCH_COUPLES',revision:world.revision,couples:coupleRows(v.sharedHouse)};
}
export function readOwnerHouse({reviewed,world,actor,nowSeconds}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 const observedAtSeconds=Math.max(world.nowSeconds,nowSeconds),own=live(world).find(x=>member(x,actor.shopId))??null;
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,generation:1,observedAtSeconds,sourceName:HOUSE_FILE};
 const ask=(view,extra={})=>{const v=projectAccountSharedHouseRead({review:r.view,world,actor,...scope,bride:{...scope,file:houseFile(world)},view,...extra});if(v.ok!==true)fail('committed owner view');return v.sharedHouse};
 const town=ask('town'),church=ask('church'),detail=own&&own.mode?ask('detail',{no:own.no}):null;
 const options=mode=>detail.forms.find(f=>f.fields.some(x=>x.name==='mode'&&x.value===mode)).fields.find(x=>x.type==='select').options.map(({value,label})=>({value,label:money(label)}));
 return {ok:true,code:'SHARED_HOUSES',revision:world.revision,shopId:actor.shopId,
  town:{road:town.road,tiles:town.tiles.map(({code,label,asset})=>({code,label,asset})),people:town.characters.map(({slot,id})=>({slot,id}))},
  couples:coupleRows(church),
  partners:own?[]:world.shops.filter(s=>s.id!==actor.shopId).map(s=>({value:s.id,label:s.name+' ('+s.shopname+')'})),
  own:!own?null:!own.mode?{no:own.no,role:own.ida===actor.shopId?'proposer':'asked'}:
   {no:own.no,role:'married',mode:own.mode,place:own.place,money:own.money,moneyLimit:detail.house.moneyLimit,
    slots:detail.house.slots.map(({slot,itemId,name,scale,count,limit})=>({slot,itemId,name,scale,count,limit})),offers:options('plus'),stored:options('minus')}};
}
