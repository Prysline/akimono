/** B62 street-local committed house read. D supplies authenticated actor or
 * explicit anonymous admission, reloaded generation and observed source file.
 * This adapter owns no IO, session, clock, publication or mutation capability.
 */
import {MAX_GOODS_ID,isGoodsCount,streetProfileOf} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {parseDsl} from './parse-dsl.mjs';
import {compileLiteralItemLimit} from './item-limit-model.mjs';
import {calculateSourceShopPoint} from './original-period-solo-sort.mjs';
import {reviewSharedHouseViews,projectSharedHouseView} from './original-r4-shared-house-views.mjs';
import {parseSharedHouses} from './original-r4-shared-house.mjs';
import {projectAccountHouseHttpResult} from './b-account-shared-house-http.mjs';
const reviews=new WeakMap();
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const pos=x=>nat(x)&&x>0,id=x=>nat(x)&&x>=100;
const text=x=>typeof x==='string',nonempty=x=>text(x)&&x.length>0;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{
 const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');
});
const fail=m=>{throw new RangeError('Account shared house read: '+m);};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
const member=(row,shopId)=>row.ida===shopId||row.idb===shopId;
export function reviewAccountSharedHouseRead(sources){
 const viewReview=reviewSharedHouseViews(sources);
 const c=sources.compiler;
 if(!text(c)||createHash('sha1').update('blob '+Buffer.byteLength(c)+'\0').update(c).digest('hex')!=='1da8cce1e76ad6159325a37faec68efaa82c7f69')fail('compiler source drift');
 const main=parseDsl(sources.itemDsl,'custom/inc-item-data.cgi'),rebel=parseDsl(sources.rebelDsl,'custom/inc-rebel-data.cgi');
 const field=(b,k)=>{const a=b?.fields[k]??[];if(a.length>1)fail('ambiguous ITEM field '+k);return a[0]?.value;};
 const scale=field(main.blocks.find(b=>b.kind==='DEFINE'),'scale');
 const blocks=[...main.blocks,...rebel.blocks].filter(b=>b.kind==='ITEM');
 if(main.issues.length||rebel.issues.length||!nonempty(scale)||!isGoodsCount(blocks.length))fail('source catalog');
 const flagMap=[['noshowcase','s'],['norequest','r'],['onlysend','o'],['notrash','t'],['human','h']];
 const items=blocks.map((b,sort)=>{
   const no=Number(field(b,'no')),name=field(b,'name'),unit=field(b,'scale')??scale,flags=(field(b,'flag')??'').split('|').filter(Boolean);
   if(!pos(no)||no>MAX_GOODS_ID||!nonempty(name)||!nonempty(unit)||flags.some(f=>!flagMap.some(([k])=>k===f)))fail('source ITEM metadata');
   return Object.freeze({id:no,name,scale:unit,sort,limit:compileLiteralItemLimit(field(b,'limit')).limit,
     flag:flagMap.filter(([k])=>flags.includes(k)).map(([,v])=>v).join('')});
 });
 if(new Set(items.map(i=>i.id)).size!==blocks.length)fail('source item identity');
 // Exact pinned _config.cgi @term, including the original backslash prefix.
 const terms=Object.freeze([streetProfileOf({itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb'},sources).currencyPrefix,'','円','サラ金生活']);
 const token=Object.freeze({committable:false});reviews.set(token,{viewReview,items:Object.freeze(items),terms});return token;
}
function score(s){
 const fields={};
 for(const k of ['rank','profitstock','saletoday','taxtoday','paytoday','rankingcount']){
   // DataRead uses the source numeric value of empty DT fields, not cached point.
   const v=s[k];if(v!==''&&!Number.isSafeInteger(v))fail('committed point field '+k);
   fields[k]=v===''?0:v;
 }
 return calculateSourceShopPoint(fields);
}
export function projectAccountSharedHouseRead({review,world,actor=null,guest=false,generation,observedAtSeconds,bride,view='church',no=null,place=null,divorce=false}={}){
 const r=reviews.get(review);
 if(!r||world?.schema!=='akimono.memory-world.v2'||!nonempty(world.worldId)||!nonempty(world.streetId)||
    !nat(world.revision)||!nat(world.nowSeconds)||!pos(generation)||!nat(observedAtSeconds)||observedAtSeconds<world.nowSeconds||
    !Array.isArray(world.shops)||world.shops.some(s=>!plain(s)||!id(s.id)||!nat(s.status))||
    new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('current committed world');
 if(typeof guest!=='boolean'||typeof divorce!=='boolean'||!['church','town','detail','propose','construct'].includes(view)||
    (view==='detail'?(!pos(no)||place!==null):view==='construct'?(!pos(no)||!pos(place)||place<101||place>110||divorce):(no!==null||place!==null||divorce)))fail('view selection');
 if(guest){if(actor!==null||view!=='church')return {ok:false,code:'OWNER_SESSION_DENIED'};}
 else if(!actor||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.revision!==world.revision||!id(actor.shopId)||!nonempty(actor.ownerName)||
   !world.shops.some(s=>s.id===actor.shopId&&s.status===1&&s.name===actor.ownerName))return {ok:false,code:'OWNER_SESSION_DENIED'};
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,generation,observedAtSeconds,sourceName:'bride.cgi'};
 if(bride==null)return deny();
 if(!exact(bride,[...Object.keys(scope),'file'])||Object.entries(scope).some(([k,v])=>bride[k]!==v))fail('local bride scope mismatch');
 const f=bride.file;
 if(exact(f,['status'])&&f.status==='unknown')return deny();
 const absent=exact(f,['status'])&&f.status==='absent';
 if(!absent&&!(exact(f,['status','bytes','mtime'])&&f.status==='present'&&text(f.bytes)&&nat(f.mtime)))fail('bride file evidence');
 const bytes=absent?'':f.bytes,shopId=guest?null:actor.shopId;
 const shops=world.shops.filter(s=>s.status===1).map(s=>({...s,point:score(s)}));
 // Preserve normal nonmember detail, but never present the raw DivCheck or
 // ConstForm as a third party's action. Pending member lot link remains.
 if(view==='construct'||view==='detail'&&divorce){
   const row=parseSharedHouses(bytes).find(row=>row.no===no&&shops.some(s=>s.id===row.ida)&&shops.some(s=>s.id===row.idb));
   if(!row||!member(row,shopId))return {ok:false,code:'OWNER_SESSION_DENIED'};
 }
 const city=view==='town'?world.period?.town:null;
 const projected=projectSharedHouseView({review:r.viewReview,view,shops,actorId:shopId,guest,brideBytes:bytes,
   nowSeconds:observedAtSeconds,items:r.items,terms:r.terms,city,no,place,divorce});
 const dto=projectAccountHouseHttpResult({ok:true,code:'SHARED_HOUSE_VIEW',revision:world.revision,shopId,sharedHouse:projected},{view,guest});
 // This direct adapter DTO is read-only. D must independently establish a
 // real mutation port before exposing enabled submission. Existing B38
 // dispatcher is unchanged and projects only its historical DTO fields.
 return {...dto,submissionAvailable:false};
}
