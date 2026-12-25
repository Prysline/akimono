/** buy.cgi and buy-s.cgi between two shops of one account street.
 *
 * The rule is the already reviewed peer purchase; this file binds it to one
 * owner command. A purchase changes the buyer, the seller and, between guild
 * members, the money of a guild. The seller learns of it only from the books. */
import {MAX_GOODS_ID,STANDARD_STREET_PROFILE,findStreetRuleProfile} from './platform/street-rule-profiles.mjs';
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {readStreetGuildFiles,writeGuildLedger,GUILD_FIELDS} from './original-r4-street-guild.mjs';
import {reviewGuildPeerPurchase,describeGuildPeerBuyForm,projectGuildPeerPurchase} from './original-r4-guild-peer-purchase.mjs';
import {formatOriginalBalanceDuration} from './original-r4-balance-view.mjs';
import {reviewOriginalBuyForm} from './original-r4-buy-form.mjs';
import {compileOriginalItemNames} from './b-account-request-scope.mjs';
import {reviewPeriodPlay,parsePeriodPlay} from './original-r4-period-play-file.mjs';
import {reviewTownFiles} from './original-r4-town-files.mjs';
export const OWNER_PEER_BUY_KIND='owner-peer-buy';
export const OWNER_PEER_BUY_SOURCE='r4-frozen-buy-s-peer.v1';
const reviews=new WeakMap(),SEND_ITEM_TIME=1200,MAX_MONEY=999999999;
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const fail=m=>{throw new RangeError('R4 owner peer buy: '+m)};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).sort().join()===keys;
const money=(n,sign)=>sign+n.toLocaleString('en-US');
export function reviewOwnerPeerBuy({buyForm,buy,calc,item,detail,guild,itemDsl,rebelDsl,readSource,writeSource,customSource,configSource}){
 const token=Object.freeze({committable:false});
 reviews.set(token,{rule:reviewGuildPeerPurchase({buy,calc,item,detail,guild,itemDsl,rebelDsl}),form:reviewOriginalBuyForm({formSource:buyForm,submitSource:buy,calcSource:calc,itemSource:item,configSource}),
  items:new Map(compileOriginalItemNames({itemDsl,rebelDsl}).map(i=>[i.id,i])),
  town:reviewTownFiles({custom:customSource,read:readSource,write:writeSource}),
  play:reviewPeriodPlay({writeSource,incFuncSource:readSource,detailSource:detail,configSource},{crossPeriod:true,ordinaryMultiShelf:true,signedCash:true,stableMultiSource:true})});
 return token;
}
export const isPeerOffer=(o,maxItem=MAX_GOODS_ID)=>exact(o,'itemId,sellerId,shelf')&&safe(o.sellerId)&&o.sellerId>=100&&safe(o.shelf)&&o.shelf<=7&&safe(o.itemId)&&o.itemId>=1&&o.itemId<=maxItem;
export function isPeerPurchase(p,maxItem){
 if(!exact(p,'count,itemId,price,sellerId,shelf'))return false;
 const {count,price,...offer}=p;
 return isPeerOffer(offer,maxItem)&&safe(price)&&price<=MAX_MONEY&&safe(count)&&count>=1&&count<=MAX_MONEY;
}
export function isOwnerPeerBuyCommand(c){
 return exact(c,'draw,expectedRevision,kind,observedAtSeconds,purchase,shopId')&&c.kind===OWNER_PEER_BUY_KIND&&safe(c.expectedRevision)&&
  safe(c.shopId)&&c.shopId>=100&&safe(c.observedAtSeconds)&&safe(c.draw)&&c.draw<1000000&&isPeerPurchase(c.purchase);
}
function scene(world,shopId,sellerId){
 const buyer=world.shops.find(s=>s.id===shopId),seller=world.shops.find(s=>s.id===sellerId);
 if(!buyer)fail('buyer');
 if(!seller||seller.status!==1)return null;
 const {guilds,data}=readStreetGuildFiles(world),definitions={},ledgers={};
 // A guild still forming, or already gone, has neither rate nor money.
 for(const code of new Set([...guilds.keys(),buyer.guild,seller.guild].filter(Boolean))){
  definitions[code]={dealrate:guilds.get(code)?.dealrate??0};
  ledgers[code]=Object.fromEntries(GUILD_FIELDS.map(k=>[k,data.get(code)?.[k]??0]));
 }
 const plain=s=>({...s,guild:s.guild??'',taxmode:s.taxmode??0,trush:s.trush??0,paytoday:s.paytoday??0,saletoday:s.saletoday??0,taxtoday:s.taxtoday??0,itemtoday:s.itemtoday??{}});
 return {guilds,data,definitions,before:{buyer:plain(buyer),seller:plain(seller),ledgers}};
}
const reasons={'self-purchase':'self',quantity:'full','stale quote or stock':'stale','cash or stock':'funds','time debt':'time'};
function effect(r,{world,shopId,purchase,draw,nowSeconds}){
 const s=scene(world,shopId,purchase.sellerId);
 if(!s)return {refusal:'gone'};
 if(purchase.sellerId===shopId)return {refusal:'self'};
 if(purchase.shelf>=s.before.seller.showcasecount||s.before.seller.showcase[purchase.shelf]!==purchase.itemId)return {refusal:'stale'};
 const taxRate=parsePeriodPlay({reviewed:r.play,townReview:r.town,bytes:world.period.disk.live['play.cgi'].bytes}).taxRate;
 const run=rankDraws=>projectGuildPeerPurchase({reviewed:r.rule,before:s.before,definitions:s.definitions,nowSeconds,townTaxRate:taxRate,rebelActive:Boolean(world.period.eventState?.rebel),sendItemTime:SEND_ITEM_TIME,rankDraws,
  command:{itemId:purchase.itemId,shelf:purchase.shelf,offeredPrice:purchase.price,requestedCount:purchase.count}});
 let e;
 // Only an unpopular seller who sells out needs the drawn number.
 try{e=run([]);}catch(error){if(!/missing fractional rank draw/.test(error?.message))throw error;e=run([draw]);}
 if(!e.ok){if(!Object.hasOwn(reasons,e.reason))fail('unknown refusal');return {refusal:reasons[e.reason]};}
 if(e.after.seller.money>MAX_MONEY)return {refusal:'ceiling'};
 return {refusal:null,scene:s,after:e.after,receipt:e.receipt};
}
/** null when the purchase would go through, otherwise a reason to show. */
export function refuseOwnerPeerBuy({reviewed,...input}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 return effect(r,{...input,draw:0}).refusal;
}
const buyerFields=['item','money','paytoday','time'],sellerFields=['item','money','trush','saletoday','taxtoday','itemtoday','rank'];
const take=(row,from,fields)=>({...row,...Object.fromEntries(fields.map(k=>[k,from[k]]))});
export function projectOwnerPeerBuy({reviewed,world,command}){
 const r=reviews.get(reviewed);
 if(!r||!isOwnerPeerBuyCommand(command)||command.expectedRevision!==world?.revision||!(world.shops?.length>1))fail('exact command');
 const buyer=selectOriginalOwnerReadShop({world,ownerId:command.shopId}),p=command.purchase;
 if(!buyer||buyer.status!==1||world.events!==null||!isOrdinaryEventState(world.period?.eventState??null)||command.observedAtSeconds<buyer.lastlogin)fail('trusted actor or clock');
 const now=originalOwnerReadNow({world,shop:buyer,observedAtSeconds:command.observedAtSeconds});
 const e=effect(r,{world,shopId:buyer.id,purchase:p,draw:command.draw,nowSeconds:now});
 if(e.refusal)fail('refused '+e.refusal);
 const {guilds,data}=e.scene,q=e.receipt,seller=world.shops.find(s=>s.id===p.sellerId),item=r.items.get(p.itemId);
 // WriteGuildData runs for a discount or a surcharge, not for a missing one.
 if(q.type>0)for(const code of guilds.keys()){
  const row=data.get(code)??{};
  for(const k of GUILD_FIELDS){const n=e.after.ledgers[code][k];if(n!==0||Object.hasOwn(row,k))row[k]=n;}
  data.set(code,row);
 }
 // Frozen zh_TW.po; it names the surcharge between guilds a discount as well.
 const sign=(findStreetRuleProfile(world.streetId)??STANDARD_STREET_PROFILE).currencyPrefix,message='購買'+seller.shopname+'的'+item.name+q.count+item.scale+'@'+money(q.saleprice,sign)+'(合計'+money(q.saleprice*q.count,sign)+')'+(item.flag.includes('h')?'雇用於':'購買於')+
  '/消費時間'+formatOriginalBalanceDuration(q.usetime)+(q.type>0?'/商會內折扣@'+money(q.margin,sign):q.type===-1?'/商會內沒有折扣輔助':'');
 return {shops:world.shops.map(s=>s.id===buyer.id?{...take(s,e.after.buyer,buyerFields),lastlogin:now}:s.id===seller.id?take(s,e.after.seller,sellerFields):s),
  receipt:{action:OWNER_PEER_BUY_KIND,source:OWNER_PEER_BUY_SOURCE,shopId:buyer.id,sellerId:seller.id,itemId:p.itemId,purchasedCount:q.count,unitPrice:q.saleprice,
   totalPaid:q.saleprice*q.count,timeConsumedSeconds:q.usetime,guildType:q.type,guildMargin:q.margin,message,...(q.type>0?{guildLedger:writeGuildLedger(data,guilds.keys())}:{})}};
}
export function projectOwnerPeerBuyLogRows({command,receipt:r,nowSeconds}){
 if(!isOwnerPeerBuyCommand(command)||r?.source!==OWNER_PEER_BUY_SOURCE||r.shopId!==command.shopId||r.sellerId!==command.purchase.sellerId||!safe(nowSeconds))fail('committed purchase required');
 return [[nowSeconds,0,r.shopId,r.message].join('\t')+'\n'];
}
/** The seller loses the goods and gains the takings; nothing else moves. */
export function keepsOwnerPeerSeller({command,before,after}){
 const {sellerId,itemId}=command.purchase,i=itemId-1;
 if(before.id!==sellerId||after?.id!==sellerId)return false;
 const rest=s=>{const {point,...row}=s;for(const k of sellerFields)delete row[k];return JSON.stringify(row);};
 const sold=before.item[i]-after.item[i];
 return rest(before)===rest(after)&&Number.isSafeInteger(sold)&&sold>0&&after.item.every((n,k)=>k===i?n>=0:n===before.item[k])&&
  Object.keys({...before.itemtoday,...after.itemtoday}).every(k=>(after.itemtoday?.[k]??0)-(before.itemtoday?.[k]??0)===(Number(k)===itemId?sold:0))&&
  after.saletoday-(before.saletoday??0)===after.money-before.money+after.taxtoday-(before.taxtoday??0)&&
  after.taxtoday>=(before.taxtoday??0)&&after.trush>=(before.trush??0)&&after.rank<=before.rank;
}
/** buy.cgi: one shelf of another shop, with the price this owner pays. */
export function readOwnerPeerOffer({reviewed,world,actor,offer,nowSeconds}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 const s=scene(world,actor.shopId,offer.sellerId);
 if(!s||offer.sellerId===actor.shopId)return {ok:false,code:'PEER_GONE'};
 const {quote:q,form}=describeGuildPeerBuyForm({reviewed:r.rule,reviewedForm:r.form,before:s.before,definitions:s.definitions,shelf:offer.shelf,itemId:offer.itemId,nowSeconds,sendItemTime:SEND_ITEM_TIME});
 if(!q)return {ok:false,code:'PEER_STALE'};
 const item=r.items.get(q.itemId),guildName=s.guilds.get(s.before.seller.guild)?.shortname;
 return {ok:true,code:'PEER_OFFER',revision:world.revision,shopId:actor.shopId,sellerId:q.sellerId,shopname:s.before.seller.shopname,guildName:guildName??null,shelf:q.shelf,itemId:q.itemId,
  name:item.name,scale:item.scale,hired:item.flag.includes('h'),basePrice:q.baseprice,price:q.price,guildType:q.type,stock:q.stock,owned:q.owned,timeSeconds:q.timeSeconds,
  form:{available:form.available,reason:form.reason,options:form.options.map(o=>({count:o.count,label:o.label}))}};
}
