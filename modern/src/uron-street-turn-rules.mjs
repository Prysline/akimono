/** The udon street's part of one original turn, see street-turn-rules.mjs. */
import {requireGoods} from './platform/street-goods.mjs';
import {URON_STREET_PROFILE as profile} from './uron-street-profile.mjs';
import {reviewStreetTurn} from './street-turn-rules.mjs';
import {URON_SALE_STYLE,projectUronItemTurn,reviewUronPrizes,projectUronPrizes} from './uron-street-turn.mjs';
import {URON_START_EVENTS,projectUronEventStart,projectUronHappy} from './uron-street-events.mjs';
const {LOTS}=requireGoods(profile.settingsVersionId,{LOTS:'udon:tool-takara'});
/** sources: see reviewStreetTurn; this street sells by an inc-turn.cgi of its own. */
export const reviewUronStreetTurn=sources=>reviewStreetTurn(sources,profile,({itemDsl,model,limits})=>{
 const prizes=reviewUronPrizes({itemDsl,model,limits});
 return {saleStyle:URON_SALE_STYLE,startEvents:URON_START_EVENTS,
  // Sales 121, item turns 3, decay, a start and an event draw or two, all lots.
  drawsPerShop:175+limits[LOTS-1].limit,
  itemTurn({shops,spanSeconds,draw}){
   const turned=projectUronItemTurn({shops,spanSeconds,draw,limits});
   return {...turned,affected:turned.shops.filter((s,i)=>s.item.some((n,k)=>n!==shops[i].item[k])).length};
  },
  prizes:({shops,draw})=>projectUronPrizes({reviewed:prizes,shops,draw}),
  start:({code,shops,draw,drawLottery})=>projectUronEventStart({code,shops,draw,drawLottery}),
  happy:({shops,spanSeconds,draw})=>projectUronHappy({shops,spanSeconds,draw}),
 };
});
