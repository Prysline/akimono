/** Frozen DataRead order and log.cgi t=4 / inc-html-ranking.cgi.
 * Pure source projection. D owns authorization, same-street persisted order,
 * publication and public DTO. Never return whole DT or cached point.
 */
import {MAX_GOODS_ID,streetProfileOf} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {parseDsl} from './parse-dsl.mjs';
import {calculateSourceShopPoint} from './original-period-solo-sort.mjs';
import {sourcePage,sourcePageNumbers} from './shared-source-news-query.mjs';
import {reviewOriginalNewsAwards,formatOriginalNewsMoney,describeOriginalNewsPopularity} from './original-r4-news-awards.mjs';
import {readOriginalDignityConfig,sourceDignityLevel} from './original-r4-balance-view.mjs';
import {projectOriginalOwnerClockFields} from './original-r4-settlement-menu.mjs';
import {reviewNormalCommerceItems} from './reviewed-normal-commerce-items.mjs';
const pins={
 rankingSource:'874c006b7cb51eebd0ace80916b09266d5986154',
 topSource:'65f531659957370efd0ec367679cfd9ad64fb450',
 pageSource:'aa8b04dcec124276cb5b4eeeba650137b4449779',
 timeSource:'e164091d4dc6de084bb4770e0b9b4bf6005d9f3f',
 imageSource:'052f580fdc420c630bb907187d4e2e1382f0c669',
};
const reviews=new WeakSet();
const fail=m=>{throw new RangeError('R4 original news ranking: '+m)};
const desktopKeys=['点数','店長','ジョブ','店名　人気','今期売上','資金','熟練','商品 【創業】 コメント'];
const mobileKeys=['RANK','点数','店名','人気','資金','本売','昨売','維持','一押','一言','昨税','熟練','創業'];
export function reviewOriginalNewsRanking(sources){
 for(const [key,sha] of Object.entries(pins)){
  const s=sources?.[key];
  if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+key);
 }
 const commerce=reviewNormalCommerceItems(sources);
 const profile=streetProfileOf({itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb'},sources),{typeCount,noodles={}}=profile,awards=reviewOriginalNewsAwards(sources,profile),parsed=parseDsl(sources.itemDsl,'custom/inc-item-data.cgi');
 const define=parsed.blocks.find(b=>b.kind==='DEFINE');
 const jobs=Object.fromEntries(define.fields.job.map(r=>r.value.trim().split(/\s+/)));
 const types=Array.from({length:typeCount+1},(_,i)=>define.fields['type'+i][0].value);
 const items=Object.fromEntries(parsed.blocks.filter(b=>b.kind==='ITEM').map(b=>{
  const id=Number(b.fields.no[0].value);
  return [id,Object.freeze({itemId:id,name:b.fields.name[0].value,code:b.fields.code[0].value,typeId:commerce.items[id-1].type})];
 }));
 const labels=Object.create(null);
 for(const key of new Set([...desktopKeys,...mobileKeys,'新聞：順位リスト','トップ %1の店舗','詳細','すっぴん','不明','専門店','時間','日','万','億','以下','(新)','%1回優勝'])){
  const marker='msgid '+JSON.stringify(key)+'\nmsgstr ';
  const start=sources.localeSource.indexOf(marker);
  if(start<0)fail('source locale '+key);
  labels[key]=JSON.parse(sources.localeSource.slice(start+marker.length).split('\n')[0]);
  if(!labels[key])fail('empty source locale '+key);
 }
 const review=Object.freeze({awards,labels:Object.freeze(labels),items:Object.freeze(items),types:Object.freeze(types),jobs:Object.freeze(jobs),noodles,
  pageRows:10,topPageRows:5});
 reviews.add(review);return review;
}
function integer(value,key,{signed=false,empty=false}={}){
 if(empty&&(value===undefined||value===null||value===''))return 0;
 if(typeof value==='string'&&/^[+-]?\d+$/.test(value))value=Number(value);
 if(!Number.isSafeInteger(value)||(!signed&&value<0))fail('invalid '+key);
 return value===0?0:value;
}
function txt(value,key,empty=false){
 if(empty&&(value===undefined||value===null))return '';
 if(typeof value!=='string'||(!empty&&!value.length))fail('invalid '+key);
 return value;
}
function ident(value,key){
 if(value===undefined||value===null)value='';
 if(typeof value!=='string'&&!Number.isSafeInteger(value))fail('invalid '+key);
 const t=String(value);
 if(!/^[A-Za-z0-9_-]*$/.test(t))fail('invalid '+key);
 return t;
}
function ordered(reviewed,shops){
 if(!reviews.has(reviewed)||!Array.isArray(shops))fail('reviewed source and DataRead order required');
 const ids=new Set();
 return shops.map(shop=>{
  if(!shop||typeof shop!=='object'||integer(shop.status,'status')!==1)fail('active DataRead shop required');
  const id=integer(shop.id,'id');if(!id||ids.has(id))fail('invalid or duplicate shop id');
  ids.add(id);
  return {shop,id,shopName:txt(shop.shopname,'shopname'),ownerName:txt(shop.name,'name'),icon:ident(shop.icon,'icon')};
 });
}
function point(shop){
 const fields={};
 for(const k of ['rank','profitstock','saletoday','taxtoday','paytoday','rankingcount'])fields[k]=integer(shop[k],k,{empty:true,signed:k==='profitstock'});
 return calculateSourceShopPoint(fields);
}
function wealth(reviewed,money){
 if(money<0)return {kind:'debt',text:'サラ金生活'};
 const units=Math.trunc((money+9999)/10000);
 for(const ceiling of [10,20,50,100,500,1000,5000,10000,50000,100000]){
  if(units<=ceiling){
   const amount=ceiling<10000?ceiling:ceiling/10000,unit=reviewed.labels[ceiling<10000?'万':'億'];
   return {kind:'ceiling',ceiling:ceiling*10000,text:amount+unit+'円'+reviewed.labels['以下']};
  }
 }
 return {kind:'unclassified',text:''};
}
function winMarker(reviewed,count,mobile){
 if(!count)return null;
 const label=reviewed.labels['%1回優勝'].replace('%1',String(count));
 return {count,level:1+[3,5,7,9,11].filter(x=>count>=x).length,text:mobile?String(count)+label:label};
}
function founding(reviewed,seconds){
 const h=Math.trunc(seconds/3600);
 return h<24?h+reviewed.labels['時間']:Math.trunc(h/24)+reviewed.labels['日'];
}
// Udon street: locale/zh_TW.po of custom/inc-html-ranking.cgi and orilist.cgi.
const othersNoodles={udon:'（其它店鋪的原創烏龍麵）',soba:'（其它店鋪的原創蕎麥麵）'};
const hallTitles={udon:'原創烏龍麵店',soba:'原創蕎麥麵店'};
export const isNoodleHallKind=kind=>Object.hasOwn(hallTitles,kind);
// Perl reads the name "0" as no name.
const noodleName=(shop,kind)=>{const name=txt(shop.user?.[kind],kind,true);return name==='0'?'':name};
function shelves(reviewed,shop){
 const count=integer(shop.showcasecount,'showcasecount');
 if(count<1||count>8||!Array.isArray(shop.showcase)||!Array.isArray(shop.price)||
    shop.showcase.length!==count||shop.price.length!==count)fail('source shelf shape');
 const rows=[];let type=-1;
 for(let slot=0;slot<count;slot++){
  const id=integer(shop.showcase[slot],'shelf item',{empty:true}),price=integer(shop.price[slot],'shelf price',{empty:true});
  const item=id?reviewed.items[id]:null;
  if(id&&!item)fail('unknown source item');
  const t=item?.typeId??0;
  type=type!==-1&&t!==type?0:t;
  // Original ranking shows assigned shelf even if its stock has fallen to 0.
  if(item)rows.push({slot,...item,typeName:reviewed.types[t]});
 }
 const first=rows[0]?.slot===0?rows[0]:null;
 // Udon street: a shop's own noodles go by the name the shop gave them.
 const noodle=first&&reviewed.noodles[first.itemId],name=noodle?noodleName(shop,noodle)||othersNoodles[noodle]:first?.name;
 const firstPrice=first?integer(shop.price[0],'representative price',{empty:true}):null;
 return {showcase:rows,specialtyTypeId:type||null,specialtyTypeName:type?reviewed.types[type]:null,
  representative:first?{itemId:first.itemId,name,price:firstPrice,priceText:formatOriginalNewsMoney(reviewed.awards,firstPrice)}:null};
}
function row(reviewed,entry,index,nowSeconds,guest,mobile,homepage,guildNames){
 const {shop,id,shopName,ownerName,icon}=entry;
 const rankPosition=index+1,previousRank=integer(shop.rankingyesterday,'rankingyesterday',{empty:true});
 const change=previousRank?previousRank-rankPosition:null;
 const rankChange={previousRank:previousRank||null,delta:change,text:change===null?(homepage?reviewed.labels['(新)']:'(新)'):change===0?' → ':change<0?'↓'+(-change):'↑'+change};
 const job=ident(shop.job,'job'),guild=ident(shop.guild,'guild');
 if(job&&!Object.hasOwn(reviewed.jobs,job))fail('unknown source job');
 const exp=shop.exp??{};
 if(!exp||typeof exp!=='object'||Array.isArray(exp))fail('source exp map');
 const expTotal=Object.entries(exp).reduce((sum,[key,value])=>{
  if(!/^[1-9]\d*$/.test(key)||Number(key)>MAX_GOODS_ID)fail('source exp item');
  return sum+integer(value,'exp',{empty:true});
 },0);
 if(!Number.isSafeInteger(expTotal))fail('source exp total');
 const foundedSeconds=nowSeconds-integer(shop.foundation,'foundation');
 if(foundedSeconds<0||!Number.isSafeInteger(foundedSeconds))fail('source foundation time');
 const sales=integer(shop.saletoday,'saletoday',{empty:true}),money=integer(shop.money,'money',{signed:true,empty:true});
 return {shopId:id,rankPosition,rankChange,point:point(shop),ownerName,shopName,icon,
  job:{code:job,name:job?reviewed.jobs[job]:reviewed.labels['すっぴん']},
  guild:guild?{code:guild,name:Object.hasOwn(guildNames,guild)&&typeof guildNames[guild]==='string'&&guildNames[guild]?guildNames[guild]:reviewed.labels['不明']}:null,
  popularity:describeOriginalNewsPopularity(reviewed.awards,shop.rank,mobile),
  salesToday:sales,salesTodayText:formatOriginalNewsMoney(reviewed.awards,sales),wealth:wealth(reviewed,money),
  experiencePercent:Math.trunc(expTotal/10),...shelves(reviewed,shop),foundedText:founding(reviewed,foundedSeconds),
  comment:txt(shop.comment,'comment',true),wins:winMarker(reviewed,integer(shop.rankingcount,'rankingcount',{empty:true}),mobile),
  // No password/session query. Original homepage's shop.cgi is absent in frozen Core.
  shopLink:guest?null:homepage?{kind:'unavailable-original-handler',handler:'shop.cgi',shopId:id}:{kind:'shop-b',shopId:id}};
}
export function describeOriginalNewsRanking({reviewed,shops,nowSeconds,guest=true,mobile=false,page=0,guildNames={},homepage=false}){
 const entries=ordered(reviewed,shops);
 if(!Number.isSafeInteger(nowSeconds)||nowSeconds<0||typeof guest!=='boolean'||typeof mobile!=='boolean'||typeof homepage!=='boolean'||
    !guildNames||typeof guildNames!=='object'||Array.isArray(guildNames))fail('source ranking request');
 const rowsPerPage=homepage?reviewed.topPageRows:reviewed.pageRows;
 const paging=sourcePage(entries.length,rowsPerPage,page);
 const rows=entries.slice(paging.start,paging.end+1).map((entry,i)=>row(reviewed,entry,paging.start+i,nowSeconds,guest,mobile,homepage,guildNames));
 return {source:homepage?'r4-frozen-top-ranking.v1':'r4-frozen-news-ranking.v1',mobile,guest,
  title:homepage?reviewed.labels['トップ %1の店舗'].replace('%1',String(rowsPerPage)):reviewed.labels['新聞：順位リスト'],
  pageRows:rowsPerPage,total:entries.length,...paging,pageNumbers:homepage||!paging.pageMax?[]:sourcePageNumbers(paging.page,paging.pageMax),
  headings:homepage||!mobile?desktopKeys.map(k=>reviewed.labels[k]):[],
  mobileLabels:!homepage&&mobile?Object.fromEntries(mobileKeys.map(k=>[k,reviewed.labels[k]+':'])):{},
  detailLink:homepage?{kind:'news-ranking',t:4}:null,rows};
}

/** Udon street custom/orilist.cgi: the shops that named noodles of their own,
 * in the order of the street. A street without such noodles has no hall. */
export function describeNoodleHall({reviewed,shops,kind,page=0}){
 const entries=ordered(reviewed,shops);
 if(!isNoodleHallKind(kind)||!Object.values(reviewed.noodles).includes(kind))fail('noodle hall unavailable');
 const named=entries.filter(({shop})=>noodleName(shop,kind)),paging=sourcePage(named.length,reviewed.pageRows,page);
 return {source:'r4-frozen-noodle-hall.v1',kind,title:hallTitles[kind],pageRows:reviewed.pageRows,total:named.length,...paging,
  pageNumbers:paging.pageMax?sourcePageNumbers(paging.page,paging.pageMax):[],
  rows:named.slice(paging.start,paging.end+1).map(({shop,id,shopName,ownerName,icon})=>{
   const {specialtyTypeId,specialtyTypeName}=shelves(reviewed,shop);
   return {shopId:id,ownerName,shopName,icon,noodle:noodleName(shop,kind),specialtyTypeId,specialtyTypeName,comment:txt(shop.comment,'comment',true)};
  })};
}

const informationReviews=new WeakSet();
/** Separate source review so the existing ranking contract remains compatible. */
export function reviewOriginalNewsInformation(sources){
 const ranking=reviewOriginalNewsRanking(sources);
 for(const [key,sha] of Object.entries({dignitySource:'d2228182c15278cb73b68617261ae3ba618fdc46',ownerInfoSource:'cd05f0a0a65c1d8be7e242d4d92754123ce72b1a'})){
  const s=sources[key];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+key);
 }
 const dignity=readOriginalDignityConfig(sources.configSource),labels={};
 for(const key of ['新聞：爵位リスト','爵位','時間#A','行動可能まであと %1','秒','分']){
  const marker='msgid '+JSON.stringify(key)+'\nmsgstr ',i=sources.localeSource.indexOf(marker);
  if(i<0)fail('source locale '+key);
  labels[key]=JSON.parse(sources.localeSource.slice(i+marker.length).split('\n')[0]);
 }
 const result=Object.freeze({ranking,dignity,labels:Object.freeze(labels)});informationReviews.add(result);return result;
}
export function describeOriginalNewsDignity({reviewed,shops}){
 if(!informationReviews.has(reviewed))fail('reviewed information source');
 const entries=ordered(reviewed.ranking,shops),{names,points}=reviewed.dignity;
 const groups=points.slice(1).map((minimum,i)=>({level:i+1,name:names[i+1],minimum,shops:[]}));
 for(const {shop,shopName} of entries){
  const dignity=integer(shop.dignity,'dignity',{empty:true});
  const level=sourceDignityLevel(dignity,points);
  if(level)groups[level-1].shops.push(shopName);
 }
 return {source:'r4-frozen-news-dignity.v1',title:reviewed.labels['新聞：爵位リスト'],headings:[reviewed.labels['爵位'],reviewed.ranking.labels['店名']],rows:groups.reverse().map(g=>({...g,shopNamesText:g.shops.join('， ')}))};
}
/** ownerId must be resolved by D's authenticated actor, never a public query parameter. */
export function describeOriginalNewsOwnerInfo({reviewed,shops,ownerId,nowSeconds,guest=true,mobile=false}){
 if(!informationReviews.has(reviewed)||typeof guest!=='boolean'||typeof mobile!=='boolean')fail('reviewed owner source');
 if(guest||mobile)return null;
 const entries=ordered(reviewed.ranking,shops),id=integer(ownerId,'authenticated owner id');
 const index=entries.findIndex(e=>e.id===id);if(index<0)fail('owner outside street');
 const {shop,shopName}=entries[index];
 const now=integer(nowSeconds,'owner now'),time=integer(shop.time,'owner time',{signed:true});
 const clock=projectOriginalOwnerClockFields({nowSeconds:now,time});
 const money=integer(shop.money,'owner money',{signed:true,empty:true});
 return {source:'r4-frozen-news-owner-info.v1',shopId:id,rankPosition:index+1,shopName,point:point(shop),money,moneyText:formatOriginalNewsMoney(reviewed.ranking.awards,money),clock,
  labels:{rank:'RANK',shopName:reviewed.ranking.labels['店名'],point:reviewed.ranking.labels['点数'],money:reviewed.ranking.labels['資金'],time:reviewed.labels['時間#A'].replaceAll('#A','')}};
}
