/** D191 private common namespace publication candidate.
 * One physical box authority, never a per-street save. Trusted composition
 * only; no HTTP, platform binding, street lock acquisition or legacy import.
 */
import fs,{constants as c} from 'node:fs';
import path from 'node:path';
import {createHash,createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {reviewVersionedPostal,projectVersionedPostal} from './b-account-postal-scope.mjs';
import {parseLetterBox} from './original-r4-letter-box.mjs';

const legacySchema='akimono.d-common-box.v1', anchoredSchema='akimono.d-common-box.anchored.v1', maxBytes=1024*1024, maxVersion=256;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const hex=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const text=s=>typeof s==='string'&&s.length>0;
const plain=o=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype;
const exact=(o,k)=>plain(o)&&Reflect.ownKeys(o).length===k.length&&k.every(n=>{const d=Object.getOwnPropertyDescriptor(o,n);return d?.enumerable&&Object.hasOwn(d,'value')});
const fail=m=>{throw new Error('D191 COMMON '+m)};
const hash=b=>createHash('sha256').update(b).digest('hex');
const exists=p=>{try{fs.lstatSync(p);return true}catch(e){if(e.code==='ENOENT')return false;throw e}};
function directory(p){const st=fs.lstatSync(p);if(!st.isDirectory()||st.isSymbolicLink())fail('real directory required');}
function syncDir(p){const fd=fs.openSync(p,c.O_RDONLY|(c.O_DIRECTORY??0)|(c.O_NOFOLLOW??0));try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}}
function readRegular(p){
 const b=fs.lstatSync(p);if(!b.isFile()||b.nlink!==1||b.size>maxBytes)fail('regular bounded file required');
 const fd=fs.openSync(p,c.O_RDONLY|(c.O_NOFOLLOW??0)|(c.O_NONBLOCK??0));
 try{
  const st=fs.fstatSync(fd);if(!st.isFile()||st.nlink!==1||st.ino!==b.ino||st.dev!==b.dev||st.size!==b.size)fail('file identity changed');
  const bytes=fs.readFileSync(fd);if(bytes.length!==st.size)fail('file size changed');
  return {bytes,mtime:Math.floor(st.mtimeMs/1000)};
 }finally{fs.closeSync(fd)}
}
function utf8(b){const s=b.toString('utf8');if(!Buffer.from(s).equals(b))fail('invalid UTF-8');return s;}
const readJson=p=>JSON.parse(utf8(readRegular(p).bytes));
function writeNew(p,bytes,mtime){
 if(Buffer.byteLength(bytes)>maxBytes)fail('bounded file required');
 const fd=fs.openSync(p,c.O_WRONLY|c.O_CREAT|c.O_EXCL|(c.O_NOFOLLOW??0),0o600);
 try{fs.writeFileSync(fd,bytes);if(mtime!==undefined)fs.futimesSync(fd,mtime,mtime);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
}
const bodyKeys=['schema','namespace','version','parent','box','operation'];
const opKeys=['world','actor','sourceStreetCode','directory','body','localeTitle'];
export function createCommonBoxPublisher({directory:location,namespace,key,sources,readContext,localize,createFresh=false,anchor=null,recovery=null,assertCurrentContext=null}={}){
 if(typeof location!=='string'||!path.isAbsolute(location)||!text(namespace)||namespace.length>128||
    !(key instanceof Uint8Array)||key.byteLength!==32||typeof readContext!=='function'||typeof localize!=='function'||typeof createFresh!=='boolean')fail('trusted construction required');
 // The optional anchor is a trusted external monotonic CAS provider, not
 // another box store. Anchored roots use a distinct signed schema: omitting
 // the provider on reopen cannot downgrade their verification.
 if(anchor!==null&&(!exact(anchor,['read','advance'])||typeof anchor.read!=='function'||typeof anchor.advance!=='function'))fail('trusted common anchor contract');
 const anchorRead=anchor===null?null:anchor.read.bind(anchor),anchorAdvance=anchor===null?null:anchor.advance.bind(anchor);
 if(recovery!==null&&(!anchorRead||createFresh||!exact(recovery,['expectedVersion','expectedDigest','assertExclusive'])||
    !nat(recovery.expectedVersion)||recovery.expectedVersion>maxVersion||!hex(recovery.expectedDigest)||
    typeof recovery.assertExclusive!=='function'))fail('trusted offline recovery contract');
 // D198: a trusted synchronous observation fence, not a new transaction,
 // anchor, lease, or client input. Recovery must not consult live context.
 if(assertCurrentContext!==null&&(!anchorRead||recovery!==null||typeof assertCurrentContext!=='function'))fail('trusted current context fence');
 const checkContext=()=>{if(assertCurrentContext!==null)assertCurrentContext();};
 const recoveryRequest=recovery===null?null:Object.freeze({...recovery});
 const schema=anchor===null?legacySchema:anchoredSchema;
 const point=a=>a===null?null:{namespace,version:a.version,digest:a.digest};
 function readAnchor(){
  const a=anchorRead(namespace);
  if(a!==null&&(!exact(a,['namespace','version','digest'])||a.namespace!==namespace||!nat(a.version)||a.version>maxVersion||!hex(a.digest)))fail('COMMON_ANCHOR_INVALID');
  return a===null?null:structuredClone(a);
 }
 function checkAnchor(a){
  if(anchorRead&&!isDeepStrictEqual(readAnchor(),point(a)))fail('COMMON_ANCHOR_MISMATCH');
 }
 function advanceAnchor(prior,next){
  if(!anchorRead)return;
  const expected=point(prior),target=point(next);
  if(next.version!==(prior===null?0:prior.version+1))fail('COMMON_ANCHOR_SEQUENCE');
  if(anchorAdvance({namespace,expected:structuredClone(expected),next:structuredClone(target)})!==true)fail('COMMON_ANCHOR_CAS_REJECTED');
  checkAnchor(next);
 }
 const root=path.resolve(location),gens=path.join(root,'generations'),lock=path.join(root,'common.lock'),pointer=path.join(root,'current.json');
 const journal=path.join(lock,'pending.json');
 const secret=Buffer.from(key),review=reviewVersionedPostal(sources);
 const mac=(domain,v)=>createHmac('sha256',secret).update(JSON.stringify([domain,v])).digest('hex');
 function sign(domain,value){return {value,mac:mac(domain,value)};}
 function verify(domain,envelope){
  if(!exact(envelope,['value','mac'])||!hex(envelope.mac)||!timingSafeEqual(Buffer.from(envelope.mac,'hex'),Buffer.from(mac(domain,envelope.value),'hex')))fail('signature mismatch');
  return envelope.value;
 }
 function checkRoot(){directory(root);directory(gens);}
 function getPointer(){
  const p=verify('pointer',readJson(pointer));
  if(!exact(p,['schema','namespace','version','digest'])||p.schema!==schema||p.namespace!==namespace||!nat(p.version)||p.version>maxVersion||!hex(p.digest))fail('pointer scope');
  return p;
 }
 function readGeneration(digest){
  if(!hex(digest))fail('generation digest');
  const loc=path.join(gens,digest);directory(loc);
  const record=verify('record',readJson(path.join(loc,'record.json')));
  if(!exact(record,bodyKeys)||record.schema!==schema||record.namespace!==namespace||hash(JSON.stringify(record))!==digest||
    !nat(record.version)||record.version>maxVersion||!(record.parent===null||hex(record.parent)))fail('generation scope');
  const m=record.box;
  let box;
  if(exact(m,['status'])&&m.status==='absent'){
   if(record.version!==0||record.parent!==null||record.operation!==null)fail('absence only fresh genesis');
   box={status:'absent'};
  }else{
   if(!exact(m,['status','sha256','size','mtime'])||m.status!=='present'||!hex(m.sha256)||!nat(m.size)||m.size>maxBytes||!nat(m.mtime)||
      record.version===0||!hex(record.parent)||!exact(record.operation,opKeys))fail('physical box metadata');
   const f=readRegular(path.join(loc,'box.cgi')),bytes=utf8(f.bytes);
   if(f.bytes.length!==m.size||hash(f.bytes)!==m.sha256||f.mtime!==m.mtime)fail('box bytes or clock mismatch');
   parseLetterBox(bytes);box={status:'present',bytes,mtime:m.mtime};
  }
  const expected=box.status==='present'?['box.cgi','record.json']:['record.json'];
  if(!isDeepStrictEqual(fs.readdirSync(loc).sort(),expected))fail('generation layout mismatch');
  return {record,box,digest,version:record.version};
 }
 function project(prior,op,locale){
  const commonScope={namespace,version:prior.version,sourceStreetCode:op.sourceStreetCode};
  const {world,actor,directory,body}=op;
  const common={...commonScope,worldId:world.worldId,streetId:world.streetId,revision:world.revision,nowSeconds:world.nowSeconds,sourceName:'box',box:structuredClone(prior.box),directory};
  return projectVersionedPostal({review,world,actor,commonScope,common,body,localize:locale});
 }
 function verifyTransition(prior,next){
  const op=next.record.operation;
  if(next.version!==prior.version+1||next.record.parent!==prior.digest||next.box.status!=='present'||
     !['send','delete','inbox'].includes(op.body?.command?.kind)||!(op.localeTitle===null||typeof op.localeTitle==='string'))fail('lineage mismatch');
  let used=false;
  const p=project(prior,op,k=>{if(k!=='（無題）'||op.localeTitle===null||used)fail('locale replay');used=true;return op.localeTitle;});
  if((op.localeTitle!==null)!==used||p.ok!==true||p.committable!==false||p.dataWrite!==false||p.commonWrite?.sourceName!=='box'||
    p.commonWrite.bytes!==next.box.bytes||op.world.nowSeconds!==next.box.mtime)fail('source replay mismatch');
 }
 function readLocked(){
  checkRoot();const p=getPointer(),chain=[];let d=p.digest,v=p.version;
  for(;;){
   const a=readGeneration(d);if(a.version!==v)fail('lineage version mismatch');chain.push(a);
   if(v===0){if(a.record.parent!==null||a.box.status!=='absent')fail('genesis mismatch');break;}
   d=a.record.parent;v--;
  }
  for(let i=chain.length-1;i>0;i--)verifyTransition(chain[i],chain[i-1]);
  return chain[0];
 }
 function readAnchoredLocked(){
  const a=readLocked();checkAnchor(a);return a;
 }
 function readCommitted(){
  checkRoot();if(exists(lock))fail('BUSY_OR_RECOVERY_REQUIRED');
  const a=readAnchoredLocked();
  checkAnchor(a);
  if(exists(lock)||getPointer().digest!==a.digest)fail('STALE_COMMON_OBSERVATION');
  checkContext();
  return {namespace,version:a.version,digest:a.digest,box:structuredClone(a.box)};
 }
 function withLock(fn){
  checkRoot();try{fs.mkdirSync(lock,{mode:0o700})}catch(e){if(e.code==='EEXIST')fail('BUSY_OR_RECOVERY_REQUIRED');throw e;}
  syncDir(root); // Failure retains the lock; never reclaim a potentially live owner.
  let published=false,result;
  const release=()=>{fs.rmdirSync(lock);syncDir(root)};
  try{result=fn(()=>{published=true});}
  catch(e){
   if(published)throw new Error('D191 COMMON PUBLICATION_UNCERTAIN',{cause:e});
   release();throw e;
  }
  try{release()}catch(e){throw new Error('D191 COMMON LOCK_RELEASE_UNCERTAIN',{cause:e})}
  return result;
 }
 function stage(record,box){
  const digest=hash(JSON.stringify(record)),target=path.join(gens,digest),tmp=path.join(gens,'.stage-'+randomUUID());
  if(exists(target))fail('existing generation requires review');
  fs.mkdirSync(tmp,{mode:0o700});
  try{
   writeNew(path.join(tmp,'record.json'),JSON.stringify(sign('record',record)));
   if(box.status==='present')writeNew(path.join(tmp,'box.cgi'),box.bytes,box.mtime);
   syncDir(tmp);fs.renameSync(tmp,target);syncDir(gens);
  }finally{if(exists(tmp))fs.rmSync(tmp,{recursive:true,force:true})}
  return readGeneration(digest);
 }
 function writePending(prior,a){
  // Signed intent is durable before the pointer moves. Only the original
  // writer, under common.lock, may record this already staged transition.
  const value={schema,namespace,prior:point(prior),next:point(a)};
  writeNew(journal,JSON.stringify(sign('pending',value)));syncDir(lock);
 }
 function clearPending(){fs.unlinkSync(journal);syncDir(lock);}
 function publish(prepareGeneration,mark,prior=null){
  // The last external pre-publication anchor read can itself observe or
  // cause configuration drift. Fence after it, before any staging IO.
  // No external context callback after the durable pointer move: preserve
  // a successful receipt and the existing uncertain-publication protocol.
  checkAnchor(prior);checkContext();
  const a=prepareGeneration();
  if(anchorRead){
   // From here an interrupted intent must be retained, even if the pointer
   // has not yet moved. Do not silently discard ambiguous preparation.
   mark();writePending(prior,a);
  }
  const tmp=path.join(root,'.pointer-'+randomUUID());
  try{
   writeNew(tmp,JSON.stringify(sign('pointer',{schema,namespace,version:a.version,digest:a.digest})));
   fs.renameSync(tmp,pointer);mark();syncDir(root);
   const actual=readLocked();if(actual.digest!==a.digest)fail('publication readback mismatch');
   // Pointer is now durable, but no receipt/unlock until the independent
   // anchor advances and is read back. Any uncertainty retains common.lock.
   // No fallback to an older signed pointer and no automatic re-send.
   advanceAnchor(prior,a);
   if(anchorRead)clearPending();
  }finally{if(exists(tmp))fs.unlinkSync(tmp)}
  return a;
 }
 function prepare(prior,body,phase){
  const ctx=readContext({namespace,version:prior.version,phase});
  if(!plain(ctx)||!plain(ctx.world)||!plain(ctx.actor)||!Array.isArray(ctx.world.shops))fail('trusted current context');
  const w=ctx.world,a=ctx.actor;
  // Only source-required fields. Never store raw user.cgi, passwords or full
  // game snapshots in the global common lineage.
  const world={schema:w.schema,worldId:w.worldId,streetId:w.streetId,revision:w.revision,nowSeconds:w.nowSeconds,shops:w.shops.map(s=>({id:s.id,status:s.status,name:s.name,shopname:s.shopname}))};
  const actor={worldId:a.worldId,streetId:a.streetId,revision:a.revision,shopId:a.shopId,ownerName:a.ownerName};
  const op=structuredClone({world,actor,sourceStreetCode:ctx.sourceStreetCode,directory:ctx.directory,body,localeTitle:null});
  const p=project(prior,op,k=>{if(k!=='（無題）'||op.localeTitle!==null)fail('source locale call');const s=localize(k);if(typeof s!=='string')fail('source locale result');op.localeTitle=s;return s;});
  return {op,p};
 }
 function commit(prior,{op,p},mark){
  if(p.ok!==true)return p;
  if(p.committable!==false||p.dataWrite!==false)fail('source effect boundary');
  if(p.commonWrite===null)return {ok:true,namespace,version:prior.version,receipt:null,view:p.responseAfterPublication};
  if(p.commonWrite?.sourceName!=='box'||prior.version>=maxVersion)fail('unreviewed common publication scope');
  const bytes=p.commonWrite.bytes,mtime=op.world.nowSeconds;
  if(typeof bytes!=='string'||!nat(mtime)||Buffer.byteLength(bytes)>maxBytes)fail('physical box bound');
  parseLetterBox(bytes);
  const record={schema,namespace,version:prior.version+1,parent:prior.digest,box:{status:'present',sha256:hash(bytes),size:Buffer.byteLength(bytes),mtime},operation:op};
  const next=publish(()=>{const a=stage(record,{status:'present',bytes,mtime});verifyTransition(prior,a);return a;},mark,prior);
  return {ok:true,namespace,version:next.version,receipt:{sourceName:'box',previousVersion:prior.version,version:next.version,digest:next.digest,reloadVerified:true},view:p.responseAfterPublication};
 }
 function runPostal(input){
  if(!exact(input,['expectedVersion','body'])||!nat(input.expectedVersion)||!exact(input.body,['expectedRevision','command'])||
    !plain(input.body.command)||!['send','delete','inbox'].includes(input.body.command.kind))fail('private postal envelope');
  const body=structuredClone(input.body),expected=input.expectedVersion;
  const check=prior=>{if(prior.version!==expected)fail('STALE_COMMON_VERSION');};
  if(body.command.kind!=='inbox'){
   return withLock(mark=>{const a=readAnchoredLocked();check(a);return commit(a,prepare(a,body,'early-locked'),mark);});
  }
  const a=readCommitted();check(a);const plan=prepare(a,body,'pre-read');
  if(plan.p.ok!==true)return plan.p;
  if(plan.p.commonWrite===null){
   if(readCommitted().digest!==a.digest)fail('STALE_COMMON_OBSERVATION');
   return {ok:true,namespace,version:a.version,receipt:null,view:plan.p.responseAfterPublication};
  }
  return withLock(mark=>{
   const current=readAnchoredLocked();check(current);
   if(current.digest!==a.digest)fail('STALE_COMMON_OBSERVATION');
   const confirmed=prepare(current,body,'late-locked');
   if(!isDeepStrictEqual(confirmed,plan))fail('STALE_COMMON_CONTEXT');
   return commit(current,confirmed,mark);
  });
 }
 function recoverPublished(){
  // Offline maintenance only: caller must exclude ALL ordinary writers and
  // any other maintenance process for the complete synchronous operation.
  // A callback is a trusted boundary, not a lock or proof of exclusion.
  const guard=()=>{if(recoveryRequest.assertExclusive({namespace,directory:root})!==true)fail('RECOVERY_EXCLUSIVE_REQUIRED');};
  guard();checkRoot();directory(lock);
  if(!isDeepStrictEqual(fs.readdirSync(lock),['pending.json']))fail('RECOVERY_PENDING_REQUIRED');
  const intent=verify('pending',readJson(journal));
  if(!exact(intent,['schema','namespace','prior','next'])||intent.schema!==schema||intent.namespace!==namespace)fail('RECOVERY_INTENT_SCOPE');
  const next=readLocked();
  // Never promote a merely staged generation, never repair a rolled-back
  // pointer, never guess from directory enumeration. Full source replay has
  // already validated the exact current generation and its ancestors.
  if(next.version!==recoveryRequest.expectedVersion||next.digest!==recoveryRequest.expectedDigest||
     !isDeepStrictEqual(intent.next,point(next)))fail('RECOVERY_CURRENT_MISMATCH');
  const prior=next.version===0?null:readGeneration(next.record.parent);
  if(!isDeepStrictEqual(intent.prior,point(prior))||(prior!==null&&prior.version+1!==next.version))fail('RECOVERY_PRIOR_MISMATCH');
  const actual=readAnchor(),already=isDeepStrictEqual(actual,point(next));
  if(!already&&!isDeepStrictEqual(actual,point(prior)))fail('RECOVERY_ANCHOR_MISMATCH');
  // Re-establish durability of the existing pointer and intent before
  // touching the independent anchor. No game command is replayed as IO,
  // no new generation or transaction receipt is constructed.
  syncDir(lock);syncDir(root);guard();
  if(!already)advanceAnchor(prior,next);else checkAnchor(next);
  guard();const verified=readLocked();
  if(verified.digest!==next.digest)fail('RECOVERY_CURRENT_MISMATCH');
  checkAnchor(verified);
  // Failure after clearing the journal can leave an empty lock: that
  // situation deliberately remains outside this narrow recovery contract.
  clearPending();fs.rmdirSync(lock);syncDir(root);
  return Object.freeze({namespace,version:next.version,digest:next.digest,anchorAdvanced:!already,
    recovered:true,transactionReceipt:false});
 }
 if(recoveryRequest!==null)return recoverPublished();
 if(createFresh){
  // Explicit fresh root, never infer absence from missing/corrupt current.
  checkAnchor(null); // Never adopt or reset an existing external namespace.
  checkContext();
  fs.mkdirSync(root,{mode:0o700});syncDir(path.dirname(root));fs.mkdirSync(gens,{mode:0o700});syncDir(root);
  withLock(mark=>publish(()=>stage({schema,namespace,version:0,parent:null,box:{status:'absent'},operation:null},{status:'absent'}),mark));
 }else readCommitted();
 return Object.freeze({readCommitted,runPostal});
}
