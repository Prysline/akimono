// F37: exact D80 desktop loopback account HTTP boundary.
// No legacy state API, client identity, credentials persistence or retry.
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>plain(v)&&Object.keys(v).sort().join(',')===keys;
const uncertain=()=>({kind:'unknown'});
// D85 exact source clock. No client clock, elapsed-time simulation or raw timestamp fallback.
function ownerClockView(v,now,shopTime){
 if(!plain(v)||v.source!=='r4-frozen-owner-clock.v1'||!integer(now)||!integer(shopTime)||
    !Number.isSafeInteger(v.remainingSeconds)||v.remainingSeconds!==now-shopTime||
    !integer(v.displaySeconds)||v.displaySeconds!==(v.remainingSeconds<0?-v.remainingSeconds:Math.min(v.remainingSeconds,259200))||
    typeof v.label!=='string'||!v.label)return null;
 return {source:v.source,remainingSeconds:v.remainingSeconds,displaySeconds:v.displaySeconds,label:v.label};
}
function sweepView(s){
 if(!plain(s)||!integer(s.garbageKg)||!integer(s.estimatedHours)||!integer(s.availableHours)||
    typeof s.canSweep!=='boolean'||!Array.isArray(s.options)||
    s.options.some(o=>!plain(o)||!integer(o.hours)||o.hours<1||typeof o.label!=='string'))return null;
 return {garbageKg:s.garbageKg,estimatedHours:s.estimatedHours,availableHours:s.availableHours,
   canSweep:s.canSweep,options:s.options.map(o=>({hours:o.hours,label:o.label}))};
}
function sweepReceipt(v){
 const d=v.details;
 return exact(v,'code,details,ok,revision')&&v.code==='COMMITTED'&&integer(v.revision)&&
   exact(d,'effectiveHours,garbageRemoved,shopId,timeSpentSeconds')&&integer(d.shopId)&&d.shopId>=100&&
   integer(d.effectiveHours)&&d.effectiveHours>0&&integer(d.garbageRemoved)&&integer(d.timeSpentSeconds)?
   {kind:'ok',revision:v.revision,details:{shopId:d.shopId,effectiveHours:d.effectiveHours,garbageRemoved:d.garbageRemoved,timeSpentSeconds:d.timeSpentSeconds}}:uncertain();
}

const itemId=n=>integer(n)&&n>=1&&n<=79;
const label=v=>typeof v==='string';
// A missing form denotes D94's bounded custom-quantity contract. A supplied
// malformed or foreign form is NOT that contract and must not re-enable it.
function marketFormView(o){
 const f=o.form;
 if(!plain(f)||f.source!=='r4-frozen-buy-form.v1'||typeof f.available!=='boolean'||
    !(f.reason===null||label(f.reason))||!Array.isArray(f.options)||
    (!f.available&&f.options.length!==0)||(f.available&&!o.canBuy)||
    f.options.some((p,i)=>!plain(p)||!integer(p.count)||p.count<1||p.count>o.marketStock||
      (i>0&&p.count<=f.options[i-1].count)||!label(p.label)))return null;
 return {source:f.source,available:f.available,reason:f.reason,options:f.options.map(p=>({count:p.count,label:p.label}))};
}
function marketView(rows){
 if(!Array.isArray(rows)||rows.some(o=>!plain(o)||!itemId(o.itemId)||!label(o.name)||
    !(o.price===null||integer(o.price))||!integer(o.marketStock)||!integer(o.owned)||
    !(o.shelf===null||integer(o.shelf)&&o.shelf<=79)||typeof o.canBuy!=='boolean'))return null;
 return rows.map(o=>({itemId:o.itemId,name:o.name,price:o.price,marketStock:o.marketStock,owned:o.owned,
   shelf:o.shelf,canBuy:o.canBuy,reason:label(o.reason)?o.reason:null,
   form:marketFormView(o),...(Object.hasOwn(o,'form')&&marketFormView(o)===null?{formInvalid:true}:{})}));
}
function materialView(o){
 if(!Array.isArray(o.materials)||!Array.isArray(o.materialRoutes)||o.materials.length!==o.materialRoutes.length||
    o.materials.some((m,i)=>!plain(m)||!itemId(m.itemId)||!integer(m.count)||m.count<1||
      !plain(o.materialRoutes[i])||o.materialRoutes[i].itemId!==m.itemId||o.materialRoutes[i].required!==m.count||
      !label(o.materialRoutes[i].name)||!integer(o.materialRoutes[i].owned)||!integer(o.materialRoutes[i].missing)))return null;
 return o.materialRoutes.map(r=>({itemId:r.itemId,name:r.name,required:r.required,owned:r.owned,missing:r.missing}));
}
function useView(rows){
 if(!Array.isArray(rows)||rows.some(o=>!plain(o)||!itemId(o.itemId)||!integer(o.useId)||!label(o.itemName)||
    !label(o.useName)||!integer(o.owned)||!integer(o.maxUseCount)||!integer(o.moneyPerUse)||
    !integer(o.timePerUseSeconds)||typeof o.canUse!=='boolean'||typeof o.singleUseOnly!=='boolean'))return null;
 return rows.map(o=>({itemId:o.itemId,useId:o.useId,itemName:o.itemName,useName:o.useName,owned:o.owned,
   maxUseCount:o.maxUseCount,moneyPerUse:o.moneyPerUse,timePerUseSeconds:o.timePerUseSeconds,
   canUse:o.canUse,singleUseOnly:o.singleUseOnly,reason:label(o.reason)?o.reason:null,
   ...(Object.hasOwn(o,'materials')?{materials:materialView(o)}:{}),
   ...(integer(o.proficiency)&&integer(o.requiredProficiency)?{proficiency:o.proficiency,requiredProficiency:o.requiredProficiency}:{}),
   ...(label(o.maxUseCountReason)?{maxUseCountReason:o.maxUseCountReason}:{})}));
}
// Optional result is separately validated. A malformed presentation does
// not invalidate an otherwise confirmed economic receipt.
function useResultView(v,d,revision){
 if(!plain(v)||v.source!=='r4-frozen-use-result.v1'||v.revision!==revision||v.shopId!==d.shopId||
    v.itemId!==d.itemId||v.useId!==d.useId||v.effectiveCount!==d.effectiveCount||
    v.performed!==true||!label(v.title)||!Array.isArray(v.lines)||!v.lines.length)return null;
 const kinds=['message','count','money','time','acquired','consumed'];
 if(v.lines.some(l=>!plain(l)||!kinds.includes(l.kind)||!label(l.text)))return null;
 if(v.lines.filter(l=>l.kind==='count').length!==1||v.lines.filter(l=>l.kind==='time').length!==1||
    v.lines.find(l=>l.kind==='count').count!==d.effectiveCount||
    v.lines.find(l=>l.kind==='time').seconds!==d.timeSpentSeconds)return null;
 const money=v.lines.filter(l=>l.kind==='money');
 if(d.moneySpent?money.length!==1||money[0].amount!==d.moneySpent:money.length!==0)return null;
 for(const l of v.lines.filter(l=>['acquired','consumed'].includes(l.kind))){
  if(!Array.isArray(l.rows)||!l.rows.length||l.rows.some(r=>!plain(r)||!itemId(r.itemId)||!integer(r.count)||!integer(r.remaining)||
     !label(r.name)||!label(r.scale)||!label(r.remainingText)))return null;
 }
 return {revision,title:v.title,lines:v.lines.map(l=>({kind:l.kind,text:l.text})),itemId:v.itemId};
}
function commerceReceipt(path,v,payload){
 const d=v.details;
 if(!exact(v,'code,details,ok,revision')||v.code!=='COMMITTED'||!integer(v.revision)||!plain(d)||
    !integer(d.shopId)||d.shopId<100||d.itemId!==payload.itemId)return uncertain();
 const fields=path==='buy'?['purchasedCount','unitPrice','totalPaid','tax','timeConsumedSeconds']:
   ['effectiveCount','moneySpent','timeSpentSeconds'];
 if(fields.some(k=>!integer(d[k]))||d[fields[0]]<1||
    (path==='buy'?d.unitPrice!==payload.expectedPrice:d.useId!==payload.useId))return uncertain();
 const presentation=path!=='buy'&&Object.hasOwn(d,'useResultStatus');
 const view=presentation&&d.useResultStatus==='available'?useResultView(d.useResult,d,v.revision):null;
 return {kind:'ok',revision:v.revision,details:{shopId:d.shopId,itemId:d.itemId,
   ...(path==='buy'?{}:{useId:d.useId}),...Object.fromEntries(fields.map(k=>[k,d[k]]))},
   ...(presentation?{useResultStatus:view?'available':'unavailable',useResult:view}:{})};
}

const integerFields=(o,keys)=>keys.every(k=>integer(o[k]));
function warehouseDetail(rows){
 if(!Array.isArray(rows)||rows.length!==79||new Set(rows.map(r=>r?.itemId)).size!==79||
    rows.some(r=>!plain(r)||!itemId(r.itemId)||typeof r.storage!=='boolean'||
      !integerFields(r,['count','standardPrice','compiledCost','stockLimit','displayedStock'])||
      !['marketPrice','lowestPrice','highestPrice'].every(k=>r[k]===null||integer(r[k]))||
      ![null,'not-listable','no-sales','rare-sales'].includes(r.saleWarning)||
      !plain(r.balance)||!label(r.balance.label)||!(r.balance.percent===null||integer(r.balance.percent))))return null;
 return rows.map(r=>({itemId:r.itemId,storage:r.storage,count:r.count,standardPrice:r.standardPrice,
   compiledCost:r.compiledCost,stockLimit:r.stockLimit,displayedStock:r.displayedStock,
   marketPrice:r.marketPrice,lowestPrice:r.lowestPrice,highestPrice:r.highestPrice,saleWarning:r.saleWarning,
   balance:{label:r.balance.label,percent:r.balance.percent}}));
}
function warehouseView(v){
 if(!plain(v)||typeof v.blocked!=='boolean'||!Array.isArray(v.rows)||!Array.isArray(v.types)||
    v.types.length!==10||!v.types.every((t,i)=>plain(t)&&t.id===i+1&&label(t.name))||
    (v.blocked&&v.rows.length)||new Set(v.rows.map(r=>r?.itemId)).size!==v.rows.length)return null;
 if(v.rows.some(r=>!plain(r)||!itemId(r.itemId)||typeof r.storage!=='boolean'||!integerFields(r,
    ['typeId','count','experience','soldToday','soldYesterday','compiledCost','stockLimit','standardPrice'])||
    r.typeId<1||r.typeId>10||!(r.marketPrice===null||integer(r.marketPrice))||
    !plain(r.balance)||!label(r.balance.label)||!(r.balance.percent===null||integer(r.balance.percent))))return null;
 return {blocked:v.blocked,types:v.types.map(t=>({id:t.id,name:t.name})),rows:v.rows.map(r=>({
   itemId:r.itemId,storage:r.storage,typeId:r.typeId,count:r.count,experience:r.experience,soldToday:r.soldToday,
   soldYesterday:r.soldYesterday,compiledCost:r.compiledCost,stockLimit:r.stockLimit,standardPrice:r.standardPrice,
   marketPrice:r.marketPrice,balance:{label:r.balance.label,percent:r.balance.percent}
 })),...(Object.hasOwn(v,'marketItems')?{marketItems:warehouseDetail(v.marketItems)}:{})};
}
function discardView(rows){
 if(!Array.isArray(rows)||rows.some(r=>!plain(r)||!itemId(r.itemId)||!integer(r.owned)||r.owned<1||
    typeof r.human!=='boolean'||!Array.isArray(r.options)||r.options.some(o=>!plain(o)||!integer(o.count)||o.count<1||o.count>r.owned||!label(o.label))))return null;
 return rows.map(r=>({itemId:r.itemId,owned:r.owned,human:r.human,options:r.options.map(o=>({count:o.count,label:o.label}))}));
}
function balanceView(v,shop,now,clock){
 const keys=['accruedMaintenance','shelfMaintenance','previousMaintenance','previousTax','baseTaxRate','totalExperiencePercent','dignity','rankingCount'];
 const labels=['foundedLabel','taxModeLabel','jobName','dignityName'];
 if(!plain(v)||!integerFields(v,keys)||!labels.every(k=>label(v[k])))return null;
 const common=Object.fromEntries([...keys,...labels].map(k=>[k,v[k]]));
 if(v.source==='r4-frozen-inc-info-independent.v1')return common;
 // A49 authenticated source projection must describe this exact owner and clock.
 if(v.source!=='r4-frozen-inc-info-owner.v1'||v.shopId!==shop.id||v.ownerName!==shop.ownerName||
    v.shopName!==shop.shopName||v.money!==shop.money||!integer(v.rankPosition)||v.rankPosition<1||
    !integer(v.point)||!integer(v.rank)||v.rank>10000||!integer(v.garbage)||
    (Object.hasOwn(shop,'garbage')&&v.garbage!==shop.garbage)||
    !integer(v.foundedSeconds)||v.foundedSeconds>now||!label(v.guildCode)||
    !integerFields(v,['salesToday','salesYesterday','payToday','payYesterday','taxToday'])||
    v.baseTaxRate>80||!['','（免稅）','（倍稅）'].includes(v.taxModeLabel)||
    (v.taxModeLabel==='（免稅）'&&v.baseTaxRate!==0)||typeof v.mobile!=='boolean'||
    v.moneyStyle!==(!v.mobile&&v.money<0?'negative-before-currency':'currency-prefix'))return null;
 const c=ownerClockView(v.clock,now,shop.time);
 if(!c||!['source','remainingSeconds','displaySeconds','label'].every(k=>c[k]===clock[k]))return null;
 const fee=v.guildFee;
 if(fee!==null&&(!plain(fee)||!v.guildCode||!integer(fee.ratePermille)||fee.ratePermille>1000||
    fee.ratePercent!==fee.ratePermille/10||!integer(fee.amount)))return null;
 return {...common,source:v.source,rankPosition:v.rankPosition,point:v.point,rank:v.rank,garbage:v.garbage,
    foundedSeconds:v.foundedSeconds,salesToday:v.salesToday,salesYesterday:v.salesYesterday,payToday:v.payToday,
    payYesterday:v.payYesterday,taxToday:v.taxToday,guildFee:fee===null?null:{ratePermille:fee.ratePermille,ratePercent:fee.ratePercent,amount:fee.amount},
    mobile:v.mobile,moneyStyle:v.moneyStyle};
}
function shelfView(shop,v){
 if(!integer(shop.showcaseCount)||shop.showcaseCount<1||shop.showcaseCount>8||
    !Array.isArray(shop.showcase)||!Array.isArray(shop.prices)||shop.showcase.length!==shop.showcaseCount||
    shop.prices.length!==shop.showcaseCount||shop.showcase.some(id=>id!==0&&!itemId(id))||shop.prices.some(p=>!integer(p))||
    !plain(v)||!label(v.taxModeLabel)||!Array.isArray(v.rows)||v.rows.length!==shop.showcaseCount||
    v.rows.some((r,i)=>!plain(r)||r.shelf!==i||r.itemId!==shop.showcase[i]))return null;
 if(v.source==='r4-frozen-inc-sc.v1'){
  if(v.rows.some(r=>!(r.tax===null||integer(r.tax))||!(r.taxRate===null||Number.isFinite(r.taxRate))))return null;
  return {taxModeLabel:v.taxModeLabel,rows:v.rows.map((r,i)=>({shelf:i,itemId:r.itemId,price:shop.prices[i],tax:r.tax,taxRate:r.taxRate}))};
 }
 if(v.source!=='r4-frozen-inc-sc-owner.v1'||v.shopId!==shop.id||v.showcaseCount!==shop.showcaseCount||
    typeof v.mobile!=='boolean'||!['','（免稅）','（倍稅）'].includes(v.taxModeLabel))return null;
 const rows=[];
 for(const [i,r] of v.rows.entries()){
  if(r.itemId===0){
   if(r.stock!==0||r.itemLink!==null||r.removeLink!==null)return null;
   rows.push({shelf:i,itemId:0,price:shop.prices[i],tax:null,taxRate:null,stock:0,itemLink:null,removeLink:null});continue;
  }
  if(!integerFields(r,['price','standardPrice','stock','soldToday','soldYesterday','tax','taxRate'])||
     r.price!==shop.prices[i]||r.price<1||r.taxRate>99||
     !exact(r.removeLink,'bk,item,kind,no')||r.removeLink.kind!=='sc-s'||r.removeLink.item!==0||
     r.removeLink.no!==i||r.removeLink.bk!=='sc')return null;
  const l=r.itemLink;
  if(r.stock===0?l!==null:(!exact(l,'bk,kind,no,pr,sc')||l.kind!=='item'||l.no!==r.itemId||
      l.sc!==i+1||l.pr!==r.price||!['main','sc'].includes(l.bk)))return null;
  rows.push({shelf:i,itemId:r.itemId,price:r.price,standardPrice:r.standardPrice,stock:r.stock,
   soldToday:r.soldToday,soldYesterday:r.soldYesterday,tax:r.tax,taxRate:r.taxRate,
   itemLink:l===null?null:{kind:l.kind,no:l.no,sc:l.sc,pr:l.pr,bk:l.bk},
   removeLink:{kind:'sc-s',item:0,no:i,bk:'sc'}});
 }
 return {source:v.source,mobile:v.mobile,taxModeLabel:v.taxModeLabel,rows};
}
function warehouseReceipt(path,v,payload){
 const d=v.details;
 if(!exact(v,'code,details,ok,revision')||v.code!=='COMMITTED'||!integer(v.revision)||!plain(d)||
    !integer(d.shopId)||d.shopId<100)return uncertain();
 const keys=path==='discard'?['itemId','discardedCount','stockAfter','garbageAdded','timeSpentSeconds']:
   ['shelf','displayedItemId','unitPrice','timeAfterSeconds'];
 if(!integerFields(d,keys)||(path==='discard'?d.itemId!==payload.itemId||d.discardedCount<1:
    d.shelf!==payload.shelf||![0,payload.itemId].includes(d.displayedItemId)))return uncertain();
 return {kind:'ok',revision:v.revision,details:{shopId:d.shopId,...Object.fromEntries(keys.map(k=>[k,d[k]]))}};
}
const success=(path,v,payload)=>{
 if(path==='discard'||path==='showcase')return warehouseReceipt(path,v,payload);
 if(['buy','gift','use'].includes(path))return commerceReceipt(path,v,payload);
 if(path==='sweep')return sweepReceipt(v);
 if(path==='status')return exact(v,'ok,revision')&&integer(v.revision)?{kind:'ok',revision:v.revision}:uncertain();
 if(path==='commerce'){
   const s=v.shop,clock=ownerClockView(v.ownerClock,v.nowSeconds,s?.time);
   return v.code==='OWNER_COMMERCE'&&integer(v.revision)&&plain(s)&&integer(s.id)&&s.id>=100&&
     typeof s.shopName==='string'&&typeof s.ownerName==='string'&&Number.isSafeInteger(s.money)&&integer(s.time)&&clock?
     {kind:'ok',revision:v.revision,shop:{id:s.id,shopName:s.shopName,ownerName:s.ownerName,money:s.money,time:s.time},ownerClock:clock,...(Object.hasOwn(v,'sweep')?{sweep:sweepView(v.sweep)}:{}),...(Object.hasOwn(v,'marketOffers')?{marketOffers:marketView(v.marketOffers)}:{}),...(Object.hasOwn(v,'useOffers')?{useOffers:useView(v.useOffers)}:{}),...(Object.hasOwn(v,'warehouse')?{warehouse:warehouseView(v.warehouse)}:{}),...(Object.hasOwn(v,'discardOffers')?{discardOffers:discardView(v.discardOffers)}:{}),...(Object.hasOwn(v,'balance')?{balance:balanceView(v.balance,s,v.nowSeconds,clock)}:{}),...(Object.hasOwn(v,'showcase')?{showcase:shelfView(s,v.showcase)}:{})}:uncertain();
 }
 if(path==='logout')return exact(v,'code,ok')&&v.code==='OWNER_LOGOUT'?{kind:'ok'}:uncertain();
 return exact(v,'code,ok,revision')&&v.code===(path==='login'?'OWNER_LOGIN':'COMMITTED')&&integer(v.revision)?
   {kind:'ok',revision:v.revision}:uncertain();
};
function libraryView(v,id){
 if(v?.source!=='frozen-standard-library.v1')return null;
 if(id===null)return exact(v,'chapters,source')&&Array.isArray(v.chapters)&&v.chapters.length===8&&
  v.chapters.every((c,i)=>exact(c,'id,title')&&c.id===i&&label(c.title)&&c.title.length>0)?{chapters:v.chapters.map(c=>({id:c.id,title:c.title}))}:null;
 const c=v.chapter;
 return exact(v,'chapter,source')&&exact(c,'id,parts,title')&&c.id===id&&label(c.title)&&Array.isArray(c.parts)&&c.parts.length>0&&
  c.parts.every(p=>exact(p,'heading,text')&&typeof p.heading==='boolean'&&label(p.text)&&!/[<>]/.test(p.text))?
  {chapter:{id:c.id,title:c.title,parts:c.parts.map(p=>({heading:p.heading,text:p.text}))}}:null;
}
function wholesaleMarketView(v){
 const m=v?.market;
 if(v?.ok!==true||v.code!=='WHOLESALE_MARKET'||!integer(v.revision)||!plain(m)||m.source!=='r4-frozen-wholesale-market.v1'||!label(m.title)||typeof m.guest!=='boolean'||m.mobile!==false||m.pageRows!==25||!integer(m.page)||!integer(m.pageMax)||m.page>m.pageMax||m.pageMax>3||!integer(m.total)||m.total>79||!Array.isArray(m.pageNumbers)||m.pageNumbers.some(n=>!integer(n)||n>m.pageMax)||!Array.isArray(m.rows)||m.rows.length>25)return null;
 const offers=marketView(v.offers);if(!offers||m.guest&&offers.length)return null;
 if(m.rows.some((r,i)=>!plain(r)||!itemId(r.itemId)||!label(r.name)||!integer(r.typeId)||r.typeId<1||r.typeId>10||!integer(r.shelf)||r.shelf!==m.page*25+i||!integer(r.price)||!integer(r.stock)||r.stock<1||!label(r.priceText)||!label(r.stockText)||(m.guest?(r.owned!==null||r.ownedText!==null||r.purchaseLink!==null):(!integer(r.owned)||!(r.ownedText===null||label(r.ownedText))||r.purchaseLink?.kind!=='buy'||r.purchaseLink.buy!=='0!'+r.shelf+'!'+r.itemId||r.purchaseLink.bk!=='m!'+m.page))))return null;
 if(offers.some(o=>!m.rows.some(r=>r.itemId===o.itemId&&r.shelf===o.shelf&&r.price===o.price&&r.stock===o.marketStock&&r.owned===o.owned)))return null;
 return {kind:'ok',revision:v.revision,title:m.title,guest:m.guest,page:m.page,pageMax:m.pageMax,pageNumbers:[...m.pageNumbers],rows:m.rows.map(r=>({itemId:r.itemId,name:r.name,typeId:r.typeId,shelf:r.shelf,priceText:r.priceText,stockText:r.stockText,ownedText:r.ownedText})),offers};
}
// F80: D110 committed single active shop, desktop, read-only. Never promote sourceBuyIntent to an action.
function streetListsView(v){
 if(!exact(v,'code,ok,peerPurchaseAvailable,products,revision,scope,shops')||v.ok!==true||v.code!=='STREET_LISTS'||!integer(v.revision)||v.scope!=='stable-independent-desktop'||v.peerPurchaseAvailable!==false)return null;
 const p=v.products,s=v.shops;
 const meta=x=>plain(x)&&x.committable===false&&Array.isArray(x.pageInfo)&&x.pageInfo.length===6&&x.pageInfo.every(Number.isSafeInteger)&&x.pageInfo[0]===0&&x.pageInfo[5]===0&&Array.isArray(x.itemOptions)&&x.itemOptions[0]===0&&x.itemOptions.slice(1).every(itemId)&&Array.isArray(x.shopOptions)&&x.shopOptions.length===0;
 if(!exact(p,'committable,itemOptions,pageInfo,rows,shopOptions')||!exact(s,'committable,groups,itemOptions,pageInfo,shopOptions')||!meta(p)||!meta(s)||!Array.isArray(p.rows)||!Array.isArray(s.groups)||s.groups.length!==1)return null;
 const g=s.groups[0];
 if(!exact(g,'guild,rank,rows,shopId,shopname')||!integer(g.shopId)||g.shopId<100||!label(g.shopname)||g.guild!==''||g.rank!==1||!Array.isArray(g.rows))return null;
 const row=(r,product)=>exact(r,product?'buy,guild,itemId,itemType,name,price,rank,scale,shopId,shopname,slot,sold,sourceBuyIntent,stock':'buy,guild,itemId,name,price,rank,scale,shopId,shopname,slot,sold,sourceBuyIntent,stock')&&r.buy===null&&r.guild===''&&r.rank===1&&r.shopId===g.shopId&&r.shopname===g.shopname&&itemId(r.itemId)&&label(r.name)&&label(r.scale)&&integer(r.slot)&&integer(r.stock)&&integer(r.sold)&&integer(r.price)&&(!product||integer(r.itemType)&&r.itemType<=10)&&(r.stock===0?r.sourceBuyIntent===null:exact(r.sourceBuyIntent,'bk,buy')&&r.sourceBuyIntent.buy===r.shopId+'!'+r.slot+'!'+r.itemId&&r.sourceBuyIntent.bk===(product?'p2!0!0':'p!0'));
 if(!p.rows.every(r=>row(r,true))||!g.rows.every(r=>row(r,false)))return null;
 const copy=r=>({itemId:r.itemId,name:r.name,scale:r.scale,price:r.price,stock:r.stock,sold:r.sold,rank:r.rank,shopname:r.shopname});
 return {kind:'ok',revision:v.revision,shopId:g.shopId,shopname:g.shopname,rank:g.rank,products:p.rows.map(copy),shops:g.rows.map(copy)};
}
export function createAccountEntryClient(fetcher=globalThis.fetch){
 async function request(path,payload){
   try{
     const opts={method:payload===undefined?'GET':'POST',cache:'no-store',credentials:'same-origin',redirect:'error'};
     if(payload!==undefined){opts.headers={'content-type':'application/json'};opts.body=JSON.stringify(payload);}
     const res=await fetcher('/api/account/'+path,opts);
     const v=await res.json();
     if(res.status===200&&v?.ok===true)return success(path,v,payload);
     if([400,401,403,404,409].includes(res.status)&&exact(v,'code,ok')&&v.ok===false&&
       typeof v.code==='string'&&/^[A-Z_]+$/.test(v.code))return {kind:'denied',code:v.code};
     return uncertain();
   }catch{return uncertain();}
 }
 return Object.freeze({
   library:async(id=null)=>{
    if(id!==null&&(!integer(id)||id>7))return uncertain();
    try{
     const response=await fetcher('/api/account/library'+(id===null?'':'?t='+id),{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json(),view=response.status===200?libraryView(v,id):null;
     return view?{kind:'ok',...view}:uncertain();
    }catch{return uncertain();}
   },
   wholesaleMarket:async(page=0)=>{
    if(!integer(page))return uncertain();
    try{const response=await fetcher('/api/account/market?pg='+page,{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?wholesaleMarketView(v)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   streetLists:async()=>{
    try{const response=await fetcher('/api/account/street-lists',{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?streetListsView(v)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   status:()=>request('status'),
   commerce:()=>request('commerce'),
   login:({ownerName,password})=>request('login',{ownerName,password}),
   register:({expectedRevision,ownerName,shopName,icon,password,confirmation})=>
     request('register',{expectedRevision,ownerName,shopName,icon,password,confirmation}),
   changePassword:({expectedRevision,password,confirmation})=>request('password',{expectedRevision,password,confirmation}),
   buy:({expectedRevision,itemId,requestedCount,marketShelf,expectedPrice})=>
     request('buy',{expectedRevision,itemId,requestedCount,marketShelf,expectedPrice}),
   gift:({expectedRevision,itemId,useId,requestedCount})=>request('gift',{expectedRevision,itemId,useId,requestedCount}),
   use:({expectedRevision,itemId,useId,requestedCount})=>request('use',{expectedRevision,itemId,useId,requestedCount}),
   discard:({expectedRevision,itemId,count})=>request('discard',{expectedRevision,itemId,count}),
   showcase:({expectedRevision,shelf,itemId,per,priceOverride})=>request('showcase',{expectedRevision,shelf,itemId,per,priceOverride}),
   sweep:({expectedRevision,requestedHours})=>request('sweep',{expectedRevision,requestedHours}),
   logout:()=>request('logout',{})
 });
}
