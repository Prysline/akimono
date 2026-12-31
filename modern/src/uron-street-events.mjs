/** Events of the udon street that run code: the STARTFUNC blocks of its rule
 * file and the FUNC of its sale. Same order of shops, draws and log rows as
 * the original. A block that returns a message stops at the first shop it
 * hits; the message is logged after the block's own rows.
 *
 * draw() gives millionths. Works on copies, reads no state of its own.
 */
import {requireGoods} from './platform/street-goods.mjs';
import {URON_STREET_PROFILE as profile} from './uron-street-profile.mjs';
import {projectUronLottery,uronMoney as money} from './uron-street-turn.mjs';
const fail=m=>{throw new RangeError('udon street event: '+m);};
const int=Math.trunc,MAX_RANK=10000,MAX_MONEY=999999999;
const {CAT,DIRTY,WASHER,CAR,ALARM}=requireGoods(profile.settingsVersionId,{CAT:'udon:tool-neko',DIRTY:'udon:tool-yogore',WASHER:'udon:tool-syokki',CAR:'udon:tool-kuruma',ALARM:'udon:tool-keihou'});
const raise=(shop,up)=>{shop.rank=Math.min(MAX_RANK,shop.rank+up);};
/** next if rand(1000)>hit */
const hit=(draw,chance)=>draw()/1000<=chance;
const each=chance=>effect=>({shops,draw,logs})=>{for(const shop of shops)if(hit(draw,chance))effect(shop,logs);return null;};
const breaks=(itemId,news,note)=>each(100)((shop,logs)=>{
 if(shop.item[itemId-1]!==1)return;
 shop.item[itemId-1]=0;logs.push([2,0,shop.shopname+news],[0,shop.id,note]);
});
const popularNoodles=(kind,label)=>({shops,draw})=>{
 for(const shop of [...shops].reverse()){
  const name=(hit(draw,200)&&shop.user?.[kind])||'';
  if(!name||name==='0'||name==='n')continue;
  raise(shop,int(300*(2-shop.rank/5000)));
  return shop.shopname+'特製'+label+'「'+name+'」成了街上熱門話題，店前坐滿了滿懷期待的顧客。';
 }
 return null;
};
/** Shelves are robbed one by one, also when two hold the same goods. */
const rob=(shop,share)=>{
 let value=0;
 shop.showcase.forEach((id,i)=>{if(!id)return;const n=int(shop.item[id-1]/share);shop.item[id-1]-=n;value+=n*shop.price[i];});
 return value;
};
const START={
 luckyneko:each(200)((shop,logs)=>{
  if(!shop.item[CAT-1])return;
  shop.item[CAT-1]=0;const up=int(1000*(2-shop.rank/5000));raise(shop,up);
  logs.push([2,0,shop.shopname+'的招財貓給店裡帶來的好運飛上天了。'],[0,shop.id,'招財貓不可思議的力量，使店裡的人氣上升'+int(up/100)+'%了']);
 }),
 yogoredon:each(500)((shop,logs)=>{
  if(shop.item[DIRTY-1]<1000)return;
  const down=int(shop.rank/5);shop.rank-=down;
  logs.push([2,0,shop.shopname+'髒掉的碗散發出難聞的氣味，店裡的人氣下降了。'],[0,shop.id,'因為髒掉的碗的關係，店裡的人氣下降'+int(down/100)+'%了']);
 }),
 udonpop:popularNoodles('udon','烏龍麵'),sobapop:popularNoodles('soba','蕎麥麵'),
 syokkiarai:breaks(WASHER,'的洗碗機壞掉了。','丟棄了壞掉的洗碗機。'),
 haisya:breaks(CAR,'的汽車因為多次故障所以進行報廢了。','對汽車進行了報廢'),
 getmoney({shops,draw}){
  for(const shop of [...shops].reverse())if(hit(draw,300)&&(shop.guild??'')===''){
   shop.money=Math.min(MAX_MONEY,shop.money+100000);return '商店街自治會發給'+shop.shopname+'共'+money(100000)+'的補助金';
  }
  return null;
 },
 getpop({shops,draw}){
  for(const shop of [...shops].reverse())if(hit(draw,300)){raise(shop,1000);return '雜誌上介紹了'+shop.shopname+'，人氣提升了。';}
  return null;
 },
 manbiki({shops,draw}){
  for(const shop of shops)if(hit(draw,400)){
   if(shop.item[ALARM-1]){
    if(!hit(draw,200))return shop.shopname+'有人企圖入室行竊，但被制止了。';
    shop.item[ALARM-1]--;return shop.shopname+'有人企圖入室行竊，警報器被破壊了。';
   }
   const value=rob(shop,10);
   return value?shop.shopname+'被偷了相當於總額'+money(value)+'的商品。':'闖入'+shop.shopname+'的小偷什麼都沒拿就逃走了。';
  }
  return null;
 },
 goutou({shops,draw}){
  for(const shop of shops)if(hit(draw,700)){
   if(shop.item[ALARM-1]){shop.item[ALARM-1]--;return shop.shopname+'有強盜闖入，警報器被破壞了。';}
   shop.rank-=int(shop.rank/5);const value=rob(shop,4);
   return value?shop.shopname+'被搶了相當於總額'+money(value)+'的商品。':'闖入'+shop.shopname+'的強盜什麼都沒拿就逃走了。';
  }
  return null;
 },
 blacktime({shops,draw,logs}){
  for(const shop of shops)if(hit(draw,700)&&Number(shop.user?.black??0)>10){
   const hours=Math.min(12,int(draw()/100000)+int(Number(shop.user.black)/10));
   shop.time+=3600*hours;shop.user.black=0;
   logs.push([0,shop.id,'的時間被時間漩渦吸收了　－'+hours+'小時']);
   return '由於重複操作時間的關係，產生了時間漩渦，'+shop.shopname+'的時間被吸收了。';
  }
  return null;
 },
};
export const URON_START_EVENTS=Object.freeze(['loto',...Object.keys(START)]);
export function projectUronEventStart({code,shops,draw,drawLottery}){
 if(!URON_START_EVENTS.includes(code)||!Array.isArray(shops)||typeof draw!=='function')fail('inputs');
 if(code==='loto')return projectUronLottery({shops,draw:drawLottery});
 const logs=[],next=shops.map(s=>({...s,item:[...s.item],user:{...s.user}})),message=START[code]({shops:next,draw,logs});
 if(message!==null)logs.push([2,0,message]);
 return {shops:next,logs};
}
/** happy: this street's file reads $TIMESPAN inside package event, where the
 * turn never sets it, so its sale never raised popularity. Corrected on purpose
 * (CORE-25, approved 2026-12-28) to $main::TIMESPAN, as the standard street has
 * it: at most 10% for each turn. Perl's rand(0) is rand(1), which gives zero. */
export function projectUronHappy({shops,spanSeconds,draw}){
 if(!Number.isSafeInteger(spanSeconds)||spanSeconds<0)fail('time span');
 const range=int(Math.min(36000,spanSeconds)/36)||1;
 return shops.map(shop=>({...shop,rank:Math.min(MAX_RANK,shop.rank+int(draw()/1000000*range))}));
}
