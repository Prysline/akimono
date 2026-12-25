import {STANDARD_STREET_PROFILE,streetSourcePins} from './platform/street-rule-profiles.mjs';
import {selectOriginalOwnerReadShop} from './original-r4-owner-read-scope.mjs';
/** Read-only original stock.cgi and plug/market.cgi::GetMarketStatus.
 * Not a new pricing engine, mutation, RNG, or multiplayer claim.
 * Uses the owning controller's compiled ITEMs and DataRead overlay. */
import {createHash} from 'node:crypto';
import {parseDsl} from './parse-dsl.mjs';
import {calculateSourceMarketStatus} from './shared-source-market-status.mjs';
import {sourcePage,sourcePageNumbers} from './shared-source-news-query.mjs';
import {isReviewedNormalCommerceItems} from './reviewed-normal-commerce-items.mjs';
const pins={stockViewSource:'8465b8dd3c0d2ef8c81078b617806fcc9ed469ae',marketSource:'1aca77e9b373c25e53e445d64c101a7cc2246825',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',configSource:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'};
const reviews=new WeakSet();
const fail=m=>{throw new RangeError('R4 warehouse view: '+m)};
const safe=n=>Number.isSafeInteger(n)&&n>=0;
export function reviewOriginalWarehouse(sources,profile=STANDARD_STREET_PROFILE){
 for(const [key,pin] of Object.entries(streetSourcePins(pins,profile))){
  const s=sources[key];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==pin)fail('frozen source drift '+key);
 }
 const d=parseDsl(sources.itemDsl,'custom/inc-item-data.cgi').blocks.find(b=>b.kind==='DEFINE');
 const types=Array.from({length:profile.typeCount},(_,i)=>({id:i+1,name:d.fields['type'+(i+1)][0].value}));
 if(!/\$SALE_SPEED\s*=\s*12\s*;/.test(sources.configSource))fail('source SALE_SPEED');
 if(sources.marketSurveySource!=null&&createHash('sha1').update('blob '+Buffer.byteLength(sources.marketSurveySource)+'\0').update(sources.marketSurveySource).digest('hex')!=='2cfdc8acbae1b2259cbf966d8e490b6a6329355f')fail('frozen source drift marketSurveySource');
 if(sources.itemDetailViewSource!=null&&createHash('sha1').update('blob '+Buffer.byteLength(sources.itemDetailViewSource)+'\0').update(sources.itemDetailViewSource).digest('hex')!=='9b4db56d6702d6b3475af0331fdcf1a27ed8d3c8')fail('frozen source drift itemDetailViewSource');
 const review=Object.freeze({itemDetailReviewed:sources.itemDetailViewSource!=null,surveyReviewed:sources.marketSurveySource!=null,itemCount:profile.itemCount,types:Object.freeze(types.map(Object.freeze)),saleSpeed:12});reviews.add(review);return review;
}
export function originalMarketBalance(per){
 if(!safe(per)||per>1000)fail('source supply point');
 return per>=110?{label:'飽和',percent:Math.trunc(per/10)}:per<=90?{label:'不足',percent:110-per}:{label:'平衡',percent:null};
}
/** Desktop GetMarketStatusGraph uses a 100px scale split at its midpoint.
 * Preserve the source's negative left spacer at raw point 0..9 in the
 * projection; only the browser CSS rendering bounds the invalid length. */
export function originalMarketGraph(per){
 if(!safe(per)||per>1000)fail('source supply point');
 const type=per>=110?1:per<=90?2:0;
 const width=type===1?Math.trunc(per*100/1000):type===2?110-per:100;
 const bar=type===0?0:Math.trunc(width/2);
 return {type,left:type===1?50:50-bar,bar,right:type===2?50:50-bar};
}
/** Exact GetMarketStatusGraph presentation; keep its whitespace and image
 * widths as data, never HTML or a caller-controlled asset URL. */
export function describeOriginalMarketGraph(per,{mobile=false,noimage=false}={}){
 if(typeof mobile!=='boolean'||typeof noimage!=='boolean')fail('source graph mode');
 const balance=originalMarketBalance(per),graph=originalMarketGraph(per);
 const label=balance.label;
 const text=label+' '+(balance.percent===null?'':' '+balance.percent+'%');
 const segments=[];
 if(!mobile&&!noimage){
  const spacer=width=>{if(width)segments.push({kind:'image',asset:'t.gif',width,height:12});};
  const words=value=>segments.push({kind:'text',text:value});
  spacer(graph.left);
  if(graph.type===0)words(' '+label+' ');
  else{
   if(graph.left===50)words(' '+label+' ');
   segments.push({kind:'image',asset:graph.type===1?'b.gif':'r.gif',width:graph.bar,height:12});
   if(graph.right===50)words(' '+label+' ');
  }
  spacer(graph.right);
 }
 return {text,segments};
}
export function describeOriginalWarehouse({reviewed,world,normalCommerce,overlay,order,limits,ownerId=null}){
 const shop=selectOriginalOwnerReadShop({world,ownerId});
 if(!reviews.has(reviewed)||!isReviewedNormalCommerceItems(normalCommerce)||!overlay?.saleRules||!shop||!safe(world.period?.dtPeople)||world.period.dtPeople===0||!Array.isArray(order)||order.length!==reviewed.itemCount||new Set(order).size!==reviewed.itemCount||!Array.isArray(limits)||limits.length!==reviewed.itemCount)fail('source view inputs');
 const blocked=(shop.trush??0)>5000000;
 const market=aggregateDisplayedMarket(world.shops,overlay,reviewed.itemCount);
 const rows=[],marketItems=[],survey=[];
 for(const id of order){
  const item=normalCommerce.items[id-1],count=shop.item[id-1],experience=shop.exp?.[id]??0,soldToday=shop.itemtoday?.[id]??0,soldYesterday=shop.itemyesterday?.[id]??0;
  if(!item||![count,experience,soldToday,soldYesterday].every(safe))fail('source warehouse row');
  const a=market.get(id),popular=overlay.saleRules[id]?.popularSeconds??item.popular;
  const status=a?calculateSourceMarketStatus({stock:a.stock,weightedPrice:a.weighted,popular,population:world.period.dtPeople,saleSpeed:reviewed.saleSpeed}):null;
  const point=status?.uppoint??0;
  const common={itemId:id,storage:item.flag.includes('s'),typeId:item.type,count,experience,soldToday,soldYesterday,compiledCost:item.cost,stockLimit:limits[id-1].limit,standardPrice:item.price,
    displayedStock:a?.stock??0,marketPrice:status?.marketprice??null,lowestPrice:a?.low??null,highestPrice:a?.high??null,popularSeconds:popular,...(reviewed.itemDetailReviewed?{saleWarning:item.flag.includes('s')?'not-listable':popular===0?'no-sales':popular>800000?'rare-sales':null}:{}),supplyPoint:point,balance:originalMarketBalance(point),graph:originalMarketGraph(point)};
  marketItems.push(common);
  if(a)survey.push(common); // original %marketitemlist: only displayed positive stock
  // Yesterday alone does not qualify a row in stock.cgi; its graph uses ||=10.
  if(!blocked&&(count||soldToday||experience))rows.push({...common,supplyPoint:point||10,balance:originalMarketBalance(point||10),graph:originalMarketGraph(point||10)});
 }
 return {blocked,types:reviewed.types,rows,...(reviewed.surveyReviewed?{marketItems,survey}: {})};
}

/** Fresh CGI GetMarketStatus: duplicate shelves each contribute the entire owned
 * quantity. Zero lowest-price is Perl false and can be replaced on later shelves.
 * No cross-street aggregation, mutation or cached market authority. */
function aggregateDisplayedMarket(shops,overlay,itemCount){
 const market=new Map();
 for(const shop of shops){
  if(!Array.isArray(shop.showcase)||!Array.isArray(shop.price)||!Array.isArray(shop.item)||shop.item.length!==itemCount||
   shop.showcase.length!==shop.price.length||shop.showcase.length<1||shop.showcase.length>8||shop.showcasecount!==shop.showcase.length)fail('source shelf shape');
  for(const [shelf,id] of shop.showcase.entries()){
   if(!safe(id)||id>itemCount)fail('source displayed ITEM id');
   if(!id)continue;
   const stock=shop.item[id-1];if(!safe(stock))fail('source stock');
   if(!stock)continue;
   const price=shop.price[shelf],r=overlay.saleRules[id];
   if(!safe(price)||!r||!safe(r.popularSeconds))fail('source displayed ITEM');
   const a=market.get(id)??{stock:0,weighted:0,low:0,high:0};
   a.stock+=stock;a.weighted+=price*stock;
   if(!a.low||a.low>price)a.low=price;
   if(a.high<price)a.high=price;
   if(!safe(a.stock)||!safe(a.weighted))fail('source weighted price');
   market.set(id,a);
  }
 }
 return market;
}
const surveyReviews=new WeakSet();
/** Original compiler assigns sort from @out_item insertion order before id sort. */
export function reviewOriginalMarketSurvey(sources,profile=STANDARD_STREET_PROFILE){
 const warehouse=reviewOriginalWarehouse(sources,profile);
 if(!warehouse.surveyReviewed)fail('source shop-c required');
 for(const [key,sha] of Object.entries({compilerSource:'1da8cce1e76ad6159325a37faec68efaa82c7f69',localeSource:'a512f6887cee214e66828769a382ad2b18bcd5b3',pageSource:'aa8b04dcec124276cb5b4eeeba650137b4449779'})){
  const s=sources[key];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+key);
 }
 const blocks=parseDsl(sources.itemDsl,'custom/inc-item-data.cgi').blocks.filter(b=>b.kind==='ITEM');
 const items=blocks.map(b=>Object.freeze({id:Number(b.fields.no[0].value),name:b.fields.name[0].value}));
 if(items.length!==profile.itemCount||new Set(items.map(x=>x.id)).size!==profile.itemCount||items.some(x=>!safe(x.id)||x.id<1||x.id>profile.itemCount))fail('source ITEM sort');
 const labels={};
 for(const key of ['なし','すべて','商店通り','相場表示','商品で検索','店名で検索','相場を調査','商品名','今期','前期','総売上数','最安値','最高値','販売相場','標準価格','需要供給バランス']){
  const marker='msgid '+JSON.stringify(key)+'\nmsgstr ',i=sources.localeSource.indexOf(marker);
  if(i<0)fail('source locale '+key);
  labels[key]=JSON.parse(sources.localeSource.slice(i+marker.length).split('\n')[0]);
 }
 const review=Object.freeze({warehouse,items:Object.freeze(items),labels:Object.freeze(labels)});surveyReviews.add(review);return review;
}
function addSourceSales(totals,raw){
 if(raw==null)return;
 if(typeof raw!=='object'||Array.isArray(raw))fail('source sales map');
 for(const [key,count] of Object.entries(raw)){
  const id=Number(key);if(!/^[1-9]\d*$/.test(key)||!safe(id)||id>=totals.length||!safe(count))fail('source sales count');
  totals[id]+=count;if(!safe(totals[id]))fail('source summed sales');
 }
}
/** Public shop-c projection. D supplies only authenticated same-street active
 * DataRead rows and effective overlay. B still owns shop-a/shop-b behavior.
 * Do not publish private owner stock maps, credentials or WorldState. */
export function describeOriginalMarketSurvey({reviewed,shops,normalCommerce,overlay,population,viewerId=null,mobile=false,page=0,tp=0,itn=0,senditem=0}){
 if(!surveyReviews.has(reviewed)||!isReviewedNormalCommerceItems(normalCommerce)||!overlay?.saleRules||!Array.isArray(shops)||
  !safe(population)||population===0||typeof mobile!=='boolean'||!Number.isSafeInteger(page)||![tp,itn,senditem].every(safe)||tp>10||itn>reviewed.items.length||
  (viewerId!==null&&(!safe(viewerId)||viewerId===0)))fail('source survey inputs');
 const ids=new Set(),today=Array(reviewed.items.length+1).fill(0),yesterday=Array(reviewed.items.length+1).fill(0),labels=reviewed.labels;
 for(const shop of shops){
  if(!shop||shop.status!==1||!safe(shop.id)||shop.id===0||ids.has(shop.id)||typeof shop.shopname!=='string'||!shop.shopname.length)fail('active same-street shop required');
  ids.add(shop.id);addSourceSales(today,shop.itemtoday);addSourceSales(yesterday,shop.itemyesterday);
 }
 if(viewerId!==null&&!ids.has(viewerId))fail('viewer outside street');
 const market=aggregateDisplayedMarket(shops,overlay,reviewed.items.length),rows=[];
 for(const {id,name} of reviewed.items){
  const a=market.get(id);if(!a)continue;
  const item=normalCommerce.items[id-1],popular=overlay.saleRules[id].popularSeconds;
  const {marketprice,uppoint}=calculateSourceMarketStatus({stock:a.stock,weightedPrice:a.weighted,popular,population,saleSpeed:reviewed.warehouse.saleSpeed});
  // CGI blanks all three market prices when the truncated weighted price is 0.
  rows.push({itemId:id,name,typeId:item.type,soldToday:today[id],soldYesterday:yesterday[id],
   lowestPrice:marketprice?a.low:null,highestPrice:marketprice?a.high:null,marketPrice:marketprice||null,
   missingMarketPriceText:marketprice?null:mobile?'0':' ',standardPrice:item.price,supplyPoint:uppoint,balance:originalMarketBalance(uppoint),graph:mobile?null:originalMarketGraph(uppoint),graphDisplay:describeOriginalMarketGraph(uppoint,{mobile}),
   itemLink:{kind:'shop-a',itn:id}});
 }
 const pageRows=mobile?5:25,paging=sourcePage(rows.length,pageRows,page);
 return {source:'r4-frozen-market-survey.v1',title:labels['商店通り']+'：'+labels['相場表示'],mobile,pageRows,total:rows.length,...paging,
  pageNumbers:paging.pageMax?sourcePageNumbers(paging.page,paging.pageMax):[],pageLink:{kind:'shop-c',t:3},
  headings:[labels['商品名'],labels['今期']+'/'+labels['前期']+' '+labels['総売上数'],labels['最安値'],labels['最高値'],labels['販売相場'],labels['標準価格'],labels['需要供給バランス']],
  types:reviewed.warehouse.types,
  productSearch:{kind:'shop-a',label:labels['商品で検索'],tp,options:[{itemId:0,name:labels['なし'],selected:itn===0},...rows.filter(r=>!tp||r.typeId===tp).map(r=>({itemId:r.itemId,name:r.name,selected:r.itemId===itn}))]},
  shopSearch:{kind:'shop-b',label:labels['店名で検索'],options:[{shopId:null,name:labels['すべて'],selected:false},...shops.filter(s=>s.id!==viewerId).map(s=>({shopId:s.id,name:s.shopname,selected:s.id===senditem}))]},
  surveyAction:{kind:'shop-c',label:labels['相場を調査']},rows:rows.slice(paging.start,paging.end+1)};
}

/** Full inc-stock/item read projection for a trusted same-street owner.
 * Owner holdings, EXP, sales and listing rows never come from other shops.
 * Only source GetMarketStatus aggregates the street. No buy/use/discard
 * permission or world mutation is implied by a displayed item link. */
export function describeOriginalOwnerWarehouse({reviewed,shops,ownerId,normalCommerce,overlay,population,limits,tp=0,mobile=false}){
 if(!surveyReviews.has(reviewed)||!reviewed.warehouse.itemDetailReviewed||!isReviewedNormalCommerceItems(normalCommerce)||
    !overlay?.saleRules||!Array.isArray(shops)||!safe(ownerId)||!ownerId||!safe(population)||!population||
    !Array.isArray(limits)||limits.length!==reviewed.items.length||limits.some(r=>!safe(r?.limit))||
    !safe(tp)||tp>10||typeof mobile!=='boolean')fail('authenticated source warehouse inputs');
 const ids=new Set();
 for(const s of shops){
  if(!s||s.status!==1||!safe(s.id)||!s.id||ids.has(s.id))fail('active same-street warehouse shops');
  ids.add(s.id);
 }
 const shop=shops.find(s=>s.id===ownerId);
 if(!shop||!safe(shop.trush??0)||!Array.isArray(shop.item)||shop.item.length!==reviewed.items.length||!shop.item.every(safe))fail('source warehouse owner');
 const market=aggregateDisplayedMarket(shops,overlay,reviewed.items.length),blocked=(shop.trush??0)>5000000,storageRows=[],retailRows=[],marketItems=[];
 for(const {id,name} of reviewed.items){
  const item=normalCommerce.items[id-1],count=shop.item[id-1],experience=shop.exp?.[id]??0,soldToday=shop.itemtoday?.[id]??0,soldYesterday=shop.itemyesterday?.[id]??0;
  if(![count,experience,soldToday,soldYesterday].every(safe))fail('source owner warehouse row');
  const a=market.get(id),popular=overlay.saleRules[id]?.popularSeconds??item.popular;
  if(!safe(popular))fail('source effective popularity');
  const status=a?calculateSourceMarketStatus({stock:a.stock,weightedPrice:a.weighted,popular,population,saleSpeed:reviewed.warehouse.saleSpeed}):null;
  const marketPrice=status?.marketprice||null,point=status?.uppoint??0,storage=item.flag.includes('s');
  const shelfListings=shop.showcase.flatMap((listed,i)=>listed===id?[{shelf:i,number:i+1,price:shop.price[i]}]:[]);
  const common={itemId:id,name,typeId:item.type,storage,count,experience,experiencePercent:experience?Math.trunc(experience/10):null,
   soldToday,soldYesterday,compiledCost:item.cost,stockLimit:limits[id-1].limit,standardPrice:item.price,shelfListings,
   displayedStock:a?.stock??0,marketPrice,lowestPrice:marketPrice?a.low:null,highestPrice:marketPrice?a.high:null,popularSeconds:popular,
   saleWarning:storage?'not-listable':popular===0?'no-sales':popular>800000?'rare-sales':null,
   supplyPoint:point,balance:originalMarketBalance(point),graph:mobile?null:originalMarketGraph(point),graphDisplay:describeOriginalMarketGraph(point,{mobile})};
  marketItems.push(common);
  // Yesterday alone is insufficient. Filter tp only applies to retail.
  if(blocked||!(count||soldToday||experience)||(!storage&&tp&&item.type!==tp))continue;
  const supplyPoint=point||10;
  const row={...common,supplyPoint,balance:originalMarketBalance(supplyPoint),graph:mobile?null:originalMarketGraph(supplyPoint),graphDisplay:describeOriginalMarketGraph(supplyPoint,{mobile}),
   itemLink:count?{kind:'item',no:id,bk:'s'}:null};
  (storage?storageRows:retailRows).push(row);
 }
 return {source:'r4-frozen-owner-warehouse.v1',shopId:ownerId,mobile,tp,blocked,types:reviewed.warehouse.types,
  storageRows,retailRows,rows:[...storageRows,...retailRows],marketItems,
  navigation:{news:'log',market:'shop-m',street:'shop-a',shop:'main',sweep:blocked?'sweep':null}};
}
