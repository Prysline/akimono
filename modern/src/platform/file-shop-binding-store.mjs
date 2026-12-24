/** E3 server-private metadata only. No D credential, session, asset, or registration authority.
 * File publication protocol follows the E2 store; separate private namespace.
 * No HTTP entrypoint or D registration call is authorized by this module.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {AsyncLocalStorage} from 'node:async_hooks';

const FORMAT='akimono.platform.shop-bindings.v1';
const FILE='shop-bindings.json',LOCK='.shop-bindings-lock',MAX_BYTES=1024*1024;
const SCOPE=['accountId','operatingStreetId','worldId'];
const KEYS=[...SCOPE,'operationId'];
const RECEIPT_KEYS=['operationId','worldId','shopId','generation','revision'];
const fail=code=>{throw Object.assign(new Error(code),{code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d&&d.enumerable&&Object.hasOwn(d,'value')});
const same=(a,b,keys=KEYS)=>a&&b&&keys.every(k=>a[k]===b[k]);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
const account=s=>typeof s==='string'&&/^account-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const street=s=>typeof s==='string'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const sha=text=>createHash('sha256').update(text,'utf8').digest('hex');
const pick=(o,keys=KEYS)=>Object.freeze(Object.fromEntries(keys.map(k=>[k,o[k]])));
const pair=(a,s)=>JSON.stringify([a,s]);
const pairOf=o=>pair(o.accountId,o.operatingStreetId);
// A closed binding stays as history; only the others occupy their street.
const open=rows=>rows.filter(r=>r.state!=='closed');
function validateScope(o){
 if(!exact(o,SCOPE)||!account(o.accountId)||!street(o.operatingStreetId)||!uuid(o.worldId))fail('INVALID_SHOP_BINDING_SCOPE');
 return pick(o,SCOPE);
}
function validateIdentity(o){
 if(!exact(o,KEYS)||!uuid(o.operationId))fail('INVALID_SHOP_BINDING_INTENT');
 validateScope(pick(o,SCOPE));return pick(o);
}
function validateReceipt(o,identity){
 if(!exact(o,RECEIPT_KEYS)||o.operationId!==identity.operationId||o.worldId!==identity.worldId||
    !Number.isSafeInteger(o.shopId)||o.shopId<100||!positive(o.generation)||!positive(o.revision))fail('INVALID_SHOP_BINDING_RECEIPT');
 return pick(o,RECEIPT_KEYS);
}
function validateSnapshot(revision,rows){
 if(!Number.isSafeInteger(revision)||revision<0||!Array.isArray(rows))fail('INVALID_SHOP_BINDING_STORE');
 const pairs=new Set(),operations=new Set(),worldShops=new Set(),streetWorlds=new Map(),worldStreets=new Map();let committed=0,closed=0;
 const clean=rows.map(row=>{
  if(!exact(row,[...KEYS,'state','receipt']))fail('INVALID_SHOP_BINDING_INTENT');
  const identity=validateIdentity(pick(row)),p=pairOf(identity);
  if((row.state!=='closed'&&pairs.has(p))||operations.has(identity.operationId)||
     (streetWorlds.has(identity.operatingStreetId)&&streetWorlds.get(identity.operatingStreetId)!==identity.worldId)||
     (worldStreets.has(identity.worldId)&&worldStreets.get(identity.worldId)!==identity.operatingStreetId))fail('INVALID_SHOP_BINDING_STORE');
  if(row.state!=='closed')pairs.add(p);operations.add(identity.operationId);
  streetWorlds.set(identity.operatingStreetId,identity.worldId);worldStreets.set(identity.worldId,identity.operatingStreetId);
  if(row.state==='pending'&&row.receipt===null)return Object.freeze({...identity,state:'pending',receipt:null});
  if(row.state!=='committed'&&row.state!=='closed')fail('INVALID_SHOP_BINDING_INTENT');
  const receipt=validateReceipt(row.receipt,identity),ws=JSON.stringify([identity.worldId,receipt.shopId]);
  if(worldShops.has(ws))fail('SHOP_ALREADY_BOUND');
  worldShops.add(ws);if(row.state==='closed')closed++;else committed++;
  return Object.freeze({...identity,state:row.state,receipt});
 });
 // One publication each for reserve, commit and close.
 if(revision!==clean.length+committed+2*closed)fail('INVALID_SHOP_BINDING_STORE');
 return Object.freeze({revision,rows:Object.freeze(clean)});
}
function encode(snapshot){
 const body={format:FORMAT,revision:snapshot.revision,rows:snapshot.rows};
 const raw=JSON.stringify({...body,checksum:sha(JSON.stringify(body))})+'\n';
 if(Buffer.byteLength(raw)>MAX_BYTES)fail('SHOP_BINDING_STORE_TOO_LARGE');
 return raw;
}
function readVerified(file){
 const first=fs.lstatSync(file);
 if(!first.isFile()||first.isSymbolicLink()||first.nlink!==1||first.size>MAX_BYTES||
    (process.platform!=='win32'&&(first.mode&0o077)!==0))fail('UNSAFE_SHOP_BINDING_FILE');
 // A regular file may be exchanged for a FIFO after lstat; never wait for a writer.
 const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0)|(fs.constants.O_NONBLOCK??0));
 let raw;
 try{
  const st=fs.fstatSync(fd);
  const same=(a,b)=>a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mode===b.mode&&
   a.nlink===b.nlink&&a.uid===b.uid&&a.gid===b.gid&&a.mtimeMs===b.mtimeMs&&a.ctimeMs===b.ctimeMs;
  if(!st.isFile()||!same(first,st)||st.nlink!==1||st.size>MAX_BYTES||
     (process.platform!=='win32'&&(st.mode&0o077)!==0))fail('UNSAFE_SHOP_BINDING_FILE');
  // Bound reads to the inspected size plus one byte. A concurrent grow,
  // replacement or metadata change must not authenticate stale descriptor bytes.
  const bytes=Buffer.alloc(st.size+1);
  let size=0,n;
  while(size<bytes.length&&(n=fs.readSync(fd,bytes,size,bytes.length-size,null))>0)size+=n;
  if(size!==st.size||!same(st,fs.fstatSync(fd))||!same(st,fs.lstatSync(file)))
   fail('UNSAFE_SHOP_BINDING_FILE');
  raw=bytes.subarray(0,size).toString('utf8');
 }finally{fs.closeSync(fd)}
 if(Buffer.byteLength(raw)>MAX_BYTES)fail('SHOP_BINDING_STORE_TOO_LARGE');
 const wire=JSON.parse(raw);
 if(!exact(wire,['format','revision','rows','checksum'])||wire.format!==FORMAT)fail('INVALID_SHOP_BINDING_STORE');
 const snapshot=validateSnapshot(wire.revision,wire.rows);
 if(encode(snapshot)!==raw)fail('INVALID_SHOP_BINDING_STORE');
 return {raw,snapshot};
}
function syncDirectory(directory){
 // As in D v2, Windows directory fsync is not supported; do not claim equivalent crash durability.
 if(process.platform==='win32')return;
 const fd=fs.openSync(directory,fs.constants.O_RDONLY);
 try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
}

export function createFileShopBindingStore({directory,mode}={}){
 if(typeof directory!=='string'||!directory.trim()||!['create','open'].includes(mode))fail('EXPLICIT_SHOP_BINDING_STORE_REQUIRED');
 const dir=path.resolve(directory),file=path.join(dir,FILE),lock=path.join(dir,LOCK);
 const st=fs.lstatSync(dir);
 if(!st.isDirectory()||st.isSymbolicLink()||(process.platform!=='win32'&&(st.mode&0o077)!==0))fail('UNSAFE_SHOP_BINDING_DIRECTORY');
 try{fs.mkdirSync(lock,{mode:0o700})}catch(error){if(error.code==='EEXIST')fail('SHOP_BINDING_STORE_LOCKED');throw error}
 const lockStat=fs.lstatSync(lock),scope=new AsyncLocalStorage(),leases=new Map();
 let closed=false,fenced=false,publicationUncertain=false,current=null,raw=null;
 function ownLock(){
  const live=fs.lstatSync(dir);
  if(!live.isDirectory()||live.isSymbolicLink()||live.dev!==st.dev||live.ino!==st.ino||
     (process.platform!=='win32'&&(live.mode&0o077)!==0))fail('SHOP_BINDING_DIRECTORY_CHANGED');
  const s=fs.lstatSync(lock);
  if(!s.isDirectory()||s.isSymbolicLink()||s.dev!==lockStat.dev||s.ino!==lockStat.ino)fail('SHOP_BINDING_LOCK_LOST');
 }
 function release(){ownLock();fs.rmdirSync(lock);syncDirectory(dir)}
 function ready(){
  if(closed)fail('SHOP_BINDING_STORE_CLOSED');
  if(fenced)fail('SHOP_BINDING_RECOVERY_REQUIRED');
  try{ownLock()}catch{fenced=true;fail('SHOP_BINDING_RECOVERY_REQUIRED')}
 }
 function readCurrent(){
  ready();
  try{
   if(JSON.stringify(fs.readdirSync(dir).sort())!==JSON.stringify([LOCK,FILE].sort()))fail('SHOP_BINDING_DIRECTORY_CHANGED');
   if(readVerified(file).raw!==raw)fail('SHOP_BINDING_STORE_CHANGED');
  }
  catch{fenced=true;fail('SHOP_BINDING_RECOVERY_REQUIRED')}
  return current;
 }
 function publish(snapshot){
  const next=encode(snapshot),tmp=path.join(dir,'.shop-bindings-'+randomUUID()+'.tmp');
  let created=false,attempted=false,tempStat=null;
  const assertNamespace=names=>{
   ownLock();
   if(JSON.stringify(fs.readdirSync(dir).sort())!==JSON.stringify(names.sort()))fail('SHOP_BINDING_DIRECTORY_CHANGED');
  };
  const assertOwnedTemp=()=>{
   const live=fs.lstatSync(tmp);
   if(!tempStat||!live.isFile()||live.isSymbolicLink()||live.nlink!==1||live.dev!==tempStat.dev||live.ino!==tempStat.ino)
    fail('UNSAFE_SHOP_BINDING_FILE');
  };
  try{
   const fd=fs.openSync(tmp,fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_WRONLY|(fs.constants.O_NOFOLLOW??0),0o600);
   created=true;
   try{tempStat=fs.fstatSync(fd);fs.writeFileSync(fd,next,'utf8');fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
   // The earlier readCurrent check predates temp preparation. Detect intervening
   // namespace or registry changes rather than replacing foreign bytes.
   try{
    assertNamespace(raw===null?[LOCK,path.basename(tmp)]:[LOCK,FILE,path.basename(tmp)]);
    if(raw!==null&&readVerified(file).raw!==raw)fail('SHOP_BINDING_STORE_CHANGED');
    assertOwnedTemp();
    if(readVerified(tmp).raw!==next)fail('SHOP_BINDING_RELOAD_MISMATCH');
    ownLock();
   }catch{fenced=true;publicationUncertain=true;fail('SHOP_BINDING_RECOVERY_REQUIRED')}
   attempted=true;fs.renameSync(tmp,file);syncDirectory(dir);
   assertNamespace([LOCK,FILE]);
   const checked=readVerified(file);
   if(checked.raw!==next)fail('SHOP_BINDING_RELOAD_MISMATCH');
   current=checked.snapshot;raw=checked.raw;
  }catch(error){
   if(attempted){fenced=true;publicationUncertain=true;fail('SHOP_BINDING_PUBLICATION_UNCERTAIN')}
   if(publicationUncertain)throw error;
   if(created){try{ownLock();assertOwnedTemp();fs.unlinkSync(tmp)}catch{fenced=true;publicationUncertain=true;fail('SHOP_BINDING_RECOVERY_REQUIRED')}}
   throw error;
  }
 }
 try{
  syncDirectory(dir);
  const names=fs.readdirSync(dir).sort();
  const expected=(mode==='create'?[LOCK]:[LOCK,FILE]).sort();
  if(JSON.stringify(names)!==JSON.stringify(expected))fail('SHOP_BINDING_DIRECTORY_NOT_EXPECTED');
  if(mode==='create')publish(validateSnapshot(0,[]));
  else {const checked=readVerified(file);current=checked.snapshot;raw=checked.raw}
 }catch(error){if(!publicationUncertain){try{release()}catch{/* preserve unknown lock for operator inspection */}}throw error}
 async function withBindingLease(accountId,operatingStreetId,action){
  ready();
  if(!account(accountId)||!street(operatingStreetId)||typeof action!=='function'||scope.getStore())fail('INVALID_SHOP_BINDING_LEASE');
  const id=pair(accountId,operatingStreetId),before=leases.get(id)??Promise.resolve();
  let releaseLease;const queued=new Promise(resolve=>{releaseLease=resolve});leases.set(id,queued);
  await before;
  const ticket={id,active:true};
  try{ready();return await scope.run(ticket,action)}
  finally{ticket.active=false;releaseLease();if(leases.get(id)===queued)leases.delete(id)}
 }
 function leased(identity){
  ready();const t=scope.getStore();
  if(!t?.active||t.id!==pairOf(identity))fail('SHOP_BINDING_LEASE_REQUIRED');
 }
 function reserve(input){
  const identity=validateScope(input);leased(identity);
  const snap=readCurrent(),prior=open(snap.rows).find(r=>pairOf(r)===pairOf(identity));
  if(prior){if(!same(prior,identity,SCOPE))fail('SHOP_BINDING_SCOPE_CONFLICT');return prior}
  if(snap.rows.some(r=>(r.operatingStreetId===identity.operatingStreetId&&r.worldId!==identity.worldId)||
     (r.worldId===identity.worldId&&r.operatingStreetId!==identity.operatingStreetId)))fail('SHOP_BINDING_SCOPE_CONFLICT');
  const operationId=randomUUID();
  publish(validateSnapshot(snap.revision+1,[...snap.rows,{...identity,operationId,state:'pending',receipt:null}]));
  return current.rows.find(r=>r.operationId===operationId);
 }
 // Internal metadata write only. The caller MUST obtain this receipt from
 // D's authenticated durable CAS lookup, not from registration HTTP output,
 // a shop name, a client field, or an unverified current-world projection.
 // No production caller exists until D's actual receipt contract is available.
 function recordCommitted(input,receipt){
  const identity=validateIdentity(input);leased(identity);
  const snap=readCurrent(),prior=open(snap.rows).find(r=>pairOf(r)===pairOf(identity));
  if(!same(prior,identity))fail('SHOP_BINDING_INTENT_CONFLICT');
  const verified=validateReceipt(receipt,identity);
  if(prior.state==='committed'){
   if(!same(prior.receipt,verified,RECEIPT_KEYS))fail('SHOP_BINDING_RECEIPT_CONFLICT');
   return prior;
  }
  publish(validateSnapshot(snap.revision+1,snap.rows.map(row=>row===prior?{...identity,state:'committed',receipt:verified}:row)));
  return current.rows.find(r=>r.operationId===identity.operationId);
 }
 // The caller MUST have D's own closure evidence for this receipt's shop.
 // The account may then open another shop on the same street.
 function recordClosed(input){
  const identity=validateIdentity(input);leased(identity);
  const snap=readCurrent(),prior=open(snap.rows).find(r=>pairOf(r)===pairOf(identity));
  if(!same(prior,identity)||prior.state!=='committed')fail('SHOP_BINDING_INTENT_CONFLICT');
  publish(validateSnapshot(snap.revision+1,snap.rows.map(row=>row===prior?{...prior,state:'closed'}:row)));
 }
 function close(){
  if(closed)return;
  if(leases.size)fail('SHOP_BINDING_STORE_BUSY');
  if(publicationUncertain)fail('SHOP_BINDING_RECOVERY_REQUIRED');
  release();closed=true;
 }
 return Object.freeze({withBindingLease,reserve,recordCommitted,recordClosed,listIntents(){return Object.freeze(open(readCurrent().rows))},listClosed(){return Object.freeze(readCurrent().rows.filter(r=>r.state==='closed'))},close});
}
