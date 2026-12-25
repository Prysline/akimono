/** Source identity projection only. The trusted deployment supplies reviewed
 * original SCRIPT_NAME values bound to E's actual durable world identities.
 * Never infer MYDIR from a modern URL, rule ID, or client input. No global
 * common snapshot, filesystem, or transaction authority is created here. */
import {isStreetRulePair} from './street-rule-profiles.mjs';
import fs from 'node:fs';
import path from 'node:path';
const fail=code=>{throw Object.assign(new Error(code),{code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const street=s=>typeof s==='string'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const world=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
// JSON.parse accepts duplicate object members (last value wins). For trusted
// deployment identity this would silently override a reviewed mapping. Scan
// the already syntax-validated JSON's string and object tokens; compare decoded
// keys per object, including escaped spellings of the same key.
function rejectDuplicateConfigurationKeys(json,code){
 const stack=[];
 for(const token of json.matchAll(/"(?:[^"\\]|\\[\s\S])*"|[{}]/g)){
  if(token[0]==='{'){stack.push(new Set());continue}
  if(token[0]==='}'){stack.pop();continue}
  let end=token.index+token[0].length;
  while(end<json.length&&/[ \t\r\n]/.test(json[end]))end++;
  if(json[end]!==':')continue;
  const keys=stack.at(-1),key=JSON.parse(token[0]);
  if(!keys||keys.has(key))fail(code);
  keys.add(key);
 }
}
// Read-only deployment configuration, outside the platform's writable stores.
 // The operator retains the canonical file across restarts; E never writes it.
export function readSourceStreetConfiguration(file){
 const code='INVALID_SOURCE_STREET_CONFIGURATION',limit=1024*1024;
 let fd;
 try{
  if(typeof file!=='string'||!path.isAbsolute(file)||path.resolve(file)!==file||fs.realpathSync(file)!==file)fail(code);
  const parent=fs.lstatSync(path.dirname(file)),entry=fs.lstatSync(file);
  const privateMode=s=>process.platform==='win32'||(s.mode&0o077)===0;
  if(!parent.isDirectory()||!privateMode(parent)||!entry.isFile()||!privateMode(entry)||entry.nlink!==1)fail(code);
  fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0)|(fs.constants.O_NONBLOCK??0));
  const before=fs.fstatSync(fd);
  const same=(a,b)=>a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mode===b.mode&&a.nlink===b.nlink&&a.uid===b.uid&&a.gid===b.gid&&a.mtimeMs===b.mtimeMs&&a.ctimeMs===b.ctimeMs;
  if(!before.isFile()||!same(entry,before)||before.size<1||before.size>limit)fail(code);
  const buf=Buffer.alloc(before.size+1);
  let size=0,n;
  while(size<buf.length&&(n=fs.readSync(fd,buf,size,buf.length-size,null))>0)size+=n;
  if(size!==before.size||!same(before,fs.fstatSync(fd))||!same(before,fs.lstatSync(file))||fs.realpathSync(file)!==file)fail(code);
  const parentAfter=fs.lstatSync(path.dirname(file));
  if(!parentAfter.isDirectory()||!privateMode(parentAfter)||parent.dev!==parentAfter.dev||
     parent.ino!==parentAfter.ino||parent.mode!==parentAfter.mode||parent.uid!==parentAfter.uid||
     parent.gid!==parentAfter.gid)fail(code);
  // The parent/path checks can themselves span a named-file replacement.
  // Recheck the descriptor and then the named file before accepting bytes.
  if(!same(before,fs.fstatSync(fd))||!same(before,fs.lstatSync(file)))fail(code);
  const json=new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,size));
  const parsed=JSON.parse(json);
  rejectDuplicateConfigurationKeys(json,code);
  if(!exact(parsed,['version','bindings','otherDirs'])||parsed.version!==1||
     !Array.isArray(parsed.bindings)||!Array.isArray(parsed.otherDirs))fail(code);
  return {bindings:parsed.bindings,otherDirs:parsed.otherDirs};
 }catch{fail(code)}
 finally{if(fd!==undefined)fs.closeSync(fd)}
}
export function createSourceStreetIdentityReader({bindings=[],otherDirs=[],readActiveStreet}={}){
 if(!Array.isArray(bindings)||!Array.isArray(otherDirs)||typeof readActiveStreet!=='function')fail('INVALID_SOURCE_STREET_BINDINGS');
 const byStreet=new Map(),worlds=new Set(),codes=new Map(),directories=new Map();
 for(const row of bindings){
  if(!exact(row,['operatingStreetId','worldId','scriptName'])||!street(row.operatingStreetId)||
     !world(row.worldId)||typeof row.scriptName!=='string')fail('INVALID_SOURCE_STREET_BINDINGS');
  // inc-func.cgi derives MYDIR from SCRIPT_NAME's penultimate component.
  // Admit only the reviewed ASCII postal code domain and canonical absolute
  // CGI paths; unreviewed paths are not normalized or guessed.
  const match=/^\/(?:[A-Za-z0-9_-]+\/)*([A-Za-z0-9_]+)\/[A-Za-z0-9_-]+\.cgi$/.exec(row.scriptName);
  if(!match||match[0]!==row.scriptName)fail('INVALID_SOURCE_STREET_BINDINGS');
  const sourceStreetCode=match[1];
  if(byStreet.has(row.operatingStreetId)||worlds.has(row.worldId)||codes.has(sourceStreetCode))
   fail('SOURCE_STREET_BINDING_CONFLICT');
  byStreet.set(row.operatingStreetId,Object.freeze({worldId:row.worldId,sourceStreetCode}));
  worlds.add(row.worldId);codes.set(sourceStreetCode,row.operatingStreetId);
 }
 // OtherDir is an explicit per-source CGI configuration, not a registry sort.
 // B's reviewed postal domain requires unique town codes including MYDIR.
 // A configured but unavailable member must never be silently omitted.
 for(const row of otherDirs){
  if(!exact(row,['operatingStreetId','otherDir'])||!byStreet.has(row.operatingStreetId)||
     !Array.isArray(row.otherDir)||directories.has(row.operatingStreetId))fail('INVALID_SOURCE_OTHER_DIR');
  const ordered=[],seen=new Set();
  for(const code of row.otherDir){
   if(typeof code!=='string'||!(/^[A-Za-z0-9_]+$/).test(code)||/[\r\n]/.test(code)||seen.has(code))fail('INVALID_SOURCE_OTHER_DIR');
   ordered.push(code);seen.add(code);
  }
  if(!seen.has(byStreet.get(row.operatingStreetId).sourceStreetCode))fail('INVALID_SOURCE_OTHER_DIR');
  directories.set(row.operatingStreetId,Object.freeze(ordered));
 }
 function read(selection){
  if(!exact(selection,['operatingStreetId'])||!street(selection.operatingStreetId))fail('INVALID_STREET_SELECTION');
  const id=selection.operatingStreetId,configured=byStreet.get(id),active=readActiveStreet(id);
  if(!configured)fail('SOURCE_STREET_BINDING_UNAVAILABLE');
  if(!exact(active,['operatingStreetId','worldId','ruleModuleId','settingsVersionId','state','lifecycleRevision'])||
     active.operatingStreetId!==id||active.worldId!==configured.worldId||active.state!=='active'||
     !isStreetRulePair(active.ruleModuleId,active.settingsVersionId)||
     !Number.isSafeInteger(active.lifecycleRevision)||active.lifecycleRevision<1)
   fail('SOURCE_STREET_BINDING_CONFLICT');
  return Object.freeze({operatingStreetId:id,worldId:active.worldId,ruleModuleId:active.ruleModuleId,
   lifecycleRevision:active.lifecycleRevision,sourceStreetCode:configured.sourceStreetCode});
 }
 function readDirectoryIdentity(selection){
  const local=read(selection),otherDir=directories.get(local.operatingStreetId);
  if(!otherDir)fail('SOURCE_OTHER_DIR_UNAVAILABLE');
  const streets=otherDir.map(code=>{
   const id=codes.get(code);
   if(!id)fail('SOURCE_STREET_BINDING_UNAVAILABLE');
   // Use the same initial identity for source and its directory member.
   return id===local.operatingStreetId?local:read({operatingStreetId:id});
  });
  // A changing durable catalog must not produce a mixed identity observation.
  // Re-read every member, fail closed on observed drift, never retry or
  // substitute another active street. This is not an atomic/global snapshot.
  for(const member of streets){
   const current=read({operatingStreetId:member.operatingStreetId});
   if(Object.keys(member).some(key=>current[key]!==member[key]))
    fail('SOURCE_STREET_BINDING_CONFLICT');
  }
  // Identity metadata only: D must authenticate all file bytes/mtime/absence
  // and revalidate this topology under its global publication authority.
  return Object.freeze({source:local,otherDir,streets:Object.freeze(streets),committable:false});
 }
 return Object.freeze({read,readDirectoryIdentity});
}
