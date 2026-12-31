/** dock.cgi, inc-dock.cgi and tradehouse.cgi for the owner of a shop on a
 * street that sails: forming a fleet, and reading what is known of the seas. */
import {createHash} from 'node:crypto';
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {DockRefusal,SEA_COUNT,SEA_NAMES,fleetFile,readSea,sailingOf,seaFile,voyageFile} from './street-sailing.mjs';
import {readStreetFiles} from './street-local-files.mjs';
export const OWNER_DOCK_KIND='owner-dock';
export const OWNER_DOCK_SOURCE='r4-frozen-dock.v1';
const pins={dock:'dock.cgi',submit:'inc-dock.cgi',sea:'inc-sea.cgi',tradehouse:'tradehouse.cgi'};
const reviews=new WeakMap(),SHIPS=7;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const fail=m=>{throw new RangeError('R4 owner dock: '+m);};
export function reviewOwnerDock(sources,profile){
 if(!profile.sailing)fail('street without sailing');
 for(const [k,file] of Object.entries(pins)){
  const s=sources[k],pin=profile.contentPins['modern/streets/watlas/custom/'+file];
  if(typeof s!=='string'||!pin||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==pin)fail('source drift '+file);
 }
 const r=Object.freeze({committable:false});reviews.set(r,true);return r;
}
/** picks: how many of each of the seven ships. None takes the fleet apart. */
export const isDockOrder=o=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).sort().join()==='picks,slot'&&
 nat(o.slot)&&o.slot<=3&&Array.isArray(o.picks)&&o.picks.length===SHIPS&&Object.keys(o.picks).length===SHIPS&&o.picks.every(n=>nat(n)&&n<=5);
export function isOwnerDockCommand(c){
 if(!c||typeof c!=='object'||Object.getPrototypeOf(c)!==Object.prototype||c.kind!==OWNER_DOCK_KIND)return false;
 const clocked=Object.hasOwn(c,'observedAtSeconds');
 return Object.keys(c).sort().join()===['dock','expectedRevision','kind',...(clocked?['observedAtSeconds']:[]),'shopId'].join()&&
  nat(c.expectedRevision)&&nat(c.shopId)&&c.shopId>=100&&(!clocked||nat(c.observedAtSeconds))&&isDockOrder(c.dock);
}
function form({world,shop,order}){
 const sailing=sailingOf(world.streetId),files=readStreetFiles(world),itemId=sailing.fleetGoods(shop.job)[order.slot];
 return sailing.formFleet({shop,slot:order.slot,picks:Object.fromEntries(order.picks.map((n,i)=>[sailing.goods.ships[i],n])),
  fleet:sailing.readFleet(files[fleetFile(shop.id,itemId)]),atSea:files[voyageFile(shop.id,itemId)]!==undefined});
}
/** null when accepted, otherwise the code of the reason. */
export function refuseOwnerDock({world,shopId,order}){
 const shop=selectOriginalOwnerReadShop({world,ownerId:shopId});if(!shop||!isDockOrder(order))fail('exact order');
 try{form({world,shop,order});return null;}catch(error){if(error instanceof DockRefusal)return error.code;throw error;}
}
export function projectOwnerDock({reviewed,world,command}){
 const multi=world?.shops?.length>1;
 if(!reviews.has(reviewed)||!isOwnerDockCommand(command)||command.expectedRevision!==world.revision||Object.hasOwn(command,'observedAtSeconds')!==multi)fail('exact command');
 const shop=selectOriginalOwnerReadShop({world,ownerId:command.shopId});
 if(!shop||shop.status!==1||!isOrdinaryEventState(world.period?.eventState??null)||multi&&(world.events!==null||command.observedAtSeconds<shop.lastlogin))fail('trusted actor or clock');
 const now=multi?originalOwnerReadNow({world,shop,observedAtSeconds:command.observedAtSeconds}):world.nowSeconds;
 const {itemId,item,bytes}=form({world,shop,order:command.dock}),name=fleetFile(shop.id,itemId);
 const written=bytes===null&&readStreetFiles(world)[name]===undefined?{}:{[name]:bytes};
 return {shops:world.shops.map(s=>s.id===shop.id?{...s,item,lastlogin:now}:s),
  receipt:{action:OWNER_DOCK_KIND,source:OWNER_DOCK_SOURCE,shopId:shop.id,fleetItemId:itemId,ships:command.dock.picks.reduce((a,b)=>a+b,0),streetFiles:written}};
}
/** dock.cgi: the four fleets of the shop and the ships it could choose. */
export function readOwnerDock({reviewed,world,shopId,itemNames}){
 if(!reviews.has(reviewed))fail('source review required');
 const shop=selectOriginalOwnerReadShop({world,ownerId:shopId});if(!shop)fail('owner shop');
 const sailing=sailingOf(world.streetId),files=readStreetFiles(world),name=id=>itemNames[id-1];
 const fleets=sailing.fleetGoods(shop.job).map((itemId,slot)=>{
  const fleet=sailing.readFleet(files[fleetFile(shop.id,itemId)]),own=id=>shop.item[id-1]+(fleet?.ships.filter(s=>s===id).length??0);
  return {slot,itemId,name:name(itemId),atSea:files[voyageFile(shop.id,itemId)]!==undefined,ships:fleet?.ships.map(id=>({itemId:id,name:name(id)}))??[],
   ability:fleet?.ability??Array(SEA_COUNT).fill(0),bread:fleet?.bread??0,rum:fleet?.rum??0,seamen:fleet?.seamen??0,
   choices:sailing.goods.ships.map((id,ship)=>({ship,itemId:id,name:name(id),maximum:Math.min(5,own(id))})).filter(c=>c.maximum>0)};
 });
 return {source:OWNER_DOCK_SOURCE,seas:SEA_NAMES.slice(1),fleets};
}
/** tradehouse.cgi: every sea, with the towns the owner can send a fleet to. */
export function readTradeHouse({reviewed,world,nowSeconds,model}){
 if(!reviews.has(reviewed)||!nat(nowSeconds))fail('source review required');
 const files=readStreetFiles(world);
 return {source:'r4-frozen-tradehouse.v1',seas:Array.from({length:SEA_COUNT},(_,i)=>{
  const sea=readSea(files[seaFile(i+1)]);
  return {name:SEA_NAMES[i+1],unknown:100-sea.civ,pirates:sea.pir,navy:sea.pro,towns:sea.towns.map(t=>{
   const goods=model.items.find(x=>x.id===t.itemId),percent=Math.max(0,Math.min(100,Math.trunc((t.until-nowSeconds)/8640)));
   return {name:t.name,finder:world.shops.find(s=>s.id===t.finder)?.shopname??null,itemId:t.itemId,itemName:goods.name,listPrice:goods.price,price:t.price,
    pricePercent:Math.trunc(t.price/goods.price*100),amountPercent:percent,amount:percent>=80?'無窮無盡':percent>=60?'豐富':percent>=30?'普通':'短缺',fleets:t.fleets};
  })};
 })};
}
/** stock.cgi: goods whose fleet is away carry "（出航中）". */
export const fleetsAtSea=(world,shopId)=>{const files=readStreetFiles(world);return sailingOf(world.streetId).fleetIds.filter(id=>files[voyageFile(shopId,id)]!==undefined);};
