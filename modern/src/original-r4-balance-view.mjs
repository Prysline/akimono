import {STANDARD_STREET_PROFILE,streetSourcePins} from './platform/street-rule-profiles.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
/** Read-only source inc-info.cgi: no ledger mutation, account or guild authority. */
import {createHash} from 'node:crypto';
import {parseDsl} from './parse-dsl.mjs';
import {loadStandardStreetModel} from './standard-street-model.mjs';
import {reviewOriginalPeriodShopLedger} from './original-period-shop-ledger.mjs';
import {calculateSourceShopPoint} from './original-period-solo-sort.mjs';
import {validateSourceSparseMarket} from './original-admin-world-bootstrap.mjs';
const pins={readSource:'e7a8add7b0291901e71fe797783b664dff1568a0',balanceViewSource:'718143b91788fdc0551dcb974c2ae4a8a47f06e2',infoViewSource:'d365aa83da571ce3029589f4c547d0940310e6f3',detailSource:'9a83d26fb29edee4032958f1e6de837a250f3384',customSource:'93d7f77df648df0c46e5dca4763afd3d2c48654b',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',configSource:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0',compilerSource:'1da8cce1e76ad6159325a37faec68efaa82c7f69',periodSource:'6183e88e9dd69a16606a1064c8084e9a1411dbd5'};
const reviews=new WeakSet();
const fail=m=>{throw new RangeError('R4 balance view: '+m)};
const safe=n=>Number.isSafeInteger(n)&&n>=0;
export function reviewOriginalBalanceView(sources,profile=STANDARD_STREET_PROFILE){
 for(const [k,sha] of Object.entries(streetSourcePins(pins,profile))){
  const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
 }
 // Reuse the source-reviewed ledger's 8 indexed fixed shelf charges.
 const ledger=reviewOriginalPeriodShopLedger({...sources,model:loadStandardStreetModel(sources.itemDsl,sources.rebelDsl,profile),includeReviewedMultiShelf:true},profile);
 const d=parseDsl(sources.itemDsl,'custom/inc-item-data.cgi').blocks.find(b=>b.kind==='DEFINE');
 const jobs=Object.fromEntries(d.fields.job.map(r=>r.value.trim().split(/\s+/)));
 if(Object.keys(jobs).length!==profile.jobs.length)fail('frozen job definitions');
 const {names,points}=readOriginalDignityConfig(sources.configSource);
 const review=Object.freeze({shelfCosts:ledger.showcaseMaintenanceCosts,jobs:Object.freeze(jobs),names:Object.freeze(names),points:Object.freeze(points)});
 reviews.add(review);return review;
}
export function formatOriginalBalanceDuration(seconds){
 if(!safe(seconds))fail('source elapsed time');
 const s=seconds%60,m=Math.trunc((seconds%3600)/60),h=Math.trunc(seconds/3600);
 if(seconds<60)return String(s).padStart(2,'0')+'秒';
 if(seconds<3600)return m+'分';
 if(h<72)return h+'小時'+(m?String(m).padStart(2,'0')+'分':'');
 return Math.trunc(h/24)+'日';
}
export function describeOriginalBalance({reviewed,world,ownerId=null,observedAtSeconds=null,effectiveTaxRate=0}){
 const s=selectOriginalOwnerReadShop({world,ownerId});
 if(!safe(effectiveTaxRate)||effectiveTaxRate>80||!reviews.has(reviewed)||!s||!validateSourceSparseMarket(world.market))fail('independent original balance input');
 const now=originalOwnerReadNow({world,shop:s,observedAtSeconds});
 const sourceTax=Number(world.market.originalBootstrapMeta.split(',')[3]);
 if(sourceTax!==0)fail('unreviewed independent base tax');
 return {source:'r4-frozen-inc-info-independent.v1',...balanceFields(reviewed,s,now,effectiveTaxRate)};
}
function balanceFields(reviewed,s,nowSeconds,baseTaxRate){
 const dignity=s.dignity??0,rankingCount=s.rankingcount??0,taxMode=s.taxmode??0;
 const accruedMaintenance=Math.trunc(s.costtoday),shelfMaintenance=reviewed.shelfCosts[s.showcasecount-1];
 const previousMaintenance=s.costyesterday??0,previousTax=s.taxyesterday??0,exp=Object.values(s.exp??{});
 if(![nowSeconds,s.foundation,dignity,rankingCount,accruedMaintenance,shelfMaintenance,previousMaintenance,previousTax,...exp].every(safe)||nowSeconds<s.foundation||!Number.isFinite(s.costtoday)||s.costtoday<0||![0,1,2].includes(taxMode))fail('source balance fields');
 const job=s.job??'';
 if(job&&!Object.hasOwn(reviewed.jobs,job))fail('source job');
 const level=sourceDignityLevel(dignity,reviewed.points);
 return {foundedSeconds:nowSeconds-s.foundation,foundedLabel:formatOriginalBalanceDuration(nowSeconds-s.foundation),
  accruedMaintenance,shelfMaintenance,previousMaintenance,previousTax,baseTaxRate,taxModeLabel:['','（免稅）','（倍稅）'][taxMode],
  totalExperiencePercent:Math.trunc(exp.reduce((a,b)=>a+b,0)/10),jobName:job?reviewed.jobs[job]:'自由業',dignityName:reviewed.names[level],dignity,rankingCount};
}

/** Shared pinned dignity definitions, including the common zero level. */
export function readOriginalDignityConfig(configSource){
 if(typeof configSource!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(configSource)+'\0').update(configSource).digest('hex')!==pins.configSource)fail('source drift configSource');
 const names=[...configSource.match(/@DIGNITY=\([\s\S]*?\);/)?.[0].matchAll(/"([^"]+)"/g)??[]].map(x=>x[1]);
 const points=configSource.match(/@DIG_POINT=\([^\n]*\n\s*([\d,]+)\s*\);/)?.[1].split(',').map(Number);
 if(names.length!==7||points?.length!==7||points.some((v,i)=>!safe(v)||i&&v<=points[i-1])||points[0]!==0)fail('frozen dignity arrays');
 return Object.freeze({names:Object.freeze(names),points:Object.freeze(points)});
}
export function sourceDignityLevel(dignity,points){
 if(!safe(dignity)||!Array.isArray(points)||points.length!==7)fail('source dignity points');
 let level=0;
 for(let i=1;i<points.length;i++){if(dignity<points[i])break;level=i;}
 return level;
}

/** Shared owner-only clock presentation. Not an authorization or time mutation. */
export function projectOriginalOwnerClockFields({nowSeconds,time,maxStockSeconds=72*3600}){
  const remaining=nowSeconds-time;
  if(![nowSeconds,time,remaining,maxStockSeconds].every(Number.isSafeInteger)||maxStockSeconds<0)fail('source owner clock values');
  const displaySeconds=remaining<0?-remaining:Math.min(remaining,maxStockSeconds);
  const label=formatOriginalBalanceDuration(displaySeconds);
  return {source:'r4-frozen-owner-clock.v1',remainingSeconds:remaining,displaySeconds,
    label:remaining<0?'距離可以行動還有 '+label:label};
}

/** Owner-only inc-info projection for D's authenticated street context.
 * effectiveTaxRate is GetUserTaxRate already resolved by the fiscal owner;
 * no new tax-mode, EVENT, guild membership or settlement authority. */
export function describeOriginalOwnerBalance({reviewed,shop,nowSeconds,rankPosition,effectiveTaxRate,guildFeeRate=null,mobile=false}){
 if(!reviews.has(reviewed)||!shop||shop.status!==1||!safe(shop.id)||!shop.id||
    !safe(rankPosition)||!rankPosition||!safe(effectiveTaxRate)||effectiveTaxRate>80||
    typeof mobile!=='boolean'||typeof shop.name!=='string'||!shop.name||
    typeof shop.shopname!=='string'||!shop.shopname||!Number.isSafeInteger(shop.money)||
    !safe(shop.rank)||shop.rank>10000||!safe(shop.trush??0))fail('authenticated source owner fields');
 const mode=shop.taxmode??0;
 if(mode===1&&effectiveTaxRate!==0)fail('exempt source tax context');
 const common=balanceFields(reviewed,shop,nowSeconds,effectiveTaxRate);
 const amounts={};for(const key of ['saletoday','saleyesterday','paytoday','payyesterday','taxtoday']){
  const value=shop[key]??0;if(!safe(value))fail('source ledger '+key);amounts[key]=value;
 }
 const guildCode=shop.guild??'';
 if(typeof guildCode!=='string'||guildFeeRate!==null&&(!guildCode||!safe(guildFeeRate)||guildFeeRate>1000))fail('source guild fee context');
 // Display-only current-period estimate in inc-info, not period debit or treasury change.
 const feeAmount=guildFeeRate===null?null:Math.trunc(amounts.saletoday*guildFeeRate/1000);
 if(feeAmount!==null&&!safe(feeAmount))fail('source fee overflow');
 const point=calculateSourceShopPoint({rank:shop.rank,profitstock:shop.profitstock??0,saletoday:amounts.saletoday,taxtoday:amounts.taxtoday,paytoday:amounts.paytoday,rankingcount:common.rankingCount});
 return {source:'r4-frozen-inc-info-owner.v1',shopId:shop.id,ownerName:shop.name,shopName:shop.shopname,rankPosition,point,
  icon:shop.icon??0,job:shop.job??'',guildCode,rank:shop.rank,garbage:shop.trush??0,money:shop.money,
  moneyStyle:!mobile&&shop.money<0?'negative-before-currency':'currency-prefix',
  clock:projectOriginalOwnerClockFields({nowSeconds,time:shop.time}),
  salesToday:amounts.saletoday,salesYesterday:amounts.saleyesterday,payToday:amounts.paytoday,payYesterday:amounts.payyesterday,taxToday:amounts.taxtoday,
  ...common,guildFee:feeAmount===null?null:{ratePermille:guildFeeRate,ratePercent:guildFeeRate/10,amount:feeAmount},mobile};
}
