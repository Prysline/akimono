/** Original item-s result presentation, not a USE executor.
 * Input must be the authoritative committed receipt and its exact owner row.
 * No command, RNG, ledger, receipt schema, history or HTTP changes. */
import {createHash} from 'node:crypto';
import {streetSourcePins,streetProfileOf} from './platform/street-rule-profiles.mjs';
import {parseDsl} from './parse-dsl.mjs';
import {formatOriginalBalanceDuration} from './original-r4-balance-view.mjs';
const pins={submitSource:'bf895cb9c4672fe984cc9be352d52a856d3ac4e3',useSource:'1bf4537cc41e344c144d840d43175c4c232765bb',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',compilerSource:'1da8cce1e76ad6159325a37faec68efaa82c7f69',calcSource:'586354a9a300e26d0e12a4efa512fa25760e3197',readSource:'e7a8add7b0291901e71fe797783b664dff1568a0',localeSource:'a512f6887cee214e66828769a382ad2b18bcd5b3'};
const reviews=new WeakMap(),fail=m=>{throw new RangeError('R4 original USE result: '+m)},nat=n=>Number.isSafeInteger(n)&&n>=0;
const field=(b,k)=>b.fields[k]?.at(-1)?.value;
const truth=s=>s!==null&&s!==undefined&&s!==''&&s!=='0';
export function reviewOriginalUseResult(sources){
 for(const [k,sha] of Object.entries(streetSourcePins(pins,streetProfileOf(pins,sources)))){
  const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
 }
 const profile=streetProfileOf(pins,sources),parsed=parseDsl(sources.itemDsl,'custom/inc-item-data.cgi');
 if(parsed.issues.length||parsed.counts.items!==profile.itemCount||parsed.counts.uses!==profile.sourceCounts.uses)fail('source catalog');
 const items=new Map(),uses=new Map(),labels={};
 const defaultScale=field(parsed.blocks.find(b=>b.kind==='DEFINE'),'scale');
 for(const b of parsed.blocks.filter(b=>b.kind==='ITEM')){
  const id=Number(field(b,'no')),name=field(b,'name'),scale=field(b,'scale')??defaultScale;
  if(!nat(id)||id<1||id>profile.itemCount||items.has(id)||!name||!scale)fail('source item metadata');
  items.set(id,{name,scale});
  let useScale=scale;
  for(const [useId,u] of parsed.blocks.filter(u=>u.kind==='USE'&&u.ownerItemLine===b.startLine).entries()){
   useScale=field(u,'scale')??useScale;
   uses.set(id+':'+useId,{scale:useScale});
  }
 }
 if(items.size!==profile.itemCount||uses.size!==profile.sourceCounts.uses)fail('source metadata count');
 for(const key of ['結果','実行できませんでした','費用','時間#A','入手','消費','残%1','これ以上持てないので%1を%2%3破棄しました']){
  const marker='msgid '+JSON.stringify(key)+'\nmsgstr ',i=sources.localeSource.indexOf(marker);
  if(i<0)fail('source locale '+key);
  labels[key]=JSON.parse(sources.localeSource.slice(i+marker.length).split('\n')[0]);
 }
 const reviewed=Object.freeze({source:'r4-frozen-use-result.v1',itemCount:profile.itemCount,useCount:profile.sourceCounts.uses,currencyPrefix:profile.currencyPrefix});reviews.set(reviewed,{items,uses,labels});return reviewed;
}
const money=(n,sign)=>sign+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const msg=(labels,key,...values)=>labels[key].replace(/%([1-9])/g,(_,n)=>String(values[Number(n)-1]));
function messages(rows){
 if(!Array.isArray(rows)||rows.some(s=>s!==null&&typeof s!=='string'))fail('source message rows');
 return rows.filter(truth);
}
/** Zero count describes only the original result message; it does not authorize
 * committing a denied modern request. Rows preserve original order/duplicates,
 * including zero retained outputs and final stock after all callbacks. */
export function describeOriginalUseResult({reviewed,receipt,shop}){
 const data=reviews.get(reviewed);
 if(!data||receipt?.action!=='use-item'||!nat(receipt.shopId)||!receipt.shopId||
    !nat(receipt.itemId)||!nat(receipt.useId)||!nat(receipt.effectiveCount))fail('source receipt identity');
 const {items,uses,labels}=data,use=uses.get(receipt.itemId+':'+receipt.useId);
 if(!use)fail('source USE identity');
 const base={source:reviewed.source,title:labels['結果'],itemId:receipt.itemId,useId:receipt.useId,effectiveCount:receipt.effectiveCount};
 if(!receipt.effectiveCount)return {...base,performed:false,lines:[{kind:'message',text:labels['実行できませんでした']}]};
 if(shop?.id!==receipt.shopId||shop.status!==1||!Array.isArray(shop.item)||shop.item.length!==reviewed.itemCount||!shop.item.every(nat)||
    !nat(receipt.moneySpent)||!nat(receipt.timeSpentSeconds)||!nat(receipt.useTimeSeconds)||
    receipt.timeSpentSeconds!==receipt.useTimeSeconds*receipt.effectiveCount||
    !Object.hasOwn(receipt,'originalResultNg'))fail('committed full-commerce result required');
 function rows(raw){
  if(!Array.isArray(raw))fail('source result rows');
  return raw.map(pair=>{
   if(!Array.isArray(pair)||pair.length!==2||!items.has(pair[0])||!nat(pair[1]))fail('source item tuple');
   const [itemId,count]=pair,{name,scale}=items.get(itemId),remaining=shop.item[itemId-1];
   return {itemId,name,scale,count,remaining,remainingText:msg(labels,'残%1',remaining)};
  });
 }
 const acquired=rows(receipt.originalAddItem),consumed=rows(receipt.originalUseItem),discarded=rows(receipt.discarded);
 const lines=[],message=text=>{
  if(text!==null&&text!==undefined&&typeof text!=='string')fail('source result message');
  if(truth(text))lines.push({kind:'message',text});
 };
 message(receipt.originalFunctionReturn);
 lines.push({kind:'count',text:String(receipt.effectiveCount)+use.scale,count:receipt.effectiveCount,scale:use.scale});
 if(receipt.moneySpent)lines.push({kind:'money',text:labels['費用']+':'+money(receipt.moneySpent,reviewed.currencyPrefix),amount:receipt.moneySpent});
 lines.push({kind:'time',text:labels['時間#A'].replaceAll('#A','')+':'+formatOriginalBalanceDuration(receipt.timeSpentSeconds),seconds:receipt.timeSpentSeconds});
 for(const text of messages(receipt.originalAddMsg))message(text);
 if(acquired.length){
  message(receipt.originalResultOk);
  for(const row of discarded)message(msg(labels,'これ以上持てないので%1を%2%3破棄しました',row.name,row.count,row.scale));
  lines.push({kind:'acquired',label:labels['入手'],rows:acquired,text:labels['入手']+':'+acquired.map(r=>r.name+' +'+r.count+' ('+r.remainingText+') ').join('')});
 }else message(receipt.originalResultNg);
 for(const text of messages(receipt.originalUseMsg))message(text);
 if(consumed.length)lines.push({kind:'consumed',label:labels['消費'],rows:consumed,text:labels['消費']+':'+consumed.map(r=>r.name+' -'+r.count+' ('+r.remainingText+') ').join('')});
 return {...base,performed:true,shopId:shop.id,lines};
}
