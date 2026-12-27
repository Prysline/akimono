/** Backup and restore of the local trial save.
 *   npm run play:backup
 *   npm run play:restore                  lists the backups
 *   npm run play:restore -- --from NAME
 * The trial must be closed: both commands hold the same claim as the server.
 * A save is always copied as a whole, because accounts, shop ownership and
 * streets refer to each other. Modification times are part of the save: the
 * period files are checked against them when a street is loaded.
 * No save is ever deleted. The one replaced by a restore becomes a backup. */
import {createHash} from 'node:crypto';
import {chmodSync,closeSync,existsSync,fsyncSync,lstatSync,mkdirSync,openSync,readdirSync,readFileSync,realpathSync,renameSync,rmSync,utimesSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {claimPlay,currentRuntime,isOwnershipLock,problem} from './play-local.mjs';

const FORMAT='akimono.local-play.backup.v1',NAME=/^\d{8}-\d{6}(-before-restore)?$/;
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const two=n=>String(n).padStart(2,'0');
const stamp=now=>now.getFullYear()+two(now.getMonth()+1)+two(now.getDate())+'-'+two(now.getHours())+two(now.getMinutes())+two(now.getSeconds());
const pause=ms=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms);

/** Every directory and file below a save. Ownership locks are not content. */
function describe(base,visit=()=>{}){
 const directories=[],files=[];
 (function walk(prefix){
  for(const entry of readdirSync(join(base,prefix),{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){
   const path=prefix?prefix+'/'+entry.name:entry.name,at=join(base,path);
   if(entry.isDirectory()){
    if(isOwnershipLock(entry))continue;
    directories.push(path);visit(path,null);walk(path);
   }else if(entry.isFile()){
    const bytes=readFileSync(at),st=lstatSync(at),row={path,size:bytes.length,sha256:digest(bytes),mtimeMs:Math.floor(st.mtimeMs),mode:st.mode&0o777};
    files.push(row);visit(path,bytes,row);
   }else throw problem('存檔裡有不認得的項目：'+at);
  }
 })('');
 return {directories,files};
}
const content=({directories,files})=>JSON.stringify([directories,files.map(({path,size,sha256})=>[path,size,sha256])]);
/** Copies, then reads the copy back. Times and modes come from `expected`. */
function copySave(from,to,expected=null){
 mkdirSync(to,{mode:0o700});
 const known=expected&&new Map(expected.files.map(row=>[row.path,row]));
 const seen=describe(from,(path,bytes,row)=>{
  const at=join(to,path);
  if(bytes===null)return mkdirSync(at,{mode:0o700});
  const {mode,mtimeMs}=known?.get(path)??row,fd=openSync(at,'wx',0o600);
  try{writeFileSync(fd,bytes);fsyncSync(fd)}finally{closeSync(fd)}
  chmodSync(at,mode);utimesSync(at,mtimeMs/1000,mtimeMs/1000);
 });
 if(content(describe(to))!==content(expected??seen))throw problem('複製後的內容和原本不同，已停止。');
 return seen;
}
/** Windows can hold a directory for a moment after it was written. */
function move(from,to){
 for(let left=20;;left--)try{return renameSync(from,to)}
 catch(error){if(!left||!['EPERM','EACCES','EBUSY'].includes(error.code))throw error;pause(100)}
}
const writeManifest=(folder,manifest)=>writeFileSync(join(folder,'manifest.json'),JSON.stringify(manifest,null,1),{flag:'wx',mode:0o600});
function freeName(backups,now,suffix=''){
 for(let at=now.getTime();;at+=1000){const name=stamp(new Date(at))+suffix;if(!existsSync(join(backups,name)))return name}
}
function readManifest(folder){
 let m;try{m=JSON.parse(readFileSync(join(folder,'manifest.json'),'utf8'))}catch{return null}
 const valid=m?.format===FORMAT&&/^[0-9a-f]{12}$/.test(m.runtime)&&Number.isFinite(Date.parse(m.createdAt))&&Array.isArray(m.directories)&&
  Array.isArray(m.files)&&m.files.every(f=>typeof f?.path==='string'&&Number.isSafeInteger(f.size)&&typeof f.sha256==='string'&&
   Number.isSafeInteger(f.mtimeMs)&&Number.isInteger(f.mode)&&f.mode>=0&&f.mode<=0o777);
 return valid?m:null;
}
async function withClaim(root,work){
 mkdirSync(root,{recursive:true,mode:0o700});root=realpathSync(root);
 const release=await claimPlay(root,null);
 try{return await work(root,(await currentRuntime()).id)}finally{release()}
}
export const backupPlay=({root,now=new Date()})=>withClaim(root,(root,id)=>{
 const save=join(root,'save-'+id),backups=join(root,'backups');
 if(!existsSync(join(save,'ready.json')))throw problem('目前版本還沒有存檔，沒有東西可以備份。');
 mkdirSync(backups,{recursive:true,mode:0o700});
 const name=freeName(backups,now),partial=join(backups,'.partial-'+name);
 rmSync(partial,{recursive:true,force:true});mkdirSync(partial,{mode:0o700});
 try{
  const seen=copySave(save,join(partial,'save'));
  writeManifest(partial,{format:FORMAT,runtime:id,createdAt:now.toISOString(),...seen});
  move(partial,join(backups,name));
  return {name,folder:join(backups,name),files:seen.files.length,bytes:seen.files.reduce((sum,f)=>sum+f.size,0)};
 }catch(error){rmSync(partial,{recursive:true,force:true});throw error}
});
/** Newest first. `usable` means this program version can load it. */
export async function listBackups({root}){
 const backups=join(root,'backups');if(!existsSync(backups))return [];
 const {id}=await currentRuntime();
 return readdirSync(backups).filter(name=>NAME.test(name)&&existsSync(join(backups,name,'save'))).sort().reverse().map(name=>{
  const m=readManifest(join(backups,name));
  return {name,createdAt:m?.createdAt??null,bytes:m?m.files.reduce((sum,f)=>sum+f.size,0):null,usable:m?.runtime===id,damaged:!m};
 });
}
export const restorePlay=({root,from,now=new Date()})=>withClaim(root,(root,id)=>{
 const backups=join(root,'backups'),folder=join(backups,String(from));
 if(!NAME.test(from)||!existsSync(join(folder,'save')))throw problem('找不到備份「'+from+'」。執行 npm run play:restore 可以列出所有備份。');
 const manifest=readManifest(folder);
 if(!manifest)throw problem('這份備份的清單遺失或損壞，不能還原。目前的存檔沒有變動。');
 if(manifest.runtime!==id)throw problem('這份備份是另一個程式版本的存檔，目前的版本不能載入。目前的存檔沒有變動。');
 const save=join(root,'save-'+id),ready=join(root,'restoring-'+id);
 // Only ever a copy of a backup, left by an interrupted restore.
 rmSync(ready,{recursive:true,force:true});
 try{copySave(join(folder,'save'),ready,manifest)}
 catch(error){
  rmSync(ready,{recursive:true,force:true});
  throw error.playMessage?problem('這份備份的內容和備份當時不同，不能還原。目前的存檔沒有變動。'):error;
 }
 let kept=null;
 if(existsSync(save)){
  kept=freeName(backups,now,'-before-restore');mkdirSync(join(backups,kept),{mode:0o700});
  // A save too damaged to describe is still kept, only not restorable by name.
  let seen=null;try{seen=describe(save)}catch{/* kept as it is */}
  if(seen)writeManifest(join(backups,kept),{format:FORMAT,runtime:id,createdAt:now.toISOString(),...seen});
  move(save,join(backups,kept,'save'));
 }
 try{move(ready,save)}catch(error){if(kept)move(join(backups,kept,'save'),save);throw error}
 return {save,kept,createdAt:manifest.createdAt};
});

const when=iso=>new Date(iso).toLocaleString('zh-TW',{hour12:false}),size=bytes=>(bytes/1048576).toFixed(1)+' MB';
async function main(){
 const [task,...args]=process.argv.slice(2),root=fileURLToPath(new URL('../.local-data/play',import.meta.url));
 if(task==='backup'&&!args.length){
  console.log('正在備份……');
  const made=await backupPlay({root});
  console.log('備份完成，已逐檔核對：'+made.name+'（'+made.files+' 個檔案，'+size(made.bytes)+'）\n'+made.folder+
   '\n備份和存檔在同一顆硬碟。若要防硬碟故障，請把整個資料夾複製到別的地方。\n裡面有帳號與加密後的密碼，請不要公開。');
 }else if(task==='restore'&&!args.length){
  const rows=await listBackups({root});
  if(!rows.length)return console.log('還沒有備份。執行 npm run play:backup 可以建立一份。');
  console.log('備份清單（新的在前）：\n'+rows.map(row=>'  '+row.name+(row.damaged?'  清單損壞，不能還原':'  '+when(row.createdAt)+'  '+size(row.bytes)+
   (row.usable?'':'  其他程式版本，目前不能還原'))).join('\n')+'\n\n要還原時執行：npm run play:restore -- --from 備份名稱');
 }else if(task==='restore'&&args.length===2&&args[0]==='--from'){
  console.log('正在還原……');
  const done=await restorePlay({root,from:args[1]});
  console.log('已還原到 '+when(done.createdAt)+' 的存檔。之後的遊戲進度、新帳號與密碼變更都會回到當時的狀態。\n'+
   (done.kept?'還原前的存檔已保留，要換回來時執行：npm run play:restore -- --from '+done.kept+'\n':'')+
   '啟動後，遊戲時間會從備份當時補推進到現在。超過 7 天沒登入的店鋪會照規則閉店。');
 }else throw problem('用法：npm run play:backup，或 npm run play:restore，可加上 -- --from 備份名稱');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 main().catch(error=>{console.error(error?.playMessage?error.message:error);process.exitCode=1});
