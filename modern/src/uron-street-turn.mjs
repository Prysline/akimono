/** What passing time does in the udon street and not in the standard street.
 *
 * Sales use the shared natural-sale core with URON_SALE_STYLE. The two
 * FUNCTURN blocks of its rule file (goods 10 and 77) are repeated here in the
 * original order: goods by number, then shops in @DT order.
 */
import {parseDsl} from './parse-dsl.mjs';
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

const prizeReviews=new WeakSet();
/** UpdateTodayPrize of this street: places 1, 2, 3, then 10, 20, ... */
export function reviewUronPrizes({itemDsl,model,limits}){
 const from=itemDsl.indexOf('my @TOP123=('),to=itemDsl.indexOf('TopGetItem($DT[0]',from);
 if(from<0||to<from||limits?.length!==83)fail('prize tables');
 const tables=[[]];
 for(const line of itemDsl.slice(from,to).split('\n')){
  if(/^\t{3}\],\s*$/.test(line)){tables.push([]);continue;}
  const m=/^\s*\['([^']+)',\s*\[\[@@ITEMNO "([^"]+)", (\d+)\],/.exec(line);if(!m)continue;
  const item=model.items.find(i=>i.name===m[2]);if(!item)fail('prize goods '+m[2]);
  tables.at(-1).push(Object.freeze({label:m[1],itemId:item.id,itemName:item.name,count:Number(m[3]),limit:limits[item.id-1].limit}));
 }
 tables.pop();
 if(tables.map(t=>t.length).join()!=='7,4,4,3')fail('prize table sizes');
 const blocks=parseDsl(itemDsl,'custom/inc-item-data.cgi').blocks,common=blocks.find(b=>b.kind==='DEFINE').fields.scale?.at(-1)?.value??'',scales=[];
 for(const b of blocks)if(b.kind==='ITEM')scales[Number(b.fields.no[0].value)-1]=b.fields.scale?.at(-1)?.value??common;
 const review=Object.freeze({tables:Object.freeze(tables.map(Object.freeze)),scales:Object.freeze(scales)});
 prizeReviews.add(review);return review;
}
export function projectUronPrizes({reviewed,shops,draw}){
 if(!prizeReviews.has(reviewed))fail('reviewed prizes');
 const logs=[],next=shops.map(s=>({...s,item:[...s.item]}));
 const award=(place,table,head)=>{
  const shop=next[place];if(!shop)return;
  const rows=reviewed.tables[table],prize=rows[Math.trunc(draw()/1000000*rows.length)],scale=reviewed.scales[prize.itemId-1];
  const have=shop.item[prize.itemId-1],granted=Math.min(prize.count,prize.limit-have);
  shop.item[prize.itemId-1]=have+granted;
  logs.push([2,0,head+shop.shopname+'，收到商店街自治會贈送的'+prize.label+'了。']);
  logs.push([0,shop.id,'作為'+head+'獎品，獲得'+prize.itemName+' '+prize.count+scale+'了。']);
  if(granted<prize.count)logs.push([0,shop.id,'但是由於超過了最大持有數量，'+(prize.count-granted)+scale+'被丟棄了']);
 };
 award(0,0,'輝煌勝利的');award(1,1,'可惜第二名的');award(2,2,'第三名獲勝的');
 for(let i=9;i<next.length-1;i+=10)award(i,3,'只有'+(i+1)+'名');
 return {shops:next,logs};
}

/** Draw of the coloured lots (goods 65).
 * Deliberate deviation, approved by the user on 2026-12-26: the original asks
 * for the fifth prize first, so nobody can win a better one, and pays into a
 * field that is never read. Here the best prize is asked first and the money
 * goes to the shop, up to MAX_MONEY. Kept: the log shows no number of wins,
 * because Perl reads "$hit4次" as one unknown variable name. */
export const URON_LOTTERY_RANGE=6096454;
const LOTTERY=[[1,1000000000,'頭獎'],[6,150000000,'二獎'],[216,5000000,'三獎'],[10000,100000,'四獎'],[152411,10000,'五獎']];
export const uronMoney=n=>'￥'+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
/** draw(range) returns an integer from 0 below range. */
export function projectUronLottery({shops,draw,maxMoney=999999999}){
 const logs=[[2,0,'彩卷的開獎開始了。']];
 return {shops:shops.map(shop=>{
  const count=shop.item[64],item=[...shop.item];item[64]=0;
  const next={...shop,item},hits=LOTTERY.map(()=>0);if(!count)return next;
  for(let i=0;i<count;i++){
   const n=draw(URON_LOTTERY_RANGE),prize=LOTTERY.findIndex(([below])=>n<below);if(prize<0)continue;
   hits[prize]++;next.money=Math.min(maxMoney,next.money+LOTTERY[prize][1]);
  }
  LOTTERY.forEach(([,amount,label],i)=>{if(hits[i])logs.push([i<3?1:2,0,shop.shopname+'抽中了'+label+uronMoney(amount)+(i?'':'！')]);});
  return next;
 }),logs};
}
