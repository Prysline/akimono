import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,realpath,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createServer as reserve} from 'node:net';
import {pathToFileURL} from 'node:url';
import {getAccountWorldRuntimePin} from '../../scripts/dev-local-account.mjs';
import {startFPlatformHttps} from '../../src/f-platform-https.mjs';
test('E61 existing street page actual HTTPS shop registration, stopped denial and committed binding',{timeout:240000},async t=>{
 const root=await realpath(await mkdtemp(join(tmpdir(),'e-shop-ui-')));
 let server,browser,adminContext,playerContext;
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
  const {chromium}=await import(pathToFileURL(process.env.E_P05_PLAYWRIGHT_MODULE).href);browser=await chromium.launch({headless:true});
  adminContext=await browser.newContext({ignoreHTTPSErrors:true});playerContext=await browser.newContext({ignoreHTTPSErrors:true});
  async function api(context,route,body,status=200){
   const response=await context.request.fetch(origin+'/api/platform/'+route,{method:body===undefined?'GET':'POST',headers:{Origin:origin,...(body===undefined?{}:{'X-Akimono-Csrf':'1','Content-Type':'application/json'})},...(body===undefined?{}:{data:body})});
   const data=await response.json();assert.equal(response.status(),status,route+' '+JSON.stringify(data));return data;
  }
  const adminCredentials={loginName:'shopadmin',password:'controlled shop admin password 123'},playerCredentials={loginName:'shopplayer',password:'controlled shop player password 456'};
  adminId=(await api(adminContext,'master/register',adminCredentials,201)).accountId;
  const accountId=(await api(playerContext,'master/register',playerCredentials,201)).accountId;assert.notEqual(accountId,adminId);
  await api(adminContext,'master/login',adminCredentials);
  const street={operatingStreetId:'street-a'};
  await api(adminContext,'admin/street/open',{...street,settingsVersionId:'standard-street-source-v1'});
  await api(adminContext,'admin/street/serve',street);await api(adminContext,'admin/street/activate',street);
  await api(adminContext,'admin/street/stop',street);
  const page=await playerContext.newPage(),errors=[],registrations=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',req=>{if(req.method()==='POST'&&req.url().endsWith('/api/platform/shop/register'))registrations.push(req)});
  await page.goto(origin+'/platform/login');
  await page.locator('[name=loginName]').fill(playerCredentials.loginName);await page.locator('[name=password]').fill(playerCredentials.password);
  await page.getByRole('button',{name:'登入',exact:true}).click();await page.waitForURL('**/platform/streets');
  async function select(){await page.getByRole('button',{name:'street-a（標準街）',exact:true}).click();await page.locator('#shop-registration').waitFor({state:'visible'})}
  async function fill(confirmation='old_pw'){
   const f=page.locator('#shop-registration');
   for(const [name,value] of Object.entries({ownerName:'owner',shopName:'source shop',icon:'3',password:'old_pw',confirmation}))await f.locator('[name='+name+']').fill(value);
   await f.getByRole('button',{name:'確認開店'}).click();
  }
  await select();await fill();
  await page.locator('#notice').getByText(/PLATFORM_LIVE_SCHEDULE_PORT_REQUIRED/).waitFor();
  assert.equal(registrations.length,0);
  assert.equal((await api(playerContext,'street/select',street)).registrationState,'unbound');
  await api(adminContext,'admin/street/serve',street);
  await select();await fill('wrong_pw');
  await page.locator('#notice').getByText(/開店未完成/).waitFor();
  assert.equal(registrations.length,1);
  assert.equal((await api(playerContext,'street/select',street)).registrationState,'pending');
  assert.equal(await page.locator('#shop-registration').isHidden(),true);
  await page.locator('#reconcile:visible').click();
  await page.locator('#shop-registration').waitFor({state:'visible'});
  await fill();
  await page.locator('#notice').getByText(/開店紀錄已確認/).waitFor();
  assert.equal(registrations.length,2);
  const row=await api(playerContext,'street/select',street),receipt=await api(playerContext,'shop/reconcile',street);
  assert.equal(row.registrationState,'committed');assert.equal(row.binding.accountId,accountId);
  assert.equal(receipt.state,'committed');assert.equal(receipt.receipt.worldId,row.worldId);
  assert.equal(receipt.receipt.shopId,row.binding.shopId);assert.equal(receipt.receipt.shopId,100);
  assert.equal((await api(adminContext,'street/select',street)).registrationState,'unbound');
  assert.equal(await page.locator('#shop-registration').isHidden(),true);
  assert.equal(await page.locator('#shop-registration [name=password]').inputValue(),'');
  assert.equal(await page.locator('#shop-registration [name=confirmation]').inputValue(),'');
  assert.match(await page.locator('#notice').textContent(),/開店紀錄已確認/);
  assert.deepEqual(errors,[]);
  t.diagnostic('E61_SHOP_UI: '+JSON.stringify({stoppedPosts:0,sourceDenialPending:true,explicitReconcileRetry:true,actualCommitted:true,receiptRevision:receipt.receipt.revision,receiptGeneration:receipt.receipt.generation,otherMasterUnbound:true,ownerIngressUnavailable:true}));
 }finally{try{await playerContext?.close();await adminContext?.close();await browser?.close()}finally{try{await server?.close()}finally{await rm(root,{recursive:true,force:true})}}}
});
