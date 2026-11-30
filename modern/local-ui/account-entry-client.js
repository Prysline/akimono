// F37: exact D80 desktop loopback account HTTP boundary.
// No legacy state API, client identity, credentials persistence or retry.
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>plain(v)&&Object.keys(v).sort().join(',')===keys;
const uncertain=()=>({kind:'unknown'});
const success=(path,v)=>{
 if(path==='status')return exact(v,'ok,revision')&&integer(v.revision)?{kind:'ok',revision:v.revision}:uncertain();
 if(path==='commerce'){
   const s=v.shop;
   return v.code==='OWNER_COMMERCE'&&integer(v.revision)&&plain(s)&&integer(s.id)&&s.id>=100&&
     typeof s.shopName==='string'&&typeof s.ownerName==='string'&&Number.isSafeInteger(s.money)&&integer(s.time)&&plain(v.ownerClock)&&v.ownerClock.source==='r4-frozen-owner-clock.v1'&&Number.isSafeInteger(v.ownerClock.remainingSeconds)&&integer(v.ownerClock.displaySeconds)&&typeof v.ownerClock.label==='string'?
     {kind:'ok',revision:v.revision,shop:{id:s.id,shopName:s.shopName,ownerName:s.ownerName,money:s.money,time:s.time},ownerClock:{source:v.ownerClock.source,remainingSeconds:v.ownerClock.remainingSeconds,displaySeconds:v.ownerClock.displaySeconds,label:v.ownerClock.label}}:uncertain();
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
   logout:()=>request('logout',{})
 });
}
