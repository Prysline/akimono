/** Guards the stored field layout. Every stored part carries its own format id;
 * a later version can only convert old saves if a changed layout also gets a
 * new id. See docs/save-format.md. Accept an intended change with
 *   UPDATE_SAVE_SHAPE=1 node --test tests/save-content-shape.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,readdir,realpath,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,relative,sep} from 'node:path';
import {createServer as reserve} from 'node:net';
import {request} from 'node:https';
import {createLoopbackCertificate} from '../scripts/play-local.mjs';
import {getAccountWorldRuntimePin} from '../scripts/dev-local-account.mjs';
import {startFPlatformHttps} from '../src/f-platform-https.mjs';

const snapshotFile=new URL('./save-content-shape.json',import.meta.url);
const idName=/^(?:format|schema)$/,isId=v=>typeof v==='string'&&/^akimono\.[a-z0-9.-]+\.v\d+$/.test(v);
// Keys that name one item, shop, file or street are data, not layout.
const keyName=k=>/^\d+$/.test(k)?'<number>':/^[a-f0-9]{16,}$/.test(k)?'<digest>':/[/.]|^street-/.test(k)?'<name>':k;
function walk(value,at,out){
 const add=type=>{(out.paths[at]??=new Set()).add(type)};
 if(value===null)return add('null');
 if(Array.isArray(value)){add('array');for(const v of value)walk(v,at+'[]',out);return}
 if(typeof value==='object'){add('object');for(const [k,v] of Object.entries(value)){if(idName.test(k)&&isId(v))out.ids.add(v);walk(v,at+'.'+keyName(k),out)}return}
 if(typeof value==='string'&&/^[[{]/.test(value)){let inner;try{inner=JSON.parse(value)}catch{}if(inner!==undefined)return walk(inner,at+'(json)',out)}
 add(typeof value);
}
const fileName=n=>n.split(sep).map(p=>/^world-[ab]\.json$/.test(p)?'world-*.json':/^[a-f0-9]{64}$/.test(p)?'<digest>':/^street-(?!intents)/.test(p)?'<street>':p.replace(/[a-f0-9]{16,}/g,'<digest>')).join('/');
async function stored(root){
 // State that depends on chance, and the replay log that only the same build reads.
 const chance=/\.(?:eventState|itemtoday|itemyesterday|exp|user|commands)\b.|^\$\.careerProof\(json\)\.(?:anchor|checkpoint)\b/;
 const parts={};
 for(const entry of await readdir(root,{recursive:true,withFileTypes:true})){
  if(!entry.isFile())continue;
  const file=join(entry.parentPath,entry.name),name=fileName(relative(root,file)),out=parts[name]??={ids:new Set(),paths:{}},text=await readFile(file,'utf8');
  let value;try{value=JSON.parse(text)}catch{}
  if(value!==null&&typeof value==='object')walk(value,'$',out);else out.paths.$=new Set(['text']);
 }
 return Object.fromEntries(Object.keys(parts).sort().map(n=>[n,{ids:[...parts[n].ids].sort(),paths:Object.fromEntries(Object.keys(parts[n].paths).filter(p=>!chance.test(p)).sort().map(p=>[p,[...parts[n].paths[p]].sort()]))}]));
}
async function play(root){
 const real=Date.now.bind(Date);let offset=0,server;Date.now=()=>real()+offset;
 try{
  const directory={};for(const n of ['masters','bindings','streets','worlds','common']){directory[n]=join(root,n);await mkdir(directory[n],{mode:0o700})}
  const probe=reserve();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));
  const {key,cert}=createLoopbackCertificate(real()),operator=Object.freeze({}),operatingStreetId='street-a',origin='https://127.0.0.1:'+port;
  server=await startFPlatformHttps({publicOrigin:origin,key,cert,serviceOptions:{authorizeAdministrator:c=>c===operator,masterDirectory:directory.masters,bindingDirectory:directory.bindings,
   metadataDirectory:directory.streets,worldRoot:directory.worlds,commonDirectory:directory.common,commonMode:'create',runtimePin:await getAccountWorldRuntimePin(),
   enableManagedTime:true,enableManagedMultiOwnerLifecycle:true,masterMode:'create',bindingMode:'create',metadataMode:'create'}});
  await server.operate('open',operator,{operatingStreetId,settingsVersionId:'standard-street-source-v1'});
  await server.operate('serve',operator,{operatingStreetId});await server.operate('activate',operator,{operatingStreetId});
  const player=n=>{
   const cookies={},send=(path,body)=>new Promise((resolve,reject)=>{
    const bytes=body===undefined?null:JSON.stringify(body);
    const req=request({host:'127.0.0.1',localAddress:'127.0.0.'+n,port,path,ca:cert,agent:false,method:bytes===null?'GET':'POST',headers:{Origin:origin,'User-Agent':'save-shape '+n,Cookie:Object.values(cookies).join('; '),
     ...(bytes===null?{}:{'Content-Type':'application/json','X-Akimono-Csrf':'1','Content-Length':Buffer.byteLength(bytes)})}},res=>{
     let text='';res.on('data',x=>text+=x);res.on('error',reject);
     res.on('end',()=>{for(const raw of res.headers['set-cookie']??[]){const pair=raw.split(';')[0];cookies[pair.split('=')[0]]=pair}resolve({status:res.statusCode,body:JSON.parse(text)})});
    });req.on('error',reject);req.end(bytes);
   }),word=['第一','第二'][n-1],master={loginName:['firstplayer','secondplayer'][n-1],password:'controlled player '+n+' password'},owner={ownerName:word+'店主',password:'shop_'+n};
   return {game:(path,body)=>send('/street/'+operatingStreetId+'/api/account/'+path,body),
    async open(){
     await send('/api/platform/master/register',master);await send('/api/platform/master/login',master);
     const {expectedRevision}=(await send('/api/platform/shop/registration-revision',{operatingStreetId})).body;
     assert.equal((await send('/api/platform/shop/register',{operatingStreetId,registration:{expectedRevision,ownerName:owner.ownerName,shopName:word+'小店',icon:n,password:owner.password,confirmation:owner.password}})).body.state,'committed');
     assert.equal((await send('/street/'+operatingStreetId+'/api/account/login',owner)).status,200);
    }};
  };
  const one=player(1),two=player(2);await one.open();await two.open();
  offset+=301000;const row=(await server.operate('due',operator)).due[0];
  assert.equal((await server.operate('source-time',operator,{operatingStreetId,expectedRevision:row.expectedWorldRevision,expectedGeneration:row.expectedGeneration})).code,'SOURCE_TURN_COMMITTED');
  const v=(await one.game('commerce')).body,offer=v.marketOffers.find(o=>o.canBuy&&o.price<=1000&&o.itemId!==11);assert.ok(offer);
  assert.equal((await one.game('buy',{expectedRevision:v.revision,itemId:offer.itemId,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price})).status,200);
  assert.equal((await one.game('showcase',{expectedRevision:v.revision+1,shelf:0,itemId:offer.itemId,per:100,priceOverride:0})).status,200);
 }finally{Date.now=real;await server?.close()}
}
const layout=part=>JSON.stringify(part?.paths),ids=part=>JSON.stringify(part?.ids);
const WORLD='worlds/<street>/world-*.json';
// Parts without an id of their own are files of the street world.
function layoutChanges(before,after){
 return [...new Set([...Object.keys(before),...Object.keys(after)])].filter(n=>layout(before[n])!==layout(after[n])||ids(before[n])!==ids(after[n])).map(name=>{
  const owner=(after[name]??before[name]).ids.length?name:WORLD;
  return {name,newId:ids(before[owner])!==ids(after[owner])};
 });
}
test('a changed save layout needs a new format id',{timeout:300000},async()=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'save-shape-')));
 let known={released:false,parts:{}};try{known=JSON.parse(await readFile(snapshotFile,'utf8'))}catch(error){if(error.code!=='ENOENT')throw error}
 try{
  await play(root);const now=await stored(root),changes=layoutChanges(known.parts,now);
  // Before the first release no save is kept, so a change only has to be seen.
  // Afterwards old saves must be convertible: no change without a new id.
  if(known.released)assert.deepEqual(changes.filter(c=>!c.newId).map(c=>c.name),[],'the layout changed under an unchanged format id; see docs/save-format.md');
  if(process.env.UPDATE_SAVE_SHAPE==='1')await writeFile(snapshotFile,JSON.stringify({released:known.released,parts:now},null,1)+'\n');
  else assert.deepEqual(now,known.parts,'the save layout changed: '+changes.map(c=>c.name).join(', ')+'; see docs/save-format.md');
 }finally{await rm(root,{recursive:true,force:true})}
});
test('the guard tells a silent layout change from a versioned one',()=>{
 const part=(id,...paths)=>({ids:id?[id]:[],paths:Object.fromEntries(paths.map(p=>[p,['number']]))});
 const base={[WORLD]:part('akimono.a.v1','$.x'),'accounts.json':part('akimono.b.v1','$.y'),'worlds/log':part(null,'$')};
 assert.deepEqual(layoutChanges(base,base),[]);
 assert.deepEqual(layoutChanges(base,{...base,'accounts.json':part('akimono.b.v1','$.y','$.z')}),[{name:'accounts.json',newId:false}]);
 assert.deepEqual(layoutChanges(base,{...base,'accounts.json':part('akimono.b.v2','$.y','$.z')}),[{name:'accounts.json',newId:true}]);
 assert.deepEqual(layoutChanges(base,{...base,'worlds/log':part(null,'$','$.n')}),[{name:'worlds/log',newId:false}]);
 assert.deepEqual(layoutChanges(base,{...base,[WORLD]:part('akimono.a.v2','$.x'),'worlds/log':part(null,'$','$.n')}).map(c=>c.newId),[true,true]);
});
