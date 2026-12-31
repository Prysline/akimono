// F37: exact D80 desktop loopback account HTTP boundary.
// No legacy state API, client identity, credentials persistence or retry.
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>plain(v)&&Object.keys(v).sort().join(',')===keys;
const guildCode=s=>typeof s==='string'&&/^[a-z]{1,10}$/.test(s);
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

function profileReceipt(v,payload){
 const d=v.details;
 // Closing one of the last two shops may first bring the street up to date.
 return exact(v,'code,details,ok,revision')&&v.code==='COMMITTED'&&(v.revision===payload.expectedRevision+1||payload.mode==='close'&&v.revision===payload.expectedRevision+2)&&
  exact(d,'mode,moneySpent,shopId')&&integer(d.shopId)&&d.shopId>=100&&d.mode===payload.mode&&d.moneySpent===(d.mode==='shopname'||d.mode==='owname'?50000:0)?
  {kind:'ok',revision:v.revision,details:{...d}}:uncertain();
}
// The board a page may show: rows of the committed file, and for the form the
// goods the server offers. Actor IDs and source form fields stay outside.
function requestBoardView(v,view){
 if(!exact(v,'code,ok,requestBoard,revision,shopId,submissionAvailable')||v.ok!==true||v.code!=='REQUEST_BOARD_VIEW'||!integer(v.revision)||!integer(v.shopId)||v.shopId<100)return null;
 const b=v.requestBoard;if(!b||b.view!==view||b.reason!==null||!Array.isArray(b.rows)||!Array.isArray(b.forms))return null;
 const side=x=>x&&label(x.name)&&label(x.amountLabel)&&integer(x.count)&&x.count>0&&(x.kind==='money'?x.id===-1:x.kind==='item'&&itemId(x.id));
 if(view==='new'){
  const priced=o=>({value:o.value,label:o.label.replace(/@\\([\d,]+)\)$/,'@￥$1)')});
  const c=b.conditions,[swap]=b.forms,pick=name=>swap?.fields?.find(f=>f.type==='select'&&f.name===name)?.options;
  const wanted=pick('prn'),offered=pick('it');
  if(b.forms.length!==3||!c||!integer(c.taxRate)||c.limitSeconds!==172800||![wanted,offered].every(list=>Array.isArray(list)&&list.every(o=>itemId(o.value)&&label(o.label))))return null;
  return {kind:'ok',revision:v.revision,taxRate:c.taxRate,wanted:wanted.map(priced),offered:offered.map(priced)};
 }
 const numbers=new Set();
 for(const r of b.rows){
  if(!integer(r.no)||r.no<1||numbers.has(r.no)||!label(r.ownerName)||typeof r.owned!=='boolean'||r.owned!==(r.ownerId===v.shopId)||typeof r.fulfilled!=='boolean'||!integer(r.remainingSeconds)||!side(r.requested)||!side(r.reward))return null;
  numbers.add(r.no);
 }
 return {kind:'ok',revision:v.revision,canPost:b.forms.length===1,rows:b.rows.map(r=>({no:r.no,ownerName:r.ownerName,owned:r.owned,fulfilled:r.fulfilled,remainingSeconds:r.remainingSeconds,
  action:r.owned?(r.link?.mode==='thank'?'thank':'end'):r.fulfilled?null:'plus',requested:{...r.requested},reward:{...r.reward}}))};
}
function requestReceipt(v,payload){
 const d=v.details;
 return exact(v,'code,details,ok,revision')&&v.code==='COMMITTED'&&v.revision===payload.expectedRevision+1&&exact(d,'no,request,shopId,tax')&&integer(d.shopId)&&d.shopId>=100&&
  integer(d.no)&&d.no>0&&integer(d.tax)&&d.request===payload.command.kind&&(d.request==='new'||d.no===payload.command.no)?{kind:'ok',revision:v.revision,details:{...d}}:uncertain();
}
function palaceReceipt(v,payload){
 const d=v.details;
 return exact(v,'code,details,ok,revision')&&v.code==='COMMITTED'&&v.revision===payload.expectedRevision+1&&
  exact(d,'consumedCount,dignity,itemId,shopId')&&integer(d.shopId)&&d.shopId>=100&&itemId(d.itemId)&&integer(d.consumedCount)&&d.consumedCount>0&&integer(d.dignity)&&d.dignity>0?
  {kind:'ok',revision:v.revision,details:{...d}}:uncertain();
}
const profileView=p=>exact(p,'comment,commentLength,renameCost')&&typeof p.comment==='string'&&p.commentLength===36&&p.renameCost===50000?{...p}:null;
// Goods and kinds of goods of the streets: the standard and the udon street.
const goodsCounts=[79,83,88],kindCounts=[10,6,9],mostGoods=88;
const itemId=n=>integer(n)&&n>=1&&n<=mostGoods;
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
    !(o.shelf===null||integer(o.shelf)&&o.shelf<=mostGoods)||typeof o.canBuy!=='boolean'))return null;
 return rows.map(o=>({itemId:o.itemId,name:o.name,price:o.price,marketStock:o.marketStock,owned:o.owned,
   ...(integer(o.timeSeconds)?{timeSeconds:o.timeSeconds}:{}),shelf:o.shelf,canBuy:o.canBuy,reason:label(o.reason)?o.reason:null,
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
   ...(o.unknown===true?{unknown:true}:{}),...(integer(o.messageLimit)&&o.messageLimit>0?{messageLimit:o.messageLimit}:{}),
   ...(Array.isArray(o.targets)?{targets:o.targets.filter(t=>exact(t,'id,shopName')&&integer(t.id)&&label(t.shopName)).map(t=>({...t}))}:{}),
   ...(Array.isArray(o.choices)?{choices:o.choices.map(c=>({...c}))}:{}),
   ...(label(o.info)&&label(o.scale)&&label(o.action)?{info:o.info,scale:o.scale,action:o.action}:{}),
   ...(Array.isArray(o.consumption)&&Array.isArray(o.materials)&&o.consumption.length===o.materials.length&&
     o.consumption.every(n=>integer(n)&&n<=1000)?{consumption:[...o.consumption]}:{}),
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
function warehouseDetail(rows,full=false){
 if(!Array.isArray(rows)||!goodsCounts.includes(rows.length)||new Set(rows.map(r=>r?.itemId)).size!==rows.length||
    rows.some(r=>!plain(r)||!itemId(r.itemId)||typeof r.storage!=='boolean'||(full&&!sourceMarketGraphValid(r))||
      !integerFields(r,['count','standardPrice','compiledCost','stockLimit','displayedStock'])||
      !['marketPrice','lowestPrice','highestPrice'].every(k=>r[k]===null||integer(r[k]))||
      ![null,'not-listable','no-sales','rare-sales'].includes(r.saleWarning)||
      !plain(r.balance)||!label(r.balance.label)||!(r.balance.percent===null||integer(r.balance.percent))))return null;
 return rows.map(r=>({itemId:r.itemId,storage:r.storage,count:r.count,standardPrice:r.standardPrice,
   compiledCost:r.compiledCost,stockLimit:r.stockLimit,displayedStock:r.displayedStock,
   // Preserve validated sales from the complete same-owner item projection.
   ...(integer(r.soldToday)?{soldToday:r.soldToday}:{}),...(integer(r.soldYesterday)?{soldYesterday:r.soldYesterday}:{}),
   marketPrice:r.marketPrice,lowestPrice:r.lowestPrice,highestPrice:r.highestPrice,saleWarning:r.saleWarning,
   balance:{label:r.balance.label,percent:r.balance.percent},...(full?{graphDisplay:{text:r.graphDisplay.text,segments:r.graphDisplay.segments.map(x=>({...x}))}}:{})}));
}
function warehouseView(v,shop){
 if(!plain(v)||typeof v.blocked!=='boolean'||!Array.isArray(v.rows)||!Array.isArray(v.types)||
    !kindCounts.includes(v.types.length)||!v.types.every((t,i)=>plain(t)&&t.id===i+1&&label(t.name))||
    (v.blocked&&v.rows.length)||new Set(v.rows.map(r=>r?.itemId)).size!==v.rows.length)return null;
 if(v.rows.some(r=>!plain(r)||!itemId(r.itemId)||typeof r.storage!=='boolean'||!integerFields(r,
    ['typeId','count','experience','soldToday','soldYesterday','compiledCost','stockLimit','standardPrice'])||
    r.typeId<1||r.typeId>10||!(r.marketPrice===null||integer(r.marketPrice))||
    !plain(r.balance)||!label(r.balance.label)||!(r.balance.percent===null||integer(r.balance.percent))))return null;
 const full=Object.hasOwn(v,'source');
 if(full&&(v.source!=='r4-frozen-owner-warehouse.v1'||v.shopId!==shop?.id||v.mobile!==false||v.tp!==0||
    !Array.isArray(shop.showcase)||!Array.isArray(shop.prices)||!Array.isArray(v.storageRows)||!Array.isArray(v.retailRows)||
    v.storageRows.some(r=>r.storage!==true)||v.retailRows.some(r=>r.storage!==false)||
    JSON.stringify([...v.storageRows,...v.retailRows])!==JSON.stringify(v.rows)||
    v.rows.some(r=>!sourceMarketGraphValid(r)||!label(r.name)||r.experiencePercent!==(r.experience?Math.trunc(r.experience/10):null)||
      (r.count?(!exact(r.itemLink,'bk,kind,no')||r.itemLink.kind!=='item'||r.itemLink.no!==r.itemId||r.itemLink.bk!=='s'):r.itemLink!==null)||
      !Array.isArray(r.shelfListings)||JSON.stringify(r.shelfListings)!==JSON.stringify(shop.showcase.flatMap((id,shelf)=>id===r.itemId?[{shelf,number:shelf+1,price:shop.prices[shelf]}]:[])))))return null;
 return {blocked:v.blocked,types:v.types.map(t=>({id:t.id,name:t.name})),...(full?{source:v.source,shopId:v.shopId}:{}),rows:v.rows.map(r=>({
   itemId:r.itemId,storage:r.storage,typeId:r.typeId,count:r.count,experience:r.experience,soldToday:r.soldToday,
   soldYesterday:r.soldYesterday,compiledCost:r.compiledCost,stockLimit:r.stockLimit,standardPrice:r.standardPrice,
   marketPrice:r.marketPrice,balance:{label:r.balance.label,percent:r.balance.percent},
   ...(full?{graphDisplay:{text:r.graphDisplay.text,segments:r.graphDisplay.segments.map(x=>({...x}))},name:r.name,experiencePercent:r.experiencePercent,shelfListings:r.shelfListings.map(x=>({...x})),itemLink:r.itemLink===null?null:{...r.itemLink}}:{})
 })),...(Object.hasOwn(v,'marketItems')?{marketItems:warehouseDetail(v.marketItems,full)}:{})};
}
function discardView(rows){
 if(!Array.isArray(rows)||rows.some(r=>!plain(r)||!itemId(r.itemId)||!integer(r.owned)||r.owned<1||
    typeof r.human!=='boolean'||!Array.isArray(r.options)||r.options.some(o=>!plain(o)||!integer(o.count)||o.count<1||o.count>r.owned||!label(o.label))))return null;
 return rows.map(r=>({itemId:r.itemId,owned:r.owned,human:r.human,options:r.options.map(o=>({count:o.count,label:o.label}))}));
}
function ownerArtworkView(v,shop){
 if(!exact(v,'icon,job,shopId')||v.shopId!==shop.id||!integer(v.icon)||v.icon<1||v.icon>25||
    typeof v.job!=='string'||!/^(?!guest$)[a-z]{0,10}$/.test(v.job))return null;
 return {icon:v.icon,job:v.job};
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
 // A guild pays part of what its member throws away.
 if(Object.hasOwn(d,'guildSubsidy')&&(path!=='discard'||!integer(d.guildSubsidy)))return uncertain();
 return {kind:'ok',revision:v.revision,details:{shopId:d.shopId,...Object.fromEntries(keys.map(k=>[k,d[k]])),...(Object.hasOwn(d,'guildSubsidy')?{guildSubsidy:d.guildSubsidy}:{})}};
}
// Legacy single-owner DTO has no multi-owner markers. Any malformed multi-owner
// contract fails closed; absent individual capabilities stay false.
const commerceFlags=['useMutationReviewed','discardMutationReviewed','buyMutationReviewed','sweepMutationReviewed','profileMutationReviewed','showcaseMutationReviewed','giftMapMutationReviewed','giftVariantsMutationReviewed'];
function commerceScope(v){
 const multi=['observedAtSeconds','mutationsReviewed',...commerceFlags].some(k=>Object.hasOwn(v,k));
 if(!integer(v.nowSeconds))return null;
 if(!multi)return {now:v.nowSeconds,capabilities:null};
 if(v.mutationsReviewed!==false||!integer(v.observedAtSeconds)||v.observedAtSeconds<v.nowSeconds||
    commerceFlags.some(k=>Object.hasOwn(v,k)&&typeof v[k]!=='boolean'))return null;
 return {now:v.observedAtSeconds,capabilities:Object.freeze(Object.fromEntries(commerceFlags.map(k=>[k,v[k]===true])))};
}
// Only a validated commerce view may enable a form. No generic multi USE.
export function allowsCommerceMutation(view,action,offer){
 if(view?.kind!=='ok')return false;
 const caps=view.capabilities;
 if(action==='use'){
  if(!itemId(offer?.itemId)||!integer(offer?.useId))return false;
  if(offer.unknown===true)return false;
  if(caps?.useMutationReviewed===true)return true;
  if(caps)return offer.itemId===79&&(offer.useId===0?caps.giftMapMutationReviewed===true:offer.useId<=4&&caps.giftVariantsMutationReviewed===true);
  // The use page of the owner carries its own texts: every listed use is open.
  if(label(offer.info))return true;
  return offer.itemId===79&&offer.useId<=4||offer.itemId===63&&offer.useId<=7||offer.itemId===13&&offer.useId<=1||offer.itemId===78&&offer.useId<=13;
 }
 const keys={discard:'discardMutationReviewed',buy:'buyMutationReviewed',sweep:'sweepMutationReviewed',profile:'profileMutationReviewed',showcase:'showcaseMutationReviewed'};
 return Object.hasOwn(keys,action)&&(!caps||caps[keys[action]]===true);
}
function wisFormView(v){
 const f=v.form;
 if(!exact(v,'code,form,ok,revision,shopId,submissionAvailable')||v.code!=='WIS_FORM'||!integer(v.revision)||!integer(v.shopId)||v.shopId<100||v.submissionAvailable!==true||
    !exact(f,'form,help,maxMessageCharacters,messageSize,mode,overwriteUnread,recipientOptions,route,submitLabel,warnings')||f.route!=='wis'||f.mode!=='plus'||f.form!=='plus'||
    f.messageSize!==60||f.maxMessageCharacters!==72||f.overwriteUnread!==true||!label(f.submitLabel)||
    !Array.isArray(f.help)||f.help.length!==2||!f.help.every(label)||!Array.isArray(f.warnings)||f.warnings.length!==3||!f.warnings.every(label)||
    !Array.isArray(f.recipientOptions)||f.recipientOptions.length<2||f.recipientOptions[0]?.value!==-1||
    !f.recipientOptions.every((o,i)=>exact(o,'label,value')&&label(o.label)&&(i===0||integer(o.value)&&o.value>=100))||
    new Set(f.recipientOptions.map(o=>o.value)).size!==f.recipientOptions.length||!f.recipientOptions.some(o=>o.value===v.shopId))return uncertain();
 return {kind:'ok',revision:v.revision,shopId:v.shopId,recipientOptions:f.recipientOptions.map(o=>({value:o.value,label:o.label})),maxMessageCharacters:72};
}
function wisSendReceipt(v,payload){
 const d=v.details;
 return exact(v,'code,details,ok,revision')&&v.code==='COMMITTED'&&integer(v.revision)&&v.revision===payload.expectedRevision+1&&
  exact(d,'recipientId,shopId,sourceMessage,suppressMenu')&&integer(d.shopId)&&d.shopId>=100&&d.recipientId===payload.command.recipientId&&
  d.sourceMessage==='wis送信しました。'&&d.suppressMenu===true?
  {kind:'ok',revision:v.revision,details:{shopId:d.shopId,recipientId:d.recipientId,suppressMenu:true}}:uncertain();
}
function wisMenuReceipt(v,payload){
 const d=v.details;
 if(!exact(v,'code,details,ok,revision')||!integer(payload?.expectedRevision)||!integer(v.revision)||
    !exact(d,'display,mailboxPresent,shopId')||!integer(d.shopId)||d.shopId<100||typeof d.mailboxPresent!=='boolean')return uncertain();
 if(!d.mailboxPresent)return v.code==='WIS_EMPTY'&&v.revision===payload.expectedRevision&&d.display===null?
   {kind:'ok',revision:v.revision,details:{shopId:d.shopId,mailboxPresent:false,display:null}}:uncertain();
 const m=d.display;
 if(v.code!=='COMMITTED'||v.revision!==payload.expectedRevision+1||
    !(exact(m,'kind,sender,text')&&m.kind==='wis'&&typeof m.sender==='string'&&typeof m.text==='string'||
      exact(m,'kind,text')&&m.kind==='source-text'&&typeof m.text==='string'))return uncertain();
 return {kind:'ok',revision:v.revision,details:{shopId:d.shopId,mailboxPresent:true,display:{...m}}};
}
const success=(path,v,payload)=>{
 if(path==='wis/form')return wisFormView(v);
 if(path==='wis/send')return wisSendReceipt(v,payload);
 if(path==='wis/menu')return wisMenuReceipt(v,payload);
 if(path==='discard'||path==='showcase')return warehouseReceipt(path,v,payload);
 if(['buy','gift','use'].includes(path))return commerceReceipt(path,v,payload);
 if(path==='sweep')return sweepReceipt(v);
 if(path==='profile')return profileReceipt(v,payload);
 if(path==='palace/mission')return palaceReceipt(v,payload);
 if(path==='request-board/mutate')return requestReceipt(v,payload);
 if(path==='board/command')return boardReceipt(v);
 if(path==='peer/buy')return peerReceipt(v,payload);
 if(path==='guild/command')return guildReceipt(v,payload);
 if(path==='arena/command')return arenaReceipt(v,payload);
 if(path==='mail/command')return mailReceipt(v,payload);
 if(path==='house/command')return houseReceipt(v,payload);
 if(path==='dwarf/command')return dwarfReceipt(v,payload);
 if(path==='army/personnel')return armyReceipt(v,payload);
 if(path==='dock/command')return dockReceipt(v,payload);
 if(path==='army/conflict')return conflictReceipt(v,payload);
 if(path==='lord/command')return lordReceipt(v,payload);
 if(path==='status'){
   if(exact(v,'ok,revision')&&integer(v.revision))return {kind:'ok',revision:v.revision};
   const m=v.menu;
   return exact(v,'menu,ok,revision')&&integer(v.revision)&&exact(m,'activeShops,settlement')&&typeof m.settlement==='string'&&
     /^\[下次決算 \d\d\/\d\d \d\d:\d\d 還有[^<>[\]]{1,20}\]$/.test(m.settlement)&&Array.isArray(m.activeShops)&&m.activeShops.every(x=>typeof x==='string')?
     {kind:'ok',revision:v.revision,menu:{settlement:m.settlement,activeShops:[...m.activeShops]}}:uncertain();
 }
 if(path==='commerce'){
   const s=v.shop,scope=commerceScope(v),clock=scope&&ownerClockView(v.ownerClock,scope.now,s?.time);
   return v.code==='OWNER_COMMERCE'&&integer(v.revision)&&plain(s)&&integer(s.id)&&s.id>=100&&
     typeof s.shopName==='string'&&typeof s.ownerName==='string'&&Number.isSafeInteger(s.money)&&integer(s.time)&&clock?
     {kind:'ok',revision:v.revision,shop:{id:s.id,shopName:s.shopName,ownerName:s.ownerName,money:s.money,time:s.time},ownerClock:clock,...(scope.capabilities?{observedAtSeconds:scope.now,capabilities:scope.capabilities}:{}),...(Object.hasOwn(v,'ownerArtwork')?{ownerArtwork:ownerArtworkView(v.ownerArtwork,s)}:{}),...(integer(s.garbage)?{sceneGarbage:s.garbage}:{}),...(Object.hasOwn(v,'ownerProfile')?{ownerProfile:profileView(v.ownerProfile)}:{}),...(Array.isArray(v.fleetsAtSea)?{fleetsAtSea:v.fleetsAtSea.filter(itemId)}:{}),...(Object.hasOwn(v,'sweep')?{sweep:sweepView(v.sweep)}:{}),...(Object.hasOwn(v,'marketOffers')?{marketOffers:marketView(v.marketOffers)}:{}),...(Object.hasOwn(v,'useOffers')?{useOffers:useView(v.useOffers)}:{}),...(Object.hasOwn(v,'warehouse')?{warehouse:warehouseView(v.warehouse,s)}:{}),...(Object.hasOwn(v,'discardOffers')?{discardOffers:discardView(v.discardOffers)}:{}),...(Object.hasOwn(v,'balance')?{balance:balanceView(v.balance,s,scope.now,clock)}:{}),...(Object.hasOwn(v,'showcase')?{showcase:shelfView(s,v.showcase)}:{})}:uncertain();
 }
 if(path==='logout')return exact(v,'code,ok')&&v.code==='OWNER_LOGOUT'?{kind:'ok'}:uncertain();
 return exact(v,'code,ok,revision')&&v.code===(path==='login'?'OWNER_LOGIN':'COMMITTED')&&integer(v.revision)?
   {kind:'ok',revision:v.revision}:uncertain();
};
const libraryChapters={'frozen-standard-library.v1':8,'frozen-uron-library.v1':8,'frozen-watlas-library.v1':12};
function libraryView(v,id){
 if(!Object.hasOwn(libraryChapters,v?.source))return null;
 if(id===null)return exact(v,'chapters,source')&&Array.isArray(v.chapters)&&v.chapters.length===libraryChapters[v.source]&&
  v.chapters.every((c,i)=>exact(c,'id,title')&&c.id===i&&label(c.title)&&c.title.length>0)?{chapters:v.chapters.map(c=>({id:c.id,title:c.title}))}:null;
 const c=v.chapter;
 return exact(v,'chapter,source')&&exact(c,'id,parts,title')&&c.id===id&&label(c.title)&&Array.isArray(c.parts)&&c.parts.length>0&&
  c.parts.every(p=>exact(p,'heading,text')&&typeof p.heading==='boolean'&&label(p.text)&&!/[<>]/.test(p.text))?
  {chapter:{id:c.id,title:c.title,parts:c.parts.map(p=>({heading:p.heading,text:p.text}))}}:null;
}
function wholesaleMarketView(v){
 const m=v?.market;
 if(v?.ok!==true||v.code!=='WHOLESALE_MARKET'||!integer(v.revision)||!plain(m)||m.source!=='r4-frozen-wholesale-market.v1'||!label(m.title)||typeof m.guest!=='boolean'||m.mobile!==false||m.pageRows!==25||!integer(m.page)||!integer(m.pageMax)||m.page>m.pageMax||m.pageMax>3||!integer(m.total)||m.total>mostGoods||!Array.isArray(m.pageNumbers)||m.pageNumbers.some(n=>!integer(n)||n>m.pageMax)||!Array.isArray(m.rows)||m.rows.length>25)return null;
 const offers=marketView(v.offers);if(!offers||m.guest&&offers.length)return null;
 if(m.rows.some((r,i)=>!plain(r)||!itemId(r.itemId)||!label(r.name)||!integer(r.typeId)||r.typeId<1||r.typeId>10||!integer(r.shelf)||r.shelf!==m.page*25+i||!integer(r.price)||!integer(r.stock)||r.stock<1||!label(r.priceText)||!label(r.stockText)||(m.guest?(r.owned!==null||r.ownedText!==null||r.purchaseLink!==null):(!integer(r.owned)||!(r.ownedText===null||label(r.ownedText))||r.purchaseLink?.kind!=='buy'||r.purchaseLink.buy!=='0!'+r.shelf+'!'+r.itemId||r.purchaseLink.bk!=='m!'+m.page))))return null;
 if(offers.some(o=>!m.rows.some(r=>r.itemId===o.itemId&&r.shelf===o.shelf&&r.price===o.price&&r.stock===o.marketStock&&r.owned===o.owned)))return null;
 return {kind:'ok',revision:v.revision,title:m.title,guest:m.guest,page:m.page,pageMax:m.pageMax,pageNumbers:[...m.pageNumbers],rows:m.rows.map(r=>({itemId:r.itemId,name:r.name,typeId:r.typeId,shelf:r.shelf,priceText:r.priceText,stockText:r.stockText,ownedText:r.ownedText})),offers};
}
// F85: D114 committed read-only DTO. No source intent leaves this boundary.
const streetKeys=['productPage','shopPage','tp','itn','ds','senditem'];
function streetFilters(input){
 if(!plain(input)||Object.keys(input).some(k=>!streetKeys.includes(k)))return null;
 const result=Object.fromEntries(streetKeys.map(k=>[k,Object.hasOwn(input,k)?input[k]:0]));
 return streetKeys.every(k=>integer(result[k])&&result[k]<=(k==='tp'?10:k==='itn'?mostGoods:Number.MAX_SAFE_INTEGER))?result:null;
}
function streetListsView(v,guest,filters){
 const guilds=plain(v)&&Object.hasOwn(v,'guildNames')?v.guildNames:{};
 if(!plain(guilds)||!Object.entries(guilds).every(([code,name])=>guildCode(code)&&label(name)&&name))return null;
 if(!exact(v,'code,filters,guest,'+(Object.hasOwn(v,'guildNames')?'guildNames,':'')+'ok,peerPurchaseAvailable,products,revision,scope,shops,typeChoices')||v.ok!==true||v.code!=='STREET_LISTS'||!integer(v.revision)||v.scope!=='stable-independent-desktop'||typeof v.peerPurchaseAvailable!=='boolean'||guest&&v.peerPurchaseAvailable||v.guest!==guest||!exact(v.filters,'ds,itn,productPage,senditem,shopPage,tp')||streetKeys.some(k=>v.filters[k]!==filters[k]))return null;
 if(!Array.isArray(v.typeChoices)||!kindCounts.includes(v.typeChoices.length-1)||!v.typeChoices.every((o,i)=>exact(o,'id,name')&&o.id===i&&label(o.name)))return null;
 const p=v.products,s=v.shops;
 // Original order: rank is the shop's place on the street; the lists page by 25
 // products and 5 shops. A shop chosen by ds is one group outside paging.
 const paged=(i,size,page)=>i[5]>=0&&i[5]<=(size===25?15:9)&&i[0]===Math.min(page,i[5])&&i[1]===i[0]*size&&(i[0]<i[5]?i[2]===i[1]+size-1:i[2]>=i[1]-(i[5]?0:1)&&i[2]<i[1]+size)&&i[3]===(i[0]<i[5]?i[0]+1:0)&&i[4]===(i[0]>0?i[0]-1:-1);
 const chosen=i=>i[0]===0&&i[1]<=49&&i[2]===i[1]&&i[3]===0&&i[4]===0&&i[5]===0;
 const meta=(x,product)=>plain(x)&&x.committable===false&&Array.isArray(x.pageInfo)&&x.pageInfo.length===6&&x.pageInfo.every((n,i)=>Number.isSafeInteger(n)&&(n>=0||i===2||i===4))&&(!product&&filters.ds?chosen(x.pageInfo):paged(x.pageInfo,product?25:5,product?filters.productPage:filters.shopPage))&&Array.isArray(x.itemOptions)&&x.itemOptions[0]===0&&x.itemOptions.slice(1).every(itemId)&&new Set(x.itemOptions).size===x.itemOptions.length&&Array.isArray(x.itemChoices)&&x.itemChoices.length===x.itemOptions.length&&x.itemChoices.every((o,i)=>exact(o,'id,name')&&o.id===x.itemOptions[i]&&label(o.name))&&Array.isArray(x.shopOptions)&&x.shopOptions.length<=(guest?50:49)&&new Set(x.shopOptions.map(o=>o?.id)).size===x.shopOptions.length&&Array.isArray(x.shopChoices)&&x.shopChoices.length===x.shopOptions.length&&x.shopOptions.every((o,i)=>exact(o,'id,selected')&&integer(o.id)&&o.id>=100&&o.selected===(o.id===filters.senditem)&&exact(x.shopChoices[i],'id,name,selected')&&x.shopChoices[i].id===o.id&&x.shopChoices[i].selected===o.selected&&label(x.shopChoices[i].name));
 if(!exact(p,'committable,itemChoices,itemOptions,pageInfo,rows,shopChoices,shopOptions')||!exact(s,'committable,groups,itemChoices,itemOptions,pageInfo,shopChoices,shopOptions')||!meta(p,true)||!meta(s,false)||!Array.isArray(p.rows)||!Array.isArray(s.groups)||JSON.stringify(p.shopChoices)!==JSON.stringify(s.shopChoices)||(!guest&&s.groups.length<1)||v.peerPurchaseAvailable&&!s.shopChoices.length)return null;
 // The original selector leaves the reader's own shop out: an owner may see
 // exactly one shop that is not among the choices, a guest none.
 const total=s.shopChoices.length+(guest?0:1),names=new Map(s.shopChoices.map(o=>[o.id,o.name])),ranks=new Map();
 const known=r=>{
  if(!integer(r.shopId)||r.shopId<100||!label(r.shopname)||r.guild!==''&&!guildCode(r.guild)||!integer(r.rank)||r.rank<1||r.rank>total)return false;
  if(!names.has(r.shopId)){if(guest||names.size===total)return false;names.set(r.shopId,r.shopname);}
  if(names.get(r.shopId)!==r.shopname)return false;
  if(!ranks.has(r.shopId)){if([...ranks.values()].includes(r.rank))return false;ranks.set(r.shopId,r.rank);}
  return ranks.get(r.shopId)===r.rank;
 };
 if(!s.groups.every((g,i)=>exact(g,'guild,rank,rows,shopId,shopname')&&known(g)&&g.rank===s.pageInfo[1]+i+1&&Array.isArray(g.rows)))return null;
 if(filters.ds?s.groups[0]?.shopId!==filters.ds:s.pageInfo[5]!==Math.max(0,Math.trunc((total-1)/5))||s.groups.length!==Math.min(5,total-s.pageInfo[1]))return null;
 const row=(r,product)=>exact(r,product?'buy,guild,itemId,itemType,name,price,rank,scale,shopId,shopname,slot,sold,sourceBuyIntent,stock':'buy,guild,itemId,name,price,rank,scale,shopId,shopname,slot,sold,sourceBuyIntent,stock')&&r.buy===null&&known(r)&&itemId(r.itemId)&&label(r.name)&&label(r.scale)&&integer(r.slot)&&integer(r.stock)&&integer(r.sold)&&integer(r.price)&&(!product||integer(r.itemType)&&r.itemType<=10)&&((guest||r.stock===0)?r.sourceBuyIntent===null:exact(r.sourceBuyIntent,'bk,buy')&&r.sourceBuyIntent.buy===r.shopId+'!'+r.slot+'!'+r.itemId&&r.sourceBuyIntent.bk===(product?'p2!'+p.pageInfo[0]+'!'+filters.itn:'p!'+s.pageInfo[0]));
 if(!p.rows.every(r=>row(r,true))||!s.groups.every(g=>g.rows.every(r=>r.shopId===g.shopId&&row(r,false)))||p.rows.length!==p.pageInfo[2]-p.pageInfo[1]+1||s.groups.length!==s.pageInfo[2]-s.pageInfo[1]+1)return null;
 const copy=r=>({itemId:r.itemId,name:r.name,scale:r.scale,price:r.price,stock:r.stock,sold:r.sold,rank:r.rank,shopname:r.shopname,...(guilds[r.guild]?{guildName:guilds[r.guild]}:{}),...(v.peerPurchaseAvailable&&r.sourceBuyIntent&&s.shopChoices.some(o=>o.id===r.shopId)?{offer:{sellerId:r.shopId,shelf:r.slot,itemId:r.itemId}}:{})});
 const only=total===1?s.groups[0]:undefined;
 return {kind:'ok',revision:v.revision,guest,filters,shopId:only?.shopId??null,shopname:only?.shopname??'',rank:only?.rank??null,products:p.rows.map(copy),shops:s.groups.flatMap(g=>g.rows.map(copy)),groups:s.groups.map(g=>({shopId:g.shopId,shopname:g.shopname,rank:g.rank,...(guilds[g.guild]?{guildName:guilds[g.guild]}:{}),rows:g.rows.map(copy)})),typeChoices:v.typeChoices.map(o=>({...o})),productItemChoices:p.itemChoices.map(o=>({...o})),shopItemChoices:s.itemChoices.map(o=>({...o})),shopChoices:s.shopChoices.map(o=>({...o})),productPageInfo:[...p.pageInfo],shopPageInfo:[...s.pageInfo]};
}
// F89: source shop-c DTO is public read only. No caller-supplied assets or commands.
const surveyKeys=['page','tp','itn','senditem'];
function surveyFilters(input){
 if(!plain(input)||Object.keys(input).some(k=>!surveyKeys.includes(k)))return null;
 const f=Object.fromEntries(surveyKeys.map(k=>[k,Object.hasOwn(input,k)?input[k]:0]));
 return surveyKeys.every(k=>integer(f[k]))&&f.tp<=10&&f.itn<=mostGoods?f:null;
}
function sourceMarketGraphValid(r){
  const b=r.balance,g=r.graph,d=r.graphDisplay,point=r.supplyPoint;
  if(!integer(point)||point>1000)return false;
  const type=point>=110?1:point<=90?2:0,bar=type===1?Math.trunc(Math.trunc(point/10)/2):type===2?Math.trunc((110-point)/2):0;
  const balance=type===1?'飽和':type===2?'不足':'平衡',percent=type===1?Math.trunc(point/10):type===2?110-point:null;
  if(!exact(b,'label,percent')||b.label!==balance||b.percent!==percent||!exact(g,'bar,left,right,type')||g.type!==type||g.bar!==bar||g.left!==(type===1?50:50-bar)||g.right!==(type===2?50:50-bar)||!exact(d,'segments,text')||d.text!==balance+' '+(percent===null?'':' '+percent+'%')||!Array.isArray(d.segments))return false;
  const expected=[],image=(asset,width)=>expected.push({kind:'image',asset,width,height:12}),words=text=>expected.push({kind:'text',text});
  if(g.left)image('t.gif',g.left);
  if(type===0)words(' '+balance+' ');else{if(g.left===50)words(' '+balance+' ');image(type===1?'b.gif':'r.gif',bar);if(g.right===50)words(' '+balance+' ');}
  if(g.right)image('t.gif',g.right);
  return JSON.stringify(d.segments)===JSON.stringify(expected);
}
function marketSurveyView(v,guest,f){
 if(!exact(v,'code,filters,guest,ok,revision,survey')||v.ok!==true||v.code!=='MARKET_SURVEY'||v.guest!==guest||!integer(v.revision)||!exact(v.filters,'itn,page,senditem,tp')||surveyKeys.some(k=>v.filters[k]!==f[k]))return null;
 const s=v.survey;
 if(!exact(s,'end,headings,mobile,page,pageLink,pageMax,pageNext,pageNumbers,pagePrev,pageRows,productSearch,rows,shopSearch,source,start,surveyAction,title,total,types')||s.source!=='r4-frozen-market-survey.v1'||s.mobile!==false||s.pageRows!==25||!label(s.title)||!integer(s.total)||s.total>mostGoods||s.pageMax!==Math.max(0,Math.trunc((s.total-1)/25))||s.page!==Math.min(f.page,s.pageMax)||s.start!==s.page*25||s.end!==Math.min(s.total-1,s.start+24)||s.pagePrev!==(s.page?s.page-1:-1)||s.pageNext!==(s.page<s.pageMax?s.page+1:0)||!Array.isArray(s.pageNumbers)||JSON.stringify(s.pageNumbers)!==JSON.stringify(s.pageMax?Array.from({length:s.pageMax+1},(_,i)=>i):[])||!exact(s.pageLink,'kind,t')||s.pageLink.kind!=='shop-c'||s.pageLink.t!==3||!Array.isArray(s.headings)||s.headings.length!==7||!s.headings.every(label)||!Array.isArray(s.types)||!kindCounts.includes(s.types.length)||!s.types.every((t,i)=>exact(t,'id,name')&&t.id===i+1&&label(t.name)))return null;
 const p=s.productSearch,h=s.shopSearch;
 if(!exact(p,'kind,label,options,tp')||p.kind!=='shop-a'||!label(p.label)||p.tp!==f.tp||!Array.isArray(p.options)||p.options.length<1||p.options.length>mostGoods+1||p.options[0].itemId!==0||new Set(p.options.map(o=>o?.itemId)).size!==p.options.length||!p.options.every(o=>exact(o,'itemId,name,selected')&&(o.itemId===0||itemId(o.itemId))&&label(o.name)&&o.selected===(o.itemId===f.itn))||
 !exact(h,'kind,label,options')||h.kind!=='shop-b'||!label(h.label)||!Array.isArray(h.options)||h.options.length<1||h.options.length>(guest?51:50)||h.options[0].shopId!==null||new Set(h.options.map(o=>o?.shopId)).size!==h.options.length||!h.options.every(o=>exact(o,'name,selected,shopId')&&label(o.name)&&(o.shopId===null?o.selected===false:integer(o.shopId)&&o.shopId>=100&&o.selected===(o.shopId===f.senditem)))||
 !exact(s.surveyAction,'kind,label')||s.surveyAction.kind!=='shop-c'||!label(s.surveyAction.label))return null;

 if(!Array.isArray(s.rows)||s.rows.length!==s.end-s.start+1||new Set(s.rows.map(r=>r?.itemId)).size!==s.rows.length||s.rows.some(r=>!exact(r,'balance,graph,graphDisplay,highestPrice,itemId,itemLink,lowestPrice,marketPrice,missingMarketPriceText,name,soldToday,soldYesterday,standardPrice,supplyPoint,typeId')||!itemId(r.itemId)||!label(r.name)||!integerFields(r,['typeId','soldToday','soldYesterday','standardPrice'])||r.typeId<1||r.typeId>10||(r.marketPrice===null?(r.lowestPrice!==null||r.highestPrice!==null||r.missingMarketPriceText!==' '):(!integer(r.marketPrice)||r.marketPrice===0||!integer(r.lowestPrice)||!integer(r.highestPrice)||r.lowestPrice>r.highestPrice||r.missingMarketPriceText!==null))||!exact(r.itemLink,'itn,kind')||r.itemLink.kind!=='shop-a'||r.itemLink.itn!==r.itemId||!sourceMarketGraphValid(r)))return null;
 return {kind:'ok',revision:v.revision,guest,filters:f,title:s.title,headings:[...s.headings],page:s.page,pageMax:s.pageMax,pageNumbers:[...s.pageNumbers],productSearch:{label:p.label,tp:p.tp,options:p.options.map(o=>({...o}))},shopSearch:{label:h.label,options:h.options.map(o=>({...o}))},surveyLabel:s.surveyAction.label,rows:s.rows.map(r=>({itemId:r.itemId,name:r.name,typeId:r.typeId,soldToday:r.soldToday,soldYesterday:r.soldYesterday,lowestPrice:r.lowestPrice,highestPrice:r.highestPrice,marketPrice:r.marketPrice,standardPrice:r.standardPrice,graphDisplay:{text:r.graphDisplay.text,segments:r.graphDisplay.segments.map(x=>({...x}))}}))};
}
// F92: A53 source log projection, no raw wire, actor id, archive or HTML authority.
const newsKeys=['page','mode','keyword','target'];
function newsFilters(input){
 if(!plain(input)||Object.keys(input).some(k=>!newsKeys.includes(k)))return null;
 const f={page:0,mode:0,keyword:'',target:'',...input};
 return integer(f.page)&&[0,1,2,3].includes(f.mode)&&['keyword','target'].every(k=>label(f[k])&&f[k].length<=256&&!/[\x00-\x1f\x7f]/.test(f[k]))?f:null;
}
function newsView(v,guest,topic,f){
 if(!exact(v,'code,news,ok,revision')||v.ok!==true||v.code!=='STREET_NEWS'||!integer(v.revision))return null;
 const n=v.news;
 if(!exact(n,'emptyRow,eventMessages,guest,mobile,page,pageMax,pageNext,pageNumbers,pagePrev,pageRows,rows,search,source,title,topic,total')||n.source!=='r4-frozen-street-news.v1'||n.guest!==guest||n.topic!==topic||n.mobile!==false||!label(n.title)||!integer(n.total)||n.pageRows!==(topic?10:25)||!Array.isArray(n.rows)||!Array.isArray(n.eventMessages)||!n.eventMessages.every(label)||!Array.isArray(n.pageNumbers))return null;
 const max=topic?0:Math.max(0,Math.trunc((Math.max(1,n.total)-1)/n.pageRows)),page=topic?0:Math.min(f.page,max);
 if(n.pageMax!==max||n.page!==page||n.pagePrev!==(topic?0:page?page-1:-1)||n.pageNext!==(page<max?page+1:0)||n.rows.length!==Math.min(n.pageRows,Math.max(0,n.total-page*n.pageRows)))return null;
 let start=Math.max(0,page-3),end=Math.min(max,page+3);
 if(end-start<6){if(end===max)start=end-6;start=Math.max(0,start);if(start===0)end=6;end=Math.min(max,end);}
 if(JSON.stringify(n.pageNumbers)!==JSON.stringify(topic||!max?[]:Array.from({length:end-start+1},(_,i)=>start+i)))return null;
 const row=r=>exact(r,'kind,label,message,mobilePrefix,mode,private,timeLabel,timestamp')&&integer(r.timestamp)&&integer(r.mode)&&typeof r.private==='boolean'&&(!guest||!r.private)&&label(r.message)&&r.mobilePrefix===null&&
  r.kind===(r.private?'private':r.mode===1?'important':r.mode===2?'info':r.mode===3?'action':'normal')&&(r.kind==='normal'?r.label===null:label(r.label))&&(r.private?r.timeLabel===null:label(r.timeLabel)&&/^(?:--\/--|\d{2}\/\d{2} \d{2}:\d{2})$/.test(r.timeLabel));
 if(!n.rows.every(row)||(n.rows.length?n.emptyRow!==null:!row(n.emptyRow)||n.emptyRow.timestamp!==0||n.emptyRow.private||n.emptyRow.mode!==0||n.emptyRow.timeLabel!=='--/--'))return null;
 const s=n.search;
 if(topic){if(s!==null||n.eventMessages.length)return null;}
 else if(!exact(s,'keyword,mode,modes,submitLabel,target,targets')||s.keyword!==f.keyword||s.target!==f.target||s.mode!==f.mode||!label(s.submitLabel)||!Array.isArray(s.modes)||s.modes.length!==4||!s.modes.every((m,i)=>exact(m,'label,value')&&m.value===i&&label(m.label))||!Array.isArray(s.targets)||s.targets.length<1||s.targets.length>51||s.targets[0].name!==''||!s.targets.every(t=>exact(t,'label,name')&&label(t.label)&&label(t.name)))return null;
 return {kind:'ok',revision:v.revision,guest,topic,filters:f,title:n.title,page,pageMax:max,pageNumbers:[...n.pageNumbers],eventMessages:[...n.eventMessages],rows:n.rows.map(r=>({...r})),emptyRow:n.emptyRow===null?null:{...n.emptyRow},search:s===null?null:{...s,modes:s.modes.map(m=>({...m})),targets:s.targets.map(t=>({...t}))}};
}
// F98: exact A44 public awards projection, no arbitrary markup or URLs.
function awardView(v,guest){
 if(!exact(v,'awards,code,guest,ok,revision')||v.ok!==true||v.code!=='NEWS_AWARDS'||v.guest!==guest||!integer(v.revision))return null;
 const a=v.awards;
 if(!exact(a,'mobile,rows,source,title')||a.source!=='r4-frozen-news-awards.v1'||a.mobile!==false||!label(a.title)||!Array.isArray(a.rows)||![0,8].includes(a.rows.length))return null;
 const rules=[['most-wins','rankingcount','count'],['top-tax','taxyesterday','money'],['richest','money','money'],['poorest','money','money'],['highest-maintenance','costyesterday','money'],['most-garbage','trush','clean'],['most-popular','rank','rank'],['least-popular','rank','rank']];
 for(const [i,r] of a.rows.entries()){
  const [key,metric,kind]=rules[i],d=r?.display;
  if(!exact(r,'comment,display,icon,key,label,metric,metricLabel,ownerName,shopId,shopName,value')||r.key!==key||r.metric!==metric||!integer(r.shopId)||r.shopId<100||!['comment','icon','label','metricLabel','ownerName','shopName'].every(k=>label(r[k]))||!/^(?:[1-9]|1\d|2[0-5])$/.test(r.icon)||!Number.isSafeInteger(r.value)||(metric!=='money'&&r.value<0)||!plain(d)||d.kind!==kind||!label(d.text))return null;
  if(kind==='count'||kind==='money'){if(!exact(d,'kind,text'))return null;}
  else{
   const percent=kind==='rank'?Math.trunc(r.value/100):Math.min(100,Math.trunc(r.value/50000));
   if(!exact(d,'bar,kind,percent,text')||d.percent!==percent||percent<0||percent>100||!exact(d.bar,'empty,filled')||d.bar.filled!==percent||d.bar.empty!==100-percent)return null;
  }
 }
 return {kind:'ok',revision:v.revision,guest,title:a.title,rows:a.rows.map(r=>({...r,display:{...r.display,...(r.display.bar?{bar:{...r.display.bar}}:{})}}))};
}
// F103: desktop rank projections, public privacy and explicit bounded asset keys.
const noodleHalls=['udon','soba'];
function rankingView(v,guest,kind,page=0){
 if(!exact(v,'code,guest,kind,ok,ownerInfo,ranking,revision')||v.ok!==true||v.code!=='NEWS_RANKING'||v.kind!==kind||v.guest!==guest||!integer(v.revision))return null;
 const o=v.ownerInfo,a=v.ranking;
 if(guest?o!==null:!exact(o,'clock,labels,money,moneyText,point,rankPosition,shopId,shopName,source')||o.source!=='r4-frozen-news-owner-info.v1'||!integer(o.shopId)||o.shopId<100||!integer(o.rankPosition)||o.rankPosition<1||o.rankPosition>50||!Number.isSafeInteger(o.money)||!Number.isSafeInteger(o.point)||!label(o.shopName)||!label(o.moneyText)||!exact(o.labels,'money,point,rank,shopName,time')||!Object.values(o.labels).every(label)||!exact(o.clock,'displaySeconds,label,remainingSeconds,source')||o.clock.source!=='r4-frozen-owner-clock.v1'||!Number.isSafeInteger(o.clock.remainingSeconds)||o.clock.displaySeconds!==(o.clock.remainingSeconds<0?-o.clock.remainingSeconds:Math.min(o.clock.remainingSeconds,259200))||!label(o.clock.label))return null;
 if(noodleHalls.includes(kind)){
  if(guest||!exact(a,'end,kind,page,pageMax,pageNext,pageNumbers,pagePrev,pageRows,rows,source,start,title,total')||a.source!=='r4-frozen-noodle-hall.v1'||a.kind!==kind||!label(a.title)||a.pageRows!==10||!integer(a.total)||a.total>50||a.pageMax!==Math.max(0,Math.trunc((a.total-1)/10))||a.page!==Math.min(page,a.pageMax)||!Array.isArray(a.pageNumbers)||JSON.stringify(a.pageNumbers)!==JSON.stringify(a.pageMax?Array.from({length:a.pageMax+1},(_,i)=>i):[])||!Array.isArray(a.rows)||a.rows.length!==Math.min(a.total-a.page*10,10))return null;
  if(!a.rows.every(r=>exact(r,'comment,icon,noodle,ownerName,shopId,shopName,specialtyTypeId,specialtyTypeName')&&integer(r.shopId)&&r.shopId>=100&&['comment','noodle','ownerName','shopName'].every(k=>label(r[k]))&&/^(?:[1-9]|1\d|2[0-5])$/.test(r.icon)&&(r.specialtyTypeId===null?r.specialtyTypeName===null:integer(r.specialtyTypeId)&&r.specialtyTypeId>=1&&r.specialtyTypeId<=10&&label(r.specialtyTypeName))))return null;
 }else if(kind==='dignity'){
  if(!exact(a,'headings,rows,source,title')||a.source!=='r4-frozen-news-dignity.v1'||!label(a.title)||!Array.isArray(a.headings)||a.headings.length!==2||!a.headings.every(label)||!Array.isArray(a.rows)||a.rows.length!==6)return null;
  if(!a.rows.every((row,i)=>exact(row,'level,minimum,name,shopNamesText,shops')&&row.level===6-i&&integer(row.minimum)&&label(row.name)&&Array.isArray(row.shops)&&row.shops.length<=50&&row.shops.every(label)&&row.shopNamesText===row.shops.join('， ')))return null;
 }else{
  const top=kind==='top';
  if(!exact(a,'detailLink,end,guest,headings,mobile,mobileLabels,page,pageMax,pageNext,pageNumbers,pagePrev,pageRows,rows,source,start,title,total')||a.source!==(top?'r4-frozen-top-ranking.v1':'r4-frozen-news-ranking.v1')||a.guest!==guest||a.mobile!==false||!exact(a.mobileLabels,'')||!label(a.title)||!Array.isArray(a.headings)||a.headings.length!==8||!a.headings.every(label)||a.pageRows!==(top?5:10)||!integer(a.total)||a.total>50||a.pageMax!==Math.max(0,Math.trunc((a.total-1)/a.pageRows))||a.page!==Math.min(page,a.pageMax)||a.pageNext!==(a.page<a.pageMax?a.page+1:0)||a.pagePrev!==(a.page?a.page-1:-1)||a.start!==a.page*a.pageRows||a.end!==Math.min(a.total,a.start+a.pageRows)-1||!Array.isArray(a.pageNumbers)||JSON.stringify(a.pageNumbers)!==JSON.stringify(top||!a.pageMax?[]:Array.from({length:a.pageMax+1},(_,i)=>i))||!Array.isArray(a.rows)||a.rows.length!==a.end-a.start+1||new Set(a.rows.map(r=>r?.shopId)).size!==a.rows.length||(top?(!exact(a.detailLink,'kind,t')||a.detailLink.kind!=='news-ranking'||a.detailLink.t!==4):a.detailLink!==null))return null;
  for(const [index,row] of a.rows.entries()){
   // F106 actual nonempty wire: mobile belongs to the ranking envelope, not a row.
   if(!exact(row,'comment,experiencePercent,foundedText,guild,icon,job,ownerName,point,popularity,rankChange,rankPosition,representative,salesToday,salesTodayText,shopId,shopLink,shopName,showcase,specialtyTypeId,specialtyTypeName,wealth,wins')||row.guild!==null&&(!exact(row.guild,'code,name')||!guildCode(row.guild.code)||!label(row.guild.name))||!integer(row.shopId)||row.shopId<100||row.rankPosition!==a.start+index+1||!Number.isSafeInteger(row.point)||!integer(row.experiencePercent)||!integer(row.salesToday)||!['comment','foundedText','ownerName','salesTodayText','shopName'].every(k=>label(row[k]))||!/^(?:[1-9]|1\d|2[0-5])$/.test(row.icon)||!exact(row.job,'code,name')||!label(row.job.code)||!label(row.job.name))return null;
   const q=row.rankChange,p=row.popularity,m=row.wealth;
   if(!exact(q,'delta,previousRank,text')||!label(q.text)||(q.previousRank===null?q.delta!==null:!integer(q.previousRank)||q.previousRank===0||q.delta!==q.previousRank-row.rankPosition))return null;
   if(!exact(p,'bar,kind,percent,text')||p.kind!=='rank'||!integer(p.percent)||p.percent>100||!label(p.text)||!exact(p.bar,'empty,filled')||p.bar.filled!==p.percent||p.bar.empty!==100-p.percent)return null;
   if(!plain(m)||!label(m.text)||(m.kind==='ceiling'?(!exact(m,'ceiling,kind,text')||!integer(m.ceiling)):!['debt','unclassified'].includes(m.kind)||!exact(m,'kind,text')))return null;
   if(!Array.isArray(row.showcase)||row.showcase.length>8||!row.showcase.every((i,k)=>exact(i,'code,itemId,name,slot,typeId,typeName')&&itemId(i.itemId)&&integer(i.slot)&&i.slot<8&&(k===0||i.slot>row.showcase[k-1].slot)&&integer(i.typeId)&&i.typeId<=10&&label(i.code)&&label(i.name)&&label(i.typeName)))return null;
   if(row.specialtyTypeId===null?row.specialtyTypeName!==null:!integer(row.specialtyTypeId)||row.specialtyTypeId<1||row.specialtyTypeId>10||!label(row.specialtyTypeName))return null;
   const rep=row.representative,first=row.showcase[0];
   if(first?.slot===0?(!exact(rep,'itemId,name,price,priceText')||rep.itemId!==first.itemId||!label(rep.name)||rep.name!==first.name&&![44,56].includes(rep.itemId)||!integer(rep.price)||!label(rep.priceText)):rep!==null)return null;
   if(row.wins!==null&&(!exact(row.wins,'count,level,text')||!integer(row.wins.count)||row.wins.count<1||row.wins.level!==1+[3,5,7,9,11].filter(x=>row.wins.count>=x).length||!label(row.wins.text)))return null;
   const link=row.shopLink;
   if(guest?link!==null:top?(!exact(link,'handler,kind,shopId')||link.kind!=='unavailable-original-handler'||link.handler!=='shop.cgi'||link.shopId!==row.shopId):(!exact(link,'kind,shopId')||link.kind!=='shop-b'||link.shopId!==row.shopId))return null;
   if(!guest&&(o.shopId===row.shopId)!==(o.rankPosition===row.rankPosition))return null;
  }
 }
 return {kind:'ok',revision:v.revision,guest,ranking:a,ownerInfo:o};
}
// lord.cgi on a street that keeps an army file: any lord, tax or rebellion.
// The office is a separate page, so this view never carries its forms.
const lordComments={'この街はオレの物だ。ぐわっはっは！':'這個城鎮是俺的啦。哇哈哈哈！','領主の弱兵など相手にならんぞ！ぐわっはっは！':'領主的弱軍才不是我的對手！哇哈哈哈！'};
const lordPurposes={'人民解放':'無為而治','軍事重視':'軍事重視','内政重視':'內政重視'};
function streetLordView(v,guest){
 const face=l=>exact(l,'comment,dignity,icon,id,kind,name,shopname')&&(l.kind==='npc'?l.id===null&&l.icon==='bal'&&l.name==='バルバロス'&&l.shopname==='山賊'&&l.dignity===''&&Object.hasOwn(lordComments,l.comment):
  l.kind==='player'&&integer(l.id)&&l.id>=100&&integer(l.icon)&&l.icon>=1&&l.icon<=25&&[l.name,l.shopname,l.comment,l.dignity].every(label));
 const money=x=>label(x)&&/^[\\￥]-?(?:0|[1-9]\d{0,2}(?:,\d{3})*)$/.test(x);
 const bar=(b,filled)=>exact(b,'empty,filled,label,mobile')&&/^-?\d+%$/.test(b.label)&&b.mobile===false&&integer(b.filled)&&b.filled<=100&&b.empty===100-b.filled&&b.filled===(filled??Math.max(0,parseInt(b.label,10)));
 const force=(b,color)=>exact(b,'color,count,empty,filled,label,mobile')&&b.color===color&&b.mobile===false&&integer(b.count)&&b.label===b.count+'人'&&b.filled===Math.min(100,Math.trunc(b.count/500))&&b.empty===100-b.filled;
 const f=v.fiscal,m=v.military,calm=m?.status==='平穏';
 if(v.guest!==guest||!integer(v.revision)||v.committable!==false||typeof v.officeAvailable!=='boolean'||guest&&v.officeAvailable||v.militaryMutationAvailable!==false||!Array.isArray(v.forms)||v.forms.length||!face(v.leader)||
  !exact(f,'develop,developmentBudget,doubleShops,expense,freeShops,income,money,people,purpose,safety,safetyBudget,taxBar,taxRate,trend')||!integer(f.people)||!['(↓衰退)','(→停滞)','(↑発展)'].includes(f.trend)||!Object.hasOwn(lordPurposes,f.purpose)||
  !integer(f.taxRate)||f.taxRate>40||!bar(f.taxBar,f.taxRate*2)||f.taxBar.label!==f.taxRate+'%'||!bar(f.develop)||!bar(f.safety)||!['money','income','expense','developmentBudget','safetyBudget'].every(k=>money(f[k]))||
  !['freeShops','doubleShops'].every(k=>Array.isArray(f[k])&&f[k].length<=50&&f[k].every(label))||
  !exact(m,'guard,rebel,rebelLeader,status,unitUpkeep,upkeep')||!calm&&m.status!=='反乱'||!force(m.guard,'b')||!money(m.upkeep)||!Number.isSafeInteger(m.unitUpkeep)||m.unitUpkeep<100||
  (calm?m.rebel!==null||m.rebelLeader!==null:!force(m.rebel,'r')||!face(m.rebelLeader)))return null;
 const say=l=>l===null?null:{...l,comment:l.kind==='npc'?lordComments[l.comment]:l.comment};
 return {kind:'ok',revision:v.revision,guest,officeAvailable:v.officeAvailable,leader:say(v.leader),fiscal:{...structuredClone(f),purpose:lordPurposes[f.purpose]},military:{...structuredClone(m),rebellion:!calm,rebelLeader:say(m.rebelLeader)}};
}
// lord-f.cgi: the elected owner's own forms.
function lordOfficeView(v){
 const options=list=>Array.isArray(list)&&list.every((o,i)=>exact(o,'count,label')&&integer(o.count)&&o.count>0&&(!i||o.count>list[i-1].count)&&label(o.label));
 if(!exact(v,'army,canExpose,canFire,canHire,code,devem,exposeReason,fireOptions,hireOptions,money,ok,regularArmy,revision,safem,shopId,sourceArmyHeadline,submissionAvailable,targetShops,targets,taxForecast,taxRate,unitUpkeep,upkeep,volunteerArmy')||
  v.ok!==true||v.code!=='LORD_OFFICE_VIEW'||![v.revision,v.shopId,v.taxForecast,v.taxRate,v.devem,v.safem,v.army,v.regularArmy,v.volunteerArmy].every(integer)||v.shopId<100||v.taxRate>40||v.army!==v.regularArmy+v.volunteerArmy||
  ![v.money,v.unitUpkeep,v.upkeep].every(Number.isSafeInteger)||![v.canHire,v.canFire,v.canExpose,v.submissionAvailable].every(x=>typeof x==='boolean')||![null,'army','funds','rebellion'].includes(v.exposeReason)||v.canExpose!==(v.exposeReason===null)||
  !options(v.hireOptions)||!options(v.fireOptions)||!Array.isArray(v.targetShops)||!v.targetShops.every(s=>exact(s,'canExpose,shopId,shopName,taxMode')&&integer(s.shopId)&&s.shopId>=100&&label(s.shopName)&&['',0,1,2].includes(s.taxMode)&&typeof s.canExpose==='boolean'))return null;
 return {kind:'ok',...structuredClone(v)};
}
const committed=(v,payload)=>exact(v,'code,details,ok,revision')&&v.ok===true&&v.code==='COMMITTED'&&v.revision===payload.expectedRevision+1;
function conflictReceipt(v,payload){
 const d=v.details,kind=payload.command.kind;
 return committed(v,payload)&&exact(d,'conflict,shopId,soldiers,timeSeconds')&&integer(d.shopId)&&d.shopId>=100&&d.conflict===kind&&integer(d.soldiers)&&(kind!=='dispatch-guard'||d.soldiers===0)&&
  d.timeSeconds===(kind==='start-rebellion'?1800:1200)?{kind:'ok',revision:v.revision,details:{...d}}:uncertain();
}
function lordReceipt(v,payload){
 const d=v.details,c=payload.command;
 return committed(v,payload)&&exact(d,'office,shopId,taxRate')&&integer(d.shopId)&&d.shopId>=100&&d.office===c.kind&&integer(d.taxRate)&&d.taxRate<=40&&(c.kind!=='lord-inside'||d.taxRate===Number(c.taxrate))?{kind:'ok',revision:v.revision,details:{...d}}:uncertain();
}
// F94: D116 reviewed unled independent scope only; no office forms.
function lordView(v,guest){
 if(v?.scope==='stable-street-desktop'&&v.ok===true&&v.code==='LORD_PUBLIC_VIEW'&&exact(v,'code,committable,fiscal,forms,guest,leader,military,militaryMutationAvailable,officeAvailable,ok,revision,scope'))return streetLordView(v,guest);
 if(!exact(v,'code,committable,fiscal,forms,guest,leader,military,militaryMutationAvailable,officeAvailable,ok,revision,scope')||v.ok!==true||v.code!=='LORD_PUBLIC_VIEW'||v.scope!=='stable-independent-unled-desktop'||v.guest!==guest||!integer(v.revision)||v.committable!==false||v.officeAvailable!==false||v.militaryMutationAvailable!==false||!Array.isArray(v.forms)||v.forms.length)return null;
 const l=v.leader,f=v.fiscal,m=v.military;
 if(!exact(l,'comment,dignity,icon,id,kind,name,shopname')||l.kind!=='npc'||l.id!==null||l.icon!=='bal'||l.name!=='バルバロス'||l.shopname!=='山賊'||l.dignity!==''||l.comment!=='この街はオレの物だ。ぐわっはっは！')return null;
 const money=x=>label(x)&&/^[\\￥]-?(?:0|[1-9]\d{0,2}(?:,\d{3})*)$/.test(x);
 const bar=(b,filled)=>exact(b,'empty,filled,label,mobile')&&label(b.label)&&b.mobile===false&&integer(b.filled)&&b.filled<=100&&b.empty===100-b.filled&&(filled===undefined||b.filled===filled);
 if(!exact(f,'develop,developmentBudget,doubleShops,expense,freeShops,income,money,people,purpose,safety,safetyBudget,taxBar,taxRate,trend')||!integer(f.people)||!['(↓衰退)','(→停滞)','(↑発展)'].includes(f.trend)||f.purpose!=='人民解放'||f.taxRate!==0||!bar(f.taxBar,0)||f.taxBar.label!=='0%'||!bar(f.develop)||f.develop.label!==f.develop.filled+'%'||!bar(f.safety)||f.safety.label!==f.safety.filled+'%'||!['money','income','expense','developmentBudget','safetyBudget'].every(k=>money(f[k]))||!['freeShops','doubleShops'].every(k=>Array.isArray(f[k])&&f[k].length<=50&&f[k].every(label)))return null;
 const g=m?.guard;
 if(!exact(m,'guard,rebel,rebelLeader,status,unitUpkeep,upkeep')||m.status!=='平穏'||m.rebel!==null||m.rebelLeader!==null||!['\\0','￥0'].includes(m.upkeep)||!Number.isSafeInteger(m.unitUpkeep)||m.unitUpkeep<100||m.unitUpkeep>200||!exact(g,'color,count,empty,filled,label,mobile')||g.color!=='b'||g.mobile!==false||!integer(g.count)||g.label!==g.count+'人'||g.filled!==Math.min(100,Math.trunc(g.count/500))||g.empty!==100-g.filled)return null;
 return {kind:'ok',revision:v.revision,guest,leader:{...l},fiscal:{...f,taxBar:{...f.taxBar},develop:{...f.develop},safety:{...f.safety},freeShops:[...f.freeShops],doubleShops:[...f.doubleShops]},military:{...m,guard:{...g}}};
}
function palaceView(v){
 if(!exact(v,'audience,canComplete,canMeet,code,dignity,mission,ok,ownerName,point,requiredPoint,revision,scope,shopName,sourceSubmitVisible,submissionAvailable')||v.ok!==true||v.code!=='PALACE_VIEW'||v.scope!=='stable-independent-desktop'||!integer(v.revision)||!label(v.ownerName)||!label(v.shopName)||!Number.isSafeInteger(v.point)||v.requiredPoint!==20000||v.canMeet!==(v.point>=v.requiredPoint)||v.audience!==(v.canMeet?'granted':'denied')||v.sourceSubmitVisible!==v.canMeet||typeof v.submissionAvailable!=='boolean'||v.submissionAvailable&&!v.canMeet)return null;
 const m=v.mission;
 if(v.canMeet){
  if(!integer(v.dignity)||!exact(m,'count,index,item,message,owned')||!integer(m.index)||!label(m.message)||!integer(m.count)||m.count===0||!integer(m.owned)||!exact(m.item,'itemId,name,scale,type')||!itemId(m.item.itemId)||!label(m.item.name)||!label(m.item.scale)||!integer(m.item.type)||m.item.type<1||m.item.type>10||v.canComplete!==(m.owned>=m.count))return null;
 }else if(m!==null||v.dignity!==null||v.canComplete!==false)return null;
 return {kind:'ok',revision:v.revision,ownerName:v.ownerName,shopName:v.shopName,canMeet:v.canMeet,canComplete:v.canComplete,submissionAvailable:v.submissionAvailable,dignity:v.dignity,mission:m===null?null:{...m,item:{...m.item}}};
}
// F120: the owner's barracks. Soldiers can be hired and dismissed on a street
// that keeps an army file; the older absent-army wire stays read only.
function armyView(input){
 // The barracks of a street with a lord also say whether to rise or take sides.
 const street=input?.scope==='stable-street-army';let conflict,dignityName='',v=input;
 if(street&&Object.hasOwn(v,'dignityName')){({dignityName,...v}=v);if(!label(dignityName))return null;}
 if(street&&Object.hasOwn(input,'conflict')){
  ({conflict,...v}=v);
  if(!exact(conflict,'side,start')||![null,'soldiers','time','ready'].includes(conflict.start)||![null,'time','ready'].includes(conflict.side)||conflict.start!==null&&conflict.side!==null)return null;
 }
 if(!exact(v,'armyFilePresent,canFire,canHire,code,committable,count,dignity,fireMaximum,fireOptions,fireReason,fireTimeSeconds,hireMaximum,hireOptions,hireReason,hireTimeSeconds,maximum,militaryMutationAvailable,ok,rebellion,revision,riot,scope,shopId,shopName,source,stockTimeSeconds,submissionAvailable,unitPrice')||
    v.ok!==true||v.code!=='ARMY_FACILITY_VIEW'||!['stable-independent-absent-army','stable-multi-independent-absent-army','stable-street-army'].includes(v.scope)||v.source!=='r4-frozen-army-facility-view.v1'||
    !integer(v.revision)||!integer(v.shopId)||v.shopId<100||!label(v.shopName)||
    typeof v.armyFilePresent!=='boolean'||typeof v.submissionAvailable!=='boolean'||v.committable!==false||v.militaryMutationAvailable!==false||
    !integer(v.count)||!v.armyFilePresent&&v.count!==0||typeof v.riot!=='boolean'||typeof v.rebellion!=='boolean'||!street&&(v.riot||v.rebellion)||v.unitPrice!==(v.rebellion?1500:1000)||
    v.scope!=='stable-street-army'&&(v.armyFilePresent||v.submissionAvailable)||
    !integer(v.dignity)||!integer(v.maximum)||v.maximum!==v.dignity*1000||
    !Number.isSafeInteger(v.stockTimeSeconds)||v.stockTimeSeconds>259200||v.hireTimeSeconds!==2400||v.fireTimeSeconds!==600||
    !integer(v.hireMaximum)||v.hireMaximum>Math.max(0,v.maximum-v.count)||v.fireMaximum!==v.count)return null;
 const reason=v.maximum<=v.count?'dignity-capacity':v.hireMaximum===0?'funds':v.stockTimeSeconds<2400?'time':null;
 const fireReason=v.count===0?'no-army':v.stockTimeSeconds<600?'time':null;
 const choices=(list,open,most)=>Array.isArray(list)&&list.length<=6&&(open?list.length>0:list.length===0)&&
  list.every((n,i)=>integer(n)&&n>0&&n<=most&&(i===0||n>list[i-1])&&[1000,5000,10000,20000,most].includes(n));
 if(v.hireReason!==reason||v.canHire!==(reason===null)||v.fireReason!==fireReason||v.canFire!==(fireReason===null)||
    !choices(v.hireOptions,v.canHire,v.hireMaximum)||!choices(v.fireOptions,v.canFire,v.fireMaximum))return null;
 return {kind:'ok',...v,...(dignityName?{dignityName}:{}),...(conflict?{conflict:{...conflict}}:{}),hireOptions:[...v.hireOptions],fireOptions:[...v.fireOptions]};
}
// town.cgi: a picture of ten fixed places. Only the pictures the town state
// selects vary; every speech bubble is one of the original sentences.
const sceneryPlaces=['競技場',null,'依頼所','市場',null,'ギルド',null,'兵士駐屯所','図書館','掲示板'],scenerySigns={0:'slime',2:'request',3:'market',5:'guild',7:'army'};
const sceneryTalk=[[/^うちのスライムまた負けちゃった・・・$/,()=>'我的史萊姆輸了啊・・・'],[/^食事の材料買いに行かなくっちゃ。$/,()=>'我得去買做飯的材料了。'],
 [/^図書館の情報は重要だよっ$/,()=>'圖書館的情報很重要喔'],[/^掲示板のチェックも大切だね。ふむふむ・・・$/,()=>'嗯嗯~ 觀看留言板很重要呢。'],
 [/^ぽかぽかして気持ちええのぉ・・・$/,()=>'感覺很溫暖呢...'],[/^買い物はやっぱり([\s\S]*)よねっ$/,m=>'要買東西還是得去'+m[1]+'呢'],
 [/^([\s\S]*)の暴政に断固ハンターイ！$/,m=>'堅決反對'+m[1]+'的暴政！'],[/^もっと市民の安全を考えろーっ$/,()=>'應該多考慮市民的安全啊'],
 [/^大変だ・・・。援軍を呼ばないと！$/,()=>'糟了・・・。要趕快叫援軍來啊！'],[/^反乱だ！加勢に行くぞっ$/,()=>'是叛亂啊！ 我來幫忙'],[/^領主を倒せっ$/,()=>'將領主打倒'],[/^一気にケリをつけようっ$/,()=>'讓我們立即開戰吧']];
function sceneryView(v,guest){
 if(!exact(v,'activeShops,activeText,boardMtime,bubbles,code,guest,ok,palace,revision,roadAssets,shoppingStreet,slots')||v.ok!==true||v.code!=='TOWN_SCENERY'||!integer(v.revision)||v.guest!==guest||
    v.boardMtime!==0||!Array.isArray(v.activeShops)||!v.activeShops.every(x=>typeof x==='string')||!Array.isArray(v.slots)||v.slots.length!==10||!Array.isArray(v.bubbles)||
    !exact(v.palace,'asset,route')||!['consul.png','consul2.png'].includes(v.palace.asset)||!Array.isArray(v.roadAssets))return null;
 const road=[1,2,3].find(n=>v.roadAssets.join()===['a','b','c'].map(c=>'maproad'+n+c+'.png').join());
 const places=v.slots.map((s,i)=>{
  if(!exact(s,'assets,index,label,route')||s.index!==i||s.label!==sceneryPlaces[i]||!Array.isArray(s.assets))return null;
  const [first,second]=s.assets,sign=scenerySigns[i];
  const good=sign?s.assets.length===2&&first==='mapsign'+sign+'.png'&&([2,3].includes(i)?second==='mapshop.png':/^house1[ab]\.png$/.test(second)):
   s.assets.length===1&&(s.label===null?first===(road===3?'tree2.png':'tree1.png'):first===(i===8?'house1c.png':'mapboard.png'));
  return good?[...s.assets]:null;
 });
 const bubbles=v.bubbles.map(b=>{
  const said=exact(b,'character,message,slot')&&integer(b.slot)&&b.slot<8&&/^[a-e][12]$/.test(b.character)&&typeof b.message==='string'?sceneryTalk.map(([pattern,say])=>[pattern.exec(b.message),say]).find(([m])=>m):null;
  return said?{slot:b.slot,character:b.character,message:said[1](said[0])}:null;
 });
 return road&&places.every(Boolean)&&bubbles.every(Boolean)?{kind:'ok',revision:v.revision,road,places,palace:v.palace.asset,bubbles,activeShops:[...v.activeShops]}:null;
}
// Parcels between the shops of one street: the owner's own rows and choices.
function dwarfView(v){
 if(!exact(v,'code,incoming,items,ok,outgoing,recipients,remaining,revision,shopId,taxRate')||v.ok!==true||v.code!=='DWARF_PARCELS'||!integer(v.revision)||!integer(v.shopId)||v.shopId<100||
    !integer(v.taxRate)||v.taxRate>40||![v.incoming,v.outgoing,v.recipients,v.items].every(Array.isArray)||v.remaining!==Math.max(0,5-v.outgoing.length))return null;
 const row=r=>exact(r,'itemLabel,mode,no,peer,price,reference,remaining')&&integer(r.no)&&r.no>0&&[1,2,3].includes(r.mode)&&(r.peer===null||label(r.peer))&&[r.itemLabel,r.price,r.reference,r.remaining].every(label);
 const choice=low=>o=>exact(o,'label,value')&&integer(o.value)&&o.value>=low&&label(o.label);
 if(![...v.incoming,...v.outgoing].every(row)||!v.recipients.every(choice(100))||v.recipients.some(o=>o.value===v.shopId)||!v.items.every(o=>choice(1)(o)&&itemId(o.value)))return null;
 return {kind:'ok',...structuredClone(v)};
}
// bride.cgi and hometown.cgi: the street of houses, the couples, the own store.
const houseLots=[100,101,0,102,103,0,104,105,106,107,108,0,109,110,0,0],houseStates={'プロポーズ':0,'共用倉庫':1,'一戸建て':3};
const churchGoods=n=>n===0||itemId(n);
const churchCouple=c=>exact(c,'age,couple,fund,items,no,owned,point,rank,status')&&integer(c.rank)&&integer(c.no)&&c.no>0&&Number.isSafeInteger(c.point)&&Object.hasOwn(houseStates,c.status)&&typeof c.owned==='boolean'&&
  Array.isArray(c.couple)&&c.couple.length===2&&c.couple.every(label)&&/^\d+(時間|日)$/.test(c.age)&&/^(\d+(万|億)円以下)?$/.test(c.fund)&&Array.isArray(c.items)&&c.items.every(churchGoods);
const churchCouples=rows=>rows.map(c=>({...structuredClone(c),status:houseStates[c.status],age:c.age.replace('時間',' 小時').replace('日',' 天'),fund:c.fund.replace('万',' 萬 ').replace('億',' 億 ').replace('円以下','G 以下')}));
// The church for somebody without a shop: nobody's own row, no steps.
function churchView(v){
 if(!exact(v,'code,couples,ok,revision')||v.ok!==true||v.code!=='CHURCH_COUPLES'||!integer(v.revision)||!Array.isArray(v.couples)||!v.couples.every(c=>churchCouple(c)&&!c.owned))return null;
 return {kind:'ok',revision:v.revision,couples:churchCouples(v.couples)};
}
function houseView(v){
 if(!exact(v,'code,couples,ok,own,partners,revision,shopId,town')||v.ok!==true||v.code!=='SHARED_HOUSES'||!integer(v.revision)||!integer(v.shopId)||v.shopId<100||
    !exact(v.town,'people,road,tiles')||![1,2,3].includes(v.town.road)||![v.town.tiles,v.town.people,v.couples,v.partners].every(Array.isArray)||v.town.tiles.length!==16)return null;
 const choice=low=>o=>exact(o,'label,value')&&Number.isSafeInteger(o.value)&&o.value>=low&&label(o.label);
 const tile=(t,i)=>exact(t,'asset,code,label')&&t.code===houseLots[i]&&(t.code===0?t.label===null&&t.asset==='map/tree'+(v.town.road===3?2:1)+'.png':t.code===100?t.asset==='map/house1d.png':label(t.label)&&['map/housez.png','map/house2a.png'].includes(t.asset));
 if(!v.town.tiles.every(tile)||!v.town.people.every(p=>exact(p,'id,slot')&&integer(p.slot)&&p.slot<9&&/^[a-d][12]$/.test(p.id))||!v.couples.every(churchCouple)||!v.partners.every(choice(100)))return null;
 const o=v.own;
 if(o!==null&&!(exact(o,'no,role')&&integer(o.no)&&['proposer','asked'].includes(o.role))){
  if(!exact(o,'mode,money,moneyLimit,no,offers,place,role,slots,stored')||o.role!=='married'||!integer(o.no)||![1,3,5,7].includes(o.mode)||!integer(o.money)||o.moneyLimit!==o.mode*20000000||!(o.place===0||houseLots.includes(o.place)&&o.place>100)||
     !Array.isArray(o.slots)||o.slots.length!==o.mode||!o.slots.every((s,i)=>exact(s,'count,itemId,limit,name,scale,slot')&&s.slot===i&&churchGoods(s.itemId)&&integer(s.count)&&integer(s.limit)&&(s.itemId===0)===(s.count===0))||
     ![o.offers,o.stored].every(a=>Array.isArray(a)&&a.length>0&&a.every(choice(-1))))return null;
 }
 const {ok,code,...rest}=v;
 return {kind:'ok',...structuredClone(rest),couples:churchCouples(v.couples)};
}
// treebbs.cgi: a page of topics, one topic or one article with its reply form.
function boardView(v,s){
 const kind=s.number?'detail':s.rootNo?'thread':'list',rest={list:'nextPage,pages,pageSizeTopics,previousPage,rows,topicCount',thread:'rootNo,rows,summary',detail:'article,related,replyDraft,rootNo'}[kind].split(',');
 if(v===null||typeof v!=='object'||v.ok!==true||v.view!==kind||!integer(v.revision)||!integer(v.shopId)||v.shopId<100||!rest.every(k=>Object.hasOwn(v,k)))return null;
 const head=r=>r!==null&&typeof r==='object'&&[r.number,r.rootNo,r.depth,r.category].every(integer)&&r.category<11&&[r.subjectText,r.shopName,r.town].every(label);
 const article=r=>head(r)&&label(r.timeLabel)&&Array.isArray(r.messageParts)&&r.messageParts.every(p=>label(p.text)&&(p.kind==='text'||p.kind==='source-link'&&(p.href===null||/^https?:\/\//.test(p.href))));
 const all=(rows,check)=>Array.isArray(rows)&&rows.every(check);
 if(kind==='list'?!(all(v.rows,r=>head(r)&&label(r.timeLabel)&&typeof r.isNew==='boolean')&&integer(v.topicCount)&&[v.previousPage,v.nextPage].every(n=>n===null||integer(n))):
    kind==='thread'?!(all(v.rows,article)&&all(v.summary,head)):!(article(v.article)&&all(v.related,head)&&label(v.replyDraft?.subjectText)&&v.replyDraft.parentNo===s.number&&v.replyDraft.rootNo===s.rootNo))return null;
 return {kind:'ok',...structuredClone(Object.fromEntries(['shopId',...rest].map(k=>[k,v[k]])))};
}
function boardReceipt(v){
 const d=v.details;
 return exact(v,'code,details,ok,revision')&&v.code==='BOARD_DONE'&&integer(v.revision)&&exact(d,'number,shopId')&&integer(d.shopId)&&d.shopId>=100&&integer(d.number)&&d.number>0?{kind:'ok',revision:v.revision,details:{...d}}:uncertain();
}
// slime.cgi: every arena page is titles, tables, forms and plain text pieces.
const arenaImage=v=>v===null||/^dragon(?:w[12]|[1-4][1-5])$/.test(v);
function arenaView(v,view,number){
 const keys='bars,code,commentary,forms,lastPage,messages,news,notices,number,ok,page,revision,shopId,tables,title,view,weather',all=(rows,check)=>Array.isArray(rows)&&rows.every(r=>r!==null&&typeof r==='object'&&check(r)),words=rows=>Array.isArray(rows)&&rows.every(label);
 if(!exact(v,keys)||v.ok!==true||v.code!=='OWNER_ARENA'||v.view!==view||v.number!==number||![v.revision,v.shopId,v.page,v.lastPage].every(integer)||v.shopId<100||!label(v.title)||!words(v.messages)||!words(v.notices)||!arenaImage(v.weather)||
  !all(v.tables,t=>label(t.title)&&words(t.columns)&&all(t.rows,r=>words(r.cells)&&arenaImage(r.image)&&(r.link===null||['dragon','parent'].includes(r.link?.view)&&integer(r.link.number))))||
  !all(v.forms,f=>label(f.title)&&label(f.kind)&&label(f.submit)&&(f.hint===null||label(f.hint))&&f.fixed!==null&&typeof f.fixed==='object'&&words(f.advice)&&all(f.fields,x=>label(x.name)&&(x.options===null||all(x.options,o=>integer(o.value)&&label(o.label)))))||
  !all(v.bars,b=>label(b.label)&&label(b.text)&&Array.isArray(b.parts)&&b.parts.every(integer))||!all(v.news,n=>label(n.time)&&label(n.text)&&(n.category===null||label(n.category)))||
  !Array.isArray(v.commentary)||!v.commentary.every(line=>all(line,p=>label(p.text)||typeof p.image==='string'&&arenaImage(p.image))))return null;
 return {kind:'ok',...structuredClone(v)};
}
function arenaReceipt(v,payload){
 const d=v.details;
 return exact(v,'code,details,ok,revision')&&v.code==='ARENA_DONE'&&integer(v.revision)&&exact(d,'done,shopId')&&integer(d.shopId)&&d.shopId>=100&&d.done===payload.command.kind?{kind:'ok',revision:v.revision,details:{...d}}:uncertain();
}
// A member's row shows the shopkeeper, the job and what the shop sells.
const guildMember=m=>exact(m,'goods,icon,job,shopId,specialty')&&integer(m.icon)&&m.icon>0&&m.icon<26&&/^[a-z]{0,16}$/.test(m.job)&&integer(m.shopId)&&m.shopId>=100&&integer(m.specialty)&&m.specialty<11&&
 Array.isArray(m.goods)&&m.goods.length<=8&&m.goods.every(g=>exact(g,'itemId,typeId')&&itemId(g.itemId)&&integer(g.typeId)&&g.typeId>0&&g.typeId<11);
// gd.cgi: every guild page is messages, facts, tables, posts and forms.
function guildView(v,view,arg){
 const all=(rows,check)=>Array.isArray(rows)&&rows.every(r=>plain(r)&&check(r)),words=rows=>Array.isArray(rows)&&rows.every(label);
 if(!exact(v,'arg,code,facts,forms,guild,lastPage,menu,messages,ok,page,posts,revision,shopId,tables,title,view')||v.ok!==true||v.code!=='OWNER_GUILD'||v.view!==view||v.arg!==arg||
  ![v.revision,v.shopId,v.page,v.lastPage].every(integer)||v.shopId<100||v.page>v.lastPage||!label(v.title)||!words(v.messages)||v.guild!==null&&(!exact(v.guild,'code,name')||!guildCode(v.guild.code)||!label(v.guild.name))||
  !all(v.menu,m=>/^[a-z]+$/.test(m.view)&&label(m.label))||!all(v.facts,f=>label(f.label)&&label(f.value))||
  !all(v.tables,t=>label(t.title)&&words(t.columns)&&all(t.rows,r=>words(r.cells)&&r.cells.length===t.columns.length&&plain(r.bars)&&Object.values(r.bars).every(n=>integer(n)&&n<=100)&&(r.link===null||r.link?.view==='detail'&&guildCode(r.link.arg))&&(r.member===undefined||guildMember(r.member))))||
  !all(v.posts,p=>[p.no,p.icon].every(integer)&&[p.street,p.shopName,p.ownerName,p.time,p.message].every(label))||
  !all(v.forms,f=>/^[a-z]*$/.test(f.kind)&&[f.title,f.submit,f.hint].every(label)&&typeof f.confirm==='boolean'&&plain(f.fixed)&&
   all(f.fields,x=>label(x.name)&&label(x.label)&&integer(x.max)&&label(x.value)&&(x.options===null||all(x.options,o=>label(o.value)&&label(o.label))))))return null;
 return {kind:'ok',...structuredClone(v)};
}
// buy.cgi and buy-s.cgi: one shelf of another shop on the same street.
function peerOfferView(v,offer){
 if(!exact(v,'basePrice,code,form,guildName,guildType,hired,itemId,name,ok,owned,price,revision,scale,sellerId,shelf,shopId,shopname,stock,timeSeconds')||v.ok!==true||v.code!=='PEER_OFFER'||
    ![v.revision,v.basePrice,v.price,v.stock,v.owned,v.timeSeconds].every(integer)||!integer(v.shopId)||v.shopId<100||v.shopId===v.sellerId||v.sellerId!==offer.sellerId||v.shelf!==offer.shelf||v.itemId!==offer.itemId||
    v.stock<1||typeof v.hired!=='boolean'||![v.name,v.scale,v.shopname].every(label)||v.guildName!==null&&!label(v.guildName)||![-1,0,1,2].includes(v.guildType)||
    (v.guildType===1?v.price>v.basePrice:v.guildType===2?v.price<v.basePrice:v.price!==v.basePrice))return null;
 const f=v.form;
 if(!exact(f,'available,options,reason')||!Array.isArray(f.options)||(f.available===true?f.reason!==null||!f.options.length:f.available!==false||!label(f.reason)||f.options.length)||
    !f.options.every((o,i)=>exact(o,'count,label')&&integer(o.count)&&o.count>(i?f.options[i-1].count:0)&&o.count<=v.stock&&label(o.label)))return null;
 const {ok,code,...view}=v;return {kind:'ok',...view};
}
function peerReceipt(v,payload){
 const d=v.details,p=payload.purchase;
 return exact(v,'code,details,ok,revision')&&v.code==='COMMITTED'&&v.revision===payload.expectedRevision+1&&exact(d,'guildMargin,guildType,itemId,purchasedCount,sellerId,shopId,timeConsumedSeconds,totalPaid,unitPrice')&&
  integer(d.shopId)&&d.shopId>=100&&d.sellerId===p.sellerId&&d.itemId===p.itemId&&integer(d.purchasedCount)&&d.purchasedCount>0&&d.purchasedCount<=p.count&&d.unitPrice===p.price&&
  d.totalPaid===d.unitPrice*d.purchasedCount&&integer(d.timeConsumedSeconds)&&integer(d.guildMargin)&&[-1,0,1,2].includes(d.guildType)?{kind:'ok',revision:v.revision,details:{...d}}:uncertain();
}
function guildReceipt(v,payload){
 const d=v.details;
 return exact(v,'code,details,ok,revision')&&v.code==='GUILD_DONE'&&integer(v.revision)&&exact(d,'count,done,income,shopId')&&integer(d.shopId)&&d.shopId>=100&&integer(d.count)&&integer(d.income)&&d.done===payload.command.kind?{kind:'ok',revision:v.revision,details:{...d}}:uncertain();
}
// letter.cgi: the box shared by all streets, and who can be written to.
function mailView(v){
 if(!exact(v,'capacity,code,inbox,ok,remaining,revision,sent,shopId,streets,unread')||v.ok!==true||v.code!=='OWNER_MAIL'||![v.revision,v.capacity,v.remaining,v.unread].every(integer)||!integer(v.shopId)||v.shopId<100||
    ![v.inbox,v.sent,v.streets].every(Array.isArray))return null;
 const letter=r=>exact(r,'msg,no,peer,timeLabel,title,unread')&&integer(r.no)&&r.no>0&&typeof r.unread==='boolean'&&[r.msg,r.title,r.timeLabel].every(label)&&
  exact(r.peer,'id,name,street,streetLabel')&&integer(r.peer.id)&&[r.peer.name,r.peer.street,r.peer.streetLabel].every(label);
 const street=t=>exact(t,'code,label,shops')&&label(t.code)&&label(t.label)&&Array.isArray(t.shops)&&t.shops.every(s=>exact(s,'id,name')&&integer(s.id)&&label(s.name));
 if(![...v.inbox,...v.sent].every(letter)||!v.streets.every(street)||v.unread!==v.inbox.filter(r=>r.unread).length)return null;
 const {ok,code,...rest}=v;return {kind:'ok',...structuredClone(rest)};
}
// A letter leaves the street as it was: no new revision to expect.
function mailReceipt(v,payload){
 const d=v.details;
 return exact(v,'code,details,ok,revision')&&v.code==='MAIL_DONE'&&integer(v.revision)&&exact(d,'count,mail,shopId')&&integer(d.shopId)&&d.shopId>=100&&integer(d.count)&&d.mail===payload.command.kind?
  {kind:'ok',revision:v.revision,details:{...d}}:uncertain();
}
function houseReceipt(v,payload){
 const d=v.details;
 return exact(v,'code,details,ok,revision')&&v.code==='COMMITTED'&&v.revision===payload.expectedRevision+1&&exact(d,'count,house,shopId')&&
  integer(d.shopId)&&d.shopId>=100&&integer(d.count)&&d.house===payload.command.kind?{kind:'ok',revision:v.revision,details:{...d}}:uncertain();
}
function dwarfReceipt(v,payload){
 const d=v.details,c=payload.command;
 return exact(v,'code,details,ok,revision')&&v.code==='COMMITTED'&&v.revision===payload.expectedRevision+1&&exact(d,'count,parcel,shopId,tax')&&
  integer(d.shopId)&&d.shopId>=100&&integer(d.tax)&&d.parcel===c.kind&&d.count===(c.kind==='new'?1:c.numbers.length)?{kind:'ok',revision:v.revision,details:{...d}}:uncertain();
}
// Sea street: dock.cgi and tradehouse.cgi.
const percent=n=>integer(n)&&n<=100,each=(rows,check)=>Array.isArray(rows)&&rows.every(check);
function dockView(v){
 const p=v?.page;
 return exact(v,'code,ok,page,revision')&&v.ok===true&&v.code==='SEA_PAGE'&&integer(v.revision)&&exact(p,'fleets,seas,source')&&p.source==='r4-frozen-dock.v1'&&
  each(p.seas,label)&&p.seas.length===6&&(p.fleets.length===0||p.fleets.length===4)&&
  each(p.fleets,(f,i)=>exact(f,'ability,atSea,bread,choices,itemId,name,rum,seamen,ships,slot')&&f.slot===i&&itemId(f.itemId)&&label(f.name)&&typeof f.atSea==='boolean'&&
   each(f.ability,integer)&&f.ability.length===6&&[f.bread,f.rum,f.seamen].every(integer)&&each(f.ships,s=>exact(s,'itemId,name')&&itemId(s.itemId)&&label(s.name))&&f.ships.length<=5&&
   each(f.choices,c=>exact(c,'itemId,maximum,name,ship')&&integer(c.ship)&&c.ship<=6&&itemId(c.itemId)&&label(c.name)&&integer(c.maximum)&&c.maximum>=1&&c.maximum<=5))?{kind:'ok',revision:v.revision,...p}:null;
}
function tradeHouseView(v){
 const p=v?.page;
 return exact(v,'code,ok,page,revision')&&v.ok===true&&v.code==='SEA_PAGE'&&integer(v.revision)&&exact(p,'seas,source')&&p.source==='r4-frozen-tradehouse.v1'&&p.seas?.length===6&&
  each(p.seas,s=>exact(s,'name,navy,pirates,towns,unknown')&&label(s.name)&&[s.unknown,s.pirates,s.navy].every(percent)&&
   each(s.towns,t=>exact(t,'amount,amountPercent,finder,fleets,itemId,itemName,listPrice,name,price,pricePercent')&&[t.amount,t.itemName,t.name].every(label)&&
    percent(t.amountPercent)&&(t.finder===null||label(t.finder))&&itemId(t.itemId)&&[t.fleets,t.listPrice,t.price,t.pricePercent].every(integer)))?{kind:'ok',revision:v.revision,...p}:null;
}
function dockReceipt(v,payload){
 const d=v.details;
 return committed(v,payload)&&exact(d,'fleetItemId,ships,shopId')&&integer(d.shopId)&&d.shopId>=100&&itemId(d.fleetItemId)&&
  d.ships===payload.command.picks.reduce((a,b)=>a+b,0)?{kind:'ok',revision:v.revision,details:{...d}}:uncertain();
}
function armyReceipt(v,payload){
 const d=v.details,c=payload.command;
 return exact(v,'code,details,ok,revision')&&v.code==='COMMITTED'&&v.revision===payload.expectedRevision+1&&exact(d,'cost,count,personnel,shopId,soldiers')&&
  integer(d.shopId)&&d.shopId>=100&&d.personnel===c.kind&&integer(d.count)&&d.count>0&&d.count<=c.requestedCount&&integer(d.soldiers)&&
  (c.kind==='hire-army'?[1000,1500].includes(d.cost/d.count):d.cost===0)?{kind:'ok',revision:v.revision,details:{...d}}:uncertain();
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
     // Why this shop is shut to an owner who gave the right password.
     if(path==='login'&&res.status===403&&exact(v,'code,ok,reason')&&v.ok===false&&v.code==='LOGIN_BLOCKED'&&typeof v.reason==='string'&&v.reason.length<=40)return {kind:'denied',code:v.code,reason:v.reason};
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
   streetLists:async({guest=false,filters={}}={})=>{
    const f=streetFilters(filters);if(typeof guest!=='boolean'||!f)return uncertain();
    const query=streetKeys.filter(k=>f[k]!==0).map(k=>k+'='+f[k]).join('&');
    try{const response=await fetcher('/api/account/street-lists'+(guest?'/public':'')+(query?'?'+query:guest?'':'?tp=0'),{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?streetListsView(v,guest,f)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   marketSurvey:async({guest=false,filters={}}={})=>{
    const f=surveyFilters(filters);if(typeof guest!=='boolean'||!f)return uncertain();
    const query=surveyKeys.filter(k=>f[k]!==0).map(k=>k+'='+f[k]).join('&');
    try{const response=await fetcher('/api/account/market-survey'+(guest?'/public':'')+(query?'?'+query:''),{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?marketSurveyView(v,guest,f)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   news:async({guest=false,topic=false,filters={}}={})=>{
    const f=newsFilters(filters);if(!f||typeof guest!=='boolean'||typeof topic!=='boolean'||(topic&&(guest||f.page||f.mode||f.keyword||f.target)))return uncertain();
    try{const q=newsKeys.filter(k=>f[k]!==0&&f[k]!=='').map(k=>k+'='+encodeURIComponent(f[k]).replace(/'/g,'%27')).join('&');
     const response=await fetcher('/api/account/news'+(guest?'/public':topic?'/topic':'')+(q?'?'+q:''),{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?newsView(v,guest,topic,f)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   newsAwards:async({guest=false}={})=>{
    if(typeof guest!=='boolean')return uncertain();
    try{const response=await fetcher('/api/account/news-awards'+(guest?'/public':''),{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?awardView(v,guest)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   newsRanking:async({guest=false,kind='ranking',page=0}={})=>{
     if(typeof guest!=='boolean'||!['ranking','dignity','top',...noodleHalls].includes(kind)||!integer(page)||(['dignity','top'].includes(kind)&&page!==0)||(guest&&noodleHalls.includes(kind)))return uncertain();
     try{const response=await fetcher('/api/account/news-'+kind+(guest?'/public':'')+(page?'?page='+page:''),{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
      const v=await response.json();return response.status===200?rankingView(v,guest,kind,page)??uncertain():uncertain();
     }catch{return uncertain();}
    },
    lord:async({guest=false}={})=>{
    if(typeof guest!=='boolean')return uncertain();
    try{const response=await fetcher('/api/account/lord'+(guest?'/public':''),{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?lordView(v,guest)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   scenery:async({guest=false}={})=>{
    if(typeof guest!=='boolean')return uncertain();
    try{const response=await fetcher('/api/account/scenery'+(guest?'/public':''),{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?sceneryView(v,guest)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   board:async({page=0,rootNo=0,number=0}={})=>{
    try{const response=await fetcher('/api/account/board'+(number?'/article/'+rootNo+'/'+number:rootNo?'/thread/'+rootNo:'/page/'+page),{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();if(response.status===200)return boardView(v,{rootNo,number})??uncertain();
     return v?.code==='STREET_BOARD_ARTICLE_UNAVAILABLE'?{kind:'gone'}:uncertain();
    }catch{return uncertain();}
   },
   arena:async(view,number=0)=>{
    try{const response=await fetcher('/api/account/arena/'+view+'/'+number,{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();if(response.status===200)return arenaView(v,view,number)??uncertain();
     return v?.code==='ARENA_GONE'?{kind:'gone'}:uncertain();
    }catch{return uncertain();}
   },
   guild:async(view,arg='0')=>{
    try{const response=await fetcher('/api/account/guild/'+view+'/'+arg,{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?guildView(v,view,arg)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   peerOffer:async offer=>{
    if(!plain(offer)||![offer.sellerId,offer.shelf,offer.itemId].every(integer))return uncertain();
    try{const response=await fetcher('/api/account/peer/'+offer.sellerId+'/'+offer.shelf+'/'+offer.itemId,{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();if(response.status===409&&exact(v,'code,ok')&&v.ok===false&&['PEER_GONE','PEER_STALE'].includes(v.code))return {kind:'denied',code:v.code};
     return response.status===200?peerOfferView(v,offer)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   buyFromPeer:({expectedRevision,purchase})=>request('peer/buy',{expectedRevision,purchase:{...purchase}}),
   guildEmblems:async()=>{
    try{const response=await fetcher('/api/account/guild/emblems',{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();
     return response.status===200&&exact(v,'code,emblems,ok')&&v.ok===true&&v.code==='GUILD_EMBLEMS'&&Array.isArray(v.emblems)&&
      v.emblems.every(e=>exact(e,'emblem,name')&&label(e.name)&&integer(e.emblem)&&e.emblem>=1&&e.emblem<=12)?{kind:'ok',emblems:v.emblems.map(e=>({...e}))}:uncertain();
    }catch{return uncertain();}
   },
   submitGuild:({expectedRevision,command})=>request('guild/command',{expectedRevision,command:structuredClone(command)}),
   submitArena:command=>request('arena/command',{command:structuredClone(command)}),
   submitBoard:command=>request('board/command',{command:structuredClone(command)}),
   mail:async()=>{
    try{const response=await fetcher('/api/account/mail',{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?mailView(v)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   submitMail:command=>request('mail/command',{command:structuredClone(command)}),
   church:async()=>{
    try{const response=await fetcher('/api/account/house/public',{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?churchView(v)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   house:async()=>{
    try{const response=await fetcher('/api/account/house',{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?houseView(v)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   submitHouse:({expectedRevision,command})=>request('house/command',{expectedRevision,command:structuredClone(command)}),
   dwarf:async()=>{
    try{const response=await fetcher('/api/account/dwarf',{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?dwarfView(v)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   submitDwarf:({expectedRevision,command})=>request('dwarf/command',{expectedRevision,command:structuredClone(command)}),
   dock:async()=>{
    try{const response=await fetcher('/api/account/dock',{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?dockView(v)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   tradeHouse:async({guest=false}={})=>{
    try{const response=await fetcher('/api/account/tradehouse'+(guest?'/public':''),{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?tradeHouseView(v)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   changeDock:({expectedRevision,command})=>request('dock/command',{expectedRevision,command:structuredClone(command)}),
   changeArmy:({expectedRevision,command})=>request('army/personnel',{expectedRevision,command:{...command}}),
   changeConflict:({expectedRevision,command})=>request('army/conflict',{expectedRevision,command:{...command}}),
   govern:({expectedRevision,command})=>request('lord/command',{expectedRevision,command:{...command}}),
   lordOffice:async()=>{
    try{const response=await fetcher('/api/account/lord/office',{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?lordOfficeView(v)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   army:async()=>{
    try{const response=await fetcher('/api/account/army',{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?armyView(v)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   requestBoard:async({form=false}={})=>{
    try{const response=await fetcher('/api/account/request-board'+(form?'/new':''),{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?requestBoardView(v,form?'new':'list')??uncertain():uncertain();
    }catch{return uncertain();}
   },
   submitRequest:({expectedRevision,command})=>request('request-board/mutate',{expectedRevision,command:{...command}}),
   palace:async()=>{
    try{const response=await fetcher('/api/account/palace',{method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error'});
     const v=await response.json();return response.status===200?palaceView(v)??uncertain():uncertain();
    }catch{return uncertain();}
   },
   status:()=>request('status'),
   commerce:()=>request('commerce'),
   wisForm:()=>request('wis/form'),
   wisMenu:async({expectedRevision,shopId}={})=>{
    if(!integer(expectedRevision)||!integer(shopId)||shopId<100)return uncertain();
    const result=await request('wis/menu',{expectedRevision});
    return result.kind==='ok'&&result.details.shopId!==shopId?uncertain():result;
   },
   wisSend:({expectedRevision,recipientId,message})=>request('wis/send',{expectedRevision,command:{kind:'send-wis',recipientId,message}}),
   login:({ownerName,password})=>request('login',{ownerName,password}),
   register:({expectedRevision,ownerName,shopName,icon,password,confirmation})=>
     request('register',{expectedRevision,ownerName,shopName,icon,password,confirmation}),
   changePassword:({expectedRevision,password,confirmation})=>request('password',{expectedRevision,password,confirmation}),
   buy:({expectedRevision,itemId,requestedCount,marketShelf,expectedPrice})=>
     request('buy',{expectedRevision,itemId,requestedCount,marketShelf,expectedPrice}),
   gift:({expectedRevision,itemId,useId,requestedCount})=>request('gift',{expectedRevision,itemId,useId,requestedCount}),
   use:({expectedRevision,itemId,useId,requestedCount,targetShopId,message,select})=>request('use',{expectedRevision,itemId,useId,requestedCount,...(select===undefined?{}:{select}),...(targetShopId===undefined?{}:{targetShopId}),...(message===undefined?{}:{message})}),
   discard:({expectedRevision,itemId,count})=>request('discard',{expectedRevision,itemId,count}),
   showcase:({expectedRevision,shelf,itemId,per,priceOverride})=>request('showcase',{expectedRevision,shelf,itemId,per,priceOverride}),
   sweep:({expectedRevision,requestedHours})=>request('sweep',{expectedRevision,requestedHours}),
   profile:({expectedRevision,mode,value})=>request('profile',{expectedRevision,mode,value}),
   completePalace:({expectedRevision})=>request('palace/mission',{expectedRevision}),
   logout:()=>request('logout',{})
 });
}
