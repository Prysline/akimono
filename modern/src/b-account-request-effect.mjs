/** Private, deterministic request-board effect for D's sole GameCore.
 * Never call with an HTTP-supplied world, actor, clock, source review or file.
 * No IO, revision generation, save or independent transaction authority.
 */
import {MAX_GOODS_ID} from './platform/street-rule-profiles.mjs';
import {isDeepStrictEqual} from 'node:util';
import {projectRequestBoard} from './original-r4-request-board.mjs';
const fail=m=>{throw new RangeError('Account request effect: '+m)};
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const pos=n=>nat(n)&&n>0;
const item=(n,maxItem)=>n===-1||pos(n)&&n<=maxItem;
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
export function parseAccountRequestCommand(body,maxItem=MAX_GOODS_ID){
 if(!exact(body,['expectedRevision','command'])||!nat(body.expectedRevision))fail('request envelope');
 const c=body.command;
 if(c?.kind==='new'){
   if(!exact(c,['kind','itemno','num','prn','pr','unit'])||!item(c.itemno,maxItem)||!item(c.prn,maxItem)||c.itemno===c.prn||!pos(c.num)||!pos(c.pr)||typeof c.unit!=='boolean')fail('new command');
 }else if(!exact(c,['kind','no'])||!['plus','end','thank'].includes(c.kind)||!pos(c.no))fail('selection command');
 return structuredClone(body);
}
const changed=['money','paytoday','saletoday','taxtoday','item'];
export function materializeAccountRequestEffect({reviewed,world,actorId,requestFile,nowSeconds,townTaxRate,body}={}){
 const {expectedRevision,command}=parseAccountRequestCommand(body);
 if(!world||!nat(world.revision)||world.revision!==expectedRevision||!pos(actorId)||!nat(nowSeconds))fail('stale or unknown committed scope');
 const shops=world.shops;
 if(!Array.isArray(shops)||shops.some(s=>!s||!pos(s.id)||!nat(s.status))||new Set(shops.map(s=>s.id)).size!==shops.length)fail('full committed shop rows');
 const active=shops.filter(s=>s.status===1);
 if(!active.some(s=>s.id===actorId))fail('owner not active');
 // Original ReadReq tolerates absence, but an unknown/unreadable file must not
 // become empty under the modern authority. Retain the exact prior file for CAS.
 const present=exact(requestFile,['status','bytes','mtime'])&&requestFile.status==='present'&&typeof requestFile.bytes==='string'&&nat(requestFile.mtime);
 const absent=exact(requestFile,['status'])&&requestFile.status==='absent';
 if(!present&&!absent)fail('unknown request file authority');
 const effect=projectRequestBoard({reviewed,shops:active,actorId,requestBytes:present?requestFile.bytes:'',nowSeconds,townTaxRate,command});
 if(effect.shops.length!==active.length)fail('active row count');
 const updates=new Map();
 for(let i=0;i<active.length;i++){
   const before=active[i],after=effect.shops[i];
   if(after.id!==before.id||after.status!==1)fail('active identity or ordering');
   const restored={...after};
   for(const k of changed)restored[k]=before[k];
   if(!isDeepStrictEqual(restored,before)||before.id!==actorId&&!isDeepStrictEqual(before,after))fail('unexpected shop change');
   updates.set(before.id,after);
 }
 return {committable:false,expectedRevision,expectedRequestFile:structuredClone(requestFile),
   shops:structuredClone(shops.map(s=>updates.get(s.id)??s)),
   requestWrite:{bytes:effect.requestBytes},dataWrite:true,
   receipt:structuredClone(effect.receipt),stages:[...effect.stages]};
}
