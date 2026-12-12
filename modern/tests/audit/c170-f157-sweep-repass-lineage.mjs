import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

// Independent, legal new-owner UI actions. No injected assets/time/RNG/actor.
// Source core-item-t.cgi and core-sweep-s.cgi: five initial #79 at price 10000
// produce 10000 garbage; one requested hour removes it in 1200+120 seconds.
const root=resolve(process.env.C170_TARGET),visual=resolve(process.env.C170_VISUAL);
const pins={
  "modern/local-ui/account-entry.html": "02966fb5cd9983d4ad27b1f648edd26fc10b77f5",
  "modern/local-ui/account-entry.js": "384e106185892c97521ffd7d2886ecfd7815a73e",
  "modern/local-ui/account-entry-client.js": "51acbccf66760d91cc1942f6cd57e9cb3351997b",
  "modern/local-ui/style.css": "7310cf7a0b270516b045b82e06ac6ee1a057ddeb",
  "modern/local-ui/assets/manifest.json": "f9625a37815a117b5065350f4e32459d21a6d25a",
  "modern/local-ui/assets/image/kao/kaosweep.png": "af8237c9b06e419f9e6768d1820fdf5d5953f97d",
  "modern/scripts/dev-local-account.mjs": "fe0d5c7e4cf3bde8dbe38338c3927089d31741f6",
  "modern/src/r4-account-http.mjs": "3aecd6b8fa677456e33f4050a2fb555c52c37f88",
  "modern/src/r4-account-world-publisher.mjs": "6f03100dcf4b457b5adb789f4b7196cd9928bab2",
  "modern/src/original-r4-stable-registration-play.mjs": "15c415d2e3f9c2fb9f1dec75267792febb878ac4",
  "modern/src/original-r4-independent-world-disk.mjs": "06ef231613c62f4c801599e984ce8adb52d92ddc",
  "modern/src/local-world-save-store.mjs": "f389494f5d656f92599380244271dcb43353a4de",
  "modern/src/reviewed-world-time-history.mjs": "a08616cc7d10604ca3638bc809cb52697ef346e8",
  "modern/src/original-r4-discard.mjs": "d4daaa7993ef898c2b8b47904ac365b008c0ca1a",
  "modern/src/original-r4-sweep.mjs": "c9ca7757e94f80e22839f424839fbacd66bd4e42",
  "modern/src/original-r4-warehouse-view.mjs": "54f25bc2149f90c0b70fe05c57fa32e231b89491",
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "_config.cgi": "87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0",
  "modern/tests/original-perl/core-item-t.cgi": "ded6d1efc44003b000e4f76562c6eb4ddcda4b29",
  "modern/tests/original-perl/core-sweep.cgi": "720d950c288c44b2ac664193a7c9e96c5a2b18d0",
  "modern/tests/original-perl/core-sweep-s.cgi": "cecf6b31bfb231ca4b98b37082076171b1e9577c",
  "modern/tests/original-perl/inc-func.cgi": "e7a8add7b0291901e71fe797783b664dff1568a0",
  "modern/src/original-r4-account-password-command.mjs": "fbf1ab4c28ee2b1d2fb4f0efd00c13f97104be78",
  "modern/src/original-r4-account-registration-command.mjs": "795ba84f878b09926678021fa1a342e8a0122907",
  "modern/src/original-r4-owner-login.mjs": "481e1f4741505bf73fc5bb4cfcd3337d9c388c7a",
  "modern/src/original-r4-owner-read-scope.mjs": "f76fd0ce27f8cad11b7906ca8c82116df21922fe",
  "modern/src/r4-stable-owner-sessions.mjs": "2e94fae6c8482f5e4a0805a8aa951a0bc47c323f",
  "modern/src/r4-owner-credential-record.mjs": "1522f41196f3ce923e1abc1504b44963468f9352",
  "modern/src/standard-street-module.mjs": "208381675d1cca69a38daea5943d50dbbbf1e97e",
  "modern/src/reviewed-ordinary-command-policy.mjs": "9134b6d64cbc72ad05cead3188fef3000ff417e2",
  "modern/src/reviewed-history-checkpoint-store.mjs": "9ac8c4cadc840b62ba49bfdf41769cc72790d42e",
  "modern/src/r4-independent-period-disk-store.mjs": "623ceb9b905c1cab2c496e8f9d029c082926248b",
  "modern/src/original-r4-reviewed-world-time.mjs": "7bc6a513ff1885b795378ee0971a85188ab7a76f"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C170_PINS '+JSON.stringify(pins));
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')&&k!=='NODE_OPTIONS'));
async function hashes(dir,prefix=''){
 const entries={};
 for(const d of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const key=prefix+d.name,path=join(dir,d.name);
  if(d.isDirectory()){entries[key+'/']='directory';Object.assign(entries,await hashes(path,key+'/'));}
  else{assert.ok(d.isFile(),key);entries[key]=createHash('sha256').update(await readFile(path)).digest('hex');}
 }
 return entries;
}
test('C170 F157 actual legal discard/sweep across D155 intake, password change and two durable process restarts',{timeout:240000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c170-player-'));
 await mkdir(visual,{recursive:true});
 let child,exited,browser,origin,page,context,stage='boot';
 const posts=[],pageErrors=[],assetErrors=[],phases=[];
 async function stop(){if(child?.connected)child.disconnect();if(exited){const [code,signal]=await exited;assert.equal(code,0,'graceful process stop '+signal);}child=null;exited=null;}
 t.after(async()=>{try{if(browser)await browser.close();await stop();}finally{await rm(dir,{recursive:true,force:true});}});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{cwd:root,env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0',AKIMONO_REVIEWED_OWNER_INFORMATION:'1'},stdio:['ignore','pipe','pipe','ipc']});
  exited=once(child,'exit');child.stderr.resume();
  let out='',timer;
  try{return await Promise.race([new Promise((resolve,reject)=>{
   child.stdout.on('data',b=>{out+=b;const m=out.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
   exited.then(([code])=>reject(Error('candidate exited '+code)),reject);
  }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}
  finally{clearTimeout(timer);}
 }
 const act=async locator=>{assert.equal(await locator.count(),1);await locator.waitFor({state:'visible'});assert.ok(await locator.isEnabled());await locator.tap();};
 const ready=()=>page.waitForFunction(()=>!document.getElementById('account-refresh').disabled);
 async function open(){
  context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  page=await context.newPage();
  page.on('pageerror',e=>pageErrors.push(e.message));
  page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
  page.on('response',r=>{if(new URL(r.url()).pathname.startsWith('/assets/')&&r.status()>=400)assetErrors.push(r.status());});
  await page.goto(origin,{waitUntil:'domcontentloaded'});await page.locator('#account-guest').waitFor({state:'visible'});await ready();
 }
 async function submit(button,endpoint,body){
  const pending=page.waitForResponse(r=>r.url()===origin+'/api/account/'+endpoint&&r.request().method()==='POST');
  await act(button);const r=await pending,j=await r.json();
  assert.equal(r.status(),200,stage+' '+j.code);assert.equal(j.ok,true);
  if(body){assert.deepEqual(r.request().postDataJSON(),body);assert.equal(j.revision,body.expectedRevision+1);if(endpoint==='password')assert.equal(j.details,undefined);else assert.equal(j.details.shopId,100);}
  await ready();return j;
 }
 async function login(password='c170-test-pw'){
  await page.locator('#account-login input[name=ownerName]').fill('c170owner');
  await page.locator('#account-login input[name=password]').fill(password);
  return submit(page.locator('#account-login button[type=submit]'),'login');
 }
 async function nav(target){await act(page.locator('[data-account-group="self"]'));await act(page.locator('[data-account-owner-target="'+target+'"]'));}
 const read=async()=>{
  const r=await page.request.get(origin+'/api/account/commerce');assert.equal(r.status(),200);
  const j=await r.json();assert.equal(j.shop.id,100);assert.ok(j.sweep);
  assert.equal(await page.locator('#account-status-money').innerText(),j.shop.money.toLocaleString('zh-TW')+' G');
  assert.equal(await page.locator('#account-status-time').innerText(),j.ownerClock.label);
  return j;
 };
 const stock=(j,id)=>j.warehouse.rows.find(x=>x.itemId===id)?.count??0;
 const slots=async()=>{
  const values=await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(dir,n),'utf8'))));
  return values.sort((a,b)=>b.generation-a.generation).map(e=>{assert.equal(e.format,'akimono.local-world-save.v2');return {generation:e.generation,world:JSON.parse(e.world)};});
 };
 const status=async()=>{const r=await fetch(origin+'/api/account/status');assert.equal(r.status,200);return (await r.json()).revision;};
 async function record(label,j){
  const [s,previous]=await slots(),shop=s.world.shops[0];assert.equal(s.world.revision,j.revision);assert.equal(shop.money,j.shop.money);assert.equal(shop.trush??0,j.shop.garbage);
  assert.equal(shop.item[78],stock(j,79));
  phases.push({label,revision:j.revision,generation:s.generation,previousGeneration:previous.generation,garbage:shop.trush??0,stock:shop.item[78],cash:shop.money,actionTime:shop.time,worldTime:s.world.nowSeconds,remaining:j.ownerClock.remainingSeconds});
  return s;
 }
 async function inspectSweep(j,name){
  const before=await hashes(dir),n=posts.length;
  await nav('account-sweep-section');
  const art=page.locator('#account-sweep-art img'),form=page.locator('#account-sweep');
  assert.equal(await art.getAttribute('src'),'/assets/image/kao/kaosweep.png');await art.evaluate(i=>i.decode());
  assert.equal(await form.isVisible(),j.sweep.canSweep);
  assert.deepEqual(await form.locator('select[name="preset"] option').evaluateAll(xs=>xs.map(x=>[x.value,x.textContent])),[['0','請選擇'],...j.sweep.options.map(x=>[String(x.hours),x.label])]);
  const advice=await page.locator('#account-sweep-advice').innerText();
  if(!j.sweep.garbageKg)assert.match(advice,/沒有明顯的垃圾/);
  else{assert.ok(advice.includes(j.sweep.garbageKg+' kg'));assert.ok(advice.includes(j.sweep.estimatedHours+' 小時'));}
  assert.equal(await status(),j.revision);assert.equal(posts.length,n);assert.deepEqual(await hashes(dir),before);
  await page.screenshot({path:join(visual,name+'.png')});
 }
 try{
  origin=await boot();browser=await chromium.launch({headless:true});await open();
  assert.ok(await page.evaluate(()=>navigator.maxTouchPoints>0));
  stage='legal new owner';
  await act(page.locator('#account-register-open'));
  await page.locator('#account-register input[name=ownerName]').fill('c170owner');
  await page.locator('#account-register input[name=shopName]').fill('C170 sweep shop');
  await page.locator('#account-register select[name=icon]').selectOption('25');
  await page.locator('#account-register input[name=password]').fill('c170-test-pw');
  await page.locator('#account-register input[name=confirmation]').fill('c170-test-pw');
  assert.equal((await submit(page.locator('#account-register button[type=submit]'),'register')).revision,2);
  assert.equal((await login()).revision,3);await page.locator('#account-owner').waitFor({state:'visible'});
  let state=await read();assert.equal(stock(state,79),5);assert.equal(state.shop.garbage,0);assert.equal(state.sweep.canSweep,false);
  const initial=await record('login',state);await inspectSweep(state,'initial-clean');
  stage='legal discard five initial gift vouchers';
  await nav('account-warehouse');
  const row=page.locator('#account-warehouse-rows tr').filter({has:page.getByText('禮物卷',{exact:true})});
  await act(row.getByRole('button',{name:'禮物卷',exact:true}));
  const detail=page.locator('#account-item-detail');await detail.waitFor({state:'visible'});
  await detail.locator('input[aria-label="自訂數量"]').fill('5');
  const discarded=await submit(detail.getByRole('button',{name:'丟棄',exact:true}),'discard',{expectedRevision:state.revision,itemId:79,count:5});
  assert.equal(discarded.details.discardedCount,5);assert.equal(discarded.details.stockAfter,0);
  assert.equal(discarded.details.garbageAdded,10000);assert.equal(discarded.details.timeSpentSeconds,0);
  state=await read();assert.equal(stock(state,79),0);assert.equal(state.shop.garbage,10000);
  assert.equal(state.sweep.canSweep,true);assert.equal(state.sweep.garbageKg,1);assert.equal(state.sweep.estimatedHours,1);assert.ok(state.sweep.options.some(x=>x.hours===1));
  const dirty=await record('discard',state);assert.equal(dirty.world.shops[0].time,initial.world.shops[0].time);assert.equal(dirty.world.shops[0].money,initial.world.shops[0].money);
  await inspectSweep(state,'dirty-legal-form');
  stage='actual source one hour sweep through native form';
  const form=page.locator('#account-sweep');
  await form.locator('select[name="preset"]').selectOption('1');
  const swept=await submit(form.getByRole('button',{name:'掃除',exact:true}),'sweep',{expectedRevision:state.revision,requestedHours:1});
  assert.deepEqual(swept.details,{shopId:100,effectiveHours:1,garbageRemoved:10000,timeSpentSeconds:1320});
  await page.waitForFunction(()=>document.getElementById('account-notice').textContent.includes('耗時 1320 秒。'));
  state=await read();assert.equal(state.shop.garbage,0);assert.equal(state.sweep.canSweep,false);assert.equal(stock(state,79),0);
  const clean=await record('sweep',state);
  assert.equal(clean.generation,dirty.generation+1);assert.equal(clean.world.revision,dirty.world.revision+1);
  assert.equal(clean.world.shops[0].time,dirty.world.shops[0].time+1320);assert.equal(clean.world.shops[0].money,dirty.world.shops[0].money);
  assert.equal(clean.world.nowSeconds,dirty.world.nowSeconds);assert.deepEqual(clean.world.market,dirty.world.market);
  assert.ok(dirty.world.period.disk.live['log0.cgi']);assert.deepEqual(clean.world.period.disk.live['log0.cgi'],dirty.world.period.disk.live['log0.cgi']);
  const [latest,previous]=await slots();assert.deepEqual(latest,clean);assert.deepEqual(previous,dirty);
  await page.screenshot({path:join(visual,'sweep-committed-receipt.png')});
  await inspectSweep(state,'clean-after-sweep');
  stage='graceful process shutdown and fresh browser login';
  const oldPid=child.pid;
  await context.close();await stop();origin=await boot();assert.notEqual(child.pid,oldPid);
  assert.equal(await status(),clean.world.revision);assert.deepEqual((await slots())[0],clean);
  await open();assert.equal((await page.request.get(origin+'/api/account/commerce')).status(),401);
  assert.equal((await login()).revision,clean.world.revision+1);await page.locator('#account-owner').waitFor({state:'visible'});
  state=await read();assert.equal(state.shop.garbage,0);assert.equal(state.sweep.canSweep,false);assert.equal(stock(state,79),0);
  const reloaded=await record('restart-login',state);
  assert.equal(reloaded.world.shops[0].time,clean.world.shops[0].time);assert.equal(reloaded.world.shops[0].money,clean.world.shops[0].money);
  assert.deepEqual(reloaded.world.market,clean.world.market);
  await inspectSweep(state,'restart-clean');
  // New F157 D155 lineage regression: repass after actual committed sweep
  // and restart; then a second fresh process must authenticate only the new password.
  stage='actual owner password procedure after committed commerce';
  await nav('account-password');
  const passwordForm=page.locator('#account-password'),newPassword='c170-new-pw';
  await passwordForm.locator('input[name="password"]').fill(newPassword);
  await passwordForm.locator('input[name="confirmation"]').fill(newPassword);
  const changed=await submit(passwordForm.getByRole('button',{name:'變更密碼',exact:true}),'password',{expectedRevision:state.revision,password:newPassword,confirmation:newPassword});
  assert.equal(changed.code,'COMMITTED');
  await page.locator('#account-guest').waitFor({state:'visible'});
  assert.equal(await page.locator('#account-owner').isVisible(),false);
  assert.equal((await page.request.get(origin+'/api/account/commerce')).status(),401);
  const [repass,previousRepass]=await slots();assert.deepEqual(previousRepass,reloaded);
  assert.equal(repass.generation,reloaded.generation+1);assert.equal(repass.world.revision,reloaded.world.revision+1);
  assert.equal(repass.world.shops[0].money,reloaded.world.shops[0].money);
  assert.equal(repass.world.shops[0].trush??0,0);assert.equal(repass.world.shops[0].item[78],0);
  assert.equal(repass.world.shops[0].time,reloaded.world.shops[0].time);
  assert.deepEqual(repass.world.market,reloaded.world.market);
  phases.push({label:'password',revision:repass.world.revision,generation:repass.generation,previousGeneration:previousRepass.generation,garbage:repass.world.shops[0].trush??0,stock:repass.world.shops[0].item[78],cash:repass.world.shops[0].money,actionTime:repass.world.shops[0].time,worldTime:repass.world.nowSeconds});
  stage='second graceful process restart with changed password';
  const preSecondPid=child.pid;await context.close();await stop();origin=await boot();assert.notEqual(child.pid,preSecondPid);
  assert.equal(await status(),repass.world.revision);assert.deepEqual((await slots())[0],repass);
  await open();
  const deniedBefore=await slots();
  await page.locator('#account-login input[name=ownerName]').fill('c170owner');
  await page.locator('#account-login input[name=password]').fill('c170-test-pw');
  const deniedPromise=page.waitForResponse(r=>r.url()===origin+'/api/account/login'&&r.request().method()==='POST');
  await act(page.locator('#account-login button[type=submit]'));const denied=await deniedPromise;
  assert.equal(denied.status(),401);assert.equal((await denied.json()).ok,false);await ready();
  assert.deepEqual(await slots(),deniedBefore);assert.equal(await page.locator('#account-owner').isVisible(),false);
  // A typed rejection intentionally enters unknown mode. The public refresh
  // button, not the login form, is the permitted next player action.
  const loginName=page.locator('#account-login input[name=ownerName]');
  assert.equal(await page.locator('#account-guest').isVisible(),false);
  assert.equal(await loginName.isVisible(),false);
  assert.equal(await loginName.isEnabled(),false);
  assert.match(await page.locator('#account-notice').innerText(),/登入遭伺服器拒絕/);
  await page.screenshot({path:join(visual,'old-password-denied.png')});
  const beforeRefreshPosts=posts.length;
  const beforeRefreshHashes=await hashes(dir);
  const guestRead=page.waitForResponse(r=>r.url()===origin+'/api/account/commerce'&&r.request().method()==='GET');
  await act(page.locator('#account-refresh'));
  const guestResponse=await guestRead;
  assert.equal(guestResponse.status(),401);
  assert.deepEqual(await guestResponse.json(),{ok:false,code:'OWNER_SESSION_DENIED'});
  await page.locator('#account-guest').waitFor({state:'visible'});await ready();
  assert.equal(await loginName.isVisible(),true);
  assert.equal(await loginName.isEnabled(),true);
  assert.equal(await page.locator('#account-owner').isVisible(),false);
  assert.equal(posts.length,beforeRefreshPosts);
  assert.deepEqual(await slots(),deniedBefore);
  assert.deepEqual(await hashes(dir),beforeRefreshHashes);
  console.log('C170_DENIAL_RECOVERY '+JSON.stringify({oldPasswordHttp:401,guestCommerceHttp:401,unknownLocked:true,explicitRefresh:true,guestLoginEnabled:true,postsUnchanged:true,saveHashesUnchanged:true}));
  await page.screenshot({path:join(visual,'guest-after-explicit-refresh.png')});
  stage='new password login after explicit guest refresh';
  assert.equal((await login(newPassword)).revision,repass.world.revision+1);await page.locator('#account-owner').waitFor({state:'visible'});
  state=await read();assert.equal(state.shop.garbage,0);assert.equal(stock(state,79),0);assert.equal(state.sweep.canSweep,false);
  const finalLogin=await record('password-restart-login',state);
  assert.equal(finalLogin.generation,repass.generation+1);assert.deepEqual((await slots())[1],repass);
  assert.equal(finalLogin.world.shops[0].time,repass.world.shops[0].time);assert.equal(finalLogin.world.shops[0].money,repass.world.shops[0].money);
  assert.deepEqual(finalLogin.world.market,repass.world.market);
  await inspectSweep(state,'password-restart-clean');
  await submit(page.locator('#account-logout'),'logout');await page.locator('#account-guest').waitFor({state:'visible'});
  assert.equal(await page.locator('#account-sweep-art img').count(),0);
  assert.deepEqual(posts,['register','login','discard','sweep','login','password','login','login','logout'].map(x=>'/api/account/'+x));
  assert.deepEqual(pageErrors,[]);assert.deepEqual(assetErrors,[]);
  console.log('C170_LINEAGE '+JSON.stringify({phases,actualReceipt:swept.details,dualGeneration:true,processRestart:true,secondProcessRestart:true,oldPasswordDenied:true,passwordChanged:true,uiPosts:posts.length,formalMasterAccount:false,formalPlayerAcceptance:false}));
 }catch(e){console.error('C170 stage='+stage);throw e;}
});
