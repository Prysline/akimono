/** Two owners on one street: platform time moves for both, trades work during
 * EVENTs, and an absent owner's shop closes while the other keeps playing. */
import test from 'node:test';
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

test('a street with two owners advances, settles and closes only the absent one',{timeout:300000},async()=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'e-street-time-')));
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
   const pages=createAccountEntryClient(async path=>{const {status,body}=await game(path.replace('/api/account/',''));return {status,json:async()=>body}});
   return {game,pages,
    async rename(value,code){
     const {revision}=(await game('commerce')).body,reply=await game('profile',{expectedRevision:revision,mode:'owname',value});
     if(code)return assert.deepEqual([reply.status,reply.body.code],[409,code]);
     assert.equal(reply.status,200,reply.body.code);assert.equal((await game('commerce')).status,401,'a new name enters again');
     assert.equal(await this.enter(),401,'the old name is gone');owner.ownerName=value;assert.equal(await this.enter(),200);
    },
    async visit(){cookies={};await send('/api/platform/master/login',master)},
    async open(){
     await send('/api/platform/master/register',master);await send('/api/platform/master/login',master);
     const {expectedRevision}=(await send('/api/platform/shop/registration-revision',{operatingStreetId})).body;
     assert.equal((await send('/api/platform/shop/register',{operatingStreetId,registration:{expectedRevision,ownerName:owner.ownerName,shopName:name+'小店',icon:n,password:owner.password,confirmation:owner.password}})).body.state,'committed');
    },
    async enter(){cookies={};await send('/api/platform/master/login',master);return (await send('/street/'+operatingStreetId+'/api/account/login',owner)).status},
    async set(mode,value,code){
     const {revision}=(await game('commerce')).body,reply=await game('profile',{expectedRevision:revision,mode,value});
     if(code)assert.deepEqual([reply.status,reply.body.code],[409,code]);else assert.equal(reply.status,200,mode+' '+reply.body.code);
     return (await game('commerce')).body;
    },
    async trade(){
     const before=(await game('commerce')).body,offer=before.marketOffers.filter(o=>o.canBuy&&o.price<=1000&&o.itemId!==11).sort((a,b)=>b.price-a.price)[0];
     assert.ok(offer,'an affordable wholesale offer');
     const bought=await game('buy',{expectedRevision:before.revision,itemId:offer.itemId,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
     // Random EVENTs and settlements may leave a shop without the money, even in
     // debt. Then the purchase is refused and nothing changes.
     if(before.shop.money<offer.price){
      assert.deepEqual([bought.status,bought.body.code],[409,'SOURCE_BOUNDARY_REJECTED']);
      const same=(await game('commerce')).body;assert.deepEqual([same.revision,same.shop],[before.revision,before.shop]);return same;
     }
     assert.equal(bought.status,200,JSON.stringify([bought.body,offer,before.shop.money,before.nowSeconds]));
     assert.equal((await game('showcase',{expectedRevision:before.revision+1,shelf:0,itemId:offer.itemId,per:80,priceOverride:0})).status,200);
     const after=(await game('commerce')).body;assert.equal(after.shop.showcase[0],offer.itemId);return after;
    }};
  }
  const one=player(1),two=player(2);
  await one.open();await advance(301);
  // Settings of a street with one shop, then of a shared one.
  assert.equal(await one.enter(),200);assert.equal((await one.set('comment','只有一家')).ownerProfile.comment,'只有一家');
  await two.open();await advance(400);
  for(const p of [one,two]){assert.equal(await p.enter(),200);await p.trade()}
  await one.set('shopname','第二小店','PROFILE_DUPLICATE');await one.set('comment','a<b','PROFILE_CHARACTERS');await one.set('restart','restart','PROFILE_AGE');
  assert.equal((await one.set('icon',9)).ownerArtwork.icon,9);
  const paid=(await one.game('commerce')).body.shop.money,renamed=(await one.set('shopname','第壹小店')).shop;
  assert.deepEqual([renamed.shopName,renamed.money],['第壹小店',paid-50000]);
  assert.match(JSON.stringify((await two.pages.news()).rows),/第一小店將店鋪名稱改成第壹小店了。/);
  assert.equal((await two.set('comment','歡迎光臨')).ownerProfile.comment,'歡迎光臨');
  // A settlement in between, then trades again whatever EVENT is active.
  await advance(200000);
  for(const p of [one,two]){assert.equal(await p.enter(),200);await p.trade()}
  // Every street page is readable by each owner and by a visitor.
  const readable=async(pages,guest)=>{
   const reads={streets:await pages.streetLists({guest}),byShop:await pages.streetLists({guest,filters:{ds:101,senditem:101}}),survey:await pages.marketSurvey({guest}),news:await pages.news({guest}),
    awards:await pages.newsAwards({guest}),lord:await pages.lord({guest}),...Object.fromEntries(await Promise.all(['ranking','dignity','top'].map(async kind=>[kind,await pages.newsRanking({guest,kind})])))};
   if(!guest)Object.assign(reads,{palace:await pages.palace(),army:await pages.army(),topic:await pages.news({topic:true})});
   for(const [name,view] of Object.entries(reads))assert.equal(view.kind,'ok',name+(guest?' (visitor)':''));
   assert.deepEqual(reads.streets.groups.map(g=>g.shopname).sort(),['第壹小店','第二小店'].sort());
   assert.deepEqual(reads.byShop.groups.map(g=>g.shopId),[101]);
   assert.deepEqual(reads.ranking.ranking.rows.map(row=>row.shopId),reads.streets.groups.map(g=>g.shopId));
   assert.equal(reads.streets.products.length,2);assert.equal(reads.news.search.targets.length,3);
  };
  for(const p of [one,two]){assert.equal(await p.enter(),200);await readable(p.pages,false)}
  await one.visit();await readable(one.pages,true);
  await advance(500000);assert.equal(await one.enter(),200);await one.trade();
  // Starting over on a shared street: only the own row, announced to all.
  const restarted=(await one.set('restart','restart'));
  assert.deepEqual([restarted.shop.id,restarted.shop.shopName,restarted.shop.money,restarted.ownerProfile.comment,restarted.ownerArtwork.icon],[100,'第壹小店',100000,'',9]);
  assert.match(JSON.stringify((await one.pages.news()).rows),/第壹小店重新出發了。/);
  assert.equal(await two.enter(),200);await one.rename('第二店主','PROFILE_DUPLICATE');await one.rename('新任店主');
  assert.equal((await one.game('commerce')).body.shop.ownerName,'新任店主');await one.trade();
  // A login alone keeps a shop: only the owner who stays away loses it.
  for(let i=0;i<3;i++){await advance(300000);assert.equal(await one.enter(),200)}
  assert.equal(await two.enter(),403,'the absent owner lost the shop');
  const kept=(await one.game('commerce')).body;assert.equal(kept.shop.id,100);
  // A restart replays the whole signed history, several-shop Turns included.
  await server.close();server=await boot('open');await server.operate('serve',operator,{operatingStreetId});
  assert.equal(await one.enter(),200);
  const resumed=(await one.game('commerce')).body;
  assert.deepEqual([resumed.shop,resumed.nowSeconds],[kept.shop,kept.nowSeconds]);
  await advance(400);assert.equal(await one.enter(),200);await one.trade();
 }finally{
  try{await server?.close()}finally{Date.now=real;await rm(root,{recursive:true,force:true})}
 }
});
