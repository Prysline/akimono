/** Narrow house HTTP boundary. D authenticates the request and owns all
 * state, file writes, source time, ACL, logs and publication. No retries.
 */
import {MAX_GOODS_ID,STANDARD_STREET_PROFILE} from './platform/street-rule-profiles.mjs';
import {parseAccountSharedHouseCommand} from './b-account-shared-house-effect.mjs';
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=n=>Number.isSafeInteger(n)&&n>=0,pos=n=>nat(n)&&n>0,str=x=>typeof x==='string';
const fail=()=>{throw new RangeError('Account house HTTP: invalid DTO')};
const fields=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x[k]]));
const unavailable=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
const bad=()=>({ok:false,code:'BAD_REQUEST'});
const status=x=>['プロポーズ','共用倉庫','一戸建て'].includes(x);
const couple=x=>Array.isArray(x)&&x.length===2&&x.every(str);
const item=n=>nat(n)&&n<=MAX_GOODS_ID;
function link(x){
 if(x===null)return null;
 if(!plain(x)||x.route!=='bride')fail();
 if(pos(x.no))return {route:'bride',no:x.no};
 if(x.form==='pro')return {route:'bride',form:'pro'};
 if(nat(x.form)&&x.form>=101&&x.form<=110&&pos(x.idx))return {route:'bride',form:x.form,idx:x.idx};
 if(x.form===undefined&&x.no===undefined&&x.idx===undefined)return {route:'bride'};
 fail();
}
function ranking(x,guest){
 if(!plain(x)||!pos(x.rank)||!pos(x.no)||!Number.isSafeInteger(x.point)||!status(x.status)||!couple(x.couple)||
    typeof x.owned!=='boolean'||!str(x.ageLabel)||!str(x.moneyBand)||!Array.isArray(x.storedItemIds)||
    x.storedItemIds.length>9||!x.storedItemIds.every(item)||(guest&&(x.owned||x.link!==null)))fail();
 return {...fields(x,['rank','no','point','status','couple','owned','ageLabel','moneyBand','storedItemIds']),link:link(x.link)};
}
function house(x){
 if(!plain(x)||!pos(x.no)||!status(x.status)||!couple(x.couple)||typeof x.member!=='boolean')fail();
 const out=fields(x,['no','status','couple','member']);
 if(!x.member)return out;
 if(Object.hasOwn(x,'money')){
   if(!nat(x.money)||!nat(x.moneyLimit)||!str(x.moneyLabel)||!str(x.moneyLimitLabel)||!Array.isArray(x.slots)||x.slots.length>9)fail();
   Object.assign(out,fields(x,['money','moneyLimit','moneyLabel','moneyLimitLabel']));
   out.slots=x.slots.map((s,i)=>{
     if(!plain(s)||s.slot!==i||!item(s.itemId)||!nat(s.count)||!str(s.name)||!str(s.scale)||!nat(s.limit))fail();
     return fields(s,['slot','itemId','count','name','scale','limit']);
   });
 }
 return out;
}
function form(x){
 if(!plain(x)||x.action!=='action.cgi'||x.route!=='bride'||!Array.isArray(x.fields))fail();
 const out={action:'action.cgi',route:'bride',fields:[]};
 for(const k of ['title','warning'])if(Object.hasOwn(x,k)){if(!str(x[k]))fail();out[k]=x[k]}
 for(const k of ['fee','feeEach','cost'])if(Object.hasOwn(x,k)){if(!nat(x[k]))fail();out[k]=x[k]}
 for(const k of ['blankMaximum','requiresMember'])if(Object.hasOwn(x,k)){if(typeof x[k]!=='boolean')fail();out[k]=x[k]}
 for(const f of x.fields){
   if(!plain(f)||!['hidden','text','select','submit'].includes(f.type))fail();
   if(f.type==='hidden'&&f.name==='id')continue;
   if(f.type==='select'){
     if(!['it','tg'].includes(f.name)||!Array.isArray(f.options)||
       (f.name==='it'?f.size!==1:f.size!==null))fail();
     out.fields.push({type:f.type,name:f.name,size:f.size,options:f.options.map(o=>{
       if(!plain(o)||!str(o.label)||(f.name==='tg'?!pos(o.value):!(o.value===-1||item(o.value))))fail();
       return {value:o.value,label:o.label};
     })});continue;
   }
   if(f.type==='hidden'){
     if(!['mode','idx','place','no','d'].includes(f.name)||!str(f.value)||f.size!==null)fail();
   }else if(f.type==='text'){
     if(f.name!=='num'||f.value!==null||f.size!==5)fail();
   }else if(f.name!==null||!str(f.value)||f.size!==null)fail();
   out.fields.push(fields(f,['type','name','value','size']));
 }
 return out;
}
export function projectAccountHouseHttpResult(result,{view='church',guest=false}={}){
 if(!plain(result)||result.ok!==true||result.code!=='SHARED_HOUSE_VIEW'||!nat(result.revision)||
    (guest?result.shopId!==null:!pos(result.shopId))||!['church','town','detail','propose','construct'].includes(view)||
    (guest&&view!=='church'))fail();
 const p=result.sharedHouse;
 if(!plain(p)||p.view!==view||!(p.reason===null||str(p.reason))||!Array.isArray(p.messages)||!p.messages.every(str)||
   !Array.isArray(p.rows)||!Array.isArray(p.links)||!Array.isArray(p.forms)||(guest&&(p.links.length||p.forms.length)))fail();
 const out={view,reason:p.reason,messages:[...p.messages],rows:[],links:[],forms:[]};
 if(view==='church'){
   out.rows=p.rows.map(r=>ranking(r,guest));out.links=p.links.map(link);
 }else if(p.rows.length||p.links.length)fail();
 if(view==='detail'&&Object.hasOwn(p,'house'))out.house=house(p.house);
 // Original raw DivCheck can display to a nonmember. A normal account
 // endpoint must never expose it as an authorized member command.
 if(view==='detail'&&p.forms.length&&!out.house?.member)fail();
 if(view!=='detail'&&view!=='propose'&&view!=='construct'&&p.forms.length)fail();
 out.forms=p.forms.map(form);
 if(view==='town'){
   if(![1,2,3].includes(p.road)||![1,2].includes(p.tree)||!Array.isArray(p.tiles)||p.tiles.length!==16||!Array.isArray(p.characters))fail();
   out.road=p.road;out.tree=p.tree;
   out.tiles=p.tiles.map((t,i)=>{
     if(!plain(t)||t.position!==i||![0,100,101,102,103,104,105,106,107,108,109,110].includes(t.code)||
       !(t.label===null||str(t.label))||typeof t.asset!=='string'||!/^map\/(?:tree[12]|house1d|house2[0a]|housez)\.png$/.test(t.asset))fail();
     return {...fields(t,['position','code','label','asset']),link:link(t.link)};
   });
   out.characters=p.characters.map(c=>{
     if(!plain(c)||!nat(c.slot)||c.slot>5||!str(c.id)||!/^[abcd][12]$/.test(c.id)||!str(c.message))fail();
     return fields(c,['slot','id','message']);
   });
 }
 return {ok:true,code:'SHARED_HOUSE_VIEW',revision:result.revision,shopId:result.shopId,sharedHouse:out};
}
export async function dispatchAccountSharedHouseHttp({method,path,publisher,request,body}){
 const detail=typeof path==='string'?/^\/house\/(detail|divorce)\/([1-9][0-9]*)$/.exec(path):null;
 const construct=typeof path==='string'?/^\/house\/construct\/([1-9][0-9]*)\/(10[1-9]|110)$/.exec(path):null;
 if(!['/house','/house/public','/house/town','/house/propose','/house/mutate'].includes(path)&&!detail&&!construct)return null;
 if(path==='/house/mutate'){
   if(method!=='POST'||typeof publisher?.mutateOwnerSharedHouse!=='function')return unavailable();
   let decoded;try{decoded=parseAccountSharedHouseCommand(body,publisher.goodsCount??STANDARD_STREET_PROFILE.itemCount)}catch{return bad()}
   const r=await publisher.mutateOwnerSharedHouse({request,body:decoded});
   return r?.ok===false?{ok:false,code:r.code}:projectAccountHouseHttpResult(r);
 }
 if(method!=='GET'||typeof publisher?.readSharedHouse!=='function')return unavailable();
 const guest=path==='/house/public',view=detail?'detail':construct?'construct':path==='/house/town'?'town':path==='/house/propose'?'propose':'church';
 const no=detail?Number(detail[2]):construct?Number(construct[1]):null,place=construct?Number(construct[2]):null,divorce=detail?.[1]==='divorce';
 if((detail||construct)&&!pos(no))return bad();
 if(guest&&request?.token!==null)return {ok:false,code:'OWNER_SESSION_DENIED'};
 const r=await publisher.readSharedHouse({request,guest,view,no,place,divorce});
 return r?.ok===false?{ok:false,code:r.code}:projectAccountHouseHttpResult(r,{view,guest});
}
