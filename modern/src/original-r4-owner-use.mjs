/** item-s.cgi for the owner of a shop: every reviewed use of an
 * item, on a street of one or several players.
 *
 * The rules, the accounting and the callbacks are the shared reviewed USE
 * core. This file binds them to one owner command: the request clock, the
 * drawn numbers and the log rows of the callbacks. The advertisements for
 * another shop and for a guild, and the forbidden book, change other shops:
 * the core takes their price, the reviewed callback does the rest. The
 * rumour about a trade (#65/2) starts an event of eight hours. */
import {readUseMessage} from './uron-street-use-callbacks.mjs';
import {STANDARD_STREET_PROFILE,URON_STREET_PROFILE,MAX_CALCULATED_GOODS,streetSourcePins} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {projectSharedUseItem,USE_ITEM_COMMAND} from './shared-use-item-core.mjs';
export const OWNER_USE_KIND='owner-use-item';
export const OWNER_USE_SOURCE='r4-frozen-item-s-owner.v1';
import {streetGuildNames} from './original-r4-street-guild.mjs';
import {projectOriginalTargetAdvertisement} from './reviewed-target-advertise-use.mjs';
import {reviewTargetCommerceCallbacks,projectTargetCommerceCallback} from './original-r4-target-commerce-callbacks.mjs';
import {parseDsl} from './parse-dsl.mjs';
import {reviewManualCommerceEvents,orderManualCommerceActivation,R4_MANUAL_COMMERCE_EVENT_CODES} from './original-r4-manual-commerce-events.mjs';
const reviews=new WeakMap(),pins={submitSource:'bf895cb9c4672fe984cc9be352d52a856d3ac4e3',useSource:'1bf4537cc41e344c144d840d43175c4c232765bb',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb'};
const DRAW_SPACE=2**40;
const int=(n,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const fail=m=>{throw new RangeError('R4 owner use: '+m)};
export function reviewOwnerUse(sources,profile=STANDARD_STREET_PROFILE){
 for(const [k,pin] of Object.entries(streetSourcePins(pins,profile))){
  const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==pin)fail('source drift '+k);
 }
 const field=(b,k)=>b.fields[k]?.at(-1)?.value,blocks=parseDsl(sources.itemDsl,'custom/inc-item-data.cgi').blocks,facts=new Map();
 const unit=field(blocks.find(b=>b.kind==='DEFINE'),'scale');
 for(const item of blocks.filter(b=>b.kind==='ITEM')){
  // The compiler carries scale and action on to the next use of the same
  // item, but starts every use with empty messages.
  let scale=field(item,'scale')??unit??'回',action='使用';
  for(const [useId,u] of blocks.filter(b=>b.kind==='USE'&&b.ownerItemLine===item.startLine).entries()){
   scale=field(u,'scale')??scale;action=field(u,'action')??action;
   facts.set(field(item,'no')+':'+useId,Object.freeze({info:field(u,'info')??'',scale,action,ngmsg:field(u,'ngmsg')??null}));
  }
 }
 if(facts.size!==profile.sourceCounts.uses)fail('source uses');
 const r=Object.freeze({source:OWNER_USE_SOURCE});reviews.set(r,facts);return r;
}
/** item.cgi names a use only while its materials are in the warehouse. */
export const UNKNOWN_USE='？？？？？？？？';
export function describeOwnerUse({reviewed,rule,item}){
 const facts=reviews.get(reviewed)?.get(rule.itemId+':'+rule.useId);if(!facts)fail('source review required');
 const needs=[...rule.uses,...(rule.requiresOwnedItem?[{itemId:rule.itemId,countPerUse:1}]:[])];
 return {known:needs.every(x=>item[x.itemId-1]>=x.countPerUse),info:rule.streetBefore?rule.info:facts.info,scale:facts.scale,action:facts.action};
}
/** The uses of the shared registry; those of reviewTargetUses replace #62/1. */
export const isOwnUseRule=rule=>rule?.supported===true&&rule.inlineCallback?.kind!=='advertise-other';
const TARGETS=new Set(['62:1','65:0','65:1','65:2']),OTHERS=new Set([...TARGETS,'62:2']);
const key=c=>c.itemId+':'+c.useId;
export const needsTargetShop=(c,profile=null)=>profile?.targetUses?profile.targetUses.includes(key(c)):TARGETS.has(key(c));
/** The most characters of the text a use asks for, or 0. */
/** A trading fleet also needs the town it goes to. */
export const needsUseChoice=(c,profile=null)=>profile?.choiceUses?.includes(key(c))===true;
export const useMessageLimit=(c,profile=null)=>profile?.messageUses?.[key(c)]??0;
const streetOf=c=>URON_STREET_PROFILE.targetUses.includes(key(c))&&Object.hasOwn(c,'targetShopId')||Object.hasOwn(c,'message')?URON_STREET_PROFILE:null;
/** The price of these uses for the core, from their reviewed declarations. */
export function reviewTargetUses({sources,advertisement,limits}){
 const callbacks=reviewTargetCommerceCallbacks(sources),names=new Map();
 for(const item of parseDsl(sources.itemDsl,'custom/inc-item-data.cgi').blocks.filter(b=>['62','65'].includes(b.fields.no?.at(-1)?.value)&&b.kind==='ITEM'))
  for(const [useId,u] of parseDsl(sources.itemDsl,'custom/inc-item-data.cgi').blocks.filter(b=>b.kind==='USE'&&b.ownerItemLine===item.startLine).entries())
   names.set(item.fields.no.at(-1).value+':'+useId,u.fields.name.at(-1).value);
 const {inlineCallback,scope,fallbackJobTimeModifier,...base}=advertisement;
 if(inlineCallback?.kind!=='advertise-other'||limits[64]?.limit!==1)fail('target use declarations');
 const rules=[...OTHERS].map(k=>{
  const [itemId,useId]=k.split(':').map(Number),r=callbacks.rules[k];
  if(k!=='62:1'&&(!r||!names.has(k)))fail('target use '+k);
  return Object.freeze({...base,scope:'price by the core, effect by the reviewed target callback',itemId,useId,name:names.get(k),limits,
   // Every use of #62 is faster for the job its first use names; #65 names none.
   ...(itemId===62&&fallbackJobTimeModifier?{fallbackJobTimeModifier}:{}),uses:Object.freeze([Object.freeze({itemId,countPerUse:1,probabilityPermille:1000})]),
   ...(r?{source:callbacks.source,sourceLine:r.sourceLine,time:r.time,exptime:r.exptime,money:r.money,needPoint:r.needPoint}:{}),
   ...(r?.exp?{experienceCallback:Object.freeze({kind:'gain-fixed-exp',points:r.exp})}:{})});
 });
 const {itemDsl,rebelDsl,compilerSource,turnSource,readSource}=sources;
 return Object.freeze({callbacks,events:reviewManualCommerceEvents({itemDsl,rebelDsl,compilerSource,turnSource,readSource}),rules:Object.freeze(rules)});
}
/** What the callback of these uses does after the core has taken their price. */
function applyTargetUse({targets,world,command,applied,now,sample}){
 const actorIndex=applied.shops.findIndex(s=>s.id===command.shopId),targetIndex=needsTargetShop(command)?applied.shops.findIndex(s=>s.id===command.targetShopId):null;
 if(targetIndex===-1)fail('target shop');
 let shops=applied.shops,town=world.period.town,eventState=world.period.eventState,returned,logs;
 if(key(command)==='62:1'){
  const shop=shops[actorIndex],target=shops[targetIndex];
  if(shop===target){returned='沒辦法指定自己的商店';logs=[];}
  else{
   const x=projectOriginalTargetAdvertisement({rule:{itemId:62,useId:1,inlineCallback:{kind:'advertise-other'}},shop,target,count:1});
   shops=shops.map(s=>s===target?{...s,rank:x.rank}:s);returned=x.returned;logs=x.logCalls;
  }
 }else{
  // The callback names exactly the numbers it draws: none or one.
  const plain=shops.map(s=>({...s,guild:s.guild||'',point:s.point??0,saletoday:s.saletoday??0,paytoday:s.paytoday??0})),input={reviewed:targets.callbacks,itemId:command.itemId,useId:command.useId,
   shops:plain,actorIndex,targetIndex,town,events:world.period.eventState,nowSeconds:now,
   // A guild still being founded is not in %GUILD: its name prints as nothing.
   guildNames:{...Object.fromEntries(shops.filter(s=>s.guild).map(s=>[s.guild,''])),...streetGuildNames(world)}};
  let x;
  try{x=projectTargetCommerceCallback({...input,randomDraws:[]});}
  catch(error){if(!/missing exact source draw/.test(error.message))throw error;x=projectTargetCommerceCallback({...input,randomDraws:[sample()]});}
  ({returned,logs}=x);town=x.town;
  // %DTevent is a hash: the new EVENT takes its place in the order Perl gives.
  const code=Object.keys(x.events).find(k=>!Object.hasOwn(eventState,k));
  if(code)eventState=orderManualCommerceActivation({reviewed:targets.events,world,code,expiresAtSeconds:x.events[code],nowSeconds:now});
  shops=shops.map((s,i)=>{const changed={};for(const k of ['rank','exp','item','money','saletoday','paytoday'])if(JSON.stringify(plain[i][k])!==JSON.stringify(x.shops[i][k]))changed[k]=x.shops[i][k];return Object.keys(changed).length?{...s,...changed}:s;});
 }
 return {shops,returned,logs,...(town===world.period.town&&eventState===world.period.eventState?{}:{period:{...world.period,town,eventState}})};
}
/** Another shop of the street changes only as these four uses change it. */
export function keepsOwnerUsePeer({command,before,after,profile=null}){
 const k=key(command),target=before.id===command.targetShopId,rest=(s,fields)=>JSON.stringify(Object.fromEntries(Object.entries(s).filter(([f])=>!fields.includes(f)).sort(([a],[b])=>a<b?-1:1)));
 const same=(...fields)=>rest(before,['point',...fields])===rest(after,['point',...fields]);
 if(profile?.choiceUses)return keepsSeaStreetPeer({k,target,before,after,same,choice:needsUseChoice(command,profile)});
 // The gangster of the udon street: swaps goods, steals or spreads a rumour.
 if(streetOf(command)){
  if(!target)return false;
  if(k==='8:3')return same('showcase','price','item');
  if(k==='8:4')return same('item')&&after.item.every((n,i)=>n>=0&&n<=before.item[i]);
  return k==='8:5'&&same('rank')&&after.rank>=0&&after.rank<=before.rank;
 }
 if(k==='62:2')return same('rank')&&after.rank>=before.rank&&after.rank<=10000;
 if(!target)return false;
 if(k==='62:1')return same('rank')&&after.rank>=before.rank&&after.rank<=10000;
 if(k==='65:0')return same('rank','exp')&&after.rank<=before.rank;
 if(k==='65:2')return same();
 return k==='65:1'&&same('item','money','saletoday')&&after.item.every((n,i)=>n>=0&&n<=before.item[i])&&
  [0,500000].includes(after.money-before.money)&&after.saletoday-(before.saletoday??0)===after.money-before.money;
}
/** Sea street: the finder of a town earns half of what a fleet buys there. */
function keepsSeaStreetPeer({k,target,before,after,same,choice}){
 const earned=after.money-before.money,paid=after.saletoday-(before.saletoday??0)===earned;
 if(choice)return same('money','saletoday')&&earned>0&&paid;
 if(k==='3:2')return same('rank')&&after.rank>=before.rank&&after.rank<=10000;
 if(!target)return false;
 if(k==='3:1')return same('rank')&&after.rank>=before.rank&&after.rank<=10000;
 if(k==='88:0')return same('rank','exp')&&after.rank<=before.rank;
 return k==='88:1'&&same('item','money','saletoday')&&after.item.every((n,i)=>n>=0&&n<=before.item[i])&&[0,500000].includes(earned)&&paid;
}
/** A theft that succeeds touches the safety of the town, a rumour about a
 * trade adds its one EVENT. Nothing else of the period moves. */
export const keepsOwnerUsePeriod=({command,before,after,profile=null})=>!profile?.choiceUses&&key(command)==='65:2'?keepsRumourPeriod(before,after):key(command)===(profile?.choiceUses?'88:1':'65:1')&&
 JSON.stringify({...before,town:{...before.town,safety:0}})===JSON.stringify({...after,town:{...after.town,safety:0}})&&after.town.safety===Math.trunc(before.town.safety*18/19);
function keepsRumourPeriod(before,after){
 const added=Object.keys(after.eventState).filter(k=>!Object.hasOwn(before.eventState,k)),old=Object.entries(before.eventState);
 return added.length===1&&R4_MANUAL_COMMERCE_EVENT_CODES.includes(added[0])&&int(after.eventState[added[0]],1)&&
  Object.keys(after.eventState).length===old.length+1&&old.every(([k,v])=>after.eventState[k]===v)&&
  JSON.stringify({...before,eventState:0})===JSON.stringify({...after,eventState:0});
}
/** Without a profile (a log row of a committed command) the shape tells the street. */
export function isOwnerUseCommand(c,street=null){
 if(!c||typeof c!=='object'||Object.getPrototypeOf(c)!==Object.prototype)return false;
 const {observedAtSeconds,targetShopId,message,select,...rest}=c,profile=street??streetOf(c),limit=useMessageLimit(c,profile);
 return Object.keys(rest).sort().join()==='draw,expectedRevision,itemId,kind,requestedCount,shopId,useId'&&c.kind===OWNER_USE_KIND&&
  (!Object.hasOwn(c,'observedAtSeconds')||int(observedAtSeconds,0))&&int(c.expectedRevision,0)&&int(c.shopId,100)&&int(c.itemId,1,MAX_CALCULATED_GOODS)&&int(c.useId,0,99)&&
  int(c.itemId,1,profile?.itemCount??79)&&needsTargetShop(c,profile)===Object.hasOwn(c,'targetShopId')&&(!needsTargetShop(c,profile)||int(targetShopId,100))&&
  (limit>0)===Object.hasOwn(c,'message')&&(!limit||typeof message==='string'&&message.length<=400)&&
  needsUseChoice(c,profile)===Object.hasOwn(c,'select')&&(!Object.hasOwn(c,'select')||typeof select==='string'&&/^([1-9]|10)$/.test(select))&&int(c.requestedCount,1)&&int(c.draw,0,DRAW_SPACE-1);
}
/** rand(), from the one number the server drew for this command: a replay of
 * the history meets the same luck, and no player can know it beforehand. */
function sampler(draw){
 let i=0;
 return ()=>createHash('sha256').update('akimono.owner-use.v1|'+draw+'|'+i++).digest().readUIntBE(0,6)%1000000;
}
/** UseItem sorts the proficiencies by value; equal ones come in the order of
 * a Perl hash, which is different in every process. Any order is original. */
const tieOrder=draw=>({exp})=>{
 const place=id=>createHash('sha256').update('akimono.owner-use-tie.v1|'+draw+'|'+id).digest('hex');
 return Object.keys(exp).sort((a,b)=>exp[a]-exp[b]||(place(a)<place(b)?-1:1));
};
export function projectOwnerUse({reviewed,useItem,targets=null,world,command,profile=STANDARD_STREET_PROFILE}){
 if(!reviews.has(reviewed)||!isOwnerUseCommand(command,profile)||command.expectedRevision!==world?.revision)fail('exact command');
 const shop=selectOriginalOwnerReadShop({world,ownerId:command.shopId}),multi=world.shops.length>1;
 if(!shop||shop.status!==1||world.events!==null||!isOrdinaryEventState(world.period?.eventState??null)||multi!==Object.hasOwn(command,'observedAtSeconds')||
    multi&&command.observedAtSeconds<shop.lastlogin)fail('trusted actor or clock');
 const now=multi?originalOwnerReadNow({world,shop,observedAtSeconds:command.observedAtSeconds}):world.nowSeconds;
 const {itemId,useId,requestedCount,shopId,expectedRevision}=command,other=targets?.rules.find(r=>r.itemId===itemId&&r.useId===useId)??null,rule=other??useItem.getRule(itemId,useId);
 if(!isOwnUseRule(rule))fail('use not reviewed');
 // Debts are carried as they are: a use without a price never reads them.
 const registry={...useItem,...(other?{getRule:()=>other}:{}),validateWorld:({world,rule})=>useItem.validateWorld({world:{...world,shops:[shop]},rule}),
  validateEventState:()=>true,reviewRequestClock:()=>true,resolveExperienceOrder:tieOrder(command.draw)};
 const {select}=command,sample=sampler(command.draw),applied=projectSharedUseItem({world,useItem:registry,sample,
  command:{kind:USE_ITEM_COMMAND,expectedRevision,shopId,itemId,useId,requestedCount,observedAtSeconds:now,...(rule.streetCallback?.needsTarget?{targetShopId:command.targetShopId}:{}),
   ...(rule.streetCallback?.messageLimit?{message:readUseMessage(command.message,rule.streetCallback.messageLimit)}:{}),...(select===undefined?{}:{select})}});
 const effect=other?applyTargetUse({targets,world,command,applied,now,sample}):null;
 return {shops:effect?.shops??applied.shops,market:applied.market,...(effect?.period?{period:effect.period}:applied.town?{period:{...world.period,town:applied.town}}:{}),receipt:{action:OWNER_USE_KIND,source:OWNER_USE_SOURCE,shopId,...(applied.files?{streetFiles:applied.files}:{}),use:{...applied.receipt,...(effect?{originalFunctionReturn:effect.returned,originalInlineLogCalls:effect.logs}:{}),originalResultNg:reviews.get(reviewed).get(itemId+':'+useId).ngmsg}}};
}
/** Only the callbacks write to the log; making goods is nobody else's news.
 * A fleet of the sea street leaves with a private row (type 0) of shop 0. */
export function projectOwnerUseLogRows({command,receipt,nowSeconds,profile=null}){
 if(!isOwnerUseCommand(command,profile)||receipt?.source!==OWNER_USE_SOURCE||receipt.shopId!==command.shopId||receipt.use?.itemId!==command.itemId||!int(nowSeconds,0))fail('committed use required');
 return (receipt.use.originalInlineLogCalls??[]).map(row=>{
  if(!Array.isArray(row)||row.length!==3||!int(row[0],0,3)||row[1]!==0&&(row[0]!==0||row[1]!==command.shopId)||typeof row[2]!=='string'||/[\r\n\t]/.test(row[2]))fail('callback log');
  return [nowSeconds,...row].join('\t')+'\n';
 }).reverse();
}
