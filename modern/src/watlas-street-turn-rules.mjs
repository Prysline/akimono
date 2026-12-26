/** The sea street's part of one original turn, see street-turn-rules.mjs.
 * It sells by the shared inc-turn.cgi. Its own are the prizes, a feast for
 * rich shops and the forgetting of the seas after a settlement, and rumours.
 */
import {WATLAS_STREET_PROFILE as profile} from './watlas-street-profile.mjs';
import {reviewStreetTurn} from './street-turn-rules.mjs';
import {registerStreetSaleStyle} from './shared-natural-sale-core.mjs';
import {reviewStreetPrizes} from './street-prizes.mjs';
import {settleSeas} from './watlas-street-sea.mjs';
const fail=m=>{throw new RangeError('sea street turn: '+m);};
const int=Math.trunc,MAX_RANK=10000;
const SALE_STYLE=registerStreetSaleStyle({everyShelfCounts:false,negativePointGoods:[],zeroPopularityGoods:profile.zeroPopularityGoods,residue:null});
/** The lines of @@EVENT message, one of them at a time. */
function readRumours(itemDsl){
 const from=itemDsl.indexOf('my @message=('),to=itemDsl.indexOf(');',from);
 const lines=[...itemDsl.slice(from,to).matchAll(/^\s*'([^']+)',\s*$/gm)].map(m=>m[1]);
 if(from<0||lines.length!==11)fail('rumours');
 return Object.freeze(lines);
}
function award({prizes,shops,draw}){
 const logs=[],next=shops.map(s=>({...s,item:[...s.item]}));
 const give=(place,table,head)=>{
  const shop=next[place];if(!shop)return;
  const rows=prizes.tables[table],prize=rows[int(draw()/1000000*rows.length)],scale=prizes.scales[prize.itemId-1];
  const have=shop.item[prize.itemId-1],granted=Math.min(prize.count,prize.limit-have);
  shop.item[prize.itemId-1]=have+granted;
  logs.push([0,0,head+shop.shopname+'收到'+prize.label],[0,shop.id,head+'作為'+prize.itemName+'的獎品，獲得'+prize.count+scale]);
  if(granted<prize.count)logs.push([0,shop.id,'但是由於超過了最大持有數量，'+(prize.count-granted)+scale+'被丟棄了']);
 };
 give(0,0,'本次優勝');give(1,1,'可惜第二名的');give(2,2,'勉強得名的');
 for(let i=9;i<next.length-1;i+=10)give(i,3,'作為特別獎'+(i+1)+'名的');
 return {shops:next,logs};
}
/** UpdateResetAfter. */
function afterSettlement({shops,files,nowSeconds,draw}){
 const logs=[],next=shops.map(shop=>{
  const s={...shop,profitstock:Math.max(-1000000,Math.min(5000000,shop.profitstock))};
  if(s.money>50000000){
   s.money-=int((s.money-20000000)/2);s.rank=Math.min(MAX_RANK,s.rank+int((MAX_RANK-s.rank)/2));
   logs.push([2,0,s.shopname+'舉辦了慶祝活動。']);
  }
  return s;
 });
 const seas=settleSeas({files,nowSeconds,rand:n=>draw()/1000000*n});
 return {shops:next,logs:[...logs,...seas.logs],files:seas.files};
}
export const reviewWatlasStreetTurn=sources=>reviewStreetTurn(sources,profile,({itemDsl,model,limits})=>{
 const prizes=reviewStreetPrizes({itemDsl,model,limits,sizes:'7,6,6,5'}),rumours=readRumours(itemDsl);
 return {saleStyle:SALE_STYLE,startEvents:['message'],
  // Sales 121 and a decay, a prize, an event; the rest belongs to the street.
  drawsPerShop:175,
  itemTurn:({shops})=>({shops,affected:0,logs:[]}),
  prizes:({shops,draw})=>award({prizes,shops,draw}),afterSettlement,
  start({code,shops,draw}){
   if(code!=='message')fail('event '+code);
   return {shops,logs:[[2,0,rumours[int(draw()/1000000*rumours.length)]]]};
  },
  happy({shops,spanSeconds,draw}){
   const most=int(Math.min(spanSeconds,36000)/36);
   return shops.map(s=>({...s,rank:Math.min(MAX_RANK,s.rank+int(draw()/1000000*(most||1)))}));
  },
 };
});
