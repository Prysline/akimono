/** admin-sub.cgi for one shop: refusing the owner's login with a reason,
 * suspending the shop, lifting either, and allowing a shared address. Not an
 * owner's command: only the platform administrator's entrance builds it. */
export const SHOP_RESTRICTION_KIND='restrict-shop';
export const SHOP_RESTRICTION_SOURCE='r4-frozen-admin-sub.v1';
const nat=n=>Number.isSafeInteger(n)&&n>=0,fail=m=>{throw new RangeError('R4 shop restriction: '+m)};
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
// The reason stands in the comma separated save and is shown to the owner.
// These words mean something else in blocklogin.
export const isFreezeReason=s=>typeof s==='string'&&s.isWellFormed()&&s===s.trim()&&s.length>=1&&s.length<=40&&!/[\p{Cc}\p{Cf}\p{Zl}\p{Zp},:<>&"]/u.test(s)&&!['0','off','stop','mark'].includes(s);
const modes=['stop','release','allow-sharing','check-sharing'];
export const isShopRestriction=r=>plain(r)&&(r.mode==='freeze'?Object.keys(r).sort().join()==='mode,reason'&&isFreezeReason(r.reason):Object.keys(r).join()==='mode'&&modes.includes(r.mode));
export function isShopRestrictionCommand(c){
 if(!plain(c)||c.kind!==SHOP_RESTRICTION_KIND)return false;
 const clocked=Object.hasOwn(c,'observedAtSeconds');
 return Object.keys(c).sort().join()===['expectedRevision','kind',...(clocked?['observedAtSeconds']:[]),'restriction','shopId'].join()&&
  nat(c.expectedRevision)&&nat(c.shopId)&&c.shopId>=100&&(!clocked||nat(c.observedAtSeconds))&&isShopRestriction(c.restriction);
}
/** Lifting also counts as a login, so the shop does not close at once. */
function restrict(shop,{mode,reason},now){
 if(mode==='allow-sharing')return {...shop,nocheckip:'1'};
 if(mode==='check-sharing')return {...shop,nocheckip:''};
 if(mode==='release')return {...shop,blocklogin:'',lastlogin:now};
 return {...shop,blocklogin:mode==='stop'?'stop':reason};
}
export const stampsRestrictedShop=({command,before,after,nowSeconds})=>before!==undefined&&JSON.stringify(restrict(before,command.restriction,nowSeconds))===JSON.stringify(after);
export function projectShopRestriction({world,command}){
 const multi=world?.shops?.length>1;
 if(!isShopRestrictionCommand(command)||command.expectedRevision!==world.revision||Object.hasOwn(command,'observedAtSeconds')!==multi)fail('exact command');
 const shop=world.shops.find(s=>s.id===command.shopId&&s.status===1),now=multi?command.observedAtSeconds:world.nowSeconds;
 if(!shop||now<world.nowSeconds||now<shop.lastlogin)fail('active shop and clock');
 return {shops:world.shops.map(s=>s===shop?restrict(s,command.restriction,now):s),
  receipt:{action:SHOP_RESTRICTION_KIND,source:SHOP_RESTRICTION_SOURCE,shopId:shop.id,mode:command.restriction.mode}};
}
