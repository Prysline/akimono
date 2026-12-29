import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,realpath,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createServer as reserve} from 'node:net';
import {request} from 'node:https';
import {checkServerIdentity} from 'node:tls';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {getAccountWorldRuntimePin} from '../../scripts/dev-local-account.mjs';
import {startFPlatformHttps} from '../../src/f-platform-https.mjs';
test('F129 actual HTTPS ingress, E master browser and active street binding boundary',{timeout:180000},async()=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'f129-platform-')));
 let server,browser;
 try{
  const [masterDirectory,bindingDirectory,metadataDirectory,worldRoot]=['masters','bindings','streets','worlds'].map(n=>join(root,n));
  for(const dir of [masterDirectory,bindingDirectory,metadataDirectory,worldRoot])await mkdir(dir,{mode:0o700});
  const keyPath=join(root,'key.pem'),certPath=join(root,'cert.pem');
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',keyPath,'-out',certPath],{stdio:'ignore'});
  const key=await readFile(keyPath),cert=await readFile(certPath);
  const probe=reserve();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
  const origin='https://127.0.0.1:'+port,admin=Object.freeze({});let adminId;
  const runtimePin=await getAccountWorldRuntimePin(); // disposable CI world only
  const options={authorizeAdministrator:c=>c===admin,masterDirectory,bindingDirectory,metadataDirectory,worldRoot,runtimePin};
  const open=mode=>startFPlatformHttps({publicOrigin:origin,key,cert,serviceOptions:{...options,masterMode:mode,bindingMode:mode,metadataMode:mode},resolveAdministrator:id=>id===adminId?admin:null});
  server=await open('create');
  function wire(path,{body,cookie,csrf='1',host=new URL(origin).host,requestOrigin=origin}={}){
   return new Promise((resolve,reject)=>{
    const bytes=body===undefined?null:JSON.stringify(body);
    const req=request(origin+path,{ca:cert,rejectUnauthorized:true,servername:'',checkServerIdentity:(_host,peer)=>checkServerIdentity(new URL(origin).hostname,peer),method:bytes===null?'GET':'POST',headers:{Host:host,Origin:requestOrigin,...(cookie?{Cookie:cookie}:{}),...(bytes===null?{}:{'Content-Type':'application/json','X-Akimono-Csrf':csrf,'Content-Length':Buffer.byteLength(bytes)})}},res=>{
     const authorized=res.socket?.authorized;const chunks=[];res.on('data',x=>chunks.push(x));res.on('error',reject);res.on('aborted',()=>reject(Error('aborted')));
     res.on('end',()=>{try{assert.equal(authorized,true);const bytes=Buffer.concat(chunks),raw=bytes.toString();resolve({status:res.statusCode,headers:res.headers,bytes,body:res.headers['content-type']?.startsWith('application/json')?JSON.parse(raw):raw})}catch(error){reject(error)}});
    });req.on('error',reject);req.setTimeout(15000,()=>req.destroy(Error('timeout')));req.end(bytes);
   });
  }
  const adminCredentials={loginName:'adminone',password:'controlled admin password 123'};
  const registered=await wire('/api/platform/master/register',{body:adminCredentials});assert.equal(registered.status,201);adminId=registered.body.accountId;
  const login=await wire('/api/platform/master/login',{body:adminCredentials});assert.equal(login.status,200);
  assert.deepEqual(Object.keys(login.body).sort(),['accountId','expiresAt']);
  const setCookie=login.headers['set-cookie'][0];assert.match(setCookie,/; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=28800$/);
  const cookie=setCookie.split(';')[0];
  assert.equal((await wire('/api/platform/master',{cookie,host:'wrong.example'})).status,403);
  assert.equal((await wire('/api/platform/master',{cookie,requestOrigin:'https://wrong.example'})).status,403);
  assert.equal((await wire('/api/platform/street/select',{cookie,csrf:'0',body:{operatingStreetId:'street-a'}})).status,403);
  assert.equal((await wire('/api/platform/unknown',{cookie})).status,404);
  assert.equal((await wire('/api/account/status',{cookie})).status,404);
  const logo=await wire('/platform/logo.gif');
  assert.equal(logo.status,200);assert.equal(logo.headers['content-type'],'image/gif');
  assert.equal(createHash('sha256').update(logo.bytes).digest('hex'),'29f48e398c7782f980b290727db7a1b637af55f28e713a4317e71fab834f02e0');
  assert.match(logo.headers['content-security-policy'],/img-src 'self'/);
  for(const path of ['/platform/logo.gif?x=1','/assets/manifest.json','/platform/manifest.json'])assert.equal((await wire(path)).status,404);
  assert.equal((await wire('/platform/logo.gif',{host:'wrong.example'})).status,403);
  const street={operatingStreetId:'street-a'};
  assert.equal((await wire('/api/platform/admin/street/open',{cookie,body:{...street,settingsVersionId:'standard-street-source-v1'}})).status,200);
  assert.equal((await wire('/api/platform/admin/street/serve',{cookie,body:street})).status,200);
  assert.equal((await wire('/api/platform/admin/street/activate',{cookie,body:street})).status,200);
  const {chromium}=await import(pathToFileURL(process.env.F129_PLAYWRIGHT_MODULE).href);
  browser=await chromium.launch({headless:true});
  const withoutJs=await browser.newContext({ignoreHTTPSErrors:true,javaScriptEnabled:false});
  try{
   const inert=await withoutJs.newPage();
   for(const [route,label] of [['login','登入'],['register','登記']]){
    await inert.goto(origin+'/platform/'+route);
    assert.equal(await inert.locator('#credentials').getAttribute('method'),'post');
    assert.equal(await inert.locator('#credentials').getAttribute('action'),'/platform/'+route);
    assert.equal(await inert.getByRole('button',{name:label,exact:true}).isDisabled(),true);
    assert.equal(await inert.locator('[name=loginName]').getAttribute('pattern'),'[A-Za-z][A-Za-z0-9._\\x2d]{2,63}');
   }
  }finally{await withoutJs.close()}
  // Controlled self-signed browser TLS; certificate validation independently
  // required above on every Node HTTPS request. No production TLS claim.
  const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  async function capture(label){
   if(label==='home'){
    assert.equal(await page.locator('main.wrap').count(),1);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(219, 194, 155)');
   }else{
    assert.equal(await page.locator('main[data-platform-view]').count(),1);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor),'rgb(227, 219, 205)');
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(process.env.F129_VISUAL_DIR){
    await mkdir(process.env.F129_VISUAL_DIR,{recursive:true});
    await page.screenshot({path:join(process.env.F129_VISUAL_DIR,label+'-mobile.png'),fullPage:true});
    await page.setViewportSize({width:1280,height:900});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:join(process.env.F129_VISUAL_DIR,label+'-desktop.png'),fullPage:true});
    await page.setViewportSize({width:390,height:844});
   }
  }
  await page.goto(origin);
  assert.equal(await page.locator('.hero-art').evaluate(async img=>{await img.decode();return img.naturalWidth>0}),true);
  await page.locator('#login-button:enabled').waitFor();assert.equal(await page.locator('#street-cards .street').count(),0);
  await capture('home');
  await page.getByRole('link',{name:'註冊主帳號',exact:true}).click();
  await capture('register');
  await page.locator('[name=loginName]').fill('playerone');await page.locator('[name=password]').fill('controlled player password 456');
  await page.getByRole('button',{name:'登記',exact:true}).click();await page.waitForURL('**/platform/login');
  await capture('login');
  await page.locator('[name=loginName]').fill('playerone');await page.locator('[name=password]').fill('controlled player password 456');
  await page.getByRole('button',{name:'登入',exact:true}).click();await page.waitForURL('**/platform/streets');
  await page.getByRole('button',{name:'street-a（標準街）',exact:true}).click();
  await page.getByText('street-a（標準街）：尚無店鋪歸屬',{exact:true}).waitFor();
  await capture('streets-unbound');
  const session=(await context.cookies()).find(c=>c.name==='__Host-akimono-master');assert.ok(session?.secure&&session.httpOnly);assert.equal(session.sameSite,'Strict');
  assert.ok(!(await page.evaluate(()=>document.cookie)).includes('__Host-akimono-master'));
  assert.equal((await page.request.get(origin+'/api/platform/admin/streets')).status(),403);
  // Use the actual player's registration preflight rather than sending a
  // guessed game revision. A selected street/lifecycle revision is not CAS.
  const playerMasterResponse=await page.request.get(origin+'/api/platform/master');
  assert.equal(playerMasterResponse.status(),200);
  const playerMaster=await playerMasterResponse.json();
  const playerHeaders={Origin:origin,'X-Akimono-Csrf':'1','Content-Type':'application/json'};
  const preflightResponse=await page.request.post(origin+'/api/platform/shop/registration-revision',{headers:playerHeaders,data:street});
  assert.equal(preflightResponse.status(),200);
  const preflight=await preflightResponse.json();
  assert.equal(preflight.operatingStreetId,street.operatingStreetId);
  assert.match(preflight.worldId,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  assert.equal(preflight.expectedRevision,1); // preserve original fresh-world oracle
  const response=await page.request.post(origin+'/api/platform/shop/register',{headers:playerHeaders,data:{...street,registration:{expectedRevision:preflight.expectedRevision,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'}}});
  assert.equal(response.status(),200);
  const registeredShop=await response.json();
  assert.equal(registeredShop.state,'committed');
  assert.equal(registeredShop.accountId,playerMaster.accountId);
  assert.equal(registeredShop.operatingStreetId,street.operatingStreetId);
  assert.equal(registeredShop.worldId,preflight.worldId);
  assert.equal(registeredShop.receipt.worldId,preflight.worldId);
  assert.equal(registeredShop.receipt.revision,preflight.expectedRevision+1);
  assert.equal(registeredShop.receipt.generation,2);
  assert.ok(Number.isSafeInteger(registeredShop.receipt.shopId)&&registeredShop.receipt.shopId>=100);
  await page.reload();await page.getByRole('button',{name:'street-a（標準街）',exact:true}).click();await page.getByText('street-a（標準街）：已確認店鋪歸屬',{exact:true}).waitFor();
  assert.equal((await wire('/api/platform/street/select',{cookie,body:street})).body.registrationState,'unbound');
  if(process.env.F129_VISUAL_DIR){await mkdir(process.env.F129_VISUAL_DIR,{recursive:true});await page.screenshot({path:join(process.env.F129_VISUAL_DIR,'platform-mobile.png'),fullPage:true});await page.setViewportSize({width:1280,height:900});await page.screenshot({path:join(process.env.F129_VISUAL_DIR,'platform-desktop.png'),fullPage:true})}
  // A second real authenticated page holds the previous street/binding view.
  // Trigger the persisted pageshow branch deterministically (not a claim of
  // native BFCache eligibility); the reload and expired session are real HTTPS.
  const stale=await context.newPage(),staleErrors=[];stale.on('pageerror',e=>staleErrors.push(e.message));
  await stale.goto(origin+'/platform/streets');
  await stale.getByRole('button',{name:'street-a（標準街）',exact:true}).click();
  await stale.getByText('street-a（標準街）：已確認店鋪歸屬',{exact:true}).waitFor();
  const restorePosts=[];stale.on('request',req=>{if(req.method()==='POST')restorePosts.push(req.url())});
  await page.getByRole('button',{name:'登出主帳號'}).click();await page.waitForURL('**/platform/login');
  const recheck=stale.waitForResponse(res=>res.url()===origin+'/api/platform/master'&&res.request().method()==='GET');
  await stale.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  assert.equal((await recheck).status(),401);
  await stale.waitForURL('**/platform/login');
  assert.equal(await stale.locator('#streets').count(),0);
  assert.equal(await stale.locator('#binding').count(),0);
  assert.deepEqual(restorePosts,[]);assert.deepEqual(staleErrors,[]);
  await stale.close();
  console.log('F207_RESTORED_STREET_SESSION: '+JSON.stringify({persistedEvent:'controlled',actualHttpsMaster:401,loginRedirect:true,oldBindingAbsent:true,posts:0,formalPlayerAcceptance:false}));
  assert.equal((await page.request.get(origin+'/api/platform/master')).status(),401);assert.deepEqual(errors,[]);
  // Keep the registration/restore scenario and the cross-account scenario
  // in separate real rate-limit windows on the same live server/world.
  // F209.1 recorded a genuine 429 at the end of their combined burst. Do
  // not alter the server clock, quotas, auth policy or retry an operation.
  const priorRateWindow=Math.floor(Date.now()/60000);
  await new Promise(resolve=>setTimeout(resolve,(priorRateWindow+1)*60000-Date.now()+100));
  assert.ok(Math.floor(Date.now()/60000)>priorRateWindow);
  console.log('F210_REAL_RATE_WINDOW: '+JSON.stringify({newWindow:true,clockInjected:false,quotaChanged:false}));
  // Keep two old account pages open, then change the shared HTTPS cookie.
  const secondCredentials={loginName:'playertwo',password:'controlled second password 789'};
  const secondRegistration=await wire('/api/platform/master/register',{body:secondCredentials});assert.equal(secondRegistration.status,201);
  assert.notEqual(secondRegistration.body.accountId,adminId);
  await page.locator('[name=loginName]').fill('playerone');await page.locator('[name=password]').fill('controlled player password 456');
  await page.getByRole('button',{name:'登入',exact:true}).click();await page.waitForURL('**/platform/streets');
  const firstIdentity=await (await page.request.get(origin+'/api/platform/master')).json();
  assert.notEqual(firstIdentity.accountId,secondRegistration.body.accountId);
  const oldSelect=await context.newPage(),oldLogout=await context.newPage();
  const stalePosts=[],crossErrors=[];
  for(const tab of [oldSelect,oldLogout]){
   tab.on('pageerror',e=>crossErrors.push(e.message));
   await tab.goto(origin+'/platform/streets');
   await tab.getByRole('button',{name:'street-a（標準街）',exact:true}).click();
   await tab.getByText('street-a（標準街）：已確認店鋪歸屬',{exact:true}).waitFor();
   tab.on('request',req=>{if(req.method()==='POST')stalePosts.push(req.url())});
  }
  await page.getByRole('button',{name:'登出主帳號'}).click();await page.waitForURL('**/platform/login');
  await page.locator('[name=loginName]').fill(secondCredentials.loginName);await page.locator('[name=password]').fill(secondCredentials.password);
  // Preserve the failing sequence, capture actual account/route responses without
  // logging credentials, cookie values or account identifiers.
  const observations=[];
  const observe=async res=>{
   const route=new URL(res.url()).pathname;
   if(!['/api/platform/master/login','/api/platform/master','/api/platform/streets'].includes(route))return;
   try{
    const data=await res.json();
    observations.push({route,status:res.status(),secondAccount:data?.accountId===secondRegistration.body.accountId,code:data?.code,
     rows:Array.isArray(data)?data.map(row=>({street:row.operatingStreetId,state:row.registrationState,bindingPresent:!!row.binding,bindingMatches:row.binding?.accountId===secondRegistration.body.accountId})):undefined});
   }catch(error){observations.push({route,status:res.status(),decodeFailed:true})}
  };
  page.on('response',observe);
  try{
   await page.getByRole('button',{name:'登入',exact:true}).click();await page.waitForURL('**/platform/streets');
   await page.getByRole('button',{name:'street-a（標準街）',exact:true}).click();
  }catch(error){
   const snapshot=await page.evaluate(()=>({path:location.pathname,notice:document.querySelector('#notice')?.textContent,identity:document.querySelector('#identity')?.textContent,streets:document.querySelector('#streets')?.textContent,logoutDisabled:document.querySelector('#logout')?.disabled}));
   console.log('F209_1_SECOND_ACCOUNT_DIAGNOSTIC: '+JSON.stringify({observations,snapshot}));throw error;
  }finally{page.off('response',observe)}
  console.log('F209_1_SECOND_ACCOUNT_DIAGNOSTIC: '+JSON.stringify({observations,streetButtonReached:true}));
  await page.getByText('street-a（標準街）：尚無店鋪歸屬',{exact:true}).waitFor();
  await oldSelect.getByRole('button',{name:'street-a（標準街）',exact:true}).click();
  await oldSelect.getByText('操作未完成：MASTER_SESSION_CHANGED',{exact:true}).waitFor();
  await oldLogout.getByRole('button',{name:'登出主帳號'}).click();
  await oldLogout.getByText('操作未完成：MASTER_SESSION_CHANGED',{exact:true}).waitFor();
  for(const tab of [oldSelect,oldLogout]){
   assert.equal(await tab.locator('#identity').textContent(),'');
   assert.equal(await tab.locator('#streets button').count(),0);
   assert.equal(await tab.locator('#binding').textContent(),'');
   assert.equal(await tab.locator('#selection').isHidden(),true);
   assert.equal(await tab.locator('#logout').isDisabled(),true);
  }
  assert.deepEqual(stalePosts,[]);assert.deepEqual(crossErrors,[]);
  const secondIdentity=await page.request.get(origin+'/api/platform/master');assert.equal(secondIdentity.status(),200);
  assert.equal((await secondIdentity.json()).accountId,secondRegistration.body.accountId);
  await page.getByRole('button',{name:'street-a（標準街）',exact:true}).click();
  await page.getByText('street-a（標準街）：尚無店鋪歸屬',{exact:true}).waitFor();
  await page.getByRole('button',{name:'登出主帳號'}).click();await page.waitForURL('**/platform/login');
  assert.equal((await page.request.get(origin+'/api/platform/master')).status(),401);
  await oldSelect.close();await oldLogout.close();assert.deepEqual(errors,[]);
  console.log('F209_STREET_ACCOUNT_FENCE: '+JSON.stringify({differentMasters:true,firstCommittedSecondUnbound:true,stalePosts:0,oldViewsCleared:true,secondSessionPreserved:true,freshSelectAndLogout:true,formalPlayerAcceptance:false}));
  await browser.close();browser=null;await server.close();server=await open('open');
  assert.equal((await wire('/api/platform/master',{cookie})).status,401);
  const relogin=await wire('/api/platform/master/login',{body:{loginName:'playerone',password:'controlled player password 456'}});assert.equal(relogin.status,200);
  assert.equal(relogin.body.accountId,playerMaster.accountId);
  const reopened=await wire('/api/platform/street/select',{cookie:relogin.headers['set-cookie'][0].split(';')[0],body:street});
  assert.equal(reopened.status,200);
  assert.equal(reopened.body.registrationState,'committed');
  assert.equal(reopened.body.worldId,preflight.worldId);
  assert.deepEqual(reopened.body.binding,{accountId:playerMaster.accountId,operatingStreetId:street.operatingStreetId,worldId:preflight.worldId,shopId:registeredShop.receipt.shopId,bindingRevision:1});
  console.log('F210_REGISTRATION_CLOSURE: '+JSON.stringify({actualRevisionPreflight:true,revision:registeredShop.receipt.revision,generation:registeredShop.receipt.generation,committedBindingReloaded:true,otherMasterUnbound:true,ownerIngress:false,formalPlayerAcceptance:false}));
 }finally{try{await browser?.close();await server?.close()}finally{await rm(root,{recursive:true,force:true})}}
});
