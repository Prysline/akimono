/** The stable account may execute only the source-pinned deterministic gift
 * exchange here. No generic USE authority or callback/log approximation. */
import {createHash} from 'node:crypto';
const pins={submitSource:'bf895cb9c4672fe984cc9be352d52a856d3ac4e3',useSource:'1bf4537cc41e344c144d840d43175c4c232765bb',wholeSource:'778badaf157326bcfd1f8fa1e310d94f94995eb3',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb'};
const fail=()=>{throw new RangeError('R4 stable gift: exact source recipe required');};
export function reviewStableGiftUseSources({rule,variants=null,...sources}){
  for(const [k,pin] of Object.entries(pins)){
    const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==pin)fail();
  }
  const material=(rows)=>rows?.map(x=>[x.itemId,x.countPerUse,x.probabilityPermille]);
  if(rule?.itemId!==79||rule.useId!==0||rule.time!==1800||rule.money!==0||rule.marketCodec!=='gift'||
     JSON.stringify(material(rule.uses))!=='[[79,2,1000]]'||JSON.stringify(material(rule.creates))!=='[[12,1,1000],[9,1,1000],[14,1,1000]]'||
     rule.beforeCallback||rule.afterCallback||rule.inlineCallback||rule.experienceCallback)fail();
  if(variants!==null){
    const expected=[[5,[15,16,17]],[10,[20,21,22,23]],[2,[37]],[1,[25]]];
    if(!Array.isArray(variants)||variants.length!==4||variants.some((v,i)=>
      v?.itemId!==79||v.useId!==i+1||v.time!==1800||v.money!==0||v.marketCodec!=='gift'||
      JSON.stringify(material(v.uses))!==JSON.stringify([[79,expected[i][0],1000]])||
      JSON.stringify(material(v.creates))!==JSON.stringify(expected[i][1].map(id=>[id,1,1000]))||
      v.beforeCallback||v.afterCallback||v.inlineCallback||v.experienceCallback))fail();
  }
  return true;
}
export function isStableGiftUseCommand(c,street){
  return street?.reviewedStableGiftUse===true&&c&&typeof c==='object'&&!Array.isArray(c)&&
    Object.keys(c).sort().join(',')==='expectedRevision,itemId,kind,requestedCount,shopId,useId'&&
    c.kind==='use-item'&&c.itemId===79&&(c.useId===0||(street.reviewedStableGiftVariants===true&&Number.isSafeInteger(c.useId)&&c.useId>=1&&c.useId<=4))&&Number.isSafeInteger(c.shopId)&&c.shopId>=100&&
    Number.isSafeInteger(c.expectedRevision)&&c.expectedRevision>=0&&Number.isSafeInteger(c.requestedCount)&&c.requestedCount>=1;
}

/** Narrow clocked source-reviewed gift exchanges. No callback or RNG admission. */
export function isReviewedMultiGiftCommand(c,street){
 return street?.reviewedStableGiftUse===true&&c&&Object.getPrototypeOf(c)===Object.prototype&&
  Object.keys(c).sort().join(',')==='expectedRevision,itemId,kind,observedAtSeconds,requestedCount,shopId,useId'&&
  c.kind==='use-item'&&c.itemId===79&&(c.useId===0||(street.reviewedStableGiftVariants===true&&Number.isSafeInteger(c.useId)&&c.useId>=1&&c.useId<=4))&&Number.isSafeInteger(c.shopId)&&c.shopId>=100&&
  Number.isSafeInteger(c.expectedRevision)&&c.expectedRevision>=0&&Number.isSafeInteger(c.observedAtSeconds)&&c.observedAtSeconds>=0&&
  Number.isSafeInteger(c.requestedCount)&&c.requestedCount>=1;
}
