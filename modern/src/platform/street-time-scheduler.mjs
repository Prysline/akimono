/** Trusted in-process timer. It only asks which streets are due and submits
 * them one at a time; D alone reads its clock, decides whether a source Turn
 * is due and commits it. Nothing here computes game time or a settlement. */
const longestWait=30000,shortestWait=1000,refusedWait=60000;
const quiet=new Set(['SOURCE_TURN_NOT_DUE','REVISION_CONFLICT','PLATFORM_ADMIN_BUSY']);

export function createStreetTimeScheduler({operate,operator,report=()=>{},clock=Date.now,
 setTimer=setTimeout,clearTimer=clearTimeout}={}){
 if([operate,report,clock,setTimer,clearTimer].some(fn=>typeof fn!=='function'))throw new TypeError('trusted time ports required');
 // A refused street is retried less often, and each reason is told only once.
 const refused=new Map();
 let timer=null,running=null,closed=false;
 function refuse(id,code){
  if(quiet.has(code))return;
  // A street without a shop is normal; it only waits for an owner.
  if(code!=='SOURCE_STREET_VACANT'&&refused.get(id)?.code!==code)report({operatingStreetId:id,ok:false,code});
  refused.set(id,{code,until:clock()+refusedWait});
 }
 async function pass(){
  let plan;
  try{plan=await operate('due',operator)}catch(error){refuse(null,error?.code??'PLATFORM_TIME_FAILED');return longestWait}
  refused.delete(null);
  for(const row of plan.blocked)refuse(row.operatingStreetId,row.reason);
  for(const row of plan.due){
   const id=row.operatingStreetId;
   if(closed)return longestWait;
   if(refused.get(id)?.until>clock())continue;
   try{
    const result=await operate('source-time',operator,{operatingStreetId:id,
     expectedRevision:row.expectedWorldRevision,expectedGeneration:row.expectedGeneration});
    if(result.ok){refused.delete(id);report({operatingStreetId:id,ok:true,code:result.code})}
    else refuse(id,result.code);
   }catch(error){refuse(id,error?.code??'PLATFORM_TIME_FAILED')}
  }
  const next=Math.min(...plan.deferred.map(row=>row.nextSourceCheckAtSeconds*1000-clock()),longestWait);
  // A lost race or a street that just moved is looked at again soon.
  return Math.max(shortestWait,plan.due.some(row=>!refused.has(row.operatingStreetId))?shortestWait:next);
 }
 function arm(wait){
  if(closed)return;
  timer=setTimer(()=>{timer=null;running=pass().then(arm).finally(()=>{running=null})},wait);
 }
 arm(0);
 return Object.freeze({
  /** Resolves once a submission already under way has finished. */
  async close(){closed=true;if(timer!==null)clearTimer(timer);timer=null;await running}
 });
}
