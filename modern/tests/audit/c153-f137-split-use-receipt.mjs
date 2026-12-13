import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

const root=resolve(process.env.C153_TARGET);
const visual=resolve(process.env.C153_VISUAL);
const pins={
 'modern/local-ui/account-entry.html':'97b94afeee236adba06dab01cb91b0433fea31be',
 'modern/local-ui/account-entry.js':'27c2d4c2e7f8de4f8a0148192b2738e113f2355f',
 'modern/local-ui/account-entry-client.js':'bc5769105a8165c0cbef9a19324d98a0d975a930',
 'modern/local-ui/style.css':'d00024b9228af99276060777d5f3043b40543bea',
 'modern/local-ui/assets/manifest.json':'f9625a37815a117b5065350f4e32459d21a6d25a',
 'modern/scripts/dev-local-account.mjs':'fe0d5c7e4cf3bde8dbe38338c3927089d31741f6',
 'modern/src/r4-account-http.mjs':'3aecd6b8fa677456e33f4050a2fb555c52c37f88',
 'modern/src/r4-account-world-publisher.mjs':'a23ccd616073616621c30d15667bd435eeb04391',
 'custom/inc-item-data.cgi':'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',
 'modern/src/r4-account-use-result.mjs':'c2e62fbb55682c6d4e659ad32c214a454f996ff2'
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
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
test('C153 F137 independent split warehouse USE navigation, exact committed result and restart',{timeout:240000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c153-player-'));
 await mkdir(visual,{recursive:true});
 let child,exited,browser,origin,page,context,mobile=true,stage='boot';
 const posts=[],pageErrors=[],assetErrors=[];
 async function stop(){if(child?.connected)child.disconnect();if(exited)await exited;child=null;exited=null;}
 t.after(async()=>{if(browser)await browser.close();await stop();await rm(dir,{recursive:true,force:true});});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{cwd:root,env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0',AKIMONO_REVIEWED_USE_RESULT:'1'},stdio:['ignore','pipe','pipe','ipc']});
  exited=once(child,'exit');child.stderr.resume();
  let out='',timer;
  try{return await Promise.race([new Promise((resolve,reject)=>{
   child.stdout.on('data',b=>{out+=b;const m=out.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
   exited.then(([code])=>reject(Error('candidate exited '+code)),reject);
  }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}
  finally{clearTimeout(timer);}
 }
 const act=async locator=>{assert.equal(await locator.count(),1);await locator.waitFor({state:'visible'});assert.ok(await locator.isEnabled());await (mobile?locator.tap():locator.click());};
 const ready=()=>page.waitForFunction(()=>!document.getElementById('account-refresh').disabled);
 async function open(){
  page=await context.newPage();
  page.on('pageerror',e=>pageErrors.push(e.message));
  page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
  page.on('response',r=>{if(new URL(r.url()).pathname.startsWith('/assets/')&&r.status()>=400)assetErrors.push(r.status());});
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.locator('#account-guest').waitFor({state:'visible'});await ready();
 }
 async function shot(name){await page.screenshot({path:join(visual,name+'.png')});}
 async function submit(button,endpoint,body){
  const pending=page.waitForResponse(r=>r.url()===origin+'/api/account/'+endpoint&&r.request().method()==='POST');
  await act(button);const r=await pending;const j=await r.json();
  assert.equal(r.status(),200,stage+' '+j.code);assert.equal(j.ok,true);
  if(body){assert.deepEqual(r.request().postDataJSON(),body);assert.equal(j.revision,body.expectedRevision+1);assert.equal(j.details.shopId,100);}
  await ready();return j;
 }
 async function nav(group,target){
  await act(page.locator('[data-account-group="'+group+'"]'));
  await act(page.locator('[data-account-owner-target="'+target+'"]'));
 }
 const read=async()=>{
  const r=await page.request.get(origin+'/api/account/commerce');
  assert.equal(r.status(),200);const j=await r.json();assert.equal(j.shop.id,100);
  assert.equal(await page.locator('#account-status-shop').innerText(),j.shop.shopName);
  assert.equal(await page.locator('#account-status-money').innerText(),j.shop.money.toLocaleString('zh-TW')+' G');
  assert.equal(await page.locator('#account-status-time').innerText(),j.ownerClock.label);
  return j;
 };
 const itemRow=name=>page.locator('#account-warehouse-rows tr').filter({has:page.getByText(name,{exact:true})});
 const useRow=o=>page.locator('#account-use-rows .postal-field').filter({has:page.getByText(o.itemName+'：'+o.useName+'　持有 '+o.owned+'　費用 '+o.moneyPerUse+' G／次　時間 '+o.timePerUseSeconds+' 秒／次',{exact:true})});
 const stock=(j,id)=>j.warehouse.rows.find(r=>r.itemId===id)?.count??0;
 const slots=async()=>{
  const rs=await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(dir,n),'utf8'))));
  const e=rs.sort((a,b)=>b.generation-a.generation)[0];assert.equal(e.format,'akimono.local-world-save.v2');
  return {generation:e.generation,world:JSON.parse(e.world)};
 };
 const phases=[];
 async function record(label,j){const s=await slots();assert.equal(s.world.revision,j.revision);assert.equal(s.world.shops[0].money,j.shop.money);phases.push({label,revision:j.revision,generation:s.generation,cash:j.shop.money,remaining:j.ownerClock.remainingSeconds,map:stock(j,9),gift:stock(j,79),shelves:j.shop.showcaseCount});}
 async function login(){
  await page.locator('#account-login input[name=ownerName]').fill('c153owner');
  await page.locator('#account-login input[name=password]').fill('c153-test-pw');
  return submit(page.locator('#account-login button[type=submit]'),'login');
 }
 const useProof=[];
 async function checkUsePage(){
  assert.equal(await page.locator('[data-account-page="use"]').isVisible(),true);
  assert.equal(await page.locator('#account-use').isVisible(),true);
  assert.equal(await page.locator('[data-account-page="stock"]').isVisible(),false);
  assert.equal(await page.locator('#account-warehouse').isVisible(),false);
  assert.equal(await page.locator('[data-account-page="shop"]').isVisible(),false);
 }
 async function use(j,id,useId,endpoint){
  const beforeNav=await inventory(dir),n=posts.length;
  await nav('self','account-warehouse');
  assert.equal(await page.locator('#account-warehouse').isVisible(),true);
  assert.equal(await page.locator('[data-account-page="use"]').isVisible(),false);
  await act(page.locator('#account-use-open'));await checkUsePage();
  await shot('use-'+id+'-mobile-entry');
  await act(page.locator('#account-use-back'));
  assert.equal(await page.locator('#account-warehouse').isVisible(),true);
  assert.equal(await page.locator('[data-account-page="use"]').isVisible(),false);
  await nav('self','account-use');await checkUsePage();
  // Same-owner refresh preserves the independent page, but cannot mutate saves.
  await act(page.locator('#account-refresh'));await ready();await checkUsePage();
  assert.equal((await read()).revision,j.revision);
  assert.equal(posts.length,n);assert.deepEqual(await inventory(dir),beforeNav);
  const o=j.useOffers.find(o=>o.itemId===id&&o.useId===useId);
  assert.ok(o?.canUse&&o.maxUseCount>=1);
  const row=useRow(o);assert.equal(await row.count(),1);
  if(!o.singleUseOnly)await row.locator('input[aria-label="自訂數量"]').fill('1');
  const result=await submit(row.getByRole('button',{name:'使用',exact:true}),endpoint,{expectedRevision:j.revision,itemId:id,useId,requestedCount:1});
  await checkUsePage();
  const d=result.details,v=d.useResult;
  assert.equal(d.useResultStatus,'available','explicit reviewed USE presenter');
  assert.ok(v&&v.performed&&v.itemId===id&&v.useId===useId&&v.shopId===100);
  assert.equal(v.revision,result.revision);
  const panel=page.locator('#account-use-result');
  assert.equal(await panel.isVisible(),true);
  assert.equal(await panel.locator('h3').textContent(),'● '+v.title);
  assert.equal(await panel.locator('small').textContent(),'本次已提交版本：'+v.revision);
  assert.deepEqual(await panel.locator('p').allTextContents(),v.lines.map(line=>line.text));
  const after=await read(),saved=await slots();
  assert.equal(after.revision,result.revision);assert.equal(saved.world.revision,result.revision);
  assert.equal(posts.length,n+1);
  await shot('use-'+id+'-mobile-committed-result');
  console.log('C153_USE '+JSON.stringify({id,useId,revision:result.revision,generation:saved.generation,receiptStatus:d.useResultStatus,title:v.title,lines:v.lines,remaining:after.ownerClock.remainingSeconds,cash:after.shop.money}));
  const afterSave=await inventory(dir);
  await act(page.locator('#account-refresh'));await ready();await checkUsePage();
  assert.equal(await panel.isVisible(),false);assert.equal(await panel.evaluate(el=>el.childElementCount),0);
  assert.equal((await read()).revision,result.revision);
  assert.equal(posts.length,n+1);assert.deepEqual(await inventory(dir),afterSave);
  useProof.push({itemId:id,useId,revision:result.revision,generation:saved.generation,receiptMatches:true,readOnlyNav:true,refreshCleared:true});
  return result;
 }
 try{
  origin=await boot();browser=await chromium.launch({headless:true});
  context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await open();
  assert.equal(await page.evaluate(()=>navigator.maxTouchPoints>0),true);assert.deepEqual(page.viewportSize(),{width:390,height:844});
  await shot('01-mobile-guest');
  stage='mobile registration';
  await page.locator('#account-register input[name=ownerName]').fill('c153owner');
  await page.locator('#account-register input[name=shopName]').fill('C153 mobile shop');
  await page.locator('#account-register select[name=icon]').selectOption('3');
  await page.locator('#account-register input[name=password]').fill('c153-test-pw');
  await page.locator('#account-register input[name=confirmation]').fill('c153-test-pw');
  assert.equal((await submit(page.locator('#account-register button[type=submit]'),'register')).revision,2);
  stage='mobile login';assert.equal((await login()).revision,3);
  await page.locator('#account-owner').waitFor({state:'visible'});await page.locator('#account-shop-art').waitFor({state:'visible'});
  let state=await read();assert.equal(stock(state,79),5);assert.equal(state.shop.money,100000);await record('login',state);
  await shot('02-mobile-owner');
  stage='warehouse hotspot';await act(page.locator('#account-scene-stock'));
  assert.ok(await page.locator('#account-warehouse').isVisible());assert.equal(await page.locator('#account-shop-scene').isVisible(),false);
  const giftDetail=itemRow('禮物卷').locator('details');
  await act(giftDetail.locator('summary'));assert.equal(await giftDetail.getAttribute('open'),'');
  assert.equal(await giftDetail.locator('.account-item-source-description').textContent(),'說明：得到你想要的！');
  await shot('03-mobile-warehouse');
  stage='legal gift map';await use(state,79,0,'gift');state=await read();assert.equal(stock(state,9),1);assert.equal(stock(state,79),3);await record('gift',state);
  stage='legal discard';await nav('self','account-warehouse');
  const map=itemRow('到附近礦山的地圖');assert.equal(await map.getByRole('button',{name:'陳列',exact:true}).count(),0);
  await map.locator('input[aria-label="自訂數量"]').fill('1');
  await submit(map.getByRole('button',{name:'丟棄',exact:true}),'discard',{expectedRevision:state.revision,itemId:9,count:1});
  state=await read();assert.equal(stock(state,9),0);await record('discard',state);
  stage='actual mobile market purchase';await nav('trade','account-market');
  const offer=state.marketOffers.find(x=>x.itemId===9);assert.ok(offer?.canBuy&&offer.price>0&&offer.marketStock>0);
  const row=page.locator('#account-market-rows .postal-field').filter({has:page.getByText(offer.name+'　@'+offer.price+' G　剩餘 '+offer.marketStock+'　持有 '+offer.owned,{exact:true})});
  await row.locator('input[aria-label="自訂數量"]').fill('1');await shot('04-mobile-market');
  const command={expectedRevision:state.revision,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price};
  const cash=state.shop.money,result=await submit(row.getByRole('button',{name:'進貨',exact:true}),'buy',command);
  assert.equal(result.details.totalPaid,offer.price);
  state=await read();assert.equal(state.shop.money,cash-offer.price);assert.equal(stock(state,9),1);await record('buy',state);
  stage='rejected stale and anonymous real HTTP';const beforeDenied=await inventory(dir);
  const stale=await page.request.post(origin+'/api/account/buy',{headers:{origin},data:command});
  assert.ok(stale.status()>=400&&stale.status()<500);assert.equal((await stale.json()).ok,false);
  const guest=await fetch(origin+'/api/account/buy',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({...command,expectedRevision:state.revision})});
  assert.ok(guest.status>=400&&guest.status<500);assert.equal((await guest.json()).ok,false);assert.deepEqual(await inventory(dir),beforeDenied);
  stage='legal mobile listing';await nav('self','account-warehouse');const gift=itemRow('禮物卷');
  await gift.locator('select[aria-label="展示架"]').selectOption('0');await gift.locator('select[aria-label="標準價格百分比"]').selectOption('100');
  await submit(gift.getByRole('button',{name:'陳列',exact:true}),'showcase',{expectedRevision:state.revision,shelf:0,itemId:79,per:100,priceOverride:0});
  state=await read();assert.equal(state.shop.showcase[0],79);await record('listed',state);
  await act(page.locator('#account-owner-home'));const scene=page.locator('#account-scene-items img[src="/assets/image/item-no-79.png"]');
  assert.equal(await scene.count(),1);await scene.evaluate(img=>img.decode());await shot('05-mobile-listed');
  stage='mobile legal shelf expansion';await use(state,63,1,'use');state=await read();assert.equal(state.shop.showcaseCount,2);assert.equal(state.shop.showcase[0],79);await record('expanded',state);
  await nav('self','account-shelves');assert.ok(await page.locator('#account-shelves').isVisible());assert.equal(await page.locator('#account-warehouse').isVisible(),false);await shot('06-mobile-shelves');
  const retained=(await context.cookies()).find(c=>c.name==='akimono_owner');assert.ok(retained?.httpOnly);
  const before=state,prior=await slots();await context.close();await stop();
  stage='desktop same-version restart';mobile=false;origin=await boot();
  context=await browser.newContext({viewport:{width:1280,height:900}});
  await context.addCookies([{...retained,domain:'127.0.0.1'}]);await open();
  assert.equal((await page.request.get(origin+'/api/account/commerce')).status(),401);
  assert.equal((await login()).revision,before.revision+1);await page.locator('#account-owner').waitFor({state:'visible'});
  state=await read();assert.deepEqual(state.shop,before.shop);assert.deepEqual(state.warehouse,before.warehouse);assert.deepEqual(state.showcase,before.showcase);
  const after=await slots();assert.equal(after.generation,prior.generation+1);await record('desktop-relogin',state);
  await shot('07-desktop-restart');await nav('self','account-shelves');await shot('08-desktop-shelves');
  stage='desktop independent USE after restart';
  const desktopSave=await inventory(dir),desktopPosts=posts.length;
  await nav('self','account-warehouse');await act(page.locator('#account-use-open'));await checkUsePage();
  assert.equal(await page.locator('#account-use-result').isVisible(),false);
  assert.equal(await page.locator('#account-use-result').evaluate(el=>el.childElementCount),0);
  await shot('09-desktop-use-after-restart');
  await act(page.locator('#account-use-back'));assert.equal(await page.locator('#account-warehouse').isVisible(),true);
  await nav('self','account-use');await checkUsePage();
  assert.equal(posts.length,desktopPosts);assert.deepEqual(await inventory(dir),desktopSave);
  stage='logout';await submit(page.locator('#account-logout'),'logout');await page.locator('#account-guest').waitFor({state:'visible'});
  assert.equal(await page.locator('#account-use').isVisible(),false);
  assert.equal(await page.locator('#account-use-result').evaluate(el=>el.childElementCount),0);
  assert.equal(await page.locator('#account-use-rows').evaluate(el=>el.childElementCount),0);
  assert.equal((await page.request.get(origin+'/api/account/commerce')).status(),401);
  assert.equal(await page.locator('#account-owner-header').isVisible(),false);assert.equal(await page.locator('#account-status-shop').textContent(),'');
  assert.deepEqual(posts,['register','login','gift','discard','buy','showcase','use','login','logout'].map(x=>'/api/account/'+x));
  assert.deepEqual(pageErrors,[]);assert.deepEqual(assetErrors,[]);
  console.log('C153_PLAYER '+JSON.stringify({phases,useProof,reviewedUsePresenter:true,defaultMode:false,actualTouch:true,desktopRestart:true,staleAndGuestAtomic:true,uiPosts:posts.length,formalPlayerAcceptance:false}));
 }catch(e){console.error('C153 stage='+stage);throw e;}
});
