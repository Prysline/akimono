/** B82 original per-shop DragonBalance settlement log, after reset/expiry.
 * No IO, translation authority, period progression or publication.
 * D supplies the current individual DT row and trusted effective source
 * term[0], term[1], and l("ドラゴンレースの収支") result.
 */
import {createHash} from 'node:crypto';
import {reviewR4DragonBalance,projectR4DragonShopLedger} from './original-r4-dragon-balance.mjs';
const reviews=new WeakMap();
const fail=m=>{throw new RangeError('Scoped dragon shop ledger log: '+m)};
const sha=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const exact=(x,keys)=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
export function reviewDragonShopLedgerLog({periodSource,funcSource}={}){
 for(const [v,pin] of [[periodSource,'6183e88e9dd69a16606a1064c8084e9a1411dbd5'],[funcSource,'e7a8add7b0291901e71fe797783b664dff1568a0']]){
  if(typeof v!=='string'||sha(v)!==pin)fail('frozen source drift');
 }
 const ledger=reviewR4DragonBalance({periodSource});
 const token=Object.freeze({committable:false});reviews.set(token,ledger);return token;
}
function moneyString(num,prefix,suffix){
 // GetMoneyString coerces numeric first, inserts commas from the right,
 // including for negatives, then concatenates the two effective terms.
 const sign=num<0?'-':'',digits=String(Math.abs(num));
 return prefix+sign+digits.replace(/\B(?=(\d{3})+(?!\d))/g,',')+suffix;
}
/** Only a source projection for the current row AFTER UpdateResetBefore
 * and this row's expiry/CloseShop. No earlier snapshot can be substituted.
 * D owns proof of ordering and actual PushLog (before arithmetic) and
 * later DataWrite/history. Translation/terms are trusted inputs, not
 * browser text; this does not implement the locale or PushLog writer.
 */
export function projectDragonShopLedgerLog({review,currentShop,format}={}){
 const ledger=reviews.get(review);
 if(!ledger||!exact(format,['prefix','suffix','label'])||Object.values(format).some(v=>typeof v!=='string'))fail('reviewed effective source format required');
 const result=projectR4DragonShopLedger({reviewed:ledger,shops:[currentShop]});
 const logs=currentShop.dragon?[[0,currentShop.id,format.label+' '+moneyString(currentShop.dragon,format.prefix,format.suffix)]]:[];
 return {ok:true,committable:false,worldStateWritten:false,dataWrite:false,shop:result.shops[0],logs,
   stages:currentShop.dragon?['PushLog','money','drmoney',currentShop.dragon>0?'saletoday':'paytoday']:[],
   nextSourceStage:'prior-period-history'};
}
