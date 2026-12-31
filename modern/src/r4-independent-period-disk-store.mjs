/** Immutable materialized source files. The B43 slot is the only publication
 * pointer; abandoned staging never advances or partially publishes a world.
 * Local single-writer account trust boundary, no shared original CGI dir.
 */
import fs,{constants as c} from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {validateStreetLocalFileState} from './r4-reviewed-request-publication.mjs';
import {R4_INDEPENDENT_DISK,withinIndependentDiskCapacity} from './original-r4-independent-world-disk.mjs';
import {validateWisSubdata} from './r4-reviewed-wis-subdata.mjs';
import {hasReplayVerifiedMultiWorld} from './reviewed-world-time-history.mjs';
export const PERIOD_DISK_DIRECTORY='reviewed-period-files-v1';
const independentDiskStores=new WeakMap();
export const isIndependentPeriodDiskStore=(store,directory)=>typeof directory==='string'&&independentDiskStores.get(store)===path.resolve(directory);
const fail=s=>{throw new RangeError('R4 source file generation: '+s)};
const sha=s=>createHash('sha256').update(s).digest('hex');
const baseNames=['log0.cgi','log1.cgi','log2.cgi','guildbal.cgi','play.cgi'];
function dir(p,create=false){if(create)fs.mkdirSync(p,{recursive:true,mode:0o700});const st=fs.lstatSync(p);if(!st.isDirectory()||st.isSymbolicLink())fail('real directory required');}
function syncDir(p){if(process.platform==='win32')return;const fd=fs.openSync(p,c.O_RDONLY|(c.O_DIRECTORY??0));try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}}
function layout(world){
  const d=world?.period?.disk;
  if(d?.source!==R4_INDEPENDENT_DISK||!withinIndependentDiskCapacity(d))fail('bounded source disk required');
  const multi=world.shops?.length>1;
  // NOW_TIME can exceed DTlasttime for later registration/repass. Only
  // complete source replay may establish the exact multi-shop file clocks.
  if(multi&&!hasReplayVerifiedMultiWorld(world))fail('verified multi-shop history required');
  if(Object.hasOwn(d,'subdata')&&!hasReplayVerifiedMultiWorld(world))fail('verified WIS history required');
  const out={};
  if(Object.hasOwn(d,'streetLocalFiles')){
    if(!hasReplayVerifiedMultiWorld(world))fail('verified fresh local file history required');
    for(const [n,f] of Object.entries(validateStreetLocalFileState(d.streetLocalFiles,'board')))
      if(f.status==='present'){if(!multi&&f.mtime>world.nowSeconds)fail('local file clock');out[n]={bytes:f.bytes,mtime:f.mtime};}
    // Exact directory layout below proves physical absence for this signed
    // generation; an unexpected empty file or symlink is still corruption.
  }
  function collect(prefix,entries,names){
    if(!entries||Object.keys(entries).sort().join(',')!==[...names].sort().join(','))fail('unexpected file layout');
    for(const n of names){const f=entries[n];if(typeof f?.bytes!=='string'||!Number.isSafeInteger(f.mtime)||f.mtime<0||(!multi&&f.mtime>world.nowSeconds))fail('source file entry');out[prefix+n]=f;}
  }
  const archive=Object.hasOwn(d.live??{},'log/delete.cgi'),oldArchive=Object.hasOwn(d.live??{},'log/delete-old.cgi');
  // A reopened street keeps the archive; only stable accounts can reopen.
  if((archive&&world.shops?.some(s=>s.id<100))||(oldArchive&&!archive))fail('closed archive layout');
  collect('',d.live,[...baseNames,'guild.cgi','lasttime.cgi',...(Object.hasOwn(d.live??{},'army.cgi')?['army.cgi']:[]),...(archive?['log/delete.cgi']:[]),...(oldArchive?['log/delete-old.cgi']:[])]);
  if(Object.hasOwn(d,'subdata')){
    const files=validateWisSubdata(d,world.shops,world.streetId);
    for(const [n,f] of Object.entries(files))out['subdata/'+n]=f;
  }
  collect('backup/',d.backup,baseNames);
  if(!Array.isArray(d.generations)||d.generations.length!==3)fail('three backup generations required');
  d.generations.forEach((g,i)=>{if(g!==null)collect('backup'+(i+1)+'/',g,baseNames)});
  return out;
}
export function independentPeriodDiskDigest(world){return sha(JSON.stringify(world.period.disk))}
export function createIndependentPeriodDiskStore({directory}){
  const base=path.resolve(directory),root=path.join(base,PERIOD_DISK_DIRECTORY);
  function verify(world){
    const files=layout(world),target=path.join(root,independentPeriodDiskDigest(world));dir(base);dir(root);dir(target);
    const subdirs=new Set(Object.keys(files).filter(n=>n.includes('/')).map(n=>n.split('/')[0]));
    const expected=[...Object.keys(files).filter(n=>!n.includes('/')),...subdirs].sort();
    if(JSON.stringify(fs.readdirSync(target).sort())!==JSON.stringify(expected))fail('file generation layout mismatch');
    for(const sub of subdirs){const p=path.join(target,sub);dir(p);if(JSON.stringify(fs.readdirSync(p).sort())!==JSON.stringify(Object.keys(files).filter(n=>n.startsWith(sub+'/')).map(n=>n.slice(sub.length+1)).sort()))fail('backup layout mismatch');}
    for(const [name,f] of Object.entries(files)){
      const p=path.join(target,name),before=fs.lstatSync(p);
      if(!before.isFile()||before.nlink!==1)fail('regular independent source file required '+name);
      // A FIFO substituted for a source file must fail before blocking the
      // HTTP process; O_NONBLOCK also covers replacement after lstat.
      const fd=fs.openSync(p,c.O_RDONLY|(c.O_NOFOLLOW??0)|(c.O_NONBLOCK??0));
      try{const st=fs.fstatSync(fd);if(!st.isFile()||st.nlink!==1||st.dev!==before.dev||st.ino!==before.ino||st.size!==Buffer.byteLength(f.bytes)||Math.floor(st.mtimeMs/1000)!==f.mtime||!fs.readFileSync(fd).equals(Buffer.from(f.bytes)))fail('source file bytes or clock mismatch '+name);}
      finally{fs.closeSync(fd)}
    }
    return true;
  }
  function stage(world){
    const files=layout(world);dir(base,true);dir(root,true);syncDir(base);
    const target=path.join(root,independentPeriodDiskDigest(world));
    let present=true;
    try{fs.lstatSync(target)}catch(error){if(error.code!=='ENOENT')throw error;present=false;}
    // ENOENT from a missing member in an EXISTING generation is corruption,
    // never permission to build or replace that generation (even a symlink
    // whose target disappeared must not be mistaken for an absent path).
    if(present)return verify(world);
    const temp=path.join(root,'.stage-'+randomUUID());fs.mkdirSync(temp,{mode:0o700});
    try{
      for(const [name,f] of Object.entries(files)){
        const p=path.join(temp,name),parent=path.dirname(p);if(parent!==temp)fs.mkdirSync(parent,{recursive:true,mode:0o700});
        const fd=fs.openSync(p,c.O_WRONLY|c.O_CREAT|c.O_EXCL|(c.O_NOFOLLOW??0),0o600);
        try{fs.writeFileSync(fd,f.bytes,'utf8');fs.futimesSync(fd,f.mtime,f.mtime);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
      }
      for(const n of fs.readdirSync(temp)){const p=path.join(temp,n);if(fs.lstatSync(p).isDirectory())syncDir(p);}
      syncDir(temp);fs.renameSync(temp,target);syncDir(root);
      return verify(world);
    }finally{if(fs.existsSync(temp))fs.rmSync(temp,{recursive:true,force:true})}
  }
  const api=Object.freeze({stage,verify});
  independentDiskStores.set(api,base);
  return api;
}
