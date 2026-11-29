/** The stable account may execute only the source-pinned deterministic gift
 * exchange here. No generic USE authority or callback/log approximation. */
import {createHash} from 'node:crypto';
const pins={submitSource:'bf895cb9c4672fe984cc9be352d52a856d3ac4e3',useSource:'1bf4537cc41e344c144d840d43175c4c232765bb',wholeSource:'778badaf157326bcfd1f8fa1e310d94f94995eb3',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb'};
const fail=()=>{throw new RangeError('R4 stable gift: exact source recipe required');};
export function reviewStableGiftUseSources({rule,...sources}){
  for(const [k,pin] of Object.entries(pins)){
    const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==pin)fail();
  }
  const material=(rows)=>rows?.map(x=>[x.itemId,x.countPerUse,x.probabilityPermille]);
  if(rule?.itemId!==79||rule.useId!==0||rule.time!==1800||rule.money!==0||rule.marketCodec!=='gift'||
     JSON.stringify(material(rule.uses))!=='[[79,2,1000]]'||JSON.stringify(material(rule.creates))!=='[[12,1,1000],[9,1,1000],[14,1,1000]]'||
     rule.beforeCallback||rule.afterCallback||rule.inlineCallback||rule.experienceCallback)fail();
  return true;
}
export function isStableGiftUseCommand(c,street){
  return street?.reviewedStableGiftUse===true&&c&&typeof c==='object'&&!Array.isArray(c)&&
    Object.keys(c).sort().join(',')==='expectedRevision,itemId,kind,requestedCount,shopId,useId'&&
    c.kind==='use-item'&&c.itemId===79&&c.useId===0&&Number.isSafeInteger(c.shopId)&&c.shopId>=100&&
    Number.isSafeInteger(c.expectedRevision)&&c.expectedRevision>=0&&Number.isSafeInteger(c.requestedCount)&&c.requestedCount>=1;
}
