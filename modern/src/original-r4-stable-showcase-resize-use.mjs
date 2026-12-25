/** D81: opt-in stable-owner #63 USE. All economic and inventory effects
 * remain in the existing shared USE core; only exact command/log eligibility. */
import {createHash} from 'node:crypto';
import {isStableGiftUseCommand} from './original-r4-stable-gift-use.mjs';
import {isStableCareerUseCommand} from './original-r4-stable-career-use.mjs';
import {isStableBookWorkUseCommand} from './original-r4-stable-book-work-use.mjs';
const pins={submitSource:'bf895cb9c4672fe984cc9be352d52a856d3ac4e3',useSource:'1bf4537cc41e344c144d840d43175c4c232765bb',wholeSource:'778badaf157326bcfd1f8fa1e310d94f94995eb3',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',helperSource:'bb0244748088be0c5f1d24de7f9f7f05225278cb',logSource:'0f9143c49d1552233f27754e3937e1cdc2740f0a',configSource:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'};
const fail=()=>{throw new RangeError('R4 stable showcase resize: exact source and receipt required');};
const source='original-reviewed-showcase-resize-use';
function exactRule(r,i){
 return r?.supported===true&&r.itemId===63&&r.useId===i&&r.source===source&&r.sourceFile==='custom/inc-item-data.cgi'&&
 r.marketCodec==='source-sparse'&&r.singleUseOnly===true&&r.time===(i+1)*1800&&r.exptime===(i+1)*1800&&r.money===(i+1)*10000&&
 JSON.stringify(r.uses?.map(x=>[x.itemId,x.countPerUse,x.probabilityPermille]))==='[[63,1,1000]]'&&Array.isArray(r.creates)&&r.creates.length===0&&
 r.inlineCallback?.kind==='showcase-resize'&&r.inlineCallback.newCount===i+1&&!r.beforeCallback&&!r.afterCallback&&!r.experienceCallback;
}
export function reviewStableShowcaseResizeUses({rules,...sources}){
 for(const [k,pin] of Object.entries(pins)){
  const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==pin)fail();
 }
 if(!sources.helperSource.includes('main::PushLog($_[0],$_[1],$_[2]);')||!Array.isArray(rules)||rules.length!==8||!rules.every(exactRule))fail();
 return true;
}
export function isStableShowcaseResizeUseCommand(c,street){
 return Boolean(street?.reviewedStableShowcaseResize===true&&c&&typeof c==='object'&&!Array.isArray(c)&&
 Object.keys(c).sort().join(',')==='expectedRevision,itemId,kind,requestedCount,shopId,useId'&&
 c.kind==='use-item'&&c.itemId===63&&Number.isSafeInteger(c.useId)&&c.useId>=0&&c.useId<=7&&c.requestedCount===1&&
 Number.isSafeInteger(c.shopId)&&c.shopId>=100&&Number.isSafeInteger(c.expectedRevision)&&c.expectedRevision>=0);
}
export function isStableOwnerUseCommand(c,street){return Boolean(isStableGiftUseCommand(c,street)||isStableShowcaseResizeUseCommand(c,street)||isStableBookWorkUseCommand(c,street)||isStableCareerUseCommand(c,street));}
export function projectStableShowcaseResizeLogRows({street,command,receipt,before,after,nowSeconds}){
 if(!isStableShowcaseResizeUseCommand(command,street)||!exactRule(street.useItem?.getRule(63,command.useId),command.useId)||
 !Number.isSafeInteger(nowSeconds)||nowSeconds<0||before?.id!==command.shopId||after?.id!==command.shopId||before.shopname!==after.shopname||
 receipt?.action!=='use-item'||receipt.source!==source||receipt.shopId!==command.shopId||receipt.itemId!==63||receipt.useId!==command.useId||
 receipt.effectiveCount!==1||receipt.randomDrawsUsed!==0||!receipt.callbackOrder?.includes('source-inline-callback')||
 receipt.showcaseCountBefore!==before.showcasecount||receipt.showcaseCountAfter!==after.showcasecount||after.showcasecount!==command.useId+1)fail();
 // Original item::WriteLog forwards three args to main::PushLog. PushLog
 // unshifts each row, so preserve reverse invocation order in the log file.
 const n=after.showcasecount, message='展示架已經改成'+n+'個了';
 const expected=[[0,command.shopId,message],[3,0,after.shopname+'的展示架已經變成'+n+'個了']];
 if(JSON.stringify(receipt.originalInlineLogCalls)!==JSON.stringify(expected)||receipt.originalFunctionReturn!==message||expected.some(r=>/[\r\n\t]/.test(r[2])))fail();
 return expected.reverse().map(row=>[nowSeconds,...row].join('\t')+'\n');
}
