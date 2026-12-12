/** E2 local metadata candidate only. Never opens or modifies a D world save. */
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {AsyncLocalStorage} from 'node:async_hooks';
import {createPlatformRegistry} from './registry.mjs';

const FORMAT='akimono.platform.street-intents.v1',ACTIVE_FORMAT='akimono.platform.street-intents.v2';
const FILE='street-intents.json',LOCK='.street-intents-lock',MAX_BYTES=1024*1024;
const KEYS=['operatingStreetId','settingsVersionId','ruleModuleId','worldId'];
const RECEIPT_KEYS=[...KEYS,'generation','revision'];
const fail=code=>{throw Object.assign(new Error(code),{code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d&&d.enumerable&&Object.hasOwn(d,'value')});
const same=(a,b)=>a&&b&&KEYS.every(k=>a[k]===b[k]);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const sha=text=>createHash('sha256').update(text,'utf8').digest('hex');
const pick=o=>Object.freeze(Object.fromEntries(KEYS.map(k=>[k,o[k]])));
function validateIdentity(o){
 if(!exact(o,KEYS))fail('INVALID_STREET_INTENT');
 // The existing fixed-version validator is used only as a pure codec, not as an authority.
 const token={},validator=createPlatformRegistry({authorizeAdministrator:x=>x===token});
 const valid=validator.validateStreetRequest(token,{operatingStreetId:o.operatingStreetId,settingsVersionId:o.settingsVersionId,worldId:o.worldId});
 if(!same(valid,o))fail('INVALID_STREET_INTENT');
 return pick(o);
}
function validateReceipt(o,identity){
 if(!exact(o,RECEIPT_KEYS)||!same(o,identity)||!positive(o.generation)||!positive(o.revision))fail('INVALID_STREET_RECEIPT');
 return Object.freeze({...identity,generation:o.generation,revision:o.revision});
}
function validateSnapshot(revision,rows){
 if(!Number.isSafeInteger(revision)||revision<0||!Array.isArray(rows))fail('INVALID_STREET_INTENT_STORE');
 const streets=new Set(),worlds=new Set();let verified=0,activated=0;
 const clean=rows.map(row=>{
  const basic=exact(row,[...KEYS,'state','receipt']),
   active=exact(row,[...KEYS,'state','receipt','activationReceipt','lifecycleRevision']);
  if(!basic&&!active)fail('INVALID_STREET_INTENT');
  if(active!==(row.state==='active'))fail('INVALID_STREET_INTENT');
  const identity=validateIdentity(pick(row));
  if(streets.has(identity.operatingStreetId)||worlds.has(identity.worldId))fail('INVALID_STREET_INTENT_STORE');
  streets.add(identity.operatingStreetId);worlds.add(identity.worldId);
  if(row.state==='pending'&&row.receipt===null)return Object.freeze({...identity,state:'pending',receipt:null});
  if(!['verified','active'].includes(row.state))fail('INVALID_STREET_INTENT');
  verified++;
  const receipt=validateReceipt(row.receipt,identity);
  if(row.state==='verified')return Object.freeze({...identity,state:'verified',receipt});
  // First activation only. No closure, reopen, or settings-change policy.
  // A previously operated world cannot be adopted as a newly active street.
  const activationReceipt=validateReceipt(row.activationReceipt,identity);
  if(row.lifecycleRevision!==1||activationReceipt.generation!==receipt.generation||
     activationReceipt.revision!==receipt.revision)fail('INVALID_STREET_ACTIVATION');
  activated++;
  return Object.freeze({...identity,state:'active',receipt,activationReceipt,lifecycleRevision:1});
 });
 if(revision!==clean.length+verified+activated)fail('INVALID_STREET_INTENT_STORE');
 return Object.freeze({revision,rows:Object.freeze(clean)});
}
function encode(snapshot){
 const body={format:snapshot.rows.some(r=>r.state==='active')?ACTIVE_FORMAT:FORMAT,revision:snapshot.revision,rows:snapshot.rows};
 const raw=JSON.stringify({...body,checksum:sha(JSON.stringify(body))})+'\n';
 if(Buffer.byteLength(raw)>MAX_BYTES)fail('STREET_INTENT_STORE_TOO_LARGE');
 return raw;
}
function readVerified(file){
 const first=fs.lstatSync(file);
 if(!first.isFile()||first.isSymbolicLink()||first.nlink!==1||first.size>MAX_BYTES||
    (process.platform!=='win32'&&(first.mode&0o077)!==0))fail('UNSAFE_STREET_INTENT_FILE');
 // A regular file may be exchanged for a FIFO after lstat; never wait for a writer.
 const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0)|(fs.constants.O_NONBLOCK??0));
 let raw;
 try{
  const st=fs.fstatSync(fd);
  const same=(a,b)=>a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mode===b.mode&&
   a.nlink===b.nlink&&a.uid===b.uid&&a.gid===b.gid&&a.mtimeMs===b.mtimeMs&&a.ctimeMs===b.ctimeMs;
  if(!st.isFile()||!same(first,st)||st.nlink!==1||st.size>MAX_BYTES||
     (process.platform!=='win32'&&(st.mode&0o077)!==0))fail('UNSAFE_STREET_INTENT_FILE');
  // Bound reads to the inspected size plus one byte. A concurrent grow,
  // replacement or metadata change must not authenticate stale descriptor bytes.
  const bytes=Buffer.alloc(st.size+1);
  let size=0,n;
  while(size<bytes.length&&(n=fs.readSync(fd,bytes,size,bytes.length-size,null))>0)size+=n;
  if(size!==st.size||!same(st,fs.fstatSync(fd))||!same(st,fs.lstatSync(file)))
   fail('UNSAFE_STREET_INTENT_FILE');
  raw=bytes.subarray(0,size).toString('utf8');
 }finally{fs.closeSync(fd)}
 if(Buffer.byteLength(raw)>MAX_BYTES)fail('STREET_INTENT_STORE_TOO_LARGE');
 const wire=JSON.parse(raw);
 if(!exact(wire,['format','revision','rows','checksum'])||![FORMAT,ACTIVE_FORMAT].includes(wire.format))fail('INVALID_STREET_INTENT_STORE');
 const snapshot=validateSnapshot(wire.revision,wire.rows);
 if(encode(snapshot)!==raw)fail('INVALID_STREET_INTENT_STORE');
 return {raw,snapshot};
}
function syncDirectory(directory){
 // As in D v2, Windows directory fsync is not supported; do not claim equivalent crash durability.
 if(process.platform==='win32')return;
 const fd=fs.openSync(directory,fs.constants.O_RDONLY);
 try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
}

export function createFileStreetIntentStore({directory,mode}={}){
 if(typeof directory!=='string'||!directory.trim()||!['create','open'].includes(mode))fail('EXPLICIT_STREET_INTENT_STORE_REQUIRED');
 const dir=path.resolve(directory),file=path.join(dir,FILE),lock=path.join(dir,LOCK);
 const st=fs.lstatSync(dir);
 if(!st.isDirectory()||st.isSymbolicLink()||(process.platform!=='win32'&&(st.mode&0o077)!==0))fail('UNSAFE_STREET_INTENT_DIRECTORY');
 try{fs.mkdirSync(lock,{mode:0o700})}catch(error){if(error.code==='EEXIST')fail('STREET_INTENT_STORE_LOCKED');throw error}
 const lockStat=fs.lstatSync(lock),scope=new AsyncLocalStorage(),leases=new Map();
 let closed=false,fenced=false,publicationUncertain=false,current=null,raw=null;
 function ownLock(){
  const live=fs.lstatSync(dir);
  if(!live.isDirectory()||live.isSymbolicLink()||live.dev!==st.dev||live.ino!==st.ino||
     (process.platform!=='win32'&&(live.mode&0o077)!==0))fail('STREET_INTENT_DIRECTORY_CHANGED');
  const s=fs.lstatSync(lock);
  if(!s.isDirectory()||s.isSymbolicLink()||s.dev!==lockStat.dev||s.ino!==lockStat.ino)fail('STREET_INTENT_LOCK_LOST');
 }
 function release(){ownLock();fs.rmdirSync(lock);syncDirectory(dir)}
 function ready(){
  if(closed)fail('STREET_INTENT_STORE_CLOSED');
  if(fenced)fail('STREET_INTENT_RECOVERY_REQUIRED');
  try{ownLock()}catch{fenced=true;fail('STREET_INTENT_RECOVERY_REQUIRED')}
 }
 function readCurrent(){
  ready();
  try{
   if(JSON.stringify(fs.readdirSync(dir).sort())!==JSON.stringify([LOCK,FILE].sort()))fail('STREET_INTENT_DIRECTORY_CHANGED');
   if(readVerified(file).raw!==raw)fail('STREET_INTENT_STORE_CHANGED');
  }
  catch{fenced=true;fail('STREET_INTENT_RECOVERY_REQUIRED')}
  return current;
 }
 function publish(snapshot){
  const next=encode(snapshot),tmp=path.join(dir,'.street-intents-'+randomUUID()+'.tmp');
  let created=false,attempted=false,tempStat=null;
  const assertNamespace=names=>{
   ownLock();
   if(JSON.stringify(fs.readdirSync(dir).sort())!==JSON.stringify(names.sort()))fail('STREET_INTENT_DIRECTORY_CHANGED');
  };
  const assertOwnedTemp=()=>{
   const live=fs.lstatSync(tmp);
   if(!tempStat||!live.isFile()||live.isSymbolicLink()||live.nlink!==1||live.dev!==tempStat.dev||live.ino!==tempStat.ino)
    fail('UNSAFE_STREET_INTENT_FILE');
  };
  try{
   const fd=fs.openSync(tmp,fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_WRONLY|(fs.constants.O_NOFOLLOW??0),0o600);
   created=true;
   try{tempStat=fs.fstatSync(fd);fs.writeFileSync(fd,next,'utf8');fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
   // The earlier readCurrent check predates temp preparation. Detect intervening
   // namespace or registry changes rather than replacing foreign bytes.
   try{
    assertNamespace(raw===null?[LOCK,path.basename(tmp)]:[LOCK,FILE,path.basename(tmp)]);
    if(raw!==null&&readVerified(file).raw!==raw)fail('STREET_INTENT_STORE_CHANGED');
    assertOwnedTemp();
    if(readVerified(tmp).raw!==next)fail('STREET_INTENT_RELOAD_MISMATCH');
    ownLock();
   }catch{fenced=true;publicationUncertain=true;fail('STREET_INTENT_RECOVERY_REQUIRED')}
   attempted=true;fs.renameSync(tmp,file);syncDirectory(dir);
   assertNamespace([LOCK,FILE]);
   const checked=readVerified(file);
   if(checked.raw!==next)fail('STREET_INTENT_RELOAD_MISMATCH');
   current=checked.snapshot;raw=checked.raw;
  }catch(error){
   if(attempted){fenced=true;publicationUncertain=true;fail('STREET_INTENT_PUBLICATION_UNCERTAIN')}
   if(publicationUncertain)throw error;
   if(created){try{ownLock();assertOwnedTemp();fs.unlinkSync(tmp)}catch{fenced=true;publicationUncertain=true;fail('STREET_INTENT_RECOVERY_REQUIRED')}}
   throw error;
  }
 }
 try{
  syncDirectory(dir);
  const names=fs.readdirSync(dir).sort();
  const expected=(mode==='create'?[LOCK]:[LOCK,FILE]).sort();
  if(JSON.stringify(names)!==JSON.stringify(expected))fail('STREET_INTENT_DIRECTORY_NOT_EXPECTED');
  if(mode==='create')publish(validateSnapshot(0,[]));
  else {const checked=readVerified(file);current=checked.snapshot;raw=checked.raw}
 }catch(error){if(!publicationUncertain){try{release()}catch{/* preserve unknown lock for operator inspection */}}throw error}
 async function withStreetLease(id,action){
  ready();
  if(typeof id!=='string'||!/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(id)||typeof action!=='function'||scope.getStore())fail('INVALID_STREET_LEASE');
  const before=leases.get(id)??Promise.resolve();
  let releaseLease;const queued=new Promise(resolve=>{releaseLease=resolve});leases.set(id,queued);
  await before;
  const ticket={id,active:true};
  try{ready();return await scope.run(ticket,action)}
  finally{ticket.active=false;releaseLease();if(leases.get(id)===queued)leases.delete(id)}
 }
 function leased(id){
  ready();const t=scope.getStore();
  if(!t?.active||t.id!==id)fail('STREET_LEASE_REQUIRED');
 }
 function reserve(input){
  const identity=validateIdentity(input);leased(identity.operatingStreetId);
  const snap=readCurrent(),prior=snap.rows.find(r=>r.operatingStreetId===identity.operatingStreetId);
  if(prior){if(!same(prior,identity))fail('STREET_INTENT_CONFLICT');return prior}
  if(snap.rows.some(r=>r.worldId===identity.worldId))fail('WORLD_ALREADY_RESERVED');
  publish(validateSnapshot(snap.revision+1,[...snap.rows,{...identity,state:'pending',receipt:null}]));
  return current.rows.find(r=>r.operatingStreetId===identity.operatingStreetId);
 }
 function complete(input,receipt){
  const identity=validateIdentity(input);leased(identity.operatingStreetId);
  const snap=readCurrent(),prior=snap.rows.find(r=>r.operatingStreetId===identity.operatingStreetId);
  if(!same(prior,identity)||prior.state!=='pending')fail('STREET_INTENT_CONFLICT');
  const verified=validateReceipt(receipt,identity);
  publish(validateSnapshot(snap.revision+1,snap.rows.map(row=>row===prior?{...identity,state:'verified',receipt:verified}:row)));
  return current.rows.find(r=>r.operatingStreetId===identity.operatingStreetId);
 }
 // Trusted service calls this only after inspecting the live managed D
 // publisher under the same street lease. No game mutation occurs here.
 function activate(input,receipt){
  const identity=validateIdentity(input);leased(identity.operatingStreetId);
  const snap=readCurrent(),prior=snap.rows.find(r=>r.operatingStreetId===identity.operatingStreetId);
  if(!same(prior,identity)||!['verified','active'].includes(prior.state))fail('STREET_INITIALIZATION_REQUIRED');
  const observed=validateReceipt(receipt,identity);
  if(prior.state==='active'){
   if(observed.generation<prior.activationReceipt.generation||observed.revision<prior.activationReceipt.revision)
    fail('STREET_ACTIVATION_RECEIPT_CONFLICT');
   return prior;
  }
  if(observed.generation!==prior.receipt.generation||observed.revision!==prior.receipt.revision)
   fail('STREET_ACTIVATION_PHASE_ENDED');
  publish(validateSnapshot(snap.revision+1,snap.rows.map(row=>row===prior?{
   ...identity,state:'active',receipt:prior.receipt,activationReceipt:observed,lifecycleRevision:1}:row)));
  return current.rows.find(r=>r.operatingStreetId===identity.operatingStreetId);
 }
 function close(){
  if(closed)return;
  if(leases.size)fail('STREET_INTENT_STORE_BUSY');
  // A publication with unknown outcome must retain its lock until a separate
  // operator recovery procedure inspects the committed bytes and any temp file.
  if(publicationUncertain)fail('STREET_INTENT_RECOVERY_REQUIRED');
  release();closed=true;
 }
 return Object.freeze({withStreetLease,reserve,complete,activate,listIntents(){return readCurrent().rows},close});
}
