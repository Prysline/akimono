/** The files every street shares (COMMON_DIR of the original), in one private
 * directory. One checked file holds them all, replaced as a whole: a reader
 * sees the state before or after a write, never between. The content rules
 * belong to the game modules; this store knows only names, text and times. */
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
const FORMAT='akimono.platform.common-files.v1',FILE='common-files.json',LOCK='.common-files-lock';
const MAX_FILE=1024*1024,MAX_BYTES=8*1024*1024;
const fail=code=>{throw Object.assign(new Error(code),{code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).sort().join()===[...keys].sort().join();
const nat=n=>Number.isSafeInteger(n)&&n>=0,fileName=s=>typeof s==='string'&&/^[a-z][a-z0-9_-]{0,95}$/.test(s);
const sha=text=>createHash('sha256').update(text,'utf8').digest('hex');
const privateMode=st=>process.platform==='win32'||(st.mode&0o077)===0;
const checkFile=f=>{if(!exact(f,['bytes','mtime'])||typeof f.bytes!=='string'||Buffer.byteLength(f.bytes)>MAX_FILE||!nat(f.mtime))fail('INVALID_COMMON_FILE')};
function encode(revision,files){
 const body={format:FORMAT,revision,files},raw=JSON.stringify({...body,checksum:sha(JSON.stringify(body))})+'\n';
 if(Buffer.byteLength(raw)>MAX_BYTES)fail('COMMON_STORE_TOO_LARGE');
 return raw;
}
function readRaw(file){
 const st=fs.lstatSync(file);
 if(!st.isFile()||st.nlink!==1||st.size>MAX_BYTES||!privateMode(st))fail('UNSAFE_COMMON_FILE');
 return fs.readFileSync(file,'utf8');
}
function decode(raw){
 const wire=JSON.parse(raw);
 if(!exact(wire,['format','revision','files','checksum'])||wire.format!==FORMAT||!nat(wire.revision)||!exact(wire.files,Object.keys(wire.files??{}))||
    !Object.keys(wire.files).every(fileName))fail('INVALID_COMMON_STORE');
 Object.values(wire.files).forEach(checkFile);
 if(encode(wire.revision,wire.files)!==raw)fail('INVALID_COMMON_STORE');
 return wire;
}
function sync(file,flags){const fd=fs.openSync(file,flags);try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}}
// Windows cannot flush a directory; as in the other platform stores.
const syncDirectory=dir=>{if(process.platform!=='win32')sync(dir,'r')};
export function createFileCommonStore({directory,mode}={}){
 if(typeof directory!=='string'||!directory.trim()||!['create','open'].includes(mode))fail('EXPLICIT_COMMON_STORE_REQUIRED');
 const dir=path.resolve(directory),file=path.join(dir,FILE),lock=path.join(dir,LOCK),st=fs.lstatSync(dir);
 if(!st.isDirectory()||!privateMode(st))fail('UNSAFE_COMMON_DIRECTORY');
 try{fs.mkdirSync(lock,{mode:0o700})}catch(error){if(error.code==='EEXIST')fail('COMMON_STORE_LOCKED');throw error}
 let raw=null,current=null,state='open';
 function publish(revision,files){
  const next=encode(revision,files),temporary=path.join(dir,'.common-files-'+randomUUID()+'.tmp');
  fs.writeFileSync(temporary,next,{flag:'wx',mode:0o600});sync(temporary,'r+');
  // From the rename on, the outcome is known only by reading it back.
  state='uncertain';fs.renameSync(temporary,file);syncDirectory(dir);
  if(readRaw(file)!==next)fail('COMMON_STORE_UNCERTAIN');
  raw=next;current=decode(next);state='open';
 }
 function ready(){
  if(state!=='open')fail(state==='closed'?'COMMON_STORE_CLOSED':'COMMON_STORE_UNCERTAIN');
  // Nobody else may write here: a foreign change stops the store.
  let same=false;try{same=readRaw(file)===raw}catch{/* missing or unsafe */}
  if(!same){state='uncertain';fail('COMMON_STORE_UNCERTAIN')}
 }
 try{
  const names=fs.readdirSync(dir).filter(n=>n!==LOCK);
  // An interrupted write leaves an unused temporary file beside the old state.
  const left=names.filter(n=>/^\.common-files-[0-9a-f-]{36}\.tmp$/.test(n)),kept=names.filter(n=>!left.includes(n));
  if(JSON.stringify(kept)!==JSON.stringify(mode==='create'?[]:[FILE]))fail('COMMON_DIRECTORY_NOT_EXPECTED');
  for(const n of left)fs.unlinkSync(path.join(dir,n));
  if(mode==='create')publish(0,{});else{raw=readRaw(file);current=decode(raw)}
 }catch(error){if(state==='open')fs.rmdirSync(lock);throw error}
 return Object.freeze({
  read(name){ready();if(!fileName(name))fail('INVALID_COMMON_FILE');return Object.hasOwn(current.files,name)?{status:'present',...current.files[name]}:{status:'absent'}},
  write(name,file){this.replace({[name]:file})},
  // Several files in one step; null removes a file.
  replace(changes){
   ready();const files={...current.files},names=Object.keys(changes??{});
   if(!names.length||!names.every(fileName))fail('INVALID_COMMON_FILE');
   for(const name of names){
    if(changes[name]===null){delete files[name];continue}
    const {bytes,mtime}=changes[name]??{},next={bytes,mtime};checkFile(next);files[name]=next;
   }
   publish(current.revision+1,files);
  },
  close(){if(state==='closed')return;if(state!=='open')fail('COMMON_STORE_UNCERTAIN');fs.rmdirSync(lock);state='closed'}
 });
}
