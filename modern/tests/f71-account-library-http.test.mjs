import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {request} from 'node:http';
import {mkdtemp,rm,readFile,readdir,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {reviewOriginalLibrary,describeOriginalLibrary} from '../src/original-library-view.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
async function inventory(root){
 const result=[];
 async function walk(dir,relative=''){
  for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
   const path=join(dir,entry.name),rel=relative+entry.name;
   if(entry.isDirectory())await walk(path,rel+'/');
   else {const bytes=await readFile(path),meta=await stat(path);result.push([rel,meta.mtimeMs,createHash('sha256').update(bytes).digest('hex')]);}
  }
 }
 await walk(root);return result;
}
test('F71 native account guest library all exact chapters, fixed asset and immutable save',{timeout:120000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'akimono-f71-library-'));
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
 const child=fork(fileURLToPath(new URL('../scripts/dev-local-account.mjs',import.meta.url)),[],{env:{...env,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 let output='',error='';child.stderr.on('data',b=>error+=b);
 const exited=once(child,'exit');
 t.after(async()=>{if(child.connected)child.disconnect();await exited;await rm(directory,{recursive:true,force:true});});
 const origin=await new Promise((resolve,reject)=>{
  child.stdout.on('data',b=>{output+=b;const m=output.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
  exited.then(([code])=>reject(Error('account exited '+code+' '+error)),reject);
 });
 const source=normalizeLocalSourceText(await readFile(new URL('../../custom/library.cgi',import.meta.url),'utf8')),review=reviewOriginalLibrary(source);
 const before=await inventory(directory),call=path=>fetch(origin+'/api/account/'+path);
 assert.equal((await call('commerce')).status,401);
 assert.deepEqual(await (await call('library')).json(),describeOriginalLibrary(review));
 for(let id=0;id<8;id++)assert.deepEqual(await (await call('library?t='+id)).json(),describeOriginalLibrary(review,id));
 // Fetch normalizes an empty query away. Exercise the exact HTTP request-target
 // with node:http's explicit path option, not a URL object.
 const rawStatus=path=>new Promise((resolve,reject)=>{
  const req=request({hostname:'127.0.0.1',port:Number(new URL(origin).port),method:'GET',path},res=>{
   res.on('error',reject);res.resume();res.on('end',()=>resolve(res.statusCode));
  });
  req.on('error',reject);req.end();
 });
 assert.equal(await rawStatus('/api/account/library'),200);
 for(let id=0;id<8;id++)assert.equal(await rawStatus('/api/account/library?t='+id),200);
 for(const query of ['?t=8','?t=-1','?t=01','?t=0&t=1','?other=1','?t=%31','?'])
  assert.equal(await rawStatus('/api/account/library'+query),400,'raw request-target '+query);
 assert.equal((await fetch(origin+'/api/account/library',{method:'POST',headers:{origin,'content-type':'application/json'},body:'{}'})).status,405);
 assert.equal((await fetch(origin+'/api/account/library',{headers:{origin:'http://example.invalid'}})).status,403);
 const portrait=await fetch(origin+'/assets/image/kao/kaolib.png');assert.equal(portrait.status,200);
 assert.equal(createHash('sha256').update(Buffer.from(await portrait.arrayBuffer())).digest('hex'),'42c9bf9a2caff382c704f2aa40965869786338d761982c66df46944d1e5f7b11');
 assert.equal((await fetch(origin+'/assets/image/kao/kaolib.png',{method:'HEAD'})).status,200);
 assert.equal((await fetch(origin+'/assets/image/kao/kaolib.png?x=1')).status,404);
 assert.equal((await fetch(origin+'/assets/manifest.json')).status,404);
 {const {menu,...rest}=await (await call('status')).json();assert.deepEqual(rest,{ok:true,revision:1});assert.deepEqual(Object.keys(menu).sort(),['activeShops','settlement']);assert.match(menu.settlement,/^\[下次決算 \d\d\/\d\d \d\d:\d\d 還有.+\]$/);}
 assert.deepEqual(await inventory(directory),before);
});
