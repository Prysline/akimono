import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

const root=resolve(process.env.C149_TARGET);
const visual=resolve(process.env.C149_VISUAL);
const pins={
 "modern/local-ui/account-entry.html": "e758196d660b6371905b27646a6518a5db02a990",
 "modern/local-ui/account-entry.js": "ad2c1b56503ac4a2eaabc321b25093aaa945385c",
 "modern/local-ui/account-entry-client.js": "bc5769105a8165c0cbef9a19324d98a0d975a930",
 "modern/local-ui/style.css": "e3108198fb97c6f6897f1b3869292bed18a5324b",
 "modern/local-ui/assets/manifest.json": "f9625a37815a117b5065350f4e32459d21a6d25a",
 "modern/scripts/dev-local-account.mjs": "fe0d5c7e4cf3bde8dbe38338c3927089d31741f6",
 "modern/src/r4-account-http.mjs": "3aecd6b8fa677456e33f4050a2fb555c52c37f88",
 "modern/src/r4-account-world-publisher.mjs": "25691d08e465bbba8b99f8b7a99143ef6fe4dee8",
 "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb"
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

// Independent F130 ordinary account UI: new hotspot, banner and survey checks.
// F130 is a candidate, not an upgraded deployment or C124/C147 acceptance pin.
test('C149 F130 scene item, owner banner and guest/owner survey preserve committed state',{timeout:240000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c149-ui-'));
 await mkdir(visual,{recursive:true});
 let child,exited,browser,origin,page,context,mobile=true,stage='boot';
 const posts=[],pageErrors=[],assetErrors=[],proof=[];
 t.after(async()=>{if(browser)await browser.close();if(child?.connected)child.disconnect();if(exited)await exited;await rm(dir,{recursive:true,force:true});});
 child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{cwd:root,env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 exited=once(child,'exit');child.stderr.resume();
 let out='',timer;
 try{origin=await Promise.race([new Promise((resolve,reject)=>{
  child.stdout.on('data',b=>{out+=b;const m=out.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
  exited.then(([code])=>reject(Error('candidate exited '+code)),reject);
 }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}finally{clearTimeout(timer);}
 const act=async locator=>{await locator.waitFor({state:'visible'});assert.equal(await locator.count(),1);assert.ok(await locator.isEnabled());await (mobile?locator.tap():locator.click());};
 const ready=()=>page.waitForFunction(()=>!document.getElementById('account-refresh').disabled);
 async function open(isMobile){
  mobile=isMobile;context=await browser.newContext(isMobile?{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true}:{viewport:{width:1280,height:900}});
  page=await context.newPage();
  page.on('pageerror',e=>pageErrors.push(e.message));
  page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
  page.on('response',r=>{if(new URL(r.url()).pathname.startsWith('/assets/')&&r.status()>=400)assetErrors.push(r.status());});
  await page.goto(origin,{waitUntil:'domcontentloaded'});await page.locator('#account-guest').waitFor({state:'visible'});await ready();
  assert.equal(await page.evaluate(()=>navigator.maxTouchPoints>0),isMobile);
  assert.equal(await page.locator('#account-street-brand').isVisible(),true);
 }
 const shot=name=>page.screenshot({path:join(visual,name+'.png')});
 async function submit(button,endpoint,body){
  const pending=page.waitForResponse(r=>r.url()===origin+'/api/account/'+endpoint&&r.request().method()==='POST');
  await act(button);const r=await pending,j=await r.json();assert.equal(r.status(),200,stage+' '+j.code);assert.equal(j.ok,true);
  if(body){assert.deepEqual(r.request().postDataJSON(),body);assert.equal(j.revision,body.expectedRevision+1);assert.equal(j.details.shopId,100);}
  await ready();return j;
 }
 async function nav(group,target,guest=false){
  await act(page.locator('[data-account-group="'+group+'"]'));
  await act(page.locator('[data-account-'+(guest?'guest':'owner')+'-target="'+target+'"]'));
 }
 const read=async()=>{const r=await page.request.get(origin+'/api/account/commerce');assert.equal(r.status(),200);const j=await r.json();assert.equal(j.shop.id,100);return j;};
 const row=()=>page.locator('#account-warehouse-rows tr').filter({has:page.getByText('禮物卷',{exact:true})});
 async function login(){
  await page.locator('#account-login input[name=ownerName]').fill('c149owner');
  await page.locator('#account-login input[name=password]').fill('c149-test-pw');
  const j=await submit(page.locator('#account-login button[type=submit]'),'login');await page.locator('#account-owner').waitFor({state:'visible'});return j;
 }
 async function checkOwner(label){
  const j=await read(),before=await inventory(dir),n=posts.length;
  assert.equal(await page.locator('#account-street-brand').isVisible(),false);
  assert.equal(await page.locator('#account-owner-header').isVisible(),true);
  assert.equal(j.shop.showcase[0],79);assert.ok(j.warehouse.rows.find(r=>r.itemId===79&&r.count>0&&!r.storage));
  await act(page.locator('#account-owner-home'));
  const item=page.locator('#account-scene-items button.account-scene-item-link[aria-label="架1：禮物卷 商品明細"]');
  await item.waitFor({state:'visible'});assert.equal(await item.count(),1);
  const img=item.locator('img');assert.equal(await img.getAttribute('src'),'/assets/image/item-no-79.png');await img.evaluate(i=>i.decode());
  await shot(label+'-scene');
  await act(item);
  assert.equal(await page.locator('[data-account-page="stock"]').isVisible(),true);
  assert.equal(await page.locator('[data-account-page="shop"]').isVisible(),false);
  assert.equal(await row().locator('details').evaluate(d=>d.open),true);
  assert.equal(await row().locator('.account-item-source-description').textContent(),'說明：得到你想要的！');
  await shot(label+'-detail');
  await nav('trade','account-survey-open');
  const panel=page.locator('#account-survey-panel'),r=await page.request.get(origin+'/api/account/market-survey');
  assert.equal(r.status(),200);const dto=await r.json();assert.equal(dto.revision,j.revision);
  await panel.getByRole('heading',{name:'●'+dto.survey.title}).waitFor();
  assert.equal(await page.locator('[data-account-page="survey"]').isVisible(),true);
  assert.equal(await page.locator('[data-account-page="streets"]').isVisible(),false);
  const marketRow=dto.survey.rows.find(x=>x.itemId===79);assert.ok(marketRow,'legal listed gift must be in survey');
  // Relative locator: independently avoid the F125 absolute has selector failure.
  const shown=panel.locator('tr').filter({has:page.getByRole('button',{name:marketRow.name,exact:true})});
  assert.equal(await shown.count(),1);
  const format=x=>x===null?' ':x.toLocaleString('zh-TW')+' G';
  assert.deepEqual((await shown.locator('td').allTextContents()).slice(1,6),[marketRow.soldToday+'/'+marketRow.soldYesterday,...['lowestPrice','highestPrice','marketPrice','standardPrice'].map(k=>format(marketRow[k]))]);
  await shot(label+'-survey');
  await act(shown.getByRole('button',{name:marketRow.name,exact:true}));
  await page.locator('#account-street-lists-panel').getByRole('heading',{name:'●商店街：依商品顯示'}).waitFor();
  assert.equal(await page.locator('[data-account-page="survey"]').isVisible(),false);
  assert.equal(await page.locator('[data-account-page="streets"]').isVisible(),true);
  await act(page.locator('#account-owner-home'));
  const after=await read();assert.equal(after.revision,j.revision);assert.deepEqual(after.shop,j.shop);assert.deepEqual(after.warehouse,j.warehouse);
  assert.equal(posts.length,n);assert.deepEqual(await inventory(dir),before);
  proof.push({label,revision:j.revision,cash:j.shop.money,listed:79,hotspot:true,bannerHidden:true,survey:true,readOnlyAllSaveHashes:true});
 }
 try{
  browser=await chromium.launch({headless:true});await open(true);
  stage='mobile fresh legal register and list';
  await page.locator('#account-register input[name=ownerName]').fill('c149owner');
  await page.locator('#account-register input[name=shopName]').fill('C149 shop');
  await page.locator('#account-register select[name=icon]').selectOption('3');
  await page.locator('#account-register input[name=password]').fill('c149-test-pw');
  await page.locator('#account-register input[name=confirmation]').fill('c149-test-pw');
  assert.equal((await submit(page.locator('#account-register button[type=submit]'),'register')).revision,2);
  assert.equal((await login()).revision,3);
  const j=await read();assert.equal(j.shop.money,100000);assert.equal(j.warehouse.rows.find(r=>r.itemId===79).count,5);
  await nav('self','account-warehouse');
  await row().locator('select[aria-label="展示架"]').selectOption('0');
  await row().locator('select[aria-label="標準價格百分比"]').selectOption('100');
  await submit(row().getByRole('button',{name:'陳列',exact:true}),'showcase',{expectedRevision:j.revision,shelf:0,itemId:79,per:100,priceOverride:0});
  stage='mobile owner hotspot and read-only survey';await checkOwner('mobile');
  await submit(page.locator('#account-logout'),'logout');await context.close();
  stage='desktop guest read-only survey';
  await open(false);
  const before=await inventory(dir),n=posts.length;
  const privateRead=await page.request.get(origin+'/api/account/market-survey');assert.equal(privateRead.status(),401);
  const guestRead=await page.request.get(origin+'/api/account/market-survey/public');assert.equal(guestRead.status(),200);
  const guest=await guestRead.json();
  await nav('trade','account-guest-survey-open',true);
  const gp=page.locator('#account-guest-street-lists-panel');
  await gp.getByRole('heading',{name:'●'+guest.survey.title}).waitFor();
  const g=guest.survey.rows.find(x=>x.itemId===79);assert.ok(g);
  await gp.getByRole('button',{name:g.name,exact:true}).waitFor();
  assert.equal(await page.locator('#account-owner-header').isVisible(),false);
  await shot('desktop-guest-survey');
  assert.equal(posts.length,n);assert.deepEqual(await inventory(dir),before);
  stage='desktop owner hotspot and read-only survey';
  // Refresh guest shell after the public view so the login form is visible.
  await page.reload({waitUntil:'domcontentloaded'});await page.locator('#account-guest').waitFor({state:'visible'});await ready();
  assert.equal((await login()).revision,5);await checkOwner('desktop');
  await submit(page.locator('#account-logout'),'logout');
  assert.equal((await page.request.get(origin+'/api/account/commerce')).status(),401);
  assert.deepEqual(posts,['register','login','showcase','logout','login','logout'].map(x=>'/api/account/'+x));
  assert.deepEqual(pageErrors,[]);assert.deepEqual(assetErrors,[]);
  console.log('C149_UI '+JSON.stringify({proof,guestSurvey:true,guestOwnerRead401:true,posts:posts.length,actualTouch:true,formalPlayerAcceptance:false,platformIngress:false}));
 }catch(e){console.error('C149 stage='+stage);throw e;}
});
