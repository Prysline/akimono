import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

// Exact F161 independent source and native guest/owner navigation audit.
const root=resolve(process.env.C171_TARGET),visual=resolve(process.env.C171_VISUAL);
const pins={
  "custom/library.cgi": "b2f6bd867fb87fd3bd7153b0fdb173de97726e76",
  "modern/src/original-library-view.mjs": "e082192f6406044d4c6b0ebbe3de240233949349",
  "modern/local-ui/account-entry.js": "b56e5c884cf8e2f9de6341b0c0eb913f359229e4",
  "modern/local-ui/account-entry.html": "02966fb5cd9983d4ad27b1f648edd26fc10b77f5",
  "modern/local-ui/account-entry-client.js": "51acbccf66760d91cc1942f6cd57e9cb3351997b",
  "modern/local-ui/style.css": "6973ea175f435bc200331605ed1187e15e54746e",
  "modern/local-ui/assets/image/kao/kaolib.png": "3689a12e5b9b4cc8ade04e9a6095ce6d17aedcaf",
  "modern/local-ui/assets/manifest.json": "f9625a37815a117b5065350f4e32459d21a6d25a",
  "modern/src/r4-account-entry-static.mjs": "9c01c4eedc532989de2aff87abbce7ee8fd9ab09",
  "modern/scripts/dev-local-account.mjs": "fe0d5c7e4cf3bde8dbe38338c3927089d31741f6",
  "modern/src/r4-account-http.mjs": "3aecd6b8fa677456e33f4050a2fb555c52c37f88",
  "modern/src/r4-account-world-publisher.mjs": "6f03100dcf4b457b5adb789f4b7196cd9928bab2",
  "modern/src/local-world-save-store.mjs": "f389494f5d656f92599380244271dcb43353a4de",
  "modern/src/original-r4-independent-world-disk.mjs": "06ef231613c62f4c801599e984ce8adb52d92ddc",
  "modern/src/local-source-text.mjs": "7278140f27330372b696117b67bbb206d67a3b62",
  "modern/tests/f71-account-library-http.test.mjs": "e6b685bc853a615da05808a698a067347c5ae7cd"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C171_PINS '+JSON.stringify(pins));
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
test('C171 F161 original library, guest registration guide and owner navigation are read-only',{timeout:240000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c171-library-'));await mkdir(visual,{recursive:true});
 const child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{cwd:root,env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 const exited=once(child,'exit');child.stderr.resume();let browser,output='',timer;
 t.after(async()=>{try{if(browser)await browser.close();if(child.connected)child.disconnect();const [code]=await exited;assert.equal(code,0);}finally{await rm(dir,{recursive:true,force:true});}});
 let origin;try{origin=await Promise.race([new Promise((resolve,reject)=>{child.stdout.on('data',b=>{output+=b;const m=output.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});exited.then(([code])=>reject(Error('candidate exited '+code)),reject);}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}finally{clearTimeout(timer);}
 const raw=(await readFile(join(root,'custom/library.cgi'),'utf8')).replace(/\r\n/g,'\n');
 const source=[...raw.matchAll(/^\$TITLE\[(\d+)\]="([^"\n]*)";\n\$CONTENT\[(\d+)\]=<<'HTML';\n([\s\S]*?)^HTML$/gm)].map((m,i)=>{assert.equal(Number(m[1]),i);assert.equal(m[1],m[3]);return {id:i,title:m[2],body:m[4].replace(/<\/?SPAN>/g,''),headings:[...m[4].matchAll(/<SPAN>([\s\S]*?)<\/SPAN>/g)].map(x=>x[1])};});assert.equal(source.length,8);
 const phases=[],posts=[],errors=[],assets=[];
 browser=await chromium.launch({headless:true});
 const status=async()=>{const r=await fetch(origin+'/api/account/status');assert.equal(r.status,200);return (await r.json()).revision;};
 const act=async locator=>{assert.equal(await locator.count(),1);await locator.waitFor({state:'visible'});assert.ok(await locator.isEnabled());await locator.click();};
 async function open(viewport,mobile){
  const ctx=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});const page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
  page.on('response',r=>{if(new URL(r.url()).pathname.startsWith('/assets/')&&r.status()>=400)assets.push(r.status());});
  await page.goto(origin,{waitUntil:'domcontentloaded'});await page.locator('#account-guest').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.body.dataset.accountNative==='1'&&!document.getElementById('account-refresh').disabled);
  return {ctx,page};
 }
 async function library(page,openButton,label,ids,guest){
  const before=await hashes(dir),rev=await status(),postCount=posts.length;
  const response=page.waitForResponse(r=>r.url()===origin+'/api/account/library'&&r.request().method()==='GET');
  await act(openButton);const index=await response;assert.equal(index.status(),200);
  assert.deepEqual((await index.json()).chapters,source.map(({id,title})=>({id,title})));
  const panel=page.locator('#account-library-panel'),buttons=panel.locator('.account-library-index button');
  await buttons.last().waitFor({state:'visible'});assert.deepEqual(await buttons.allTextContents(),source.map(c=>'●'+c.title));
  assert.equal(await panel.locator('.account-library-copy br').count(),1);
  assert.equal(await panel.locator('.account-library-index').evaluate(e=>getComputedStyle(e).flexDirection),'column');
  const tops=await buttons.evaluateAll(xs=>xs.map(x=>x.getBoundingClientRect().top));assert.ok(tops.every((y,i)=>i===0||y>tops[i-1]));
  const portrait=panel.getByRole('img',{name:'圖書館員',exact:true});await portrait.evaluate(i=>i.decode());assert.ok(await portrait.evaluate(i=>i.naturalWidth>0&&i.naturalHeight>0));
  assert.equal(await portrait.getAttribute('src'),'/assets/image/kao/kaolib.png');
  if(guest){for(const s of ['#account-street-brand','#account-guest-home','#account-guest-register','#account-login','#account-public-market-open','#account-owner'])assert.equal(await page.locator(s).isVisible(),false,s);}
  else{assert.equal(await page.locator('#account-page-location').innerText(),'情報 > 圖書館');assert.equal(await page.locator('#account-guest').isVisible(),false);assert.equal(await page.locator('[data-account-page="shop"]').isVisible(),false);}
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no whole-page horizontal overflow');
  await page.screenshot({path:join(visual,label+'-index.png')});
  for(const id of ids){
   const next=page.waitForResponse(r=>r.url()===origin+'/api/account/library?t='+id&&r.request().method()==='GET');
   await act(buttons.nth(id));const reply=await next;assert.equal(reply.status(),200);
   const chapter=(await reply.json()).chapter;assert.equal(chapter.id,id);assert.equal(chapter.title,source[id].title);
   assert.equal(chapter.parts.map(p=>p.text).join(''),source[id].body);
   const pre=panel.locator('pre');await pre.waitFor({state:'visible'});assert.equal(await pre.textContent(),source[id].body);
   assert.deepEqual(await pre.locator('strong').allTextContents(),source[id].headings);
   assert.equal(await pre.evaluate(e=>getComputedStyle(e).textAlign),'left');
   if(id===ids[0])await page.screenshot({path:join(visual,label+'-chapter.png')});
   await act(panel.getByRole('button',{name:'[回到項目列表]',exact:true}));await buttons.last().waitFor({state:'visible'});
  }
  assert.equal(await status(),rev);assert.equal(posts.length,postCount);assert.deepEqual(await hashes(dir),before);
  phases.push({label,revision:rev,chapters:ids.length,postDelta:0,saveHashesUnchanged:true});
 }
 let {ctx,page}=await open({width:1280,height:900},false);
 await library(page,page.locator('[data-guest-shortcut="account-library-open"]'),'guest-desktop',[0,1,2,3,4,5,6,7],true);
 await act(page.locator('#account-guest-top'));assert.equal(await page.locator('#account-library-panel').isVisible(),false);assert.equal(await page.locator('#account-library-panel').locator('pre').count(),0);assert.equal(await page.locator('#account-login').isVisible(),true);
 await ctx.close();
 ({ctx,page}=await open({width:390,height:844},true));
 await act(page.locator('#account-register-open'));assert.equal(await page.locator('#account-register').isVisible(),true);
 await library(page,page.locator('#account-new-library'),'registration-guide-mobile',[0,7],true);
 await act(page.locator('#account-guest-top'));assert.equal(await page.locator('#account-login').isVisible(),true);
 await act(page.locator('#account-register-open'));
 const reg=page.locator('#account-register');await reg.locator('[name=ownerName]').fill('c171owner');await reg.locator('[name=shopName]').fill('C171 library shop');await reg.locator('[name=icon]').selectOption('25');await reg.locator('[name=password]').fill('c171-test-pw');await reg.locator('[name=confirmation]').fill('c171-test-pw');
 async function submit(button,endpoint){const next=page.waitForResponse(r=>r.url()===origin+'/api/account/'+endpoint&&r.request().method()==='POST');await act(button);const reply=await next;assert.equal(reply.status(),200);const j=await reply.json();assert.equal(j.ok,true);await page.waitForFunction(()=>!document.getElementById('account-refresh').disabled);return j;}
 assert.equal((await submit(reg.locator('button[type=submit]'),'register')).revision,2);
 const login=page.locator('#account-login');await login.locator('[name=ownerName]').fill('c171owner');await login.locator('[name=password]').fill('c171-test-pw');
 assert.equal((await submit(login.locator('button[type=submit]'),'login')).revision,3);await page.locator('#account-owner').waitFor({state:'visible'});
 const beforeCommerce=await (await page.request.get(origin+'/api/account/commerce')).json();assert.equal(beforeCommerce.shop.id,100);
 await library(page,page.locator('#account-shop-guide'),'owner-guide-mobile',[2,3],false);
 await act(page.locator('#account-owner-home'));await page.locator('#account-shop-scene').waitFor({state:'visible'});
 const afterCommerce=await (await page.request.get(origin+'/api/account/commerce')).json();assert.deepEqual(afterCommerce,beforeCommerce);
 await submit(page.locator('#account-logout'),'logout');await page.locator('#account-guest-home').waitFor({state:'visible'});
 await library(page,page.locator('[data-guest-shortcut="account-library-open"]'),'after-logout-mobile',[6],true);
 await act(page.locator('#account-guest-top'));assert.equal(await page.locator('#account-login').isVisible(),true);
 assert.deepEqual(posts,['register','login','logout'].map(x=>'/api/account/'+x));assert.deepEqual(errors,[]);assert.deepEqual(assets,[]);
 console.log('C171_LIBRARY '+JSON.stringify({phases,posts:posts.length,sourceChapters:8,ownerStateUnchanged:true,formalMasterAccount:false,formalPlayerAcceptance:false}));
});
