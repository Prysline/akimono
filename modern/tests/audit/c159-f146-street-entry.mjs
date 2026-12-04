import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

const root=resolve(process.env.C159_TARGET),visual=resolve(process.env.C159_VISUAL);
const pins={
  "modern/local-ui/account-entry.html": "f17b0babf5b8648abda541b95d954016b5a83a42",
  "modern/local-ui/account-entry.js": "d9593587fbbfe22ced214ed62a9ca2102bbfc1a3",
  "modern/local-ui/account-entry-client.js": "b4c8542d2592fe7809a481b1fa9c0f2377f306db",
  "modern/local-ui/style.css": "c0e703803746bf76c8c631c21ed45dafe67772c4",
  "modern/local-ui/assets/manifest.json": "f9625a37815a117b5065350f4e32459d21a6d25a",
  "modern/scripts/dev-local-account.mjs": "fe0d5c7e4cf3bde8dbe38338c3927089d31741f6",
  "modern/src/r4-account-http.mjs": "3aecd6b8fa677456e33f4050a2fb555c52c37f88",
  "modern/src/r4-account-world-publisher.mjs": "0050e79d49c83363f0a826de7e71874549e60c51",
  "modern/tests/original-perl/inc-func.cgi": "e7a8add7b0291901e71fe797783b664dff1568a0",
  "modern/local-ui/assets/logo.gif": "1caee4a048d0fa197ec7350fcbb285d43d54f9e0",
  "modern/local-ui/assets/image/job/jobguest.gif": "e57c5c1c5992fb2a6c9fc4105f4e8306afdd1a4e",
  "modern/local-ui/assets/image/kao/kaoguide.png": "03c817ec21726ea4bf436385f659d2ce7bd7cc42",
  "modern/local-ui/assets/image/kao/kao1.png": "7587f064551690bb31ad6fcee00a8ebadbab3c1e",
  "modern/local-ui/assets/image/kao/kao2.png": "932aac65d9e69ffaaa702814b38db5326d49519f",
  "modern/local-ui/assets/image/kao/kao3.png": "8232fe05094a9bb958c7c05059487bebb192ccf3",
  "modern/local-ui/assets/image/kao/kao4.png": "2e606f68897cd97f7038dc0a633b3d6a2c7a1b83",
  "modern/local-ui/assets/image/kao/kao5.png": "5f949c31d69dd478890e566e35f22cdffadc826e",
  "modern/local-ui/assets/image/kao/kao6.png": "32ba40a6d604ef78a6db572709eae4e1465f1aea",
  "modern/local-ui/assets/image/kao/kao7.png": "b1255094781995f2404f5079d2e5f32ec357d224",
  "modern/local-ui/assets/image/kao/kao8.png": "bf9863d22d084d6e97b0eda1443d75091ad455f3",
  "modern/local-ui/assets/image/kao/kao9.png": "48c913d1134f96269c4f37768f404e8e93c75cf5",
  "modern/local-ui/assets/image/kao/kao10.png": "41b127a173e5d7f7c944e90c2f2321b01e1a4c60",
  "modern/local-ui/assets/image/kao/kao11.png": "30eaf06ca76c95d7364d0d1257e736bd75ca35d4",
  "modern/local-ui/assets/image/kao/kao12.png": "f78b49715e8999d5254190622193017fbc55d860",
  "modern/local-ui/assets/image/kao/kao13.png": "2a79e0d67ba1ca0e1c7efcc79b8363f6f056620d",
  "modern/local-ui/assets/image/kao/kao14.png": "dab55b43a4b782c380d9498ce1b2bdce10ccf347",
  "modern/local-ui/assets/image/kao/kao15.png": "9bfc31b5f5ff80ea6c07cc007a70e1e563c13ec1",
  "modern/local-ui/assets/image/kao/kao16.png": "8a43a148ffb5a0805805506833cfb6f7e2b7deb0",
  "modern/local-ui/assets/image/kao/kao17.png": "b5234f369ba48731a93109ac1cc3894dca18165a",
  "modern/local-ui/assets/image/kao/kao18.png": "c4b98e0a1da41edbb9a1fe540c0bfba3b4fd95d2",
  "modern/local-ui/assets/image/kao/kao19.png": "2cd0dcee4c8c18e82c960bc6ed9f687a86148e06",
  "modern/local-ui/assets/image/kao/kao20.png": "2c9b76780119db1fbcc19e901751f8b47ff5c49c",
  "modern/local-ui/assets/image/kao/kao21.png": "d02782ea298b361210723fe0d9b32ff0e0c9bd1c",
  "modern/local-ui/assets/image/kao/kao22.png": "49b513c9898704517b432767776ac8dec398bb3b",
  "modern/local-ui/assets/image/kao/kao23.png": "4836cec5dc25823980a385517040ab3ba5048f09",
  "modern/local-ui/assets/image/kao/kao24.png": "416da406942e6f4fb4cb50e1e602e7f9b3c7834a",
  "modern/local-ui/assets/image/kao/kao25.png": "b8a2c057a0cd361f4afedcf461d3797260148d61"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
const manifest=JSON.parse(await readFile(join(root,'modern/local-ui/assets/manifest.json'),'utf8'));
const assetKeys=["logo.gif","image/job/jobguest.gif","image/kao/kaoguide.png","image/kao/kao1.png","image/kao/kao2.png","image/kao/kao3.png","image/kao/kao4.png","image/kao/kao5.png","image/kao/kao6.png","image/kao/kao7.png","image/kao/kao8.png","image/kao/kao9.png","image/kao/kao10.png","image/kao/kao11.png","image/kao/kao12.png","image/kao/kao13.png","image/kao/kao14.png","image/kao/kao15.png","image/kao/kao16.png","image/kao/kao17.png","image/kao/kao18.png","image/kao/kao19.png","image/kao/kao20.png","image/kao/kao21.png","image/kao/kao22.png","image/kao/kao23.png","image/kao/kao24.png","image/kao/kao25.png"];
const assetMeta=Object.fromEntries(assetKeys.map(key=>[key,manifest.assets[key]]));
for(const [path,meta] of Object.entries(assetMeta)){
 assert.ok(meta,path);assert.match(meta.sha256,/^[0-9a-f]{64}$/);
 assert.ok(meta.width>0&&meta.height>0,path);
 assert.equal(createHash('sha256').update(await readFile(join(root,'modern/local-ui/assets',path))).digest('hex'),meta.sha256,path);
}
console.log('C159_PINS '+JSON.stringify({targetPins:pins,assetMeta}));
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')&&k!=='NODE_OPTIONS'));
async function inventory(dir,prefix=''){
 const entries={};
 for(const d of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const key=prefix+d.name,path=join(dir,d.name);
  if(d.isDirectory()){entries[key+'/']='directory';Object.assign(entries,await inventory(path,key+'/'));}
  else{assert.ok(d.isFile(),key);entries[key]=createHash('sha256').update(await readFile(path)).digest('hex');}
 }
 return entries;
}

// Independent ordinary native guest/player journeys. Two separate worlds,
// never a second player in one street. No source clock or RNG injection.
for(const [icon,ownerInfo,touch] of [[3,false,true],[25,false,false]])test('C159 F146 street entry, registration and privacy '+(touch?'touch390':'desktop1280'),{timeout:180000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c159-entry-')),label='icon'+icon;
 await mkdir(visual,{recursive:true});
 let child,exited,browser,context,page,origin,stage='boot';
 const posts=[],errors=[],assetErrors=[],proof=[];
 async function stop(){if(child?.connected)child.disconnect();if(exited)await exited;child=null;exited=null;}
 t.after(async()=>{if(browser)await browser.close();await stop();await rm(dir,{recursive:true,force:true});});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{cwd:root,env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0',...(ownerInfo?{AKIMONO_REVIEWED_OWNER_INFORMATION:'1'}:{})},stdio:['ignore','pipe','pipe','ipc']});
  exited=once(child,'exit');child.stderr.resume();let out='',timer;
  try{return await Promise.race([new Promise((resolve,reject)=>{
   child.stdout.on('data',b=>{out+=b;const m=out.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
   exited.then(([code])=>reject(Error('candidate exited '+code)),reject);
  }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}
  finally{clearTimeout(timer);}
 }
 let mobile=touch;
 const ready=()=>page.waitForFunction(()=>!document.getElementById('account-refresh').disabled);
 const act=async loc=>{await loc.waitFor({state:'visible'});assert.equal(await loc.count(),1);assert.ok(await loc.isEnabled());await(mobile?loc.tap():loc.click());};
 const shot=name=>page.screenshot({path:join(visual,label+'-'+name+'.png'),fullPage:true});
 async function open(oldCookie){
  context=await browser.newContext(mobile?{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true}:{viewport:{width:1280,height:900}});
  if(oldCookie)await context.addCookies([{...oldCookie,domain:'127.0.0.1'}]);
  page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
  page.on('response',r=>{if(new URL(r.url()).pathname.startsWith('/assets/')&&r.status()>=400)assetErrors.push(r.status());});
  await page.goto(origin,{waitUntil:'domcontentloaded'});await page.locator('#account-guest').waitFor({state:'visible'});await ready();await page.waitForFunction(()=>document.body.dataset.accountNative==='1');
  assert.equal(await page.evaluate(()=>navigator.maxTouchPoints>0),mobile);
 }
 async function guest(){
  const r=await page.request.get(origin+'/api/account/commerce');assert.equal(r.status(),401);
  assert.equal(Object.hasOwn(await r.json(),'ownerArtwork'),false);
  assert.equal(await page.locator('#account-owner-art img,#account-balance-art img').count(),0);
  assert.equal(await page.locator('#account-owner-art').isVisible(),false);
  assert.equal(await page.locator('#account-balance-art').isVisible(),false);
 }
 async function submit(locator,route,body){
  const pending=page.waitForResponse(r=>r.url()===origin+'/api/account/'+route&&r.request().method()==='POST');
  await act(locator);const r=await pending,j=await r.json();assert.equal(r.status(),200,stage+' '+j.code);assert.equal(j.ok,true);
  if(body)assert.deepEqual(r.request().postDataJSON(),body);
  await ready();return j;
 }
 const credentials={ownerName:'c159owner'+icon,password:'c159-test-pw'};
 const registration={...credentials,shopName:'C159 shop '+icon,icon,confirmation:credentials.password};
 assert.match(credentials.password,/^[-A-Za-z0-9_]{1,12}$/);
 async function status(){const r=await page.request.get(origin+'/api/account/status');assert.equal(r.status(),200);const j=await r.json();assert.equal(j.ok,true);return j.revision;}
 async function visible(id,yes){const l=page.locator('#'+id);await l.waitFor({state:yes?'visible':'hidden'});assert.equal(await l.isVisible(),yes,id);}
 async function noSecrets(){
  for(const loc of await page.locator('input[type=password]').all())assert.equal(await loc.inputValue(),'');
  const values=await page.evaluate(()=>({local:Object.entries(localStorage),session:Object.entries(sessionStorage)}));
  assert.ok(!JSON.stringify(values).includes(credentials.password));
 }
 async function verifyImages(loc,keys){
  const result=await loc.evaluateAll(async imgs=>Promise.all(imgs.map(async img=>{await img.decode();return {src:img.getAttribute('src'),w:img.naturalWidth,h:img.naturalHeight};})));
  assert.deepEqual(result.map(x=>x.src),keys.map(k=>'/assets/'+k));
  for(const [i,entry] of result.entries()){
   const expected=assetMeta[keys[i]];
   assert.equal(entry.w,expected.width);assert.equal(entry.h,expected.height);
   const r=await page.request.get(origin+entry.src);assert.equal(r.status(),200);
   assert.equal(createHash('sha256').update(await r.body()).digest('hex'),expected.sha256);
  }
  return result;
 }
 async function viewport(label){
  const dims=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
  assert.equal(dims.viewport,touch?390:1280);assert.ok(dims.scroll<=dims.viewport,JSON.stringify({label,...dims}));return dims;
 }
 async function home(expectedRevision){
  for(const id of ['account-guest-heading','account-guest-home','account-login','account-street-brand','account-source-footer','account-guest-home-top-panel'])await visible(id,true);
  for(const id of ['account-guest-register','account-register','account-menu','account-submenu','account-owner','account-owner-header'])await visible(id,false);
  const r=await page.request.get(origin+'/api/account/news-top/public');assert.equal(r.status(),200);const dto=await r.json();
  assert.equal(dto.revision,expectedRevision);assert.equal(dto.ownerInfo,null);
  const panel=page.locator('#account-guest-home-top-panel');
  await panel.getByRole('heading',{name:dto.ranking.title,exact:true}).waitFor();
  if(expectedRevision===1)assert.equal(await panel.locator('tr').count(),1);
  assert.equal(await panel.locator('.account-ranking-owner-info').count(),0);
  const order=await page.evaluate(()=>['account-street-brand','account-login','account-guest-home-top-panel'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return {id,top:r.top,bottom:r.bottom};}));
  assert.ok(order[0].bottom<=order[1].top&&order[1].bottom<=order[2].top,JSON.stringify(order));
  await verifyImages(page.locator('#account-street-brand img'),['logo.gif']);
  await verifyImages(page.locator('#account-guest-heading img'),['image/job/jobguest.gif']);
  assert.equal(await status(),expectedRevision);
  const denied=await page.request.get(origin+'/api/account/commerce');assert.equal(denied.status(),401);
  assert.equal(Object.hasOwn(await denied.json(),'ownerArtwork'),false);
  return {order,dims:await viewport('home'),revision:expectedRevision};
 }
 async function registerPane(){
  await act(page.locator('#account-register-open'));
  for(const id of ['account-guest-register','account-register','account-guest-heading'])await visible(id,true);
  for(const id of ['account-guest-home','account-login','account-street-brand','account-menu'])await visible(id,false);
  await verifyImages(page.locator('#account-guest-register [data-account-guide-raster]'),['image/kao/kaoguide.png']);
  assert.deepEqual(await page.locator('#account-register select[name=icon] option').evaluateAll(nodes=>nodes.map(n=>n.value)),['',...Array.from({length:25},(_,i)=>String(i+1))]);
  await viewport('registration');
 }
 async function saved(){
  const slots=await Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(dir,n),'utf8').then(JSON.parse)));
  const e=slots.sort((a,b)=>b.generation-a.generation)[0];assert.equal(e.format,'akimono.local-world-save.v2');
  const world=JSON.parse(e.world);assert.equal(world.shops.length,1);const shop=world.shops[0];
  assert.equal(shop.id,100);assert.equal(shop.icon,icon);assert.equal(shop.name,credentials.ownerName);
  return {revision:world.revision,generation:e.generation,shopId:shop.id,icon:shop.icon};
 }
 try{
  origin=await boot();browser=await chromium.launch({headless:true});await open();
  stage='fresh guest entry';const before=await inventory(dir);const first=await home(1);await shot('home-empty');
  stage='guest registration navigation';await page.locator('#account-login [name=password]').fill('never-sent');
  await registerPane();await noSecrets();await shot('registration');
  await act(page.locator('#account-icons'));
  await verifyImages(page.locator('#account-icon-list img'),assetKeys.slice(3));
  await shot('icons');await act(page.locator('#account-icons'));
  await page.locator('#account-register [name=password]').fill('not-sent');
  await page.locator('#account-register [name=confirmation]').fill('not-sent');
  await act(page.locator('#account-register-back'));await noSecrets();await home(1);
  await registerPane();await act(page.locator('#account-new-library'));
  await visible('account-guest-home',true);await visible('account-library-panel',true);await noSecrets();
  await act(page.locator('#account-guest-top'));await home(1);
  assert.equal(posts.length,0);assert.deepEqual(await inventory(dir),before);
  stage='real registration CAS';await registerPane();
  const form=page.locator('#account-register');
  for(const k of ['ownerName','shopName','password','confirmation'])await form.locator('[name='+k+']').fill(registration[k]);
  await form.locator('[name=icon]').selectOption(String(icon));
  assert.equal((await submit(form.locator('button[type=submit]'),'register',{expectedRevision:1,...registration})).revision,2);
  await home(2);await noSecrets();assert.equal((await saved()).revision,2);
  stage='real owner login';for(const [k,v] of Object.entries(credentials))await page.locator('#account-login [name='+k+']').fill(v);
  assert.equal((await submit(page.locator('#account-login button[type=submit]'),'login',credentials)).revision,3);
  for(const id of ['account-owner','account-owner-header','account-menu','account-submenu'])await visible(id,true);
  for(const id of ['account-guest-heading','account-guest-register','account-login','account-source-footer'])await visible(id,false);
  assert.equal(await page.locator('#account-menu button').count(),5);
  const dtoResponse=await page.request.get(origin+'/api/account/commerce');assert.equal(dtoResponse.status(),200);const dto=await dtoResponse.json();
  const state=await saved();assert.equal(dto.revision,state.revision);assert.equal(dto.shop.id,state.shopId);
  assert.deepEqual(dto.ownerArtwork,{shopId:100,icon,job:''});
  await noSecrets();await shot('owner');
  stage='logout and guest return';await submit(page.locator('#account-logout'),'logout');await home(3);await noSecrets();
  assert.equal(await page.locator('#account-owner-art img,#account-balance-art img').count(),0);
  assert.deepEqual(await saved(),state);await shot('logout-home');
  assert.deepEqual(posts,['register','login','logout'].map(r=>'/api/account/'+r));
  assert.deepEqual(errors,[]);assert.deepEqual(assetErrors,[]);
  console.log('C159_ENTRY '+JSON.stringify({touch,icon,first,state,assetCount:assetKeys.length,posts:posts.length,guestNavigationAllSaveHashesUnchanged:true,logoutCleared:true,formalMultiOwner:false,formalWallClock:false,originalPixelEquivalence:false}));
 }catch(error){console.error('C159 stage='+stage+' icon='+icon);if(page)try{await shot('failure');}catch{}throw error;}
});
