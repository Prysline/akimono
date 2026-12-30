/** Actual HTTPS entry from a master account into its own D shop. Real street
 * servers, real passwords and signed saves; no mocked admission. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,realpath,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createServer as reserve} from 'node:net';
import {request} from 'node:https';
import {checkServerIdentity} from 'node:tls';
import {pathToFileURL} from 'node:url';
import {getAccountWorldRuntimePin} from '../../scripts/dev-local-account.mjs';
import {startFPlatformHttps} from '../../src/f-platform-https.mjs';

test('master account enters only its own committed shop through HTTPS',{timeout:180000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'e-owner-entry-')));
 let server,browser;
 try{
  const [masterDirectory,bindingDirectory,metadataDirectory,worldRoot]=['masters','bindings','streets','worlds'].map(n=>join(root,n));
  for(const dir of [masterDirectory,bindingDirectory,metadataDirectory,worldRoot])await mkdir(dir,{mode:0o700});
  const keyPath=join(root,'key.pem'),certPath=join(root,'cert.pem');
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',keyPath,'-out',certPath],{stdio:'ignore'});
  const key=await readFile(keyPath),cert=await readFile(certPath);
  const probe=reserve();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
  const origin='https://127.0.0.1:'+port,admin=Object.freeze({});let adminId;
  server=await startFPlatformHttps({publicOrigin:origin,key,cert,resolveAdministrator:id=>id===adminId?admin:null,
   serviceOptions:{authorizeAdministrator:c=>c===admin,masterDirectory,bindingDirectory,metadataDirectory,worldRoot,runtimePin:await getAccountWorldRuntimePin(),
    enableManagedTime:true,enableManagedMultiOwnerLifecycle:true,masterMode:'create',bindingMode:'create',metadataMode:'create'}});
  // Each client keeps cookies by name and, like a browser, by their path.
  function client(ip){
   const jar=new Map();
   const send=(path,{body,requestOrigin=origin,host='127.0.0.1:'+port,method}={})=>new Promise((resolve,reject)=>{
    const bytes=body===undefined?null:JSON.stringify(body);
    const cookie=[...jar.values()].filter(c=>path.startsWith(c.path)).map(c=>c.pair).join('; ');
    const req=request(origin+path,{ca:cert,servername:'',checkServerIdentity:(_host,peer)=>checkServerIdentity('127.0.0.1',peer),localAddress:ip,method:method??(bytes===null?'GET':'POST'),headers:{Host:host,'User-Agent':'owner-entry '+ip,
     ...(requestOrigin?{Origin:requestOrigin}:{}),...(cookie?{Cookie:cookie}:{}),
     ...(bytes===null?{}:{'Content-Type':'application/json','X-Akimono-Csrf':'1','Content-Length':Buffer.byteLength(bytes)})}},res=>{
     const chunks=[];res.on('data',x=>chunks.push(x));res.on('error',reject);res.on('end',()=>{
      for(const raw of res.headers['set-cookie']??[]){
       const pair=raw.split(';')[0],cookiePath=/; Path=([^;]+)/.exec(raw)[1],name=pair.split('=')[0]+cookiePath;
       if(/Max-Age=0$/.test(raw))jar.delete(name);else jar.set(name,{pair,path:cookiePath,raw});
      }
      const text=Buffer.concat(chunks).toString();
      resolve({status:res.statusCode,headers:res.headers,body:res.headers['content-type']?.startsWith('application/json')?JSON.parse(text):text});
     });
    });req.on('error',reject);req.setTimeout(15000,()=>req.destroy(Error('timeout')));req.end(bytes);
   });
   return {jar,send,platform:(path,body)=>send('/api/platform/'+path,body===undefined?{}:{body}),
    game:(street,path,body,options={})=>send('/street/'+street+'/api/account/'+path,{...(body===undefined?{}:{body}),...options})};
  }
  const operator=client('127.0.0.1'),operatorLogin={loginName:'adminone',password:'controlled admin password 123'};
  adminId=(await operator.platform('master/register',operatorLogin)).body.accountId;
  assert.equal((await operator.platform('master/login',operatorLogin)).status,200);
  for(const id of ['street-a','street-b'])for(const [step,extra] of [['open',{settingsVersionId:'standard-street-source-v1'}],['serve',{}],['activate',{}]])
   assert.equal((await operator.platform('admin/street/'+step,{operatingStreetId:id,...extra})).status,200,id+' '+step);
  async function player(name,ip){
   const c=client(ip),credentials={loginName:name,password:'controlled '+name+' password'};
   assert.equal((await c.platform('master/register',credentials)).status,201);
   assert.equal((await c.platform('master/login',credentials)).status,200);
   return {...c,credentials};
  }
  async function openShop(c,id,ownerName,shopName,password){
   const {expectedRevision}=(await c.platform('shop/registration-revision',{operatingStreetId:id})).body;
   const made=await c.platform('shop/register',{operatingStreetId:id,registration:{expectedRevision,ownerName,shopName,icon:3,password,confirmation:password}});
   assert.equal(made.body.state,'committed',JSON.stringify(made.body));return made.body.receipt.shopId;
  }
  const one=await player('playerone','127.0.0.2'),two=await player('playertwo','127.0.0.3');

  // Anybody may look at an open street; the shops stay closed to a visitor.
  const stranger=client('127.0.0.9'),anonymous=await stranger.send('/street/street-a/',{requestOrigin:null});
  assert.equal(anonymous.status,200);assert.equal((await stranger.game('street-a','commerce')).body.code,'OWNER_SESSION_DENIED');
  const unbound=await one.send('/street/street-a/',{requestOrigin:null});
  assert.equal(unbound.status,200);assert.equal((await one.send('/street/street-none/',{requestOrigin:null})).headers.location,'/#streets');
  // The earlier address of the street page leads to the homepage.
  assert.equal((await one.send('/platform/streets',{requestOrigin:null})).headers.location,'/#streets');
  const denied=await one.game('street-a','mail');
  assert.equal(denied.status,403);assert.equal(denied.body.code,'PLATFORM_COMMITTED_BINDING_REQUIRED');assert.equal(denied.headers['x-akimono-platform-entry'],'streets');

  const shopOneA=await openShop(one,'street-a','店主甲','甲之店鋪','pw_one'),shopOneB=await openShop(one,'street-b','店主甲','甲乙街店','pw_two');
  const shopTwoA=await openShop(two,'street-a','店主乙','乙之店鋪','pw_three');
  assert.notEqual(shopOneA,shopTwoA);
  const page=await one.send('/street/street-a/',{requestOrigin:null});
  assert.equal(page.status,200);assert.match(page.body,/account-login/);assert.match(page.headers['content-security-policy'],/form-action 'none'/);assert.equal(page.headers['x-akimono-approved-raster-manifest'],'1');
  assert.equal((await one.send('/account-entry.js')).status,200);assert.equal((await one.send('/account-entry.html')).status,404);

  // A master session is not an owner session, and it cannot open a shop that
  // another master account owns even with that owner's correct password.
  assert.equal((await one.game('street-a','commerce')).body.code,'OWNER_SESSION_DENIED');
  const before=(await one.game('street-a','status')).body.revision;
  for(const body of [{ownerName:'店主乙',password:'pw_three'},{ownerName:'店主甲',password:'wrong'}]){
   const refused=await one.game('street-a','login',body);
   assert.equal(refused.status,401);assert.equal(refused.body.code,'OWNER_LOGIN_DENIED');assert.equal(refused.headers['set-cookie'],undefined);
  }
  assert.equal((await one.game('street-a','status')).body.revision,before);
  assert.equal((await one.game('street-a','login',{ownerName:'店主甲',password:'pw_one'},{requestOrigin:'https://wrong.example'})).status,403);
  assert.equal((await one.game('street-a','login',{ownerName:'店主甲',password:'pw_one'},{requestOrigin:null})).body.code,'CSRF_REQUIRED');
  assert.equal((await one.game('street-a','commerce',undefined,{host:'wrong.example'})).status,403);

  // Two streets keep separate owner sessions for the same player.
  for(const [id,password,shopId] of [['street-a','pw_one',shopOneA],['street-b','pw_two',shopOneB]]){
   const entered=await one.game(id,'login',{ownerName:'店主甲',password});
   assert.equal(entered.status,200,JSON.stringify(entered.body));
   assert.match(entered.headers['set-cookie'][0],new RegExp('^akimono_owner=[a-f0-9]{64}; Path=/street/'+id+'/api/account; Secure; HttpOnly; SameSite=Strict$'));
   assert.equal((await one.game(id,'commerce')).body.shop.id,shopId);
  }
  const room=(await one.game('street-b','commerce')).body;
  assert.equal(room.shop.id,shopOneB);
  const gift=await one.game('street-b','gift',{expectedRevision:room.revision,itemId:79,useId:0,requestedCount:1});
  assert.equal(gift.status,200,JSON.stringify(gift.body));assert.equal(gift.body.details.shopId,shopOneB);
  // Direct registration would create a shop without a platform binding.
  assert.equal((await one.game('street-a','register',{})).status,404);

  // A stolen or left-over owner cookie is useless under another master.
  assert.equal((await two.game('street-a','login',{ownerName:'店主乙',password:'pw_three'})).status,200);
  const own=[...two.jar].find(([name])=>name.startsWith('akimono_owner')),foreign=[...one.jar].find(([name])=>name==='akimono_owner/street/street-a/api/account');
  two.jar.set(own[0],foreign[1]);
  assert.equal((await two.game('street-a','commerce')).body.code,'OWNER_SESSION_DENIED');
  assert.equal((await two.game('street-a','logout',{})).status,401);
  assert.equal((await one.game('street-a','commerce')).body.shop.id,shopOneA);

  for(const path of ['/street/street-a','/street/street-a/api/platform/master','/street/street-a/account-entry.js','/street/street-a/?x=1','/street/STREET/','/api/account/status'])
   assert.equal((await one.send(path)).status,404,path);

  // Ending the master session also closes the open owner session.
  assert.equal((await one.platform('master/logout',{})).status,200);
  const closed=await one.game('street-a','mail');
  assert.equal(closed.status,401);assert.equal(closed.headers['x-akimono-platform-entry'],'login');

  await t.test('browser walks from login to the shop',{skip:process.env.F129_PLAYWRIGHT_MODULE?false:'browser module not supplied'},async()=>{
   const {chromium}=await import(pathToFileURL(process.env.F129_PLAYWRIGHT_MODULE).href);
   browser=await chromium.launch({headless:true});
   const view=await (await browser.newContext({ignoreHTTPSErrors:true})).newPage(),errors=[];view.on('pageerror',e=>errors.push(e.message));
   await view.goto(origin+'/platform/login');
   await view.locator('[name=loginName]').fill(one.credentials.loginName);await view.locator('[name=password]').fill(one.credentials.password);
   await view.getByRole('button',{name:'登入',exact:true}).click();await view.waitForURL(/\/#streets$/);
   await view.getByRole('link',{name:'進入店鋪：標準街 A',exact:true}).click();await view.waitForURL('**/street/street-a/');
   await view.locator('#account-login').getByRole('link',{name:'［選擇商店街］'}).waitFor();
   await view.locator('#account-login [name=ownerName]').fill('店主甲');await view.locator('#account-login input[type=password]').fill('pw_one');
   await view.locator('#account-login button[type=submit]').click();
   await view.locator('#account-menu').waitFor({state:'visible'});
   await view.locator('#account-owner').getByText('甲之店鋪').filter({visible:true}).first().waitFor();
   // The approved paged layout, not every section on one page.
   await view.locator('#account-shop-art img').first().waitFor();
   assert.equal(await view.locator('#account-warehouse').isVisible(),false);
   assert.equal(await view.locator('#account-register-open').isVisible(),false);
   assert.deepEqual(await view.locator('img:visible').evaluateAll(x=>x.filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src)),[]);
   if(process.env.OWNER_ENTRY_SCREENSHOT)await view.screenshot({path:process.env.OWNER_ENTRY_SCREENSHOT,fullPage:true});
   await view.getByRole('link',{name:'［選擇商店街］'}).click();await view.waitForURL(/\/#streets$/);
   assert.deepEqual(errors,[]);
  });

  assert.equal((await operator.platform('admin/street/stop',{operatingStreetId:'street-a'})).status,200);
  const stopped=await two.game('street-a','commerce');
  assert.equal(stopped.status,503);assert.equal(stopped.body.code,'PLATFORM_OWNER_ENTRY_UNAVAILABLE');
 }finally{
  if(browser)await browser.close();
  if(server)await server.close();
  await rm(root,{recursive:true,force:true});
 }
});
