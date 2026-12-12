import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

// Exact F169 native shelf table, actual legal listing and removal.
const root=resolve(process.env.C175_TARGET),visual=resolve(process.env.C175_VISUAL);
const pins={
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/local-ui/account-entry.js": "c0082ad22a9f5b7d4232c331b70999858f840601",
  "modern/local-ui/account-entry.html": "68169bd20f5332434662d93ae2a618ec9a629045",
  "modern/local-ui/account-entry-client.js": "51acbccf66760d91cc1942f6cd57e9cb3351997b",
  "modern/local-ui/style.css": "a983a373fb12b4f38666e0cb4dc20b79020a30d6",
  "modern/scripts/dev-local-account.mjs": "fe0d5c7e4cf3bde8dbe38338c3927089d31741f6",
  "modern/src/r4-account-http.mjs": "3aecd6b8fa677456e33f4050a2fb555c52c37f88",
  "modern/src/r4-account-world-publisher.mjs": "6f03100dcf4b457b5adb789f4b7196cd9928bab2",
  "modern/src/original-r4-warehouse-view.mjs": "54f25bc2149f90c0b70fe05c57fa32e231b89491",
  "modern/tests/browser/f166-original-home.mjs": "0437933fb6d168d1d51a416391683f1a5b8fec98",
  "modern/tests/browser/f66-native-account-browser.mjs": "0ac89e0f84736fa2ce71679330a3de020687ea97"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C175_PINS '+JSON.stringify(pins));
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


test('C175 exact F169 native shelf table with legal listing and removal',{timeout:180000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c175-shelf-'));await mkdir(visual,{recursive:true});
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
  const l=page.locator('#account-login');await l.locator('[name=ownerName]').fill('c175owner');await l.locator('[name=password]').fill('c175-test-pw');
  await submit(l.locator('button[type=submit]'),'login');await page.locator('#account-owner').waitFor({state:'visible'});
 }
 async function nav(group,target){await click(page.locator('[data-account-group="'+group+'"]'));await click(page.locator('[data-account-owner-target="'+target+'"]'));}
 const stock=(j,id)=>j.warehouse.rows.find(r=>r.itemId===id)?.count??0;
 async function slot(){
  const a=await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(dir,n),'utf8'))));
  const e=a.sort((x,y)=>y.generation-x.generation)[0];assert.equal(e.format,'akimono.local-world-save.v2');return {generation:e.generation,world:JSON.parse(e.world)};
 }

 const money=v=>v.toLocaleString('zh-TW')+' G';
 async function verify(label,expected,listed){
  await nav('self','account-shop-scene');
  const host=page.locator('#account-shop-shelf-host #account-shelves-rows');
  await host.locator('table').waitFor({state:'visible'});
  const initial=await hashes(dir),n=posts.length;
  const j=await get('commerce');assert.equal(j.revision,expected);assert.equal(j.shop.showcaseCount,1);assert.equal(stock(j,79),5);
  assert.equal(j.showcase.source,'r4-frozen-inc-sc.v1');
  const shelf=j.showcase.rows[0],warehouse=j.warehouse.rows.find(r=>r.itemId===79);
  assert.equal(shelf.itemId,listed?79:0);
  const headers=['架No.','商品名','售價','標準價格','販售稅'+j.showcase.taxModeLabel,'庫存數量','本期銷售數','前期銷售數','操作'];
  assert.deepEqual(await host.locator('th').allTextContents(),headers);
  assert.equal(await host.locator('tr').count(),2);
  const expectedCells=listed?['架1','禮物卷',money(j.shop.prices[shelf.shelf]),Number.isSafeInteger(warehouse.standardPrice)?money(warehouse.standardPrice):'',shelf.tax===null?'':money(shelf.tax)+(shelf.taxRate===null?'':'（稅率 '+shelf.taxRate+'%）'),...['count','soldToday','soldYesterday'].map(k=>Number.isSafeInteger(warehouse[k])?String(warehouse[k]):''),'停止陳列']:['架1','無','','','','','','',''];
  assert.deepEqual(await host.locator('tr').nth(1).locator('td').allTextContents(),expectedCells);
  assert.equal(await page.locator('#account-money').innerText(),money(j.shop.money));assert.equal(await page.locator('#account-time').innerText(),j.ownerClock.label);
  assert.equal(await page.locator('#account-scene-empty').isVisible(),false);
  const views=[];
  for(const [device,width,height] of [['desktop',1280,900],['mobile',390,844]]){
   await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page horizontal overflow '+device);
   const bounds=await page.locator('.status-scroll').evaluate(e=>({client:e.clientWidth,scroll:e.scrollWidth,overflow:getComputedStyle(e).overflowX}));
   views.push({device,status:bounds});
   await page.locator('img:visible').evaluateAll(a=>Promise.all(a.map(i=>i.decode())));
   await page.screenshot({path:join(visual,label+'-'+device+'.png'),fullPage:true});
  }
  await nav('self','account-shelves');
  const panel=page.locator('#account-shelves-home #account-shelves-rows');await panel.locator('table').waitFor({state:'visible'});
  assert.equal(await page.locator('#account-shelves-rows').count(),1);
  assert.deepEqual(await panel.locator('th').allTextContents(),headers);
  assert.deepEqual(await panel.locator('tr').nth(1).locator('td').allTextContents(),expectedCells);
  if(listed)await page.screenshot({path:join(visual,'listed-shelf-mobile.png'),fullPage:true});
  assert.equal(posts.length,n);assert.deepEqual(await hashes(dir),initial);assert.deepEqual(await get('commerce'),j);
  phases.push({label,revision:j.revision,cells:expectedCells,views,readOnlyHashes:true});
  return j;
 }
 await open();await click(page.locator('#account-register-open'));const reg=page.locator('#account-register');
 await reg.locator('[name=ownerName]').fill('c175owner');await reg.locator('[name=shopName]').fill('C175 source shop');await reg.locator('[name=icon]').selectOption('25');await reg.locator('[name=password]').fill('c175-test-pw');await reg.locator('[name=confirmation]').fill('c175-test-pw');
 assert.equal((await submit(reg.locator('button[type=submit]'),'register')).revision,2);await login();
 let state=await verify('empty',3,false);
 await nav('self','account-warehouse');
 const row=page.locator('#account-warehouse-rows tr').filter({has:page.getByRole('button',{name:'禮物卷',exact:true})});
 await click(row.getByRole('button',{name:'禮物卷',exact:true}));
 const detail=page.locator('#account-item-detail');
 await detail.locator('select[aria-label="展示架"]').selectOption('0');
 await detail.locator('select[aria-label="標準價格百分比"]').selectOption('110');
 const result=await submit(detail.getByRole('button',{name:'陳列',exact:true}),'showcase',{expectedRevision:state.revision,shelf:0,itemId:79,per:110,priceOverride:0});
 assert.equal(result.revision,4);assert.equal(result.details.unitPrice,11000);
 state=await verify('listed',4,true);assert.equal(state.shop.prices[0],11000);assert.equal((await slot()).world.shops[0].showcase[0],79);
 const removed=await submit(page.locator('#account-shelves-rows').getByRole('button',{name:'停止陳列',exact:true}),'showcase',{expectedRevision:state.revision,shelf:0,itemId:0,per:100,priceOverride:0});
 assert.equal(removed.revision,5);await verify('removed',5,false);assert.equal((await slot()).world.shops[0].showcase[0],0);
 assert.deepEqual(posts,['register','login','showcase','showcase'].map(s=>'/api/account/'+s));assert.deepEqual(errors,[]);
 console.log('C175_SHELF '+JSON.stringify({phases,posts:posts.length,formalPlayerAcceptance:false}));
});
