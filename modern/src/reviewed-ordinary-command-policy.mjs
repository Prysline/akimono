import {MAX_GOODS_ID} from './platform/street-rule-profiles.mjs';
import {isReviewedMultiGiftCommand} from './original-r4-stable-gift-use.mjs';
import {isReviewedMultiShowcaseCommand} from './original-r4-showcase-log.mjs';
import {isReviewedMultiSweepCommand} from './original-r4-sweep.mjs';
import {isOwnerActionKind,isOwnerActionCommand} from './original-r4-owner-actions.mjs';
import {isReviewedMultiMarketBuyCommand,isPurchaseDraw} from './market-buy-core.mjs';
/** Exact single-shop ordinary history schema. Actual effects are authorized
 * solely by the owning source registry and exact GameCore CAS replay. */
import {REQUEST_PUBLICATION_KIND,isReviewedRequestPublicationCommand} from './r4-reviewed-request-publication.mjs';
import {isReviewedWisCommand,isWisKind} from './r4-reviewed-wis-subdata.mjs';
import {isReviewedMultiDiscardCommand} from './original-r4-discard.mjs';
import {isRegistrationCommand} from './original-r4-account-registration-command.mjs';
import {isRenewingLogin} from './original-r4-owner-login.mjs';
import {isPasswordChangeCommand} from './original-r4-account-password-command.mjs';
import {isStableOwnerUseCommand} from './original-r4-stable-showcase-resize-use.mjs';
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const exact=(o,keys)=>Object.keys(o).sort().join(',')===keys.split(',').sort().join(',');
function reviewedBuy(c,street){
  const rule=int(c.itemId,1,MAX_GOODS_ID)?street.marketBuyRegistry?.getRule(c.itemId):null;
  return (Object.hasOwn(c,'observedAtSeconds')?street.reviewedMultiMarketBuy===true&&isReviewedMultiMarketBuyCommand(c):exact(c,'kind,expectedRevision,shopId,itemId,requestedCount,marketShelf,expectedPrice'+(Object.hasOwn(c,'draw')?',draw':'')))&&
    isPurchaseDraw(c)&&(street.marketBuy?.reviewedVoucher?.drawn===true)===Object.hasOwn(c,'draw')&&
    Boolean(rule)&&int(c.requestedCount,1)&&int(c.marketShelf,0,MAX_GOODS_ID)&&
    (rule.zeroPriceReviewed===true?c.expectedPrice===0:int(c.expectedPrice,1));
}
function reviewedShowcase(c){return exact(c,'kind,expectedRevision,shopId,shelf,itemId,per,priceOverride')&&int(c.shelf,0,7)&&int(c.itemId,0,MAX_GOODS_ID)&&int(c.per,1,200)&&int(c.priceOverride,0,999999999);}
export function isReviewedOrdinaryCommand(c,street){
  if(!c||typeof c!=='object'||Array.isArray(c)||!int(c.expectedRevision))return false;
  if(street.reviewedAccountRegistration===true){
    if(c.kind==='register-owner')return isRegistrationCommand(c);
    if(c.kind===REQUEST_PUBLICATION_KIND)return street.reviewedRequestPublication===true&&isReviewedRequestPublicationCommand(c,street.reviewedRequestCompletion===true);
    if(isWisKind(c.kind))return street.reviewedWisSubdata===true&&isReviewedWisCommand(c);
    if(c.kind==='use-item')return isStableOwnerUseCommand(c,street)||(street.reviewedMultiGift===true&&isReviewedMultiGiftCommand(c,street));
    if(c.kind==='market-buy')return street.reviewedStableMarketBuy===true&&int(c.shopId,100)&&reviewedBuy(c,street);
    if(c.kind==='edit-showcase')return street.reviewedStableShowcase===true&&int(c.shopId,100)&&
      (Object.hasOwn(c,'observedAtSeconds')?street.reviewedMultiShowcase===true&&isReviewedMultiShowcaseCommand(c):reviewedShowcase(c));
    if(c.kind==='sweep-shop')return street.reviewedSweep===true&&int(c.shopId,100)&&
      (Object.hasOwn(c,'observedAtSeconds')?street.reviewedMultiSweep===true&&isReviewedMultiSweepCommand(c):
       exact(c,'kind,expectedRevision,shopId,requestedHours')&&int(c.requestedHours,1));
    if(isOwnerActionKind(c.kind))return isOwnerActionCommand(c,street)&&(!Object.hasOwn(c,'observedAtSeconds')||street.reviewedMultiOwnerActions===true);
    if(c.kind==='discard-item')return street.reviewedDiscard===true&&int(c.shopId,100)&&
      (Object.hasOwn(c,'observedAtSeconds')?street.reviewedMultiDiscard===true&&isReviewedMultiDiscardCommand(c):
       exact(c,'kind,expectedRevision,shopId,itemId,count')&&int(c.itemId,1,MAX_GOODS_ID)&&int(c.count,1));
    if(c.kind==='change-owner-password')return street.reviewedAccountPasswordChange===true&&int(c.shopId,100)&&isPasswordChangeCommand(c);
    return c.kind==='owner-login'&&int(c.shopId,100)&&(isRenewingLogin(c)||exact(c,'kind,expectedRevision,shopId'))&&street.reviewedOwnerLogin===true;
  }
  if(c.shopId!==1)return false;
  const common='kind,expectedRevision,shopId,';
  switch(c.kind){
    case 'open-shop':return exact(c,common+'ownerName,shopName')&&typeof c.ownerName==='string'&&typeof c.shopName==='string';
    case 'market-buy':return reviewedBuy(c,street);
    case 'edit-showcase':return reviewedShowcase(c);
    case 'owner-login':return street.reviewedOwnerLogin===true&&exact(c,'kind,expectedRevision,shopId');
    case 'change-owner-password':return street.reviewedAccountPasswordChange===true&&exact(c,'kind,expectedRevision,shopId');
    case 'sweep-shop':return street.reviewedSweep===true&&exact(c,common+'requestedHours')&&int(c.requestedHours,1);
    case 'discard-item':return exact(c,common+'itemId,count')&&int(c.itemId,1,MAX_GOODS_ID)&&int(c.count,1);
    case 'use-item':{
      const draws=Object.hasOwn(c,'randomDraws');
      return exact(c,common+'itemId,useId,requestedCount'+(draws?',randomDraws':''))&&int(c.itemId,1,MAX_GOODS_ID)&&int(c.useId)&&
        Boolean(street.useItem?.getRule(c.itemId,c.useId))&&int(c.requestedCount,1)&&
        (!draws||(Array.isArray(c.randomDraws)&&c.randomDraws.length>=1&&c.randomDraws.length<=128&&c.randomDraws.every(n=>int(n,0,999999))));
    }
    default:return false;
  }
}
