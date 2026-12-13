import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

// Exact F latest: public market entry and legal initial manual; unavailable #13 remains unowned.
const root=resolve(process.env.C173_TARGET),visual=resolve(process.env.C173_VISUAL);
const pins={
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/tests/original-perl/whole.cgi": "778badaf157326bcfd1f8fa1e310d94f94995eb3",
  "modern/src/original-r4-stable-book-work-use.mjs": "9f7d7f190fa14b4630a03cd59ba60d361ff212d7",
  "modern/src/original-r4-stable-registration-play.mjs": "15c415d2e3f9c2fb9f1dec75267792febb878ac4",
  "modern/src/market-buy-core.mjs": "af21f7989f17dc1d52fb3462b8284ac9e8e661dc",
  "modern/src/shared-use-item-core.mjs": "6f9c45ea141f31474fe5942a0eb3cf209037c719",
  "modern/src/shared-use-experience.mjs": "86c89ed1fd372e6030c1150918415e3b46c806e2",
  "modern/local-ui/account-entry.js": "94a42e408e4983f58632a05eb42006335c788e92",
  "modern/local-ui/account-entry.html": "9ddc83e54d7f83a9a035b7230f0ec41f9f566070",
  "modern/local-ui/account-entry-client.js": "51acbccf66760d91cc1942f6cd57e9cb3351997b",
  "modern/local-ui/style.css": "9df96d4f9049e29755ca1e136969b2988f062099",
  "modern/scripts/dev-local-account.mjs": "fe0d5c7e4cf3bde8dbe38338c3927089d31741f6",
  "modern/src/r4-account-http.mjs": "3aecd6b8fa677456e33f4050a2fb555c52c37f88",
  "modern/src/r4-account-world-publisher.mjs": "6f03100dcf4b457b5adb789f4b7196cd9928bab2",
  "modern/src/local-world-save-store.mjs": "f389494f5d656f92599380244271dcb43353a4de",
  "modern/src/original-r4-independent-world-disk.mjs": "06ef231613c62f4c801599e984ce8adb52d92ddc",
  "modern/tests/browser/f66-native-account-browser.mjs": "eaecfd56884e1b80f31bd2dce393c6f1a6db3cfc",
  "modern/tests/browser/f166-original-home.mjs": "d6267dfde184da4ea3c4d4dfc4a31fa6f34eca21"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C173_PINS '+JSON.stringify(pins));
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


test('C173 exact F public market, lawful new shop manual and unowned PLUS book after OS restart',{timeout:180000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c173-manual-'));await mkdir(visual,{recursive:true});
 let child,exited,browser,origin,ctx,page;const posts=[],errors=[],phases=[];
 async function stop(){if(child?.connected)child.disconnect();if(exited){const [code]=await exited;assert.equal(code,0);}child=null;exited=null;}
 t.after(async()=>{try{await browser?.close();await stop();}finally{await rm(dir,{recursive:true,force:true});}});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{cwd:root,env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
  exited=once(child,'exit');child.stderr.resume();let output='',timer;
  try{return await Promise.race([new Promise((resolve,reject)=>{child.stdout.on('data',b=>{output+=b;const m=output.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});exited.then(([code])=>reject(Error('candidate exited '+code)),reject);}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}finally{clearTimeout(timer);}
 }
 const raw=await readFile(join(root,'custom/inc-item-data.cgi'),'utf8');
 const book=raw.match(/@@ITEM\s+no\s+13\b([\s\S]*?)(?=@@ITEM)/)[1];
 assert.match(book,/\bprice\s+0\b/);assert.match(book,/\blimit\s+1\/1/);assert.match(book,/\bplus\s+10h/);assert.match(book,/\bflag\s+noshowcase/);
 const names=[...book.matchAll(/@@use\s+time\s+(4h|8h)[\s\S]*?\bname\s+([^\r\n]+)[\s\S]*?\bparam\s+(3000|10000)\b/g)].map(m=>({name:m[2].trim(),time:m[1]==='4h'?7200:14400,income:Number(m[3])}));
 assert.deepEqual(names.map(x=>x.income),[3000,10000]);
 origin=await boot();browser=await chromium.launch({headless:true});
 const ready=()=>page.waitForFunction(()=>document.body.dataset.accountNative==='1'&&!document.getElementById('account-refresh').disabled);
 async function open(){
  ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
  await page.goto(origin,{waitUntil:'domcontentloaded'});await page.locator('#account-login').waitFor({state:'visible'});await ready();
 }
 const click=async l=>{assert.equal(await l.count(),1);await l.waitFor({state:'visible'});assert.ok(await l.isEnabled());await l.click();};
 const get=async path=>{const r=await page.request.get(origin+'/api/account/'+path);assert.equal(r.status(),200,path);return r.json();};
 async function submit(button,endpoint,body){
  const response=page.waitForResponse(r=>r.url()===origin+'/api/account/'+endpoint&&r.request().method()==='POST');await click(button);
  const r=await response,j=await r.json();assert.equal(r.status(),200,JSON.stringify(j));assert.equal(j.ok,true);
  if(body)assert.deepEqual(r.request().postDataJSON(),body);await ready();return j;
 }
 async function login(){
  const l=page.locator('#account-login');await l.locator('[name=ownerName]').fill('c173owner');await l.locator('[name=password]').fill('c173-test-pw');
  await submit(l.locator('button[type=submit]'),'login');await page.locator('#account-owner').waitFor({state:'visible'});
 }
 async function nav(group,target){await click(page.locator('[data-account-group="'+group+'"]'));await click(page.locator('[data-account-owner-target="'+target+'"]'));}
 const stock=(j,id)=>j.warehouse.rows.find(r=>r.itemId===id)?.count??0;
 async function slot(){
  const a=await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(dir,n),'utf8'))));
  const e=a.sort((x,y)=>y.generation-x.generation)[0];assert.equal(e.format,'akimono.local-world-save.v2');return {generation:e.generation,world:JSON.parse(e.world)};
 }
 async function checkBook(j,label){
  const before=await hashes(dir),postCount=posts.length;const offers=j.useOffers.filter(o=>o.itemId===13).sort((a,b)=>a.useId-b.useId);
  assert.equal(stock(j,13),0);assert.equal(j.marketOffers.some(o=>o.itemId===13&&o.canBuy),false);
  assert.equal(offers.length,2);assert.deepEqual(offers.map(o=>o.useId),[0,1]);
  await nav('self','account-use');
  for(const [i,o] of offers.entries()){
   assert.equal(o.owned,0);assert.equal(o.canUse,false);assert.equal(o.useName,names[i].name);assert.equal(o.timePerUseSeconds,names[i].time);assert.equal(o.moneyPerUse,0);
   const row=page.locator('.account-use-offer').filter({has:page.locator('[data-account-item-id="13"][data-account-use-id="'+i+'"]')});
   await click(row.getByRole('button',{name:'查看用途：'+o.useName,exact:true}));
   const facts=row.locator('.account-use-facts');
   assert.equal(await facts.getByRole('rowheader',{name:'持有',exact:true}).locator('..').locator('td').innerText(),o.itemName+' 0');
   assert.equal(await facts.getByRole('rowheader',{name:'時間',exact:true}).locator('..').locator('td').innerText(),names[i].time+' 秒／次');
   assert.equal(await row.getByRole('button',{name:'使用',exact:true}).count(),0);
   if(i===0)await page.screenshot({path:join(visual,label+'-unowned-book.png'),fullPage:true});
   await click(row.getByRole('button',{name:'返回物品使用清單',exact:true}));
  }
  assert.deepEqual(await get('commerce'),j);assert.equal(posts.length,postCount);assert.deepEqual(await hashes(dir),before);
  const disk=await slot();assert.equal(disk.world.shops[0].item[12],0);assert.equal(disk.world.market.wholesale[12],0);
  phases.push({label,revision:j.revision,generation:disk.generation,bookOwned:0,bookWholesale:0,workOffers:2,bookUseAvailable:false,saveHashesUnchanged:true});
 }
 await open();const initial=await hashes(dir);
 await click(page.locator('#account-guest-directory-open'));assert.equal(await page.locator('#account-guest-directory').isVisible(),true);
 const marketResponse=page.waitForResponse(r=>r.url()===origin+'/api/account/market?pg=0'&&r.request().method()==='GET');
 await click(page.locator('#account-guest-market-open'));const market=await marketResponse;assert.equal(market.status(),200);
 const panel=page.locator('#account-public-market-panel');await panel.getByRole('heading',{name:'● 市場',exact:true}).waitFor({state:'visible'});await panel.locator('table').waitFor({state:'attached'});assert.equal(await panel.locator('tr').count(),0);assert.equal(await panel.locator('form').count(),0);assert.equal(await page.locator('#account-guest-home').isVisible(),false);
 await page.screenshot({path:join(visual,'guest-market.png'),fullPage:true});assert.deepEqual(await hashes(dir),initial);assert.equal(posts.length,0);
 await click(page.locator('#account-register-open'));const reg=page.locator('#account-register');
 await reg.locator('[name=ownerName]').fill('c173owner');await reg.locator('[name=shopName]').fill('C173 source shop');await reg.locator('[name=icon]').selectOption('25');await reg.locator('[name=password]').fill('c173-test-pw');await reg.locator('[name=confirmation]').fill('c173-test-pw');
 assert.equal((await submit(reg.locator('button[type=submit]'),'register')).revision,2);
 await login();let j=await get('commerce');assert.equal(j.revision,3);assert.equal(j.shop.money,100000);assert.equal(j.shop.showcaseCount,1);assert.equal(stock(j,63),1);assert.equal(stock(j,79),5);
 await checkBook(j,'initial');
 const manual=j.useOffers.find(o=>o.itemId===63&&o.useId===1);assert.ok(manual?.canUse);assert.equal(manual.owned,1);
 const row=page.locator('.account-use-offer').filter({has:page.locator('[data-account-item-id="63"][data-account-use-id="1"]')});
 await click(row.getByRole('button',{name:'查看用途：'+manual.useName,exact:true}));
 if(!manual.singleUseOnly)await row.locator('input[aria-label="自訂數量"]').fill('1');
 const result=await submit(row.getByRole('button',{name:'使用',exact:true}),'use',{expectedRevision:j.revision,itemId:63,useId:1,requestedCount:1});
 assert.equal(result.revision,j.revision+1);assert.equal(result.details.effectiveCount,1);assert.equal(result.details.showcaseCountAfter,2);
 const after=await get('commerce');assert.equal(after.shop.showcaseCount,2);assert.equal(stock(after,63),0);assert.equal(stock(after,13),0);assert.equal(stock(after,79),5);
 const disk=await slot();assert.equal(disk.world.revision,after.revision);assert.equal(disk.world.shops[0].item[62],0);assert.equal(disk.world.shops[0].item[12],0);assert.equal(disk.world.shops[0].showcasecount,2);
 phases.push({label:'legal initial manual use',revision:after.revision,generation:disk.generation,showcases:2,manualOwned:0,bookOwned:0});
 await ctx.close();await stop();origin=await boot();await open();await login();
 const restarted=await get('commerce');assert.equal(restarted.shop.showcaseCount,2);assert.equal(stock(restarted,63),0);assert.equal(stock(restarted,13),0);assert.equal(stock(restarted,79),5);assert.equal(restarted.shop.money,after.shop.money);
 await checkBook(restarted,'restarted');assert.deepEqual(posts,['register','login','use','login'].map(s=>'/api/account/'+s));assert.deepEqual(errors,[]);
 console.log('C173_BOOK_MANUAL '+JSON.stringify({phases,posts:posts.length,ordinaryPlusAcquisition:false,workIncomeTested:false,formalPlayerAcceptance:false}));
});
