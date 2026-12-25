/** dwarf.cgi on an account street: parcels between the shops of one street.
 * The rule, its file and its pages are the already reviewed ones; this file
 * binds them to one owner command. The optional letter (NoticeDwarf) needs the
 * common mail box of all streets and is not offered. */
import {MAX_GOODS_ID} from './platform/street-rule-profiles.mjs';
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {decodeAccountDwarfLocalBody} from './b-account-dwarf-http.mjs';
import {compileOriginalItemNames} from './b-account-request-scope.mjs';
import {projectDwarfDelivery,parseDwarfDelivery} from './original-r4-dwarf-delivery.mjs';
import {reviewDwarfViews,projectDwarfView} from './original-r4-dwarf-views.mjs';
import {reviewPeriodPlay,parsePeriodPlay} from './original-r4-period-play-file.mjs';
import {reviewTownFiles} from './original-r4-town-files.mjs';
export const OWNER_DWARF_KIND='owner-dwarf';
export const OWNER_DWARF_SOURCE='r4-frozen-dwarf-local.v1';
export const DWARF_FILE='dwarf.cgi';
const reviews=new WeakMap();
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const fail=m=>{throw new RangeError('R4 owner dwarf: '+m)};
export function reviewOriginalOwnerDwarf({dwarf,readSource,writeSource,customSource,detailSource,configSource}){
 const token=Object.freeze({committable:false});
 const play=many=>reviewPeriodPlay({writeSource,incFuncSource:readSource,detailSource,configSource},{crossPeriod:true,ordinaryMultiShelf:true,signedCash:true,...many});
 reviews.set(token,{view:reviewDwarfViews(dwarf),items:compileOriginalItemNames(dwarf),
  town:reviewTownFiles({custom:customSource,read:readSource,write:writeSource}),play:play({stableSingleSource:true}),multiPlay:play({stableMultiSource:true})});
 return token;
}
/** One new parcel, or at least one numbered parcel; never a letter. */
export function isDwarfParcelCommand(command){
 try{const c=decodeAccountDwarfLocalBody({expectedRevision:0,command},MAX_GOODS_ID);return c.ok===true&&(command.kind==='new'?command.toId>=100:command.numbers.length>0)}catch{return false}
}
export function isOwnerDwarfCommand(c){
 const clocked=c&&Object.hasOwn(c,'observedAtSeconds');
 return c!==null&&typeof c==='object'&&Object.getPrototypeOf(c)===Object.prototype&&
  Object.keys(c).sort().join(',')===(clocked?'expectedRevision,kind,observedAtSeconds,parcel,shopId':'expectedRevision,kind,parcel,shopId')&&
  c.kind===OWNER_DWARF_KIND&&safe(c.expectedRevision)&&safe(c.shopId)&&c.shopId>=100&&(!clocked||safe(c.observedAtSeconds))&&isDwarfParcelCommand(c.parcel);
}
const dwarfBytes=world=>world.period.disk.streetLocalFiles[DWARF_FILE]?.bytes??'';
// The save layer keeps play.cgi equal to the world, so its tax is committed.
const taxRate=(r,world)=>parsePeriodPlay({reviewed:world.shops.length>1?r.multiPlay:r.play,townReview:r.town,bytes:world.period.disk.live['play.cgi'].bytes}).taxRate;
const refusals=[[/outgoing capacity/,'capacity'],[/price range or stock/,'value'],[/tax cash|receipt cash/,'funds'],[/recipient or goods/,'goods'],
 [/mailbox selection/,'gone'],[/sender identity/,'sender'],[/cash ceiling/,'ceiling']];
function effect(r,{world,shopId,parcel,nowSeconds}){
 const e=projectDwarfDelivery({reviewed:r.view.transactionReview,shops:world.shops,actorId:shopId,street:world.streetId,
  dwarfBytes:dwarfBytes(world),letterBytes:'',nowSeconds,townTaxRate:taxRate(r,world),command:parcel});
 if(e.shops.some(s=>s.money>999999999))fail('cash ceiling');
 return e;
}
/** null when the service accepts it, otherwise a reason the page can explain. */
export function refuseOwnerDwarf({reviewed,...input}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 const {world,shopId,parcel}=input;
 if(parcel.kind==='new'&&world.shops.find(s=>s.id===shopId)?.item[parcel.itemId-1]===0)return 'stock';
 try{effect(r,input);return null}
 catch(error){const known=error instanceof RangeError&&refusals.find(([pattern])=>pattern.test(error.message));if(!known)throw error;return known[1]}
}
export function projectOwnerDwarf({reviewed,world,command}){
 const r=reviews.get(reviewed),multi=world?.shops?.length>1;
 if(!r||!isOwnerDwarfCommand(command)||command.expectedRevision!==world.revision||Object.hasOwn(command,'observedAtSeconds')!==multi)fail('exact command');
 const s=selectOriginalOwnerReadShop({world,ownerId:command.shopId});
 if(!s||s.status!==1)fail('active owner shop');
 if(multi&&(world.events!==null||!isOrdinaryEventState(world.period?.eventState??null)||command.observedAtSeconds<s.lastlogin))fail('trusted actor or clock');
 const now=multi?originalOwnerReadNow({world,shop:s,observedAtSeconds:command.observedAtSeconds}):world.nowSeconds;
 const e=effect(r,{world,shopId:s.id,parcel:command.parcel,nowSeconds:now});
 return {shops:e.shops.map(row=>row.id===s.id?{...row,lastlogin:now}:row),
  receipt:{action:OWNER_DWARF_KIND,source:OWNER_DWARF_SOURCE,shopId:s.id,parcel:e.receipt.kind,count:e.receipt.kind==='new'?1:e.receipt.numbers.length,tax:e.receipt.tax??0,dwarfBytes:e.dwarfBytes}};
}
/** Paying for a parcel credits its sender at once: money and sales of the day
 * rise by the same amount (and with them the points). Nothing else moves. */
export function keepsOwnerDwarfPeer({command,before,after}){
 const paid=after.money-before.money,{point,...left}=before,{point:next,...right}=after;
 return command.parcel.kind==='receive'&&Number.isSafeInteger(paid)&&paid>0&&after.saletoday-before.saletoday===paid&&
  JSON.stringify({...left,money:0,saletoday:0})===JSON.stringify({...right,money:0,saletoday:0});
}
/** WriteDwarf: the whole file is replaced in the same commit as play.cgi. */
export function projectOwnerDwarfFiles({files,receipt,nowSeconds}){
 if(receipt?.source!==OWNER_DWARF_SOURCE||typeof receipt.dwarfBytes!=='string'||!safe(nowSeconds))fail('committed parcel required');
 return {...files,[DWARF_FILE]:{status:'present',bytes:receipt.dwarfBytes,mtime:nowSeconds}};
}
export function validateDwarfFileBytes(bytes){
 return typeof bytes==='string'&&Buffer.byteLength(bytes)<=32768&&parseDwarfDelivery(bytes).every(r=>r.from>=100&&r.to>=100);
}
/** The parcel list of the authenticated owner and what the form may offer. */
export function readOwnerDwarf({reviewed,world,actor,nowSeconds}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 const ask=view=>projectDwarfView({review:r.view,view,shops:world.shops,actorId:actor.shopId,dwarfBytes:dwarfBytes(world),nowSeconds,items:r.items,terms:['￥','','',''],townTaxRate:taxRate(r,world)});
 const list=ask('list'),form=ask('compose').forms[0],options=name=>(form?.fields.find(f=>f.name===name)?.options??[]).map(({value,label})=>({value,label}));
 const row=x=>({no:x.no,itemLabel:x.itemLabel,reference:x.referencePrice,price:x.priceLabel,peer:x.peerName==='なし'?null:x.peerName,mode:x.mode,
  remaining:x.remainingLabel.replace('あと','').replace('時間',' 小時 ').replace('分',' 分').trim()});
 return {ok:true,code:'DWARF_PARCELS',revision:world.revision,shopId:actor.shopId,incoming:list.incoming.map(row),outgoing:list.outgoing.map(row),
  remaining:list.remaining,taxRate:list.taxRate,recipients:options('to').filter(o=>o.value!==-1&&o.value!==actor.shopId),items:options('item')};
}
