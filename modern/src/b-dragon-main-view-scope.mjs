/** B77: original slime info/rd AFTER its one request dispatch, distinct from
 * slime-l. D/E supply request correlation, admission and observed completion
 * of the existing source action; this adapter cannot attest or perform IO.
 */
import {createHash} from 'node:crypto';
import {reviewDragonDispatchSources,projectDragonDispatch} from './original-r4-dragon-dispatch.mjs';
import {reviewDragonPublicView,projectDragonPublicView} from './original-r4-dragon-public-view.mjs';
import {reviewDragonNews,projectDragonNews} from './original-r4-dragon-news.mjs';
const reviews=new WeakMap();
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const nat=x=>Number.isSafeInteger(x)&&x>=0,pos=x=>nat(x)&&x>0,id=x=>nat(x)&&x>=100;
const text=x=>typeof x==='string',nonempty=x=>text(x)&&x.length>0;
const version=x=>nat(x)||nonempty(x);
const town=x=>nonempty(x)&&/^[A-Za-z][A-Za-z0-9_]*$/.test(x)&&!['constructor','prototype'].includes(x);
const fail=m=>{throw new RangeError('Scoped dragon main view: '+m)};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export function reviewScopedDragonMainView(s){
 for(const [k,sha] of Object.entries({auth:'e7a8add7b0291901e71fe797783b664dff1568a0',writer:'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee',training:'e1b7319efb20ff56b5a2a04783906ca3b649bf2e',raceHandler:'4085a0743b1a8e59d2d1eb0da62ca5af222f9f75'})){
  const v=s?.[k];if(!text(v)||createHash('sha1').update('blob '+Buffer.byteLength(v)+'\0').update(v).digest('hex')!==sha)fail('source drift '+k);
 }
 const token=Object.freeze({committable:false});
 reviews.set(token,{dispatch:reviewDragonDispatchSources(s),view:reviewDragonPublicView(s),news:reviewDragonNews(s)});
 return token;
}
function observation(f){
 if(exact(f,['status'])&&['absent','unknown'].includes(f.status))return;
 if(!exact(f,['status','bytes','mtime'])||f.status!=='present'||!text(f.bytes)||!nat(f.mtime))fail('common file evidence');
}
function clock(f){
 if(f.status==='absent')return null;
 const m=/^@DRTIME=\((0|[1-9]\d*),(0|[1-9]\d*),(0|[1-9]\d*)\);\n1;\n$/.exec(f.bytes);
 if(!m||m[0]!==f.bytes||!m.slice(1).map(Number).every(nat))fail('canonical dr-last required');
 return m.slice(1).map(Number);
}
function menu(guest){
 return [['info',0,'あきスポ'],['rd',0,'登竜レース'],['rd',1,'重賞レース'],...(guest?[]:[['ranch',0,'牧場'],['stable',0,'厩舎'],['jock',0,'騎手']])].map(([mode,code,label])=>({route:'slime',mode,code,label}));
}
export function projectScopedDragonMainView({review,world,admission,generation,observedAtSeconds,requestId,commonScope,common,completion,mode='info',mobile=false,page=0,code=0}={}){
 const r=reviews.get(review);
 if(!r||world?.schema!=='akimono.memory-world.v2'||!nonempty(world.worldId)||!nonempty(world.streetId)||
    !nat(world.revision)||!nat(world.nowSeconds)||!pos(generation)||!nat(observedAtSeconds)||observedAtSeconds<world.nowSeconds||
    !nonempty(requestId)||!Array.isArray(world.shops)||world.shops.some(s=>!plain(s)||!id(s.id)||!nat(s.status))||
    new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('current committed world/request');
 if(mode===''||mode==='0')mode='info'; // Perl ||="info" default.
 if(!['info','rd'].includes(mode)||typeof mobile!=='boolean'||!Number.isSafeInteger(page)||![0,1].includes(code)||(mode==='info'&&code!==0))fail('reviewed main mode');
 const active=world.shops.filter(s=>s.status===1);
 const actorKeys=['worldId','streetId','revision','kind'];
 if(!admission||admission.worldId!==world.worldId||admission.streetId!==world.streetId||admission.revision!==world.revision||
    !(admission.kind==='guest'?exact(admission,actorKeys):admission.kind==='player'&&exact(admission,[...actorKeys,'shopId','ownerName'])&&nonempty(admission.ownerName)&&active.some(s=>s.id===admission.shopId&&s.name===admission.ownerName)))return {ok:false,code:'OWNER_SESSION_DENIED'};
 if(!exact(commonScope,['namespace','version','sourceStreetCode'])||!nonempty(commonScope.namespace)||!version(commonScope.version)||!town(commonScope.sourceStreetCode))fail('trusted common scope');
 if(common==null||completion==null)return deny();
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,generation,observedAtSeconds,requestId,...commonScope};
 const matches=x=>Object.entries(scope).every(([k,v])=>x[k]===v);
 if(!exact(common,[...Object.keys(scope),'files'])||!matches(common))fail('common version or request scope mismatch');
 if(!exact(completion,[...Object.keys(scope),'beforeVersion','beforeClock','dispatch','raceCode','outcome'])||!matches(completion)||!version(completion.beforeVersion))fail('dispatch completion scope mismatch');
 if(completion.outcome!=='completed')return deny();
 const required=mode==='info'?['dr-last','dra-log0','dra-log1']:['dr-last','dra-rd'+code,'dra-rlog'+code];
 if(!exact(common.files,required))fail('exact common file observation');
 for(const f of Object.values(common.files))observation(f);
 observation(completion.beforeClock);
 if(Object.values(common.files).some(f=>f.status==='unknown')||completion.beforeClock.status==='unknown'||common.files['dr-last'].status!=='present')return deny();
 const before=clock(completion.beforeClock),after=clock(common.files['dr-last']);
 const d=projectDragonDispatch({review:r.dispatch,now:observedAtSeconds,drTime:before});
 if(d.dispatch!==completion.dispatch||d.raceCode!==completion.raceCode)return deny();
 // Conservative same-request/version and source-clock check, not a receipt,
 // proof of actual publication, or a replacement for the D/E completion gate.
 if(d.dispatch==='none'){
  if(completion.beforeVersion!==scope.version||!same(before,after))return deny();
 }else{
  if(completion.beforeVersion===scope.version)return deny();
  const daily=projectDragonDispatch({review:r.dispatch,now:observedAtSeconds,drTime:null}).clock;
  if(d.dispatch==='initialize'&&!same(after,d.clock))return deny();
  if(d.dispatch==='training'&&!same(after,[daily[0],before[1],before[2]]))return deny();
  if(d.dispatch==='race'){
   const i=d.raceCode+1;
   if(after.some((v,k)=>k!==i&&v!==before[k])||![before[i]+7200,before[i]+28800,before[i]+21600,before[i]+172800,daily[i]].includes(after[i]))return deny();
  }
 }
 const bytes=k=>common.files[k].status==='present'?common.files[k].bytes:null;
 const view=mode==='info'?projectDragonNews({reviewed:r.news,log0:bytes('dra-log0'),log1:bytes('dra-log1'),mobile,page}):
    projectDragonPublicView({review:r.view,mode:'status',now:observedAtSeconds,street:scope.sourceStreetCode,activeShopIds:active.map(s=>s.id),
      files:{race:bytes('dra-rd'+code),commentary:bytes('dra-rlog'+code)},mobile,page,code,drTime:after});
 // D must authenticate and establish completion before calling. A remaining
 // overdue clock is not another dispatch in this original request.
 return {ok:true,code:'DRAGON_MAIN_SOURCE_VIEW',scope,mode,view,menu:menu(admission.kind==='guest'),
    committable:false,worldStateWritten:false,requiresServerProjection:true,sourceTextIsTrustedHtml:false,
    dispatch:d.dispatch,dispatchRaceCode:d.raceCode,stages:['completed-source-dispatch','main-menu','view','render']};
}
