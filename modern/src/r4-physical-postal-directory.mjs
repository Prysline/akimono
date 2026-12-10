/** D195 private, read-only normal source user.cgi observation.
 * Not legacy import, not a writer, not a shared lease or atomic snapshot.
 * Only public id/name, file hash and integer mtime escape this module. */
import fs,{constants as c} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const fail=()=>{throw new Error('D195 POSTAL_DIRECTORY_UNAVAILABLE')};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const gitHash=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const canonical=p=>typeof p==='string'&&path.isAbsolute(p)&&path.resolve(p)===p&&path.basename(p)==='user.cgi';
const privateMode=s=>process.platform==='win32'||(s.mode&0o077)===0;
const same=(a,b)=>['dev','ino','size','mode','nlink','mtimeMs','ctimeMs','uid','gid'].every(k=>a[k]===b[k]);
const sameDirectory=(a,b)=>['dev','ino','mode','uid','gid'].every(k=>a[k]===b[k]);
const max=1024*1024;
function readFile(file){
 let fd;
 try{
  const parent=path.dirname(file),dir=fs.lstatSync(parent);
  if(!dir.isDirectory()||!privateMode(dir)||fs.realpathSync(parent)!==parent)fail();
  const entry=fs.lstatSync(file);
  if(!entry.isFile()||entry.nlink!==1||!privateMode(entry)||entry.size>max||fs.realpathSync(file)!==file)fail();
  fd=fs.openSync(file,c.O_RDONLY|(c.O_NOFOLLOW??0)|(c.O_NONBLOCK??0));
  const before=fs.fstatSync(fd);
  if(!same(entry,before))fail();
  const bytes=Buffer.alloc(before.size+1);
  let n=0,k;
  while(n<bytes.length&&(k=fs.readSync(fd,bytes,n,bytes.length-n,null))>0)n+=k;
  if(n!==before.size||!same(before,fs.fstatSync(fd))||!same(before,fs.lstatSync(file))||
     fs.realpathSync(file)!==file||!sameDirectory(dir,fs.lstatSync(parent)))fail();
  const actual=bytes.subarray(0,n),mtime=Math.floor(before.mtimeMs/1000);
  if(!Number.isSafeInteger(mtime)||mtime<0)fail();
  const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(actual);
  // ReadLetterName uses the second and third tab fields in file order.
  // Accept the reviewed normal seven-column login rows only; do not
  // normalize or invent malformed legacy rows, or store private columns.
  const lines=raw===''?[]:raw.split('\n');
  if(lines.at(-1)==='')lines.pop();
  const seen=new Set(),shops=[];
  for(const line of lines){
   const fields=line.split('\t');
   if(fields.length!==7||/[\r\0]/.test(line)||!fields[0]||!fields[1]||!(/^[1-9][0-9]*$/).test(fields[2]))fail();
   const id=Number(fields[2]);
   if(!Number.isSafeInteger(id)||seen.has(id))fail();
   seen.add(id);shops.push({id,name:fields[1]});
  }
  return {status:'present',sha256:createHash('sha256').update(actual).digest('hex'),mtime,shops};
 }catch{fail()}finally{if(fd!==undefined)fs.closeSync(fd)}
}
export function createPhysicalPostalDirectoryReader({bindings,helperSource,loginSource}={}){
 if(typeof helperSource!=='string'||gitHash(helperSource)!=='53c33a03bfa8023b259ddb822d6ae238c6e1fee4'||
    typeof loginSource!=='string'||gitHash(loginSource)!=='1e5963c52a4ca82d75922b5a1ca3b3db14fef436'||!Array.isArray(bindings))fail();
 const byStreet=new Map(),worlds=new Set(),files=new Set(),codes=new Set();
 for(const row of bindings){
  if(!exact(row,['operatingStreetId','worldId','sourceStreetCode','file','label'])||
     typeof row.operatingStreetId!=='string'||typeof row.worldId!=='string'||
     typeof row.sourceStreetCode!=='string'||typeof row.label!=='string'||!canonical(row.file)||
     byStreet.has(row.operatingStreetId)||worlds.has(row.worldId)||files.has(row.file)||codes.has(row.sourceStreetCode))fail();
  byStreet.set(row.operatingStreetId,Object.freeze({...row}));
  worlds.add(row.worldId);files.add(row.file);codes.add(row.sourceStreetCode);
 }
 return function readDirectory({identity,namespace,version}){
  if(identity?.committable!==false||!Array.isArray(identity.otherDir)||!Array.isArray(identity.streets)||
     identity.otherDir.length!==identity.streets.length||typeof namespace!=='string'||
     !Number.isSafeInteger(version)||version<0)fail();
  const read=()=>identity.streets.map((member,i)=>{
   const row=byStreet.get(member.operatingStreetId);
   if(!row||row.worldId!==member.worldId||row.sourceStreetCode!==member.sourceStreetCode||
      row.sourceStreetCode!==identity.otherDir[i])fail();
   return {code:row.sourceStreetCode,label:row.label,file:readFile(row.file)};
  });
  const entries=read();
  if(!isDeepStrictEqual(entries,read()))fail();
  return {status:'present',namespace,version,otherDir:[...identity.otherDir],entries};
 };
}
