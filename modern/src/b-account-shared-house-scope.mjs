/** B61: trusted local bride effect for D's sole account publisher.
 * Private inputs must come from the reloaded current world, authenticated
 * owner session, trusted request clock and actual same-generation file read.
 * No authentication, IO, log serialization, disk normalization, CAS or commit.
 */
import {createHash} from 'node:crypto';
import {reviewSharedHouse} from './original-r4-shared-house.mjs';
import {materializeAccountSharedHouseEffect,parseAccountSharedHouseCommand} from './b-account-shared-house-effect.mjs';
const reviews=new WeakMap();
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const id=x=>nat(x)&&x>=100;
const nonempty=x=>typeof x==='string'&&x.length>0;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{
 const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');
});
const fail=m=>{throw new RangeError('Scoped account house: '+m);};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
export function reviewScopedAccountHouse(sources){
 for(const [k,sha] of Object.entries({func:'e7a8add7b0291901e71fe797783b664dff1568a0',write:'203f33b37511e838800a45b84183af98fcf46e4c'})){
   const s=sources?.[k];
   if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
 }
 const reviewed=reviewSharedHouse(sources),token=Object.freeze({committable:false});
 reviews.set(token,reviewed);return token;
}
export function materializeScopedAccountHouseEffect({review,world,actor,generation,observedAtSeconds,bride,body}={}){
 const reviewed=reviews.get(review),{expectedRevision}=parseAccountSharedHouseCommand(body);
 if(!reviewed||world?.schema!=='akimono.memory-world.v2'||!nonempty(world.worldId)||!nonempty(world.streetId)||
    !nat(world.revision)||world.revision!==expectedRevision||!nat(world.nowSeconds)||
    !nat(generation)||generation<1||!nat(observedAtSeconds)||observedAtSeconds<world.nowSeconds||
    !Array.isArray(world.shops)||world.shops.some(s=>!plain(s)||!id(s.id)||!nat(s.status))||
    new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('current committed local world');
 if(!actor||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.revision!==expectedRevision||
    !id(actor.shopId)||!nonempty(actor.ownerName))fail('trusted owner scope');
 const owner=world.shops.find(s=>s.id===actor.shopId&&s.status===1&&s.name===actor.ownerName);
 if(!owner||!nat(owner.lastlogin))fail('active committed owner');
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,generation,observedAtSeconds,sourceName:'bride.cgi'};
 // Missing evidence is not proof of an absent street-local bride file.
 if(bride==null)return deny();
 if(!exact(bride,[...Object.keys(scope),'file'])||Object.entries(scope).some(([k,v])=>bride[k]!==v))fail('local file scope mismatch');
 const file=bride.file;
 if(exact(file,['status'])&&file.status==='unknown')return deny();
 if(!(exact(file,['status'])&&file.status==='absent')&&
    !(exact(file,['status','bytes','mtime'])&&file.status==='present'&&typeof file.bytes==='string'&&nat(file.mtime)))fail('local bride evidence');
 const effect=materializeAccountSharedHouseEffect({reviewed,world,actorId:owner.id,brideFile:file,nowSeconds:observedAtSeconds,body});
 // CheckUserPass assigns NOW_TIME to the request actor in memory; only
 // DataWrite serializes the changed DT. Bride-only actions must NOT persist
 // that transient login update. D still owns all DataWrite normalization,
 // ordering, backups, lasttime mtime, source logs and durable publication.
 const shops=effect.dataWrite?effect.shops.map(s=>s.id===owner.id?{...s,lastlogin:observedAtSeconds}:s):effect.shops;
 return {ok:true,code:'SHARED_HOUSE_SOURCE_EFFECT',committable:false,scope:{...scope,shopId:owner.id},
   expectedBride:structuredClone(bride),shops,dataWrite:effect.dataWrite,
   brideWrite:{sourceName:'bride.cgi',bytes:effect.brideWrite.bytes},
   logCalls:effect.logCalls,receipt:effect.receipt,
   stages:['source-street-lock','source-data-read','source-check-user','source-bride-read',...effect.stages]};
}
