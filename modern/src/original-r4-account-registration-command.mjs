/** Source registration admission and deterministic public command.
 * Actual password/KDF and private login index are owned by the durable
 * publisher. The wire uses a keyed address equality token, not raw IP.
 * The private planner reviews later source registrations only with the
 * owning controller's exact lifecycle header. Publication is separately gated. */
import {STANDARD_STREET_PROFILE} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {reviewRegistrationState,projectRegistrationState} from './original-r4-registration-state.mjs';
import {projectRegistrationClock} from './original-r4-lifecycle-header.mjs';
import {reviewOriginalRegistrationLookup,projectOriginalRegistrationLookup,reviewLifecycleDirectorySources,projectLifecycleDirectory} from './original-r4-lifecycle-directory.mjs';
import {reviewPeriodPlay,parsePeriodPlay} from './original-r4-period-play-file.mjs';
import {reviewTownFiles} from './original-r4-town-files.mjs';
import {validateOwnerDirectory} from './r4-owner-directory-record.mjs';
import {validateCommittedOwnerCredentials} from './r4-owner-credential-record.mjs';
const reviews=new WeakMap(),fail=()=>{throw new RangeError('R4 account registration: reviewed authority required');};
const token=s=>typeof s==='string'&&/^ip-[a-f0-9]{64}$/.test(s);
const plain=o=>o&&Object.getPrototypeOf(o)===Object.prototype;
const exact=(o,keys)=>plain(o)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d&&Object.hasOwn(d,'value')&&d.enumerable;});
export function reviewOriginalRegistrationCommand(sources,profile=STANDARD_STREET_PROFILE){
 const config=sources?.configSource;
 if(typeof config!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(config)+'\0').update(config).digest('hex')!=='87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'||
    !/\$NEW_SHOP_ADMIN\s*=\s*0;/.test(config)||!/\$NEW_SHOP_BLOCKIP\s*=\s*1;/.test(config)||
    !/\$NEW_OTHERTOWN_BLOCK\s*=\s*0;/.test(config)||!/\$MAX_USER\s*=\s*50;/.test(config)||
    !/\$NEW_SHOP_KEYWORD\s*=\s*'';/.test(config))fail();
 const forbidden=config.match(/@NG_SHOP_NAME\s*=\s*qw\(([^)]+)\);/)?.[1].trim().split(/\s+/);
 if(!forbidden?.length)fail();
 const state=reviewRegistrationState({read:sources.readSource,write:sources.writeSource,register:sources.newSource,membership:sources.membershipSource,compiler:sources.compilerSource,detail:sources.detailSource,dsl:sources.itemDsl,rebel:sources.rebelDsl},profile);
 const lookup=reviewOriginalRegistrationLookup({newShop:sources.newSource,name:sources.nameSource});
 const directory=reviewLifecycleDirectorySources({newShop:sources.newSource,login:sources.loginSource,ip:sources.ipSource,membership:sources.membershipSource});
 const codec={itemCount:profile.itemCount,reviewed:reviewPeriodPlay({writeSource:sources.writeSource,incFuncSource:sources.readSource,detailSource:sources.detailSource,configSource:config},{crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:true}),townReview:reviewTownFiles({custom:sources.customSource,read:sources.readSource,write:sources.writeSource})};
 const review=Object.freeze({});reviews.set(review,{state,lookup,directory,codec,multiCodec:{...codec,reviewed:reviewPeriodPlay({writeSource:sources.writeSource,incFuncSource:sources.readSource,detailSource:sources.detailSource,configSource:config},{crossPeriod:true,ordinaryMultiShelf:true,stableMultiSource:true,signedCash:true})},forbidden});return review;
}
function names(r,ownerName,shopName){
 return typeof ownerName==='string'&&typeof shopName==='string'&&ownerName!==''&&ownerName!=='0'&&ownerName!=='soldoutadmin'&&
  [...ownerName].length<=12&&[...shopName].length>=4&&[...shopName].length<=20&&
  !/[,:;\t\r\n<>&\0\uD800-\uDFFF]/u.test(ownerName+shopName)&&
  !r.forbidden.some(x=>ownerName.includes(x)||shopName.includes(x));
}
function header(r,world){
 const parsed=parsePeriodPlay({...(world.shops.length?r.multiCodec:r.codec),bytes:world.period?.disk?.live?.['play.cgi']?.bytes});
 if(parsed.lasttime!==world.nowSeconds||parsed.nextid<100||parsed.blockip!==''&&!token(parsed.blockip))fail();
 return {lasttime:parsed.lasttime,nextid:parsed.nextid,blockip:parsed.blockip};
}
export function isRegistrationCommand(command){
 const keys=['kind','expectedRevision','shopId','ownerName','shopName','icon','sourceIpToken'];
 const clocked=command&&Object.hasOwn(command,'observedAtSeconds');
 return exact(command,clocked?[...keys,'observedAtSeconds']:keys)&&
  (!clocked||(Number.isSafeInteger(command.observedAtSeconds)&&command.observedAtSeconds>=43200))&&
  command.kind==='register-owner'&&Number.isSafeInteger(command.expectedRevision)&&command.expectedRevision>=1&&
  Number.isSafeInteger(command.shopId)&&command.shopId>=100&&Number.isSafeInteger(command.icon)&&command.icon>=0&&
  typeof command.ownerName==='string'&&typeof command.shopName==='string'&&token(command.sourceIpToken);
}
// Empty street only (new, or after its last shop closed): reset DTlasttime to the observed request NOW_TIME.
// The old exact command shape is retained for historical controlled replays.
export function firstRegistrationClock({world,command}){
 if(command?.kind!=='register-owner'||!Object.hasOwn(command,'observedAtSeconds'))return world.nowSeconds;
 if(!isRegistrationCommand(command)||world.shops.length!==0||!Number.isSafeInteger(world.period?.settledCount)||world.period.settledCount!==0&&!Object.hasOwn(world.period.disk?.live??{},'log/delete.cgi')||command.observedAtSeconds<world.nowSeconds)fail();
 return projectRegistrationClock({lasttime:world.nowSeconds,activeShopCount:world.shops.length,observedAtSeconds:command.observedAtSeconds}).lasttimeSeconds;
}
// Only an internally reviewed command may supply request NOW_TIME. Later
// registrations do not reset DTlasttime; the legacy clockless form is first-only.
export function registrationCommandClock({world,command}){
 if(!isRegistrationCommand(command))fail();
 if(world.shops.length===0){
   const lasttimeSeconds=firstRegistrationClock({world,command});
   return {observedAtSeconds:command.observedAtSeconds??lasttimeSeconds,lasttimeSeconds};
 }
 if(world.shops.length>=50||!Object.hasOwn(command,'observedAtSeconds')||
    command.observedAtSeconds<world.nowSeconds||
    world.shops.some(s=>s.status!==1||!Number.isSafeInteger(s.id)||s.id<100||s.id>=command.shopId||s.pass!==''))fail();
 return projectRegistrationClock({lasttime:world.nowSeconds,activeShopCount:world.shops.length,observedAtSeconds:command.observedAtSeconds});
}
// new.cgi also refuses the address of a shop that has already closed, until
// another owner opens a shop there. The user chose on 2026-12-25 not to make a
// player wait: only an address or a name still held by an open shop counts.
const heldAddress=(world,h,address)=>h.blockip===address&&world.shops.some(s=>s.remoteaddr===address);
export function planPrivateOwnerRegistration({reviewed,world,ownerCredentials,ownerDirectory,body,sourceIp,sourceIpToken,observedAtSeconds,readReviewedLifecycleHeader=null}){
 const r=reviews.get(reviewed);if(!r||!token(sourceIpToken))fail();
 const deny=code=>({ok:false,code});
 if(!exact(body,['expectedRevision','ownerName','shopName','icon','password','confirmation'])||
    !Number.isSafeInteger(body.expectedRevision)||body.expectedRevision!==world.revision||
    !Number.isSafeInteger(body.icon)||body.icon<0)return deny('BAD_REQUEST');
 const {ownerName,shopName,icon,password,confirmation}=body;
 if(!names(r,ownerName,shopName)||typeof password!=='string'||!/^[-A-Za-z0-9_]{1,12}$/.test(password)||password==='0'||password===ownerName||password!==confirmation)return deny('REGISTRATION_REJECTED');
 const h=header(r,world),records=validateOwnerDirectory(ownerDirectory).filter(x=>world.shops.some(s=>s.id===x.shopId)),credentials=validateCommittedOwnerCredentials({world,records:ownerCredentials});
 if(world.shops.length>0){
   if(typeof readReviewedLifecycleHeader!=='function')return deny('REGISTRATION_CAPACITY_NOT_REVIEWED');
   const verified=readReviewedLifecycleHeader(world);
   if(!exact(verified,['lasttime','nextid','blockip'])||verified.lasttime!==h.lasttime||verified.nextid!==h.nextid||verified.blockip!==h.blockip)fail();
 }
 const gate=projectLifecycleDirectory({review:r.directory,kind:'registration',activeOwnerNames:world.shops.map(s=>s.name),records,sourceIP:sourceIp,blockIP:h.blockip,blockEnabled:false});
 if(!gate.allowedBySourceIpGate||heldAddress(world,h,sourceIpToken))return deny('REGISTRATION_IP_DENIED');
 // Frozen new.cgi calls checkMaxUser before its locked duplicate checks.
 if(world.shops.length>=50)return deny('REGISTRATION_CAPACITY_FULL');
 // All modern KDF records are nonempty, matching frozen PASSWORD_CRYPT=1
 // truthiness for source $name2pass. The shop name uses the stale LOGIN index.
 if(credentials.some(c=>c.binding.ownerName===ownerName))return deny('OWNER_NAME_EXISTS');
 const lookup=projectOriginalRegistrationLookup({review:r.lookup,kind:'double-name',currentTown:'street',otherDir:[],files:{street:records.map(x=>({ip:x.ip,shopName:x.shopName}))},otherTownBlockEnabled:false,value:shopName});
 if(lookup.matchCount)return deny('SHOP_NAME_EXISTS');
 if(world.shops.length>0&&observedAtSeconds===undefined)return deny('REGISTRATION_CAPACITY_NOT_REVIEWED');
 const command={kind:'register-owner',expectedRevision:world.revision,shopId:h.nextid,ownerName,shopName,icon,sourceIpToken,...(observedAtSeconds===undefined?{}:{observedAtSeconds})};
 registrationCommandClock({world,command});
 return {ok:true,command};
}
export function projectOriginalRegistrationCommand({reviewed,world,command}){
 const r=reviews.get(reviewed);
 if(!r||!isRegistrationCommand(command)||command.expectedRevision!==world.revision||!names(r,command.ownerName,command.shopName))fail();
 const h=header(r,world);
 if(command.shopId!==h.nextid||heldAddress(world,h,command.sourceIpToken))fail();
 const clock=registrationCommandClock({world,command});
 const projected=projectRegistrationState({reviewed:r.state,header:h,shops:world.shops,nowSeconds:clock.observedAtSeconds,identity:{name:command.ownerName,shopname:command.shopName,icon:command.icon,sourceIp:command.sourceIpToken}});
 const {moneystock,...shop}=projected.shop; // runtime-only original scalar
 return {shops:[...world.shops,shop],receipt:{action:'register-owner',shopId:shop.id}};
}
