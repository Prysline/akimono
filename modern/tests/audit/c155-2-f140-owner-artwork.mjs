import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

const root=resolve(process.env.C155_2_TARGET),visual=resolve(process.env.C155_2_VISUAL);
const pins={
 'modern/local-ui/account-entry.html':'f843de9543f226fc08ae4a5b3a1b7012505d99ae',
 'modern/local-ui/account-entry.js':'6444506516431efcaa1f9b502099eea0480b0242',
 'modern/local-ui/account-entry-client.js':'b4c8542d2592fe7809a481b1fa9c0f2377f306db',
 'modern/local-ui/style.css':'10f770ef89d638da59b28eb77b5718b2349dc531',
 'modern/local-ui/assets/manifest.json':'f9625a37815a117b5065350f4e32459d21a6d25a',
 'modern/scripts/dev-local-account.mjs':'fe0d5c7e4cf3bde8dbe38338c3927089d31741f6',
 'modern/src/r4-account-http.mjs':'3aecd6b8fa677456e33f4050a2fb555c52c37f88',
 'modern/src/r4-account-world-publisher.mjs':'0050e79d49c83363f0a826de7e71874549e60c51',
 'modern/tests/original-perl/inc-func.cgi':'e7a8add7b0291901e71fe797783b664dff1568a0',
 'modern/tests/original-perl/core-inc-info.cgi':'d365aa83da571ce3029589f4c547d0940310e6f3',
 'modern/local-ui/assets/image/kao/kao3.png':'8232fe05094a9bb958c7c05059487bebb192ccf3',
 'modern/local-ui/assets/image/kao/kao25.png':'b8a2c057a0cd361f4afedcf461d3797260148d61',
 'modern/local-ui/assets/image/job/job.gif':'47ffd01e9b87b885fc4a27383cf90ca20e5ebd82'
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
const manifest=JSON.parse(await readFile(join(root,'modern/local-ui/assets/manifest.json'),'utf8'));
const assets={
 'image/kao/kao3.png':{sha256:'8d61c568e5282bd1525c00b0dd130feafe911413216b00a439792b46d899a2ec',width:48,height:48},
 'image/kao/kao25.png':{sha256:'9cd8cb29f88da7e63cce46fdc08448e51d894322f4ad2d832c8bb64da2fa7fbd',width:48,height:48},
 'image/job/job.gif':{sha256:'3bfc0a09739bb7edc15bb2f61f003ca799c8ac4a14d4d97a65cd7c66fc8bfa3b',width:32,height:48}
};
for(const [path,expected] of Object.entries(assets)){
 assert.match(expected.sha256,/^[0-9a-f]{64}$/);
 assert.deepEqual(manifest.assets[path],expected);
 const bytes=await readFile(join(root,'modern/local-ui/assets',path));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),expected.sha256,path);
}
console.log('C155_2_ASSET_PINS '+JSON.stringify(assets));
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

// Two independent fresh worlds, NOT two owners in one authoritative street.
// Source GetTagImgKao/GetTagImgJob keys are reviewed; the raster bytes are the
// user-approved manifest artwork, not a claim of original pixel identity.
for(const [icon,ownerInfo,touch] of [[3,false,true],[25,true,false]])test('C155_2 F140 real owner artwork icon '+icon+' ownerInfo='+ownerInfo,{timeout:180000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c155-2-art-')),label='icon'+icon;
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
 const shot=name=>page.screenshot({path:join(visual,label+'-'+name+'.png')});
 async function open(oldCookie){
  context=await browser.newContext(mobile?{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true}:{viewport:{width:1280,height:900}});
  if(oldCookie)await context.addCookies([{...oldCookie,domain:'127.0.0.1'}]);
  page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
  page.on('response',r=>{if(new URL(r.url()).pathname.startsWith('/assets/')&&r.status()>=400)assetErrors.push(r.status());});
  await page.goto(origin,{waitUntil:'domcontentloaded'});await page.locator('#account-guest').waitFor({state:'visible'});await ready();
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
 const credentials={ownerName:'c155owner'+icon,password:'c155-test-pw'};
 async function login(){
  for(const [k,v] of Object.entries(credentials))await page.locator('#account-login [name='+k+']').fill(v);
  const r=await submit(page.locator('#account-login button[type=submit]'),'login',credentials);
  await page.locator('#account-owner').waitFor({state:'visible'});await page.locator('#account-shop-art').waitFor({state:'visible'});return r;
 }
 async function saved(){
  const rs=await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(dir,n),'utf8'))));
  const e=rs.sort((a,b)=>b.generation-a.generation)[0];assert.equal(e.format,'akimono.local-world-save.v2');
  const world=JSON.parse(e.world);assert.equal(world.shops.length,1);const s=world.shops[0];
  assert.equal(s.id,100);assert.equal(s.icon,icon);assert.equal(s.job,'');assert.equal(s.name,credentials.ownerName);
  return {generation:e.generation,revision:world.revision,shopId:s.id,icon:s.icon,job:s.job};
 }
 const keys=['image/kao/kao'+icon+'.png','image/job/job.gif'];
 async function checkHost(id,phase){
  const host=page.locator('#'+id);await host.waitFor({state:'visible'});
  const images=host.locator('img');assert.equal(await images.count(),2);
  const obs=await images.evaluateAll(async imgs=>Promise.all(imgs.map(async img=>{
   await img.decode();const rect=img.getBoundingClientRect();return {src:img.getAttribute('src'),alt:img.alt,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight,left:rect.left,right:rect.right,width:rect.width,height:rect.height,viewport:innerWidth};
  })));
  for(let i=0;i<obs.length;i++){
   const a=obs[i],expected=assets[keys[i]];assert.equal(a.src,'/assets/'+keys[i]);assert.ok(a.alt.length>0);
   assert.equal(a.naturalWidth,expected.width);assert.equal(a.naturalHeight,expected.height);assert.ok(a.width>0&&a.height>0&&a.left>=-1&&a.right<=a.viewport+1,JSON.stringify(a));
   const r=await page.request.get(origin+a.src);assert.equal(r.status(),200);
   assert.equal(createHash('sha256').update(await r.body()).digest('hex'),expected.sha256);
  }
  if(mobile)assert.equal(obs[0].viewport,390);
  await shot(phase+'-'+id);return obs;
 }
 async function checkOwner(phase){
  const before=await inventory(dir),n=posts.length,s=await saved();
  const r=await page.request.get(origin+'/api/account/commerce');assert.equal(r.status(),200);const dto=await r.json();
  assert.equal(dto.revision,s.revision);assert.equal(dto.shop.id,s.shopId);
  assert.deepEqual(dto.ownerArtwork,{shopId:s.shopId,icon:s.icon,job:s.job});
  await act(page.locator('#account-owner-home'));
  const scene=await checkHost('account-owner-art',phase);
  if(ownerInfo)assert.ok(dto.balance,'explicit reviewed balance projection');
  let balance=null;
  if(dto.balance){
   await act(page.locator('[data-account-group="self"]'));await act(page.locator('[data-account-owner-target="account-balance"]'));
   assert.equal(await page.locator('[data-account-page="shop"]').isVisible(),false);
   balance=await checkHost('account-balance-art',phase);
   await act(page.locator('#account-owner-home'));
  }
  await act(page.locator('#account-refresh'));await ready();await page.locator('#account-owner').waitFor({state:'visible'});
  await checkHost('account-owner-art',phase+'-refresh');
  assert.equal(posts.length,n);assert.deepEqual(await inventory(dir),before);assert.deepEqual(await saved(),s);
  const record={phase,ownerInfo,touch:mobile,committed:s,dto:dto.ownerArtwork,scene,balance,readOnlyAllSaveHashes:true};
  proof.push(record);console.log('C155_2_ART '+JSON.stringify(record));return s;
 }
 try{
  origin=await boot();browser=await chromium.launch({headless:true});await open();stage='fresh guest privacy';await guest();
  const form=page.locator('#account-register'),body={...credentials,shopName:'C155 shop '+icon,icon,confirmation:credentials.password};
  for(const k of ['ownerName','shopName','password','confirmation'])await form.locator('[name='+k+']').fill(body[k]);
  await form.locator('[name=icon]').selectOption(String(icon));
  stage='legal registration';
  const status=await page.request.get(origin+'/api/account/status');
  assert.equal(status.status(),200);assert.deepEqual(await status.json(),{ok:true,revision:1});
  assert.match(credentials.password,/^[-A-Za-z0-9_]{1,12}$/);
  assert.equal((await submit(form.locator('button[type=submit]'),'register',{expectedRevision:1,...body})).revision,2);
  stage='owner login';assert.equal((await login()).revision,3);
  stage='committed owner artwork';const first=await checkOwner('initial');
  const oldCookie=(await context.cookies()).find(c=>c.name==='akimono_owner');assert.ok(oldCookie?.httpOnly);
  await context.close();await stop();mobile=!touch;
  stage='actual restart and stale cookie';origin=await boot();await open(oldCookie);await guest();assert.deepEqual(await saved(),first);
  stage='relogin';assert.equal((await login()).revision,first.revision+1);
  const second=await checkOwner('restart');assert.equal(second.generation,first.generation+1);
  stage='logout clears art';await submit(page.locator('#account-logout'),'logout');await page.locator('#account-guest').waitFor({state:'visible'});await guest();await shot('logout');
  assert.deepEqual(posts,['register','login','login','logout'].map(x=>'/api/account/'+x));
  assert.deepEqual(errors,[]);assert.deepEqual(assetErrors,[]);
  console.log('C155_2_PLAYER '+JSON.stringify({icon,ownerInfo,proof,posts:posts.length,actualRestart:true,oldCookie401:true,logoutCleared:true,formalPlayerAcceptance:false,nonemptyCareerProven:false,multiOwner:false}));
 }catch(e){console.error('C155_2 stage='+stage+' icon='+icon);throw e;}
});
