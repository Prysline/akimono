/** F38 exact local account entry only. Static bytes are loaded from a
 * fixed checkout allowlist; no request path is used as a filesystem path. */
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const entries=[
 ['/', 'account-entry.html','text/html; charset=utf-8'],
 ['/account-entry.html','account-entry.html','text/html; charset=utf-8'],
 ['/account-entry.js','account-entry.js','text/javascript; charset=utf-8'],
 ['/account-entry-client.js','account-entry-client.js','text/javascript; charset=utf-8'],
 ['/style.css','style.css','text/css; charset=utf-8'],
];
// The checked-in, user-approved manifest is the exact raster allowlist.
// A request never selects a filesystem path. Validate bytes before serving.
async function approvedRasterEntries(uiRoot){
 const manifest=JSON.parse(await readFile(new URL('assets/manifest.json',uiRoot),'utf8'));
 if(!manifest.assets||typeof manifest.assets!=='object'||Array.isArray(manifest.assets))throw Error('Invalid approved asset manifest');
 const records=Object.entries(manifest.assets);
 for(const path of manifest.mapArtDelta?.assets??[]){
  if(!Object.hasOwn(manifest.assets,path))throw Error('Unlisted map asset');
 }
 return Promise.all(records.map(async ([path,meta])=>{
  if(!/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:gif|png)$/.test(path)||
     !meta||!(/^[a-f0-9]{64}$/.test(meta.sha256))||
     !Number.isSafeInteger(meta.width)||meta.width<1||!Number.isSafeInteger(meta.height)||meta.height<1)
   throw Error('Invalid approved raster record: '+path);
  const bytes=await readFile(new URL('assets/'+path,uiRoot));
  const png=path.endsWith('.png');
  const dimensions=png&&bytes.length>=24&&bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&bytes.subarray(12,16).toString()==='IHDR'?
   [bytes.readUInt32BE(16),bytes.readUInt32BE(20)]:
   !png&&bytes.length>=10&&['GIF87a','GIF89a'].includes(bytes.subarray(0,6).toString())?
   [bytes.readUInt16LE(6),bytes.readUInt16LE(8)]:[];
  if(dimensions[0]!==meta.width||dimensions[1]!==meta.height||createHash('sha256').update(bytes).digest('hex')!==meta.sha256)
   throw Error('Approved raster bytes mismatch: '+path);
  return ['/assets/'+path,{type:png?'image/png':'image/gif',bytes}];
 }));
}
/** Fixed route allowlist shared by the local entry and the HTTPS ingress. */
export async function loadAccountEntryAssets({uiRoot}){
 const assets=new Map(await Promise.all(entries.map(async ([route,file,type])=>[route,{type,bytes:await readFile(new URL(file,uiRoot))}])));
 for(const [route,asset] of await approvedRasterEntries(uiRoot))assets.set(route,asset);
 return assets;
}
export const accountEntryCsp="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
export async function createAccountEntryStaticHandler({uiRoot}){
 const assets=await loadAccountEntryAssets({uiRoot});
 return ({req,res,origin})=>{
  const asset=assets.get(req.url);
  if(!asset)return false;
  if(req.headers.host!==new URL(origin).host||!['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||
     (req.headers.origin!==undefined&&req.headers.origin!==origin))return false;
  if(!['GET','HEAD'].includes(req.method))return false;
  res.writeHead(200,{'content-type':asset.type,'content-length':asset.bytes.length,
    'cache-control':'no-store','x-content-type-options':'nosniff',
    ...(req.url==='/'?{'x-akimono-approved-raster-manifest':'1'}:{}),
    'content-security-policy':accountEntryCsp});
  res.end(req.method==='HEAD'?undefined:asset.bytes);
  return true;
 };
}
