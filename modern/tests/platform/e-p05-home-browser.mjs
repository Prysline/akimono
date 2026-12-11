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
  await page.getByRole('link',{name:'註冊主帳號',exact:true}).click();await page.waitForURL('**/platform/register');
  await page.locator('[name=loginName]').fill('playerone');await page.locator('[name=password]').fill('controlled player password 456');await page.getByRole('button',{name:'登記',exact:true}).click();await page.waitForURL('**/platform/login');
  await page.goto(origin);await page.locator('#login-button:enabled').waitFor();
  await page.locator('#account').fill('playerone');await page.locator('#password').fill('incorrect password 456');await page.locator('#login-button').click();
  await page.locator('#notice').getByText(/INVALID_MASTER_LOGIN/).waitFor();assert.equal(await page.locator('#password').inputValue(),'');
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
  await page.getByRole('link',{name:'前往既有商店街頁面'}).click();await page.waitForURL('**/platform/streets');await page.getByRole('button',{name:'street-b',exact:true}).waitFor();
  await page.goto(origin);await page.locator('#logout:enabled').waitFor();await page.locator('#logout').click();await page.locator('#login-button:enabled').waitFor();
  assert.equal(await page.locator('#street-cards .street').count(),0);
  assert.equal((await context.cookies()).some(c=>c.name==='__Host-akimono-master'),false);
  assert.deepEqual(errors,[]);
  console.log('E_P05_BROWSER: real registration/login/three active catalog rows/select/logout; desktop/mobile; no preview or public catalog bypass');
  await context.close();
 }finally{try{await browser?.close()}finally{try{await server?.close()}finally{await rm(root,{recursive:true,force:true})}}}
});
