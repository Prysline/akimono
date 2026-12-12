import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

// Exact F171 native stock filters and lawful tool consumption/restart.
const root=resolve(process.env.C177_TARGET),visual=resolve(process.env.C177_VISUAL);
const pins={
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/local-ui/account-entry.js": "630b7a031b46b904c0ce562b346b184a3dec0908",
  "modern/local-ui/account-entry.html": "28f1b3418643d70ba1bf3efca12b2bf16f88071f",
  "modern/local-ui/account-entry-client.js": "51acbccf66760d91cc1942f6cd57e9cb3351997b",
  "modern/local-ui/style.css": "e1bdef8074c891695e6940b5eb84eedd454ece8a",
  "modern/scripts/dev-local-account.mjs": "fe0d5c7e4cf3bde8dbe38338c3927089d31741f6",
  "modern/src/r4-account-http.mjs": "3aecd6b8fa677456e33f4050a2fb555c52c37f88",
  "modern/src/r4-account-world-publisher.mjs": "6f03100dcf4b457b5adb789f4b7196cd9928bab2",
  "modern/src/original-r4-warehouse-view.mjs": "54f25bc2149f90c0b70fe05c57fa32e231b89491",
  "modern/src/original-r4-stable-showcase-resize-use.mjs": "99a4447535f8966c1a15f873a44ad734410fe9dd",
  "modern/src/local-world-save-store.mjs": "f389494f5d656f92599380244271dcb43353a4de",
  "modern/tests/browser/f66-native-account-browser.mjs": "fccb56c71e0c1b6304eb57339f16711ecf14ec55"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C177_PINS '+JSON.stringify(pins));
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


test('C177 exact F171 stock filters preserve source holdings across legal tool use and restart',{timeout:180000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c177-stock-'));await mkdir(visual,{recursive:true});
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
  const l=page.locator('#account-login');await l.locator('[name=ownerName]').fill('c177owner');await l.locator('[name=password]').fill('c177-test-pw');
  await submit(l.locator('button[type=submit]'),'login');await page.locator('#account-owner').waitFor({state:'visible'});
 }
 async function nav(group,target){await click(page.locator('[data-account-group="'+group+'"]'));await click(page.locator('[data-account-owner-target="'+target+'"]'));}
 const stock=(j,id)=>j.warehouse.rows.find(r=>r.itemId===id)?.count??0;
 async function slot(){
  const a=await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(dir,n),'utf8'))));
  const e=a.sort((x,y)=>y.generation-x.generation)[0];assert.equal(e.format,'akimono.local-world-save.v2');return {generation:e.generation,world:JSON.parse(e.world)};
 }


 async function verifyStock(label,expected){
  await nav('self','account-warehouse');
  const wh=page.locator('#account-warehouse-rows');
  await wh.locator('nav[aria-label="販售商品分類"]').waitFor({state:'visible'});
  const initial=await hashes(dir),n=posts.length,j=await get('commerce');
  assert.equal(j.revision,expected);assert.equal(j.warehouse.blocked,false);
  const storage=j.warehouse.rows.filter(r=>r.storage),sale=j.warehouse.rows.filter(r=>!r.storage);
  const buttons=wh.locator('nav[aria-label="販售商品分類"] button');
  const ids=await buttons.evaluateAll(xs=>xs.map(x=>Number(x.dataset.stockType)));
  assert.deepEqual(ids,[0,...j.warehouse.types.map(x=>x.id)]);
  async function rows(label,expectedRows){
   const region=wh.getByRole('region',{name:label,exact:true});
   assert.equal(await region.count(),expectedRows.length?1:0);
   if(expectedRows.length){
    assert.equal(await region.getAttribute('tabindex'),'0');
    assert.deepEqual(await region.locator('[data-account-item-id]').evaluateAll(xs=>xs.map(x=>Number(x.getAttribute('data-account-item-id')))),expectedRows.map(r=>r.itemId));
    assert.deepEqual(await region.locator('tr td:nth-child(4)').allTextContents(),expectedRows.map(r=>r.count+'／'+r.stockLimit));
   }
  }
  async function filter(id){
   const button=wh.locator('[data-stock-type="'+id+'"]');
   await click(button);assert.equal(await button.getAttribute('aria-pressed'),'true');
   assert.equal(await button.evaluate(e=>document.activeElement===e),true);
   assert.equal(await wh.locator('button[aria-pressed="true"]').count(),1);
   const expectedSale=sale.filter(r=>id===0||r.typeId===id);
   assert.deepEqual(await wh.locator('h4').allTextContents(),storage.length?['● 保管倉庫','● 販賣倉庫']:['● 販賣倉庫']);
   await rows('保管倉庫表格',storage);await rows('販賣倉庫表格',expectedSale);
   assert.equal(await wh.locator('.account-stock-empty').count(),expectedSale.length?0:1);
   if(!expectedSale.length)assert.equal(await wh.locator('.account-stock-empty').innerText(),'沒有庫存');
  }
  for(const id of ids)await filter(id);
  const emptyType=ids.find(id=>id!==0&&!sale.some(r=>r.typeId===id));
  assert.notEqual(emptyType,undefined,'ordinary new shop has a legal empty category');
  await filter(emptyType);await page.screenshot({path:join(visual,label+'-empty-mobile.png'),fullPage:true});
  await filter(0);
  for(const [device,width,height] of [['desktop',1280,900],['mobile',390,844]]){
   await page.setViewportSize({width,height});
   await page.evaluate(()=>window.scrollTo(0,0));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page horizontal overflow '+device);
   await page.locator('img:visible').evaluateAll(a=>Promise.all(a.map(i=>i.decode())));
   await page.screenshot({path:join(visual,label+'-'+device+'.png'),fullPage:true});
  }
  assert.equal(posts.length,n);assert.deepEqual(await hashes(dir),initial);assert.deepEqual(await get('commerce'),j);
  phases.push({label,revision:j.revision,storage:storage.map(r=>[r.itemId,r.count]),sale:sale.map(r=>[r.itemId,r.count]),categories:ids.length,emptyType,readOnlyHashes:true});
  return j;
 }
 await open();await click(page.locator('#account-register-open'));const reg=page.locator('#account-register');
 await reg.locator('[name=ownerName]').fill('c177owner');await reg.locator('[name=shopName]').fill('C177 source stock');await reg.locator('[name=icon]').selectOption('25');await reg.locator('[name=password]').fill('c177-test-pw');await reg.locator('[name=confirmation]').fill('c177-test-pw');
 assert.equal((await submit(reg.locator('button[type=submit]'),'register')).revision,2);await login();
 const before=await verifyStock('initial',3);const beforeDisk=await slot();
 assert.equal(stock(before,63),1);assert.equal(stock(before,79),5);
 const source=await readFile(join(root,'custom/inc-item-data.cgi'),'utf8');
 const item=source.match(/@@ITEM\s+no\s+63\b([\s\S]*?)(?=@@ITEM)/)[1],use=item.split('@@use')[3];
 assert.match(use,/\bprice\s+30000\b/);assert.match(use,/\btime\s+3h\b/);assert.match(use,/\barg\s+nocount/);
 const offer=before.useOffers.find(o=>o.itemId===63&&o.useId===2);
 assert.equal(offer.owned,1);assert.equal(offer.canUse,true);assert.equal(offer.moneyPerUse,30000);assert.equal(offer.timePerUseSeconds,5400);
 await nav('self','account-use');
 const useRow=page.locator('#account-use-rows .postal-field').filter({has:page.getByText(offer.itemName+'：'+offer.useName+'　持有 '+offer.owned+'　費用 '+offer.moneyPerUse+' G／次　時間 '+offer.timePerUseSeconds+' 秒／次',{exact:true})});
 await click(useRow.getByRole('button',{name:'查看用途：'+offer.useName,exact:true}));
 const result=await submit(useRow.getByRole('button',{name:'使用',exact:true}),'use',{expectedRevision:3,itemId:63,useId:2,requestedCount:1});
 assert.equal(result.revision,4);assert.equal(result.details.effectiveCount,1);assert.equal(result.details.moneySpent,30000);assert.equal(result.details.timeSpentSeconds,5400);
 const after=await verifyStock('consumed',4);const afterDisk=await slot();
 assert.equal(stock(after,63),0);assert.equal(stock(after,79),5);assert.equal(after.shop.money,before.shop.money-30000);assert.equal(after.shop.showcaseCount,3);
 assert.equal(afterDisk.generation,beforeDisk.generation+1);assert.equal(afterDisk.world.shops[0].item[62],0);
 await ctx.close();await stop();origin=await boot();assert.deepEqual(await slot(),afterDisk);
 await open();await login();const final=await verifyStock('restarted',5);
 assert.equal(stock(final,63),0);assert.equal(stock(final,79),5);assert.equal(final.shop.money,after.shop.money);assert.equal(final.shop.showcaseCount,3);
 assert.deepEqual(final.warehouse.rows,after.warehouse.rows);
 assert.deepEqual(posts,['register','login','use','login'].map(s=>'/api/account/'+s));assert.deepEqual(errors,[]);
 console.log('C177_STOCK '+JSON.stringify({phases,posts:posts.length,formalPlayerAcceptance:false}));
});
