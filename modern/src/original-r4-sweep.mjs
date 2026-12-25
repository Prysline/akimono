/** Frozen sweep.cgi/sweep-s.cgi and stock.cgi view gate.
 * Original form threshold is NOT an additional submission guard. */
import {STANDARD_STREET_PROFILE,streetSourcePins} from './platform/street-rule-profiles.mjs';
import {isAbsentGuild,isGuildCode} from './original-r4-street-guild.mjs';
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {createHash} from 'node:crypto';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {parseDsl} from './parse-dsl.mjs';
const pins={formSource:'720d950c288c44b2ac664193a7c9e96c5a2b18d0',submitSource:'cecf6b31bfb231ca4b98b37082076171b1e9577c',stockViewSource:'8465b8dd3c0d2ef8c81078b617806fcc9ed469ae',calcSource:'586354a9a300e26d0e12a4efa512fa25760e3197',itemSource:'b39400d7dc0ab80062c392ae2bbc923e24ecacf8',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',compilerSource:'1da8cce1e76ad6159325a37faec68efaa82c7f69',configSource:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0',readSource:'e7a8add7b0291901e71fe797783b664dff1568a0',writeSource:'203f33b37511e838800a45b84183af98fcf46e4c',customSource:'93d7f77df648df0c46e5dca4763afd3d2c48654b'};
const reviews=new WeakSet();
const fail=s=>{throw new RangeError('R4 original sweep: '+s)};
const safe=n=>Number.isSafeInteger(n)&&n>=0;
export function reviewOriginalSweep(sources,{stableSingleSource=false,profile=STANDARD_STREET_PROFILE}={}){
 if(typeof stableSingleSource!=='boolean')fail('explicit stable shop review');
 for(const [k,sha] of Object.entries(streetSourcePins(pins,profile))){
   const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('frozen source drift '+k);
 }
 const d=parseDsl(sources.itemDsl,'custom/inc-item-data.cgi').blocks.find(b=>b.kind==='DEFINE');
 const time=d.fields.timesendmoney?.[0]?.value,plus=d.fields.timesendmoneyplus?.[0]?.value;
 if(time!=='20m'||plus!=='100000'||!sources.configSource.includes('=72*60*60;'))fail('frozen compiled cleaning constants');
 const review=Object.freeze({base:20*60,plus:Number(plus),maxStockSeconds:72*3600,...(stableSingleSource?{stableSingleSource:true}:{})});reviews.add(review);return review;
}
function context(reviewed,world){
 if(!reviews.has(reviewed))fail('source review required');
 if(!world?.shops?.length)return null;
 const s=world.shops[0];
 if(world.shops.length!==1||(reviewed.stableSingleSource===true?(!Number.isSafeInteger(s.id)||s.id<100):s.id!==1)||s.status!==1||!isAbsentGuild(s.guild)&&!(reviewed.stableSingleSource===true&&isGuildCode(s.guild))||!safe(s.trush??0)||!safe(s.time)||!safe(world.nowSeconds))fail('independent source shop');
 return sweepContext(reviewed,s,world.nowSeconds);
}
function sweepContext(reviewed,s,now){
 const garbage=s.trush??0,stockSeconds=Math.min(now-s.time,reviewed.maxStockSeconds);
 const availableHours=Math.trunc(stockSeconds/3600);
 const dealSeconds=garbage===0?0:Math.trunc(reviewed.base*garbage/reviewed.plus)+reviewed.base;
 return {s,garbage,availableHours,dealSeconds};
}
export function describeOriginalSweep({reviewed,world,ownerId=null,observedAtSeconds=null}){
 if(!reviews.has(reviewed))fail('source review required');
 let c;
 if(ownerId===null){
   if(world?.shops?.length>1)return null;
   c=context(reviewed,world);
 }else{
   if(reviewed.stableSingleSource!==true)return null;
   const s=selectOriginalOwnerReadShop({world,ownerId});
   if(!s)return null;
   if(!safe(s.trush??0)||!safe(s.time)||!safe(world.nowSeconds))fail('independent source shop');
   c=sweepContext(reviewed,s,originalOwnerReadNow({world,shop:s,observedAtSeconds}));
 }
 if(c===null)return null;
 const {garbage,availableHours,dealSeconds}=c;
 const estimatedSeconds=dealSeconds-reviewed.base+3599;
 const cleanHours=Math.trunc(estimatedSeconds/3600);
 const canSweep=garbage>=10000&&availableHours>=1;
 const options=[],labels=new Map([1,2,3,5,10].map(n=>[n,String(n)]));
 labels.set(availableHours,availableHours+'（時間最大）');labels.set(cleanHours,cleanHours+'（掃除最大）');
 let prior=0;
 if(canSweep)for(const n of [1,2,3,5,10,cleanHours,availableHours].sort((a,b)=>a-b)){
   if(n>cleanHours||n>availableHours||n===prior)break;
   options.push({hours:n,label:labels.get(n)});prior=n;
 }
 const cleanPercent=Math.min(100,Math.trunc(garbage/50000));
 return {garbage,garbageKg:Math.trunc(garbage/10000),estimatedSeconds:garbage>=10000?estimatedSeconds:0,estimatedHours:garbage>=10000?cleanHours:0,availableHours:Math.max(0,availableHours),canSweep,options,stockBlocked:garbage>5000000,cleanPercent,
   cleanLabel:cleanPercent>=80?'垃圾屋':cleanPercent>=60?'髒亂':cleanPercent>=40?'普通':cleanPercent>=20?'乾淨':'漂亮'};
}
/** Internal clocked multi-owner history command; the browser never supplies the clock or actor. */
export function isReviewedMultiSweepCommand(c){
 return c!==null&&typeof c==='object'&&Object.getPrototypeOf(c)===Object.prototype&&
   Object.keys(c).sort().join(',')==='expectedRevision,kind,observedAtSeconds,requestedHours,shopId'&&
   c.kind==='sweep-shop'&&safe(c.expectedRevision)&&safe(c.observedAtSeconds)&&safe(c.shopId)&&c.shopId>=100&&
   safe(c.requestedHours)&&c.requestedHours>0;
}
export function projectOriginalSweep({reviewed,world,command}){
 const multi=world.shops?.length>1;
 let c,now=world.nowSeconds;
 if(multi){
   if(!reviews.has(reviewed)||reviewed.stableSingleSource!==true||!isReviewedMultiSweepCommand(command)||
      command.expectedRevision!==world.revision||world.events!==null||!isOrdinaryEventState(world.period?.eventState??null))fail('independent multi-owner sweep command');
   const s=selectOriginalOwnerReadShop({world,ownerId:command.shopId});
   if(!s||!safe(s.trush??0)||!safe(s.time)||!safe(s.lastlogin)||command.observedAtSeconds<s.lastlogin)fail('trusted sweep actor or clock');
   now=originalOwnerReadNow({world,shop:s,observedAtSeconds:command.observedAtSeconds});
   c=sweepContext(reviewed,s,now);
 }else{
   if(Object.hasOwn(command,'observedAtSeconds'))fail('single-owner sweep clock');
   c=context(reviewed,world);
 }
 if(c===null||command.kind!=='sweep-shop'||command.shopId!==c.s.id||!safe(command.requestedHours)||command.requestedHours<1)fail('source sweep command');
 const {s,garbage,availableHours,dealSeconds}=c;
 const count=Math.min(command.requestedHours,availableHours);
 if(count<1)fail('source sweep needs stored hour');
 const spent=Math.min(dealSeconds,count*3600),removed=Math.min(garbage,count*3600/reviewed.base*reviewed.plus);
 const next={...s,trush:garbage-removed,time:Math.max(s.time,now-reviewed.maxStockSeconds)+spent,lastlogin:now};
 return {shops:multi?world.shops.map(row=>row.id===s.id?next:row):[next],receipt:{action:'sweep-shop',source:'r4-frozen-sweep-s.v1',shopId:s.id,requestedHours:command.requestedHours,effectiveHours:count,timeSpentSeconds:spent,garbageBefore:garbage,garbageRemoved:removed,garbageAfter:next.trush,garbageBeforeKg:Math.trunc(garbage/10000),garbageRemovedKg:Math.trunc(removed/10000),garbageAfterKg:Math.trunc(next.trush/10000)}};
}
