/** E platform master credentials only; never a D owner/session or game save.
 * Private single-writer metadata publication follows the E3 binding ledger.
 * No public transport, privilege assignment or account deletion.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomBytes,scrypt,timingSafeEqual,randomUUID} from 'node:crypto';
import {promisify} from 'node:util';

const FORMAT='akimono.platform.master-accounts.v1',FILE='master-accounts.json',LOCK='.master-accounts-lock',MAX_BYTES=1024*1024;
const fail=code=>{throw Object.assign(new Error(code),{code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d&&d.enumerable&&Object.hasOwn(d,'value')});
const account=s=>typeof s==='string'&&/^account-[a-f0-9]{32}$/.test(s);
const login=s=>typeof s==='string'&&/^[a-z][a-z0-9._-]{2,63}$/.test(s);
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[a-f0-9]+$/.test(s);
const password=s=>typeof s==='string'&&s.isWellFormed()&&s.length>=12&&s.length<=128&&Buffer.byteLength(s)<=512;
const credentialKeys=['loginName','password'];
const rowKeys=['accountId','loginName','salt','verifier'];
const sha=text=>createHash('sha256').update(text,'utf8').digest('hex');
const derive=promisify(scrypt);
const params=Object.freeze({N:32768,r:8,p:1,maxmem:64*1024*1024});
const identity=row=>Object.freeze({accountId:row.accountId});
// A password an administrator handed out is marked until the player replaces it.
const publicAccount=row=>Object.freeze({accountId:row.accountId,loginName:row.loginName,...(row.temporary?{temporary:true}:{})});
const sameRow=(a,b)=>rowKeys.every(k=>a[k]===b[k])&&a.temporary===b.temporary;
const shape=row=>row&&Object.hasOwn(row,'temporary')?[...rowKeys,'temporary']:rowKeys;
function validateSnapshot(revision,rows){
 if(!Array.isArray(rows)||revision!==rows.length||!Number.isSafeInteger(revision)||revision<0)fail('INVALID_MASTER_ACCOUNT_STORE');
 const names=new Set(),ids=new Set();
 const clean=rows.map(row=>{
  if(!exact(row,shape(row))||(Object.hasOwn(row,'temporary')&&row.temporary!==true)||!account(row.accountId)||!login(row.loginName)||!hex(row.salt,32)||!hex(row.verifier,64)||
     names.has(row.loginName)||ids.has(row.accountId))fail('INVALID_MASTER_ACCOUNT_STORE');
  names.add(row.loginName);ids.add(row.accountId);
  return Object.freeze(Object.fromEntries(shape(row).map(k=>[k,row[k]])));
 });
 return Object.freeze({revision,rows:Object.freeze(clean)});
}
function encode(snapshot){
 const body={format:FORMAT,revision:snapshot.revision,rows:snapshot.rows};
 const raw=JSON.stringify({...body,checksum:sha(JSON.stringify(body))})+'\n';
 if(Buffer.byteLength(raw)>MAX_BYTES)fail('MASTER_ACCOUNT_STORE_TOO_LARGE');
 return raw;
}
function readVerified(file){
 const first=fs.lstatSync(file);
 if(!first.isFile()||first.isSymbolicLink()||first.nlink!==1||first.size>MAX_BYTES||
    (process.platform!=='win32'&&(first.mode&0o077)!==0))fail('UNSAFE_MASTER_ACCOUNT_FILE');
 // A regular file may be exchanged for a FIFO after lstat; never wait for a writer.
 const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0)|(fs.constants.O_NONBLOCK??0));
 let raw;
 try{
  const st=fs.fstatSync(fd);
  const same=(a,b)=>b.isFile()&&!b.isSymbolicLink()&&
   ['dev','ino','size','mode','nlink','uid','gid','mtimeMs','ctimeMs'].every(k=>a[k]===b[k]);
  if(!same(first,st))fail('UNSAFE_MASTER_ACCOUNT_FILE');
  // Bound the read even if an external process grows the file after lstat.
  const bytes=Buffer.alloc(first.size+1);let length=0;
  while(length<bytes.length){const n=fs.readSync(fd,bytes,length,bytes.length-length,null);if(n===0)break;length+=n}
  const after=fs.fstatSync(fd);
  if(length!==first.size||!same(st,after)||!same(after,fs.lstatSync(file)))fail('UNSAFE_MASTER_ACCOUNT_FILE');
  raw=bytes.subarray(0,length).toString('utf8');
  if(!Buffer.from(raw,'utf8').equals(bytes.subarray(0,length)))fail('INVALID_MASTER_ACCOUNT_STORE');
 }finally{fs.closeSync(fd)}
 if(Buffer.byteLength(raw)>MAX_BYTES)fail('MASTER_ACCOUNT_STORE_TOO_LARGE');
 let wire;try{wire=JSON.parse(raw)}catch{fail('INVALID_MASTER_ACCOUNT_STORE')}
 if(!exact(wire,['format','revision','rows','checksum'])||wire.format!==FORMAT)fail('INVALID_MASTER_ACCOUNT_STORE');
 const snapshot=validateSnapshot(wire.revision,wire.rows);
 if(encode(snapshot)!==raw)fail('INVALID_MASTER_ACCOUNT_STORE');
 return {raw,snapshot};
}
function syncDirectory(directory){
 // As in D v2, Windows directory fsync is not supported; do not claim equivalent crash durability.
 if(process.platform==='win32')return;
 const fd=fs.openSync(directory,fs.constants.O_RDONLY);
 try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
}

export function createFileMasterAccountStore({directory,mode}={}){
 if(typeof directory!=='string'||!directory.trim()||!['create','open'].includes(mode))fail('EXPLICIT_MASTER_ACCOUNT_STORE_REQUIRED');
 const dir=path.resolve(directory),file=path.join(dir,FILE),lock=path.join(dir,LOCK);
 if(dir!==directory||fs.realpathSync(dir)!==dir)fail('UNSAFE_MASTER_ACCOUNT_DIRECTORY');
 const st=fs.lstatSync(dir);
 if(!st.isDirectory()||st.isSymbolicLink()||(process.platform!=='win32'&&(st.mode&0o077)!==0))fail('UNSAFE_MASTER_ACCOUNT_DIRECTORY');
 try{fs.mkdirSync(lock,{mode:0o700})}catch(error){if(error.code==='EEXIST')fail('MASTER_ACCOUNT_STORE_LOCKED');throw error}
 const lockStat=fs.lstatSync(lock);
 let closed=false,fenced=false,publicationUncertain=false,current=null,raw=null;
 function ownLock(){
  const live=fs.lstatSync(dir);
  if(!live.isDirectory()||live.isSymbolicLink()||live.dev!==st.dev||live.ino!==st.ino||
     (process.platform!=='win32'&&(live.mode&0o077)!==0))fail('MASTER_ACCOUNT_DIRECTORY_CHANGED');
  const s=fs.lstatSync(lock);
  if(!s.isDirectory()||s.isSymbolicLink()||s.dev!==lockStat.dev||s.ino!==lockStat.ino)fail('MASTER_ACCOUNT_LOCK_LOST');
 }
 function release(){ownLock();fs.rmdirSync(lock);syncDirectory(dir)}
 function ready(){
  if(closed)fail('MASTER_ACCOUNT_STORE_CLOSED');
  if(fenced)fail('MASTER_ACCOUNT_RECOVERY_REQUIRED');
  try{ownLock()}catch{fenced=true;fail('MASTER_ACCOUNT_RECOVERY_REQUIRED')}
 }
 function readCurrent(){
  ready();
  try{
   if(JSON.stringify(fs.readdirSync(dir).sort())!==JSON.stringify([LOCK,FILE].sort()))fail('MASTER_ACCOUNT_DIRECTORY_CHANGED');
   if(readVerified(file).raw!==raw)fail('MASTER_ACCOUNT_STORE_CHANGED');
  }
  catch{fenced=true;fail('MASTER_ACCOUNT_RECOVERY_REQUIRED')}
  return current;
 }
 function publish(snapshot){
  const next=encode(snapshot),tmp=path.join(dir,'.master-accounts-'+randomUUID()+'.tmp');
  let created=false,attempted=false,tempStat=null;
  const assertNamespace=names=>{
   ownLock();
   if(JSON.stringify(fs.readdirSync(dir).sort())!==JSON.stringify(names.sort()))fail('MASTER_ACCOUNT_DIRECTORY_CHANGED');
  };
  const assertOwnedTemp=()=>{
   const live=fs.lstatSync(tmp);
   if(!tempStat||!live.isFile()||live.isSymbolicLink()||live.nlink!==1||live.dev!==tempStat.dev||live.ino!==tempStat.ino)
    fail('UNSAFE_MASTER_ACCOUNT_FILE');
  };
  try{
   const fd=fs.openSync(tmp,fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_WRONLY|(fs.constants.O_NOFOLLOW??0),0o600);
   created=true;
   try{tempStat=fs.fstatSync(fd);fs.writeFileSync(fd,next,'utf8');fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
   // The earlier readCurrent check predates temp preparation. Detect intervening
   // namespace or registry changes rather than replacing foreign bytes.
   try{
    assertNamespace(raw===null?[LOCK,path.basename(tmp)]:[LOCK,FILE,path.basename(tmp)]);
    if(raw!==null&&readVerified(file).raw!==raw)fail('MASTER_ACCOUNT_STORE_CHANGED');
    assertOwnedTemp();
    if(readVerified(tmp).raw!==next)fail('MASTER_ACCOUNT_RELOAD_MISMATCH');
    ownLock();
   }catch{fenced=true;publicationUncertain=true;fail('MASTER_ACCOUNT_RECOVERY_REQUIRED')}
   attempted=true;fs.renameSync(tmp,file);syncDirectory(dir);
   assertNamespace([LOCK,FILE]);
   const checked=readVerified(file);
   if(checked.raw!==next)fail('MASTER_ACCOUNT_RELOAD_MISMATCH');
   current=checked.snapshot;raw=checked.raw;
  }catch(error){
   if(attempted){fenced=true;publicationUncertain=true;fail('MASTER_ACCOUNT_PUBLICATION_UNCERTAIN')}
   if(publicationUncertain)throw error;
   if(created){try{ownLock();assertOwnedTemp();fs.unlinkSync(tmp)}catch{fenced=true;publicationUncertain=true;fail('MASTER_ACCOUNT_RECOVERY_REQUIRED')}}
   throw error;
  }
 }
 try{
  syncDirectory(dir);
  const names=fs.readdirSync(dir).sort();
  const expected=(mode==='create'?[LOCK]:[LOCK,FILE]).sort();
  if(JSON.stringify(names)!==JSON.stringify(expected))fail('MASTER_ACCOUNT_DIRECTORY_NOT_EXPECTED');
  if(mode==='create')publish(validateSnapshot(0,[]));
  else {const checked=readVerified(file);current=checked.snapshot;raw=checked.raw}
 }catch(error){if(!publicationUncertain){try{release()}catch{/* preserve unknown lock for operator inspection */}}throw error}

 // A bounded number of asynchronous KDFs avoids an unbounded libuv queue.
 // A public transport must additionally rate-limit by account/client.
 const dummySalt=randomBytes(16).toString('hex');let pending=0;
 async function key(secret,salt){
  ready();
  if(pending>=4)fail('MASTER_AUTH_BUSY');
  pending++;
  try{return await derive(secret,Buffer.from(salt,'hex'),32,params)}
  finally{pending--}
 }
 async function register(input){
  if(!exact(input,credentialKeys)||!login(input.loginName)||!password(input.password))fail('INVALID_MASTER_CREDENTIALS');
  const {loginName,password:secret}=input;
  if(readCurrent().rows.some(r=>r.loginName===loginName))fail('MASTER_LOGIN_UNAVAILABLE');
  const salt=randomBytes(16).toString('hex'),verifier=await key(secret,salt);
  try{
   const snap=readCurrent();
   if(snap.rows.some(r=>r.loginName===loginName))fail('MASTER_LOGIN_UNAVAILABLE');
   const row={accountId:'account-'+randomBytes(16).toString('hex'),loginName,salt,verifier:verifier.toString('hex')};
   publish(validateSnapshot(snap.revision+1,[...snap.rows,row]));
   return publicAccount(row);
  }finally{verifier.fill(0)}
 }
 async function authenticate(input){
  if(!exact(input,credentialKeys)||!login(input.loginName)||!password(input.password))return null;
  const {loginName,password:secret}=input;
  const row=readCurrent().rows.find(r=>r.loginName===loginName);
  const derived=await key(secret,row?.salt??dummySalt);
  try{
   const currentRow=readCurrent().rows.find(r=>r.loginName===loginName);
   const matched=timingSafeEqual(derived,row?Buffer.from(row.verifier,'hex'):Buffer.alloc(32));
   // Unrelated successful registration republishes immutable rows as new objects.
   if(!row||!matched||!currentRow||!sameRow(currentRow,row))return null;
   return identity(row);
  }finally{derived.fill(0)}
 }
 /** Replaces one verifier; the row count, and so the revision, stays.
  * confirm() runs right before publication, after both slow derivations. */
 async function changePassword(input,confirm=()=>true){
  if(!exact(input,['accountId','currentPassword','newPassword'])||!account(input.accountId)||!password(input.newPassword))fail('INVALID_MASTER_PASSWORD_CHANGE');
  const {accountId,currentPassword,newPassword}=input;
  if(currentPassword===newPassword)fail('MASTER_PASSWORD_UNCHANGED');
  const row=readCurrent().rows.find(r=>r.accountId===accountId);
  if(!row)fail('MASTER_ACCOUNT_MISSING');
  if(!await authenticate({loginName:row.loginName,password:currentPassword}))return false;
  const salt=randomBytes(16).toString('hex'),verifier=await key(newPassword,salt);
  try{
   const snap=readCurrent(),currentRow=snap.rows.find(r=>r.accountId===accountId);
   if(!currentRow||!sameRow(currentRow,row)||!confirm())fail('MASTER_PASSWORD_CHANGE_CONFLICT');
   const next={accountId,loginName:row.loginName,salt,verifier:verifier.toString('hex')};
   publish(validateSnapshot(snap.revision,snap.rows.map(r=>r===currentRow?next:r)));
   return true;
  }finally{verifier.fill(0)}
 }
 /** Replaces a forgotten password by a random one and returns it, once. */
 async function resetPassword(accountId){
  if(!readAccount(accountId))fail('MASTER_ACCOUNT_MISSING');
  const secret=randomBytes(12).toString('hex'),salt=randomBytes(16).toString('hex'),verifier=await key(secret,salt);
  try{
   const snap=readCurrent();
   publish(validateSnapshot(snap.revision,snap.rows.map(r=>r.accountId===accountId?{accountId,loginName:r.loginName,salt,verifier:verifier.toString('hex'),temporary:true}:r)));
   return secret;
  }finally{verifier.fill(0)}
 }
 function readAccount(id){
  if(!account(id))return null;
  const row=readCurrent().rows.find(r=>r.accountId===id);
  return row?publicAccount(row):null;
 }
 function findAccount(loginName){
  if(!login(loginName))return null;
  const row=readCurrent().rows.find(r=>r.loginName===loginName);
  return row?publicAccount(row):null;
 }
 function close(){
  if(closed)return;
  if(pending)fail('MASTER_ACCOUNT_STORE_BUSY');
  if(publicationUncertain)fail('MASTER_ACCOUNT_RECOVERY_REQUIRED');
  release();closed=true;
 }
 return Object.freeze({register,authenticate,changePassword,resetPassword,readAccount,findAccount,close});
}
