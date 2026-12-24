/** B72: due Race1–3 progress projection, with trusted under-lock scope.
 * No scheduler, credentials, actual RNG, IO, local publication or shared CAS.
 * E/D supply authoritative directory, common observations, clock and admission.
 */
import {createHash} from 'node:crypto';
import {reviewDragonDispatchSources,projectDragonDispatch} from './original-r4-dragon-dispatch.mjs';
import {reviewRaceProgressConfig,projectRaceProgress} from './original-r4-dragon-race-progress.mjs';
const reviews=new WeakMap();
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=x=>Number.isSafeInteger(x)&&x>=0, pos=x=>nat(x)&&x>0, shopId=x=>nat(x)&&x>=100;
const text=x=>typeof x==='string',nonempty=x=>text(x)&&x.length>0;
const town=s=>text(s)&&/^[A-Za-z][A-Za-z0-9_]*$/.test(s)&&s!=='constructor'&&s!=='prototype';
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const fail=m=>{throw new RangeError('Scoped dragon race progress: '+m)};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
const baseFiles=['dr-last','dra-rd0','dra-rd1','dra-rlog0','dra-rlog1'];
const pins={auth:'e7a8add7b0291901e71fe797783b664dff1568a0',handler:'4085a0743b1a8e59d2d1eb0da62ca5af222f9f75',readA:'01110533ae1a223f687f13b02f0aaeebd30c3155',readB:'1b13a1a855490c80c88b0fa117676c68b6440753',readC:'f363bcdab6022581976b6b99dd5e095b51f5f238',writer:'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee',log:'e60cda027c87de25585ee59bf64a4cb24b9d1476'};
export function reviewScopedDragonRaceProgress(s){
 for(const [k,sha] of Object.entries(pins)){
  const v=s?.[k];if(!text(v)||createHash('sha1').update('blob '+Buffer.byteLength(v)+'\0').update(v).digest('hex')!==sha)fail('source drift '+k);
 }
 const dispatch=reviewDragonDispatchSources({wrapper:s.wrapper,dragon:s.dragon,config:s.config});
 const token=Object.freeze({committable:false});reviews.set(token,{dispatch,progress:reviewRaceProgressConfig(s.dragon)});return token;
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
export function materializeScopedDragonRaceProgressEffect({review,world,admission,commonScope,common,observedAtSeconds,prelockDrLast,draws,translate}={}){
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
 if(!plain(common.files)||!exact(common.files,baseFiles))fail('exact common file observation');
 for(const f of Object.values(common.files))observation(f);
 observation(prelockDrLast);
 if(Object.values(common.files).some(f=>f.status==='unknown')||prelockDrLast.status!=='present'||common.files['dr-last'].status!=='present')return deny();
 const clock=common.files['dr-last'];
 if(prelockDrLast.bytes!==clock.bytes||prelockDrLast.mtime!==clock.mtime)return deny();
 const drTime=parseClock(clock);
 const dispatch=projectDragonDispatch({review:r.dispatch,now:observedAtSeconds,drTime});
 if(dispatch.dispatch!=='race')return deny();
 // The full frozen slime wrapper leaves the source global $i undefined
 // (numeric index zero). Never accept a caller-supplied commentary index.
 const dir=common.activeByStreet;
 if(!plain(dir)||!Object.keys(dir).every(t=>town(t)&&Array.isArray(dir[t])&&dir[t].every(shopId)&&new Set(dir[t]).size===dir[t].length)||
    !Object.hasOwn(dir,scope.sourceStreetCode)||dir[scope.sourceStreetCode].length!==activeShopIds.length||
    activeShopIds.some(id=>!dir[scope.sourceStreetCode].includes(id)))fail('trusted directory');
 const bytes=k=>common.files[k].status==='present'?common.files[k].bytes:'';
 const raceByCode=[bytes('dra-rd0'),bytes('dra-rd1')];
 const raceLogByCode=[0,1].map(c=>common.files['dra-rlog'+c].status==='present'?bytes('dra-rlog'+c):null);
 const selected='dra-rd'+dispatch.raceCode;
 if(common.files[selected].status!=='present'||!(/^[123],(?:[0-9]|1[01]),[01]$/.test(bytes(selected).split('\n')[0])))return deny();
 const e=projectRaceProgress({review:r.progress,now:observedAtSeconds,drTime,raceByCode,raceLogByCode,draws,sourceGlobalIndex:0,imageURL:'./image',imageExt:'.png',...(translate?{translate}:{})});
 if(e.raceCode!==dispatch.raceCode||e.payments.length!==0||!e.commentaryAppend||
    e.raceLogByCode[e.raceCode]!==((raceLogByCode[e.raceCode]??'')+e.commentaryAppend))fail('source effect mismatch');
 // The reviewed translation context is the identity/source-text oracle;
 // raw commentary is internal evidence, not sanitized browser HTML.
 const operations=e.drawBounds.map((bound,ordinal)=>({kind:'draw',bound,ordinal}));
 operations.push({kind:'append-live',file:'dra-rlog'+e.raceCode,bytes:e.commentaryAppend,openFailure:'source-continues-without-append'},
  {kind:'write-stage',file:selected,bytes:e.raceByCode[e.raceCode]},
  {kind:'write-stage',file:'dr-last',bytes:e.drLastText},{kind:'common-commit'},{kind:'common-unlock'});
 return {ok:true,code:'DRAGON_RACE_PROGRESS_SOURCE_EFFECT',committable:false,atomic:false,worldStateWritten:false,dataWrite:false,
  requiresCleanCommonStage:true,requiresUnderLockClockRecheck:true,expectedCommon:structuredClone(common),scope,admission:structuredClone(admission),
  shops:structuredClone(world.shops),raceCode:e.raceCode,phase:e.phase,drawBounds:[...e.drawBounds],payments:[],
  rankedDragonIds:[...e.rankedDragonIds],nextDrTime:[...e.drTime],operations,
  commentaryContext:'frozen-source-text-undefined-global-i',commentaryIsTrustedHtml:false,
  stages:[...dispatch.trace.slice(0,5),...operations.map(o=>o.kind),...dispatch.trace.slice(5)]};
}
