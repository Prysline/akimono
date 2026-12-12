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
// produce 10000 garbage; custom request is capped by stored hours; clearing 10000 garbage takes 1200+120 seconds.
const root=resolve(process.env.C178_TARGET),visual=resolve(process.env.C178_VISUAL);
const pins={
  "modern/local-ui/account-entry.html": "28f1b3418643d70ba1bf3efca12b2bf16f88071f",
  "modern/local-ui/account-entry.js": "630b7a031b46b904c0ce562b346b184a3dec0908",
  "modern/local-ui/account-entry-client.js": "51acbccf66760d91cc1942f6cd57e9cb3351997b",
  "modern/local-ui/style.css": "e1bdef8074c891695e6940b5eb84eedd454ece8a",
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
  "modern/tests/original-perl/inc-func.cgi": "e7a8add7b0291901e71fe797783b664dff1568a0"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C178_PINS '+JSON.stringify(pins));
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
test('C178 F172 native cleaning form custom-hour precedence, source clamp, dual save and restart',{timeout:240000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c178-player-'));
 await mkdir(visual,{recursive:true});
 let child,exited,browser,origin,page,context,stage='boot';
 const posts=[],pageErrors=[],assetErrors=[],phases=[];
 async function stop(){if(child?.connected)child.disconnect();if(exited){const [code,signal]=await exited;assert.equal(code,0,'graceful process stop '+signal);}child=null;exited=null;}
 t.after(async()=>{try{if(browser)await browser.close();await stop();}finally{await rm(dir,{recursive:true,force:true});}});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{cwd:root,env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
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
  if(body){assert.deepEqual(r.request().postDataJSON(),body);assert.equal(j.revision,body.expectedRevision+1);assert.equal(j.details.shopId,100);}
  await ready();return j;
 }
 async function login(){
  await page.locator('#account-login input[name=ownerName]').fill('c178owner');
  await page.locator('#account-login input[name=password]').fill('c178-test-pw');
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
  assert.equal(await page.locator('#account-sweep-title').innerText(),'● 打掃');
  assert.equal(await page.locator('#account-sweep-preset-label').textContent(),'●指定時間：');
  assert.equal(await page.locator('#account-sweep-custom-label').textContent(),'或者是 ');
  assert.equal(await form.locator('button[type=submit]').textContent(),'進行清掃');
  assert.equal(await form.isVisible(),j.sweep.canSweep);
  assert.deepEqual(await form.locator('select[name="preset"] option').evaluateAll(xs=>xs.map(x=>[x.value,x.textContent])),[['0','請選擇'],...j.sweep.options.map(x=>[String(x.hours),x.label])]);
  const advice=await page.locator('#account-sweep-advice').innerText();assert.ok(advice.startsWith('清潔人員：'));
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
  await page.locator('#account-register input[name=ownerName]').fill('c178owner');
  await page.locator('#account-register input[name=shopName]').fill('C178 sweep shop');
  await page.locator('#account-register select[name=icon]').selectOption('25');
  await page.locator('#account-register input[name=password]').fill('c178-test-pw');
  await page.locator('#account-register input[name=confirmation]').fill('c178-test-pw');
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
  stage='native custom input rejection and source time cap';
  const form=page.locator('#account-sweep'),typed=form.locator('input[name="hours"]'),button=form.getByRole('button',{name:'進行清掃',exact:true});
  const beforeInvalid=await hashes(dir),beforePosts=posts.length;
  await form.locator('select[name="preset"]').selectOption('1');
  for(const bad of ['0','1.5']){
   await typed.fill(bad);await act(button);
   await page.waitForFunction(()=>document.getElementById('account-notice').textContent.includes('請指定正整數掃除時數'));
   assert.equal(await status(),state.revision);assert.equal(posts.length,beforePosts);assert.deepEqual(await hashes(dir),beforeInvalid);
  }
  const available=state.sweep.availableHours;
  assert.equal(available,Math.trunc(Math.min(state.ownerClock.remainingSeconds,72*3600)/3600));
  assert.ok(available>1&&available<99);
  await typed.fill('99');await page.screenshot({path:join(visual,'dirty-custom-99.png')});
  const swept=await submit(button,'sweep',{expectedRevision:state.revision,requestedHours:99});
  assert.deepEqual(swept.details,{shopId:100,effectiveHours:available,garbageRemoved:10000,timeSpentSeconds:1320});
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
  await submit(page.locator('#account-logout'),'logout');await page.locator('#account-guest').waitFor({state:'visible'});
  assert.equal(await page.locator('#account-sweep-art img').count(),0);
  assert.deepEqual(posts,['register','login','discard','sweep','login','logout'].map(x=>'/api/account/'+x));
  assert.deepEqual(pageErrors,[]);assert.deepEqual(assetErrors,[]);
  console.log('C178_SWEEP '+JSON.stringify({phases,requestedHours:99,availableHours:available,invalidCustomInputs:2,actualReceipt:swept.details,dualGeneration:true,processRestart:true,uiPosts:posts.length,formalMasterAccount:false,formalPlayerAcceptance:false}));
 }catch(e){console.error('C178 stage='+stage);throw e;}
});
