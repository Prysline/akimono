/** B63: server-private local request.cgi observation plus play.cgi tax
 * header. D alone resolves the session, reads both files, obtains clock,
 * performs lock/stage/DataWrite/publication/recovery and controls availability.
 * No IO, session, standalone state, transaction or HTTP authority here.
 */
import {MAX_GOODS_ID,isGoodsCount,streetProfileOf} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {parseDsl} from './parse-dsl.mjs';
import {reviewRequestBoard} from './original-r4-request-board.mjs';
import {reviewRequestBoardViews,projectRequestBoardView} from './original-r4-request-board-views.mjs';
import {parseAccountRequestCommand,materializeAccountRequestEffect} from './b-account-request-effect.mjs';
import {projectAccountRequestHttpResult} from './b-account-request-http.mjs';
const reviews=new WeakMap(),plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=x=>Number.isSafeInteger(x)&&x>=0,pos=x=>nat(x)&&x>0,id=x=>nat(x)&&x>=100;
const text=x=>typeof x==='string',nonempty=x=>text(x)&&x.length>0;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const fail=m=>{throw new RangeError('Scoped account request: '+m)};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
/** Names, units, prices and flags of the 79 goods, as the original pages list them. */
export function compileOriginalItemNames({itemDsl,rebelDsl}){
 const sources={itemDsl,rebelDsl};
 const main=parseDsl(sources.itemDsl,'custom/inc-item-data.cgi'),rebel=parseDsl(sources.rebelDsl,'custom/inc-rebel-data.cgi');
 const field=(b,k)=>{const a=b?.fields[k]??[];if(a.length>1)fail('ambiguous ITEM '+k);return a[0]?.value;};
 const scale=field(main.blocks.find(b=>b.kind==='DEFINE'),'scale');
 const blocks=[...main.blocks,...rebel.blocks].filter(b=>b.kind==='ITEM');
 const flagMap=[['noshowcase','s'],['norequest','r'],['onlysend','o'],['notrash','t'],['human','h']];
 if(main.issues.length||rebel.issues.length||!nonempty(scale)||!isGoodsCount(blocks.length))fail('source catalog');
 const items=blocks.map((b,sort)=>{
  const n=Number(field(b,'no')),name=field(b,'name'),unit=field(b,'scale')??scale,raw=field(b,'price'),flags=(field(b,'flag')??'').split('|').filter(Boolean);
  if(!pos(n)||n>MAX_GOODS_ID||!nonempty(name)||!nonempty(unit)||!text(raw)||!/^\d+$/.test(raw)||!nat(Number(raw))||flags.some(f=>!flagMap.some(([k])=>k===f)))fail('source ITEM metadata');
  return Object.freeze({id:n,name,scale:unit,sort,price:Number(raw),flag:flagMap.filter(([k])=>flags.includes(k)).map(([,v])=>v).join('')});
 });
 if(new Set(items.map(i=>i.id)).size!==blocks.length)fail('source ITEM identities');
 return items;
}
export function reviewScopedAccountRequest(sources){
 const effect=reviewRequestBoard(sources),view=reviewRequestBoardViews(sources);
 for(const [k,sha] of Object.entries({compiler:'1da8cce1e76ad6159325a37faec68efaa82c7f69',write:'203f33b37511e838800a45b84183af98fcf46e4c'})){
  const s=sources[k];if(!text(s)||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
 }
 const items=compileOriginalItemNames(sources);
 const token=Object.freeze({committable:false});reviews.set(token,{effect,view,items:Object.freeze(items),terms:Object.freeze([streetProfileOf({itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb'},sources).currencyPrefix,'','円'])});return token;
}
function context({review,world,actor=null,guest=false,generation,observedAtSeconds,requestFile,playHeader}){
 const r=reviews.get(review);
 if(!r||world?.schema!=='akimono.memory-world.v2'||!nonempty(world.worldId)||!nonempty(world.streetId)||!nat(world.revision)||
    !nat(world.nowSeconds)||!pos(generation)||!nat(observedAtSeconds)||observedAtSeconds<world.nowSeconds||typeof guest!=='boolean'||
    !Array.isArray(world.shops)||world.shops.some(s=>!plain(s)||!id(s.id)||!nat(s.status))||new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('current committed local world');
 const shops=world.shops.filter(s=>s.status===1);
 const owner=guest?null:shops.find(s=>s.id===actor?.shopId&&s.name===actor?.ownerName);
 if(guest?actor!==null:(!owner||!nonempty(actor.ownerName)||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.revision!==world.revision))fail('owner scope');
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,generation,observedAtSeconds};
 if(requestFile==null||playHeader==null)return null;
 const check=(o,keys,sourceName)=>{
  if(!exact(o,[...Object.keys(scope),'sourceName',...keys])||Object.entries(scope).some(([k,v])=>o[k]!==v)||o.sourceName!==sourceName)fail('local observation scope');
 };
 check(requestFile,['file'],'request.cgi');check(playHeader,['taxRate'],'play.cgi');
 if(!nat(playHeader.taxRate)||playHeader.taxRate>40)fail('committed play header tax rate');
 const f=requestFile.file;
 if(exact(f,['status'])&&f.status==='unknown')return null;
 const absent=exact(f,['status'])&&f.status==='absent';
 if(!absent&&!(exact(f,['status','bytes','mtime'])&&f.status==='present'&&text(f.bytes)&&nat(f.mtime)))fail('request file evidence');
 return {r,world,shops,owner,scope,observedAtSeconds,requestFile,playHeader,f,bytes:absent?'':f.bytes};
}
export function projectScopedAccountRequestRead(input={}){
 const {guest=false,view='list',no=null}=input;
 if(!['list','detail','new'].includes(view)||(view==='detail'?!pos(no):no!==null))fail('view selection');
 if(guest&&view!=='list')return {ok:false,code:'OWNER_SESSION_DENIED'};
 const c=context(input);if(!c)return deny();
 const p=projectRequestBoardView({review:c.r.view,view,shops:c.shops,actorId:c.owner?.id??null,guest,requestBytes:c.bytes,
   nowSeconds:c.observedAtSeconds,townTaxRate:c.playHeader.taxRate,items:c.r.items,terms:c.r.terms,no});
 return {...projectAccountRequestHttpResult({ok:true,code:'REQUEST_BOARD_VIEW',revision:c.world.revision,shopId:c.owner?.id??null,requestBoard:p},{view,guest}),submissionAvailable:false};
}
export function materializeScopedAccountRequestEffect(input={}){
 const {expectedRevision}=parseAccountRequestCommand(input.body);
 if(input.guest===true||input.world?.revision!==expectedRevision)fail('owner command revision');
 const c=context(input);if(!c)return deny();
 if(!c.owner||!nat(c.owner.lastlogin))fail('committed owner login field');
 const e=materializeAccountRequestEffect({reviewed:c.r.effect,world:c.world,actorId:c.owner.id,requestFile:c.f,
   nowSeconds:c.observedAtSeconds,townTaxRate:c.playHeader.taxRate,body:input.body});
 // req-s always reaches DataWrite after successful WriteAuc; actual
 // CheckUserPass changes the actor lastlogin before it. Refusal throws
 // before either staged result is returned, so no persistent login change.
 const shops=e.shops.map(s=>s.id===c.owner.id?{...s,lastlogin:c.observedAtSeconds}:s);
 return {ok:true,code:'REQUEST_BOARD_SOURCE_EFFECT',committable:false,scope:{...c.scope,shopId:c.owner.id},
   expectedRequestFile:structuredClone(c.requestFile),expectedPlayHeader:structuredClone(c.playHeader),
   shops,requestWrite:{sourceName:'request.cgi',bytes:e.requestWrite.bytes},dataWrite:true,
   receipt:e.receipt,stages:['source-street-lock','source-data-read','source-check-user','source-request-read',...e.stages]};
}
