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
const success=(path,v)=>{
 if(path==='sweep')return sweepReceipt(v);
 if(path==='status')return exact(v,'ok,revision')&&integer(v.revision)?{kind:'ok',revision:v.revision}:uncertain();
 if(path==='commerce'){
   const s=v.shop;
   return v.code==='OWNER_COMMERCE'&&integer(v.revision)&&plain(s)&&integer(s.id)&&s.id>=100&&
     typeof s.shopName==='string'&&typeof s.ownerName==='string'&&Number.isSafeInteger(s.money)&&integer(s.time)&&plain(v.ownerClock)&&v.ownerClock.source==='r4-frozen-owner-clock.v1'&&Number.isSafeInteger(v.ownerClock.remainingSeconds)&&integer(v.ownerClock.displaySeconds)&&typeof v.ownerClock.label==='string'?
     {kind:'ok',revision:v.revision,shop:{id:s.id,shopName:s.shopName,ownerName:s.ownerName,money:s.money,time:s.time},ownerClock:{source:v.ownerClock.source,remainingSeconds:v.ownerClock.remainingSeconds,displaySeconds:v.ownerClock.displaySeconds,label:v.ownerClock.label},...(Object.hasOwn(v,'sweep')?{sweep:sweepView(v.sweep)}:{})}:uncertain();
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
     if(res.status===200&&v?.ok===true)return success(path,v);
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
   sweep:({expectedRevision,requestedHours})=>request('sweep',{expectedRevision,requestedHours}),
   logout:()=>request('logout',{})
 });
}
