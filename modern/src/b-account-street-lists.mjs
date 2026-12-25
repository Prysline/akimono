/** B candidate: live read of shop-a/shop-b through D's sole committed world.
 * No new transaction, storage, account, clock, or peer-purchase authority. */
import {MAX_GOODS_ID,isGoodsCount,STANDARD_STREET_PROFILE} from './platform/street-rule-profiles.mjs';
import {hasPlainGuildField,streetGuildNames} from './original-r4-street-guild.mjs';
import {createHash} from 'node:crypto';
import {parseDsl} from './parse-dsl.mjs';
import {selectOriginalOwnerReadShop} from './original-r4-owner-read-scope.mjs';
import {reviewStreetShopLists,projectStreetShopList} from './original-r4-street-shop-list.mjs';
const reviews=new WeakMap();
const fail=()=>{throw new RangeError('Street lists: trusted source catalog and committed shop required');};
export function reviewAccountStreetLists({sources,streetModule,itemDsl}){
 const reviewed=reviewStreetShopLists(sources);
 // CheckUserPass(1) permits an anonymous request with no credentials;
 // invalid supplied credentials must not fall back to the guest branch.
 const read=sources.read;
 if(typeof read!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(read)+'\0').update(read).digest('hex')!=='e7a8add7b0291901e71fe797783b664dff1568a0')fail();
 const {typeCount}=streetModule.profile??STANDARD_STREET_PROFILE,parsed=parseDsl(itemDsl,'custom/inc-item-data.cgi');
 const define=parsed.blocks.find(x=>x.kind==='DEFINE');
 const field=(b,k)=>b?.fields?.[k]?.length===1?b.fields[k][0].value:null;
 const defaultScale=field(define,'scale');
 const types=new Map(Array.from({length:typeCount+1},(_,i)=>[field(define,'type'+i),i]));
 const entries=streetModule.marketBuyRegistry?.entries, metadata=streetModule.catalog?.items;
 const blocks=parsed.blocks.filter(x=>x.kind==='ITEM');
 if(parsed.issues.length||!defaultScale||types.size!==typeCount+1||types.has(null)||!isGoodsCount(entries?.length)||!isGoodsCount(metadata?.length)||!isGoodsCount(blocks.length))fail();
 // The original ITEM[0] is a selector sentinel and has no sort field.
 // Its adapter-only sort is outside 0..78 and is never used to order items.
 const catalog=[{no:0,name:'なし',type:0,sort:entries.length,scale:''}];
 for(const [sort,e] of entries.entries()){
   const m=metadata.find(x=>x.id===e.itemId), block=blocks[sort];
   const scale=field(block,'scale')??defaultScale, type=types.get(field(block,'type'));
   if(!m||e.sort!==sort||Number(field(block,'no'))!==e.itemId||m.name!==e.itemName||m.name!==field(block,'name')||
      m.scaleRaw!==scale||m.typeRaw!==field(block,'type')||!type||
      !/^[\p{L}\p{N}]+$/u.test(scale))fail();
   catalog.push(Object.freeze({no:e.itemId,name:e.itemName,type,sort,scale}));
 }
 const token=Object.freeze({committable:false});
 reviews.set(token,{reviewed,catalog:Object.freeze(catalog),typeChoices:[...types].map(([name,id])=>({id,name}))});return token;
}
// HTTP supplies only canonical filters. No actor/time/price/world from query.
const filterKeys=['productPage','shopPage','tp','itn','ds','senditem'];
const limits={tp:10,itn:MAX_GOODS_ID};
export function parseAccountStreetListFilters(query,maxItem=MAX_GOODS_ID){
 const result=Object.fromEntries(filterKeys.map(k=>[k,0]));
 if(query===undefined)return result;
 if(typeof query!=='string'||!query||query.length>256)return null;
 const seen=new Set();
 for(const pair of query.split('&')){
   const match=/^([A-Za-z]+)=(0|[1-9][0-9]*)$/.exec(pair);
   if(!match||!filterKeys.includes(match[1])||seen.has(match[1]))return null;
   const [,key,raw]=match,value=Number(raw);
   if(!Number.isSafeInteger(value)||value>(key==='itn'?maxItem:limits[key]??Number.MAX_SAFE_INTEGER))return null;
   seen.add(key);result[key]=value;
 }
 return result;
}
export function projectAccountStreetLists({review,world,actor=null,guest=false,filters=parseAccountStreetListFilters(),peerPurchase=false}){
 const r=reviews.get(review);
 if(!r||!Array.isArray(world?.shops)||world.shops.length>50||
    typeof guest!=='boolean'||!filters||Object.keys(filters).sort().join(',')!==[...filterKeys].sort().join(',')||
    filterKeys.some(k=>!Number.isSafeInteger(filters[k])||filters[k]<0||filters[k]>(limits[k]??Number.MAX_SAFE_INTEGER)))fail();
 // Authenticated reads retain all active independent rows in source order.
 // A selected actor is not a new session authority or purchase permission.
 const s=guest?world.shops[0]:selectOriginalOwnerReadShop({world,ownerId:actor?.shopId});
 if(world.shops.some(row=>row.status!==1||!hasPlainGuildField(row)||row.id<100))fail();
 if(guest?actor!==null:(!s||actor?.revision!==world.revision||
    actor.worldId!==world.worldId||actor.streetId!==world.streetId||
    s.id!==actor.shopId||s.name!==actor.ownerName))fail();
 if(filters.itn>=r.catalog.length||filters.tp>=r.typeChoices.length)return {ok:false,code:'BAD_REQUEST'};
 if(filters.ds&&!world.shops.some(x=>x.id===filters.ds))return {ok:false,code:'BAD_REQUEST'};
 const input={reviewed:r.reviewed,shops:world.shops,catalog:r.catalog,viewerId:guest?0:actor.shopId,
   guest,mobile:false,sendItem:filters.senditem};
 const products=projectStreetShopList({...input,mode:'product',page:filters.productPage,tp:filters.tp,itn:filters.itn});
 const shops=projectStreetShopList({...input,mode:'shop',page:filters.shopPage,ds:filters.ds});
 const row=({buy,...publicRow})=>({...publicRow,buy:null,sourceBuyIntent:buy});
 const choices=view=>({itemChoices:view.itemOptions.map(id=>{
   const item=r.catalog.find(x=>x.no===id);return {id,name:item.name};
 }),shopChoices:view.shopOptions.map(option=>({...option,name:world.shops.find(s=>s.id===option.id).shopname}))});
 const guildNames=streetGuildNames(world);
 return {ok:true,code:'STREET_LISTS',revision:world.revision,scope:'stable-independent-desktop',
   guest,filters:{...filters},...(Object.keys(guildNames).length?{guildNames}:{}),typeChoices:r.typeChoices.map(x=>({...x})),peerPurchaseAvailable:peerPurchase===true&&!guest,
   products:{...products,...choices(products),rows:products.rows.map(row)},
   shops:{...shops,...choices(shops),groups:shops.groups.map(g=>({...g,rows:g.rows.map(row)}))}};
}

// Reuse the exact reviewed catalog for other B read adapters. Never expose
// the compiler or the full source registry as a request-supplied authority.
export function describeAccountStreetItem(review,itemId){
 const item=reviews.get(review)?.catalog.find(x=>x.no===itemId&&itemId>0);
 if(!item)fail();
 return {itemId:item.no,name:item.name,type:item.type,scale:item.scale};
}
