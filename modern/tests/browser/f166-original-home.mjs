// Focused exact native home evidence. Actual fresh disk and HTTP; no route mocks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';

test('F166 original home visual contract, real navigation and fail-closed login', {timeout:180000},async t=>{
 const directory=await mkdtemp(join(tmpdir(),'f166-home-'));
 const output=process.env.F166_VISUAL_DIR;if(!output)throw Error('F166_VISUAL_DIR required');
 await mkdir(output,{recursive:true});
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
 const child=fork(resolve('modern/scripts/dev-local-account.mjs'),[],{env:{...env,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 const exited=once(child,'exit');let browser;
 t.after(async()=>{try{await browser?.close();if(child.connected)child.disconnect();await exited;}finally{await rm(directory,{recursive:true,force:true});}});
 let stdout='',stderr='',timer;
 child.stderr.on('data',b=>stderr+=b);
 const origin=await Promise.race([new Promise((ok,bad)=>{child.stdout.on('data',b=>{stdout+=b;const m=stdout.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)ok(m[1]);});exited.then(([code])=>bad(Error('account exited '+code+' '+stderr)));}),new Promise((_,bad)=>{timer=setTimeout(()=>bad(Error('boot timeout')),30000);})]).finally(()=>clearTimeout(timer));
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1280,height:900}});
 const errors=[],assets=[],posts=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(new URL(r.url()).pathname.startsWith('/assets/')&&r.status()>=400)assets.push(r.url());});page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
 const status=async()=> (await(await fetch(origin+'/api/account/status')).json()).revision;
 const idle=()=>page.waitForFunction(()=>document.body.dataset.accountNative==='1'&&!document.getElementById('account-refresh').disabled);
 const home=page.locator('#account-guest-home-top-panel');
 async function capture(name){
  for(const [device,width,height] of [['desktop',1280,900],['mobile',390,844]]){
   await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' '+device+' page overflow');
   await page.locator('img:visible').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
   await page.screenshot({path:join(output,name+'-'+device+'.png'),fullPage:true});
  }
  await page.setViewportSize({width:1280,height:900});
 }
 async function homepage(expected){
  await idle();await home.locator('table').waitFor();
  assert.equal(await status(),expected);assert.equal(await page.locator('#account-refresh').isVisible(),false);assert.equal(await page.locator('#account-error-heading').isVisible(),false);
  for(const id of ['account-guest-street-lists-open','account-guest-survey-open','account-guest-news-open','account-guest-lord-open','account-library-open','account-public-market-open'])assert.equal(await page.locator('#'+id).isVisible(),false,id);
  const wire=await(await fetch(origin+'/api/account/news-top/public')).json();assert.equal(wire.revision,expected);
  assert.equal(await home.locator('tr').count(),wire.ranking.rows.length+1);
  assert.equal(await home.getByRole('heading',{name:wire.ranking.title,exact:true}).count(),1);
  assert.ok(await home.locator('.account-home-ranking-title').evaluate(el=>el.getBoundingClientRect().bottom<=el.parentElement.querySelector('table').getBoundingClientRect().top));
  assert.equal(await page.locator('#account-login button[type=submit]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(77, 91, 66)');
  assert.equal(await page.locator('#account-login input[name=ownerName]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(240, 234, 223)');
 }
 async function post(form,endpoint,http){const p=page.waitForResponse(r=>r.url()===origin+'/api/account/'+endpoint&&r.request().method()==='POST');await page.locator(form+' button[type=submit]').click();const res=await p;assert.equal(res.status(),http);const body=await res.json();await idle();return body;}
 await page.goto(origin,{waitUntil:'domcontentloaded'});await page.locator('#account-login').waitFor();await homepage(1);
 assert.equal(await page.locator('#account-notice').isVisible(),false);await capture('home-empty');
 await home.getByRole('button',{name:'詳細',exact:true}).click();await page.locator('#account-guest-news-panel table').waitFor();assert.equal(await page.locator('#account-guest-home').isVisible(),false);await capture('ranking');
 await page.locator('#account-guest-directory-open').click();await page.locator('#account-guest-market-open').click();await page.locator('#account-public-market-panel table').waitFor({state:'attached'});assert.equal(await page.locator('#account-public-market-panel form').count(),0);
 await page.locator('#account-guest-directory-open').click();await page.locator('#account-guest-street-lists-open').click();await page.locator('#account-guest-street-lists-panel h3').waitFor();assert.equal(await status(),1);
 await page.locator('#account-guest-heading [data-guest-shortcut="account-library-open"]').click();await page.locator('#account-library-panel .account-library-index').waitFor();assert.equal(await page.locator('#account-guest-home').isVisible(),false);await capture('library');
 assert.equal(posts.length,0);
 // F188 staff credits are reachable in the real account UI with no game mutation.
 async function staffPage(actor,expected){
  const before=posts.length,staff=page.locator('#account-staff-panel');
  await page.locator('#account-staff-open').click();await staff.waitFor({state:'visible'});
  assert.equal(await staff.locator('h3').innerText(),'●開發工作人員名單');
  assert.deepEqual(await staff.locator('dt').allTextContents(),["開發、著作權","原作","ロゴ・ジョブイラスト","圖示（追加）","地圖、角色設定","音樂","背景素材","タイトル画像"]);
  assert.deepEqual(await staff.locator('a').evaluateAll(xs=>xs.map(a=>[a.getAttribute('href'),a.target,a.rel,a.referrerPolicy])),[["http://akimono.org/","_blank","noopener noreferrer","no-referrer"],["http://mutoys.com/","_blank","noopener noreferrer","no-referrer"],["http://www2.holon.dyndns.org/~musou/","_blank","noopener noreferrer","no-referrer"],["http://www.mogunet.net/~fsm/","_blank","noopener noreferrer","no-referrer"],["http://www.tam-music.com/","_blank","noopener noreferrer","no-referrer"],["http://moe.que.jp/mariko/free/","_blank","noopener noreferrer","no-referrer"],["http://dragon.xrea.jp/","_blank","noopener noreferrer","no-referrer"]]);
  assert.equal(await staff.locator('form,input,iframe,script').count(),0);
  assert.equal(await staff.locator('#account-staff-guide').evaluate(async i=>{await i.decode();return i.naturalWidth;}),48);
  assert.equal(await page.locator(actor==='guest'?'#account-guest-home':'[data-account-page=shop]').isVisible(),false);
  await capture('staff-'+actor);
  await staff.locator('#account-staff-back').click();assert.equal(await staff.isVisible(),false);
  assert.equal(await page.locator(actor==='guest'?'#account-guest-home':'[data-account-page=shop]').isVisible(),true);
  assert.equal(await status(),expected);assert.equal(posts.length,before);
 }
 await staffPage('guest',1);
 await page.locator('#account-register-open').click();await capture('registration');
 // F187 exact ZIP raster order and read-only gallery.
 const gallery=page.locator('#account-icon-list'),trigger=page.locator('#account-icons'),iconSelect=page.locator('#account-register select[name=icon]');
 await iconSelect.selectOption('3');const galleryBefore=await status(),galleryPosts=posts.length;
 await trigger.click();assert.equal(await trigger.getAttribute('aria-expanded'),'true');
 await gallery.waitFor({state:'visible'});assert.equal(await gallery.locator('h4').innerText(),'●頭像一覽');
 const expectedPortraitHashes=["6eb268f69b48ee48a4af97d3bace82ccc18bd4f8389a5d46cb5f6a1452226aad","5c9e28458c8842459f77bf2889a7f9753d370d908eadd99df212946275424704","8d61c568e5282bd1525c00b0dd130feafe911413216b00a439792b46d899a2ec","80e14723e7b7edb72f543566512c429613659e8b86cbccb6669e34ca563b9463","740dbcbdc387d4a14ac4a0ded17c8b799d64a7a03362ef3abcd361ab91fe6a54","692358b3ba8859fc36b24877192097fe8f0a1230f4d4f5b75ee30ea1e3c6079b","e43adab16b5853cdd085b2493f0d37db13953da79fc1746480659e7d238afe7a","49af7bedbe2b1e32abe9e23a8c81a19b6402e57d6c252f8ef2cab50f79d1e7cd","0c8061e1c2998faf7d87591e079f179730499b961ed61a636444e0fa20337536","ee29b2ebb70efba57b4c02add096d447fbbba62f60cf835867af7b09cb67ec87","e2074c8e0a3d854af3d56b4a689507a492916602952114cf9701b85c2b1e3990","cbfd6b03e8c45eaa9e3f7f34c50b5cb1875e8149d8aa563ad7202216ec339e1c","f4dc4b5d725445baedd535222b7ed78edb335e3be3dd750e21f15ead18d0c9c7","088aba44885dccfaacdba8141f017463f84c9ae7dd284440cfbce5ed34fe1650","0753712e1c9fb46aafe5a8dbb81ed3840bf8dc3b37ef2b2090063500654a7bc1","7ea14b096e93b8eac6d7534172f54513ff040ab0a813b1751d4b59270d6935ac","090bcd12189822419894b03cada96b93abf8d07e67ec60e0f1d54a4670b18974","1571362e4518cdad9a9719f436014f4659e24c5757ef6bfb52ffc4c556ae8c39","aed7c941863135d13cc054b9e7c476d2126a32e080408489ac9c8499da312e7f","e327773266c57d1436a5c42806a15a4062e4016b4781ea1f6ebcb8bdb19e085d","f21217e8d9d28bccf0839b4295e1bed7a3a15c8a1b56e965c7b9c691821c2128","7d240736c9828642ef43745733cb89c723e57c458730f7fb73e05b13a3106e28","62376ef4bc8cc5f5ecb90c4102fa82142e996511eb66c4ea547d207eaf2c2695","2155880ca29586cb4c1cb0107e5abc6eb07845f48eee524b037b94e018638bc2","9cd8cb29f88da7e63cce46fdc08448e51d894322f4ad2d832c8bb64da2fa7fbd"];
 const cells=gallery.locator('[data-icon-id]');
 assert.deepEqual(await cells.evaluateAll(xs=>xs.map(x=>[x.dataset.iconId,x.querySelector('span').textContent,x.querySelector('img').getAttribute('src')])),Array.from({length:25},(_,i)=>[String(i+1),String(i+1),'/assets/image/kao/kao'+(i+1)+'.png']));
 for(let i=1;i<=25;i++){const response=await page.request.get(origin+'/assets/image/kao/kao'+i+'.png');assert.equal(response.status(),200);assert.equal(createHash('sha256').update(await response.body()).digest('hex'),expectedPortraitHashes[i-1]);}
 for(const width of [1280,390]){
  await page.setViewportSize({width,height:900});
  const rects=await cells.evaluateAll(xs=>xs.map(x=>({top:Math.round(x.getBoundingClientRect().top),left:x.getBoundingClientRect().left,right:x.getBoundingClientRect().right})));
  assert.equal(new Set(rects.map(x=>x.top)).size,5);assert.ok(rects.every(x=>x.left>=0&&x.right<=width+1));
  for(let i=0;i<25;i+=5)assert.ok(rects.slice(i,i+5).every(x=>x.top===rects[i].top));
  assert.ok(await gallery.locator('img').evaluateAll(async xs=>{await Promise.all(xs.map(x=>x.decode()));return xs.every(x=>x.naturalWidth===48&&x.naturalHeight===48);}));
 }
 await capture('registration-icon-gallery');
 await page.locator('#account-icon-close').click();assert.equal(await gallery.isVisible(),false);assert.equal(await trigger.getAttribute('aria-expanded'),'false');assert.equal(await trigger.evaluate(x=>x===document.activeElement),true);
 await trigger.click();await page.locator('#account-icon-title').press('Escape');assert.equal(await gallery.isVisible(),false);assert.equal(await trigger.getAttribute('aria-expanded'),'false');
 await trigger.click();await page.locator('#account-register-back').click();assert.equal(await gallery.isVisible(),false);
 await page.locator('#account-register-open').click();assert.equal(await gallery.isVisible(),false);assert.equal(await trigger.getAttribute('aria-expanded'),'false');
 assert.equal(await iconSelect.inputValue(),'3');assert.equal(await status(),galleryBefore);assert.equal(posts.length,galleryPosts);
 console.log('F187_ICON_GALLERY '+JSON.stringify({exactRasterCount:25,sourceOrder:true,desktopMobile:true,readOnly:true,noPost:true,selectionPreserved:true,closeFocus:true,formalPlayerAcceptance:false}));
 await page.locator('#account-register input[name=ownerName]').fill('f166owner');
 await page.locator('#account-register input[name=shopName]').fill('f166 source shop');
 await page.locator('#account-register select[name=icon]').selectOption('3');
 await page.locator('#account-register input[name=password]').fill('f166old');
 await page.locator('#account-register input[name=confirmation]').fill('f166old');
 assert.equal((await post('#account-register','register',200)).revision,2);
 await homepage(2);assert.ok((await home.innerText()).includes('f166 source shop'));await capture('home-registered');
 async function login(pw,http){await page.locator('#account-login input[name=ownerName]').fill('f166owner');await page.locator('#account-login input[name=password]').fill(pw);return post('#account-login','login',http);}
 const denied=await login('wrong-f166',401);assert.equal(denied.code,'OWNER_LOGIN_DENIED');assert.equal(await status(),2);
 assert.equal(await page.locator('#account-refresh').isVisible(),true);assert.equal(await page.locator('#account-login').isVisible(),false);assert.equal(await page.locator('#account-login input[name=password]').inputValue(),'');
 const errorHeading=page.locator('#account-error-heading'),errorNotice=page.locator('#account-notice');assert.equal(await errorHeading.isVisible(),true);assert.equal(await errorHeading.innerText(),'●錯誤報告');assert.ok((await errorNotice.innerText()).includes('登入遭伺服器拒絕'));assert.equal(await page.locator('#account-owner').isVisible(),false);
 assert.equal(await page.locator('#account-street-brand').isVisible(),false);assert.equal(await page.locator('#account-public-market-open').isVisible(),false);assert.equal(await errorHeading.evaluate(el=>getComputedStyle(el,'::before').content),'none');
 await capture('login-denied');
 await page.setViewportSize({width:390,height:844});assert.ok(await errorHeading.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}));assert.ok(await errorNotice.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&el.scrollWidth<=el.clientWidth+1;}));assert.equal(await page.locator('#account-refresh').isEnabled(),true);await page.setViewportSize({width:1280,height:900});
 const count=posts.length;await page.locator('#account-refresh').click();await homepage(2);assert.equal(posts.length,count);assert.equal(await errorHeading.isVisible(),false);console.log('F189_SOURCE_ERROR_UI '+JSON.stringify({confirmedDenial:true,recoveryExplicit:true,desktopMobile:true,noExtraPost:true,formalPlayerAcceptance:false}));
 assert.equal((await login('f166old',200)).revision,3);await page.locator('#account-owner').waitFor();
 const shelf=page.locator('#account-shop-shelf-host #account-shelves-rows');
 const ownerWire=await page.evaluate(async()=>await(await fetch('/api/account/commerce',{cache:'no-store'})).json());
 assert.equal(ownerWire.revision,3);assert.equal(await shelf.locator('tr').count(),ownerWire.shop.showcaseCount+1);
 assert.deepEqual(await shelf.locator('th').allTextContents(),['架No.','商品名','售價','標準價格','販售稅'+ownerWire.showcase.taxModeLabel,'庫存數量','本期銷售數','前期銷售數','操作']);
 assert.deepEqual(await shelf.locator('tr').nth(1).locator('td').allTextContents(),['架1','無','','','','','','','']);
 assert.equal(await shelf.locator('button').count(),0);assert.equal(await shelf.locator('> p').isVisible(),false);
 assert.equal(await page.locator('#account-scene-empty').isVisible(),false);
 assert.equal(await page.locator('#account-money').innerText(),ownerWire.shop.money.toLocaleString('zh-TW')+' G');
 assert.equal(await page.locator('#account-time').innerText(),ownerWire.ownerClock.label);
 assert.equal(await page.locator('#account-notice').isVisible(),false);
 assert.deepEqual(await page.locator('#account-menu button').allTextContents(),['【自店】','【交易】','【情報】','【設施】','【交流】']);
 await capture('owner-home');assert.equal(await status(),3);
 await staffPage('owner',3);
 console.log('F188_STAFF_UI '+JSON.stringify({guest:true,owner:true,sourceCreditRows:8,historicalLinks:7,noPost:true,desktopMobile:true,formalPlayerAcceptance:false}));
 for(const [group,label] of [['trade','交易'],['info','情報'],['facility','設施'],['social','交流'],['self','自店']]){
  const top=page.locator('[data-account-group="'+group+'"]');await top.click();
  assert.equal(await top.getAttribute('aria-expanded'),'true');
  assert.equal(await page.locator('#account-submenu-caption').innerText(),'標準街 > '+label+' >');
  assert.equal(await page.locator('[data-account-subgroup]:visible').count(),1);
  assert.equal(await page.locator('[data-account-subgroup="'+group+'"]').isVisible(),true);
  assert.equal(await page.locator('[data-account-page=shop]').isVisible(),true);
 }
 await page.locator('#account-submenu-close').click();
 assert.equal(await page.locator('[data-account-subgroup]:visible').count(),0);
 assert.equal(await page.locator('#account-submenu-close').isVisible(),false);
 assert.equal(await page.locator('[data-account-group="self"]').evaluate(el=>document.activeElement===el),true);
 assert.equal(await page.locator('#account-logout').isEnabled(),true);
 await capture('owner-menu-closed');
 await page.locator('[data-account-group="self"]').click();
 await page.locator('[data-account-owner-target="account-warehouse"]').click();
 assert.equal(await page.locator('[data-account-page=stock]').isVisible(),true);
 assert.equal(await page.locator('[data-account-page=shop]').isVisible(),false);
 const wh=page.locator('#account-warehouse-rows'),stock=ownerWire.warehouse;
 assert.equal(stock.blocked,false);
 const stored=stock.rows.filter(r=>r.storage),sale=stock.rows.filter(r=>!r.storage);
 assert.deepEqual(await wh.locator('h4').allTextContents(),stored.length?['● 保管倉庫','● 販賣倉庫']:['● 販賣倉庫']);
 const types=wh.locator('nav[aria-label="販售商品分類"] button');assert.equal(await types.count(),stock.types.length+1);assert.equal(await types.locator('img').count(),stock.types.length);
 assert.equal(await wh.locator('[aria-label="保管倉庫表格"] tr').count(),stored.length?stored.length+1:0);
 assert.equal(await wh.locator('[aria-label="販賣倉庫表格"] tr').count(),sale.length?sale.length+1:0);
 if(!sale.length)assert.equal(await wh.locator('.account-stock-empty').innerText(),'沒有庫存');
 await types.nth(1).click();assert.equal(await types.nth(1).getAttribute('aria-pressed'),'true');assert.equal(await types.nth(1).evaluate(el=>el===document.activeElement),true);
 await types.first().click();assert.equal(await types.first().getAttribute('aria-pressed'),'true');
 await capture('owner-stock');
 await page.locator('[data-account-owner-target="account-sweep-section"]').click();
 assert.equal(await page.locator('#account-sweep-title').innerText(),'● 打掃');
 assert.equal(await page.locator('#account-sweep').isVisible(),ownerWire.sweep.canSweep);
 assert.ok((await page.locator('#account-sweep-advice').innerText()).startsWith('清潔人員：'));
 assert.deepEqual(await page.locator('#account-sweep select option').evaluateAll(xs=>xs.map(x=>[x.value,x.textContent])),[['0','請選擇'],...ownerWire.sweep.options.map(x=>[String(x.hours),x.label])]);
 assert.equal(await page.locator('#account-sweep button[type=submit]').textContent(),'進行清掃');
 await capture('owner-sweep');
 await page.locator('#account-owner-home').click();
 assert.equal(await page.locator('[data-account-page=shop]').isVisible(),true);
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.locator('#account-menu button').evaluateAll(xs=>new Set(xs.map(x=>Math.round(x.getBoundingClientRect().top))).size),1);
 await page.setViewportSize({width:1280,height:900});
 assert.equal(await status(),3);
 assert.deepEqual(posts,['/api/account/register','/api/account/login','/api/account/login']);assert.deepEqual(errors,[]);assert.deepEqual(assets,[]);
 console.log('F166_NATIVE_HOME '+JSON.stringify({revision:3,posts,desktopMobile:true,sourcePalette:true,normalRefreshHidden:true,denialRecovery:true,formalPlayerAcceptance:false}));
 // F190: normal registered starter voucher, real source shelf command (no fixture inventory).
 const listing=await page.evaluate(async()=>{const r=await fetch('/api/account/showcase',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({expectedRevision:3,shelf:0,itemId:79,per:110,priceOverride:0})});return {status:r.status,body:await r.json()};});
 assert.equal(listing.status,200);assert.equal(listing.body.revision,4);assert.equal(listing.body.details.unitPrice,11000);
 await page.reload({waitUntil:'domcontentloaded'});await idle();
 const shelfLink=shelf.locator('.account-shelf-item-link');await shelfLink.waitFor();
 const listedWire=await page.evaluate(async()=>await(await fetch('/api/account/commerce',{cache:'no-store'})).json());
 assert.equal(listedWire.revision,4);assert.equal(listedWire.showcase.rows[0].itemId,79);assert.equal(listedWire.shop.prices[0],11000);
 assert.equal(listedWire.warehouse.rows.find(x=>x.itemId===79).count,5);
 assert.equal(await shelfLink.innerText(),'禮物卷');assert.equal(await shelfLink.locator('img').getAttribute('src'),'/assets/image/item-no-79.png');
 const row=shelf.locator('tr').nth(1);assert.equal(await row.locator('td').nth(2).innerText(),'11,000 G');assert.equal(await row.locator('td').nth(5).innerText(),'5枚');
 await capture('owner-listed-shelf');const listedPosts=posts.length;
 // F191: the same source row must fit without horizontal scrolling at narrow widths.
 async function compactShelfGeometry(host){
  const table=host.locator('.account-compact-shelf-table');
  for(const width of [320,390,640]){
   await page.setViewportSize({width,height:844});
   assert.equal(await table.locator('tr').first().isVisible(),false);
   const geometry=await table.locator('tr').nth(1).evaluate(tr=>({labels:[...tr.cells].slice(2,8).map(td=>getComputedStyle(td,'::before').content),inside:[...tr.cells].every(td=>{const r=td.getBoundingClientRect();return r.width>0&&r.left>=0&&r.right<=innerWidth+1&&td.scrollWidth<=td.clientWidth+1;}),action:tr.querySelector('td:last-child button').getBoundingClientRect().height}));
   assert.deepEqual(geometry.labels,['售價:','標準:','稅額:','庫存:','本售:','昨售:'].map(x=>'"'+x+' "'));assert.equal(geometry.inside,true);assert.ok(geometry.action>=44);
   assert.ok(await host.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  await page.setViewportSize({width:1280,height:900});assert.equal(await table.locator('tr').first().isVisible(),true);
 }
 await compactShelfGeometry(page.locator('#account-shop-shelf-host'));
 await shelfLink.click();await page.locator('#account-item-detail .account-item-title').waitFor();
 assert.equal(await page.locator('#account-item-detail .account-item-title').getAttribute('aria-label'),'禮物卷');
 await capture('owner-shelf-item-detail');
 await page.locator('#account-item-detail .account-item-back').first().click();assert.equal(await page.locator('[data-account-page=shop]').isVisible(),true);
 assert.equal(await shelfLink.evaluate(el=>el===document.activeElement),true);assert.equal(await status(),4);assert.equal(posts.length,listedPosts);
 // Standalone source shelf page shares the very same row and handlers.
 await page.locator('[data-account-group="self"]').click();await page.locator('[data-account-owner-target="account-shelves"]').click();
 const standalone=page.locator('#account-shelves-home'),standaloneLink=standalone.locator('.account-shelf-item-link');await standaloneLink.waitFor();
 await compactShelfGeometry(standalone);await capture('standalone-listed-shelf');
 await standaloneLink.click();const back=page.locator('#account-item-detail .account-item-back').last();assert.equal(await back.innerText(),'返回展示架');await back.click();assert.equal(await standalone.isVisible(),true);assert.equal(await standaloneLink.evaluate(el=>el===document.activeElement),true);
 assert.equal(await status(),4);assert.equal(posts.length,listedPosts);
 await page.locator('#account-owner-home').click();await page.setViewportSize({width:390,height:844});
 const removedResponse=page.waitForResponse(r=>r.url()===origin+'/api/account/showcase'&&r.request().method()==='POST');
 await row.getByRole('button',{name:'停止陳列',exact:true}).click();const removed=await removedResponse;assert.equal(removed.status(),200);assert.equal((await removed.json()).revision,5);await idle();
 await shelfLink.waitFor({state:'detached'});assert.equal(await status(),5);assert.deepEqual(posts.slice(3),['/api/account/showcase','/api/account/showcase']);assert.deepEqual(errors,[]);assert.deepEqual(assets,[]);
 console.log('F190_SHELF_DETAIL '+JSON.stringify({actualListing:true,actualRemoval:true,sourceStock:5,sourcePrice:11000,readOnlyDetail:true,returnFocus:true,desktopMobile:true,formalPlayerAcceptance:false}));
 console.log('F191_COMPACT_MOBILE_SHELF '+JSON.stringify({widths:[320,390,640],allSourceCellsVisible:true,sourceLabels:true,standaloneReturnFocus:true,mobileActualRemove:true,noExtraReadPost:true,formalPlayerAcceptance:false}));
 // F194: retain the earlier regression, then re-list and legally exhaust vouchers.
 const relist=await page.evaluate(async()=>{const r=await fetch('/api/account/showcase',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({expectedRevision:5,shelf:0,itemId:79,per:110,priceOverride:0})});return {status:r.status,body:await r.json()};});
 assert.equal(relist.status,200);assert.equal(relist.body.revision,6);await page.reload({waitUntil:'domcontentloaded'});await idle();
 const beforeGift=await page.evaluate(async()=>await(await fetch('/api/account/commerce',{cache:'no-store'})).json());
 const offer=beforeGift.useOffers.find(o=>o.itemId===79&&o.useId===1);assert.ok(offer?.canUse);
 await page.locator('[data-account-group="self"]').click();await page.locator('[data-account-owner-target="account-use"]').click();
 const gift=page.locator('.account-use-offer').filter({has:page.locator('[data-account-item-id="79"][data-account-use-id="1"]')});
 await gift.getByRole('button',{name:'查看用途：'+offer.useName,exact:true}).click();
 if(!offer.singleUseOnly)await gift.locator('input[aria-label="自訂數量"]').fill('1');
 const giftResponse=page.waitForResponse(r=>r.url()===origin+'/api/account/gift'&&r.request().method()==='POST');
 await gift.getByRole('button',{name:'使用',exact:true}).click();const gifted=await giftResponse;assert.equal(gifted.status(),200);
 const receipt=await gifted.json();assert.equal(receipt.revision,7);assert.equal(receipt.details.effectiveCount,1);await idle();
 const depleted=await page.evaluate(async()=>await(await fetch('/api/account/commerce',{cache:'no-store'})).json());
 assert.equal(depleted.revision,7);assert.equal(depleted.shop.showcase[0],79);assert.equal(depleted.warehouse.blocked,false);
 assert.equal(depleted.warehouse.rows.some(x=>x.itemId===79),false);
 const item=depleted.warehouse.marketItems.find(x=>x.itemId===79);
 assert.deepEqual([item.count,item.standardPrice,item.soldToday,item.soldYesterday],[0,10000,0,0]);
 const readPosts=posts.length;
 for(const [target,host] of [['account-shop-scene',page.locator('#account-shop-shelf-host')],['account-shelves',standalone]]){
  await page.locator('[data-account-group="self"]').click();await page.locator('[data-account-owner-target="'+target+'"]').click();
  const depletedRow=host.locator('.account-compact-shelf-table tr').nth(1);await depletedRow.waitFor({state:'visible'});
  assert.equal(await depletedRow.locator('.account-shelf-item-link').count(),0);
  assert.deepEqual(await depletedRow.locator('td').evaluateAll(xs=>[xs[3].textContent,xs[5].textContent,xs[6].textContent,xs[7].textContent]),['10,000 G','0枚','0枚','0枚']);
  assert.equal(await depletedRow.getByRole('button',{name:'停止陳列',exact:true}).count(),1);
  if(target==='account-shop-scene'){
   assert.equal(await page.locator('#account-scene-empty').isVisible(),false,'known zero is not unknown stock');
   assert.equal(await page.locator('#account-scene-items img').count(),0,'frozen DevelopImage suppresses zero stock');
  }
  await compactShelfGeometry(host);await capture('depleted-'+target);
  assert.equal(await status(),7);assert.equal(posts.length,readPosts);
 }
 const finalRemoval=page.waitForResponse(r=>r.url()===origin+'/api/account/showcase'&&r.request().method()==='POST');
 await standalone.locator('tr').nth(1).getByRole('button',{name:'停止陳列',exact:true}).click();const finalRemoved=await finalRemoval;
 assert.equal(finalRemoved.status(),200);assert.equal((await finalRemoved.json()).revision,8);await idle();
 assert.equal(await status(),8);assert.deepEqual(posts.slice(3),['/api/account/showcase','/api/account/showcase','/api/account/showcase','/api/account/gift','/api/account/showcase']);assert.deepEqual(errors,[]);assert.deepEqual(assets,[]);
 console.log('F194_DEPLETED_SHELF '+JSON.stringify({sourceStock:0,standardPrice:10000,soldToday:0,soldYesterday:0,filteredWarehouseAbsent:true,allItemSource:true,bothHosts:true,desktopMobile:true,noDetail:true,actualRemoval:true,noExtraReadPost:true,formalPlayerAcceptance:false}));
 console.log('F195_SOURCE_SHELF_SCALE_AND_SCENE '+JSON.stringify({positive:'5枚',depleted:['0枚','0枚','0枚'],bothHosts:true,knownZeroNotUnknown:true,noSoldOutSprite:true,desktopMobile:true,formalPlayerAcceptance:false}));

});
