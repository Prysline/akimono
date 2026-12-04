/** B26: owner-scoped read adapter for the original common postal box.
 * Call only from D's authenticated publisher with one authoritative committed
 * snapshot (including common files). No local disk, session, clock or CAS.
 * The envelope is a caller contract, NOT authentication or a new authority. */
import {reviewPostalViews,projectPostalView} from './original-r4-postal-views.mjs';
import {countOriginalUnreadIncoming,projectLetterBox,parseLetterBox,serializeLetterBox} from './original-r4-letter-box.mjs';

const reviews=new WeakMap();
const fail=()=>{throw new RangeError('Account postal: trusted committed scope required');};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const exact=(v,...keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
  Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function reviewAccountPostal(sources){
  const source=reviewPostalViews(sources);
  const token=Object.freeze({committable:false});
  reviews.set(token,source);
  return token;
}
function context({review,world,actor,common}){
  const source=reviews.get(review);
  if(!source||!world||!actor||!Array.isArray(world.shops)||!nat(world.revision)||!nat(world.nowSeconds)||
     typeof world.worldId!=='string'||!world.worldId||typeof world.streetId!=='string'||!world.streetId||
     actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.revision!==world.revision||
     !Number.isSafeInteger(actor.shopId)||actor.shopId<100)fail();
  const owners=world.shops.filter(s=>s.id===actor.shopId);
  const shop=owners[0];
  if(owners.length!==1||shop.status!==1||shop.name!==actor.ownerName||
     typeof shop.shopname!=='string')fail();
  if(!common)return null;
  if(common.worldId!==world.worldId||common.streetId!==world.streetId||
     common.revision!==world.revision||common.nowSeconds!==world.nowSeconds)fail();
  // D's streetId is a rule-module ID (e.g. standard-street), not MYDIR.
  // Require the actual source town code from the same authoritative binding.
  const street=common.sourceStreetCode;
  if(street===undefined||street===null)return null;
  if(typeof street!=='string'||! /^[A-Za-z0-9_]+$/.test(street))fail();
  const file=common.box;
  if(!file||file.status==='unknown')return null;
  let letterBytes;
  if(file.status==='present'&&exact(file,'status','bytes','mtime')&&typeof file.bytes==='string'&&
     nat(file.mtime)&&file.mtime<=world.nowSeconds)letterBytes=file.bytes;
  else if(file.status==='absent'&&exact(file,'status'))letterBytes='';
  else fail();
  return {source,letterBytes,nowSeconds:world.nowSeconds,street,
    actor:{id:shop.id,shopname:shop.shopname},world,shop,common};
}
export function projectAccountPostalUnread(input){
  const c=context(input);
  if(!c)return deny();
  return {ok:true,code:'POSTAL_UNREAD_COUNT',revision:c.world.revision,shopId:c.shop.id,
    unread:countOriginalUnreadIncoming({reviewed:c.source.transactionReview,letterBytes:c.letterBytes,
      nowSeconds:c.nowSeconds,street:c.street,actor:c.actor})};
}
function currentDirectory(c){
  const directory=c.common.directory;
  if(!directory||directory.status==='unknown')return null;
  if(!exact(directory,'status','towns')||directory.status!=='present'||!Array.isArray(directory.towns))fail();
  // A complete same-snapshot source directory is supplied by D, never by HTTP.
  // Check the current active street against the actual committed WorldState.
  const local=directory.towns.filter(t=>t?.code===c.street);
  const active=c.world.shops.filter(s=>s.status===1);
  if(local.length!==1||!Array.isArray(local[0].shops)||local[0].shops.length!==active.length||
     active.some((s,i)=>local[0].shops[i]?.id!==s.id||local[0].shops[i]?.name!==s.shopname))fail();
  return directory.towns;
}
export function projectAccountPostalSent(input){
  const c=context(input);
  if(!c)return deny();
  const towns=currentDirectory(c);
  if(!towns)return deny();
  const view=projectPostalView({review:c.source,view:'sent',letterBytes:c.letterBytes,
    nowSeconds:c.nowSeconds,street:c.street,actor:c.actor,directory:towns});
  // Do not expose mutation forms or a submission capability until D integrates
  // shared delete/send/read into the single CAS/history/HMAC/replay publication.
  const {forms,links,readCommand,...sent}=view;
  return {ok:true,code:'POSTAL_SENT_VIEW',revision:c.world.revision,shopId:c.shop.id,
    submissionAvailable:false,sent};
}

/** B27: server-private normal inbox operation candidate. The response shows
 * PRE-write rows (including the unread notice being removed), exactly as the
 * original wrapper does. D must publish any common write atomically through
 * its single authority before releasing the response; no GET/read publisher
 * may call this and discard the effect. A world-local revision alone cannot
 * protect a common box shared by multiple streets. No CAS, IO or HTTP here.
 */
export function planAccountPostalInbox(input){
  const c=context(input);
  if(!c)return deny();
  const towns=currentDirectory(c);
  if(!towns)return deny();
  const view=projectPostalView({review:c.source,view:'inbox',letterBytes:c.letterBytes,
    nowSeconds:c.nowSeconds,street:c.street,actor:c.actor,directory:towns});
  const effect=projectLetterBox({reviewed:c.source.transactionReview,
    letterBytes:c.letterBytes,nowSeconds:c.nowSeconds,street:c.street,actor:c.actor,
    command:{kind:'read'}});
  // The same original read must produce the same visible rows and order.
  if(view.rows.length!==effect.visible.length||
     view.rows.some((r,i)=>r.no!==effect.visible[i].no||r.unread!==(effect.visible[i].mode===1)))fail();
  const {forms,links,readCommand,...inbox}=view;
  inbox.rows=inbox.rows.map(({reply,...row})=>row);
  // This is private precondition/effect data, not a response DTO. D must
  // revalidate the authoritative common snapshot, including across streets,
  // along with the actor/world/time and directory, at publication.
  return {ok:true,code:'POSTAL_INBOX_PLAN',committable:false,
    scope:{worldId:c.world.worldId,streetId:c.world.streetId,revision:c.world.revision,
      nowSeconds:c.nowSeconds,sourceStreetCode:c.street,shopId:c.shop.id},
    expectedCommonBox:{...c.common.box},
    expectedDirectory:structuredClone(c.common.directory),
    commonWrite:effect.writeRequired?{bytes:effect.letterBytes}:null,
    responseAfterCommit:{ok:true,code:'POSTAL_INBOX_VIEW',shopId:c.shop.id,
      submissionAvailable:false,inbox}};
}

/** B28: authenticated normal send/delete effect, not an HTTP command handler.
 * command contains only reviewed form fields; localize is a trusted server
 * dependency. D must revalidate the global common snapshot and directory
 * and publish once before releasing the response. No IO or second CAS.
 */
export function planAccountPostalMutation(input){
  const c=context(input);
  if(!c)return deny();
  const towns=currentDirectory(c);
  if(!towns)return deny();
  const command=input.command;
  const send=command?.kind==='send',del=command?.kind==='delete';
  if(send){
    if(!exact(command,'kind','toTown','toId','title','msg')||
       typeof input.localize!=='function')fail();
  }else if(del){
    if(!exact(command,'kind','mailbox','numbers')||
       !['inbox','sent'].includes(command.mailbox))fail();
  }else fail();
  const viewKind=send?'sent':command.mailbox;
  const viewInput={review:c.source,view:viewKind,letterBytes:c.letterBytes,
    nowSeconds:c.nowSeconds,street:c.street,actor:c.actor,directory:towns};
  // Validate the entire trusted directory, including non-local towns,
  // before building the recipient lookup (never from a client).
  projectPostalView(viewInput);
  const directory=Object.fromEntries(towns.map(t=>[t.code,t.shops.map(s=>s.id)]));
  const effect=projectLetterBox({reviewed:c.source.transactionReview,
    letterBytes:c.letterBytes,nowSeconds:c.nowSeconds,street:c.street,actor:c.actor,
    command,directory,localize:input.localize});
  if(!effect.writeRequired)fail();
  // Inbox delete displays remaining pre-mark rows, including notices removed
  // by the same write. Use the reviewed active-mailbox boundary, not raw
  // expired mode2 rows that the original edit can momentarily render.
  const displayBytes=viewKind==='inbox'
    ?serializeLetterBox(parseLetterBox(c.letterBytes).filter(r=>!command.numbers.includes(r.no)))
    :effect.letterBytes;
  const view=projectPostalView({...viewInput,letterBytes:displayBytes});
  if(viewKind==='inbox'&&(view.rows.length!==effect.visible.length||
     view.rows.some((r,i)=>r.no!==effect.visible[i].no||r.unread!==(effect.visible[i].mode===1))))fail();
  const {forms,links,readCommand,...mailbox}=view;
  mailbox.rows=mailbox.rows.map(({reply,...row})=>row);
  return {ok:true,code:'POSTAL_MUTATION_PLAN',committable:false,
    scope:{worldId:c.world.worldId,streetId:c.world.streetId,revision:c.world.revision,
      nowSeconds:c.nowSeconds,sourceStreetCode:c.street,shopId:c.shop.id},
    expectedCommonBox:{...c.common.box},
    expectedDirectory:structuredClone(c.common.directory),
    commonWrite:{bytes:effect.letterBytes},
    responseAfterCommit:{ok:true,code:viewKind==='inbox'?'POSTAL_INBOX_VIEW':'POSTAL_SENT_VIEW',
      shopId:c.shop.id,submissionAvailable:false,[viewKind]:mailbox}};
}
