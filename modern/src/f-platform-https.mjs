/** F-owned direct HTTPS entry. E is the only platform dispatcher/authority.
 * Owner pages are the same local account UI, served here; their requests go
 * through E. No D origin, session issuance or automatic runtime-pin selection. */
import {createServer} from 'node:https';
import {readP05HomepageFiles} from './platform/p05-home.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createPlatformHttpEndpoint,isPlatformHttpRequest,isPlatformStreetRequest} from './platform/platform-http.mjs';

import {createStreetPages} from './street-page.mjs';
import {accountEntryCsp,loadAccountEntryAssets} from './r4-account-entry-static.mjs';

const credentials=(register)=>'<form id="credentials" method="post" action="/platform/'+(register?'register':'login')+'" class="player-form"><label>帳號 <input name="loginName" required autocomplete="username" minlength="3" maxlength="64" pattern="[A-Za-z][A-Za-z0-9._\\x2d]{2,63}">'+(register?'<small>至少 3 個字，英文字母開頭，不分大小寫</small>':'')+'</label><label>密碼 <input name="password" type="password" required autocomplete="'+(register?'new-password':'current-password')+'" minlength="8" maxlength="128">'+(register?'<small>至少 8 個字</small>':'')+'</label><button type="submit" class="primary" disabled>'+(register?'登記':'登入')+'</button></form>';
const views=new Map([
 ['/', ['商人物語','<div class="street-home-brand"><img class="street-home-logo" src="/platform/logo.gif" alt="商人物語" width="543" height="181"><div class="street-home-entry"><h2>【開始遊戲】</h2><p>登入主帳號後選擇商店街。主帳號與店主帳號分開。</p><div class="entry-actions"><a class="primary" href="/platform/login">主帳號登入</a><a class="secondary" href="/platform/register">主帳號登記</a></div></div></div>']],
 ['/platform/login',['主帳號登入','<section class="entry-panel"><h2 class="sub-title">● 登入主帳號</h2><p>使用已登記的主帳號，登入後選擇商店街。</p>'+credentials(false)+'<p class="entry-return">尚未登記？ <a href="/platform/register">登記主帳號</a></p></section>']],
 ['/platform/register',['主帳號登記','<section class="entry-panel"><h2 class="sub-title">【開設主帳號】</h2>'+credentials(true)+'<p class="entry-return">已有主帳號？ <a href="/platform/login">返回登入</a></p></section>']],
 ['/platform/streets',['選擇商店街','<div class="player-status"><p id="identity" aria-live="polite"></p><div class="player-actions"><a id="administration" class="secondary" href="/platform/admin" hidden>管理室</a><a class="secondary" href="/platform/password">更改密碼</a><button id="logout" type="button" class="secondary" disabled>登出主帳號</button></div></div><div class="street-layout"><section class="entry-panel"><h2 class="sub-title">● 商店街</h2><p>請選擇商店街，查閱店鋪歸屬。</p><div id="streets" aria-label="可選擇的商店街"></div></section><section id="selection" class="entry-panel" hidden><h2 class="sub-title">● 店鋪歸屬</h2><p id="binding" aria-live="polite"></p><button id="reconcile" type="button" class="secondary" hidden>查核待確認的開店紀錄</button><p><a id="enter-shop" class="primary" hidden>進入店鋪</a></p><p>進入後請以店主名稱與店主密碼登入；主帳號不能代替店主身分。</p></section></div>']],
 ['/platform/password',['更改主帳號密碼','<section class="entry-panel"><h2 class="sub-title">● 更改主帳號密碼</h2><p>新密碼至少 8 個字元。更改後，其他裝置上的主帳號會全部登出。店主密碼不受影響。</p><form id="change-password" method="post" action="/platform/password" class="player-form"><label>目前密碼 <input name="currentPassword" type="password" required autocomplete="current-password" minlength="8" maxlength="128"></label><label>新密碼 <input name="newPassword" type="password" required autocomplete="new-password" minlength="8" maxlength="128"></label><label>再輸入一次新密碼 <input name="confirmation" type="password" required autocomplete="new-password" minlength="8" maxlength="128"></label><button type="submit" class="primary" disabled>更改密碼</button></form><p class="entry-return"><a href="/platform/streets">返回選擇商店街</a></p></section>']],
 // Holds no data: everything on it comes from routes only administrators may use.
 ['/platform/admin',['管理室','<div id="administration-room" class="admin-room"><p class="entry-return"><a href="/platform/streets">返回選擇商店街</a></p><section class="entry-panel"><h2 class="sub-title">● 街道狀態</h2><div id="admin-streets"></div></section><section class="entry-panel"><h2 class="sub-title">● 重設主帳號密碼</h2><p>玩家忘記主帳號密碼時使用。請先用其他方式確認對方就是本人。</p><form id="admin-master" class="player-form"><label>主帳號 <input name="loginName" required autocomplete="off" minlength="3" maxlength="64"></label><button type="submit" class="secondary">重設密碼</button></form></section><section id="admin-members" class="entry-panel" hidden><h2 class="sub-title"></h2><div id="admin-shops"></div><h3 class="sub-title">● 閉店紀錄</h3><div id="admin-closed"></div></section><section class="entry-panel"><h2 class="sub-title">● 最近的異常</h2><p>同一種異常合併成一筆，保留最近 100 種。</p><div id="admin-faults"></div></section><section class="entry-panel"><h2 class="sub-title">● 管理紀錄</h2><p>由新到舊，保留最近 2000 筆。</p><div id="admin-log"></div></section></div>']]
]);
function page(route,title,body){
 const nav=[['/','首頁'],['/platform/login','登入'],['/platform/register','登記']].map(([href,label])=>'<a href="'+href+'"'+(route===href?' aria-current="page"':'')+'>'+label+'</a>').join('');
 return Buffer.from('<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>'+title+'｜商人物語</title><link rel="stylesheet" href="/platform/player.css"><script type="module" src="/platform/'+(route==='/platform/admin'?'admin':'player')+'.js"></script></head><body><div class="shell"><header class="site-heading"><a class="site-brand" href="/">商人物語</a><nav class="player-nav" aria-label="主帳號入口">'+nav+'</nav></header><main class="section" data-platform-view="'+route+'"><h1 class="section-title">'+title+'</h1>'+body+'<p id="notice" role="status" aria-live="polite"></p></main><footer>商人物語</footer></div></body></html>');
}
// One fixed approved raster, verified against the committed asset manifest.
// No dynamic file path, manifest exposure, or extension-wide static route.
function platformLogo(){
 const meta=JSON.parse(readFileSync(new URL('../local-ui/assets/manifest.json',import.meta.url),'utf8')).assets?.['logo.gif'];
 const bytes=readFileSync(new URL('../local-ui/assets/logo.gif',import.meta.url));
 if(meta?.sha256!=='29f48e398c7782f980b290727db7a1b637af55f28e713a4317e71fab834f02e0'||meta.width!==543||meta.height!==181||
    bytes.length<10||!['GIF87a','GIF89a'].includes(bytes.subarray(0,6).toString())||bytes.readUInt16LE(6)!==543||bytes.readUInt16LE(8)!==181||
    createHash('sha256').update(bytes).digest('hex')!==meta.sha256)throw Error('F platform approved logo mismatch');
 return bytes;
}
const csp="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
function send(req,res,status,type,body,policy=csp){
 res.writeHead(status,{'Content-Type':type,'Content-Length':body.length,'Cache-Control':'no-store','Content-Security-Policy':policy,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
 res.end(req.method==='HEAD'?undefined:body);
}
/** Trusted deployment explicitly supplies reviewed E service options, TLS key/cert,
 * exact HTTPS origin and listen address. No implicit provisioning or deployment. */
export async function startFPlatformHttps({serviceOptions,publicOrigin,key,cert,host='127.0.0.1',resolveAdministrator}={}){
 const origin=new URL(publicOrigin);
 if(origin.protocol!=='https:'||origin.origin!==publicOrigin||!key||!cert)throw new TypeError('explicit HTTPS origin, key and certificate required');
 const files=new Map([...views].map(([url,[title,body]])=>[url,['text/html; charset=utf-8',page(url,title,body)]]));
 files.set('/platform/player.js',['text/javascript; charset=utf-8',readFileSync(new URL('../local-ui/platform-player.js',import.meta.url))]);
 files.set('/platform/admin.js',['text/javascript; charset=utf-8',readFileSync(new URL('../local-ui/platform-admin.js',import.meta.url))]);
 files.set('/platform/player.css',['text/css; charset=utf-8',readFileSync(new URL('../local-ui/platform-player.css',import.meta.url))]);
 files.set('/platform/logo.gif',['image/gif',platformLogo()]);
 for(const [route,file] of readP05HomepageFiles())files.set(route,file);
 files.set('/platform/shop-registration.js',['text/javascript; charset=utf-8',readFileSync(new URL('./platform/shop-registration-ui.js',import.meta.url))]);
 // Exact approved allowlist of the account UI. The page itself has no open
 // route; E sends it only after master and shop binding checks.
 const accountAssets=await loadAccountEntryAssets({uiRoot:new URL('../local-ui/',import.meta.url)});
 const {pageOf,pictures}=createStreetPages(accountAssets.get('/account-entry.html').bytes);
 for(const [route,asset] of [...accountAssets,...pictures]){
  if(route==='/'||route==='/account-entry.html')continue;
  if(files.has(route))throw Error('F platform asset route conflict');
  files.set(route,[asset.type,asset.bytes]);
 }
 // The loader above verified every raster, as the local entry reports too.
 const sendOwnerPage=(req,res,ruleModuleId)=>{
  res.setHeader('X-Akimono-Approved-Raster-Manifest','1');
  send(req,res,200,'text/html; charset=utf-8',pageOf(ruleModuleId),accountEntryCsp);
 };
 const server=createServer({key,cert,minVersion:'TLSv1.2',maxHeaderSize:8192,requestTimeout:15000,headersTimeout:10000});
 server.setTimeout(15000,socket=>socket.destroy());
 server.keepAliveTimeout=1000;
 const {createPlatformService}=await import('./platform/platform-service.mjs');
 const platform=createPlatformService(serviceOptions);
 let endpoint;
 try{
  endpoint=createPlatformHttpEndpoint({platform,publicOrigin,resolveAdministrator,sendOwnerPage});
  server.on('request',(req,res)=>{
   // Preserve the raw namespace before any other routing. Never fall through.
   if(isPlatformHttpRequest(req)){void endpoint.handle(req,res);return}
   if(isPlatformStreetRequest(req)){void endpoint.handleStreet(req,res);return}
   if(req.headers.host!==origin.host||(req.headers.origin!==undefined&&req.headers.origin!==publicOrigin)){
    req.resume();send(req,res,403,'text/plain; charset=utf-8',Buffer.from('Forbidden'));return;
   }
   if(!['GET','HEAD'].includes(req.method)||req.headers['transfer-encoding']||Number(req.headers['content-length']??0)!==0){
    res.setHeader('Connection','close');req.resume();send(req,res,405,'text/plain; charset=utf-8',Buffer.from('Method not allowed'));return;
   }
   const file=files.get(req.url);
   if(!file){send(req,res,404,'text/plain; charset=utf-8',Buffer.from('Not found'));return}
   send(req,res,200,...file);
  });
  await new Promise((resolve,reject)=>{
   server.once('error',reject);
   server.listen(Number(origin.port||443),host,()=>{server.off('error',reject);resolve()});
  });
 }catch(error){
  try{if(endpoint)await endpoint.close();platform.close()}catch(closeError){throw new AggregateError([error,closeError],'F_PLATFORM_STARTUP_CLOSE_FAILED')}
  throw error;
 }
 let stopping;
 return Object.freeze({origin:publicOrigin,operate:endpoint.operate,close(){
  if(!stopping){
   endpoint.beginClose();
   stopping=(async()=>{
    await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
    await endpoint.close();
    platform.close();
   })();
  }
  return stopping;
 }});
}
