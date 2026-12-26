import {MAX_CALCULATED_GOODS,MAX_GOODS_ID,isGoodsCount} from './platform/street-rule-profiles.mjs';
import {calculateSourceSaleTax} from './shared-source-sale-tax.mjs';
import {calculateSourceMarketStatus} from './shared-source-market-status.mjs';
import {isReviewedManualSaleRule} from './original-r4-manual-commerce-events.mjs';
/** R3 shared frozen inc-turn natural-sale arithmetic.
 * Works on one to eight source-reviewed shelves of one source shop.
 * Source ITEM metadata and exact RNG samples are supplied by the StreetModule.
 * Callbacks, 59 PLUS, EVENT and settlement remain in their original stages.
 */
const fail=s=>{throw new RangeError('R3 shared natural-sale: '+s);};
const int=(v,s,min=0)=>{
  if(!Number.isSafeInteger(v)||v<min)fail(s);
  return v;
};

/** How the sales of another street differ from the standard street. Only
 * registered styles are accepted, and they always need the street demand. */
const saleStyles=new WeakSet();
export function registerStreetSaleStyle({everyShelfCounts,negativePointGoods,zeroPopularityGoods,residue}){
  const goods=list=>Object.freeze(list.map(id=>int(id,'sale style goods',1)));
  const style=Object.freeze({everyShelfCounts:everyShelfCounts===true,negativePointGoods:goods(negativePointGoods),
    zeroPopularityGoods:goods(zeroPopularityGoods),
    residue:residue===null?null:Object.freeze(Object.fromEntries(['itemId','limit','from','to','except'].map(k=>[k,int(residue[k],'sale residue',1)])))});
  saleStyles.add(style);return style;
}

/** Original inc-turn.cgi shop loop + market.cgi::GetMarketStatus.
 * The first shelf uses fourth-power demand; the second uses third-power
 * demand. Multiple shelves of the SAME ITEM share a demand denominator,
 * doubled source market-stock entries and one inventory pool.
 * Source multiplayer, >8 shelves and live EVENT overlays are not reviewed.
 */
export function projectSharedNaturalSale({
  shop,rule=null,saleRules=null,upkeepCosts,spanSeconds,randomDraws,
  popularOverride=null,population=500000,saleSpeed=12,
  popDownRate=5,baseUpkeep=0,reviewedSignedCash=false,recordShelfSales=false,
  sourceDemandBaseBefore=null,streetDemand=null,plusTaxRate=0,saleStyle=null,
}){
  if(saleStyle!==null&&(!saleStyles.has(saleStyle)||streetDemand===null))fail('registered sale style and street demand');
  const maxGoods=saleStyle===null?MAX_GOODS_ID:MAX_CALCULATED_GOODS;
  if(int(plusTaxRate,'user tax rate')>80)fail('user tax rate');
  int(spanSeconds,'timespan',1);int(population,'population',1);
  int(saleSpeed,'speed',1);int(popDownRate,'pop down',1);
  int(baseUpkeep,'base upkeep');
  if(!shop||!Array.isArray(shop.item)||(saleStyle===null?!isGoodsCount(shop.item.length):shop.item.length>maxGoods)||
     !Array.isArray(shop.showcase)||!Array.isArray(shop.price)||
     shop.showcase.length!==shop.price.length||
     shop.showcase.length<1||shop.showcase.length>8||
     (shop.showcase.length>1&&shop.showcasecount!==shop.showcase.length)||
     !upkeepCosts||typeof upkeepCosts!=='object'||
     !Array.isArray(randomDraws)||randomDraws.length>121||
     randomDraws.some(n=>!Number.isSafeInteger(n)||n<0||n>=1000000))
    fail('invalid source shop or draws');
  const shelfCount=shop.showcase.length;
  if(shelfCount>1&&(rule!==null||!saleRules||
     typeof saleRules!=='object'||popularOverride!==null))
    fail('multi-shelf source rules or EVENT overlay not reviewed');

  // Original @ITEM is loaded once per inc-turn command. Across its time
  // slices buypeoplebase is +=, not reset by GetMarketStatus or settlement.
  // Only the trusted crossing coordinator supplies this transient map.
  if(sourceDemandBaseBefore!==null&&(!sourceDemandBaseBefore||
     typeof sourceDemandBaseBefore!=='object'||Array.isArray(sourceDemandBaseBefore)||
     Object.entries(sourceDemandBaseBefore).some(([id,n])=>
       !/^[1-9]\d*$/.test(id)||Number(id)>MAX_GOODS_ID||!Number.isFinite(n)||n<0)))
    fail('invalid command-local source demand base');
  const sourceDemandBase=sourceDemandBaseBefore===null?null:{...sourceDemandBaseBefore};
  const active=[],market=new Map(),displayedTypes=new Set();
  let sourceGroup=null,demandScanOpen=true;
  const sourceRule=id=>shelfCount===1?rule:saleRules?.[id]??null;
  for(let shelf=0;shelf<shelfCount;shelf++){
    const id=int(shop.showcase[shelf],'source shelf item');
    const listed=int(shop.price[shelf],'source shelf price');
    if(id===0){
      if(listed!==0||(shelfCount===1&&rule!==null))
        fail('invalid empty source shelf');
      continue;
    }
    const r=sourceRule(id);
    if(!r||r.itemId!==id||int(r.unitPrice,'source base price',1)<1||
       listed<1||int(r.popularSeconds,'source popularity')<0||
       (r.popularSeconds===0&&(!(saleStyle?.zeroPopularityGoods??[65]).includes(id)||r.zeroPopularReviewed!==true))||
       (!Number.isSafeInteger(r.point)||r.point<0&&!isReviewedManualSaleRule(r)&&!saleStyle?.negativePointGoods.includes(id))||id>maxGoods)
      fail('displayed ITEM price or rule not source reviewed');
    if(shelfCount===1&&rule?.itemId!==id)
      fail('single original shelf rule mismatch');
    const type=r.itemType??(shelfCount===1?'single-reviewed':'');
    if(!type)fail('multi-shelf source ITEM type not reviewed');
    displayedTypes.add(type);
    // Frozen inc-turn first scans the specialty group and accumulates
    // buypeoplebase in the SAME loop. The first unlike displayed type
    // breaks that scan BEFORE its weight is counted, even with zero stock.
    // GetMarketStatus and the subsequent sale loop still visit every shelf.
    if(demandScanOpen){
      if(sourceGroup!==null&&sourceGroup!==type)demandScanOpen=false;
      else sourceGroup=type;
    }
    const stock=int(shop.item[id-1],'source showcased stock');
    if(stock===0)continue;
    const exponent=shelf===0?4:3;
    const ratio=r.unitPrice/listed;
    const weight=ratio**exponent;
    if(!Number.isFinite(weight)||weight<0)
      fail('unsafe original per-shelf demand ratio');
    const existing=market.get(id)??{
      stock:0,weightedPrice:0,buypeoplebase:sourceDemandBase?.[id]??0,rule:r,
    };
    existing.stock+=stock; // Original GetMarketStatus counts each occupied shelf
    existing.weightedPrice+=stock*listed;
    if(demandScanOpen)existing.buypeoplebase+=weight;
    if(sourceDemandBase!==null&&existing.buypeoplebase>0){
      if(!Number.isFinite(existing.buypeoplebase))fail('unsafe command-local source demand base');
      sourceDemandBase[id]=existing.buypeoplebase;
    }
    market.set(id,existing);
    active.push({shelf,id,listed,ratio,weight,rule:r});
  }
  const rankBefore=int(shop.rank,'rank');
  const temprank=rankBefore+(displayedTypes.size===1?1000:0);
  const item=[...shop.item],itemtoday={...shop.itemtoday};
  const cashMin=reviewedSignedCash?-Number.MAX_SAFE_INTEGER:0;
  let money=int(shop.money,'money',cashMin);
  let trush=int(shop.trush??0,'trush');
  let saletoday=int(shop.saletoday,'saletoday');
  let taxtoday=int(shop.taxtoday??0,'taxtoday');
  let used=0;
  const rand=()=>{
    if(used>=randomDraws.length)fail('missing natural/PLUS source draw');
    return randomDraws[used++]/1000000;
  };
  const sourcePopular=r=>popularOverride??r.popularSeconds;
  // Several shops share one denominator, one market status and the average
  // rank; projectStreetDemand scanned every shop of the street beforehand.
  if(streetDemand!==null&&!streetDemands.has(streetDemand))fail('reviewed street demand required');
  if(streetDemand!==null)for(const [id,status] of market){
    const shared=streetDemand.market.get(id);
    if(!shared)fail('street demand does not cover this shop');
    Object.assign(status,shared);
  }else for(const status of market.values()){
    Object.assign(status,calculateSourceMarketStatus({stock:status.stock,weightedPrice:status.weightedPrice,popular:sourcePopular(status.rule),population,saleSpeed}));
  }

  let sold=0,rankUp=0,rankDown=0;
  const soldByItem={},shelfSales=[];
  const saleRecords={};
  const showcasedWithStock=new Set();
  for(const {shelf,id,listed,ratio,weight,rule:r} of active){
    if(item[id-1]===0)continue; // May have sold out on an earlier shelf
    showcasedWithStock.add(id);
    const status=market.get(id);
    const rankWeight=temprank<100?99:temprank;
    const averageRank=streetDemand===null?temprank||1:streetDemand.averageRank;
    // Frozen inc-turn skips buypeople assignment when POP is zero.
    // The item still contributes to the display group and upkeep above.
    const popular=sourcePopular(r);
    const visitors=popular===0?0:streetDemand!==null?rankWeight/averageRank*
      (population*saleSpeed/popular*spanSeconds/86400*weight/(status.buypeoplebase+1)):
      population*saleSpeed/popular*
      spanSeconds/86400 * weight/(status.buypeoplebase+1)*
      (rankWeight/averageRank);
    let saleRank=ratio;
    if(saleRank<1)saleRank/=(listed-r.unitPrice)/10000;
    const buyerPool=visitors*(saleRank>1?1:saleRank);
    if(!Number.isFinite(buyerPool)||buyerPool<0)
      fail('unsafe original price demand');
    let amount=buyerPool>0?rand()*buyerPool:0;
    if(amount<1&&amount>0&&rand()*(1/amount)<1)amount=1;
    amount=Math.trunc(amount);
    if(amount>0){
      const take=Math.min(amount,int(item[id-1],'stock'));
      const rankUpMulti=((10-rankBefore/1000)**2)/5;
      const priceRate=Math.min(2,status.marketprice/listed);
      // Perl's rand(0) is rand(1): an ITEM without POINT still gains a little.
      const contribution=Math.min(rand()*((rankUpMulti/status.uppoint*
        r.point/10*take*priceRate)||1),spanSeconds/3);
      rankUp+=contribution;
      const proceeds=int(take*listed,'proceeds');
      // Frozen item.cgi::GetSaleTax; UserTaxRate is zero without a lord's tax.
      const {tax:sourceTax}=calculateSourceSaleTax({basePrice:r.unitPrice,count:take,totalPrice:proceeds,plusTaxRate});
      const tax=int(sourceTax,'sale tax');
      money=int(money+proceeds-tax,'money after sale',cashMin);
      trush=int(trush+proceeds,'trush after sale');
      saletoday=int(saletoday+proceeds,'saletoday after sale');
      taxtoday=int(taxtoday+tax,'taxtoday after sale');
      const stockBefore=item[id-1];
      item[id-1]-=take;
      const residue=saleStyle?.residue;
      if(residue&&id>=residue.from&&id<=residue.to&&id!==residue.except)
        item[residue.itemId-1]=Math.min(residue.limit,item[residue.itemId-1]+take);
      // Evidence from the same mutation, including the DataRead ITEM POINT
      // actually used by this sale (manual EVENT may make it negative).
      // The pre-rounding contribution is a lossless decimal string: receipt
      // numbers must remain safe integers. No extra draw or recomputation.
      if(recordShelfSales)shelfSales.push({shelf,itemId:id,count:take,unitPrice:listed,
        gross:proceeds,tax,stockBefore,stockAfter:item[id-1],
        effectivePoint:r.point,rankContribution:String(contribution)});
      itemtoday[id]=int((itemtoday[id]??0)+take,'itemtoday');
      sold+=take;
      soldByItem[id]=(soldByItem[id]??0)+take;
      const record=saleRecords[id]??{count:0,price:0};
      record.count+=take;record.price+=proceeds;
      saleRecords[id]=record;
      if(item[id-1]===0)rankDown+=(rankBefore/100)**3/1000;
    }
  }
  rankDown+=Math.sqrt(spanSeconds)*(rankBefore/1000)**popDownRate/
    (5**popDownRate*20)*shelfCount;
  rankDown*=0.75+trush/10000000;
  let delta=Math.abs(rankUp-rankDown);
  if(delta<1&&rankDown>0&&rand()*(1/delta)<1)delta=1;
  const rank=Math.max(0,Math.min(10000,
    rankBefore+Math.trunc(rankUp>rankDown?delta:-delta)));
  let upkeep=baseUpkeep;
  for(let id=1;id<=item.length;id++){
    const count=int(item[id-1],'item count');
    if(!count)continue;
    const cost=upkeepCosts[id];
    if(!Number.isSafeInteger(cost)||cost<0)
      fail('unknown source upkeep for ITEM '+id);
    upkeep+=cost*(showcasedWithStock.has(id)?count/10:count);
  }
  const accrual=upkeep*spanSeconds/86400;
  const costtoday=shop.costtoday+accrual;
  if(!Number.isFinite(costtoday)||costtoday<0||
     Math.abs(costtoday)>Number.MAX_SAFE_INTEGER)
    fail('unsafe fractional upkeep');
  trush=int(trush+Math.trunc(accrual),'integer upkeep waste');
  return {shop:{
      ...shop,item,itemtoday,money,trush,saletoday,taxtoday,rank,temprank,
      costtoday,_sale_count_:saleRecords,
    },sold,soldByItem,...(recordShelfSales?{shelfSales}:{}),drawsUsed:used,
    ...(sourceDemandBase===null?{}:{sourceDemandBase:Object.freeze(sourceDemandBase)})};
}

const streetDemands=new WeakSet();
/** The first inc-turn loop and GetMarketStatus over every shop of a street,
 * in @DT order. buypeoplebase keeps adding across the slices of one command.
 */
export function projectStreetDemand({shops,saleRules,population=500000,saleSpeed=12,sourceDemandBaseBefore={},saleStyle=null}){
  if(saleStyle!==null&&!saleStyles.has(saleStyle))fail('registered sale style');
  if(!Array.isArray(shops)||shops.length<1||shops.length>50||!saleRules||typeof saleRules!=='object')fail('source street required');
  int(population,'population',1);int(saleSpeed,'speed',1);
  const base={...sourceDemandBaseBefore},status=new Map();let rankSum=0;
  for(const shop of shops){
    let group=null,open=true;
    for(const [shelf,id] of shop.showcase.entries()){
      if(id===0)continue;
      const rule=saleRules[id],price=shop.price[shelf],stock=int(shop.item[id-1],'source showcased stock');
      if(!rule||rule.itemId!==id||!rule.itemType||price<1)fail('displayed ITEM price or rule not source reviewed');
      if(open){
        if(group!==null&&group!==rule.itemType){open=false;group=null;}
        else group=rule.itemType;
      }
      if(!stock)continue;
      if(open||saleStyle?.everyShelfCounts)base[id]=(base[id]??0)+(rule.unitPrice/price)**(shelf===0?4:3);
      const row=status.get(id)??{stock:0,weightedPrice:0,rule};
      row.stock+=stock;row.weightedPrice=int(row.weightedPrice+stock*price,'street shelf value');
      status.set(id,row);
    }
    rankSum+=int(shop.rank,'rank')+(group===null?0:1000);
  }
  if(Object.values(base).some(n=>!Number.isFinite(n)))fail('unsafe command-local source demand base');
  const market=new Map([...status].map(([id,row])=>[id,Object.freeze({buypeoplebase:base[id]??0,
    ...calculateSourceMarketStatus({stock:row.stock,weightedPrice:row.weightedPrice,popular:row.rule.popularSeconds,population,saleSpeed})})]));
  // The original divides by zero here and its time stops for good: a street
  // without any popularity counts as one with a single point.
  const result=Object.freeze({market,averageRank:(rankSum||1)/shops.length,sourceDemandBase:Object.freeze(base)});
  streetDemands.add(result);return result;
}
