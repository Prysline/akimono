/** Request board HTTP bridge. Called after the existing account HTTP guards.
 * D owns authenticated actor, clock, committed world, publication and replay.
 * No handler may turn the raw source CGI form's hidden actor into authority.
 */
import {MAX_GOODS_ID,STANDARD_STREET_PROFILE} from './platform/street-rule-profiles.mjs';
import {parseAccountRequestCommand} from './b-account-request-effect.mjs';
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=n=>Number.isSafeInteger(n)&&n>=0,pos=n=>nat(n)&&n>0;
const str=x=>typeof x==='string';
const fail=()=>{throw new RangeError('Account request HTTP: invalid DTO')};
const unavailable=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
const bad=()=>({ok:false,code:'BAD_REQUEST'});
const fields=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x[k]]));
function side(x){
 if(!plain(x)||!['money','item'].includes(x.kind)||!pos(x.count)||
    !str(x.name)||!str(x.amountLabel))fail();
 if(x.kind==='money'){
   if(x.id!==-1||x.listPrice!==null||x.listPriceLabel!==null)fail();
   return fields(x,['kind','id','count','name','amountLabel','listPrice','listPriceLabel']);
 }
 if(!pos(x.id)||x.id>MAX_GOODS_ID||!str(x.scale)||!nat(x.listPrice)||!str(x.listPriceLabel))fail();
 return fields(x,['kind','id','count','name','scale','amountLabel','listPrice','listPriceLabel']);
}
function row(x,guest){
 if(!plain(x)||!pos(x.no)||!pos(x.ownerId)||!str(x.ownerName)||
    typeof x.owned!=='boolean'||typeof x.fulfilled!=='boolean'||
    !(x.fulfillerId===null||pos(x.fulfillerId))||!nat(x.expiresAt)||
    !nat(x.remainingSeconds)||!str(x.remainingLabel))fail();
 const r={...fields(x,['no','ownerId','ownerName','owned','fulfilled','fulfillerId','expiresAt','remainingSeconds','remainingLabel']),
   requested:side(x.requested),reward:side(x.reward)};
 if(guest&&x.owned)fail();
 if(Object.hasOwn(x,'link')){
   const l=x.link;
   if(l===null)r.link=null;
   else if(guest||!plain(l))fail();
   else if(l.route==='req-l'&&l.no===x.no)r.link={route:l.route,no:l.no};
   else if(l.route==='req-s'&&l.mode==='thank'&&l.idx===x.no&&x.owned)r.link={route:l.route,mode:'thank',idx:l.idx};
   else fail();
 }
 return r;
}
function form(x){
 if(!plain(x)||x.action!=='action.cgi'||!['req-f','req-s'].includes(x.route)||!Array.isArray(x.fields))fail();
 const out={action:x.action,route:x.route,fields:[]};
 if(Object.hasOwn(x,'title')){if(!str(x.title))fail();out.title=x.title}
 for(const f of x.fields){
   if(!plain(f)||!['hidden','text','checkbox','select','submit'].includes(f.type))fail();
   // A source form includes its actor ID. It must never become a public
   // command argument; D resolves it from the existing owner session.
   if(f.type==='hidden'&&f.name==='id')continue;
   if(f.type==='select'){
     if(!['it','prn'].includes(f.name)||f.size!==1||!Array.isArray(f.options))fail();
     out.fields.push({type:f.type,name:f.name,size:f.size,options:f.options.map(o=>{
       if(!plain(o)||!pos(o.value)||o.value>MAX_GOODS_ID||!str(o.label))fail();
       return {value:o.value,label:o.label};
     })});continue;
   }
   if(f.type==='hidden'){
     if(!['key','mode','idx','it','prn'].includes(f.name)||!str(f.value)||f.size!==null)fail();
   }else if(f.type==='text'){
     if(!['num','pr'].includes(f.name)||f.value!==null||f.size!==7)fail();
   }else if(f.type==='checkbox'){
     if(f.name!=='unit'||f.value!==null||f.size!==null)fail();
   }else if(f.name!==null||!str(f.value)||f.size!==null)fail();
   out.fields.push(fields(f,['type','name','value','size']));
 }
 return out;
}
export function projectAccountRequestHttpResult(result,{view='list',guest=false}={}){
 if(!plain(result)||result.ok!==true||result.code!=='REQUEST_BOARD_VIEW'||!nat(result.revision)||
    (guest?result.shopId!==null:!pos(result.shopId))||!['list','detail','new'].includes(view)||(guest&&view!=='list'))fail();
 const p=result.requestBoard;
 if(!plain(p)||p.view!==view||!(p.reason===null||str(p.reason))||!str(p.heading)||
    !Array.isArray(p.headers)||!p.headers.every(str)||!Array.isArray(p.messages)||!p.messages.every(str)||
    !Array.isArray(p.rows)||!Array.isArray(p.forms)||(guest&&p.forms.length))fail();
 const projected={view,reason:p.reason,heading:p.heading,headers:[...p.headers],messages:[...p.messages],
   rows:p.rows.map(r=>row(r,guest)),forms:p.forms.map(form)};
 if(Object.hasOwn(p,'conditions')){
   const c=p.conditions;
   if(view!=='new'||!plain(c)||c.capacity!==1||c.limitSeconds!==172800||!str(c.limitLabel)||
      !nat(c.taxRate)||c.taxRate>40||!str(c.currencyUnit))fail();
   projected.conditions=fields(c,['capacity','limitSeconds','limitLabel','taxRate','currencyUnit']);
 }
 return {ok:true,code:'REQUEST_BOARD_VIEW',revision:result.revision,shopId:result.shopId,requestBoard:projected};
}
export async function dispatchAccountRequestHttp({method,path,publisher,request,body}){
 const detail=typeof path==='string'?/^\/request-board\/detail\/([1-9][0-9]*)$/.exec(path):null;
 if(!['/request-board','/request-board/public','/request-board/new','/request-board/mutate'].includes(path)&&!detail)return null;
 if(path==='/request-board/mutate'){
   if(method!=='POST'||typeof publisher?.mutateOwnerRequestBoard!=='function')return unavailable();
   let decoded;try{decoded=parseAccountRequestCommand(body,publisher.goodsCount??STANDARD_STREET_PROFILE.itemCount)}catch{return bad()}
   const r=await publisher.mutateOwnerRequestBoard({request,body:decoded});
   return r?.ok===false?{ok:false,code:r.code}:projectAccountRequestHttpResult(r);
 }
 if(method!=='GET'||typeof publisher?.readRequestBoard!=='function')return unavailable();
 const guest=path==='/request-board/public',view=detail?'detail':path==='/request-board/new'?'new':'list';
 const no=detail?Number(detail[1]):null;
 if(detail&&!pos(no))return bad();
 if(guest&&request?.token!==null)return {ok:false,code:'OWNER_SESSION_DENIED'};
 const r=await publisher.readRequestBoard({request,guest,view,no});
 return r?.ok===false?{ok:false,code:r.code}:projectAccountRequestHttpResult(r,{view,guest});
}
