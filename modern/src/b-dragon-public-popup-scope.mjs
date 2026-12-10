/** B76: original slime-l read-only public popup, after trusted guest-allowed
 * admission. No dispatch/init, IO, authentication, clock or publication authority.
 * Scope is supplied exclusively by D/E, never assembled from HTTP body fields.
 */
import {createHash} from 'node:crypto';
import {reviewDragonPublicView,projectDragonPublicView} from './original-r4-dragon-public-view.mjs';
const reviews=new WeakMap();
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const nat=x=>Number.isSafeInteger(x)&&x>=0,pos=x=>nat(x)&&x>0,id=x=>nat(x)&&x>=100;
const text=x=>typeof x==='string',nonempty=x=>text(x)&&x.length>0;
const town=x=>nonempty(x)&&/^[A-Za-z][A-Za-z0-9_]*$/.test(x)&&!['constructor','prototype'].includes(x);
const fail=m=>{throw new RangeError('Scoped dragon public popup: '+m)};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
const modes=Object.freeze({sche:'dr-last',dra:'dra-dr',pr:'dra-pr',rc:'dra-rc',st:'dra-st',jk:'dra-jk'});
export function reviewScopedDragonPublicPopup(s){
 for(const [k,sha] of Object.entries({auth:'e7a8add7b0291901e71fe797783b664dff1568a0',writer:'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee'})){
  const v=s?.[k];if(!text(v)||createHash('sha1').update('blob '+Buffer.byteLength(v)+'\0').update(v).digest('hex')!==sha)fail('source drift '+k);
 }
 const r=reviewDragonPublicView(s);
 const token=Object.freeze({committable:false});reviews.set(token,r);return token;
}
function observation(f){
 if(exact(f,['status'])&&['absent','unknown'].includes(f.status))return;
 if(!exact(f,['status','bytes','mtime'])||f.status!=='present'||!text(f.bytes)||!nat(f.mtime))fail('common file evidence');
}
function parseClock(f){
 if(f.status==='absent')return null;
 const m=/^@DRTIME=\((0|[1-9]\d*),(0|[1-9]\d*),(0|[1-9]\d*)\);\n1;\n$/.exec(f.bytes);
 if(!m||m[0]!==f.bytes||!m.slice(1).map(Number).every(nat))fail('canonical dr-last required');
 return m.slice(1).map(Number);
}
export function projectScopedDragonPublicPopup({review,world,admission,generation,observedAtSeconds,commonScope,common,mode,mobile=false,page=0,code=0}={}){
 const r=reviews.get(review);
 if(!r||world?.schema!=='akimono.memory-world.v2'||!nonempty(world.worldId)||!nonempty(world.streetId)||
    !nat(world.revision)||!nat(world.nowSeconds)||!pos(generation)||!nat(observedAtSeconds)||observedAtSeconds<world.nowSeconds||
    !Array.isArray(world.shops)||world.shops.some(s=>!plain(s)||!id(s.id)||!nat(s.status))||
    new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('current committed world');
 if(!(Object.hasOwn(modes,mode)||mode==='rd')||typeof mobile!=='boolean'||!Number.isSafeInteger(page)||![0,1].includes(code)||(mode!=='rd'&&code!==0))fail('reviewed popup mode');
 const active=world.shops.filter(s=>s.status===1);
 const actorKeys=['worldId','streetId','revision','kind'];
 if(!admission||admission.worldId!==world.worldId||admission.streetId!==world.streetId||admission.revision!==world.revision||
    !(admission.kind==='guest'?exact(admission,actorKeys):admission.kind==='player'&&exact(admission,[...actorKeys,'shopId','ownerName'])&&nonempty(admission.ownerName)&&active.some(s=>s.id===admission.shopId&&s.name===admission.ownerName)))return {ok:false,code:'OWNER_SESSION_DENIED'};
 if(!exact(commonScope,['namespace','version','sourceStreetCode'])||!nonempty(commonScope.namespace)||
    !(nat(commonScope.version)||nonempty(commonScope.version))||!town(commonScope.sourceStreetCode))fail('trusted common scope');
 if(common==null)return deny();
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,generation,observedAtSeconds,namespace:commonScope.namespace,version:commonScope.version,sourceStreetCode:commonScope.sourceStreetCode};
 const names=mode==='rc'?['townNames']:[];
 if(!exact(common,[...Object.keys(scope),'files',...names])||Object.entries(scope).some(([k,v])=>common[k]!==v))fail('common version or street mismatch');
 const required=mode==='rd'?['dra-rd'+code,'dra-dr']:[modes[mode]];
 if(!exact(common.files,required))fail('exact common file observation');
 for(const f of Object.values(common.files))observation(f);
 if(Object.values(common.files).some(f=>f.status==='unknown'))return deny();
 if(mode==='rc'&&(!plain(common.townNames)||!exact(common.townNames,Object.keys(common.townNames))||
    !Object.entries(common.townNames).every(([k,v])=>town(k)&&text(v))))fail('trusted town names');
 const bytes=k=>common.files[k].status==='present'?common.files[k].bytes:null;
 const files=mode==='sche'?{}:mode==='rd'?{race:bytes('dra-rd'+code),dra:bytes('dra-dr')}:{[mode]:bytes(modes[mode])};
 const view=projectDragonPublicView({review:r,mode,now:observedAtSeconds,street:scope.sourceStreetCode,
    activeShopIds:active.map(s=>s.id),townNames:mode==='rc'?common.townNames:{},files,mobile,page,code,
    drTime:mode==='sche'?parseClock(common.files['dr-last']):null});
 // Internal read candidate, not a public DTO: never pass source text as HTML.
 // In particular, slime-l does NOT invoke DragonLasttime or a due mutation.
 return {ok:true,code:'DRAGON_PUBLIC_POPUP_SOURCE_VIEW',scope,view,committable:false,
    worldStateWritten:false,requiresServerProjection:true,sourceTextIsTrustedHtml:false,
    stages:['inc-dragon','street-read','guest-allowed-auth','popup-view','render']};
}
