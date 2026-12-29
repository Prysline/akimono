/** One-command local trial of the platform: npm run play
 * Loopback only. Prepares a certificate, a private save and open streets, then
 * serves until Ctrl+C. Saves live in the git-ignored modern/.local-data/play/.
 * Streets can only be loaded by the exact runtime that wrote them, so every
 * runtime gets its own save directory and older ones are left untouched. */
import {execFileSync} from 'node:child_process';
import {createHash,generateKeyPairSync,randomBytes,sign,X509Certificate} from 'node:crypto';
import {existsSync,mkdirSync,readdirSync,readFileSync,realpathSync,rmdirSync,rmSync,writeFileSync} from 'node:fs';
import {connect} from 'node:net';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

/** Two standard streets, one udon street and one sea street. */
export const LOCAL_STREETS=Object.freeze(['street-a','street-b','street-udon','street-sea']);
const ruleOf=id=>({'street-udon':'uron-street','street-sea':'watlas-street'})[id]??'standard-street',day=86400000;
export const problem=message=>Object.assign(Error(message),{playMessage:true});

/** Self-signed P-256 certificate for exactly https://127.0.0.1. */
export function createLoopbackCertificate(now=Date.now()){
 const tlv=(tag,...parts)=>{
  const body=Buffer.concat(parts),n=body.length;
  return Buffer.concat([Buffer.from(n<128?[tag,n]:n<256?[tag,0x81,n]:[tag,0x82,n>>8,n&255]),body]);
 };
 const seq=(...parts)=>tlv(0x30,...parts),oid=hex=>tlv(6,Buffer.from(hex,'hex')),yes=Buffer.from([1,1,255]);
 const time=ms=>tlv(0x18,Buffer.from(new Date(ms).toISOString().replace(/[-:T]|\.\d+/g,'')));
 const extension=(id,value)=>seq(oid(id),yes,tlv(4,value));
 const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'P-256'});
 const algorithm=seq(oid('2a8648ce3d040302')),name=seq(tlv(0x31,seq(oid('550403'),tlv(0x0c,Buffer.from('akimono local trial')))));
 const serial=randomBytes(16);serial[0]=serial[0]&0x7f|0x40;
 const body=seq(tlv(0xa0,tlv(2,Buffer.from([2]))),tlv(2,serial),algorithm,name,seq(time(now-day),time(now+365*day)),name,
  publicKey.export({type:'spki',format:'der'}),
  tlv(0xa3,seq(extension('551d11',seq(tlv(0x87,Buffer.from([127,0,0,1])))),extension('551d13',seq()))));
 const der=seq(body,algorithm,tlv(3,Buffer.from([0]),sign('sha256',body,privateKey)));
 return {key:privateKey.export({type:'pkcs8',format:'pem'}),
  cert:'-----BEGIN CERTIFICATE-----\n'+der.toString('base64').match(/.{1,64}/g).join('\n')+'\n-----END CERTIFICATE-----\n'};
}
function loadCertificate(root){
 const file=join(root,'certificate.json');
 if(existsSync(file)){
  const saved=JSON.parse(readFileSync(file,'utf8'));
  if(Date.parse(new X509Certificate(saved.cert).validTo)>Date.now()+day)return saved;
 }
 const made=createLoopbackCertificate();writeFileSync(file,JSON.stringify(made),{mode:0o600});return made;
}
const listening=port=>new Promise(done=>{
 const socket=connect({host:'127.0.0.1',port});
 socket.setTimeout(1000,()=>{socket.destroy();done(false)});
 socket.once('connect',()=>{socket.destroy();done(true)});socket.once('error',()=>done(false));
});
const alive=pid=>{try{process.kill(pid,0);return true}catch(error){return error.code==='EPERM'}};
export const isOwnershipLock=entry=>entry.isDirectory()&&/^\..*lock$/.test(entry.name);
/** A crash or a closed window leaves empty ownership directories behind. Only
 * those are removed, and only once their recorded process is gone. The stores
 * still verify every file when they open; nothing else is repaired. */
function releaseStaleLocks(save){
 const owners=[join(save,'masters'),join(save,'bindings'),join(save,'streets'),join(save,'common'),join(save,'admin'),
  ...(existsSync(join(save,'worlds'))?readdirSync(join(save,'worlds')).map(name=>join(save,'worlds',name)):[])];
 let released=0;
 for(const owner of owners)if(existsSync(owner))for(const entry of readdirSync(owner,{withFileTypes:true}))
  if(isOwnershipLock(entry)){rmdirSync(join(owner,entry.name));released++}
 return released;
}
/** One process at a time may use the saves below root: the server, or a backup
 * or restore (which has no port). Returns the function that gives it back. */
export async function claimPlay(root,port){
 const claim=join(root,'running.json');
 if(existsSync(claim)){
  let previous=null;try{previous=JSON.parse(readFileSync(claim,'utf8'))}catch{/* interrupted while writing */}
  if(Number.isInteger(previous?.pid)&&alive(previous.pid)){
   if(previous.port===null)throw problem('正在備份或還原存檔，請等它完成再試。');
   if(await listening(previous.port))throw problem('試玩伺服器已經在執行：https://127.0.0.1:'+previous.port);
   throw problem('上一次的試玩程式（程序 '+previous.pid+'）可能還沒結束，請稍候再試。\n若確定沒有其他試玩視窗，刪除這個檔案後重試：'+claim);
  }
  rmSync(claim);
 }
 if(port!==null&&await listening(port))throw problem('連接埠 '+port+' 已被其他程式使用。可改用：npm run play -- --port '+(port+1));
 try{writeFileSync(claim,JSON.stringify({pid:process.pid,port}),{flag:'wx',mode:0o600})}
 catch(error){if(error.code==='EEXIST')throw problem('另一個試玩程式正在啟動。');throw error}
 return ()=>rmSync(claim,{force:true});
}
/** The exact program version, which names the only save it can load. */
export async function currentRuntime(){
 const {getAccountWorldRuntimePin}=await import('./dev-local-account.mjs');
 const runtimePin=[];for(const rule of new Set(LOCAL_STREETS.map(ruleOf)))runtimePin.push(await getAccountWorldRuntimePin(rule));
 return {runtimePin,id:createHash('sha256').update(JSON.stringify(runtimePin.map(pin=>Object.entries(pin).sort()))).digest('hex').slice(0,12)};
}
export async function startLocalPlay({root,port=4443,admin=null,log=()=>{},onTime=()=>{}}){
 if(!Number.isInteger(port)||port<1024||port>65535)throw problem('連接埠必須是 1024–65535 的整數。');
 try{execFileSync('perl',['-v'],{stdio:'ignore'})}catch{throw problem('找不到 Perl。遊戲的部分原版計算需要它，請先安裝並加入 PATH。')}
 mkdirSync(root,{recursive:true,mode:0o700});root=realpathSync(root);
 const release=await claimPlay(root,port);
 let server,time;
 try{
  const {startFPlatformHttps}=await import('../src/f-platform-https.mjs');
  const {createStreetTimeScheduler}=await import('../src/platform/street-time-scheduler.mjs');
  const {runtimePin,id}=await currentRuntime();
  const save=join(root,'save-'+id),ready=join(save,'ready.json');
  const olderSaves=readdirSync(root).filter(name=>name.startsWith('save-')&&name!=='save-'+id).length;
  if(!existsSync(save)&&existsSync(join(root,'restoring-'+id)))throw problem('上次還原沒有完成。請重新執行同一行還原指令，原本的存檔仍保留在 backups 資料夾。');
  // ready.json is written after the three ledgers exist. Without it the
  // directory never became a save, so no player data can be in there.
  if(existsSync(save)&&!existsSync(ready))rmSync(save,{recursive:true});
  const resumed=existsSync(ready),directory=name=>join(save,name);
  for(const name of ['masters','bindings','streets','worlds','common','admin'])mkdirSync(directory(name),{recursive:true,mode:0o700});
  // This process holds the only claim, so any lock found here is left over.
  if(releaseStaleLocks(save))log('上次沒有正常關閉，已解除殘留的鎖定。');
  const mode=resumed?'open':'create',operator=Object.freeze({}),{key,cert}=loadCertificate(root);
  // The operator exists only in this process. Only the account named at this
  // start may act for it over HTTP, and only through the recorded routes.
  let adminId=null;
  server=await startFPlatformHttps({publicOrigin:'https://127.0.0.1:'+port,key,cert,resolveAdministrator:id=>adminId!==null&&id===adminId?operator:null,serviceOptions:{
   authorizeAdministrator:context=>context===operator,masterDirectory:directory('masters'),bindingDirectory:directory('bindings'),
   metadataDirectory:directory('streets'),worldRoot:directory('worlds'),runtimePin,enableManagedTime:true,enableManagedMultiOwnerLifecycle:true,
   masterMode:mode,bindingMode:mode,metadataMode:mode,commonDirectory:directory('common'),commonMode:mode,
   adminDirectory:directory('admin'),adminMode:readdirSync(directory('admin')).length?'open':'create'}});
  if(!resumed)writeFileSync(ready,JSON.stringify({runtimePin}),{mode:0o600});
  if(admin!==null){
   // The name must exist already, so nobody can claim it by registering first.
   const account=await server.operate('account',operator,admin);
   if(account)adminId=account.accountId;
   else log('找不到主帳號「'+admin+'」，所以這次沒有管理者。請先登記這個主帳號，再重新啟動。');
  }
  const paused=new Set((await server.operate('overview',operator)).filter(row=>row.paused).map(row=>row.operatingStreetId));
  for(const operatingStreetId of LOCAL_STREETS){
   if(paused.has(operatingStreetId)){log(operatingStreetId+' 仍在維護中，可在管理室恢復。');continue}
   const state=()=>server.operate('intents',operator).then(rows=>rows.find(row=>row.operatingStreetId===operatingStreetId)?.state);
   if(!['verified','active'].includes(await state()))await server.operate('open',operator,{operatingStreetId,settingsVersionId:ruleOf(operatingStreetId)+'-source-v1'});
   await server.operate('serve',operator,{operatingStreetId});
   if(await state()!=='active')await server.operate('activate',operator,{operatingStreetId});
  }
  time=createStreetTimeScheduler({operate:server.operate,operator,report:onTime});
  let closing;
  return Object.freeze({origin:server.origin,save,resumed,olderSaves,administrator:adminId===null?null:admin,
   close:()=>closing??=(async()=>{await time.close();await server.close();release()})()});
 }catch(error){
  // Without a clean close the claim stays, so the next start knows.
  let closed=true;
  if(server)try{await time?.close();await server.close()}catch{closed=false}
  if(closed)release();
  throw error;
 }
}
async function main(){
 const args=process.argv.slice(2),options={};
 for(let i=0;i<args.length;i+=2){
  const name=args[i],value=name==='--admin'?(args[i+1]??'').toLowerCase():args[i+1]??'';
  if(Object.hasOwn(options,name)||!(name==='--port'&&/^\d+$/.test(value)||name==='--admin'&&/^[a-z][a-z0-9._-]{2,63}$/.test(value)))
   throw problem('用法：npm run play，可加上 -- --port 4444 或 -- --admin 主帳號');
  options[name]=value;
 }
 console.log('正在準備試玩伺服器……');
 const play=await startLocalPlay({root:fileURLToPath(new URL('../.local-data/play',import.meta.url)),port:options['--port']?Number(options['--port']):4443,admin:options['--admin']??null,log:console.log,
  onTime:({operatingStreetId,ok,code})=>{if(!ok)console.log('遊戲時間沒有前進'+(operatingStreetId?'（'+operatingStreetId+'）':'')+'：'+
   code+'，稍後會自動重試。')}});
 let stopping=false;
 const stop=()=>{
  if(stopping)return;stopping=true;
  console.log('正在保存並關閉……');
  play.close().then(()=>{console.log('已關閉，下次執行同一行指令可以繼續玩。');process.exit(0)},error=>{console.error('沒有正常關閉：',error);process.exit(1)});
 };
 for(const signal of ['SIGINT','SIGTERM','SIGHUP','SIGBREAK'])process.on(signal,stop);
 console.log('\n商人物語已啟動，只有這台電腦連得到：\n\n  '+play.origin+'\n\n'+
  '瀏覽器會警告憑證不受信任，因為憑證是在這台電腦上自製的。確認網址是 127.0.0.1 後選「繼續前往」。\n'+
  (play.resumed?'已接續上次的存檔：':'這是新的存檔：')+play.save+'\n'+
  (play.administrator?'管理者：'+play.administrator+'，登入後按「管理室」。\n':'')+
  (!play.resumed&&play.olderSaves?'程式更新後不能載入舊存檔，所以重新開始；舊存檔仍保留在同一層資料夾。\n':'')+
  '\n要結束時按 Ctrl+C。');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 main().catch(error=>{console.error(error?.playMessage?error.message:error);process.exitCode=1});
