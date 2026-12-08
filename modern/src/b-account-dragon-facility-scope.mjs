/** B64: compose existing paid dragon facility effects with common-file
 * observations. E/D own the global namespace/version, real CoLock, trusted
 * actor/time/RNG/name policy, IO, partial publication and recovery.
 * No payment is collected here. Live append/rename is NOT atomic with stage.
 */
import {createHash} from 'node:crypto';
import {reviewDragonWriteDispatchSources,projectDragonWriteDispatch} from './original-r4-dragon-dispatch.mjs';
import {reviewDragonRanchProducer,projectDragonRanchNew} from './original-r4-dragon-ranch-producer.mjs';
import {reviewDragonFacilityProducer,projectDragonFacility} from './original-r4-dragon-facility-producer.mjs';
import {projectDragonLogRenewal} from './original-r4-dragon-log-rotation.mjs';
const reviews=new WeakMap();
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=x=>Number.isSafeInteger(x)&&x>=0,pos=x=>nat(x)&&x>0,id=x=>nat(x)&&x>=100;
const text=x=>typeof x==='string',nonempty=x=>text(x)&&x.length>0;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const fail=m=>{throw new RangeError('Scoped dragon facility: '+m)};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
const filesByKind={'ranch-new':'dra-rc','stable-new':'dra-st','stable-large':'dra-st','jockey-new':'dra-jk'};
const modes={'ranch-new':'rcedit','stable-new':'stedit','stable-large':'stedit','jockey-new':'jkedit'};
const logs=['dra-log0','dra-log1','dra-log2'];
export function reviewScopedDragonFacility(s){
 for(const [k,sha] of Object.entries({config:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0',auth:'e7a8add7b0291901e71fe797783b664dff1568a0'})){
  const v=s?.[k];if(!text(v)||createHash('sha1').update('blob '+Buffer.byteLength(v)+'\0').update(v).digest('hex')!==sha)fail('source drift '+k);
 }
 const dispatch=reviewDragonWriteDispatchSources({wrapper:s.wrapper,dragon:s.dragon});
 const ranch=reviewDragonRanchProducer({handler:s.ranch,config:s.dragon,reader:s.readB,writer:s.writer,pay:s.pay});
 const facility=reviewDragonFacilityProducer({stable:s.stable,jockey:s.jockey,config:s.dragon,reader:s.readA,writer:s.writer,pay:s.pay});
 const token=Object.freeze({committable:false});reviews.set(token,{dispatch,ranch,facility,expireSeconds:36*3600});return token;
}
export function parseScopedDragonFacilityCommand(body){
 if(!exact(body,['expectedRevision','command'])||!nat(body.expectedRevision)||!plain(body.command))fail('exact command envelope');
 const c=body.command;
 if(!Object.hasOwn(filesByKind,c.kind))fail('command kind');
 if(c.kind==='stable-large'){
  if(!exact(c,['kind','lar'])||!nat(c.lar)||c.lar>5)fail('enlargement selection');
 }else if(!exact(c,c.kind==='stable-new'?['kind','name','emp']:['kind','name'])||!nonempty(c.name)||
   (c.kind==='stable-new'&&(!nat(c.emp)||c.emp>5)))fail('facility selection');
 return structuredClone(body);
}
export function materializeScopedDragonFacilityEffect({review,world,actor,commonScope,common,observedAtSeconds,draws,checkNGName,body}={}){
 const r=reviews.get(review),{expectedRevision,command}=parseScopedDragonFacilityCommand(body);
 if(!r||world?.schema!=='akimono.memory-world.v2'||!nonempty(world.worldId)||!nonempty(world.streetId)||
    !nat(world.revision)||world.revision!==expectedRevision||!nat(world.nowSeconds)||!pos(observedAtSeconds)||observedAtSeconds<world.nowSeconds||
    !Array.isArray(world.shops)||world.shops.some(s=>!plain(s)||!id(s.id)||!nat(s.status))||new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('current committed world');
 const shops=world.shops.filter(s=>s.status===1);
 if(!actor||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.revision!==expectedRevision||!nonempty(actor.ownerName)||
    !shops.some(s=>s.id===actor.shopId&&s.name===actor.ownerName))fail('trusted owner scope');
 if(!exact(commonScope,['namespace','version','sourceStreetCode'])||!nonempty(commonScope.namespace)||
    !(nat(commonScope.version)||nonempty(commonScope.version))||!text(commonScope.sourceStreetCode)||!/^[A-Za-z][A-Za-z0-9_]*$/.test(commonScope.sourceStreetCode))fail('trusted common scope');
 if(!Array.isArray(draws)||draws.length!==(command.kind==='stable-new'?3:command.kind==='jockey-new'?2:0)||draws.some(x=>!Number.isFinite(x)||x<0||x>=1)||typeof checkNGName!=='function')fail('trusted source RNG and name policy');
 if(common==null)return deny();
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,observedAtSeconds,namespace:commonScope.namespace,version:commonScope.version,sourceStreetCode:commonScope.sourceStreetCode};
 if(!exact(common,[...Object.keys(scope),'files'])||Object.entries(scope).some(([k,v])=>common[k]!==v))fail('common version or street mismatch');
 const facility=filesByKind[command.kind],payment='drapay-'+scope.sourceStreetCode;
 const names=[facility,payment,...logs];
 if(!exact(common.files,names))fail('exact common file observation');
 for(const f of Object.values(common.files)){
  if(exact(f,['status'])&&['unknown','absent'].includes(f.status))continue;
  if(!exact(f,['status','bytes','mtime'])||f.status!=='present'||!text(f.bytes)||!nat(f.mtime))fail('common file evidence');
 }
 if(Object.values(common.files).some(f=>f.status==='unknown'))return deny();
 const bytes=k=>common.files[k].status==='absent'?'':common.files[k].bytes;
 const ctx={street:scope.sourceStreetCode,shops,actorId:actor.shopId,now:observedAtSeconds,payoutText:bytes(payment),command,checkNGName};
 const e=command.kind==='ranch-new'?projectDragonRanchNew({...ctx,reviewed:r.ranch,ranchText:bytes(facility)}):
  projectDragonFacility({...ctx,reviewed:r.facility,facilityText:bytes(facility),draws});
 // The frozen ranch handler has no rand calls and its older producer has
 // no drawBounds field. Explicitly adapt that branch; do not mask a missing
 // or incorrect RNG trace from stable/jockey producers.
 const drawBounds=command.kind==='ranch-new'?[]:e.drawBounds;
 if(!Array.isArray(drawBounds)||drawBounds.length!==draws.length||drawBounds.some(n=>n!==15))fail('source RNG trace');
 // Verify the existing producer only appends one original payment row.
 // Do not turn it into a whole-file replacement or an immediate money debit.
 if(e.payoutText!==bytes(payment)+e.payment.bytes||e.payment.street!==scope.sourceStreetCode||e.payment.shopId!==actor.shopId)fail('source payment suffix');
 const live=Object.fromEntries(logs.map(k=>[k,common.files[k].status==='absent'?null:{text:bytes(k),mtime:common.files[k].mtime}]));
 // New normal request starts with a clean temporary log and empty DLOG;
 // D must establish that precondition under its real common lock/recovery.
 const renewal=projectDragonLogRenewal({now:observedAtSeconds,expireSeconds:r.expireSeconds,live,stagedText:null,queue:e.logText?[e.logText]:[]});
 const operations=[
  {kind:'append-live',file:payment,bytes:e.payment.bytes,openFailure:'source-continues-without-append'},
  {kind:'write-stage',file:facility,bytes:e.ranchText??e.facilityText},
  ...renewal.operations.map(o=>o.kind==='write-stage'?{kind:o.kind,file:o.file,bytes:o.text}:{...o}),
  {kind:'common-commit'}
 ];
 const dispatch=projectDragonWriteDispatch({review:r.dispatch,mode:modes[command.kind]});
 return {ok:true,code:'DRAGON_FACILITY_SOURCE_EFFECT',committable:false,worldStateWritten:false,dataWrite:false,
  expectedCommon:structuredClone(common),scope:{...scope,shopId:actor.shopId},payment:structuredClone(e.payment),drawBounds,
  // Source CheckUserPass updates lastlogin transiently, but slime-s has no DataWrite.
  shops:structuredClone(world.shops),operations,requiresCleanCommonStage:true,atomic:false,
  stages:[...dispatch.trace.slice(0,5),...operations.map(o=>o.kind),...dispatch.trace.slice(5)]};
}
