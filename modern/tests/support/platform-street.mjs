/** One managed street over real HTTPS with a clock the test can move. Import
 * it dynamically when the test must register module hooks first. */
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,realpath,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer as reserve} from 'node:net';
import {request} from 'node:https';
import {createLoopbackCertificate} from '../../scripts/play-local.mjs';
import {getAccountWorldRuntimePin} from '../../scripts/dev-local-account.mjs';
import {startFPlatformHttps} from '../../src/f-platform-https.mjs';
// The page's own strict reply checks, fed with the real server replies.
const clientSource=await readFile(new URL('../../local-ui/account-entry-client.js',import.meta.url));
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+clientSource.toString('base64'));

export async function withStreet(run,{streets=['street-a'],rule=process.env.E_STREET_RULE??'standard-street',administration=false}={}){
 const root=await realpath(await mkdtemp(join(tmpdir(),'e-street-')));
 // Only this process sees the shifted clock; every other part is the real one.
 const real=Date.now.bind(Date);let offset=0,server;Date.now=()=>real()+offset;
 try{
  const [masterDirectory,bindingDirectory,metadataDirectory,worldRoot,commonDirectory]=['masters','bindings','streets','worlds','common'].map(n=>join(root,n)),adminDirectory=join(root,'admin');
  let administrator=null;
  for(const dir of [masterDirectory,bindingDirectory,metadataDirectory,worldRoot,commonDirectory,adminDirectory])await mkdir(dir,{mode:0o700});
  const probe=reserve();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
  const {key,cert}=createLoopbackCertificate(real()),operator=Object.freeze({}),origin='https://127.0.0.1:'+port;
  const boot=async mode=>startFPlatformHttps({publicOrigin:origin,key,cert,resolveAdministrator:id=>administrator!==null&&id===administrator?operator:null,serviceOptions:{authorizeAdministrator:c=>c===operator,masterDirectory,bindingDirectory,metadataDirectory,worldRoot,
   runtimePin:await getAccountWorldRuntimePin(rule),enableManagedTime:true,enableManagedMultiOwnerLifecycle:true,masterMode:mode,bindingMode:mode,metadataMode:mode,commonDirectory,commonMode:mode,
   ...(administration?{adminDirectory,adminMode:mode}:{})}});
  server=await boot('create');
  for(const operatingStreetId of streets){
   await server.operate('open',operator,{operatingStreetId,settingsVersionId:rule+'-source-v1'});
   await server.operate('serve',operator,{operatingStreetId});await server.operate('activate',operator,{operatingStreetId});
  }
  const advance=async seconds=>{
   offset+=seconds*1000;
   const {due}=await server.operate('due',operator);assert.ok(due.length);
   for(const row of due)assert.equal((await server.operate('source-time',operator,{operatingStreetId:row.operatingStreetId,expectedRevision:row.expectedWorldRevision,expectedGeneration:row.expectedGeneration})).code,'SOURCE_TURN_COMMITTED');
  };
  function player(n,operatingStreetId=streets[0],{address=n,browser=n}={}){
   let cookies={};
   const name=['第一','第二','第三'][n-1]??'甲乙丙丁戊己庚辛壬癸'[n-4]+'家',master={loginName:['firstplayer','secondplayer','thirdplayer'][n-1]??'player'+n,password:'controlled player '+n+' password'},owner={ownerName:name+'店主',password:'shop_'+n};
   const send=(path,body)=>new Promise((resolve,reject)=>{
    const bytes=body===undefined?null:JSON.stringify(body);
    const req=request({host:'127.0.0.1',localAddress:'127.0.0.'+address,port,path,ca:cert,agent:false,method:bytes===null?'GET':'POST',headers:{Origin:origin,'User-Agent':'street-time '+browser,Cookie:Object.values(cookies).join('; '),
     ...(bytes===null?{}:{'Content-Type':'application/json','X-Akimono-Csrf':'1','Content-Length':Buffer.byteLength(bytes)})}},res=>{
     let text='';res.on('data',x=>text+=x);res.on('error',reject);
     res.on('end',()=>{for(const raw of res.headers['set-cookie']??[]){const pair=raw.split(';')[0];cookies[pair.split('=')[0]]=pair}resolve({status:res.statusCode,body:JSON.parse(text)})});
    });req.on('error',reject);req.end(bytes);
   });
   const game=(path,body)=>send('/street/'+operatingStreetId+'/api/account/'+path,body);
   const pages=createAccountEntryClient(async(path,{body:sent})=>{const {status,body}=await game(path.replace('/api/account/',''),sent&&JSON.parse(sent));return {status,json:async()=>body}});
   return {game,pages,owner,master,platform:(path,body)=>send('/api/platform/'+path,body),
    /** What the platform tells this account about the street. */
    async binding(){return (await send('/api/platform/streets')).body},
    async register(){
     const {expectedRevision}=(await send('/api/platform/shop/registration-revision',{operatingStreetId})).body;
     return send('/api/platform/shop/register',{operatingStreetId,registration:{expectedRevision,ownerName:owner.ownerName,shopName:name+'小店',icon:n,password:owner.password,confirmation:owner.password}});
    },
    /** A visitor of the street: the master account alone. */
    async visit(){cookies={};await send('/api/platform/master/login',master)},
    async open(){
     await send('/api/platform/master/register',master);await send('/api/platform/master/login',master);
     const {expectedRevision}=(await send('/api/platform/shop/registration-revision',{operatingStreetId})).body;
     assert.equal((await send('/api/platform/shop/register',{operatingStreetId,registration:{expectedRevision,ownerName:owner.ownerName,shopName:name+'小店',icon:n,password:owner.password,confirmation:owner.password}})).body.state,'committed');
    },
    async enter(){cookies={};await send('/api/platform/master/login',master);return (await send('/street/'+operatingStreetId+'/api/account/login',owner)).status}};
  }
  /** The two signed generations, older first. */
  const saves=async(operatingStreetId=streets[0])=>(await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(worldRoot,operatingStreetId,n),'utf8'))))).sort((a,b)=>a.generation-b.generation).map(s=>JSON.parse(s.world));
  const restart=async(between=()=>{})=>{await server.close();await between(commonDirectory);server=await boot('open');
   const paused=administration?(await server.operate('overview',operator)).filter(row=>row.paused).map(row=>row.operatingStreetId):[];
   for(const operatingStreetId of streets.filter(id=>!paused.includes(id)))await server.operate('serve',operator,{operatingStreetId})};
  /** Makes this master account the administrator, as a deployment would. */
  const appoint=async p=>{administrator=(await server.operate('account',operator,p.master.loginName)).accountId};
  await run({origin,advance,player,saves,restart,appoint,commonFile:join(commonDirectory,'common-files.json')});
 }finally{
  try{await server?.close()}finally{Date.now=real;await rm(root,{recursive:true,force:true})}
 }
}
