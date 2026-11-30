// F37: exact D80 desktop loopback account HTTP boundary.
// No legacy state API, client identity, credentials persistence or retry.
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>plain(v)&&Object.keys(v).sort().join(',')===keys;
const uncertain=()=>({kind:'unknown'});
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
function marketView(rows){
 if(!Array.isArray(rows)||rows.some(o=>!plain(o)||!itemId(o.itemId)||!label(o.name)||
    !(o.price===null||integer(o.price))||!integer(o.marketStock)||!integer(o.owned)||
    !(o.shelf===null||integer(o.shelf)&&o.shelf<=79)||typeof o.canBuy!=='boolean'))return null;
 return rows.map(o=>({itemId:o.itemId,name:o.name,price:o.price,marketStock:o.marketStock,owned:o.owned,
   shelf:o.shelf,canBuy:o.canBuy,reason:label(o.reason)?o.reason:null,
   form:plain(o.form)&&typeof o.form.available==='boolean'&&Array.isArray(o.form.options)&&
    o.form.options.every(p=>plain(p)&&integer(p.count)&&p.count>0&&label(p.label))?
    {available:o.form.available,reason:label(o.form.reason)?o.form.reason:null,options:o.form.options.map(p=>({count:p.count,label:p.label}))}:null}));
}
function useView(rows){
 if(!Array.isArray(rows)||rows.some(o=>!plain(o)||!itemId(o.itemId)||!integer(o.useId)||!label(o.itemName)||
    !label(o.useName)||!integer(o.owned)||!integer(o.maxUseCount)||!integer(o.moneyPerUse)||
    !integer(o.timePerUseSeconds)||typeof o.canUse!=='boolean'||typeof o.singleUseOnly!=='boolean'))return null;
 return rows.map(o=>({itemId:o.itemId,useId:o.useId,itemName:o.itemName,useName:o.useName,owned:o.owned,
   maxUseCount:o.maxUseCount,moneyPerUse:o.moneyPerUse,timePerUseSeconds:o.timePerUseSeconds,
   canUse:o.canUse,singleUseOnly:o.singleUseOnly,reason:label(o.reason)?o.reason:null}));
}
function commerceReceipt(path,v,payload){
 const d=v.details;
 if(!exact(v,'code,details,ok,revision')||v.code!=='COMMITTED'||!integer(v.revision)||!plain(d)||
    !integer(d.shopId)||d.shopId<100||d.itemId!==payload.itemId)return uncertain();
 const fields=path==='buy'?['purchasedCount','unitPrice','totalPaid','tax','timeConsumedSeconds']:
   ['effectiveCount','moneySpent','timeSpentSeconds'];
 if(fields.some(k=>!integer(d[k]))||d[fields[0]]<1||
    (path==='buy'?d.unitPrice!==payload.expectedPrice:d.useId!==payload.useId))return uncertain();
 return {kind:'ok',revision:v.revision,details:{shopId:d.shopId,itemId:d.itemId,
   ...(path==='buy'?{}:{useId:d.useId}),...Object.fromEntries(fields.map(k=>[k,d[k]]))}};
}
const success=(path,v,payload)=>{
 if(['buy','gift','use'].includes(path))return commerceReceipt(path,v,payload);
 if(path==='sweep')return sweepReceipt(v);
 if(path==='status')return exact(v,'ok,revision')&&integer(v.revision)?{kind:'ok',revision:v.revision}:uncertain();
 if(path==='commerce'){
   const s=v.shop;
   return v.code==='OWNER_COMMERCE'&&integer(v.revision)&&plain(s)&&integer(s.id)&&s.id>=100&&
     typeof s.shopName==='string'&&typeof s.ownerName==='string'&&Number.isSafeInteger(s.money)&&integer(s.time)?
     {kind:'ok',revision:v.revision,shop:{id:s.id,shopName:s.shopName,ownerName:s.ownerName,money:s.money,time:s.time},...(Object.hasOwn(v,'sweep')?{sweep:sweepView(v.sweep)}:{}),...(Object.hasOwn(v,'marketOffers')?{marketOffers:marketView(v.marketOffers)}:{}),...(Object.hasOwn(v,'useOffers')?{useOffers:useView(v.useOffers)}:{})}:uncertain();
 }
 if(path==='logout')return exact(v,'code,ok')&&v.code==='OWNER_LOGOUT'?{kind:'ok'}:uncertain();
 return exact(v,'code,ok,revision')&&v.code===(path==='login'?'OWNER_LOGIN':'COMMITTED')&&integer(v.revision)?
   {kind:'ok',revision:v.revision}:uncertain();
};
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
   sweep:({expectedRevision,requestedHours})=>request('sweep',{expectedRevision,requestedHours}),
   logout:()=>request('logout',{})
 });
}
