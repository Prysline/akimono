import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

// Independent native ordinary acquisition and continuation; no time or material injection.
const root=resolve(process.env.C190_TARGET),visual=resolve(process.env.C190_VISUAL);
const pins={
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/tests/original-perl/core-item-s.cgi": "bf895cb9c4672fe984cc9be352d52a856d3ac4e3",
  "modern/tests/original-perl/whole.cgi": "778badaf157326bcfd1f8fa1e310d94f94995eb3",
  "modern/src/original-r4-stable-gift-use.mjs": "56e78fc4e28ea289c6bed8cdc8c5506b70ff6bf7",
  "modern/src/original-r4-stable-showcase-resize-use.mjs": "99a4447535f8966c1a15f873a44ad734410fe9dd",
  "modern/src/standard-street-module.mjs": "55842ab8eb9bd72e1d2f50d1c6c2c13c1b953339",
  "modern/src/original-r4-registration-state.mjs": "93c8fdc05828d0c7d860e7a460e1a5d74f91779a",
  "modern/src/standard-street-model.mjs": "c624fbb9f2c141bd539b7dfec86a48d3ba373efc",
  "modern/src/local-world-save-store.mjs": "3ee319fc3bff4ee61b7e1a51587f48024e539fe1",
  "modern/src/r4-account-world-publisher.mjs": "4a0e482ba26283e9dd55b8c4b1ce7fa35f391c5f",
  "modern/src/r4-account-http.mjs": "1982c0f29f2d87b6283b73be04ba6b27ab36ed86",
  "modern/scripts/dev-local-account.mjs": "7e02c6d140339ef55300e991771ef654d4681cdf",
  "modern/local-ui/account-entry.js": "23d6f29c851cd13e9bd87e4f1fd1f9fb0606c3b0",
  "modern/local-ui/account-entry-client.js": "2989ef9a6a7a607d02388c34a852aba95560835c",
  "modern/local-ui/account-entry.html": "3a49edd6d6e97e14f3a0e3331ef44a6a492167a6",
  "modern/local-ui/style.css": "e7d9799dfc5d69f74452a4a2864ec4800a56d76d",
  "modern/tests/browser/f66-native-account-browser.mjs": "c06c0ff54efc70c69916c1b908eedbc6c67ec9ba"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C190_PINS '+JSON.stringify(pins));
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


test('C190 F183 ordinary mobile browser acquires three starter books, lists inventory and resumes after restart',{timeout:180000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c190-books-'));await mkdir(visual,{recursive:true});
 let child,exited,browser,origin,ctx,page;const posts=[],errors=[],phases=[];
 async function stop(){if(child?.connected)child.disconnect();if(exited){const [code]=await exited;assert.equal(code,0);}child=null;exited=null;}
 t.after(async()=>{try{await browser?.close();await stop();}finally{await rm(dir,{recursive:true,force:true});}});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{cwd:root,env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
  exited=once(child,'exit');child.stderr.resume();let output='',timer;
  try{return await Promise.race([new Promise((resolve,reject)=>{child.stdout.on('data',b=>{output+=b;const m=output.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});exited.then(([code])=>reject(Error('candidate exited '+code)),reject);}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}finally{clearTimeout(timer);}
 }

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
  const l=page.locator('#account-login');await l.locator('[name=ownerName]').fill('c190owner');await l.locator('[name=password]').fill('c190-test-pw');
  await submit(l.locator('button[type=submit]'),'login');await page.locator('#account-owner').waitFor({state:'visible'});
 }
 async function nav(group,target){await click(page.locator('[data-account-group="'+group+'"]'));await click(page.locator('[data-account-owner-target="'+target+'"]'));}
 const stock=(j,id)=>j.warehouse.rows.find(r=>r.itemId===id)?.count??0;
 async function slot(){
  const a=await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(dir,n),'utf8'))));
  const e=a.sort((x,y)=>y.generation-x.generation)[0];assert.equal(e.format,'akimono.local-world-save.v2');return {generation:e.generation,world:JSON.parse(e.world)};
 }
 const bookNames=['藥劑調和入門','皮革加工入門','木工加工入門'];
 const books=[15,16,17];
 const itemRow=name=>page.locator('#account-warehouse-rows tr').filter({has:page.getByText(name,{exact:true})});
 async function capture(label){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:join(visual,label+'.png'),fullPage:true});}
 async function record(label,j){
  const s=await slot();assert.equal(s.world.revision,j.revision);
  assert.equal(s.world.shops[0].money,j.shop.money);assert.deepEqual(s.world.shops[0].showcase,j.shop.showcase);
  assert.deepEqual(books.map(id=>s.world.shops[0].item[id-1]),books.map(id=>stock(j,id)));
  phases.push({label,revision:j.revision,generation:s.generation,money:j.shop.money,time:j.shop.time,books:books.map(id=>stock(j,id)),vouchers:stock(j,79),shelf:j.shop.showcase[0]});
  return s;
 }
 async function inspectBook(j,id){
  const before=await hashes(dir),n=posts.length;
  const name=bookNames[books.indexOf(id)];assert.equal(stock(j,id),1);
  assert.equal(j.useOffers.some(o=>o.itemId===id),false,'current ordinary USE projection excludes this source production book');
  await nav('self','account-warehouse');
  await click(itemRow(name).getByRole('button',{name,exact:true}));
  const detail=page.locator('#account-item-detail');assert.equal(await detail.isVisible(),true);
  assert.equal(await detail.getByRole('heading',{name,exact:true}).isVisible(),true);
  assert.equal(await detail.getByRole('button',{name:'查看物品使用',exact:true}).count(),0);
  assert.equal(await detail.locator('.account-item-use-links button').count(),0);
  assert.equal(await detail.getByRole('button',{name:'陳列',exact:true}).count(),1);
  for(const img of await detail.locator('img').all())await img.evaluate(el=>el.decode());
  assert.deepEqual(await hashes(dir),before);assert.equal(posts.length,n);
  return detail;
 }
 async function listBook(j,id,label){
  const detail=await inspectBook(j,id);
  await capture(label+'-book-detail');
  await detail.locator('select[aria-label="展示架"]').selectOption('0');
  await detail.locator('select[aria-label="標準價格百分比"]').selectOption('100');
  const receipt=await submit(detail.getByRole('button',{name:'陳列',exact:true}),'showcase',{expectedRevision:j.revision,shelf:0,itemId:id,per:100,priceOverride:0});
  assert.equal(receipt.details.displayedItemId,id);assert.equal(receipt.details.unitPrice,25000);
  const after=await get('commerce');assert.equal(after.revision,j.revision+1);assert.equal(after.shop.showcase[0],id);assert.equal(after.shop.prices[0],25000);
  assert.equal(after.shop.money,j.shop.money);assert.equal(after.shop.time,j.shop.time+600);
  assert.deepEqual(books.map(x=>stock(after,x)),[1,1,1]);assert.equal(stock(after,79),0);
  await record(label,after);
  return after;
 }
 await open();
 await click(page.locator('#account-register-open'));const reg=page.locator('#account-register');
 await reg.locator('[name=ownerName]').fill('c190owner');await reg.locator('[name=shopName]').fill('C190 starter shop');await reg.locator('[name=icon]').selectOption('3');await reg.locator('[name=password]').fill('c190-test-pw');await reg.locator('[name=confirmation]').fill('c190-test-pw');
 assert.equal((await submit(reg.locator('button[type=submit]'),'register')).revision,2);
 await login();const initial=await get('commerce');assert.equal(initial.revision,3);assert.equal(stock(initial,79),5);assert.deepEqual(books.map(id=>stock(initial,id)),[0,0,0]);
 const initialDisk=await record('login',initial);
 const gift=initial.useOffers.find(o=>o.itemId===79&&o.useId===1);assert.ok(gift?.canUse&&gift.maxUseCount>=1);
 assert.equal(gift.useName,'交換入門書籍組合');assert.equal(gift.materialRoutes.find(m=>m.itemId===79).required,5);
 await nav('self','account-use');
 const row=page.locator('.account-use-offer').filter({has:page.locator('[data-account-item-id="79"][data-account-use-id="1"]')});
 await click(row.getByRole('button',{name:'查看用途：'+gift.useName,exact:true}));
 await capture('legal-five-voucher-offer');
 if(!gift.singleUseOnly)await row.locator('input[aria-label="自訂數量"]').fill('1');
 const receipt=await submit(row.getByRole('button',{name:'使用',exact:true}),'gift',{expectedRevision:initial.revision,itemId:79,useId:1,requestedCount:1});
 assert.equal(receipt.revision,4);assert.equal(receipt.details.effectiveCount,1);
 let j=await get('commerce');assert.equal(j.revision,4);assert.equal(stock(j,79),0);assert.deepEqual(books.map(id=>stock(j,id)),[1,1,1]);assert.equal(j.shop.money,100000);assert.equal(j.shop.time,initial.shop.time+1800);
 const acquired=await record('three books acquired',j);assert.equal(acquired.generation,initialDisk.generation+1);
 const expected=[...initialDisk.world.shops[0].item];expected[78]-=5;for(const id of books)expected[id-1]++;assert.deepEqual(acquired.world.shops[0].item,expected);
 await inspectBook(j,17);await capture('woodworking-production-boundary');
 j=await listBook(j,15,'listed pharmacy book');
 const saved=await slot(),savedHashes=await hashes(dir);
 const old=(await ctx.cookies()).find(c=>c.name==='akimono_owner');assert.ok(old?.httpOnly);
 await ctx.close();await stop();origin=await boot();assert.deepEqual(await hashes(dir),savedHashes);
 const stale=await fetch(origin+'/api/account/commerce',{headers:{cookie:old.name+'='+old.value}});assert.equal(stale.status,401);
 await open();await login();const reopened=await get('commerce');assert.equal(reopened.revision,j.revision+1);
 assert.deepEqual(reopened.shop,j.shop);assert.deepEqual(reopened.warehouse,j.warehouse);assert.deepEqual(reopened.showcase,j.showcase);
 const restored=await record('reopened same store',reopened);assert.equal(restored.generation,saved.generation+1);assert.equal(restored.world.worldId,saved.world.worldId);
 j=await listBook(reopened,16,'resumed leather book listing');
 const final=await slot();assert.equal(final.generation,restored.generation+1);assert.equal(final.world.worldId,initialDisk.world.worldId);
 assert.deepEqual(final.world.shops[0].item,acquired.world.shops[0].item);assert.deepEqual(final.world.shops[0].exp,acquired.world.shops[0].exp);
 assert.deepEqual(posts,['register','login','gift','showcase','login','showcase'].map(s=>'/api/account/'+s));assert.deepEqual(errors,[]);
 console.log('C190_STARTER_BOOKS '+JSON.stringify({phases,posts:posts.length,ordinaryBrowser:true,actualProcessRestart:true,ownedProductionBooks:books,productionOffersAvailable:false,naturalSaleTested:false,formalPlayerAcceptance:false}));
});
