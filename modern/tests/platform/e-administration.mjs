/** The administrator's room: over the real HTTPS platform, and on the page in
 * a real browser on desktop and phone widths. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {withStreet} from '../support/platform-street.mjs';

test('an administrator pauses and resumes a street and every step is on record',{timeout:240000},async t=>withStreet(async({origin,player,restart,appoint,advance})=>{
 const keeper=player(1),owner=player(2),street={operatingStreetId:'street-a'},password=keeper.master.password;
 await keeper.open();await owner.open();assert.equal(await owner.enter(),200);await keeper.visit();
 // Nobody is an administrator until the deployment says so.
 assert.equal((await keeper.platform('master')).body.administrator,undefined);
 assert.deepEqual(await keeper.platform('admin/overview'),{status:403,body:{code:'PLATFORM_ADMIN_REQUIRED'}});
 await appoint(keeper);
 assert.equal((await keeper.platform('master')).body.administrator,true);assert.equal((await owner.platform('master')).body.administrator,undefined);
 for(const [path,body] of [['admin/overview'],['admin/log'],['admin/faults'],['admin/street/members',street],['admin/street/pause',{...street,password}],['admin/street/resume',street]]){
  assert.deepEqual(await owner.platform(path,body),{status:403,body:{code:'PLATFORM_ADMIN_REQUIRED'}},path);
  assert.equal((await player(3).platform(path,body)).status,401,path);
 }
 // The unrecorded routes of the deployment are closed to a browser.
 for(const step of ['stop','serve','activate'])assert.deepEqual(await keeper.platform('admin/street/'+step,street),{status:403,body:{code:'PLATFORM_ADMIN_RECORD_REQUIRED'}},step);
 const overview=async()=>(await keeper.platform('admin/overview')).body,log=async()=>(await keeper.platform('admin/log')).body;
 assert.deepEqual((await overview()).map(({runtimeState,paused})=>[runtimeState,paused]),[['serving',false]]);assert.deepEqual(await log(),[]);
 for(const [body,status,code] of [[{...street,password:owner.master.password},403,'ADMIN_PASSWORD_DENIED'],[street,400,'INVALID_BODY'],[{operatingStreetId:'street-none',password},409,'STREET_NOT_ACTIVE']])
  assert.deepEqual(await keeper.platform('admin/street/pause',body),{status,body:{code}});
 assert.deepEqual(await keeper.platform('admin/street/resume',street),{status:409,body:{code:'PLATFORM_STREET_ALREADY_SERVING'}});
 assert.equal((await owner.game('commerce')).status,200);

 assert.deepEqual(await keeper.platform('admin/street/pause',{...street,password}),{status:200,body:{...street,paused:true}});
 assert.deepEqual(await owner.game('commerce'),{status:503,body:{code:'PLATFORM_STREET_PAUSED'}});
 assert.equal((await owner.binding())[0].paused,true);
 assert.deepEqual(await player(1).platform('master/login',keeper.master).then(r=>r.status),200);
 await restart();
 // Still closed to players after a restart, until the administrator says so.
 await keeper.visit();assert.deepEqual((await overview()).map(({runtimeState,paused})=>[runtimeState,paused]),[['not-attached',true]]);
 assert.equal(await owner.enter(),503);
 assert.deepEqual(await keeper.platform('admin/street/resume',street),{status:200,body:{...street,paused:false}});
 assert.equal(await owner.enter(),200);await advance(600);assert.equal((await owner.game('commerce')).status,200);
 assert.deepEqual((await log()).map(e=>[e.administrator,e.action,e.operatingStreetId,e.outcome]),
  [[keeper.master.loginName,'street-resume','street-a','done'],[keeper.master.loginName,'street-pause','street-a','done']]);

 // Members: the shops with their master accounts, and who shares a browser
 // or an address, but never the address itself.
 const members=async()=>(await keeper.platform('admin/street/members',street)).body;
 assert.equal(await keeper.enter(),200);const listed=await members();
 assert.deepEqual(listed.shops.map(s=>[s.ownerName,s.loginName,s.block,s.sharingAllowed,s.sameBrowser,s.sameAddress]).sort(),
  [keeper,owner].map(p=>[p.owner.ownerName,p.master.loginName,'',false,[],[]]).sort());
 assert.doesNotMatch(JSON.stringify(listed),/127\.0\.0|street-time|remoteaddr|"ip|pass/);assert.deepEqual(listed.closed,[]);
 const third=player(3);await third.open();assert.equal(await third.enter(),200);
 const {revision}=(await third.game('commerce')).body;assert.equal((await third.pages.profile({expectedRevision:revision,mode:'close',value:'closeshop'})).kind,'ok');
 assert.deepEqual((await members()).closed.map(({shopName,ownerName,reason})=>[shopName,ownerName,reason]),[['第三小店',third.owner.ownerName,'自行關店']]);
 // A fourth owner opens a shop at home and later signs in from the second
 // owner's address: with another browser that is allowed, but marked.
 const flatmate=player(4);await flatmate.open();
 assert.equal(await player(4,'street-a',{address:2,browser:2}).enter(),401);
 assert.equal(await player(4,'street-a',{address:2}).enter(),200);
 const {shops}=await members(),row=p=>shops.find(s=>s.ownerName===p.owner.ownerName);
 assert.deepEqual([owner,flatmate,keeper].map(p=>[row(p).sameBrowser,row(p).sameAddress]),[[[],[row(flatmate).shopId]],[[],[row(owner).shopId]],[[],[]]]);
 assert.deepEqual((await keeper.platform('admin/faults')).body,[]);

 await t.test('on the page',{skip:process.env.F129_PLAYWRIGHT_MODULE?false:'browser module not supplied'},async()=>{
  const {chromium}=await import(pathToFileURL(process.env.F129_PLAYWRIGHT_MODULE).href),browser=await chromium.launch({headless:true});
  try{
   const errors=[],open=async who=>{
    const view=await (await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1100,height:800}})).newPage();view.on('pageerror',e=>errors.push(e.message));
    await view.goto(origin+'/platform/login');await view.locator('[name=loginName]').fill(who.master.loginName);await view.locator('[name=password]').fill(who.master.password);
    await view.getByRole('button',{name:'登入',exact:true}).click();await view.waitForURL('**/platform/streets');await view.locator('#streets button').first().waitFor();return view;
   };
   const shot=async(view,name)=>{if(process.env.ADMINISTRATION_SHOTS)await view.screenshot({path:process.env.ADMINISTRATION_SHOTS+'/admin-'+name+'.png',fullPage:true})};
   const fits=async(view,name)=>{
    await view.setViewportSize({width:390,height:800});assert.ok(await view.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' is wider than the phone');
    await shot(view,'phone-'+name);await view.setViewportSize({width:1100,height:800});
   };
   const theirs=await open(owner);assert.equal(await theirs.getByRole('link',{name:'管理室'}).isVisible(),false);
   await theirs.goto(origin+'/platform/admin');await theirs.locator('#notice').filter({hasText:'不是管理者'}).waitFor();assert.equal(await theirs.locator('#administration-room').isVisible(),false);
   const view=await open(keeper),says=text=>view.locator('#notice').filter({hasText:text}).waitFor();
   await view.getByRole('link',{name:'管理室'}).click();await view.waitForURL('**/platform/admin');
   await view.locator('#admin-streets').getByText('營運中').waitFor();
   const confirm=async value=>{
    await view.getByRole('button',{name:'停止',exact:true}).click();await view.locator('.admin-confirm [name=password]').fill(value);
    if(value===password){await shot(view,'confirm');await fits(view,'confirm')}
    await view.getByRole('button',{name:'確認停止 street-a'}).click();
   };
   await confirm('not the right password');await says('管理者密碼不正確');
   await confirm(password);await says('street-a 已停止');await view.locator('#admin-streets').getByText('維護中').waitFor();await shot(view,'paused');
   await theirs.goto(origin+'/platform/streets');const paused=theirs.getByRole('button',{name:'維護中'});await paused.click();
   await theirs.locator('#binding').filter({hasText:'維護中'}).waitFor();assert.equal(await theirs.locator('#enter-shop').isVisible(),false);await shot(theirs,'player');await fits(theirs,'player');
   await theirs.goto(origin+'/street/street-a/');await theirs.waitForURL('**/platform/streets');
   await view.getByRole('button',{name:'恢復',exact:true}).click();await says('street-a 已恢復營運');await view.locator('#admin-streets').getByText('營運中').waitFor();
   assert.equal(await view.locator('#admin-log .admin-row').count(),4);await view.locator('#admin-faults').getByText('沒有異常').waitFor();
   await view.getByRole('button',{name:'查看店鋪'}).click();await view.locator('#admin-shops .admin-row').nth(2).waitFor();assert.equal(await view.locator('#admin-shops .admin-warning').count(),2);
   assert.equal(await view.locator('#admin-closed .admin-row').count(),1);await shot(view,'members');await fits(view,'room');
   assert.deepEqual(errors,[]);
  }finally{await browser.close()}
 });
},{administration:true}));

test('a forgotten password is replaced by a temporary one that opens nothing else',{timeout:240000},async t=>withStreet(async({origin,player,restart,appoint})=>{
 const keeper=player(1),owner=player(2),street={operatingStreetId:'street-a'},password=keeper.master.password;
 await keeper.open();await owner.open();await appoint(keeper);assert.equal(await owner.enter(),200);
 const log=async()=>(await keeper.platform('admin/log')).body,shopId=(await keeper.platform('admin/street/members',street)).body.shops.find(s=>s.ownerName===owner.owner.ownerName).shopId;
 // A forgotten password: the player gets a temporary one that opens nothing
 // but the change to an own password, and the old sessions end.
 const reset=async(path,body)=>keeper.platform('admin/'+path,body);
 for(const [path,body,status,code] of [['master-password',{loginName:owner.master.loginName,password:'not the right one'},403,'ADMIN_PASSWORD_DENIED'],
  ['master-password',{loginName:'nobody',password},404,'MASTER_ACCOUNT_MISSING'],['master-password',{loginName:keeper.master.loginName,password},409,'ADMIN_OWN_ACCOUNT'],
  ['street/owner-password',{...street,shopId:999,password},404,'SHOP_MISSING'],['street/owner-password',{...street,shopId:'100',password},400,'INVALID_BODY']])
  assert.deepEqual(await reset(path,body),{status,body:{code}},code);
 const master=(await reset('master-password',{loginName:owner.master.loginName,password})).body;
 assert.equal(master.loginName,owner.master.loginName);assert.match(master.temporaryPassword,/^[a-f0-9]{24}$/);
 assert.equal((await owner.platform('master')).status,401);assert.equal((await owner.platform('master/login',owner.master)).status,401);
 assert.equal((await owner.platform('master/login',{loginName:owner.master.loginName,password:master.temporaryPassword})).status,200);
 assert.equal((await owner.platform('master')).body.passwordChangeRequired,true);
 for(const refused of [await owner.platform('streets'),await owner.platform('shop/registration-revision',street),await owner.game('commerce'),await owner.game('login',owner.owner)])
  assert.deepEqual(refused,{status:403,body:{code:'MASTER_PASSWORD_CHANGE_REQUIRED'}});
 assert.equal((await owner.platform('master/password',{currentPassword:master.temporaryPassword,newPassword:owner.master.password})).status,200);
 assert.equal((await owner.platform('master')).body.passwordChangeRequired,undefined);assert.equal((await owner.binding()).length,1);
 assert.equal((await owner.game('login',owner.owner)).status,200);
 const shop=(await reset('street/owner-password',{...street,shopId,password})).body;assert.match(shop.temporaryPassword,/^[a-f0-9]{12}$/);
 assert.equal((await owner.game('commerce')).status,401);assert.equal((await owner.game('login',owner.owner)).status,401);
 const temporary={ownerName:owner.owner.ownerName,password:shop.temporaryPassword};
 // It survives a restart as a temporary password.
 await restart();await keeper.visit();await owner.visit();assert.equal((await owner.game('login',temporary)).status,200);
 for(const path of ['commerce','market','mail'])assert.deepEqual(await owner.game(path),{status:403,body:{ok:false,code:'OWNER_PASSWORD_CHANGE_REQUIRED'}},path);
 const change=async(to,revision)=>owner.pages.changePassword({expectedRevision:revision??(await owner.game('status')).body.revision,password:to,confirmation:to});
 assert.equal((await owner.game('sweep',{})).body.code,'OWNER_PASSWORD_CHANGE_REQUIRED');
 assert.equal((await change(shop.temporaryPassword)).code,'PASSWORD_UNCHANGED');assert.equal((await change(owner.owner.password)).kind,'ok');
 assert.equal((await owner.game('login',temporary)).status,401);assert.equal((await owner.game('login',owner.owner)).status,200);assert.equal((await owner.game('commerce')).status,200);
 const entries=await log();assert.deepEqual(entries.slice(0,2).map(e=>[e.action,e.operatingStreetId,e.target,e.outcome]),
  [['owner-password-reset','street-a','第二小店','done'],['master-password-reset',null,owner.master.loginName,'done']]);
 assert.doesNotMatch(JSON.stringify(entries),new RegExp(master.temporaryPassword+'|'+shop.temporaryPassword));

 // A fresh platform also starts a fresh minute of sign-in attempts.
 await restart();
 await t.test('on the page',{skip:process.env.F129_PLAYWRIGHT_MODULE?false:'browser module not supplied'},async()=>{
  const {chromium}=await import(pathToFileURL(process.env.F129_PLAYWRIGHT_MODULE).href),browser=await chromium.launch({headless:true});
  try{
   const errors=[],shot=async(view,name)=>{if(process.env.ADMINISTRATION_SHOTS)await view.screenshot({path:process.env.ADMINISTRATION_SHOTS+'/admin-'+name+'.png',fullPage:true})};
   const signIn=async(view,loginName,secret)=>{
    await view.goto(origin+'/platform/login');await view.locator('[name=loginName]').fill(loginName);await view.locator('[name=password]').fill(secret);
    await view.getByRole('button',{name:'登入',exact:true}).click();
   };
   const [view,theirs]=await Promise.all([1100,390].map(async width=>{const page=await (await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height:800}})).newPage();page.on('pageerror',e=>errors.push(e.message));return page}));
   const says=(page,text)=>page.locator('#notice').filter({hasText:text}).waitFor(),handed=async()=>/的臨時密碼：([a-f0-9]+)/.exec(await view.locator('#notice').textContent())[1];
   await signIn(view,keeper.master.loginName,password);await view.waitForURL('**/platform/streets');await view.goto(origin+'/platform/admin');
   await view.locator('#admin-master [name=loginName]').fill(owner.master.loginName);await view.getByRole('button',{name:'重設密碼',exact:true}).click();
   await view.locator('.admin-confirm [name=password]').fill(password);await shot(view,'reset');await view.getByRole('button',{name:'確認重設 '+owner.master.loginName}).click();
   await says(view,'的臨時密碼');const first=await handed();
   await view.getByRole('button',{name:'查看店鋪'}).click();await view.locator('#admin-shops .admin-row').filter({hasText:'第二小店'}).getByRole('button',{name:'重設店主密碼'}).click();
   await view.locator('.admin-confirm [name=password]').fill(password);await view.getByRole('button',{name:'確認重設 第二小店'}).click();
   await says(view,'第二小店');const second=await handed();await shot(view,'handover');assert.notEqual(first,second);
   await view.setViewportSize({width:390,height:800});assert.ok(await view.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot(view,'phone-handover');
   // The player: first the own master password, then the shop's.
   await signIn(theirs,owner.master.loginName,first);await theirs.waitForURL('**/platform/password');await says(theirs,'臨時密碼');await shot(theirs,'phone-temporary');
   await theirs.goto(origin+'/street/street-a/');await theirs.waitForURL('**/platform/password');
   await theirs.locator('[name=currentPassword]').fill(first);for(const name of ['newPassword','confirmation'])await theirs.locator('[name='+name+']').fill('another own password');
   await theirs.locator('#change-password button').click();await says(theirs,'密碼已更改');
   await theirs.goto(origin+'/street/street-a/');const login=async secret=>{
    await theirs.locator('#account-login [name=ownerName]').fill(owner.owner.ownerName);await theirs.locator('#account-login [name=password]').fill(secret);await theirs.locator('#account-login button[type=submit]').click();
   };
   await login(second);await theirs.locator('#account-renewal').waitFor();assert.equal(await theirs.locator('#account-guest').isVisible(),false);assert.equal(await theirs.locator('#account-owner').isVisible(),false);
   assert.ok(await theirs.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot(theirs,'phone-renewal');
   const renew=async secret=>{for(const name of ['password','confirmation'])await theirs.locator('#account-renewal [name='+name+']').fill(secret);await theirs.locator('#account-renewal button').click()};
   await renew(second);await theirs.locator('#account-notice').filter({hasText:'和臨時密碼相同'}).waitFor();
   await renew('own_secret');await theirs.locator('#account-login').waitFor();assert.equal(await theirs.locator('#account-renewal').isVisible(),false);
   await login('own_secret');await theirs.locator('#account-owner').waitFor();await shot(theirs,'phone-shop');
   assert.deepEqual(errors,[]);
  }finally{await browser.close()}
 });
},{administration:true}));
