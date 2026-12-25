/** item-s.cgi for the owner of a shop: every reviewed use of an item that
 * needs no other shop, on a street of one or several players.
 *
 * The rules, the accounting and the callbacks are the shared reviewed USE
 * core. This file binds them to one owner command: the request clock, the
 * drawn numbers and the log rows of the callbacks. Uses that name another
 * shop, the advertisement of a guild and the forbidden book are not here. */
import {createHash} from 'node:crypto';
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {projectSharedUseItem,USE_ITEM_COMMAND} from './shared-use-item-core.mjs';
export const OWNER_USE_KIND='owner-use-item';
export const OWNER_USE_SOURCE='r4-frozen-item-s-owner.v1';
import {parseDsl} from './parse-dsl.mjs';
const reviews=new WeakMap(),pins={submitSource:'bf895cb9c4672fe984cc9be352d52a856d3ac4e3',useSource:'1bf4537cc41e344c144d840d43175c4c232765bb',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb'};
const DRAW_SPACE=2**40;
const int=(n,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const fail=m=>{throw new RangeError('R4 owner use: '+m)};
export function reviewOwnerUse(sources){
 for(const [k,pin] of Object.entries(pins)){
  const s=sources[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==pin)fail('source drift '+k);
 }
 const field=(b,k)=>b.fields[k]?.at(-1)?.value,blocks=parseDsl(sources.itemDsl,'custom/inc-item-data.cgi').blocks,facts=new Map();
 for(const item of blocks.filter(b=>b.kind==='ITEM')){
  // The compiler carries scale and action on to the next use of the same
  // item, but starts every use with empty messages.
  let scale=field(item,'scale')??'回',action='使用';
  for(const [useId,u] of blocks.filter(b=>b.kind==='USE'&&b.ownerItemLine===item.startLine).entries()){
   scale=field(u,'scale')??scale;action=field(u,'action')??action;
   facts.set(field(item,'no')+':'+useId,Object.freeze({info:field(u,'info')??'',scale,action,ngmsg:field(u,'ngmsg')??null}));
  }
 }
 if(facts.size!==116)fail('source uses');
 const r=Object.freeze({source:OWNER_USE_SOURCE});reviews.set(r,facts);return r;
}
/** item.cgi names a use only while its materials are in the warehouse. */
export const UNKNOWN_USE='？？？？？？？？';
export function describeOwnerUse({reviewed,rule,item}){
 const facts=reviews.get(reviewed)?.get(rule.itemId+':'+rule.useId);if(!facts)fail('source review required');
 const needs=[...rule.uses,...(rule.requiresOwnedItem?[{itemId:rule.itemId,countPerUse:1}]:[])];
 return {known:needs.every(x=>item[x.itemId-1]>=x.countPerUse),info:facts.info,scale:facts.scale,action:facts.action};
}
/** Only the shop of the owner changes; #62/1 names another one. */
export const isOwnUseRule=rule=>rule?.supported===true&&rule.inlineCallback?.kind!=='advertise-other';
export function isOwnerUseCommand(c){
 if(!c||typeof c!=='object'||Object.getPrototypeOf(c)!==Object.prototype)return false;
 const {observedAtSeconds,...rest}=c;
 return Object.keys(rest).sort().join()==='draw,expectedRevision,itemId,kind,requestedCount,shopId,useId'&&c.kind===OWNER_USE_KIND&&
  (!Object.hasOwn(c,'observedAtSeconds')||int(observedAtSeconds,0))&&int(c.expectedRevision,0)&&int(c.shopId,100)&&int(c.itemId,1,79)&&int(c.useId,0,99)&&
  int(c.requestedCount,1)&&int(c.draw,0,DRAW_SPACE-1);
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
export function projectOwnerUse({reviewed,useItem,world,command}){
 if(!reviews.has(reviewed)||!isOwnerUseCommand(command)||command.expectedRevision!==world?.revision)fail('exact command');
 const shop=selectOriginalOwnerReadShop({world,ownerId:command.shopId}),multi=world.shops.length>1;
 if(!shop||shop.status!==1||world.events!==null||!isOrdinaryEventState(world.period?.eventState??null)||multi!==Object.hasOwn(command,'observedAtSeconds')||
    multi&&command.observedAtSeconds<shop.lastlogin)fail('trusted actor or clock');
 const now=multi?originalOwnerReadNow({world,shop,observedAtSeconds:command.observedAtSeconds}):world.nowSeconds;
 const {itemId,useId,requestedCount,shopId,expectedRevision}=command,rule=useItem.getRule(itemId,useId);
 if(!isOwnUseRule(rule))fail('use not reviewed');
 // Debts are carried as they are: a use without a price never reads them.
 const registry={...useItem,validateWorld:({world,rule})=>useItem.validateWorld({world:{...world,shops:[shop]},rule}),
  validateEventState:()=>true,reviewRequestClock:()=>true,resolveExperienceOrder:tieOrder(command.draw)};
 const applied=projectSharedUseItem({world,useItem:registry,sample:sampler(command.draw),
  command:{kind:USE_ITEM_COMMAND,expectedRevision,shopId,itemId,useId,requestedCount,observedAtSeconds:now}});
 return {shops:applied.shops,market:applied.market,receipt:{action:OWNER_USE_KIND,source:OWNER_USE_SOURCE,shopId,use:{...applied.receipt,originalResultNg:reviews.get(reviewed).get(itemId+':'+useId).ngmsg}}};
}
/** Only the callbacks write to the log; making goods is nobody else's news. */
export function projectOwnerUseLogRows({command,receipt,nowSeconds}){
 if(!isOwnerUseCommand(command)||receipt?.source!==OWNER_USE_SOURCE||receipt.shopId!==command.shopId||receipt.use?.itemId!==command.itemId||!int(nowSeconds,0))fail('committed use required');
 return (receipt.use.originalInlineLogCalls??[]).map(row=>{
  if(!Array.isArray(row)||row.length!==3||!int(row[0],0,3)||row[1]!==(row[0]===0?command.shopId:0)||typeof row[2]!=='string'||/[\r\n\t]/.test(row[2]))fail('callback log');
  return [nowSeconds,...row].join('\t')+'\n';
 }).reverse();
}
