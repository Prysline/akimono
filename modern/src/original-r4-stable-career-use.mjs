/** F70 candidate: authorize only the existing A source-reviewed #78 USE
 * through D's ordinary account CAS and history/disk finalizer. No new rules. */
import {createHash} from 'node:crypto';
import {projectOriginalCareerChange} from './original-inline-career-change-model.mjs';
import {originalSourceUseClock} from './shared-use-experience.mjs';
const pins={submitSource:'bf895cb9c4672fe984cc9be352d52a856d3ac4e3',useSource:'1bf4537cc41e344c144d840d43175c4c232765bb',wholeSource:'778badaf157326bcfd1f8fa1e310d94f94995eb3',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',helperSource:'bb0244748088be0c5f1d24de7f9f7f05225278cb',logSource:'0f9143c49d1552233f27754e3937e1cdc2740f0a',configSource:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'};
const fail=()=>{throw new RangeError('F70 stable career: exact source and receipt required');};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const int=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
function exactRule(r,i){
 return r?.supported===true&&r.itemId===78&&r.useId===i&&r.source==='original-reviewed-career-change-inline'&&r.sourceFile==='custom/inc-item-data.cgi'&&r.marketCodec==='source-sparse'&&
 r.requiresOwnedItem===true&&r.ownedMaximum===1&&r.singleUseOnly===true&&r.money===0&&r.time===10800&&r.exptime===10800&&
 same(r.uses?.map(x=>[x.itemId,x.countPerUse,x.probabilityPermille]),[[78,1,1000]])&&r.creates?.length===0&&
 r.inlineCallback?.kind==='career-change'&&!r.beforeCallback&&!r.afterCallback&&!r.experienceCallback;
}
export function reviewStableCareerUses({rules,...sources}){
 for(const [k,pin] of Object.entries(pins)){const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==pin)fail();}
 if(!Array.isArray(rules)||rules.length!==14||!rules.every(exactRule)||
 !sources.helperSource.includes('main::PushLog($_[0],$_[1],$_[2]);')||
 !sources.logSource.includes('unshift(@LOG,"$NOW_TIME\\t$mode\\t$id\\t$msg\\n");'))fail();
 return true;
}
export function isStableCareerUseCommand(c,street){
 return Boolean(street?.reviewedStableCareerChange===true&&c&&typeof c==='object'&&!Array.isArray(c)&&
 Object.keys(c).sort().join(',')==='expectedRevision,itemId,kind,requestedCount,shopId,useId'&&
 c.kind==='use-item'&&c.itemId===78&&int(c.useId)&&c.useId<=13&&c.requestedCount===1&&int(c.shopId,100)&&int(c.expectedRevision));
}
export function projectStableCareerLogRows({street,command,receipt,before,after,nowSeconds}){
 if(!isStableCareerUseCommand(command,street)||!int(nowSeconds)||before?.id!==command.shopId||after?.id!==command.shopId||
 before.status!==1||after.status!==1||before.item?.[77]!==1||after.item?.[77]!==0)fail();
 const rule=street.useItem?.getRule(78,command.useId);
 if(!exactRule(rule,command.useId)||receipt?.action!=='use-item'||receipt.source!==rule.source||receipt.shopId!==command.shopId||receipt.itemId!==78||
 receipt.useId!==command.useId||receipt.requestedCount!==1||receipt.effectiveCount!==1||receipt.randomDrawsUsed!==0||receipt.moneySpent!==0||
 !same(receipt.originalUseItem,[[78,1]])||!same(receipt.originalAddItem,[])||!same(receipt.discarded,[])||!receipt.callbackOrder?.includes('source-inline-callback'))fail();
 const names=Array.from({length:79},(_,i)=>street.catalog.items.find(x=>x.id===i+1)?.name);
 // Reuse the already source-differenced callback; no second EXP formula.
 const expected=projectOriginalCareerChange({rule,shop:before,sourceItemNames:names});
 const seconds=originalSourceUseClock({rule,job:before.job??'',experience:before.exp?.['78']??0}).seconds;
 const inventory=[...before.item];inventory[77]--;
 if(!same(inventory,after.item)||!same(expected.exp,after.exp)||expected.job!==after.job||before.money!==after.money||
 before.paytoday!==after.paytoday||before.rank!==after.rank||receipt.timeSpentSeconds!==seconds||
 after.time!==Math.max(before.time,nowSeconds-259200)+seconds||receipt.originalFunctionReturn!==expected.returned||
 !same(receipt.originalInlineLogCalls,expected.logCalls)||expected.logCalls.some(r=>r[0]!==0||r[1]!==command.shopId||/[\r\n\t]/.test(r[2])))fail();
 return [...expected.logCalls].reverse().map(r=>[nowSeconds,...r].join('\t')+'\n');
}
