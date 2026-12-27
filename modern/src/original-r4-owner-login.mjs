/** Original normal password login, no gameplay mutation from main.cgi.
 * CheckLogin updates the private user index; CheckUserPass lastlogin is
 * request-local in main.cgi (no DataWrite). Login revision is modern CAS
 * metadata. No password, IP, UA, cookie or session in the history command.
 *
 * The clocked form is a deliberate change the user chose on 2026-12-25: a
 * login is saved as activity, so the seven days before an absent owner's shop
 * closes start again. The original only saves it with the next shop command. */
import {STANDARD_STREET_PROFILE,streetSourcePins} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {projectLifecycleDirectory,reviewLifecycleDirectorySources} from './original-r4-lifecycle-directory.mjs';
import {validateOwnerDirectory} from './r4-owner-directory-record.mjs';
const pins={mainSource:'f4c899ad28eb9a38445a60d3b050048f0a40528b',configSource:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0',readSource:'e7a8add7b0291901e71fe797783b664dff1568a0',itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb'};
const reviews=new WeakMap(),fail=()=>{throw new RangeError('R4 owner login: reviewed private authority required');};
export function reviewOriginalOwnerLogin(sources,profile=STANDARD_STREET_PROFILE){
 for(const [k,sha] of Object.entries(streetSourcePins(pins,profile))){
  const s=sources?.[k];if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail();
 }
 const directory=reviewLifecycleDirectorySources({newShop:sources.newSource,login:sources.loginSource,ip:sources.ipSource,membership:sources.membershipSource});
 if(!/\$CHECK_IP\s*=\s*1;/.test(sources.configSource)||!/\$NEW_OTHERTOWN_BLOCK\s*=\s*0;/.test(sources.configSource)||
    !sources.mainSource.includes('DataRead();\nCheckUserPass();')||sources.mainSource.includes('DataWrite('))fail();
 const token=Object.freeze({});reviews.set(token,directory);return token;
}
export function isRenewingLogin(command){
 return command?.kind==='owner-login'&&Object.keys(command).sort().join(',')==='expectedRevision,kind,observedAtSeconds,shopId'&&
  Number.isSafeInteger(command.expectedRevision)&&command.expectedRevision>=0&&Number.isSafeInteger(command.shopId)&&command.shopId>=100&&
  Number.isSafeInteger(command.observedAtSeconds)&&command.observedAtSeconds>=43200;
}
// A lone shop keeps its saved clock, like every other command of that street.
export function canRenewLogin({world,shopId,observedAtSeconds}){
 const shop=world.shops.find(s=>s.id===shopId&&s.status===1);
 return Boolean(shop)&&Number.isSafeInteger(observedAtSeconds)&&observedAtSeconds>=43200&&observedAtSeconds>=shop.lastlogin&&observedAtSeconds>=shop.foundation&&
  (world.shops.length>1?observedAtSeconds>=world.nowSeconds:observedAtSeconds===world.nowSeconds);
}
export function projectOriginalOwnerLoginCommand({reviewed,world,command}){
 const renews=isRenewingLogin(command);
 if(!reviews.has(reviewed)||!command||!renews&&Object.keys(command).sort().join(',')!=='expectedRevision,kind,shopId'||command.kind!=='owner-login'||command.expectedRevision!==world.revision||
    !Number.isSafeInteger(command.shopId)||command.shopId<1||!Array.isArray(world.shops)||world.shops.length<1||world.shops.length>50)fail();
 const multi=world.shops.length>1;
 if(multi&&(new Set(world.shops.map(s=>s.id)).size!==world.shops.length||world.shops.some(s=>!Number.isSafeInteger(s.id)||s.id<100||s.status!==1||s.pass!=='')))fail();
 const shop=world.shops.find(s=>s.id===command.shopId);
 if(!shop||shop.status!==1)fail();
 if(renews&&!canRenewLogin({world,shopId:shop.id,observedAtSeconds:command.observedAtSeconds}))fail();
 return {shops:renews?world.shops.map(s=>s.id===shop.id?{...s,lastlogin:command.observedAtSeconds}:s):world.shops,receipt:{action:'owner-login',shopId:command.shopId}};
}
export function planPrivateOwnerLogin({reviewed,world,ownerDirectory,actor,client}){
 const directory=reviews.get(reviewed);
 if(!directory||!actor||actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||
    !client||Object.getPrototypeOf(client)!==Object.prototype||Object.keys(client).sort().join(',')!=='ip,mobile,userAgent'||typeof client.mobile!=='boolean')fail();
 const shop=world.shops.find(s=>s.id===actor.shopId&&s.name===actor.ownerName&&s.status===1);
 if(!shop)fail();
 // A marked account requires the separate original administrative audit
 // path; do not silently admit it without that effect.
 const block=shop.blocklogin??'';
 if(block==='mark')return {ok:false,code:'LOGIN_MARK_AUDIT_UNAVAILABLE'};
 if(block==='stop')return {ok:false,code:'LOGIN_SUSPENDED'};
 if(block!=='')return {ok:false,code:'LOGIN_BLOCKED',reason:block};
 const current=validateOwnerDirectory(ownerDirectory);
 const next=projectLifecycleDirectory({review:directory,kind:'login-directory',activeOwnerNames:world.shops.filter(s=>s.status===1).map(s=>s.name),
   records:current,actor:{ownerName:shop.name,shopName:shop.shopname,shopId:shop.id,userAgent:client.userAgent},
   sourceIP:client.ip,blockIP:'',blockEnabled:false});
 if(!client.mobile&&!(shop.nocheckip&&shop.nocheckip!=='0')&&next.sourceOverlap)return {ok:false,code:'LOGIN_OVERLAP'};
 return {ok:true,ownerDirectory:validateOwnerDirectory(next.records)};
}
