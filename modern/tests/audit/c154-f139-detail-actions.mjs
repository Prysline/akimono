import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

const root=resolve(process.env.C154_TARGET);
const visual=resolve(process.env.C154_VISUAL);
const pins={
 'modern/local-ui/account-entry.html':'97b94afeee236adba06dab01cb91b0433fea31be',
 'modern/local-ui/account-entry.js':'38a20bc313f6614c600f6ba1a090c65248d84a11',
 'modern/local-ui/account-entry-client.js':'bc5769105a8165c0cbef9a19324d98a0d975a930',
 'modern/local-ui/style.css':'66cff05d4b2a89bf3c1e583e3508aef7a2d1417b',
 'modern/local-ui/assets/manifest.json':'f9625a37815a117b5065350f4e32459d21a6d25a',
 'modern/scripts/dev-local-account.mjs':'fe0d5c7e4cf3bde8dbe38338c3927089d31741f6',
 'modern/src/r4-account-http.mjs':'3aecd6b8fa677456e33f4050a2fb555c52c37f88',
 'modern/src/r4-account-world-publisher.mjs':'a23ccd616073616621c30d15667bd435eeb04391',
 'custom/inc-item-data.cgi':'7a18185e98b32aee82ca1ce30d6f3c395157dbcb'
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
test('C154 F139 independent full detail operations and exact linked rows preserve legal native economy',{timeout:240000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c154-player-'));
 await mkdir(visual,{recursive:true});
 let child,exited,browser,origin,page,context,mobile=true,stage='boot';
 const posts=[],pageErrors=[],assetErrors=[];
 async function stop(){if(child?.connected)child.disconnect();if(exited)await exited;child=null;exited=null;}
 t.after(async()=>{if(browser)await browser.close();await stop();await rm(dir,{recursive:true,force:true});});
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
  await page.locator('#account-login input[name=ownerName]').fill('c154owner');
  await page.locator('#account-login input[name=password]').fill('c154-test-pw');
  return submit(page.locator('#account-login button[type=submit]'),'login');
 }
 const detailsProof=[];
 async function detailFromWarehouse(name,id,j){
  await nav('self','account-warehouse');
  const row=itemRow(name),inline=row.locator('details');
  assert.equal(await inline.count(),1);
  if(!await inline.evaluate(el=>el.open))await act(inline.locator('summary'));
  const before=await inventory(dir),n=posts.length;
  const inlineFields=await inline.locator('p').allTextContents();
  await act(inline.getByRole('button',{name:'完整商品詳細',exact:true}));
  const pane=page.locator('#account-item-detail');
  assert.equal(await pane.isVisible(),true);
  assert.equal(await pane.getByRole('heading',{name,exact:true}).count(),1);
  assert.equal(await page.locator('[data-account-page="stock"]').isVisible(),false);
  assert.equal(await pane.locator('img').getAttribute('src'),'/assets/image/item-no-'+id+'.png');
  await pane.locator('img').evaluate(img=>img.decode());
  assert.deepEqual((await pane.locator('p').allTextContents()).slice(1,1+inlineFields.length),inlineFields);
  for(const selector of ['select[aria-label="數量選擇"]','select[aria-label="展示架"]','select[aria-label="標準價格百分比"]']){
   assert.deepEqual(await pane.locator(selector+' option').allTextContents(),await row.locator(selector+' option').allTextContents(),selector);
  }
  const bounds=await pane.evaluate(el=>({width:innerWidth,client:el.clientWidth,scroll:el.scrollWidth,left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right}));
  assert.ok(bounds.scroll<=bounds.client+1&&bounds.left>=-1&&bounds.right<=bounds.width+1,JSON.stringify(bounds));
  if(mobile)assert.equal(bounds.width,390);
  const links={};
  for(const [section,label,offers] of [['account-use','查看物品使用',j.useOffers],['account-market','查看市場商品',j.marketOffers?.filter(o=>o.marketStock>0)]]){
   const expected=offers?.some(o=>o.itemId===id)??false;
   assert.equal(await pane.getByRole('button',{name:label,exact:true}).count(),expected?1:0);
   links[section]=expected;
  }
  await shot((mobile?'mobile':'desktop')+'-item-'+id+'-detail-actions');
  assert.equal(posts.length,n);assert.deepEqual(await inventory(dir),before);
  detailsProof.push({id,name,revision:j.revision,viewport:bounds.width,bounds,links,readOnlyOpening:true});
  return {pane,row,before,n,links};
 }
 async function use(j,id,useId,endpoint){
  if(id===79){
   const d=await detailFromWarehouse('禮物卷',79,j);
   assert.equal(d.links['account-use'],true);
   await act(d.pane.getByRole('button',{name:'查看物品使用',exact:true}));
   assert.equal(await page.locator('#account-use').isVisible(),true);
   assert.equal(await d.pane.isVisible(),false);
   assert.equal(await d.pane.evaluate(el=>el.childElementCount),0);
   assert.equal(await page.locator('#account-use-rows [data-account-item-id="79"]').first().evaluate(el=>document.activeElement===el),true);
   assert.equal(posts.length,d.n);assert.deepEqual(await inventory(dir),d.before);
   await shot('mobile-item-79-use-linked');
  }else await nav('self','account-use');
  const o=j.useOffers.find(o=>o.itemId===id&&o.useId===useId);
  assert.ok(o?.canUse&&o.maxUseCount>=1);
  const row=useRow(o);assert.equal(await row.count(),1);
  if(!o.singleUseOnly)await row.locator('input[aria-label="自訂數量"]').fill('1');
  return submit(row.getByRole('button',{name:'使用',exact:true}),endpoint,{expectedRevision:j.revision,itemId:id,useId,requestedCount:1});
 }
 try{
  origin=await boot();browser=await chromium.launch({headless:true});
  context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await open();
  assert.equal(await page.evaluate(()=>navigator.maxTouchPoints>0),true);assert.deepEqual(page.viewportSize(),{width:390,height:844});
  await shot('01-mobile-guest');
  stage='mobile registration';
  await page.locator('#account-register input[name=ownerName]').fill('c154owner');
  await page.locator('#account-register input[name=shopName]').fill('C154 mobile shop');
  await page.locator('#account-register select[name=icon]').selectOption('3');
  await page.locator('#account-register input[name=password]').fill('c154-test-pw');
  await page.locator('#account-register input[name=confirmation]').fill('c154-test-pw');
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
  stage='legal detail discard and exact market link';
  let d=await detailFromWarehouse('到附近礦山的地圖',9,state);
  assert.equal(await d.row.getByRole('button',{name:'陳列',exact:true}).count(),0);
  assert.equal(await d.pane.getByRole('button',{name:'陳列',exact:true}).count(),0);
  assert.equal(await d.pane.getByRole('button',{name:'丟棄',exact:true}).count(),1);
  if(d.links['account-market']){
   await act(d.pane.getByRole('button',{name:'查看市場商品',exact:true}));
   assert.equal(await page.locator('#account-market').isVisible(),true);
   assert.equal(await d.pane.evaluate(el=>el.childElementCount),0);
   assert.equal(await page.locator('#account-market-rows [data-account-item-id="9"]').first().evaluate(el=>document.activeElement===el),true);
   assert.equal(posts.length,d.n);assert.deepEqual(await inventory(dir),d.before);
   await shot('mobile-item-9-market-linked');
   d=await detailFromWarehouse('到附近礦山的地圖',9,state);
  }
  await d.pane.locator('input[aria-label="自訂數量"]').fill('1');
  const discarded=await submit(d.pane.getByRole('button',{name:'丟棄',exact:true}),'discard',{expectedRevision:state.revision,itemId:9,count:1});
  assert.equal(discarded.details.stockAfter,0);assert.equal(discarded.details.discardedCount,1);
  assert.equal(await d.pane.isVisible(),false);assert.equal(await d.pane.evaluate(el=>el.childElementCount),0);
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
  stage='legal mobile listing through detail';
  const listing=await detailFromWarehouse('禮物卷',79,state),gift=listing.pane;
  assert.equal(await gift.getByRole('button',{name:'陳列',exact:true}).count(),1);
  await gift.locator('select[aria-label="展示架"]').selectOption('0');await gift.locator('select[aria-label="標準價格百分比"]').selectOption('100');
  const listed=await submit(gift.getByRole('button',{name:'陳列',exact:true}),'showcase',{expectedRevision:state.revision,shelf:0,itemId:79,per:100,priceOverride:0});
  assert.equal(listed.details.displayedItemId,79);assert.equal(listed.details.shelf,0);
  assert.equal(await gift.isVisible(),false);assert.equal(await gift.evaluate(el=>el.childElementCount),0);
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
  stage='desktop detail after real restart';
  const desktop=await detailFromWarehouse('禮物卷',79,state);
  assert.equal(await desktop.pane.getByRole('button',{name:'陳列',exact:true}).count(),1);
  await act(desktop.pane.getByRole('button',{name:'返回倉庫',exact:true}));
  assert.equal(await desktop.pane.evaluate(el=>el.childElementCount),0);
  assert.equal(await page.locator('#account-warehouse').isVisible(),true);
  assert.equal(posts.length,desktop.n);assert.deepEqual(await inventory(dir),desktop.before);
  await detailFromWarehouse('禮物卷',79,state);
  stage='logout';await submit(page.locator('#account-logout'),'logout');
  assert.equal(await desktop.pane.isVisible(),false);assert.equal(await desktop.pane.evaluate(el=>el.childElementCount),0);await page.locator('#account-guest').waitFor({state:'visible'});
  assert.equal((await page.request.get(origin+'/api/account/commerce')).status(),401);
  assert.equal(await page.locator('#account-owner-header').isVisible(),false);assert.equal(await page.locator('#account-status-shop').textContent(),'');
  assert.deepEqual(posts,['register','login','gift','discard','buy','showcase','use','login','logout'].map(x=>'/api/account/'+x));
  assert.deepEqual(pageErrors,[]);assert.deepEqual(assetErrors,[]);
  console.log('C154_PLAYER '+JSON.stringify({phases,detailsProof,detailDiscard:true,detailShowcase:true,actualTouch:true,desktopRestart:true,staleAndGuestAtomic:true,uiPosts:posts.length,formalPlayerAcceptance:false}));
 }catch(e){console.error('C154 stage='+stage);throw e;}
});
