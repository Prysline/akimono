/** WIS is part of the authenticated source disk, not an independent store. */
import {materializeAccountWisSend,materializeAccountWisMenuRead} from './b-account-wis.mjs';
import {isShopFile,isShopFileName} from './street-local-files.mjs';
const fail=()=>{throw new RangeError('Reviewed WIS subdata: invalid scoped command or disk');};
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const id=n=>nat(n)&&n>=100;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{
 const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');
});
export const isWisKind=k=>k==='send-wis'||k==='consume-wis';
export function isReviewedWisCommand(c){
 if(!plain(c)||!isWisKind(c.kind)||!nat(c.expectedRevision)||!id(c.shopId)||!nat(c.observedAtSeconds))return false;
 const keys=['kind','expectedRevision','shopId','observedAtSeconds'];
 return c.kind==='consume-wis'?exact(c,keys):exact(c,[...keys,'recipientId','message'])&&id(c.recipientId)&&typeof c.message==='string'&&Buffer.byteLength(c.message)<=4096;
}
// Omission is the canonical empty namespace in a verified local world,
// never a fallback for missing/unknown physical evidence.
export function validateWisSubdata(disk,shops,streetId){
 if(!plain(disk)||!Array.isArray(shops))fail();
 if(!Object.hasOwn(disk,'subdata'))return {};
 const files=disk.subdata;
 if(!plain(files))fail();
 const names=Object.keys(files),sorted=[...names].sort(),owners=shops.filter(s=>s.status===1&&id(s.id)).map(s=>String(s.id)),allowed=new Set(owners.map(n=>n+'-wis.cgi'));
 const ofShop=n=>isShopFileName(n)&&owners.includes(n.split('-')[0]);
 if(!names.length||names.filter(n=>allowed.has(n)).length>50||names.length>50+8*owners.length||names.some((n,i)=>n!==sorted[i]||!allowed.has(n)&&!ofShop(n)))fail();
 for(const [n,f] of Object.entries(files))
   if(ofShop(n)&&(!plain(f)||!isShopFile(n,f,streetId))||!exact(f,['bytes','mtime'])||typeof f.bytes!=='string'||Buffer.byteLength(f.bytes)>2048||!nat(f.mtime))fail();
 return files;
}
export function projectReviewedWisCommand({review,world,command}){
 if(!isReviewedWisCommand(command)||command.expectedRevision!==world.revision||command.observedAtSeconds<world.nowSeconds)fail();
 const actorShop=world.shops.find(s=>s.id===command.shopId&&s.status===1);
 if(!actorShop)fail();
 const disk=world.period.disk,files=validateWisSubdata(disk,world.shops,world.streetId);
 const target=command.kind==='send-wis'?command.recipientId:command.shopId;
 const name=target+'-wis.cgi',prior=files[name],observedAtSeconds=command.observedAtSeconds;
 const mailbox={worldId:world.worldId,streetId:world.streetId,revision:world.revision,observedAtSeconds,shopId:target,subdataName:name,
   file:prior?{status:'present',bytes:prior.bytes,mtime:prior.mtime}:{status:'absent'}};
 const input={review,world,actor:{worldId:world.worldId,streetId:world.streetId,revision:world.revision,shopId:actorShop.id,ownerName:actorShop.name},observedAtSeconds,mailbox};
 const effect=command.kind==='send-wis'?materializeAccountWisSend({...input,body:{expectedRevision:command.expectedRevision,command:{kind:'send-wis',recipientId:target,message:command.message}}}):materializeAccountWisMenuRead(input);
 if(!effect.ok||effect.committable!==false||effect.dataWrite||effect.logCalls.length)fail();
 const receipt={action:command.kind,...effect.responseAfterPublication};
 if(!effect.subdataWrite&&!effect.subdataDelete)return {changed:false,applied:{shops:world.shops,period:world.period,receipt}};
 const next={...files};
 if(command.kind==='send-wis'){
   if(effect.subdataWrite?.subdataName!==name||effect.subdataDelete||effect.subdataWrite.overwrite!==true)fail();
   next[name]={bytes:effect.subdataWrite.bytes,mtime:observedAtSeconds};receipt.suppressMenu=true;
 }else{
   if(effect.subdataDelete?.subdataName!==name||effect.subdataWrite||!prior)fail();
   delete next[name];
 }
 const {subdata:unused,...base}=disk;
 const successor={...base,...(Object.keys(next).length?{subdata:Object.fromEntries(Object.entries(next).sort(([a],[b])=>a<b?-1:a>b?1:0))}:{})};
 validateWisSubdata(successor,world.shops,world.streetId);
 return {changed:true,applied:{shops:world.shops,period:{...world.period,disk:successor},receipt}};
}
