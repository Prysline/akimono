/** D199 private physical observation, no unlink, lease or publication. */
import fs,{constants as c} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
import {createSourceStreetIdentityReader,readSourceStreetConfiguration} from './platform/source-street-identity.mjs';
import {reviewScopedDragonBalance,projectScopedDragonBalanceFile} from './b-dragon-balance-file-scope.mjs';
const fail=()=>{throw new Error('D199 DRAGON_PAYOUT_OBSERVATION_UNAVAILABLE')};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const sha=s=>typeof s==='string'?createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex'):null;
const privateMode=s=>process.platform==='win32'||(s.mode&0o077)===0;
const sameDir=(a,b)=>['dev','ino','mode','uid','gid'].every(k=>a[k]===b[k]);
const sameFile=(a,b)=>sameDir(a,b)&&['size','nlink','mtimeMs','ctimeMs'].every(k=>a[k]===b[k]);
function directory(root){
 const st=fs.lstatSync(root);
 if(!st.isDirectory()||!privateMode(st)||fs.realpathSync(root)!==root)fail();
 return st;
}
export function createPhysicalDragonBalanceReader({commonDirectory,sourceConfigurationFile,operatingStreetId,readActiveStreet,readPeriodContext,sources}={}){
 if(typeof commonDirectory!=='string'||!path.isAbsolute(commonDirectory)||path.resolve(commonDirectory)!==commonDirectory||
    typeof readPeriodContext!=='function'||!exact(sources,['periodSource','turnSource','funcSource','configSource'])||
    sha(sources.funcSource)!=='e7a8add7b0291901e71fe797783b664dff1568a0'||
    sha(sources.configSource)!=='87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0')fail();
 const review=reviewScopedDragonBalance({periodSource:sources.periodSource,turnSource:sources.turnSource});
 const root=commonDirectory,rootStat=directory(root),config=readSourceStreetConfiguration(sourceConfigurationFile);
 const identity=createSourceStreetIdentityReader({...config,readActiveStreet});
 let fenced=false,running=false;
 const check=()=>{
  if(fenced)fail();
  try{if(equal(readSourceStreetConfiguration(sourceConfigurationFile),config)&&sameDir(rootStat,directory(root)))return;}catch{}
  fenced=true;fail();
 };
 const guard=action=>{check();try{return action();}finally{check();}};
 const observe=()=>guard(()=>identity.read({operatingStreetId}));
 const context=()=>guard(()=>{
  const v=readPeriodContext();
  if(!exact(v,['periodScope','commonScope','sortedShops']))fail();
  return structuredClone(v);
 });
 const physical=file=>guard(()=>{
  let fd;
  try{
   let entry;
   try{entry=fs.lstatSync(file)}catch(e){if(e.code==='ENOENT')return {source:{status:'absent'},stat:null};throw e;}
   if(!entry.isFile()||entry.nlink!==1||!privateMode(entry)||entry.size>20000||fs.realpathSync(file)!==file)fail();
   fd=fs.openSync(file,c.O_RDONLY|(c.O_NOFOLLOW??0)|(c.O_NONBLOCK??0));
   const before=fs.fstatSync(fd);
   if(!before.isFile()||!sameFile(entry,before))fail();
   const buf=Buffer.alloc(before.size+1);
   let n=0,k;
   while(n<buf.length&&(k=fs.readSync(fd,buf,n,buf.length-n,null))>0)n+=k;
   if(n!==before.size||!sameFile(before,fs.fstatSync(fd))||!sameFile(before,fs.lstatSync(file))||fs.realpathSync(file)!==file)fail();
   const mtime=Math.floor(before.mtimeMs/1000);
   if(!Number.isSafeInteger(mtime)||mtime<0)fail();
   const bytes=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buf.subarray(0,n));
   return {source:{status:'present',bytes,mtime},stat:before};
  }catch{fail()}finally{if(fd!==undefined)fs.closeSync(fd)}
 });
 return Object.freeze({read(){
  if(running)fail();running=true;
  try{
   const local=observe(),ctx=context(),code=local.sourceStreetCode;
   if(!/^[A-Za-z][A-Za-z0-9_]*$/.test(code)||['constructor','prototype'].includes(code)||
      ctx.periodScope?.worldId!==local.worldId||ctx.commonScope?.sourceStreetCode!==code)fail();
   // Reviewed GetPath(COMMON_DIR,"drapay-"+MYDIR), FILE_EXT '.cgi'.
   const name='drapay-'+code,file=path.join(root,name+'.cgi'),first=physical(file);
   const common={...ctx.periodScope,...ctx.commonScope,files:{[name]:first.source}};
   const effect=projectScopedDragonBalanceFile({review,...ctx,common});
   const confirmed=context(),after=observe(),second=physical(file);
   if(!equal(ctx,confirmed)||!equal(local,after)||!equal(first.source,second.source)||
      (first.stat!==null&&(!second.stat||!sameFile(first.stat,second.stat))))fail();
   return effect; // unlink intent only; real exclusion and revalidation still required.
  }finally{running=false;}
 }});
}
