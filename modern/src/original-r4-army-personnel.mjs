/** Frozen army-s plus/fire arithmetic + same candidate's army wire.
 * No player authorization, formal WorldState mutation or disk publication.
 * Exact source inputs and current revision are required; external provenance
 * is NOT proved by supplied fixture bytes. Keep the GameCore commit guard.
 */
import {createHash} from 'node:crypto';
import {PERIOD_WORLD_SCHEMA} from './game-core-contract.mjs';
import {parseArmyFile,serializeArmyFile} from './original-r4-army-files.mjs';
export const R4_ARMY_PERSONNEL_SOURCE='r4-frozen-army-personnel-candidate.v1';
const pins=Object.freeze({
  armyCommand:'6f457b78f530e37aa0ff4074358a57797f5087e2',
  army:'cd29bcbfe52bac84794c4c79426bd559d7616d85',
  calc:'586354a9a300e26d0e12a4efa512fa25760e3197',
  config:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0',
});
const reviewedSources=new WeakSet();
const fail=m=>{throw new RangeError('R4 army personnel: '+m)};
const safe=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,k)=>plain(x)&&Object.keys(x).sort().join(',')===k.split(',').sort().join(',');
export function reviewR4ArmyPersonnel(sources){
  if(!exact(sources,Object.keys(pins).join(',')))fail('exact source set required');
  for(const [name,sha] of Object.entries(pins)){
    const s=sources[name];
    if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)
      fail('frozen source drift '+name);
  }
  const reviewed=Object.freeze({source:R4_ARMY_PERSONNEL_SOURCE,committable:false});
  reviewedSources.add(reviewed);return reviewed;
}
export function projectR4ArmyPersonnel({reviewed,world,armyBytes,command}){
  if(!reviewedSources.has(reviewed))fail('source review required');
  if(world?.schema!==PERIOD_WORLD_SCHEMA||!safe(world.revision)||!safe(world.nowSeconds)||
     world.events!==null||!Array.isArray(world.shops)||world.shops.length!==1)fail('explicit single-shop v2 fixture required');
  const shop=world.shops[0],now=world.nowSeconds,events=world.period?.eventState;
  if(!plain(shop)||shop.id!==1||shop.status!==1||!safe(shop.dignity)||
     !safe(shop.dignity*1000)||!Number.isSafeInteger(shop.money)||!safe(shop.time))fail('active source shop fields required');
  if(!plain(events)||Object.keys(events).some(k=>k!=='rebel')||
     (Object.hasOwn(events,'rebel')&&!safe(events.rebel,1)))fail('explicit reviewed event context required');
  if(!exact(command,'kind,expectedRevision,shopId,requestedCount')||
     !['hire-army','fire-army'].includes(command.kind)||command.expectedRevision!==world.revision||
     command.shopId!==shop.id||!safe(command.requestedCount,1))fail('exact command/revision required');
  // null means an explicitly absent fixture file, not proof of legitimate
  // creation. Missing or unknown evidence is never substituted for empty.
  if(armyBytes!==null&&(typeof armyBytes!=='string'||Buffer.byteLength(armyBytes)>160000))fail('bounded explicit army bytes or absent fixture required');
  return projectPersonnelCore({reviewed,shop,now,events,armyBytes,command,activeIds:[shop.id]});
}
function projectPersonnelCore({reviewed,shop,now,events,armyBytes,command,activeIds}){
  const army=parseArmyFile(armyBytes===null?'\n\n':armyBytes,activeIds);
  const prior=army.armyById[shop.id]??0;
  const hiring=command.kind==='hire-army';
  const seconds=hiring?2400:600;
  const unit=hiring?(events.rebel?1500:1000):0;
  const max=hiring?shop.dignity*1000-prior:prior;
  // The original handler, unlike its UI, admits zero available stocktime
  // and may create time debt. A refusal produces no published successor.
  if(shop.time>now)fail('source time unavailable');
  const count=hiring?Math.max(0,Math.min(command.requestedCount,max,Math.trunc(shop.money/unit))):
    Math.min(command.requestedCount,max);
  if(!safe(count,1))fail('source quantity or funds unavailable');
  const time=Math.max(shop.time,now-259200)+seconds;
  const money=shop.money-count*unit;
  const nextCount=prior+(hiring?count:-count);
  if(!safe(time)||!Number.isSafeInteger(money)||!safe(nextCount))fail('source arithmetic overflow');
  const nextShop={...structuredClone(shop),money,time};
  const nextArmy={...army.armyById,[shop.id]:nextCount};
  const bytes=serializeArmyFile({armyById:nextArmy,riotIds:army.riotIds},activeIds);
  const receipt=Object.freeze({action:command.kind,source:reviewed.source,committable:false,
    count,unitPrice:unit,cost:count*unit,timeSeconds:seconds,armyBefore:prior,armyAfter:nextCount});
  return Object.freeze({source:reviewed.source,committable:false,shops:[nextShop],
    armyBytes:bytes,receipt});
}

/** Normal owner command on an actual D-provided current snapshot. The legacy
 * fixture entry above remains strict and uses this same source arithmetic.
 * Still a private noncommittable proposal: only D owns CAS/save/replay. */
const exactData=(o,keys)=>plain(o)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
export function parseAccountArmyPersonnelCommand(body){
 if(!exactData(body,['expectedRevision','command'])||!safe(body.expectedRevision))fail('request envelope');
 const c=body.command;
 if(!exactData(c,['kind','requestedCount'])||!['hire-army','fire-army'].includes(c.kind)||!safe(c.requestedCount,1))fail('normal personnel command');
 return structuredClone(body);
}
export function materializeAccountArmyPersonnelEffect(input={}){
 // B37 historical controlled contract. Formal D intake must use the
 // explicit source-clock entry below, not reinterpret DTlasttime as NOW_TIME.
 return materializePersonnel(input,input.world?.nowSeconds,false);
}
export function materializeAccountArmyPersonnelAtSourceClock(input={}){
 const now=input.observedAtSeconds;
 if(!safe(now)||!safe(input.world?.nowSeconds)||now<input.world.nowSeconds)fail('trusted observed source clock required');
 return {...materializePersonnel(input,now,true),observedAtSeconds:now};
}
function materializePersonnel({reviewed,world,actor,armyFile,body},now,strictClock){
 const {expectedRevision,command}=parseAccountArmyPersonnelCommand(body);
 if(!reviewedSources.has(reviewed))fail('source review required');
 if(world?.schema!==PERIOD_WORLD_SCHEMA||world.events!==null||!safe(world.revision)||world.revision!==expectedRevision||
    !safe(world.nowSeconds)||!Array.isArray(world.shops)||!world.shops.length||
    world.shops.some(s=>!plain(s)||!safe(s.id,1)||!safe(s.status))||
    new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('full current v2 scope required');
 if(!actor||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.revision!==world.revision||
    !safe(actor.shopId,100)||typeof actor.ownerName!=='string')fail('trusted stable owner required');
 const active=world.shops.filter(s=>s.status===1),shop=active.find(s=>s.id===actor.shopId&&s.name===actor.ownerName);
 const events=world.period?.eventState;
 if(!shop||!safe(shop.dignity)||!safe(shop.dignity*1000)||!Number.isSafeInteger(shop.money)||!safe(shop.time))fail('active source shop fields required');
 if(!plain(events)||Object.values(events).some(n=>!safe(n)))fail('trusted event context required');
 const present=exactData(armyFile,['status','bytes','mtime'])&&armyFile.status==='present'&&typeof armyFile.bytes==='string'&&Buffer.byteLength(armyFile.bytes)<=160000&&safe(armyFile.mtime)&&(!strictClock||armyFile.mtime<=now);
 const absent=exactData(armyFile,['status'])&&armyFile.status==='absent';
 if(!present&&!absent)fail('unknown army file authority');
 // Normal army.cgi UI requires the entire time cost, unlike direct CGI.
 // Do not silently expose raw handler time-debt behavior to owner commands.
 const hire=command.kind==='hire-army',seconds=hire?2400:600;
 if(Math.min(now-shop.time,259200)<seconds)fail('normal facility time unavailable');
 // Frozen DataRead creates id2idx from active play rows. ReadArmy filters
 // RIOT and WriteArmy prunes stale/zero ARMY against that same mapping.
 const activeIds=active.map(s=>s.id);
 const result=projectPersonnelCore({reviewed,shop,now,events,armyBytes:present?armyFile.bytes:null,command,activeIds});
 const r=result.receipt;
 const message=hire?{key:'兵士駐屯所にてドワーフ兵士を%1人@%2(計%3)にて雇いました',args:[r.count,{money:r.unitPrice},{money:r.cost}]}:
   {key:'ドワーフ兵士を%1人解雇しました',args:[r.count]};
 // Preserve the source formatting calls, not a guessed translation. D must
 // render the money/time tokens and l() with its trusted source locale.
 const logCalls=[[0,shop.id,{message,separator:'/',suffix:{key:'%1消費',args:[{seconds:r.timeSeconds}]}}]];
 return {committable:false,expectedRevision,expectedArmyFile:structuredClone(armyFile),
   shops:structuredClone(world.shops.map(s=>s.id===shop.id?result.shops[0]:s)),
   armyWrite:{bytes:result.armyBytes},dataWrite:true,logCalls,receipt:r,
   stages:['push-log','army-stage','renew-log','data-write','commit-request','unlock']};
}
