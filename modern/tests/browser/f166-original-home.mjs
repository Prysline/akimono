// Focused exact native home evidence. Actual fresh disk and HTTP; no route mocks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright';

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
  assert.equal(await status(),expected);assert.equal(await page.locator('#account-refresh').isVisible(),false);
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
 await page.locator('#account-register-open').click();await capture('registration');
 await page.locator('#account-register input[name=ownerName]').fill('f166owner');
 await page.locator('#account-register input[name=shopName]').fill('f166 source shop');
 await page.locator('#account-register select[name=icon]').selectOption('3');
 await page.locator('#account-register input[name=password]').fill('f166old');
 await page.locator('#account-register input[name=confirmation]').fill('f166old');
 assert.equal((await post('#account-register','register',200)).revision,2);
 await homepage(2);assert.ok((await home.innerText()).includes('f166 source shop'));await capture('home-registered');
 async function login(pw,http){await page.locator('#account-login input[name=ownerName]').fill('f166owner');await page.locator('#account-login input[name=password]').fill(pw);return post('#account-login','login',http);}
 const denied=await login('wrong-f166',401);assert.equal(denied.code,'OWNER_LOGIN_DENIED');assert.equal(await status(),2);
 assert.equal(await page.locator('#account-refresh').isVisible(),true);assert.equal(await page.locator('#account-login').isVisible(),false);assert.equal(await page.locator('#account-login input[name=password]').inputValue(),'');await capture('login-denied');
 const count=posts.length;await page.locator('#account-refresh').click();await homepage(2);assert.equal(posts.length,count);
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
});
