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
test('C211 exact F203 P05 selection to legal registration preflight and scoped binding continuity',{timeout:240000},async()=>{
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
  // Administrative provisioning is controlled setup; player identity and registration use only HTTPS.
  const ac={loginName:'auditadmin',password:'controlled audit admin password 123'};
  const a=await wire('/api/platform/master/register',{body:ac});assert.equal(a.status,201);adminId=a.body.accountId;
  const al=await wire('/api/platform/master/login',{body:ac});assert.equal(al.status,200);
  const adminCookie=al.headers['set-cookie'][0].split(';')[0];
  const streetA={operatingStreetId:'street-a'},streetB={operatingStreetId:'street-b'};
  for(const street of [streetA,streetB])for(const [route,body] of [['open',{...street,settingsVersionId:'standard-street-source-v1'}],['serve',street],['activate',street]]){
   const v=await wire('/api/platform/admin/street/'+route,{cookie:adminCookie,body});assert.equal(v.status,200,JSON.stringify(v.body));
  }
  const {chromium}=await import(pathToFileURL(process.env.C211_PLAYWRIGHT_MODULE).href);
  browser=await chromium.launch({headless:true});
  const contexts=[],pages=[],accounts=[],errors=[];
  const credentials=i=>({loginName:'auditplayer'+i,password:'ordinary audit player password '+i+' 456'});
  async function loginHome(page,i){
   await page.goto(origin);await page.locator('#login-button:enabled').waitFor();
   await page.locator('#account').fill(credentials(i).loginName);
   await page.locator('#password').fill(credentials(i).password);
   await page.locator('#login-button').click();
   await page.locator('#street-cards .street').last().waitFor();
   assert.equal(await page.locator('#street-cards .street').count(),2);
   assert.equal(await page.locator('#password').inputValue(),'');
  }
  async function api(page,route,data,expected=200){
   const response=data===undefined?await page.request.get(origin+'/api/platform/'+route):
    await page.request.post(origin+'/api/platform/'+route,{headers:{Origin:origin,'X-Akimono-Csrf':'1','Content-Type':'application/json'},data});
   const result=await response.json();assert.equal(response.status(),expected,route+' '+JSON.stringify(result));return result;
  }
  async function select(page,street,state){
   await page.getByRole('button',{name:new RegExp(street.operatingStreetId)}).click();
   const label=state==='committed'?'已確認店鋪歸屬':'尚無店鋪歸屬';
   await page.getByText(street.operatingStreetId+'：'+label,{exact:true}).waitFor();
   const row=await api(page,'street/select',street);
   assert.equal(row.registrationState,state);assert.equal(row.operatingStreetId,street.operatingStreetId);
   if(state==='unbound')assert.equal(row.binding,null);
   return row;
  }
  for(let i=0;i<2;i++){
   const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
   contexts.push(context);const page=await context.newPage();pages.push(page);page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin);await page.locator('#login-button:enabled').waitFor();
   await page.getByRole('link',{name:'註冊主帳號',exact:true}).click();await page.waitForURL('**/platform/register');
   await page.locator('[name=loginName]').fill(credentials(i).loginName);
   await page.locator('[name=password]').fill(credentials(i).password);
   await page.getByRole('button',{name:'登記',exact:true}).click();await page.waitForURL('**/platform/login');
   await loginHome(page,i);
   const identity=await api(page,'master');accounts.push(identity.accountId);
   const session=(await context.cookies()).find(c=>c.name==='__Host-akimono-master');
   assert.ok(session?.secure&&session.httpOnly&&session.sameSite==='Strict');
  }
  assert.notEqual(accounts[0],accounts[1]);
  const [p0,p1]=pages;
  const beforeA=await select(p0,streetA,'unbound'),beforeB=await select(p0,streetB,'unbound');
  assert.notEqual(beforeA.worldId,beforeB.worldId);
  assert.equal((await select(p1,streetB,'unbound')).worldId,beforeB.worldId);
  const bindingFile=join(bindingDirectory,'shop-bindings.json');
  const beforeBytes=await readFile(bindingFile);
  const preflight=await api(p0,'shop/registration-revision',streetB);
  assert.equal(preflight.worldId,beforeB.worldId);assert.equal(preflight.operatingStreetId,streetB.operatingStreetId);
  assert.ok(Number.isSafeInteger(preflight.expectedRevision)&&preflight.expectedRevision>0);
  assert.deepEqual(await api(p0,'shop/registration-revision',streetB),preflight);
  assert.deepEqual(await readFile(bindingFile),beforeBytes);
  // Existing authenticated API, not a rendered owner-registration form. No
  // forged player actor, IP, revision, asset, RNG or time injection.
  const registration={...streetB,registration:{expectedRevision:preflight.expectedRevision,ownerName:'owner',shopName:'source shop',icon:3,password:'old_pw',confirmation:'old_pw'}};
  const committed=await api(p0,'shop/register',registration);
  assert.equal(committed.state,'committed');assert.equal(committed.accountId,accounts[0]);assert.equal(committed.worldId,beforeB.worldId);
  assert.equal(committed.receipt.shopId,100);assert.equal(committed.receipt.revision,preflight.expectedRevision+1);
  const committedBytes=await readFile(bindingFile);assert.notDeepEqual(committedBytes,beforeBytes);
  await p0.reload();await p0.locator('#street-cards .street').last().waitFor();
  const bound=await select(p0,streetB,'committed');
  assert.equal(bound.binding.accountId,accounts[0]);assert.equal(bound.binding.shopId,committed.receipt.shopId);
  assert.deepEqual(await api(p0,'shop/reconcile',streetB),committed);
  assert.deepEqual(await api(p0,'shop/registration-revision',streetB,409),{code:'PLATFORM_SHOP_ALREADY_BOUND'});
  assert.deepEqual(await select(p0,streetA,'unbound'),beforeA);
  assert.equal((await select(p1,streetB,'unbound')).worldId,beforeB.worldId);
  assert.equal((await select(p1,streetA,'unbound')).worldId,beforeA.worldId);
  assert.deepEqual(await readFile(bindingFile),committedBytes);
  // The actual current HTTPS ingress does not expose an owner route. Keep
  // this boundary separate from registration receipt and private D origins.
  await p0.getByRole('link',{name:'前往既有商店街頁面'}).click();await p0.waitForURL('**/platform/streets');
  await p0.getByRole('button',{name:'street-b',exact:true}).click();
  await p0.getByText('street-b：已確認店鋪歸屬',{exact:true}).waitFor();
  assert.match(await p0.locator('#selection .unavailable').textContent(),/正式店主登入及新開店接線尚未開放/);
  assert.equal((await p0.request.get(origin+'/api/account/status')).status(),404);
  assert.equal((await p0.request.get(origin+'/api/account/commerce')).status(),404);
  const masterBytes=await readFile(join(masterDirectory,'master-accounts.json'));
  // Actual ingress + service close/open on same directories, not a new OS process.
  await server.close();server=await open('open');
  assert.deepEqual(await readFile(bindingFile),committedBytes);
  assert.deepEqual(await readFile(join(masterDirectory,'master-accounts.json')),masterBytes);
  for(const page of pages)assert.deepEqual(await api(page,'master',undefined,401),{code:'MASTER_SESSION_REQUIRED'});
  for(let i=0;i<pages.length;i++){
   await loginHome(pages[i],i);assert.equal((await api(pages[i],'master')).accountId,accounts[i]);
  }
  const reloaded=await select(p0,streetB,'committed');assert.deepEqual(reloaded,bound);
  assert.deepEqual(await api(p0,'shop/reconcile',streetB),committed);
  assert.deepEqual(await select(p0,streetA,'unbound'),beforeA);
  assert.equal((await select(p1,streetB,'unbound')).worldId,beforeB.worldId);
  assert.deepEqual(await readFile(bindingFile),committedBytes);
  assert.deepEqual(await readFile(join(masterDirectory,'master-accounts.json')),masterBytes);
  assert.deepEqual(errors,[]);
  console.log('C211_P05_BOUNDARY '+JSON.stringify({worlds:2,ordinaryMasters:2,preflightRevision:preflight.expectedRevision,receiptRevision:committed.receipt.revision,receiptGeneration:committed.receipt.generation,shopId:committed.receipt.shopId,otherAccountUnbound:true,otherStreetUnbound:true,ownerIngress:404,serviceReopen:true,oldSessions:401}));
  for(const context of contexts)await context.close();
 }finally{try{await browser?.close()}finally{try{await server?.close()}finally{await rm(root,{recursive:true,force:true})}}}
});
