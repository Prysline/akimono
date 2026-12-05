/** B29: owner-only parcel list from D's authenticated committed street.
 * The caller supplies the complete authoritative street file snapshot and
 * server-compiled catalog/locale/tax. This module never authenticates,
 * reads files, publishes, advances time, or infers missing files as empty.
 */
import {reviewDwarfViews,projectDwarfView} from './original-r4-dwarf-views.mjs';
import {projectDwarfDelivery} from './original-r4-dwarf-delivery.mjs';

const reviews=new WeakMap();
const fail=()=>{throw new RangeError('Account dwarf: trusted committed scope required');};
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const exact=(v,...keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
  Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
export function reviewAccountDwarf(sources){
  const source=reviewDwarfViews(sources);
  const token=Object.freeze({committable:false});
  reviews.set(token,source);
  return token;
}
function context({review,world,actor,streetFiles,items,terms,townTaxRate}){
  const source=reviews.get(review);
  if(!source||!world||!actor||!Array.isArray(world.shops)||!nat(world.revision)||!nat(world.nowSeconds)||
     typeof world.worldId!=='string'||!world.worldId||typeof world.streetId!=='string'||!world.streetId||
     actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.revision!==world.revision||
     !Number.isSafeInteger(actor.shopId)||actor.shopId<100)fail();
  const owners=world.shops.filter(s=>s.id===actor.shopId);
  if(owners.length!==1||owners[0].status!==1||owners[0].name!==actor.ownerName||
     typeof actor.ownerName!=='string'||!actor.ownerName)fail();
  if(!streetFiles)return deny();
  if(streetFiles.worldId!==world.worldId||streetFiles.streetId!==world.streetId||
     streetFiles.revision!==world.revision||streetFiles.nowSeconds!==world.nowSeconds)fail();
  const file=streetFiles.dwarf;
  if(!file||file.status==='unknown')return deny();
  let dwarfBytes;
  if(file.status==='present'&&exact(file,'status','bytes','mtime')&&typeof file.bytes==='string'&&
     nat(file.mtime)&&file.mtime<=world.nowSeconds)dwarfBytes=file.bytes;
  else if(file.status==='absent'&&exact(file,'status'))dwarfBytes='';
  else fail();
  // Catalog, terms and tax are mandatory trusted D dependencies. Do not
  // default to fixture values, or accept request-controlled projections.
  if(!Array.isArray(items)||!Array.isArray(terms)||!nat(townTaxRate))fail();
  const active=world.shops.filter(s=>s.status===1);
  return {source,active,dwarfBytes,file};
}
function parcelList({source,active,dwarfBytes}, {world,actor,items,terms,townTaxRate}){
  const view=projectDwarfView({review:source,view:'list',shops:active,actorId:actor.shopId,
    dwarfBytes,nowSeconds:world.nowSeconds,items,terms,townTaxRate});
  const {forms,links,...parcels}=view;
  return parcels;
}
export function projectAccountDwarfList(input){
  const c=context(input);
  if(c.ok===false)return c;
  const {world,actor}=input;
  const parcels=parcelList(c,input);
  return {ok:true,code:'DWARF_LIST_VIEW',revision:world.revision,shopId:actor.shopId,
    submissionAvailable:false,parcels};
}

/** Server-private local transaction candidate. Never publish this object or
 * interpret it as a successful transaction. D must compare the captured
 * committed state, apply via its sole CAS/history/replay/save and return the
 * actual committed revision. Notice-bearing send is intentionally excluded:
 * source NoticeDwarf commits common mail before a possible street tax refusal.
 */
export function planAccountDwarfLocalMutation(input){
  const c=context(input);
  if(c.ok===false)return c;
  const {world,actor,townTaxRate,command}=input;
  // Validate the trusted catalog/locale and the existing normal list, even
  // for mutations; the source reducer independently checks selection/stock.
  parcelList(c,input);
  if(command?.kind==='new'){
    if(!exact(command,'kind','toId','itemId','count','price','unit','notice')||
       typeof command.notice!=='boolean'||typeof command.unit!=='boolean')fail();
    if(command.notice)return deny();
  }else if(!exact(command,'kind','numbers')||
      !['receive','reject','delete'].includes(command.kind))fail();
  const expected=structuredClone({worldId:world.worldId,streetId:world.streetId,
    revision:world.revision,nowSeconds:world.nowSeconds,actor,shops:world.shops,
    dwarf:c.file,items:input.items,terms:input.terms,townTaxRate});
  // letterBytes is an unused positional source argument on these four paths.
  // No shared box is read, inferred absent, snapshotted, or written here.
  // The street argument is likewise unused without a notice.
  const result=projectDwarfDelivery({reviewed:c.source.transactionReview,
    shops:c.active,actorId:actor.shopId,street:world.streetId,dwarfBytes:c.dwarfBytes,
    letterBytes:'',nowSeconds:world.nowSeconds,townTaxRate,command});
  if(result.letterBytes!==''||result.stages.some(s=>s.startsWith('common-')||s==='letter-stage'))fail();
  const parcels=parcelList({...c,active:result.shops,dwarfBytes:result.dwarfBytes},input);
  return {ok:true,code:'DWARF_LOCAL_MUTATION_PLAN',committable:false,
    expected,streetWrite:{dwarfBytes:result.dwarfBytes,
      dataWrite:result.stages.includes('data-write'),shops:result.shops,stages:result.stages},
    commonWrite:null,responseAfterCommit:{code:'DWARF_LIST_VIEW',shopId:actor.shopId,
      submissionAvailable:false,parcels}};
}
