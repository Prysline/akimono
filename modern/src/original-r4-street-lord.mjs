/** A street with a lord, a tax rate or a rebellion, inside one source Turn:
 * inc-period.cgi RebelRobin, GetUserTaxRate at each sale and the rebel EVENT.
 * The arithmetic is the already reviewed one; this file binds it to the
 * street-wide coordinator. Pure projection, no file or WorldState access. */
import {STANDARD_STREET_PROFILE} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {reviewR4RebelNow,projectR4RebelNow} from './original-r4-rebel-now.mjs';
import {reviewR4RebelPeriodTrigger,projectR4RebelPeriodTrigger} from './original-r4-rebel-period-trigger.mjs';
import {parseArmyFile,serializeArmyFile} from './original-r4-army-files.mjs';
const reviews=new WeakMap();
const fail=m=>{throw new RangeError('R4 street lord: '+m)};
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const DETAIL='9a83d26fb29edee4032958f1e6de837a250f3384';
export const EMPTY_ARMY_FILE='\n\n';
const names=['leader','money','in','out','develop','devem','safety','safem','army','robina','robinb'];
const pick=town=>Object.fromEntries(names.map(k=>[k,town[k]]));
const money=prefix=>n=>prefix+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
// The frozen zh_TW wording of the three RebelRobin announcements.
const wording=[['が不穏な動きを見せています。','已經開始出現不穩定的跡象了。'],
 ['が街に攻め込み，反乱を起こしました！','入侵了街道，叛亂發生了！'],
 ['が攻める時機をうかがっているようです。','似乎在等待合適的攻擊時機。']];
const localize=text=>{const w=wording.find(([ja])=>text.endsWith(ja));if(!w)fail('unknown period announcement');return text.slice(0,-w[0].length)+w[1]};

export function reviewR4StreetLord({compiledCatalog,rebelDsl,turnSource,periodSource,detailSource,configSource},profile=STANDARD_STREET_PROFILE){
  if(typeof detailSource!=='string'||blob(detailSource)!==DETAIL)fail('source drift GetUserTaxRate');
  const one=k=>configSource?.match(new RegExp('^\\$'+k+"\\s*='([^'\\r\\n]+)';",'m'))?.[1];
  const balJob=one('BAL_JOB'),balName=one('BAL_NAME');
  if(!balJob||!balName)fail('source rebel names');
  const now=reviewR4RebelNow({compiledCatalog,rebelDsl,turnSource,periodSource});
  const token=Object.freeze({committable:false});
  reviews.set(token,{now,trigger:reviewR4RebelPeriodTrigger({periodSource,reviewedRebelNow:now}),balJob,balName,formatMoney:money(profile.currencyPrefix)});
  return token;
}
export const isStreetLordReview=r=>reviews.has(r);
/** GetUserTaxRate: no sale tax during a rebellion. */
export function streetSaleTaxRate({shop,taxRate,rebel}){
  const mode=shop.taxmode||0;
  if(![0,1,2].includes(mode)||!Number.isSafeInteger(taxRate)||taxRate<0||taxRate>40)fail('tax rate or mode');
  return rebel||mode===1?0:mode===2?taxRate*2:taxRate;
}
/** The rebel branch of period.cgi, run on the town as it is at that line. */
export function projectStreetUnrest({reviewed,town,nowSeconds,leaderShopExists,activeUntilSeconds,randomDraws}){
  const r=reviews.get(reviewed);if(!r)fail('source review required');
  const x=projectR4RebelPeriodTrigger({reviewed:r.trigger,nowSeconds,town:pick(town),leaderShopExists,activeUntilSeconds,randomDraws,balJob:r.balJob,balName:r.balName});
  return {robinb:x.town.robinb,activeUntilSeconds:x.activeUntilSeconds,logs:x.logs.map(([a,b,m])=>[a,b,localize(m)])};
}
/** The rebel EVENT of one slice. ReadArmy reads the committed file again in
 * every slice, so armyBytes is always the file from before the command. */
export function projectStreetRebellion({reviewed,town,shops,armyBytes,taxRate,startSeconds,spanSeconds,activeUntilSeconds,randomDraws}){
  const r=reviews.get(reviewed);if(!r)fail('source review required');
  const ids=shops.map(s=>s.id),{armyById,riotIds}=parseArmyFile(armyBytes,ids);
  const x=projectR4RebelNow({reviewed:r.now,startSeconds,spanSeconds,activeUntilSeconds,town:pick(town),taxRate,randomDraws,balJob:r.balJob,balName:r.balName,
    shops:shops.map(s=>({id:s.id,name:s.name,shopname:s.shopname,money:s.money,army:0})),riotIds,armyById,reviewedStreet:true,formatMoney:r.formatMoney});
  return {town:{...town,...x.town},shops:shops.map((s,i)=>x.shops[i].money===s.money?s:{...s,money:x.shops[i].money}),taxRate:x.taxRate,
    activeUntilSeconds:x.activeUntilSeconds,logs:x.logs,armyBytes:serializeArmyFile({armyById:x.armyById,riotIds:x.riotIds},ids)};
}
