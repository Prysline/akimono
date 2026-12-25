/** E4.1 read-only due street planning candidate; no clock, timer, period
 * counter, settlement formula, game write or independent completion state. */
import {isStreetRule} from './street-rule-profiles.mjs';
const fail=code=>{throw Object.assign(new Error(code),{code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d&&d.enumerable&&Object.hasOwn(d,'value')});
const sec=x=>Number.isSafeInteger(x)&&x>=0;
const positive=x=>sec(x)&&x>0;
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const streetId=x=>typeof x==='string'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(x);
const streetKeys=['operatingStreetId','worldId','ruleModuleId','state','lifecycleRevision'];
const scheduleKeys=['worldId','ruleModuleId','worldRevision','generation','nextSourceCheckAtSeconds','nextSettlementAtSeconds','settledCount','lastSettledBoundarySeconds','state'];
const compareId=(a,b)=>a<b?-1:a>b?1:0;

export function createDueStreetPlanner({readStreets,readSchedule,clock}={}){
 if([readStreets,readSchedule,clock].some(fn=>typeof fn!=='function'))throw new TypeError('trusted synchronous street, schedule and server clock ports required');
 function plan(){
  const now=clock();
  if(!sec(now))fail('PLATFORM_CLOCK_INVALID');
  const rows=readStreets();
  if(!Array.isArray(rows))fail('STREET_CATALOG_INVALID');
  const ids=new Set(),worlds=new Set(),active=[];
  // Validate whole catalog before touching any schedule reader.
  for(const s of rows){
   if(!exact(s,streetKeys)||!streetId(s.operatingStreetId)||!uuid(s.worldId)||!isStreetRule(s.ruleModuleId)||
      !['active','initializing','closed'].includes(s.state)||!positive(s.lifecycleRevision)||
      ids.has(s.operatingStreetId)||worlds.has(s.worldId))fail('STREET_CATALOG_INVALID');
   ids.add(s.operatingStreetId);worlds.add(s.worldId);
   if(s.state==='active')active.push(Object.freeze({...s}));
  }
  const due=[],deferred=[],blocked=[];
  for(const s of active){
   const identity={operatingStreetId:s.operatingStreetId,worldId:s.worldId};
   let v;
   try{v=readSchedule(s)}catch{blocked.push(Object.freeze({...identity,reason:'SOURCE_SCHEDULE_UNAVAILABLE'}));continue}
   if(!exact(v,scheduleKeys)||v.worldId!==s.worldId||v.ruleModuleId!==s.ruleModuleId||
      !positive(v.worldRevision)||!positive(v.generation)||
      v.state!=='verified'||!sec(v.nextSourceCheckAtSeconds)||!sec(v.nextSettlementAtSeconds)||
      !sec(v.settledCount)||(v.lastSettledBoundarySeconds!==null&&!sec(v.lastSettledBoundarySeconds))||
      (v.settledCount===0?v.lastSettledBoundarySeconds!==null:v.lastSettledBoundarySeconds===null)||
      (v.lastSettledBoundarySeconds!==null&&v.nextSettlementAtSeconds<=v.lastSettledBoundarySeconds)){
    blocked.push(Object.freeze({...identity,reason:'SOURCE_SCHEDULE_UNVERIFIED'}));continue;
   }
   // A deadline is supplied by D after reviewing the source gate (including
   // strict inequality). E never derives it from mtime or the period formula.
   const result=Object.freeze({...identity,ruleModuleId:s.ruleModuleId,lifecycleRevision:s.lifecycleRevision,
    expectedWorldRevision:v.worldRevision,expectedGeneration:v.generation,
    nextSourceCheckAtSeconds:v.nextSourceCheckAtSeconds,nextSettlementAtSeconds:v.nextSettlementAtSeconds,
    settledCount:v.settledCount,lastSettledBoundarySeconds:v.lastSettledBoundarySeconds,
    sourceCheckDue:now>=v.nextSourceCheckAtSeconds,settlementDeadlineReached:now>=v.nextSettlementAtSeconds});
   // A reached settlement deadline alone is not authorization to enter the
   // original Turn. D decides trigger, internal order and commit at execution.
   (result.sourceCheckDue?due:deferred).push(result);
  }
  due.sort((a,b)=>a.nextSourceCheckAtSeconds-b.nextSourceCheckAtSeconds||compareId(a.operatingStreetId,b.operatingStreetId));
  return Object.freeze({observedAtSeconds:now,due:Object.freeze(due),deferred:Object.freeze(deferred),blocked:Object.freeze(blocked)});
 }
 return Object.freeze({plan});
}
