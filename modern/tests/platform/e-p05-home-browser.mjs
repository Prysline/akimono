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
test('P05 actual F ingress overlay and E master/real durable catalog browser',{timeout:240000},async()=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'e-p05-')));
 let server,browser;
 try{
  const [masterDirectory,bindingDirectory,metadataDirectory,worldRoot]=['masters','bindings','streets','worlds'].map(n=>join(root,n));
  for(const dir of [masterDirectory,bindingDirectory,metadataDirectory,worldRoot])await mkdir(dir,{mode:0o700});
  const keyPath=join(root,'key.pem'),certPath=join(root,'cert.pem');
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',keyPath,'-out',certPath],{stdio:'ignore'});
  const key=await readFile(keyPath),cert=await readFile(certPath);
  const probe=reserve();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
  const origin='https://127.0.0.1:'+port,admin=Object.freeze({});let adminId;
  const runtimePin=await getAccountWorldRuntimePin();
  server=await startFPlatformHttps({publicOrigin:origin,key,cert,serviceOptions:{authorizeAdministrator:c=>c===admin,masterDirectory,bindingDirectory,metadataDirectory,worldRoot,runtimePin,masterMode:'create',bindingMode:'create',metadataMode:'create'},resolveAdministrator:id=>id===adminId?admin:null});
  function wire(path,{body,cookie,csrf='1',host=new URL(origin).host,requestOrigin=origin,method=body===undefined?'GET':'POST'}={}){
   return new Promise((resolve,reject)=>{
    const bytes=body===undefined?null:JSON.stringify(body);
    const req=request(origin+path,{ca:cert,rejectUnauthorized:true,servername:'',checkServerIdentity:(_host,peer)=>checkServerIdentity(new URL(origin).hostname,peer),method,headers:{Host:host,Origin:requestOrigin,...(cookie?{Cookie:cookie}:{}),...(bytes===null?{}:{'Content-Type':'application/json','X-Akimono-Csrf':csrf,'Content-Length':Buffer.byteLength(bytes)})}},res=>{
     const authorized=res.socket?.authorized,chunks=[];res.on('data',x=>chunks.push(x));res.on('error',reject);res.on('aborted',()=>reject(Error('aborted')));
     res.on('end',()=>{try{assert.equal(authorized,true);const raw=Buffer.concat(chunks).toString();resolve({status:res.statusCode,headers:res.headers,body:res.headers['content-type']?.startsWith('application/json')?JSON.parse(raw):raw})}catch(error){reject(error)}});
    });req.on('error',reject);req.setTimeout(15000,()=>req.destroy(Error('timeout')));req.end(bytes);
   });
  }
  const home=await wire('/');assert.equal(home.status,200);assert.match(home.body,/商人登記簿/);assert.match(home.headers['content-security-policy'],/script-src 'self'/);assert.equal(home.headers['cache-control'],'no-store');
  assert.equal((await wire('/',{method:'HEAD'})).body,'');assert.equal((await wire('/',{host:'wrong.example'})).status,403);
  for(const path of ['/platform/p05/home.css?x=1','/platform/p05/assets/hero-map.svg','/platform/p05/unknown','/api/platform/unknown'])assert.equal((await wire(path)).status,404);
  assert.equal((await wire('/api/platform/streets')).status,401);
  assert.equal((await wire('/platform/p05/hero')).headers['content-type'],'image/svg+xml');
  const adminCredentials={loginName:'adminone',password:'controlled admin password 123'};
  const registered=await wire('/api/platform/master/register',{body:adminCredentials});assert.equal(registered.status,201);adminId=registered.body.accountId;
  const login=await wire('/api/platform/master/login',{body:adminCredentials});assert.equal(login.status,200);
  const cookie=login.headers['set-cookie'][0].split(';')[0];
  const ids=['street-a','street-b','street-c'];
  for(const operatingStreetId of ids){
   const street={operatingStreetId};
   for(const [route,body] of [['open',{...street,settingsVersionId:'standard-street-source-v1'}],['serve',street],['activate',street]])assert.equal((await wire('/api/platform/admin/street/'+route,{cookie,body})).status,200);
  }
  const {chromium}=await import(pathToFileURL(process.env.E_P05_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({headless:true});
  const inert=await browser.newContext({ignoreHTTPSErrors:true,javaScriptEnabled:false});
  try{const page=await inert.newPage();await page.goto(origin);assert.equal(await page.locator('#login-button').isDisabled(),true);assert.equal(await page.locator('#credentials').getAttribute('method'),'post')}finally{await inert.close()}
  const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1280,height:900}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  async function capture(label){
   assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(219, 194, 155)');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.equal(await page.locator('.hero-art').evaluate(async img=>{await img.decode();return img.naturalWidth>0}),true);
   assert.equal(await page.locator('.hero').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),2);
   if(process.env.E_P05_VISUAL_DIR){await mkdir(process.env.E_P05_VISUAL_DIR,{recursive:true});await page.screenshot({path:join(process.env.E_P05_VISUAL_DIR,label+'-desktop.png'),fullPage:true})}
   await page.setViewportSize({width:390,height:844});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.equal(await page.locator('.hero').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),1);
   if(process.env.E_P05_VISUAL_DIR)await page.screenshot({path:join(process.env.E_P05_VISUAL_DIR,label+'-mobile.png'),fullPage:true});
   await page.setViewportSize({width:1280,height:900});
  }
  await page.goto(origin);
  await page.locator('#login-button:enabled').waitFor();
  assert.equal(await page.locator('#street-cards .street').count(),0);
  assert.match(await page.locator('#street-status').textContent(),/登入主帳號/);
  await capture('guest');
  // The guide needs no login, fits a phone and leads back to the notices.
  await page.getByRole('link',{name:'遊戲介紹',exact:true}).click();await page.waitForURL('**/platform/guide');
  for(const [label,size] of [['desktop',{width:1280,height:900}],['mobile',{width:390,height:844}]]){
   await page.setViewportSize(size);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(process.env.E_P05_VISUAL_DIR)await page.screenshot({path:join(process.env.E_P05_VISUAL_DIR,'guide-'+label+'.png'),fullPage:true});
  }
  await page.setViewportSize({width:1280,height:900});
  assert.equal(await page.getByRole('table').getByRole('row').count(),4);
  await page.getByRole('link',{name:'公告資訊',exact:true}).click();await page.waitForURL('**/#news');
  assert.equal(await page.locator('#news article').count(),3);await page.locator('#login-button:enabled').waitFor();
  await page.getByRole('link',{name:'註冊主帳號',exact:true}).click();await page.waitForURL('**/platform/register');
  await page.locator('[name=loginName]').fill('playerone');await page.locator('[name=password]').fill('controlled player password 456');await page.getByRole('button',{name:'登記',exact:true}).click();await page.waitForURL('**/platform/login');
  await page.goto(origin);await page.locator('#login-button:enabled').waitFor();
  await page.locator('#account').fill('playerone');await page.locator('#password').fill('incorrect password 456');await page.locator('#login-button').click();
  await page.locator('#notice').getByText('主帳號或密碼不正確。',{exact:true}).waitFor();assert.equal(await page.locator('#password').inputValue(),'');
  await page.locator('#password').fill('controlled player password 456');await page.locator('#login-button').click();
  await page.locator('#street-cards .street').last().waitFor();assert.equal(await page.locator('#street-cards .street').count(),3);
  assert.deepEqual(await page.locator('#street-cards h3').allTextContents(),ids);
  assert.equal(await page.locator('#password').inputValue(),'');
  const masterCookie=(await context.cookies()).find(c=>c.name==='__Host-akimono-master');assert.ok(masterCookie?.httpOnly&&masterCookie.secure&&masterCookie.sameSite==='Strict');
  assert.equal(await page.evaluate(()=>document.cookie.includes('__Host-akimono-master')),false);
  await page.getByRole('button',{name:/street-b/}).click();
  await page.getByText('street-b：尚無店鋪歸屬',{exact:true}).waitFor();
  assert.equal(await page.locator('.streets').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),3);
  await capture('authenticated');
  await page.getByRole('link',{name:'前往既有商店街頁面'}).click();await page.waitForURL('**/platform/streets');await page.getByRole('button',{name:/^street-b(?:（標準街）)?$/}).waitFor();
  await page.goto(origin);await page.locator('#logout:enabled').waitFor();await page.locator('#logout').click();await page.locator('#login-button:enabled').waitFor();
  assert.equal(await page.locator('#street-cards .street').count(),0);
  assert.equal((await context.cookies()).some(c=>c.name==='__Host-akimono-master'),false);
  assert.deepEqual(errors,[]);
  console.log('E_P05_BROWSER: real registration/login/three active catalog rows/select/logout; desktop/mobile; no preview or public catalog bypass');
  await context.close();
 }finally{try{await browser?.close()}finally{try{await server?.close()}finally{await rm(root,{recursive:true,force:true})}}}
});

test('E3.7.57 actual HTTPS active-street resume requires fresh administrator attachment and preserves receipt',{timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'e-p05-resume-')));
 let server;
 try{
  const [masterDirectory,bindingDirectory,metadataDirectory,worldRoot]=['masters','bindings','streets','worlds'].map(n=>join(root,n));
  for(const dir of [masterDirectory,bindingDirectory,metadataDirectory,worldRoot])await mkdir(dir,{mode:0o700});
  const keyPath=join(root,'key.pem'),certPath=join(root,'cert.pem');
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',keyPath,'-out',certPath],{stdio:'ignore'});
  const key=await readFile(keyPath),cert=await readFile(certPath);
  const probe=reserve();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
  const origin='https://127.0.0.1:'+port,admin=Object.freeze({});let adminId;
  const runtimePin=await getAccountWorldRuntimePin();
  const open=mode=>startFPlatformHttps({publicOrigin:origin,key,cert,serviceOptions:{authorizeAdministrator:c=>c===admin,masterDirectory,bindingDirectory,metadataDirectory,worldRoot,runtimePin,masterMode:mode,bindingMode:mode,metadataMode:mode},resolveAdministrator:id=>id===adminId?admin:null});
  server=await open('create');
  function wire(route,{body,cookie}={}){
   return new Promise((resolve,reject)=>{
    const bytes=body===undefined?null:JSON.stringify(body);
    const req=request(origin+'/api/platform/'+route,{ca:cert,rejectUnauthorized:true,servername:'',checkServerIdentity:(_host,peer)=>checkServerIdentity(new URL(origin).hostname,peer),method:bytes===null?'GET':'POST',headers:{Host:new URL(origin).host,Origin:origin,...(cookie?{Cookie:cookie}:{}),...(bytes===null?{}:{'Content-Type':'application/json','X-Akimono-Csrf':'1','Content-Length':Buffer.byteLength(bytes)})}},res=>{
     const authorized=res.socket?.authorized,chunks=[];res.on('data',x=>chunks.push(x));res.on('error',reject);res.on('aborted',()=>reject(Error('aborted')));
     res.on('end',()=>{try{assert.equal(authorized,true);resolve({status:res.statusCode,headers:res.headers,body:JSON.parse(Buffer.concat(chunks).toString())})}catch(error){reject(error)}});
    });req.on('error',reject);req.setTimeout(15000,()=>req.destroy(Error('timeout')));req.end(bytes);
   });
  }
  async function api(route,body,cookie,status=200){
   const r=await wire(route,{body,cookie});assert.equal(r.status,status,route+' '+JSON.stringify(r.body));return r.body;
  }
  async function login(credentials,accountId){
   const r=await wire('master/login',{body:credentials});assert.equal(r.status,200);assert.equal(r.body.accountId,accountId);
   const value=r.headers['set-cookie'][0];assert.match(value,/^__Host-akimono-master=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=28800$/);
   return value.split(';')[0];
  }
  const adminCredentials={loginName:'resumeadmin',password:'controlled resume admin password 123'};
  const ownerCredentials={loginName:'resumeowner',password:'controlled resume owner password 456'};
  const peerCredentials={loginName:'resumepeer',password:'controlled resume peer password 789'};
  adminId=(await api('master/register',adminCredentials,undefined,201)).accountId;
  const ownerId=(await api('master/register',ownerCredentials,undefined,201)).accountId;
  const peerId=(await api('master/register',peerCredentials,undefined,201)).accountId;
  assert.equal(new Set([adminId,ownerId,peerId]).size,3);
  let adminCookie=await login(adminCredentials,adminId),ownerCookie=await login(ownerCredentials,ownerId),peerCookie=await login(peerCredentials,peerId);
  const a={operatingStreetId:'street-a'},b={operatingStreetId:'street-b'};
  for(const s of [a,b]){
   await api('admin/street/open',{...s,settingsVersionId:'standard-street-source-v1'},adminCookie);
   assert.deepEqual(await api('admin/street/serve',s,adminCookie),{...s,serving:true});
   assert.deepEqual(await api('admin/street/activate',s,adminCookie),{...s,state:'active',lifecycleRevision:1});
  }
  const beforeA=await api('street/select',a,ownerCookie),beforeB=await api('street/select',b,ownerCookie);
  assert.notEqual(beforeA.worldId,beforeB.worldId);
  assert.equal(beforeA.registrationState,'unbound');assert.equal(beforeB.registrationState,'unbound');
  const preflight=await api('shop/registration-revision',a,ownerCookie);
  assert.equal(preflight.worldId,beforeA.worldId);assert.equal(preflight.operatingStreetId,a.operatingStreetId);
  const receipt=await api('shop/register',{...a,registration:{expectedRevision:preflight.expectedRevision,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'}},ownerCookie);
  assert.equal(receipt.state,'committed');assert.equal(receipt.accountId,ownerId);assert.equal(receipt.worldId,beforeA.worldId);
  assert.equal(receipt.receipt.shopId,100);assert.equal(receipt.receipt.revision,preflight.expectedRevision+1);assert.ok(Number.isSafeInteger(receipt.receipt.generation)&&receipt.receipt.generation>0);
  assert.deepEqual(await api('shop/reconcile',a,ownerCookie),receipt);
  const bound=await api('street/select',a,ownerCookie);
  const peerA=await api('street/select',a,peerCookie),peerB=await api('street/select',b,peerCookie);
  assert.equal(peerA.registrationState,'unbound');assert.equal(peerA.binding,null);assert.equal(peerB.registrationState,'unbound');assert.equal(peerB.binding,null);
  const revA=await api('shop/registration-revision',a,peerCookie),revB=await api('shop/registration-revision',b,ownerCookie);
  assert.equal(revA.expectedRevision,receipt.receipt.revision);
  const ledgerPaths=[join(masterDirectory,'master-accounts.json'),join(bindingDirectory,'shop-bindings.json'),join(metadataDirectory,'street-intents.json')];
  const ledgerBytes=()=>Promise.all(ledgerPaths.map(file=>readFile(file)));
  const committedBytes=await ledgerBytes();
  const oldCookies=[adminCookie,ownerCookie,peerCookie];
  await server.close();server=undefined;server=await open('open');
  assert.deepEqual(await ledgerBytes(),committedBytes);
  for(const cookie of oldCookies)assert.deepEqual(await api('master',undefined,cookie,401),{code:'MASTER_SESSION_REQUIRED'});
  adminCookie=await login(adminCredentials,adminId);ownerCookie=await login(ownerCredentials,ownerId);peerCookie=await login(peerCredentials,peerId);
  assert.ok([adminCookie,ownerCookie,peerCookie].every(cookie=>!oldCookies.includes(cookie)));
  const runtime=async()=>{const rows=await api('admin/runtime',undefined,adminCookie);return rows.sort((x,y)=>x.operatingStreetId.localeCompare(y.operatingStreetId))};
  const state=(s,attached)=>({...s,state:'active',lifecycleRevision:1,runtimeState:attached?'serving':'not-attached',sourceTimeAvailable:false,ownedByEndpoint:attached});
  assert.deepEqual(await runtime(),[state(a,false),state(b,false)]);
  assert.deepEqual(await api('street/select',a,ownerCookie),bound);
  assert.deepEqual(await api('street/select',b,ownerCookie),beforeB);
  assert.deepEqual(await api('street/select',a,peerCookie),peerA);
  assert.deepEqual(await api('shop/reconcile',a,ownerCookie,503),{code:'D_MANAGED_REGISTRATION_UNAVAILABLE'});
  assert.deepEqual(await api('shop/registration-revision',b,ownerCookie,503),{code:'PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED'});
  assert.deepEqual(await api('admin/street/serve',a,oldCookies[0],401),{code:'MASTER_SESSION_REQUIRED'});
  assert.deepEqual(await api('admin/street/serve',a,ownerCookie,403),{code:'PLATFORM_ADMIN_REQUIRED'});
  assert.deepEqual(await runtime(),[state(a,false),state(b,false)]);
  assert.deepEqual(await ledgerBytes(),committedBytes);
  // Resume the same reserved world, not open/activate another world. No
  // private flag, new owner admission or implicit startup on reconcile.
  assert.deepEqual(await api('admin/street/serve',a,adminCookie),{...a,serving:true});
  assert.deepEqual(await runtime(),[state(a,true),state(b,false)]);
  assert.deepEqual(await api('shop/reconcile',a,ownerCookie),receipt);
  assert.deepEqual(await api('street/select',a,ownerCookie),bound);
  assert.deepEqual(await api('shop/registration-revision',a,peerCookie),revA);
  assert.deepEqual(await api('street/select',a,peerCookie),peerA);
  assert.deepEqual(await api('shop/registration-revision',b,ownerCookie,503),{code:'PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED'});
  assert.deepEqual(await api('admin/street/serve',b,adminCookie),{...b,serving:true});
  assert.deepEqual(await runtime(),[state(a,true),state(b,true)]);
  assert.deepEqual(await api('shop/registration-revision',b,ownerCookie),revB);
  assert.deepEqual(await api('street/select',b,peerCookie),peerB);
  assert.deepEqual(await api('shop/reconcile',a,ownerCookie),receipt);
  assert.deepEqual(await ledgerBytes(),committedBytes);
  t.diagnostic('E57_RESUME: '+JSON.stringify({stoppedReconcile:503,oldSession:401,ordinaryServe:403,adminServe:true,distinctWorlds:true,receiptRevision:receipt.receipt.revision,receiptGeneration:receipt.receipt.generation,peerRevisionUnchanged:true,otherStreetIsolated:true,threeLedgersUnchanged:true}));
 }finally{try{await server?.close()}finally{await rm(root,{recursive:true,force:true})}}
});

test('E3.7.58 P05 stale tabs cannot act on an observed different master account',{timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'e-p05-tabs-')));
 let server,browser,context;
 try{
  const [masterDirectory,bindingDirectory,metadataDirectory,worldRoot]=['masters','bindings','streets','worlds'].map(n=>join(root,n));
  for(const dir of [masterDirectory,bindingDirectory,metadataDirectory,worldRoot])await mkdir(dir,{mode:0o700});
  const keyPath=join(root,'key.pem'),certPath=join(root,'cert.pem');
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',keyPath,'-out',certPath],{stdio:'ignore'});
  const key=await readFile(keyPath),cert=await readFile(certPath);
  const probe=reserve();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
  const origin='https://127.0.0.1:'+port,admin=Object.freeze({});let adminId;
  const runtimePin=await getAccountWorldRuntimePin();
  server=await startFPlatformHttps({publicOrigin:origin,key,cert,serviceOptions:{authorizeAdministrator:c=>c===admin,masterDirectory,bindingDirectory,metadataDirectory,worldRoot,runtimePin,masterMode:'create',bindingMode:'create',metadataMode:'create'},resolveAdministrator:id=>id===adminId?admin:null});
  const {chromium}=await import(pathToFileURL(process.env.E_P05_PLAYWRIGHT_MODULE).href);
  browser=await chromium.launch({headless:true});
  context=await browser.newContext({ignoreHTTPSErrors:true});
  async function api(route,body,status=200){
   const response=await context.request.fetch(origin+'/api/platform/'+route,{method:body===undefined?'GET':'POST',headers:{Origin:origin,...(body===undefined?{}:{'X-Akimono-Csrf':'1','Content-Type':'application/json'})},...(body===undefined?{}:{data:body})});
   const data=await response.json();assert.equal(response.status(),status,route+' '+JSON.stringify(data));return data;
  }
  const first={loginName:'firstmaster',password:'controlled first password 123'};
  const second={loginName:'secondmaster',password:'controlled second password 456'};
  adminId=(await api('master/register',first,201)).accountId;
  const secondId=(await api('master/register',second,201)).accountId;assert.notEqual(adminId,secondId);
  assert.equal((await api('master/login',first)).accountId,adminId);
  const street={operatingStreetId:'street-a'};
  await api('admin/street/open',{...street,settingsVersionId:'standard-street-source-v1'});
  await api('admin/street/serve',street);await api('admin/street/activate',street);
  const revision=await api('shop/registration-revision',street);
  const receipt=await api('shop/register',{...street,registration:{expectedRevision:revision.expectedRevision,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'}});
  assert.equal(receipt.state,'committed');
  const a=await context.newPage(),b=await context.newPage(),c=await context.newPage(),errors=[];
  for(const page of [a,b,c]){
   page.on('pageerror',error=>errors.push(error.message));
   await page.goto(origin);await page.getByRole('button',{name:/street-a/}).waitFor();
   await page.getByRole('button',{name:/street-a/}).click();
   await page.getByText('street-a：已確認店鋪歸屬',{exact:true}).waitFor();
  }
  const observed=[];
  for(const page of [a,b,c])page.on('request',req=>{
   if(req.method()==='POST'&&/\/api\/platform\/(street\/select|master\/logout)$/.test(req.url()))observed.push(req.url());
  });
  // Another real tab logs in as a distinct master, replacing the shared
  // browser cookie through the existing endpoint. No mocked API response.
  const switcher=await context.newPage();await switcher.goto(origin);await switcher.locator('#logout:enabled').waitFor();
  const switched=await switcher.evaluate(async credentials=>{
   const response=await fetch('/api/platform/master/login',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Akimono-Csrf':'1'},body:JSON.stringify(credentials)});
   return {status:response.status,body:await response.json()};
  },second);
  assert.equal(switched.status,200);assert.equal(switched.body.accountId,secondId);
  assert.equal((await api('master')).accountId,secondId);
  assert.equal((await api('street/select',street)).registrationState,'unbound');
  await a.getByRole('button',{name:/street-a/}).click();
  await a.locator('#notice').getByText(/MASTER_SESSION_CHANGED/).waitFor();
  await b.locator('#logout:enabled').click();
  await b.locator('#notice').getByText(/MASTER_SESSION_CHANGED/).waitFor();
  for(const page of [a,b]){
   assert.equal(await page.locator('#street-cards .street').count(),0);
   assert.equal(await page.locator('#street-selection').isHidden(),true);
   assert.equal(await page.locator('#binding').textContent(),'');
   assert.match(await page.locator('#street-status').textContent(),/重新整理/);
  }
  assert.deepEqual(observed,[]);
  assert.equal((await api('master')).accountId,secondId);
  // Dispatch the persisted lifecycle event on a third genuine authenticated
  // document. Hold the new navigation until the old document is inspected.
  let releaseReload;const reloadGate=new Promise(resolve=>{releaseReload=resolve});
  await c.route(origin+'/',async route=>{await reloadGate;await route.continue()});
  const navigation=c.waitForNavigation({waitUntil:'domcontentloaded'});
  let cleared;
  try{
   cleared=await c.evaluate(()=>{
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
    return {cards:document.querySelectorAll('#street-cards .street').length,binding:document.getElementById('binding').textContent,hidden:document.getElementById('street-selection').hidden,loginDisabled:document.getElementById('login-button').disabled,logoutDisabled:document.getElementById('logout').disabled};
   });
   assert.deepEqual(cleared,{cards:0,binding:'',hidden:true,loginDisabled:true,logoutDisabled:true});
  }finally{releaseReload()}
  await navigation;
  await c.getByRole('button',{name:/street-a/}).waitFor();
  assert.match(await c.locator('#street-cards').textContent(),/尚無店鋪歸屬/);
  assert.deepEqual(observed,[]);
  assert.equal((await api('master')).accountId,secondId);
  t.diagnostic('E60_RESTORE: '+JSON.stringify({synchronousClear:true,actionsDisabled:true,restoredDirectoryFresh:true,stalePosts:0}));
  await a.reload();await a.getByRole('button',{name:/street-a/}).click();
  await a.getByText('street-a：尚無店鋪歸屬',{exact:true}).waitFor();
  await a.locator('#logout:enabled').click();await a.locator('#login-button:enabled').waitFor();
  assert.equal((await context.cookies()).some(c=>c.name==='__Host-akimono-master'),false);
  await api('master',undefined,401);assert.deepEqual(errors,[]);
  t.diagnostic('E58_TABS: '+JSON.stringify({differentMasters:true,firstCommittedSecondUnbound:true,staleSelectionPosts:0,staleLogoutPosts:0,oldCardsCleared:true,secondSessionPreserved:true,freshSelectAndLogout:true}));
 }finally{try{await context?.close()}finally{try{await browser?.close()}finally{try{await server?.close()}finally{await rm(root,{recursive:true,force:true})}}}}
});
