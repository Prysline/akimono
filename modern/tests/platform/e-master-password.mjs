/** A master account changes its own password: over the real HTTPS platform,
 * and on the page in a real browser on desktop and phone widths. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {withStreet} from '../support/platform-street.mjs';

test('a master account changes its password and keeps its open shop',{timeout:180000},async t=>withStreet(async({origin,player,restart})=>{
 const here=player(1),away=player(1),other=player(2),{loginName,password}=here.master,second='controlled second password';
 await here.open();await other.open();assert.equal(await here.enter(),200);await away.visit();
 assert.deepEqual(await player(3).platform('master/password',{currentPassword:password,newPassword:second}),{status:401,body:{code:'MASTER_SESSION_REQUIRED'}});
 for(const [body,status,code] of [[{currentPassword:'not the right password',newPassword:second},403,'MASTER_PASSWORD_DENIED'],
  [{currentPassword:password,newPassword:password},400,'MASTER_PASSWORD_UNCHANGED'],[{currentPassword:password,newPassword:'short'},400,'INVALID_MASTER_PASSWORD_CHANGE'],
  [{currentPassword:password,newPassword:second,accountId:'account-'+'0'.repeat(32)},400,'INVALID_MASTER_PASSWORD_CHANGE']])
  assert.deepEqual(await here.platform('master/password',body),{status,body:{code}});
 assert.equal((await away.platform('master')).status,200);
 assert.equal((await here.platform('master/password',{currentPassword:password,newPassword:second})).status,200);
 // This browser stays in its shop; the other device and only it is out.
 assert.equal((await here.game('commerce')).status,200);
 assert.equal((await away.platform('master')).status,401);assert.equal((await other.platform('master')).status,200);
 await restart();
 assert.equal((await here.platform('master/login',{loginName,password})).status,401);
 assert.equal((await here.platform('master/login',{loginName,password:second})).status,200);
 // Capitals mean the same account, when it is made and when it signs in.
 const third=player(3),name=body=>third.platform('master/'+body[0],{loginName:body[1],password:second});
 assert.equal((await name(['register','AAA'])).status,201);
 assert.deepEqual(await name(['register','aaa']),{status:409,body:{code:'MASTER_LOGIN_UNAVAILABLE'}});
 const [upper,lower]=[await name(['login','AaA']),await name(['login','aaa'])];assert.equal(upper.status,200);assert.equal(upper.body.accountId,lower.body.accountId);
 assert.deepEqual(await name(['register','1AA']),{status:400,body:{code:'INVALID_MASTER_CREDENTIALS'}});

 await t.test('on the page',{skip:process.env.F129_PLAYWRIGHT_MODULE?false:'browser module not supplied'},async()=>{
  const {chromium}=await import(pathToFileURL(process.env.F129_PLAYWRIGHT_MODULE).href),browser=await chromium.launch({headless:true});
  try{
   const view=await (await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1100,height:800}})).newPage(),errors=[];view.on('pageerror',e=>errors.push(e.message));
   const shot=async name=>{if(process.env.MASTER_PASSWORD_SHOTS)await view.screenshot({path:process.env.MASTER_PASSWORD_SHOTS+'/password-'+name+'.png',fullPage:true})};
   const change=async(...values)=>{
    for(const [i,name] of ['currentPassword','newPassword','confirmation'].entries())await view.locator('[name='+name+']').fill(values[i]);
    await view.getByRole('button',{name:'更改密碼',exact:true}).click();
   };
   const says=text=>view.locator('#notice').filter({hasText:text}).waitFor();
   // The page says which characters fit, and shows the name in small letters.
   const field=view.locator('[name=loginName]'),complaint=()=>field.evaluate(x=>x.validationMessage);
   for(const path of ['/','/platform/login','/platform/register']){
    await view.goto(origin+path);await view.locator('#credentials button:enabled').waitFor();
    for(const bad of ['1AA','帳號一','A b','AA']){await field.fill(bad);assert.match(await complaint(),/^帳號為 3–64 個字元，以英文字母開頭，只能使用英文、數字和 \. _ -。$/,path+' '+bad)}
    await field.fill('AAA');assert.equal(await complaint(),'');await field.blur();assert.equal(await field.inputValue(),'aaa');
   }
   await view.getByText('不分大小寫').waitFor();
   await field.fill('AAA');await view.locator('[name=password]').fill(second);await view.getByRole('button',{name:'登記',exact:true}).click();
   await says('這個帳號已經有人使用，請換一個。');await shot('register');
   await view.goto(origin+'/platform/password');await view.waitForURL('**/platform/login');
   await view.locator('[name=loginName]').fill(loginName.toUpperCase());await view.locator('[name=password]').fill(second);
   await view.getByRole('button',{name:'登入',exact:true}).click();await view.waitForURL(/\/#streets$/);
   await view.getByText('主帳號已登入').waitFor();await shot('streets');
   await view.getByRole('link',{name:'更改密碼',exact:true}).click();await view.waitForURL('**/platform/password');
   const third='controlled third password';
   await change(second,third,third+'x');await says('兩次輸入的新密碼不同');
   await change('not the right password',third,third);await says('目前密碼不正確');await shot('desktop');
   await change(second,third,third);await says('密碼已更改');
   assert.deepEqual(await view.locator('form input').evaluateAll(x=>x.map(i=>i.value)),['','','']);
   for(const [width,path] of [[390,'password'],[390,'streets']]){
    await view.setViewportSize({width,height:800});await view.goto(origin+(path==='streets'?'/':'/platform/'+path));
    await view.locator(path==='streets'?'#streets .street-card':'#change-password button:enabled').first().waitFor();
    assert.ok(await view.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+' is wider than the phone');
    await shot('phone-'+path);
   }
   assert.deepEqual(errors,[]);
  }finally{await browser.close()}
 });
}));

test('a master password needs eight characters and five wrong ones in a row make the account wait',{timeout:180000},async t=>withStreet(async({origin,player,restart,appoint})=>{
 const owner=player(1),keeper=player(2),{loginName,password}=owner.master,eight='kaiten88',wrong='not the right password';
 await owner.open();await keeper.open();await appoint(keeper);assert.equal((await keeper.platform('master')).status,200);
 const login=(who,password)=>who.platform('master/login',{loginName:who.master.loginName,password}),change=(currentPassword,newPassword)=>owner.platform('master/password',{currentPassword,newPassword});
 assert.deepEqual(await change(password,'seven77'),{status:400,body:{code:'INVALID_MASTER_PASSWORD_CHANGE'}});
 assert.equal((await change(password,eight)).status,200);assert.equal((await login(owner,eight)).status,200);
 // Proving the password on its own page is counted apart from signing in.
 for(let i=0;i<5;i++)assert.equal((await change(wrong,'another one')).body.code,'MASTER_PASSWORD_DENIED');
 assert.deepEqual(await change(eight,'another one'),{status:429,body:{code:'MASTER_PASSWORD_WAIT'}});assert.equal((await login(owner,eight)).status,200);
 // A fresh platform also starts a fresh minute of password checks for everybody.
 await restart();
 for(let i=0;i<5;i++)assert.equal((await login(owner,wrong)).body.code,'INVALID_MASTER_LOGIN');
 assert.deepEqual(await login(owner,eight),{status:429,body:{code:'MASTER_PASSWORD_WAIT'}});
 assert.equal((await login(keeper,keeper.master.password)).status,200);
 // A password handed out by an administrator opens the account at once.
 const reset=await keeper.platform('admin/master-password',{loginName,password:keeper.master.password});assert.equal(reset.status,200);
 assert.equal((await login(owner,reset.body.temporaryPassword)).status,200);assert.equal((await change(reset.body.temporaryPassword,eight)).status,200);

 await t.test('on the page',{skip:process.env.F129_PLAYWRIGHT_MODULE?false:'browser module not supplied'},async()=>{
  await restart();
  const {chromium}=await import(pathToFileURL(process.env.F129_PLAYWRIGHT_MODULE).href),browser=await chromium.launch({headless:true});
  try{
   const view=await (await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1100,height:800}})).newPage();
   const says=text=>view.locator('#notice').filter({hasText:text}).waitFor();
   const enter=async secret=>{await view.locator('[name=loginName]').fill(loginName);await view.locator('[name=password]').fill(secret);await view.getByRole('button',{name:'登入',exact:true}).click()};
   for(const page of ['/','/platform/login']){
    await view.goto(origin+page);assert.equal(await view.locator('[name=password]').getAttribute('minlength'),'8');
    if(page==='/')for(let i=0;i<5;i++){await view.locator('button:enabled',{hasText:'登入'}).waitFor();await enter(wrong);await says('主帳號或密碼不正確');await view.evaluate(()=>{document.querySelector('#notice').textContent=''})}
    await view.locator('button:enabled',{hasText:'登入'}).waitFor();await enter(eight);await says('請等 1 分鐘再試');
    if(process.env.MASTER_PASSWORD_SHOTS)await view.screenshot({path:process.env.MASTER_PASSWORD_SHOTS+'/wait-'+(page==='/'?'home':'login')+'.png',fullPage:true});
   }
   await view.goto(origin+'/platform/register');await view.getByText('至少 8 個字',{exact:true}).waitFor();
  }finally{await browser.close()}
 });
},{administration:true}));
