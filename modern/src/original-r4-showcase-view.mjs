import {MAX_GOODS_ID,isGoodsCount} from './platform/street-rule-profiles.mjs';
import {selectOriginalOwnerReadShop} from './original-r4-owner-read-scope.mjs';
/** Frozen inc-sc.cgi shelf tax projection, independent shop only. */
import {createHash} from 'node:crypto';
import {calculateSourceSaleTax} from './shared-source-sale-tax.mjs';
import {isReviewedNormalCommerceItems} from './reviewed-normal-commerce-items.mjs';
const pins={showcaseViewSource:'2e328443f3f83bd862f56a540e1357b31917651d',saleTaxSource:'b39400d7dc0ab80062c392ae2bbc923e24ecacf8',detailSource:'9a83d26fb29edee4032958f1e6de837a250f3384',configSource:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'};
const reviews=new WeakSet();
const fail=m=>{throw new RangeError('R4 showcase view: '+m)};
export function reviewOriginalShowcaseView(sources){
 for(const [k,sha] of Object.entries(pins)){
  const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
 }
 const reviewed=Object.freeze({source:'r4-frozen-inc-sc.v1'});reviews.add(reviewed);return reviewed;
}
export function describeOriginalShowcase({reviewed,world,normalCommerce,ownerId=null,effectiveTaxRate=0}){
 const shop=selectOriginalOwnerReadShop({world,ownerId});
 if(!reviews.has(reviewed)||!isReviewedNormalCommerceItems(normalCommerce)||!shop)fail('source shelf input');
 const mode=shop.taxmode??0;
 if(![0,1,2].includes(mode)||Number(world.market.originalBootstrapMeta.split(',')[3])!==0)fail('independent source tax context');
 const rows=shop.showcase.map((itemId,shelf)=>{
  if(!itemId)return {shelf,itemId,taxRate:null,tax:null};
  const basePrice=normalCommerce.items[itemId-1].price;
  return {shelf,itemId,...calculateSourceSaleTax({basePrice,count:1,totalPrice:shop.price[shelf],plusTaxRate:effectiveTaxRate})};
 });
 return {source:reviewed.source,taxModeLabel:['','（免稅）','（倍稅）'][mode],rows};
}

/** Full authenticated owner inc-sc read view. D resolves effective GetUserTaxRate
 * with B's fiscal authority; only existing source GetSaleTax is evaluated here.
 * Links are data, not HTTP grants, and never include credentials. */
export function describeOriginalOwnerShowcase({reviewed,shop,normalCommerce,effectiveTaxRate,mobile=false,back='sc'}){
 const nat=n=>Number.isSafeInteger(n)&&n>=0;
 if(!reviews.has(reviewed)||!isReviewedNormalCommerceItems(normalCommerce)||!shop||shop.status!==1||!nat(shop.id)||!shop.id||
    !nat(effectiveTaxRate)||effectiveTaxRate>80||typeof mobile!=='boolean'||!['main','sc'].includes(back)||
    ![0,1,2].includes(shop.taxmode??0)||(shop.taxmode===1&&effectiveTaxRate!==0)||
    !nat(shop.showcasecount)||shop.showcasecount<1||shop.showcasecount>8||
    !Array.isArray(shop.showcase)||!Array.isArray(shop.price)||!Array.isArray(shop.item)||!isGoodsCount(shop.item.length)||
    shop.showcase.length!==shop.showcasecount||shop.price.length!==shop.showcasecount)fail('authenticated source shelf input');
 const rows=shop.showcase.map((itemId,shelf)=>{
  if(!nat(itemId)||itemId>MAX_GOODS_ID||!nat(shop.price[shelf]))fail('source shelf row');
  if(!itemId)return {shelf,itemId,stock:0,itemLink:null,removeLink:null};
  const item=normalCommerce.items[itemId-1],price=shop.price[shelf],stock=shop.item[itemId-1],soldToday=shop.itemtoday?.[itemId]??0,soldYesterday=shop.itemyesterday?.[itemId]??0;
  if(![stock,soldToday,soldYesterday].every(nat)||!item||item.flag.includes('s')||price<1)fail('source displayed ITEM');
  return {shelf,itemId,price,standardPrice:item.price,stock,soldToday,soldYesterday,
   ...calculateSourceSaleTax({basePrice:item.price,count:1,totalPrice:price,plusTaxRate:effectiveTaxRate}),
   itemLink:stock?{kind:'item',no:itemId,sc:shelf+1,pr:price,bk:back}:null,
   removeLink:{kind:'sc-s',item:0,no:shelf,bk:'sc'}};
 });
 return {source:'r4-frozen-inc-sc-owner.v1',shopId:shop.id,mobile,showcaseCount:shop.showcasecount,
  taxModeLabel:['','（免稅）','（倍稅）'][shop.taxmode??0],rows};
}
