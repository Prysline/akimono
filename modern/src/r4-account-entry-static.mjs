/** F38 exact local account entry only. Static bytes are loaded from a
 * fixed checkout allowlist; no request path is used as a filesystem path. */
import {readFile} from 'node:fs/promises';
const entries=[
 ['/', 'account-entry.html','text/html; charset=utf-8'],
 ['/account-entry.html','account-entry.html','text/html; charset=utf-8'],
 ['/account-entry.js','account-entry.js','text/javascript; charset=utf-8'],
 ['/account-entry-client.js','account-entry-client.js','text/javascript; charset=utf-8'],
 ['/style.css','style.css','text/css; charset=utf-8'],
 ['/assets/logo.gif','assets/logo.gif','image/gif'],
 // F89 frozen shop-c supply graph only; no arbitrary image serving.
 ...['t','r','b'].map(n=>['/assets/image/'+n+'.gif','assets/image/'+n+'.gif','image/gif']),
 // F103: exact existing frozen job, rank and specialty assets only.
 ...['','armor','book','cow','drug','guest','material','peddle','tool','weapon'].map(n=>['/assets/image/job/job'+n+'.gif','assets/image/job/job'+n+'.gif','image/gif']),
 ...Array.from({length:6},(_,i)=>['/assets/image/rank'+(i+1)+'.png','assets/image/rank'+(i+1)+'.png','image/png']),
 ...Array.from({length:10},(_,i)=>['/assets/image/item-typesign'+(i+1)+'.png','assets/image/item-typesign'+(i+1)+'.png','image/png']),
 // F109 original six dignity levels, fixed existing manifest assets only.
 ...Array.from({length:6},(_,i)=>['/assets/image/dig'+(i+1)+'.png','assets/image/dig'+(i+1)+'.png','image/png']),
 // F71 original library attendant, fixed source asset; no general image path.
 ['/assets/image/kao/kaolib.png','assets/image/kao/kaolib.png','image/png'],
 ['/assets/image/kao/kaobal.png','assets/image/kao/kaobal.png','image/png'],
 ['/assets/image/kao/kaoarmy.png','assets/image/kao/kaoarmy.png','image/png'],
 ...Array.from({length:10},(_,i)=>['/assets/image/item-type'+(i+1)+'.png','assets/image/item-type'+(i+1)+'.png','image/png']),
 ...Array.from({length:25},(_,i)=>['/assets/image/kao/kao'+(i+1)+'.png','assets/image/kao/kao'+(i+1)+'.png','image/png']),
];
export async function createAccountEntryStaticHandler({uiRoot}){
 const assets=new Map(await Promise.all(entries.map(async ([route,file,type])=>[route,{type,bytes:await readFile(new URL(file,uiRoot))}])));
 return ({req,res,origin})=>{
  const asset=assets.get(req.url);
  if(!asset)return false;
  if(req.headers.host!==new URL(origin).host||!['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||
     (req.headers.origin!==undefined&&req.headers.origin!==origin))return false;
  if(!['GET','HEAD'].includes(req.method))return false;
  res.writeHead(200,{'content-type':asset.type,'content-length':asset.bytes.length,
    'cache-control':'no-store','x-content-type-options':'nosniff',
    'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"});
  res.end(req.method==='HEAD'?undefined:asset.bytes);
  return true;
 };
}
