/** Two owners share the king's task: the whole way from login to the signed
 * save and its replay is the real one. Only the start of a new shop is raised
 * in this process, because 20,000 points take days of trading. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {mkdtemp,mkdir,readFile,realpath,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer as reserve} from 'node:net';
import {request} from 'node:https';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

let raised=0;
registerHooks({load(url,context,next){
 const loaded=next(url,context);if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 const source=String(loaded.source).replace('const CORE_RANK = 5010;',()=>{raised++;return 'const CORE_RANK = 10000;'})
  .replace('  return {\n    id, status: 1,',text=>{raised++;return '  for(const [id,limit] of [[57,600],[68,100],[31,2500],[41,500],[53,500],[47,500]])item[id-1]=limit;\n'+text.replace('id, status: 1,','id, status: 1, profitstock: 500000,')});
 return {...loaded,source};
}});
const {createLoopbackCertificate}=await import('../../scripts/play-local.mjs');
const {getAccountWorldRuntimePin}=await import('../../scripts/dev-local-account.mjs');
const {startFPlatformHttps}=await import('../../src/f-platform-https.mjs');
const {sourceCommandDraws}=await import('../../src/local-source-command-draws.mjs');
const palaceProbe=fileURLToPath(new URL('../original-perl/original-r4-palace-multishop-probe.pl',import.meta.url));
const clientSource=await readFile(new URL('../../local-ui/account-entry-client.js',import.meta.url));
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+clientSource.toString('base64'));

test('two owners take turns with the task of the king',{timeout:300000},async()=>{
 assert.equal(raised,2);
 const root=await realpath(await mkdtemp(join(tmpdir(),'e-owner-palace-')));
 // Only this process sees the shifted clock; every other part is the real one.
 const real=Date.now.bind(Date);let offset=0,server;Date.now=()=>real()+offset;
 try{
  const [masterDirectory,bindingDirectory,metadataDirectory,worldRoot]=['masters','bindings','streets','worlds'].map(n=>join(root,n));
  for(const dir of [masterDirectory,bindingDirectory,metadataDirectory,worldRoot])await mkdir(dir,{mode:0o700});
  const probe=reserve();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
  const {key,cert}=createLoopbackCertificate(real()),operator=Object.freeze({}),operatingStreetId='street-a',origin='https://127.0.0.1:'+port;
  const boot=async mode=>startFPlatformHttps({publicOrigin:origin,key,cert,serviceOptions:{authorizeAdministrator:c=>c===operator,masterDirectory,bindingDirectory,metadataDirectory,worldRoot,
   runtimePin:await getAccountWorldRuntimePin(),enableManagedTime:true,enableManagedMultiOwnerLifecycle:true,masterMode:mode,bindingMode:mode,metadataMode:mode}});
  server=await boot('create');
  await server.operate('open',operator,{operatingStreetId,settingsVersionId:'standard-street-source-v1'});
  await server.operate('serve',operator,{operatingStreetId});await server.operate('activate',operator,{operatingStreetId});
  const advance=async seconds=>{
   offset+=seconds*1000;
   const row=(await server.operate('due',operator)).due[0];
   assert.equal((await server.operate('source-time',operator,{operatingStreetId,expectedRevision:row.expectedWorldRevision,expectedGeneration:row.expectedGeneration})).code,'SOURCE_TURN_COMMITTED');
  };
  function player(n){
   let cookies={};
   const name=['第一','第二'][n-1],master={loginName:['firstplayer','secondplayer'][n-1],password:'controlled player '+n+' password'},owner={ownerName:name+'店主',password:'shop_'+n};
   const send=(path,body)=>new Promise((resolve,reject)=>{
    const bytes=body===undefined?null:JSON.stringify(body);
    const req=request({host:'127.0.0.1',localAddress:'127.0.0.'+n,port,path,ca:cert,agent:false,method:bytes===null?'GET':'POST',headers:{Origin:origin,'User-Agent':'street-time '+n,Cookie:Object.values(cookies).join('; '),
     ...(bytes===null?{}:{'Content-Type':'application/json','X-Akimono-Csrf':'1','Content-Length':Buffer.byteLength(bytes)})}},res=>{
     let text='';res.on('data',x=>text+=x);res.on('error',reject);
     res.on('end',()=>{for(const raw of res.headers['set-cookie']??[]){const pair=raw.split(';')[0];cookies[pair.split('=')[0]]=pair}resolve({status:res.statusCode,body:JSON.parse(text)})});
    });req.on('error',reject);req.end(bytes);
   });
   const game=(path,body)=>send('/street/'+operatingStreetId+'/api/account/'+path,body);
   const pages=createAccountEntryClient(async(path,{body:sent})=>{const {status,body}=await game(path.replace('/api/account/',''),sent&&JSON.parse(sent));return {status,json:async()=>body}});
   return {game,pages,owner,
    async open(){
     await send('/api/platform/master/register',master);await send('/api/platform/master/login',master);
     const {expectedRevision}=(await send('/api/platform/shop/registration-revision',{operatingStreetId})).body;
     assert.equal((await send('/api/platform/shop/register',{operatingStreetId,registration:{expectedRevision,ownerName:owner.ownerName,shopName:name+'小店',icon:n,password:owner.password,confirmation:owner.password}})).body.state,'committed');
    },
    async enter(){cookies={};await send('/api/platform/master/login',master);return (await send('/street/'+operatingStreetId+'/api/account/login',owner)).status}};
  }
  const one=player(1),two=player(2);
  const saves=async()=>(await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(worldRoot,operatingStreetId,n),'utf8'))))).sort((a,b)=>a.generation-b.generation).map(s=>JSON.parse(s.world));
  let compared=0;
  const give=async p=>{const {revision}=(await p.game('commerce')).body;return p.pages.completePalace({expectedRevision:revision})};
  const deliver=async(p,peer)=>{
   assert.equal(await p.enter(),200);
   const before=await p.pages.palace();assert.equal(before.kind,'ok');assert.equal(before.submissionAvailable,true);
   // The next task is drawn, so the same goods may be asked for once too often.
   if(!before.canComplete){assert.equal((await give(p)).code,'PALACE_STOCK');return before.mission.index}
   const result=await give(p);assert.equal(result.kind,'ok',JSON.stringify(result));
   assert.deepEqual([result.details.itemId,result.details.consumedCount,result.details.dignity],[before.mission.item.itemId,before.mission.count,before.dignity+1]);
   const after=await p.pages.palace();assert.equal(after.dignity,before.dignity+1);
   const [was,now]=await saves(),me=now.shops.find(s=>s.name===p.owner.ownerName);
   assert.equal(me.item[before.mission.item.itemId-1],before.mission.owned-before.mission.count);
   assert.deepEqual(now.shops.filter(s=>s.id!==me.id),was.shops.filter(s=>s.id!==me.id));
   // The frozen palace.cgi and palace-s.cgi, fed with the save before it.
   if(process.platform!=='win32'){
    const [sample]=sourceCommandDraws({world:was,kind:'complete-palace-mission',args:{shopId:me.id},count:1}),own=was.shops.find(s=>s.id===me.id);
    const o=JSON.parse(execFileSync('perl',[palaceProbe],{encoding:'utf8',input:JSON.stringify({shops:was.shops,town:before.mission.index?{evt:String(before.mission.index)}:{},actorId:me.id,sample,cachedPoint:own.point})}));
    assert.equal(o.drawCount,1);assert.equal(Number(o.town.evt),after.mission.index);compared++;
    const native=o.shops.find(s=>s.id===me.id);assert.deepEqual([me.item,me.dignity,me.money,me.rank,me.time],[native.item,native.dignity,native.money,native.rank,native.time].map(x=>Array.isArray(x)?x.map(Number):Number(x)));
   }
   if(peer){assert.equal(await peer.enter(),200);const seen=await peer.pages.palace();assert.equal(seen.mission.index,after.mission.index,'one task for the street')}
   assert.match(JSON.stringify((await p.pages.news()).rows),/小店達成了國王的使命/);
   return after.mission.index;
  };
  await one.open();await advance(301);
  // The first task is number 0; a street with one shop, a Turn, then two.
  assert.equal(await one.enter(),200);assert.equal((await one.pages.palace()).mission.index,0);
  let index=await deliver(one);await advance(400);
  assert.equal(await one.enter(),200);assert.equal((await one.pages.palace()).mission.index,index,'a Turn keeps the task');
  await two.open();assert.equal(await two.enter(),200);assert.equal((await two.pages.palace()).mission.index,index,'a registration keeps the task');
  // The newcomer outranks the first owner, so the saved rows are in another order.
  assert.equal((await two.pages.lord()).kind,'ok');assert.equal((await two.pages.army()).kind,'ok');
  await deliver(two,one);await deliver(one,two);await advance(400);index=await deliver(two,one);
  // A stale revision and a body with a foreign field change nothing.
  assert.equal(await two.enter(),200);const {revision}=(await two.game('commerce')).body;
  assert.equal((await two.game('palace/mission',{expectedRevision:revision-1})).status,409);
  assert.equal((await two.game('palace/mission',{expectedRevision:revision,shopId:100})).status,400);
  assert.equal((await two.game('commerce')).body.revision,revision);
  await server.close();server=await boot('open');await server.operate('serve',operator,{operatingStreetId});
  assert.equal(await two.enter(),200);assert.equal((await two.pages.palace()).mission.index,index,'the replayed save keeps the task');
  await advance(400);await deliver(two,one);
  // Handing in until the stock is gone ends with the original refusal.
  let refused;for(let n=0;n<60&&!refused;n++){assert.equal(await two.enter(),200);const r=await give(two);if(r.kind!=='ok')refused=r}
  assert.equal(refused?.code,'PALACE_STOCK');assert.equal((await two.pages.palace()).canComplete,false);
  if(process.platform!=='win32')assert.ok(compared>=2);
 }finally{
  try{await server?.close()}finally{Date.now=real;await rm(root,{recursive:true,force:true})}
 }
});
