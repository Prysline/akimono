/** What passing time does in the udon street and not in the standard street.
 *
 * Sales use the shared natural-sale core with URON_SALE_STYLE. The two
 * FUNCTURN blocks of its rule file (goods 10 and 77) are repeated here in the
 * original order: goods by number, then shops in @DT order.
 */
import {registerStreetSaleStyle} from './shared-natural-sale-core.mjs';
const fail=m=>{throw new RangeError('udon street turn: '+m);};
const HATCHING=10,CHICKEN=20,GOOSE=21,GROWING=77,RIPE=78,DAY=86400;
export const URON_SALE_STYLE=registerStreetSaleStyle({
 // inc-turn.cgi of this street adds up demand over all shelves in a loop of
 // its own; the standard street stops at the first shelf of another type.
 everyShelfCounts:true,
 // Dark noodles are bought, but each sale costs popularity.
 negativePointGoods:[45,57],
 zeroPopularityGoods:[63,66],
 // Sold noodles leave as many dirty bowls in the store.
 residue:{itemId:63,limit:10000,from:34,to:56,except:45},
});
export function projectUronItemTurn({shops,spanSeconds,draw,limits}){
 if(!Array.isArray(shops)||!Number.isSafeInteger(spanSeconds)||spanSeconds<1||typeof draw!=='function'||limits?.length!==83)fail('inputs');
 const logs=[],next=shops.map(s=>({...s,item:[...s.item]}));
 const happens=perDay=>draw()/1000000*(DAY/perDay)<spanSeconds;
 const move=(shop,from,to)=>{
  shop.item[from-1]-=Math.min(1,shop.item[from-1]);
  // The hen is added even when the goose just took the last egg.
  shop.item[to-1]+=Math.min(1,limits[to-1].limit-shop.item[to-1]);
 };
 for(const shop of next.filter(s=>s.item[HATCHING-1])){
  if(happens(3)){move(shop,HATCHING,GOOSE);logs.push([0,shop.id,'天啊！雞蛋竟然孵出了鵝']);}
  if(happens(30))move(shop,HATCHING,CHICKEN);
 }
 for(const shop of next.filter(s=>s.item[GROWING-1]))if(happens(40))move(shop,GROWING,RIPE);
 return {shops:next,logs};
}
