/** F-owned direct HTTPS entry. E is the only platform dispatcher/authority.
 * No D origin, proxy, session issuance or automatic runtime-pin selection. */
import {createServer} from 'node:https';
import {readFileSync} from 'node:fs';
import {createPlatformHttpEndpoint,isPlatformHttpRequest} from './platform/platform-http.mjs';

const views=new Map([
 ['/', ['商人物語','<p>登入主帳號後選擇商店街。主帳號與店主帳號分開。</p><p><a href="/platform/login">主帳號登入</a>　<a href="/platform/register">主帳號登記</a></p>']],
 ['/platform/login',['主帳號登入','<form id="credentials" method="post" action="/platform/login"><label>帳號 <input name="loginName" required autocomplete="username" minlength="3" maxlength="64" pattern="[a-z][a-z0-9._\\x2d]{2,63}"></label><label>密碼 <input name="password" type="password" required autocomplete="current-password" minlength="12" maxlength="128"></label><button disabled>登入</button></form><a href="/platform/register">登記主帳號</a>']],
 ['/platform/register',['主帳號登記','<form id="credentials" method="post" action="/platform/register"><label>帳號 <input name="loginName" required autocomplete="username" minlength="3" maxlength="64" pattern="[a-z][a-z0-9._\\x2d]{2,63}"></label><label>密碼 <input name="password" type="password" required autocomplete="new-password" minlength="12" maxlength="128"></label><button disabled>登記</button></form><a href="/platform/login">返回登入</a>']],
 ['/platform/streets',['選擇商店街','<p id="identity"></p><div id="streets"></div><section id="selection" hidden><h2>店鋪歸屬</h2><p id="binding"></p><button id="reconcile" hidden>查核待確認的開店紀錄</button><p>正式店主登入及新開店接線尚未開放；主帳號不能代替店主身分。</p></section><button id="logout">登出主帳號</button>']]
]);
function page(title,body){
 return Buffer.from('<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+title+'｜商人物語</title><link rel="stylesheet" href="/platform/player.css"><script type="module" src="/platform/player.js"></script></head><body><header><a href="/">商人物語</a></header><main><h1>'+title+'</h1>'+body+'<p id="notice" role="status" aria-live="polite"></p></main></body></html>');
}
const csp="default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
function send(req,res,status,type,body){
 res.writeHead(status,{'Content-Type':type,'Content-Length':body.length,'Cache-Control':'no-store','Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
 res.end(req.method==='HEAD'?undefined:body);
}
/** Trusted deployment explicitly supplies reviewed E service options, TLS key/cert,
 * exact HTTPS origin and listen address. No implicit provisioning or deployment. */
export async function startFPlatformHttps({serviceOptions,publicOrigin,key,cert,host='127.0.0.1',resolveAdministrator}={}){
 const origin=new URL(publicOrigin);
 if(origin.protocol!=='https:'||origin.origin!==publicOrigin||!key||!cert)throw new TypeError('explicit HTTPS origin, key and certificate required');
 const files=new Map([...views].map(([url,[title,body]])=>[url,['text/html; charset=utf-8',page(title,body)]]));
 files.set('/platform/player.js',['text/javascript; charset=utf-8',readFileSync(new URL('../local-ui/platform-player.js',import.meta.url))]);
 files.set('/platform/player.css',['text/css; charset=utf-8',readFileSync(new URL('../local-ui/platform-player.css',import.meta.url))]);
 const server=createServer({key,cert,minVersion:'TLSv1.2',maxHeaderSize:8192,requestTimeout:15000,headersTimeout:10000});
 server.setTimeout(15000,socket=>socket.destroy());
 server.keepAliveTimeout=1000;
 const {createPlatformService}=await import('./platform/platform-service.mjs');
 const platform=createPlatformService(serviceOptions);
 let endpoint;
 try{
  endpoint=createPlatformHttpEndpoint({platform,publicOrigin,resolveAdministrator});
  server.on('request',(req,res)=>{
   // Preserve the raw namespace before any other routing. Never fall through.
   if(isPlatformHttpRequest(req)){void endpoint.handle(req,res);return}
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
 return Object.freeze({origin:publicOrigin,close(){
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
