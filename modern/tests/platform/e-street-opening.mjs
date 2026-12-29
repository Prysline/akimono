/** From the list of streets into an own shop: a visitor looks around without an
 * account, signs in when opening a shop and stands in it right afterwards. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {withStreet} from '../support/platform-street.mjs';

test('a visitor reads a street and nothing else',{timeout:120000},()=>withStreet(async({player,origin})=>{
 const one=player(1),stranger=player(2);
 // An empty street can be visited too.
 assert.deepEqual((await stranger.platform('streets/public')).body.map(row=>Object.keys(row).sort()),[['operatingStreetId','settingsVersionId'],['operatingStreetId','settingsVersionId']]);
 assert.equal((await stranger.platform('streets')).status,401);
 await one.open();
 const reads=['status','library','library?t=1','market','guild/emblems','street-lists/public','market-survey/public','news/public','news-awards/public','news-top/public','news-ranking/public','lord/public','scenery/public','house/public'];
 const refusedReads=['wis/form','mail','army','request-board','street-lists?tp=0','news','house','lord/office'];
 async function visit(who,refusal){
  for(const path of reads)assert.equal((await who.game(path)).status,200,path);
  assert.deepEqual((await who.game('commerce')).body,{ok:false,code:'OWNER_SESSION_DENIED'});
  for(const path of refusedReads)assert.equal((await who.game(path)).body.code,refusal,path);
  const {revision}=(await who.game('status')).body;
  for(const [path,body] of [['login',one.owner],['register',{}],['purchase',{expectedRevision:revision}],['logout',{}]])assert.equal((await who.game(path,body)).body.code,refusal,path);
  assert.equal((await who.game('status')).body.revision,revision);
 }
 await visit(stranger,'MASTER_SESSION_REQUIRED');
 // Signed in without a shop here is still a visit.
 await stranger.platform('master/register',stranger.master);await stranger.visit();
 await visit(stranger,'PLATFORM_COMMITTED_BINDING_REQUIRED');
 // Whoever left an owner session behind visits like anybody else.
 assert.equal(await one.enter(),200);assert.equal((await one.game('commerce')).status,200);
 assert.equal((await one.platform('master/logout',{})).status,200);
 assert.equal((await one.game('news/public')).status,200);assert.equal((await one.game('commerce')).status,401);
},{streets:['street-a','street-b']}));

test('a visitor opens a shop in the street and stands in it',{timeout:180000,skip:process.env.F129_PLAYWRIGHT_MODULE?false:'browser module not supplied'},()=>withStreet(async({origin,player})=>{
 const {chromium}=await import(process.env.F129_PLAYWRIGHT_MODULE.startsWith('file:')?process.env.F129_PLAYWRIGHT_MODULE:pathToFileURL(process.env.F129_PLAYWRIGHT_MODULE).href);
 const neighbour=player(3);await neighbour.open();
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1000,height:800}}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const shot=async name=>{
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name);
   if(!process.env.STREET_OPENING_SHOTS)return;
   const save=k=>page.screenshot({path:process.env.STREET_OPENING_SHOTS+'/opening-'+name+'-'+k+'.png',fullPage:true});
   await save('desktop');await page.setViewportSize({width:390,height:800});await page.waitForTimeout(150);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' phone');
   await save('phone');await page.setViewportSize({width:1000,height:800});
  };
  const card=name=>page.locator('.street-card').filter({has:page.getByRole('heading',{name,exact:true})}),nav=page.locator('.player-nav');
  // Without an account: every street, no state, and the way to sign in.
  await page.goto(origin+'/platform/streets');await card('標準街 A').waitFor();
  assert.equal(await page.locator('.street-card').count(),2);assert.equal(await page.locator('.street-state').count(),0);
  assert.equal(await page.locator('.street-card img').evaluateAll(all=>all.every(i=>i.complete&&i.naturalWidth===32)),true);
  assert.deepEqual(await nav.locator('a:visible').allTextContents(),['首頁','商店街','登入','登記']);
  assert.equal(await page.locator('#logout').isVisible(),false);await shot('streets-visitor');
  await card('標準街 A').getByRole('link').click();await page.waitForURL('**/street/street-a/');
  await page.locator('#account-visitor-open:enabled').waitFor();
  assert.equal(await page.locator('#account-login').isVisible(),false);
  assert.match(await page.locator('#account-guest-home-top-panel').textContent(),/第三小店/);await shot('street-visitor');
  for(const [name,panel] of [['［新聞］','#account-guest-news-panel'],['［風景］','#account-guest-scenery-panel'],['［圖書館］','#account-library-panel']]){
   await page.locator('#account-guest-heading').getByRole('button',{name}).click();await page.locator(panel).filter({hasText:/\S/}).waitFor();
   await page.locator('#account-guest-top').click();
  }
  // Opening a shop asks for an account and comes back to this very street.
  await page.locator('#account-register-open').click();await page.waitForURL('**/platform/login#open=street-a');
  await page.locator('.player-nav').getByRole('link',{name:'登記'}).click();await page.waitForURL('**/platform/register#open=street-a');
  const fill=async()=>{await page.locator('[name=loginName]').fill('newcomer');await page.locator('[name=password]').fill('controlled newcomer 1')};
  await fill();await page.getByRole('button',{name:'登記',exact:true}).click();await page.waitForURL('**/platform/login#open=street-a');
  await fill();await page.getByRole('button',{name:'登入',exact:true}).click();await page.waitForURL('**/street/street-a/');
  const form=page.locator('#account-register'),submit=form.getByRole('button',{name:'登記',exact:true}),problem=form.locator('.account-field-error');
  await form.waitFor();await page.locator('#account-icon-grid button').nth(24).waitFor();await shot('form');
  // Each mistake is told beside its field, and what was typed stays.
  const says=async text=>{await submit.click();await problem.getByText(text,{exact:true}).waitFor();assert.equal(await problem.count(),1)};
  await says('請輸入名稱。');
  await form.locator('[name=ownerName]').fill('第三店主');await form.locator('[name=shopName]').fill('麵屋');await says('店名至少要 4 個字。');
  await form.locator('[name=shopName]').fill('新來的店');await says('請選一個頭像。');
  await page.getByRole('button',{name:'頭像 4',exact:true}).click();
  assert.equal(await form.locator('[name=icon]').inputValue(),'4');assert.equal(await page.locator('#account-icon-grid [aria-pressed=true]').count(),1);
  await form.locator('[name=password]').fill('pass word');await says('密碼最多 12 個字，只能用英文、數字、- 和 _');
  await form.locator('[name=password]').fill('new_shop1');await form.locator('[name=confirmation]').fill('new_shop2');await says('兩次輸入的密碼不同。');await shot('problem');
  await form.locator('[name=confirmation]').fill('new_shop1');
  await form.locator('[name=ownerName]').fill(neighbour.owner.ownerName);await says('這條街已經有人使用這個名稱，請換一個。');
  assert.equal(await form.locator('[name=password]').inputValue(),'new_shop1');
  // A shop never goes to an account that another tab signed in meanwhile.
  await form.locator('[name=ownerName]').fill('新來的人');
  const as=(credentials)=>page.evaluate(async body=>(await fetch('/api/platform/master/login',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Akimono-Csrf':'1'},body:JSON.stringify(body)})).status,credentials);
  assert.equal(await as(neighbour.master),200);await says('主帳號已經在其他分頁變更，還沒有開店。請重新整理頁面再試。');
  assert.equal(await as({loginName:'newcomer',password:'controlled newcomer 1'}),200);
  await form.locator('[name=password]').fill('new_shop1');await form.locator('[name=confirmation]').fill('new_shop1');await submit.click();
  // No second login: the new owner stands in the shop.
  await page.locator('#account-shop-scene').waitFor();await page.locator('#account-owner').getByText('新來的店').filter({visible:true}).first().waitFor();
  await page.locator('#account-notice').getByText(/開店完成/).waitFor();assert.equal(await form.locator('[name=password]').inputValue(),'');await shot('shop');
  await page.getByRole('link',{name:'［選擇商店街］'}).click();await page.waitForURL('**/platform/streets');
  await card('標準街 A').getByText('已開店',{exact:true}).waitFor();await card('標準街 B').getByText('尚未開店',{exact:true}).waitFor();
  assert.deepEqual(await nav.locator('a:visible').allTextContents(),['首頁','商店街']);await shot('streets-member');
  // With a shop here the page offers its login again; elsewhere it is a visit.
  await card('標準街 A').getByRole('link',{name:'進入店鋪：標準街 A'}).click();await page.waitForURL('**/street/street-a/');await page.locator('#account-shop-scene').waitFor();
  await page.goto(origin+'/street/street-b/');await page.locator('#account-visitor-open:enabled').click();await form.waitFor();
  assert.equal(await page.locator('#account-visitor-login').isVisible(),false);
  // The homepage shows the same streets, and hides nothing after signing out.
  await page.goto(origin);await card('標準街 A').getByText('已開店',{exact:true}).waitFor();await shot('home-member');
  await page.locator('#logout:enabled').click();await page.locator('#login-button:enabled').waitFor();await card('標準街 A').getByRole('link',{name:'前往街道：標準街 A'}).waitFor();
  assert.equal(await page.locator('.street-state').count(),0);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
},{streets:['street-a','street-b']}));
