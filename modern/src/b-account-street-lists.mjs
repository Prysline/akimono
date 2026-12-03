/** B candidate: live read of shop-a/shop-b through D's sole committed world.
 * No new transaction, storage, account, clock, or peer-purchase authority. */
import {parseDsl} from './parse-dsl.mjs';
import {reviewStreetShopLists,projectStreetShopList} from './original-r4-street-shop-list.mjs';
const reviews=new WeakMap();
const fail=()=>{throw new RangeError('Street lists: trusted source catalog and committed shop required');};
export function reviewAccountStreetLists({sources,streetModule,itemDsl}){
 const reviewed=reviewStreetShopLists(sources);
 const parsed=parseDsl(itemDsl,'custom/inc-item-data.cgi');
 const define=parsed.blocks.find(x=>x.kind==='DEFINE');
 const field=(b,k)=>b?.fields?.[k]?.length===1?b.fields[k][0].value:null;
 const defaultScale=field(define,'scale');
 const types=new Map(Array.from({length:11},(_,i)=>[field(define,'type'+i),i]));
 const entries=streetModule.marketBuyRegistry?.entries, metadata=streetModule.catalog?.items;
 const blocks=parsed.blocks.filter(x=>x.kind==='ITEM');
 if(parsed.issues.length||!defaultScale||types.size!==11||types.has(null)||entries?.length!==79||metadata?.length!==79||blocks.length!==79)fail();
 // The original ITEM[0] is a selector sentinel and has no sort field.
 // Its adapter-only sort is outside 0..78 and is never used to order items.
 const catalog=[{no:0,name:'なし',type:0,sort:entries.length,scale:''}];
 for(const [sort,e] of entries.entries()){
   const m=metadata.find(x=>x.id===e.itemId), block=blocks[sort];
   const scale=field(block,'scale')??defaultScale, type=types.get(field(block,'type'));
   if(!m||e.sort!==sort||Number(field(block,'no'))!==e.itemId||m.name!==e.itemName||m.name!==field(block,'name')||
      m.scaleRaw!==field(block,'scale')||m.typeRaw!==field(block,'type')||!type||
      !/^[\p{L}\p{N}]+$/u.test(scale))fail();
   catalog.push(Object.freeze({no:e.itemId,name:e.itemName,type,sort,scale}));
 }
 const token=Object.freeze({committable:false});
 reviews.set(token,{reviewed,catalog:Object.freeze(catalog)});return token;
}
export function projectAccountStreetLists({review,world,actor}){
 const r=reviews.get(review);
 if(!r||world?.shops?.length!==1||actor?.revision!==world.revision||
    actor.worldId!==world.worldId||actor.streetId!==world.streetId)fail();
 const s=world.shops[0];
 // D103.1 only supports the stable independent active shop, not native DT
 // multi-shop ordering, guild membership, or peer-buy authority.
 if(s.id!==actor.shopId||s.name!==actor.ownerName||s.status!==1||s.guild!=='')fail();
 const input={reviewed:r.reviewed,shops:[s],catalog:r.catalog,viewerId:actor.shopId,
   guest:false,mobile:false};
 const products=projectStreetShopList({...input,mode:'product'});
 const shops=projectStreetShopList({...input,mode:'shop'});
 const row=({buy,...publicRow})=>({...publicRow,buy:null,sourceBuyIntent:buy});
 return {ok:true,code:'STREET_LISTS',revision:world.revision,scope:'stable-independent-desktop',
   peerPurchaseAvailable:false,
   products:{...products,rows:products.rows.map(row)},
   shops:{...shops,groups:shops.groups.map(g=>({...g,rows:g.rows.map(row)}))}};
}
