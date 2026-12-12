/** B67: scoped normal-player boarding/race-registration effects.
 * D/E own real CoLock, actor, clock, common observations and publication.
 * This module only projects source stages; no IO, cash debit, RNG or CAS.
 */
import {createHash} from 'node:crypto';
import {projectDragonEntry,reviewDragonEntryConfig} from './original-r4-dragon-entry.mjs';
import {reviewDragonWriteDispatchSources,projectDragonWriteDispatch} from './original-r4-dragon-dispatch.mjs';
const reviews=new WeakMap();
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const pos=x=>nat(x)&&x>0;
const text=x=>typeof x==='string',nonempty=x=>text(x)&&x.length>0;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const fail=m=>{throw new RangeError('Scoped dragon entry: '+m)};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
const pins={config:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0',auth:'e7a8add7b0291901e71fe797783b664dff1568a0',handler:'3d995cc43a0c55c35903595ed2eb57805ece1578',detail:'9a551012de3a3f380288010fe402a14e6ce096c0',readA:'01110533ae1a223f687f13b02f0aaeebd30c3155',readB:'1b13a1a855490c80c88b0fa117676c68b6440753',readC:'f363bcdab6022581976b6b99dd5e095b51f5f238',writer:'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee'};
export function reviewScopedDragonEntry(s){
 for(const [k,sha] of Object.entries(pins)){
  const v=s?.[k];if(!text(v)||createHash('sha1').update('blob '+Buffer.byteLength(v)+'\0').update(v).digest('hex')!==sha)fail('source drift '+k);
 }
 const dispatch=reviewDragonWriteDispatchSources({wrapper:s.wrapper,dragon:s.dragon});
 const entry=reviewDragonEntryConfig(s.dragon);
 const token=Object.freeze({committable:false});reviews.set(token,{dispatch,entry});return token;
}
export function parseScopedDragonEntryCommand(body){
 if(!exact(body,['expectedRevision','command'])||!nat(body.expectedRevision)||!plain(body.command))fail('exact command envelope');
 const c=body.command;
 if(c.kind==='ent'){
  if(!exact(c,['kind','dr','ent'])||!pos(c.dr)||!pos(c.ent))fail('boarding selection');
 }else if(c.kind==='torace'){
  if(!exact(c,['kind','dr','rcode','jock','str'])||!pos(c.dr)||![0,1].includes(c.rcode)||!nat(c.jock)||![0,1,2,3].includes(c.str))fail('race selection');
 }else fail('command kind');
 return structuredClone(body);
}
export function materializeScopedDragonEntryEffect({review,world,actor,commonScope,common,observedAtSeconds,body}={}){
 const r=reviews.get(review),{expectedRevision,command}=parseScopedDragonEntryCommand(body);
 if(!r||world?.schema!=='akimono.memory-world.v2'||!nonempty(world.worldId)||!nonempty(world.streetId)||
    !nat(world.revision)||world.revision!==expectedRevision||!nat(world.nowSeconds)||!nat(observedAtSeconds)||observedAtSeconds<world.nowSeconds||
    !Array.isArray(world.shops)||world.shops.some(s=>!plain(s)||!nat(s.id)||s.id<100||!nat(s.status))||new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('current committed world');
 const shops=world.shops.filter(s=>s.status===1);
 if(!actor||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.revision!==expectedRevision||!nonempty(actor.ownerName)||
    !shops.some(s=>s.id===actor.shopId&&s.name===actor.ownerName))fail('trusted owner scope');
 if(!exact(commonScope,['namespace','version','sourceStreetCode'])||!nonempty(commonScope.namespace)||
    !(nat(commonScope.version)||nonempty(commonScope.version))||!text(commonScope.sourceStreetCode)||!/^[A-Za-z][A-Za-z0-9_]*$/.test(commonScope.sourceStreetCode))fail('trusted common scope');
 if(common==null)return deny();
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,observedAtSeconds,namespace:commonScope.namespace,version:commonScope.version,sourceStreetCode:commonScope.sourceStreetCode};
 if(!exact(common,[...Object.keys(scope),'files'])||Object.entries(scope).some(([k,v])=>common[k]!==v))fail('common version or street mismatch');
 const racing=command.kind==='torace',raceFile=racing?'dra-rd'+command.rcode:null,withJockey=racing&&command.jock!==0;
 const required=['dra-dr','dra-st',...(racing?['dra-rc',raceFile]:[]),...(withJockey?['dra-jk']:[])];
 if(!exact(common.files,required))fail('exact common file observation');
 for(const f of Object.values(common.files)){
  if(exact(f,['status'])&&['unknown','absent'].includes(f.status))continue;
  if(!exact(f,['status','bytes','mtime'])||f.status!=='present'||!text(f.bytes)||!nat(f.mtime))fail('common file evidence');
 }
 if(Object.values(common.files).some(f=>f.status==='unknown'))return deny();
 // ReadRace initializes a missing file to 0,0,0; an existing empty file
 // is not that observation. Do not silently normalize a corrupt header.
 if(racing&&common.files[raceFile].status==='present'&&common.files[raceFile].bytes==='')return deny();
 const bytes=k=>common.files[k]?.status==='present'?common.files[k].bytes:'';
 const e=projectDragonEntry({review:r.entry,street:scope.sourceStreetCode,activeShopIds:shops.map(s=>s.id),actorId:actor.shopId,
  dragonText:bytes('dra-dr'),stableText:bytes('dra-st'),ranchText:bytes('dra-rc'),jockeyText:bytes('dra-jk'),raceText:bytes(raceFile),command});
 const expected=[...(withJockey?['jockey-stage']:[]),...(racing?['race-stage']:[]),'dragon-stage','common-commit'];
 if(!Array.isArray(e.drawBounds)||e.drawBounds.length!==0||!Array.isArray(e.payments)||e.payments.length!==0||
    JSON.stringify(e.publicationIntent)!==JSON.stringify(expected)||e.stableText!==bytes('dra-st')||e.ranchText!==bytes('dra-rc')||
    (!withJockey&&e.jockeyText!==bytes('dra-jk'))||(!racing&&e.raceText!==''))fail('source effect mismatch');
 const operations=[
  ...(withJockey?[{kind:'write-stage',file:'dra-jk',bytes:e.jockeyText}]:[]),
  ...(racing?[{kind:'write-stage',file:raceFile,bytes:e.raceText}]:[]),
  {kind:'write-stage',file:'dra-dr',bytes:e.dragonText},
  {kind:'common-commit'}
 ];
 const dispatch=projectDragonWriteDispatch({review:r.dispatch,mode:'dredit'});
 return {ok:true,code:'DRAGON_ENTRY_SOURCE_EFFECT',committable:false,worldStateWritten:false,dataWrite:false,
  expectedCommon:structuredClone(common),scope:{...scope,shopId:actor.shopId},payments:[],drawBounds:[],
  shops:structuredClone(world.shops),operations,requiresCleanCommonStage:true,atomic:false,
  stages:[...dispatch.trace.slice(0,5),...operations.map(o=>o.kind),...dispatch.trace.slice(5)]};
}
