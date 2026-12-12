/** Actor-specific source read selection only. Never an ACL, clock authority,
 * WorldState adapter, or transaction permission. Publisher must authenticate
 * the actor and provide trusted request NOW_TIME for multi-store time views. */
export function selectOriginalOwnerReadShop({world,ownerId=null}){
 const shops=world?.shops;
 if(!Array.isArray(shops)||shops.length<1)return null;
 if(ownerId===null)return shops.length===1?shops[0]:null;
 if(!Number.isSafeInteger(ownerId)||ownerId<100||shops.length>50||
    new Set(shops.map(s=>s?.id)).size!==shops.length||
    shops.some(s=>!s||!Number.isSafeInteger(s.id)||s.id<100||s.status!==1||s.pass!==''||![undefined,null,0,'',false].includes(s.guild)))return null;
 return shops.find(s=>s.id===ownerId)??null;
}
export function originalOwnerReadNow({world,shop,observedAtSeconds=null}){
 const now=world.shops.length>1?observedAtSeconds:world.nowSeconds;
 if(!Number.isSafeInteger(now)||now<world.nowSeconds||
    (world.shops.length>1&&(!Number.isSafeInteger(shop.foundation)||now<shop.foundation)))
   throw new RangeError('R4 owner view: trusted request clock required');
 return now;
}
