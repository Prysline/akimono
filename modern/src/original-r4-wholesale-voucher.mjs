/** Pinned Standard Street global @@FUNCBUY for wholesale purchases only.
 * This is a local transaction projection; the shared market engine owns payment,
 * clipping, transport, wholesale write and CAS. No Perl execution at runtime.
 */
import {createHash} from 'node:crypto';
import {STANDARD_STREET_PROFILE} from './platform/street-rule-profiles.mjs';
const pins={buySource:'6ba8df9a733ed16c490389414cd94934fe1185ca',
  helperSource:'bb0244748088be0c5f1d24de7f9f7f05225278cb'};
const fail=message=>{throw new RangeError('R4 wholesale FUNCBUY: '+message);};
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const hash=s=>typeof s==='string'?createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex'):null;
const reviewed=new WeakMap();
export function reviewOriginalWholesaleVoucher({itemDsl,buySource,helperSource},profile=STANDARD_STREET_PROFILE){
  const itemPin=Object.entries(profile.contentPins).find(([file])=>file.endsWith('/inc-item-data.cgi'))?.[1];
  for(const [name,pin] of Object.entries({itemDsl:itemPin,...pins})){
    if(hash({itemDsl,buySource,helperSource}[name])!==pin)fail('frozen source drift '+name);
  }
  const steps=['$DT->{money}-=$num*$price;', '$DT->{paytoday}+=$num*$price;',
    'RequireFile("inc-item.cgi");','require "$ITEM_DIR/funcbuy.cgi" if $DEFINE_FUNCBUY;',
    'if($ITEM[$itemno]->{funcbuy})','SetWholeStore($DTS) if $id==0;',
    'RenewLog();','DataWrite();','DataCommitOrAbort();'];
  let prior=-1;
  for(const step of steps){const pos=buySource.indexOf(step,prior+1);if(pos<0)fail('buy-s order '+step);prior=pos;}
  const {key,itemId,limit,minTotal,sourceLine}=profile.wholesaleVoucher;
  const r=Object.freeze({key,source:'custom/inc-item-data.cgi:'+sourceLine,itemId,limit,minTotal,...(profile.wholesaleVoucher.drawAbove===undefined?{}:{drawn:true})});
  reviewed.set(r,profile);return r;
}
/** The sea street draws instead: draw is 0..999999 for rand(1000), and a win
 * is logged even when the store is full and nothing is added. */
export function drawWholesaleVoucher({review,owned,num,shopId,draw}){
  const rule=reviewed.get(review)?.wholesaleVoucher;
  if(rule?.drawAbove===undefined||!safe(owned)||owned>review.limit||!safe(num)||num<1||!safe(shopId)||shopId<1||!safe(draw)||draw>999999)
    fail('drawn voucher inputs');
  if(draw<=rule.drawAbove||num<=rule.moreThan)return {granted:0,calls:[]};
  const granted=Math.min(1,review.limit-owned);
  return {granted,calls:[[0,shopId,rule.logBefore+granted+rule.logAfter]]};
}
function drawnEffect(review,owned,num,shopId,draw){
  const {granted,calls}=drawWholesaleVoucher({review,owned,num,shopId,draw});
  return {reward:{source:review.source,itemId:review.itemId,requestedCount:calls.length,grantedCount:granted,
    stockBefore:owned,stockAfter:owned+granted},calls};
}
function effect(review,owned,total,shopId,num,draw){
  if(review?.drawn===true)return drawnEffect(review,owned,num,shopId,draw);
  if(!reviewed.has(review)||reviewed.get(review).wholesaleVoucher.drawAbove!==undefined||!safe(owned)||owned>review.limit||!safe(total)||!safe(shopId)||shopId<1)
    fail('reviewed voucher inventory/payment required');
  const {logBefore,logAfter}=reviewed.get(review).wholesaleVoucher;
  const requestedCount=Math.trunc(total/review.minTotal);
  const grantedCount=Math.min(requestedCount,review.limit-owned);
  return {reward:{source:review.source,itemId:review.itemId,requestedCount,grantedCount,
    stockBefore:owned,stockAfter:owned+grantedCount},
    calls:grantedCount?[[0,shopId,logBefore+grantedCount+logAfter]]:[]};
}
export function runReviewedWholesaleVoucher({review,key:callbackKey,phase,shop,wholesale,receipt,command}){
  if(!reviewed.has(review)||callbackKey!==review.key||phase!=='global'||
     receipt?.action!=='market-buy'||receipt.shopId!==shop?.id||receipt.itemId===review.itemId||
     !safe(receipt.purchasedCount)||receipt.purchasedCount<1||!safe(receipt.unitPrice)||
     receipt.totalPaid!==receipt.purchasedCount*receipt.unitPrice||
     receipt.totalPaid<review.minTotal||!Array.isArray(shop.item)||shop.item.length!==reviewed.get(review).itemCount||
     Object.hasOwn(receipt,'voucherReward')||Object.hasOwn(receipt,'originalBuyLogCalls'))
    fail('invalid global callback contract');
  const {reward,calls}=effect(review,shop.item[review.itemId-1],receipt.totalPaid,shop.id,receipt.purchasedCount,command?.draw);
  if(review.drawn&&!calls.length)return {shop,wholesale};
  const next={...shop,item:[...shop.item]};
  next.item[review.itemId-1]=reward.stockAfter;
  receipt.voucherReward=reward;
  receipt.originalBuyLogCalls=calls;
  return {shop:next,wholesale};
}
/** Verify the exact source callback effect against the committed ordinary
 * successor, then produce native PushLog rows. The source purchase message
 * itself remains the existing explicitly local adapter log.
 */
export function projectReviewedWholesaleVoucherLogRows({review,before,after,command,receipt,nowSeconds}){
  if(!reviewed.has(review)||command?.kind!=='market-buy'||receipt?.action!=='market-buy'||
     command.shopId!==before?.id||after?.id!==before.id||receipt.shopId!==before.id||
     command.itemId!==receipt.itemId||command.itemId===review.itemId||
     !safe(receipt.purchasedCount)||receipt.purchasedCount<1||!safe(receipt.unitPrice)||
     receipt.totalPaid!==receipt.purchasedCount*receipt.unitPrice||!safe(nowSeconds)||nowSeconds<1)
    fail('invalid source buy log identity');
  const {reward,calls}=effect(review,before.item[review.itemId-1],receipt.totalPaid,before.id,receipt.purchasedCount,command.draw);
  if(after.item[review.itemId-1]!==reward.stockAfter)fail('voucher successor mismatch');
  if(reward.requestedCount===0){
    if(Object.hasOwn(receipt,'voucherReward')||Object.hasOwn(receipt,'originalBuyLogCalls'))fail('below-threshold callback receipt');
    return [];
  }
  if(JSON.stringify(receipt.voucherReward)!==JSON.stringify(reward)||
     JSON.stringify(receipt.originalBuyLogCalls)!==JSON.stringify(calls))fail('voucher receipt/log mismatch');
  return calls.map(call=>[nowSeconds,...call].join('\t')+'\n').reverse();
}
