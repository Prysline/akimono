/** Private source effect for D's sole account GameCore/publisher.
 * The committed world, source time and bride file are trusted server inputs.
 * No file IO, history, clock, revision, log serialization or publication.
 */
import {MAX_GOODS_ID} from './platform/street-rule-profiles.mjs';
import {isDeepStrictEqual} from 'node:util';
import {projectSharedHouse} from './original-r4-shared-house.mjs';
const fail=m=>{throw new RangeError('Account house effect: '+m)};
const nat=n=>Number.isSafeInteger(n)&&n>=0,pos=n=>nat(n)&&n>0;
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
export function parseAccountSharedHouseCommand(body,maxItem=MAX_GOODS_ID){
 if(!exact(body,['expectedRevision','command'])||!nat(body.expectedRevision))fail('request envelope');
 const c=body.command;
 if(c?.kind==='new'){
   if(!exact(c,['kind','targetId'])||!pos(c.targetId))fail('proposal command');
 }else if(c?.kind==='con'){
   if(!exact(c,['kind','no','place'])||!pos(c.no)||!pos(c.place)||c.place<101||c.place>110)fail('construction command');
 }else if(c?.kind==='plus'||c?.kind==='minus'){
   if(!exact(c,['kind','no','item','count'])||!pos(c.no)||!nat(c.count))fail('storage command');
   if(c.item!==-1&&(c.kind==='plus'?(!pos(c.item)||c.item>maxItem):(!nat(c.item)||c.item>8)))fail('storage selection');
 }else if(!exact(c,['kind','no'])||!['agree','end','dis','more','divorce'].includes(c.kind)||!pos(c.no))fail('member command');
 return structuredClone(body);
}
export function materializeAccountSharedHouseEffect({reviewed,world,actorId,brideFile,nowSeconds,body}={}){
 const {expectedRevision,command}=parseAccountSharedHouseCommand(body);
 if(!world||!nat(world.revision)||world.revision!==expectedRevision||!pos(actorId)||!nat(nowSeconds))fail('stale or unknown committed scope');
 const shops=world.shops;
 if(!Array.isArray(shops)||shops.some(s=>!s||!pos(s.id)||!nat(s.status))||new Set(shops.map(s=>s.id)).size!==shops.length)fail('full committed shop rows');
 const active=shops.filter(s=>s.status===1);
 if(!active.some(s=>s.id===actorId))fail('owner not active');
 const present=exact(brideFile,['status','bytes','mtime'])&&brideFile.status==='present'&&typeof brideFile.bytes==='string'&&nat(brideFile.mtime);
 const absent=exact(brideFile,['status'])&&brideFile.status==='absent';
 if(!present&&!absent)fail('unknown bride file authority');
 const effect=projectSharedHouse({reviewed,shops:active,actorId,brideBytes:present?brideFile.bytes:'',nowSeconds,command});
 if(effect.shops.length!==active.length)fail('active row count');
 const dataWrite=effect.stages.includes('data-write');
 const expectedStages=[...(dataWrite?['data-write']:[]),'bride-stage','renew-log','commit-request','unlock'];
 if(!isDeepStrictEqual(effect.stages,expectedStages))fail('source stages');
 const updates=new Map();
 for(let i=0;i<active.length;i++){
   const before=active[i],after=effect.shops[i];
   if(after.id!==before.id||after.status!==1)fail('active identity or ordering');
   const restored={...after,money:before.money,item:before.item};
   if(!isDeepStrictEqual(restored,before)||((before.id!==actorId||!dataWrite)&&!isDeepStrictEqual(before,after)))fail('unexpected shop change');
   updates.set(before.id,after);
 }
 return {committable:false,expectedRevision,expectedBrideFile:structuredClone(brideFile),
   shops:structuredClone(shops.map(s=>updates.get(s.id)??s)),
   brideWrite:{bytes:effect.brideBytes},dataWrite,
   logCalls:structuredClone(effect.logCalls),receipt:structuredClone(effect.receipt),stages:[...effect.stages]};
}
