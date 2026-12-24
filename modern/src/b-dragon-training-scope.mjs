/** B69: due source training projection, with trusted under-lock scope.
 * No scheduler, credentials, actual RNG, IO, local publication or shared CAS.
 * E/D supply authoritative directory, common observations, clock and admission.
 */
import {createHash} from 'node:crypto';
import {reviewDragonDispatchSources,projectDragonDispatch} from './original-r4-dragon-dispatch.mjs';
import {projectDragonTrainingApprovedAWithTrace} from './original-r4-dragon-training.mjs';
import {projectDragonLogRenewal} from './original-r4-dragon-log-rotation.mjs';
const reviews=new WeakMap();
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=x=>Number.isSafeInteger(x)&&x>=0, pos=x=>nat(x)&&x>0, shopId=x=>nat(x)&&x>=100;
const text=x=>typeof x==='string',nonempty=x=>text(x)&&x.length>0;
const town=s=>text(s)&&/^[A-Za-z][A-Za-z0-9_]*$/.test(s)&&s!=='constructor'&&s!=='prototype';
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const fail=m=>{throw new RangeError('Scoped dragon training: '+m)};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
const logs=['dra-log0','dra-log1','dra-log2'];
const baseFiles=['dr-last','dra-dr','dra-st','dra-rc',...logs];
const pins={auth:'e7a8add7b0291901e71fe797783b664dff1568a0',handler:'e1b7319efb20ff56b5a2a04783906ca3b649bf2e',readA:'01110533ae1a223f687f13b02f0aaeebd30c3155',readB:'1b13a1a855490c80c88b0fa117676c68b6440753',writer:'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee',log:'e60cda027c87de25585ee59bf64a4cb24b9d1476'};
export function reviewScopedDragonTraining(s){
 for(const [k,sha] of Object.entries(pins)){
  const v=s?.[k];if(!text(v)||createHash('sha1').update('blob '+Buffer.byteLength(v)+'\0').update(v).digest('hex')!==sha)fail('source drift '+k);
 }
 const dispatch=reviewDragonDispatchSources({wrapper:s.wrapper,dragon:s.dragon,config:s.config});
 const token=Object.freeze({committable:false});reviews.set(token,{dispatch,expireSeconds:36*3600});return token;
}
function observation(f){
 if(exact(f,['status'])&&['unknown','absent'].includes(f.status))return;
 if(!exact(f,['status','bytes','mtime'])||f.status!=='present'||!text(f.bytes)||!nat(f.mtime))fail('common file evidence');
}
function parseClock(f){
 const m=/^@DRTIME=\(([1-9]\d*),([1-9]\d*),([1-9]\d*)\);\n1;\n$/.exec(f.bytes);
 if(!m||!m.slice(1).map(Number).every(pos))fail('canonical dr-last required');
 return m.slice(1).map(Number);
}
export function materializeScopedDragonTrainingEffect({review,world,admission,commonScope,common,observedAtSeconds,prelockDrLast,draws}={}){
 const r=reviews.get(review);
 if(!r||world?.schema!=='akimono.memory-world.v2'||!nonempty(world.worldId)||!nonempty(world.streetId)||
    !nat(world.revision)||!nat(world.nowSeconds)||!pos(observedAtSeconds)||observedAtSeconds<world.nowSeconds||
    !Array.isArray(world.shops)||world.shops.some(s=>!plain(s)||!shopId(s.id)||!nat(s.status))||new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('current committed world');
 const shops=world.shops.filter(s=>s.status===1),activeShopIds=shops.map(s=>s.id);
 const actorKeys=['worldId','streetId','revision','kind'];
 if(!admission||admission.worldId!==world.worldId||admission.streetId!==world.streetId||admission.revision!==world.revision||
    !(admission.kind==='guest'?exact(admission,actorKeys):admission.kind==='player'&&exact(admission,[...actorKeys,'shopId','ownerName'])&&nonempty(admission.ownerName)&&shops.some(s=>s.id===admission.shopId&&s.name===admission.ownerName)))fail('trusted guest-allowed admission');
 if(!exact(commonScope,['namespace','version','sourceStreetCode'])||!nonempty(commonScope.namespace)||
    !(nat(commonScope.version)||nonempty(commonScope.version))||!town(commonScope.sourceStreetCode))fail('trusted common scope');
 if(common==null)return deny();
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,observedAtSeconds,namespace:commonScope.namespace,version:commonScope.version,sourceStreetCode:commonScope.sourceStreetCode};
 if(!exact(common,[...Object.keys(scope),'files','activeByStreet'])||Object.entries(scope).some(([k,v])=>common[k]!==v))fail('common version or street mismatch');
 if(!plain(common.files)||!baseFiles.every(k=>Object.hasOwn(common.files,k)))fail('exact common file observation');
 for(const f of Object.values(common.files))observation(f);
 observation(prelockDrLast);
 if(Object.values(common.files).some(f=>f.status==='unknown')||prelockDrLast.status!=='present'||common.files['dr-last'].status!=='present')return deny();
 const clock=common.files['dr-last'];
 if(prelockDrLast.bytes!==clock.bytes||prelockDrLast.mtime!==clock.mtime)return deny();
 const drTime=parseClock(clock);
 const dispatch=projectDragonDispatch({review:r.dispatch,now:observedAtSeconds,drTime});
 if(dispatch.dispatch!=='training')return deny();
 const dir=common.activeByStreet;
 if(!plain(dir)||!Object.keys(dir).every(t=>town(t)&&Array.isArray(dir[t])&&dir[t].every(shopId)&&new Set(dir[t]).size===dir[t].length))fail('trusted directory');
 const bytes=k=>common.files[k]?.status==='present'?common.files[k].bytes:'';
 // Canonical row validation remains in the source producer. Derive only the
 // conservative required payout read set here (all referenced dragon/stable towns).
 const towns=new Set();
 for(const [k,index] of [['dra-dr',5],['dra-st',3]])for(const line of bytes(k).split('\n').slice(0,-1)){
  const t=line.split(',')[index];if(!town(t))fail('source town');towns.add(t);
 }
 const required=[...baseFiles,...[...towns].map(t=>'drapay-'+t)];
 if(!exact(common.files,required))fail('exact common file observation');
 const payoutByStreet=Object.fromEntries([...towns].filter(t=>common.files['drapay-'+t].status==='present').map(t=>[t,bytes('drapay-'+t)]));
 const e=projectDragonTrainingApprovedAWithTrace({street:scope.sourceStreetCode,activeShopIds,now:observedAtSeconds,drTime,dragonText:bytes('dra-dr'),stableText:bytes('dra-st'),ranchText:bytes('dra-rc'),payoutByStreet,draws,activeByStreet:dir});
 const operations=[];let di=0,pi=0;const nextPay={...payoutByStreet};
 for(const v of e.sourceExecutionTrace){
  if(v.kind==='draw'&&v.ordinal===di&&v.bound===e.drawBounds[di]){operations.push({...v});di++;continue;}
  if(v.kind!=='payment'||v.ordinal!==pi)fail('source trace order');
  const p=e.sourcePayments[pi++];if(p.ordinal!==v.ordinal)fail('source payment ordinal');
  if(p.disposition==='quarantine'){operations.push({kind:'quarantine-payment-evidence',payment:{...p,reason:e.quarantinedPayments.find(q=>q.ordinal===p.ordinal)?.reason}});continue;}
  if(p.disposition!=='settle'||!Object.hasOwn(common.files,'drapay-'+p.street)||!dir[p.street]?.includes(p.shopId))fail('source payment scope');
  nextPay[p.street]=(nextPay[p.street]??'')+p.bytes;
  operations.push({kind:'append-live',file:'drapay-'+p.street,bytes:p.bytes,sourceOrdinal:p.ordinal,openFailure:'source-continues-without-append'});
 }
 if(di!==e.drawBounds.length||pi!==e.sourcePayments.length||Object.keys(nextPay).length!==Object.keys(e.payoutByStreet).length||Object.entries(nextPay).some(([k,v])=>e.payoutByStreet[k]!==v)||e.ranchText!==bytes('dra-rc'))fail('source effect mismatch');
 const live=Object.fromEntries(logs.map(k=>[k,common.files[k].status==='present'?{text:bytes(k),mtime:common.files[k].mtime}:null]));
 const renewal=projectDragonLogRenewal({now:observedAtSeconds,expireSeconds:r.expireSeconds,live,stagedText:null,queue:e.newLogText?[e.newLogText]:[]});
 operations.push({kind:'write-stage',file:'dra-dr',bytes:e.dragonText},...(e.stableChanged?[{kind:'write-stage',file:'dra-st',bytes:e.stableText}]:[]),{kind:'write-stage',file:'dr-last',bytes:e.drLastText},...renewal.operations.map(o=>o.kind==='write-stage'?{kind:o.kind,file:o.file,bytes:o.text}:{...o}),{kind:'common-commit'},{kind:'common-unlock'});
 return {ok:true,code:'DRAGON_TRAINING_SOURCE_EFFECT',committable:false,atomic:false,worldStateWritten:false,dataWrite:false,requiresCleanCommonStage:true,requiresUnderLockClockRecheck:true,
  expectedCommon:structuredClone(common),scope,admission:structuredClone(admission),shops:structuredClone(world.shops),drawBounds:[...e.drawBounds],sourcePayments:structuredClone(e.sourcePayments),quarantinedPayments:structuredClone(e.quarantinedPayments),nextDrTime:[...e.drTime],operations,
  stages:[...dispatch.trace.slice(0,5),...operations.map(o=>o.kind),...dispatch.trace.slice(5)]};
}
