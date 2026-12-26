/** Owner settings of the frozen user.cgi on an account street: comment, icon,
 * shop name, owner name, starting over and closing the shop. The rules are the already reviewed ones; this file only binds
 * them to a stable shop ID and one command. The browser never supplies the
 * actor or the clock. Name duplicates are decided by the publisher, which owns
 * the login index that GetDoubleName reads. */
import {STANDARD_STREET_PROFILE,streetProfileOf} from './platform/street-rule-profiles.mjs';
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {reviewOriginalOwnerIcon,isOwnerIcon} from './original-r4-owner-icon.mjs';
import {reviewOriginalShopComment,checkOriginalShopComment} from './original-r4-shop-comment.mjs';
import {reviewOriginalOwnerRename,planOriginalOwnerRename} from './original-r4-owner-rename.mjs';
import {reviewR4CloseArchiveHash,resolveR4VoluntaryCloseArchiveHashOrders} from './original-r4-close-archive-hash.mjs';
import {reviewR4CloseShopEffects,projectR4CloseShopEffects} from './original-r4-close-shop-effects.mjs';
import {reviewR4RestartState,projectR4RestartState} from './original-r4-restart-shop-state.mjs';
export const OWNER_PROFILE_KIND='edit-owner-profile';
export const OWNER_PROFILE_SOURCE='r4-frozen-user-settings.v1';
const modes=['comment','icon','shopname','owname','restart','close'];
const CONFIRMATIONS={restart:'restart',close:'closeshop'};
const RESTART_AGE_SECONDS=10800;
const reviews=new WeakMap();
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const fail=m=>{throw new RangeError('R4 owner profile: '+m)};
const reject=reason=>({ok:false,reason});
export function reviewOriginalOwnerProfile(sources){
 const token=Object.freeze({renameCost:50000,commentLength:36,iconCount:25});
 const comment=reviewOriginalShopComment(sources),icon=reviewOriginalOwnerIcon(sources),rename=reviewOriginalOwnerRename(sources);
 if(rename.cost!==token.renameCost||comment.maxLength!==token.commentLength||icon.count!==token.iconCount)fail('source limits');
 const restart=reviewR4RestartState({sourceTexts:{membership:sources.submitSource,form:sources.formSource,compiler:sources.compilerSource,
  dsl:sources.itemDsl,core:sources.readSource,writer:sources.writeSource,subdata:sources.userSource},detailSource:sources.detailSource},{stableSingleSource:true});
 // Not every street has its own turn file, so its goods tell which one it is.
 const closingStreet=streetProfileOf({turnSource:'b8a4980275f475a952846a8d6072fad45f8dff50',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb'},sources);
 const closing=sources.turnSource===undefined?null:{effects:reviewR4CloseShopEffects({writeSource:sources.writeSource,readSource:sources.readSource,configSource:sources.configSource},{fullCommerce:true},closingStreet),
  hash:reviewR4CloseArchiveHash({readSource:sources.readSource,turnSource:sources.turnSource,writeSource:sources.writeSource,userSource:sources.userSource},closingStreet)};
 reviews.set(token,{comment,rename,restart,closing});return token;
}
export function isOwnerProfileCommand(c){
 const clocked=c&&Object.hasOwn(c,'observedAtSeconds');
 return c!==null&&typeof c==='object'&&Object.getPrototypeOf(c)===Object.prototype&&
  Object.keys(c).sort().join(',')===(clocked?'expectedRevision,kind,mode,observedAtSeconds,shopId,value':'expectedRevision,kind,mode,shopId,value')&&
  c.kind===OWNER_PROFILE_KIND&&safe(c.expectedRevision)&&safe(c.shopId)&&c.shopId>=100&&(!clocked||safe(c.observedAtSeconds))&&
  modes.includes(c.mode)&&(c.mode==='icon'?isOwnerIcon(c.value):Object.hasOwn(CONFIRMATIONS,c.mode)?c.value===CONFIRMATIONS[c.mode]:typeof c.value==='string'&&c.value.length<=100);
}
/** user.cgi::cls: the one setting after which the shop is gone. */
export const closesOwnerShop=c=>isOwnerProfileCommand(c)&&c.mode==='close';
export const isReviewedMultiOwnerProfileCommand=c=>isOwnerProfileCommand(c)&&Object.hasOwn(c,'observedAtSeconds');
/** The original refusals, in the original order. duplicateName answers for
 * the login index; replay of a committed command passes its proven result. */
export function planOwnerProfile({reviewed,shop,mode,value,nowSeconds,duplicateName}){
 const r=reviews.get(reviewed);
 if(!r||!shop||!modes.includes(mode)||!safe(nowSeconds))fail('trusted committed shop required');
 if(mode==='icon')return isOwnerIcon(value)?{ok:true,shop:{...shop,icon:value,lastlogin:nowSeconds},cost:0}:reject('characters');
 if(mode==='close'){
  if(!r.closing)fail('closing sources required');
  return value===CONFIRMATIONS.close?{ok:true,shop:null,cost:0}:reject('close-confirmation');
 }
 if(mode==='restart'){
  if(value!=='restart')return reject('confirmation');
  if(nowSeconds-shop.foundation<=RESTART_AGE_SECONDS)return reject('age');
  // Only this shop's row restarts; the reviewed projection takes it alone.
  const world={worldId:'owner-restart',streetId:'owner-restart',revision:0,nowSeconds,shops:[shop]};
  return {ok:true,cost:0,shop:projectR4RestartState({reviewed:r.restart,world,expectedRevision:0,confirmation:value,subdataNames:[],
   actorRef:{worldId:world.worldId,street:world.streetId,shopId:shop.id,ownerName:shop.name}}).shop};
 }
 // Control bytes cannot pass a text field or the tab separated save line.
 if(typeof value!=='string'||/[\x00-\x1f\x7f\uD800-\uDFFF]/u.test(value))return reject('characters');
 if(mode==='comment'){
  const reason=checkOriginalShopComment(r.comment,value);
  return reason?reject(reason):{ok:true,shop:{...shop,comment:value,lastlogin:nowSeconds},cost:0};
 }
 // A shop in debt has less than the fee as well.
 if(shop.money<0)return reject('funds');
 const plan=planOriginalOwnerRename({reviewed:r.rename,shop,kind:mode,name:value,nowSeconds,duplicateName});
 return plan.ok?{ok:true,shop:plan.shop,cost:plan.receipt.cost}:reject(plan.reason);
}
export function projectOwnerProfile({reviewed,world,command}){
 const multi=world?.shops?.length>1;
 if(!isOwnerProfileCommand(command)||command.expectedRevision!==world.revision||Object.hasOwn(command,'observedAtSeconds')!==multi)fail('exact command');
 const s=selectOriginalOwnerReadShop({world,ownerId:command.shopId});
 if(!s||s.status!==1)fail('active owner shop');
 if(multi&&(world.events!==null||!isOrdinaryEventState(world.period?.eventState??null)||command.observedAtSeconds<s.lastlogin))fail('trusted actor or clock');
 const now=multi?originalOwnerReadNow({world,shop:s,observedAtSeconds:command.observedAtSeconds}):world.nowSeconds;
 const plan=planOwnerProfile({reviewed,shop:s,mode:command.mode,value:command.value,nowSeconds:now,
  duplicateName:({kind,name})=>kind==='owname'&&world.shops.some(row=>row.name===name)});
 if(!plan.ok)fail('source refusal '+plan.reason);
 return {shops:command.mode==='close'?world.shops.filter(row=>row.id!==s.id):world.shops.map(row=>row.id===s.id?plan.shop:row),
  receipt:{action:OWNER_PROFILE_KIND,source:OWNER_PROFILE_SOURCE,shopId:s.id,mode:command.mode,moneySpent:plan.cost,timeSpentSeconds:0}};
}
/** What CloseShop archives and deletes for the owner's own closing. Private:
 * the save layer writes it, nothing returns it. */
export function projectOwnerClosure({reviewed,world,command}){
 const closing=reviews.get(reviewed)?.closing,s=world?.shops?.find(row=>row.id===command?.shopId);
 if(!closing||!closesOwnerShop(command)||command.expectedRevision!==world.revision||s?.status!==1)fail('closing command required');
 const shop={...s,itemyesterday:s.itemyesterday??{},itemtoday:s.itemtoday??{},exp:s.exp??{},user:s.user??{}};
 // The archive hash order is that of this shop alone, at the request clock.
 const {archiveHashOrders}=resolveR4VoluntaryCloseArchiveHashOrders({reviewed:closing.hash,shopId:s.id,
  world:{worldId:world.worldId,streetId:world.streetId,revision:world.revision,nowSeconds:command.observedAtSeconds??world.nowSeconds,shops:[shop]}});
 return {shopId:s.id,effect:projectR4CloseShopEffects({reviewed:closing.effects,shopId:s.id,shop,reason:'自行關店',archiveHashOrders,sessionFileNames:Object.keys(world.period?.disk?.subdata??{})})};
}
/** New names and a restart are announced: PushLog(1,0,...) in user.cgi. */
export function projectOwnerProfileLogRows({before,after,command,receipt,nowSeconds,profile=STANDARD_STREET_PROFILE}){
 if(!isOwnerProfileCommand(command)||receipt?.action!==OWNER_PROFILE_KIND||receipt.source!==OWNER_PROFILE_SOURCE||
  receipt.shopId!==command.shopId||receipt.mode!==command.mode||before?.id!==command.shopId||(command.mode==='close'?after!==undefined:after?.id!==command.shopId)||!safe(nowSeconds))fail('committed setting required');
 if(command.mode==='restart')return [[nowSeconds,1,0,before.shopname+'重新出發了。'].join('\t')+'\n',
  // A FUNCNEW that writes its own news also does so here, before this line.
  ...(profile===STANDARD_STREET_PROFILE?[]:[[nowSeconds,1,0,before.shopname+profile.openingNews].join('\t')+'\n'])];
 if(command.mode==='close')return [[nowSeconds,1,0,before.shopname+'將店鋪關閉了。'].join('\t')+'\n'];
 const key={shopname:'shopname',owname:'name'}[command.mode];
 if(!key)return [];
 if(after[key]!==command.value)fail('committed name');
 // The original uses the same sentence for a new owner name.
 return [[nowSeconds,1,0,before[key]+'將店鋪名稱改成'+after[key]+'了。'].join('\t')+'\n'];
}
