/** D82 #13 stable account authorization, exact source callback log boundary.
 * Money, time, clipping and inventory remain owned by the shared USE core. */
import {createHash} from 'node:crypto';
import {formatOriginalMoneyFixture} from './original-inline-work-showcase-model.mjs';
import {originalSourceUseClock} from './shared-use-experience.mjs';
const pins={submitSource:'bf895cb9c4672fe984cc9be352d52a856d3ac4e3',useSource:'1bf4537cc41e344c144d840d43175c4c232765bb',wholeSource:'778badaf157326bcfd1f8fa1e310d94f94995eb3',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',helperSource:'bb0244748088be0c5f1d24de7f9f7f05225278cb',logSource:'0f9143c49d1552233f27754e3937e1cdc2740f0a',configSource:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'};
const fail=()=>{throw new RangeError('R4 stable book work: exact source and receipt required');};
const source='original-reviewed-book-work-inline';
const int=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
function exactRule(r,i){
 return r?.supported===true&&r.itemId===13&&r.useId===i&&r.source===source&&r.sourceFile==='custom/inc-item-data.cgi'&&
 r.marketCodec==='source-sparse'&&r.requiresOwnedItem===true&&r.ownedMaximum===1&&r.money===0&&
 r.time===(i+1)*7200&&r.exptime===r.time&&Array.isArray(r.uses)&&r.uses.length===0&&Array.isArray(r.creates)&&r.creates.length===0&&
 r.jobTimeModifier?.job==='peddle'&&r.jobTimeModifier.numerator===2&&r.jobTimeModifier.denominator===3&&
 r.inlineCallback?.kind==='book-work'&&r.inlineCallback.param===(i===0?3000:10000)&&
 !r.beforeCallback&&!r.afterCallback&&!r.experienceCallback;
}
export function reviewStableBookWorkUses({rules,...sources}){
 for(const [k,pin] of Object.entries(pins)){
  const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==pin)fail();
 }
 if(!sources.helperSource.includes('main::PushLog($_[0],$_[1],$_[2]);')||
 !sources.helperSource.includes('return &main::GetMoneyString;')||
 !sources.logSource.includes('unshift(@LOG,"$NOW_TIME\\t$mode\\t$id\\t$msg\\n");')||
 !Array.isArray(rules)||rules.length!==2||!rules.every(exactRule))fail();
 // A43 source review: frozen _config.cgi @term[0] is a literal backslash.
 return Object.freeze({moneyPrefix:'\\'});
}
export function isStableBookWorkUseCommand(c,street){
 return Boolean(street?.reviewedStableBookWork===true&&c&&typeof c==='object'&&!Array.isArray(c)&&
 Object.keys(c).sort().join(',')==='expectedRevision,itemId,kind,requestedCount,shopId,useId'&&
 c.kind==='use-item'&&c.itemId===13&&int(c.useId)&&c.useId<=1&&int(c.requestedCount,1)&&int(c.shopId,100)&&int(c.expectedRevision));
}
export function projectStableBookWorkLogRows({street,command,receipt,before,after,nowSeconds}){
 if(!isStableBookWorkUseCommand(command,street)||!int(nowSeconds)||before?.id!==command.shopId||after?.id!==command.shopId||
 before.shopname!==after.shopname||before.item?.[12]!==1||after.item?.[12]!==1)fail();
 const rule=street.useItem?.getRule(13,command.useId);
 if(!exactRule(rule,command.useId)||receipt?.action!=='use-item'||receipt.source!==source||receipt.shopId!==command.shopId||
 receipt.itemId!==13||receipt.useId!==command.useId||receipt.requestedCount!==command.requestedCount||
 !int(receipt.effectiveCount,1)||receipt.effectiveCount>command.requestedCount||
 receipt.moneySpent!==0||receipt.randomDrawsUsed!==0||!receipt.callbackOrder?.includes('source-inline-callback'))fail();
 const earned=rule.inlineCallback.param*receipt.effectiveCount;
 const seconds=originalSourceUseClock({rule,job:before.job??'',experience:before.exp?.['13']??0}).seconds;
 if(!int(earned,1)||receipt.moneyEarned!==earned||after.money!==before.money+earned||
 receipt.timeSpentSeconds!==seconds*receipt.effectiveCount||
 after.time!==Math.max(before.time,nowSeconds-259200)+receipt.timeSpentSeconds||
 after.paytoday!==before.paytoday||after.job!==before.job||
 JSON.stringify(before.item)!==JSON.stringify(after.item)||
 JSON.stringify(before.exp??{})!==JSON.stringify(after.exp??{}))fail();
 const message=formatOriginalMoneyFixture(earned,{prefix:'\\',suffix:''})+'稼ぎました';
 const expected=[[0,command.shopId,'バイトし、'+message],[3,0,after.shopname+'がバイトしたようです']];
 if(receipt.originalFunctionReturn!==message||JSON.stringify(receipt.originalInlineLogCalls)!==JSON.stringify(expected)||
 expected.some(r=>/[\r\n\t]/.test(r[2])))fail();
 return expected.reverse().map(row=>[nowSeconds,...row].join('\t')+'\n');
}
