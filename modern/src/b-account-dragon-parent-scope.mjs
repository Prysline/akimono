/** B68: scoped retirement/breeding with original log renewal.
 * No IO, RNG generation, local debit, actor issuance, CAS or publisher.
 * Retirement log live renames precede the heredity draw and parent stage.
 */
import {createHash} from 'node:crypto';
import {projectDragonParent} from './original-r4-dragon-parent.mjs';
import {projectDragonLogRenewal} from './original-r4-dragon-log-rotation.mjs';
import {reviewDragonWriteDispatchSources,projectDragonWriteDispatch} from './original-r4-dragon-dispatch.mjs';
const reviews=new WeakMap();
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const pos=x=>nat(x)&&x>0;
const text=x=>typeof x==='string',nonempty=x=>text(x)&&x.length>0;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const fail=m=>{throw new RangeError('Scoped dragon parent: '+m)};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
const pins={config:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0',auth:'e7a8add7b0291901e71fe797783b664dff1568a0',handler:'4030330b0a2faf4d45158dbee22df62c91870ca7',parentView:'6dd166a653715e3aa24bb303dff399b0299012b1',name:'ae3b3a862fc78b8775795ed88d5d1911861b3d80',log:'e60cda027c87de25585ee59bf64a4cb24b9d1476',detail:'9a551012de3a3f380288010fe402a14e6ce096c0',readA:'01110533ae1a223f687f13b02f0aaeebd30c3155',readB:'1b13a1a855490c80c88b0fa117676c68b6440753',readC:'f363bcdab6022581976b6b99dd5e095b51f5f238',writer:'0abc25f24ea6bd06576d5d1ba31eeb82419a2fee'};
export function reviewScopedDragonParent(s){
 for(const [k,sha] of Object.entries(pins)){
  const v=s?.[k];if(!text(v)||createHash('sha1').update('blob '+Buffer.byteLength(v)+'\0').update(v).digest('hex')!==sha)fail('source drift '+k);
 }
 const dispatch=reviewDragonWriteDispatchSources({wrapper:s.wrapper,dragon:s.dragon});
 const match=/@NG_SHOP_NAME\s*=\s*qw\(([^)]+)\)/.exec(s.config);
 if(!match)fail('source name list');
 const token=Object.freeze({committable:false});reviews.set(token,{dispatch,ngNames:match[1].trim().split(/\s+/),expireSeconds:36*3600});return token;
}
export function parseScopedDragonParentCommand(body){
 if(!exact(body,['expectedRevision','command'])||!nat(body.expectedRevision)||!plain(body.command))fail('exact command envelope');
 const c=body.command;
 if(c.kind==='retire'){
  if(!exact(c,['kind','dr','check'])||!pos(c.dr)||c.check!=='retire')fail('retirement selection');
 }else if(c.kind==='preg'){
  if(!exact(c,['kind','dr','pr','name'])||!pos(c.dr)||!pos(c.pr)||!nonempty(c.name))fail('breeding selection');
 }else fail('command kind');
 return structuredClone(body);
}
export function materializeScopedDragonParentEffect({review,world,actor,commonScope,common,observedAtSeconds,draws,body}={}){
 const r=reviews.get(review),{expectedRevision,command}=parseScopedDragonParentCommand(body);
 if(!r||world?.schema!=='akimono.memory-world.v2'||!nonempty(world.worldId)||!nonempty(world.streetId)||
    !nat(world.revision)||world.revision!==expectedRevision||!nat(world.nowSeconds)||!pos(observedAtSeconds)||observedAtSeconds<world.nowSeconds||
    !Array.isArray(world.shops)||world.shops.some(s=>!plain(s)||!nat(s.id)||s.id<100||!nat(s.status))||new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('current committed world');
 const shops=world.shops.filter(s=>s.status===1);
 if(!actor||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.revision!==expectedRevision||!nonempty(actor.ownerName)||
    !shops.some(s=>s.id===actor.shopId&&s.name===actor.ownerName))fail('trusted owner scope');
 if(!exact(commonScope,['namespace','version','sourceStreetCode'])||!nonempty(commonScope.namespace)||
    !(nat(commonScope.version)||nonempty(commonScope.version))||!text(commonScope.sourceStreetCode)||!/^[A-Za-z][A-Za-z0-9_]*$/.test(commonScope.sourceStreetCode))fail('trusted common scope');
 if(common==null)return deny();
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,observedAtSeconds,namespace:commonScope.namespace,version:commonScope.version,sourceStreetCode:commonScope.sourceStreetCode};
 if(!exact(common,[...Object.keys(scope),'files'])||Object.entries(scope).some(([k,v])=>common[k]!==v))fail('common version or street mismatch');
 // Retirement uses an explicit conservative log read set, even when the
 // eventual prize is below the parent threshold. No log operation is invented.
 const retiring=command.kind==='retire',logs=['dra-log0','dra-log1','dra-log2'];
 const required=['dra-dr','dra-pr',...(retiring?logs:[])];
 if(!exact(common.files,required))fail('exact common file observation');
 for(const f of Object.values(common.files)){
  if(exact(f,['status'])&&['unknown','absent'].includes(f.status))continue;
  if(!exact(f,['status','bytes','mtime'])||f.status!=='present'||!text(f.bytes)||!nat(f.mtime))fail('common file evidence');
 }
 if(Object.values(common.files).some(f=>f.status==='unknown'))return deny();
 const bytes=k=>common.files[k]?.status==='present'?common.files[k].bytes:'';
 const e=projectDragonParent({street:scope.sourceStreetCode,activeShopIds:shops.map(s=>s.id),actorId:actor.shopId,now:observedAtSeconds,
  dragonText:bytes('dra-dr'),parentText:bytes('dra-pr'),command,draws,ngNames:r.ngNames});
 const expected=[...(e.newLogText?['dragon-log-stage']:[]),...(e.parentChanged?['parent-stage']:[]),'dragon-stage','common-commit'];
 const b=e.drawBounds;
 if(!Array.isArray(b)||b.length!==draws.length||!Array.isArray(e.payments)||e.payments.length!==0||
    JSON.stringify(e.publicationIntent)!==JSON.stringify(expected)||(!e.parentChanged&&e.parentText!==bytes('dra-pr'))||
    (retiring?(e.parentChanged?b.length!==1||b[0]!==95||!e.newLogText:b.length!==0||e.newLogText):
      !e.parentChanged||e.newLogText||b.length!==10||b[0]!==2||b[1]!==5||b[8]!==10||b[9]!==3||
      b.slice(2,8).some(n=>!nat(n))))fail('source effect mismatch');
 const live=Object.fromEntries(logs.map(k=>[k,common.files[k]?.status==='present'?{text:bytes(k),mtime:common.files[k].mtime}:null]));
 const renewal=projectDragonLogRenewal({now:observedAtSeconds,expireSeconds:r.expireSeconds,live,stagedText:null,queue:e.newLogText?[e.newLogText]:[]});
 const logOps=renewal.operations.map(o=>o.kind==='write-stage'?{kind:o.kind,file:o.file,bytes:o.text}:{...o});
 const operations=[...logOps,...(e.parentChanged?[{kind:'write-stage',file:'dra-pr',bytes:e.parentText}]:[]),
  {kind:'write-stage',file:'dra-dr',bytes:e.dragonText},{kind:'common-commit'}];
 const dispatch=projectDragonWriteDispatch({review:r.dispatch,mode:'predit'});
 // Caller owns actual draw consumption. Source retirement draws only after
 // log renewal succeeds; breeding draws before any stage. This index is a
 // boundary in the ordered operations, NOT permission to pre-consume RNG.
 return {ok:true,code:'DRAGON_PARENT_SOURCE_EFFECT',committable:false,worldStateWritten:false,dataWrite:false,
  expectedCommon:structuredClone(common),scope:{...scope,shopId:actor.shopId},payments:[],drawBounds:[...b],
  drawBeforeOperation:b.length?logOps.length:null,shops:structuredClone(world.shops),operations,requiresCleanCommonStage:true,atomic:false,
  stages:[...dispatch.trace.slice(0,5),...operations.map(o=>o.kind),...dispatch.trace.slice(5)]};
}
