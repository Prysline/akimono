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
const root=resolve(process.env.C205_TARGET),visual=resolve(process.env.C205_VISUAL);
const pins={
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/tests/original-perl/core-inc-sc.cgi": "2e328443f3f83bd862f56a540e1357b31917651d",
  "modern/tests/original-perl/sc-s.cgi": "0bada620cff769bed782707d61b87e48cce0a58c",
  "modern/local-ui/account-entry.js": "df5e328674b0d8e4764222688855749e60c15202",
  "modern/local-ui/account-entry.html": "97b719d0868a6e8c1f31083d39ba89b41e514e04",
  "modern/local-ui/account-entry-client.js": "e0188f1099ce1e33401d950aea4d3f28fff55dc3",
  "modern/local-ui/style.css": "0948b87bd05b38075e07023dd5be2259f367df3d",
  "modern/scripts/dev-local-account.mjs": "7e02c6d140339ef55300e991771ef654d4681cdf",
  "modern/src/r4-account-http.mjs": "1982c0f29f2d87b6283b73be04ba6b27ab36ed86",
  "modern/src/r4-account-world-publisher.mjs": "9c5ad4e454d167e6318bca5d63a9a46968b01177",
  "modern/src/original-r4-warehouse-view.mjs": "54f25bc2149f90c0b70fe05c57fa32e231b89491",
  "modern/src/original-r4-showcase-view.mjs": "82de0e6404f1fba4624e4612d3913899c3e1d44d",
  "modern/src/original-r4-stable-gift-use.mjs": "56e78fc4e28ea289c6bed8cdc8c5506b70ff6bf7",
  "modern/src/local-world-save-store.mjs": "d554b69749ae43c2e3a6695160f663f6af96adeb",
  "modern/tests/browser/f166-original-home.mjs": "c25af79907221b5b94b6bb753f8afbae0b64dec3",
  "modern/tests/original-perl/core-inc-main.cgi": "5cd020011f6676ec4a8a202ab1bb28b90515ce8d",
  "modern/tests/original-perl/core-item-t.cgi": "ded6d1efc44003b000e4f76562c6eb4ddcda4b29",
  "modern/src/original-r4-discard.mjs": "2c7bbf70e65651b5a81c7eeda212628f8a302592",
  "modern/src/market-buy-core.mjs": "c54874683532cf7eb2842c7fd810bc9246aeffeb"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C205_PINS '+JSON.stringify(pins));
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


test('C205 F195 independent source units and shop scene plus ordinary book restock navigation',{timeout:180000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c205-books-'));await mkdir(visual,{recursive:true});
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
  const l=page.locator('#account-login');await l.locator('[name=ownerName]').fill('c205owner');await l.locator('[name=password]').fill('c205-test-pw');
  await submit(l.locator('button[type=submit]'),'login');await page.locator('#account-owner').waitFor({state:'visible'});
 }
 async function nav(group,target){await click(page.locator('[data-account-group="'+group+'"]'));await click(page.locator('[data-account-owner-target="'+target+'"]'));}
 const stock=(j,id)=>j.warehouse.rows.find(r=>r.itemId===id)?.count??0;
 async function slot(){
  const a=await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(dir,n),'utf8'))));
  const e=a.sort((x,y)=>y.generation-x.generation)[0];assert.equal(e.format,'akimono.local-world-save.v2');return {generation:e.generation,world:JSON.parse(e.world)};
 }

 const source=await readFile(join(root,'modern/tests/original-perl/core-inc-sc.cgi'),'utf8');
 const catalog=await readFile(join(root,'custom/inc-item-data.cgi'),'utf8');
 const sceneSource=await readFile(join(root,'modern/tests/original-perl/core-inc-main.cgi'),'utf8');
 assert.ok(sceneSource.includes('sub DevelopImage')&&sceneSource.includes('next if !$stock;'));
 const bookSource=catalog.match(/@@ITEM\s+no\s+15\b([\s\S]*?)(?=@@ITEM)/)[1].split(/@@use/i)[0];
 assert.match(bookSource,/\bprice\s+25000\b/);assert.match(bookSource,/\bscale\s+本/);
 const blocks=catalog.split(/^@@/m);
 const fallback=blocks.find(b=>b.startsWith('DEFINE')).match(/^\tscale\s+([^\s#]+)/m)[1];
 const sourceScales=Object.fromEntries(blocks.filter(b=>b.startsWith('ITEM')).map(b=>[Number(b.match(/^\tno\s+(\d+)/m)[1]),b.match(/^\tscale\s+([^\s#]+)/m)?.[1]??fallback]));
 const ui=await readFile(join(root,'modern/local-ui/account-entry.js'),'utf8');
 const compiled=JSON.parse(ui.split('\n').find(l=>l.startsWith('const sourceItemDetails=')).match(/Object\.freeze\((\{.*\})\);$/)[1]);
 assert.equal(Object.keys(sourceScales).length,79);assert.equal(Object.keys(compiled).length,79);
 assert.deepEqual(Object.fromEntries(Object.entries(compiled).map(([id,v])=>[id,v[0]])),sourceScales);
 console.log('C205_SOURCE_SCALES '+JSON.stringify({count:79,sourceScales}));
 const voucher=catalog.match(/@@ITEM\s+no\s+79\b([\s\S]*?)(?=@@event)/)[1].split('@@USE')[0];
 assert.match(voucher,/\bprice\s+10000\b/);assert.match(voucher,/\bscale\s+枚/);
 assert.ok(source.includes('GetMoneyString($ITEM->{price})')&&source.includes('($DT->{itemtoday}{$itemno}+0).$scale')&&source.includes('($DT->{itemyesterday}{$itemno}+0).$scale'));
 assert.ok(source.includes('if $stock;')&&source.includes('$stock.$scale')&&source.includes('&item=0&no='));
 const shelf=()=>page.locator('#account-shelves-rows tr').nth(1);
 const shopShelf=()=>page.locator('#account-shop-shelf-host #account-shelves-rows tr').nth(1);
 const capture=async label=>{assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:join(visual,label+'.png'),fullPage:true});};
 const assertReadOnly=async (label,j)=>{
  const before=await hashes(dir),n=posts.length;
  assert.equal(j.shop.showcase[0],79);assert.equal(j.shop.prices[0],11000);
  const detail=page.locator('#account-item-detail');
  for(const [target,selector] of [['account-shop-scene',shopShelf],['account-shelves',shelf]]){
   await nav('self',target);const row=selector(),link=row.locator('.account-shelf-item-link');
   await link.waitFor({state:'visible'});assert.equal(await link.innerText(),'禮物卷');
   assert.equal(await row.locator('td').nth(2).innerText(),'11,000 G');
   assert.equal(await row.locator('td').nth(5).innerText(),'5枚');
   if(target==='account-shop-scene'){assert.equal(await page.locator('#account-scene-items img').count(),1);assert.equal(await page.locator('#account-scene-empty').isVisible(),false);}
   await click(link);await detail.locator('.account-item-title').waitFor({state:'visible'});
   assert.equal(await detail.locator('.account-item-title').getAttribute('aria-label'),'禮物卷');
   await click(detail.locator('.account-item-back').first());
   await link.waitFor({state:'visible'});assert.equal(await link.evaluate(el=>el===document.activeElement),true);
   await capture(label+'-'+target);
   assert.equal(posts.length,n);assert.deepEqual(await hashes(dir),before);
  }
 };
 const depletedViews=[];
 async function inspectDepleted(label,j){
  const before=await hashes(dir),n=posts.length,s=await slot();
  const owner=s.world.shops[0];
  assert.equal(owner.item[78],0);assert.equal(stock(j,79),0);
  assert.equal(j.revision,s.world.revision);assert.equal(j.shop.id,owner.id);
  assert.equal(j.warehouse.blocked,false);assert.equal(j.warehouse.rows.some(x=>x.itemId===79),false);
  assert.equal(j.warehouse.marketItems.length,79);
  const all=j.warehouse.marketItems.find(x=>x.itemId===79);
  const authoritative=[owner.item[78],10000,owner.itemtoday?.[79]??0,owner.itemyesterday?.[79]??0];
  assert.deepEqual([all.count,all.standardPrice,all.soldToday,all.soldYesterday],authoritative);
  assert.equal(all.storage,false);assert.deepEqual(authoritative,[0,10000,0,0]);
  assert.equal(j.shop.showcase[0],79);assert.equal(j.shop.prices[0],11000);
  for(const [target,selector] of [['account-shop-scene',shopShelf],['account-shelves',shelf]]){
   await nav('self',target);const row=selector();await row.waitFor({state:'visible'});
   assert.equal(await row.locator('.account-shelf-item-link').count(),0,'source links only for positive stock');
   assert.equal(await row.locator('td').nth(1).innerText(),'禮物卷');
   assert.equal(await row.locator('td').nth(2).innerText(),'11,000 G');
   assert.equal(await row.getByRole('button',{name:'停止陳列',exact:true}).count(),1);
   const cells=await Promise.all([5,3,6,7].map(i=>row.locator('td').nth(i).innerText()));
   const [stockText,standardPriceText,soldTodayText,soldYesterdayText]=cells;
   assert.deepEqual(cells,['0枚','10,000 G','0枚','0枚'],label+' '+target+' frozen source units');
   if(target==='account-shop-scene'){assert.equal(await page.locator('#account-scene-items img').count(),0);assert.equal(await page.locator('#account-scene-empty').isVisible(),false);}
   // Original source appends scale 枚 to stock and sales. Record literal presentation separately.
   const originalScaleTexts=['0枚','0枚','0枚'];
   const actualScaleTexts=[stockText,soldTodayText,soldYesterdayText];
   const observation={label,target,stockText,standardPriceText,soldTodayText,soldYesterdayText,warehouseRowPresent:false,allItemSource:authoritative,sourceLink:false,removal:true,originalScaleTexts,actualScaleTexts,scaleSuffixMatches:JSON.stringify(originalScaleTexts)===JSON.stringify(actualScaleTexts)};
   depletedViews.push(observation);
   console.log('C205_REPAIRED_VIEW '+JSON.stringify(observation));
   await capture(label+'-'+target);
   assert.equal(posts.length,n);assert.deepEqual(await hashes(dir),before);
  }
 }
 await open();await click(page.locator('#account-register-open'));const reg=page.locator('#account-register');
 await reg.locator('[name=ownerName]').fill('c205owner');await reg.locator('[name=shopName]').fill('C205 source shop');await reg.locator('[name=icon]').selectOption('3');await reg.locator('[name=password]').fill('c205-test-pw');await reg.locator('[name=confirmation]').fill('c205-test-pw');
 assert.equal((await submit(reg.locator('button[type=submit]'),'register')).revision,2);
 await login();const initial=await get('commerce');assert.equal(initial.revision,3);assert.equal(stock(initial,79),5);
 const initialDisk=await slot();
 await nav('self','account-warehouse');const row=page.locator('#account-warehouse-rows tr').filter({has:page.getByRole('button',{name:'禮物卷',exact:true})});
 await click(row.getByRole('button',{name:'禮物卷',exact:true}));
 const detail=page.locator('#account-item-detail');
 await detail.locator('select[aria-label="展示架"]').selectOption('0');await detail.locator('select[aria-label="標準價格百分比"]').selectOption('110');
 const listedReceipt=await submit(detail.getByRole('button',{name:'陳列',exact:true}),'showcase',{expectedRevision:3,shelf:0,itemId:79,per:110,priceOverride:0});assert.equal(listedReceipt.revision,4);
 const listed=await get('commerce');await assertReadOnly('positive',listed);
 const offer=listed.useOffers.find(o=>o.itemId===79&&o.useId===1);assert.ok(offer?.canUse);
 await nav('self','account-use');
 const gift=page.locator('.account-use-offer').filter({has:page.locator('[data-account-item-id="79"][data-account-use-id="1"]')});
 await click(gift.getByRole('button',{name:'查看用途：'+offer.useName,exact:true}));
 if(!offer.singleUseOnly)await gift.locator('input[aria-label="自訂數量"]').fill('1');
 const receipt=await submit(gift.getByRole('button',{name:'使用',exact:true}),'gift',{expectedRevision:4,itemId:79,useId:1,requestedCount:1});
 assert.equal(receipt.revision,5);assert.equal(receipt.details.effectiveCount,1);
 const exhausted=await get('commerce');assert.deepEqual([15,16,17].map(id=>stock(exhausted,id)),[1,1,1]);await inspectDepleted('depleted',exhausted);
 const saved=await slot(),savedHashes=await hashes(dir),old=(await ctx.cookies()).find(c=>c.name==='akimono_owner');assert.ok(old?.httpOnly);
 await ctx.close();await stop();origin=await boot();assert.deepEqual(await hashes(dir),savedHashes);
 const denied=await fetch(origin+'/api/account/commerce',{headers:{cookie:old.name+'='+old.value}});assert.equal(denied.status,401);
 await open();await login();const reopened=await get('commerce');assert.equal(reopened.revision,6);assert.deepEqual(reopened.shop,exhausted.shop);await inspectDepleted('reopened',reopened);
 assert.deepEqual(depletedViews.map(x=>x.scaleSuffixMatches),[true,true,true,true]);
 const reopenedDisk=await slot();assert.equal(reopenedDisk.generation,saved.generation+1);assert.equal(reopenedDisk.world.worldId,initialDisk.world.worldId);
 const removed=await submit(shelf().getByRole('button',{name:'停止陳列',exact:true}),'showcase',{expectedRevision:6,shelf:0,itemId:0,per:100,priceOverride:0});
 assert.equal(removed.revision,7);const final=await get('commerce'),disk=await slot();assert.equal(final.shop.showcase[0],0);assert.equal(final.shop.prices[0],0);assert.equal(final.shop.money,100000);assert.equal(stock(final,79),0);
 assert.deepEqual([15,16,17].map(id=>stock(final,id)),[1,1,1]);assert.deepEqual(disk.world.shops[0].item,saved.world.shops[0].item);assert.equal(disk.generation,7);assert.equal(disk.world.worldId,initialDisk.world.worldId);
 assert.deepEqual(posts,['register','login','showcase','gift','login','showcase'].map(x=>'/api/account/'+x));assert.deepEqual(errors,[]);
 console.log('C205_SHELF_NAV '+JSON.stringify({revision:final.revision,generation:disk.generation,positiveLinkReturnFocusBothViews:true,numericFourFieldsRepaired:true,originalScaleSuffixRepaired:true,knownZeroScene:true,depletedViews,actualProcessRestart:true,ordinaryBrowser:true,formalPlayerAcceptance:false}));
 // New continuation: acquire book by the already completed legal gift; list by native UI,
 // discard and repurchase through normal authenticated HTTP, then verify actual browser links.
 await nav('self','account-warehouse');
 const bookName='藥劑調和入門';
 const bookRow=page.locator('#account-warehouse-rows tr').filter({has:page.getByRole('button',{name:bookName,exact:true})});
 await click(bookRow.getByRole('button',{name:bookName,exact:true}));
 const bookDetail=page.locator('#account-item-detail');
 await bookDetail.locator('select[aria-label="展示架"]').selectOption('0');
 await bookDetail.locator('select[aria-label="標準價格百分比"]').selectOption('110');
 const bookListed=await submit(bookDetail.getByRole('button',{name:'陳列',exact:true}),'showcase',{expectedRevision:7,shelf:0,itemId:15,per:110,priceOverride:0});
 assert.equal(bookListed.revision,8);
 const observations=[],httpPosts=[];
 async function inspectBook(label,count){
  const j=await get('commerce'),s=await slot(),before=await hashes(dir),n=posts.length;
  assert.equal(j.shop.showcase[0],15);assert.equal(j.shop.prices[0],27500);
  assert.equal(s.world.shops[0].item[14],count);assert.equal(s.world.revision,j.revision);
  const item=j.warehouse.marketItems.find(x=>x.itemId===15);
  assert.deepEqual([item.count,item.standardPrice,item.soldToday,item.soldYesterday],[count,25000,0,0]);
  for(const [target,selector] of [['account-shop-scene',shopShelf],['account-shelves',shelf]]){
   await nav('self',target);const row=selector();await row.waitFor({state:'visible'});
   const cells=await Promise.all([3,5,6,7].map(i=>row.locator('td').nth(i).innerText()));
   assert.deepEqual(cells,['25,000 G',count+'本','0本','0本']);
   const link=row.locator('.account-shelf-item-link');
   assert.equal(await link.count(),count?1:0);
   if(target==='account-shop-scene'){
    const sprite=page.locator('#account-scene-items img');
    assert.equal(await sprite.count(),count?1:0);
    assert.equal(await page.locator('#account-scene-empty').isVisible(),false);
    if(count)assert.equal(await sprite.getAttribute('src'),'/assets/image/item-no-15.png');
   }
   if(count){
    await click(link);await bookDetail.locator('.account-item-title').waitFor({state:'visible'});
    assert.equal(await bookDetail.locator('.account-item-title').getAttribute('aria-label'),bookName);
    await click(bookDetail.locator('.account-item-back').first());await link.waitFor({state:'visible'});
    assert.equal(await link.evaluate(el=>el===document.activeElement),true);
   }
   observations.push({label,target,count,scale:'本',cells,link:!!count});
   await capture('book-'+label+'-'+target);
   assert.equal(posts.length,n);assert.deepEqual(await hashes(dir),before);
  }
 }
 async function ordinaryPost(path,body){
  const before=await slot();
  const r=await page.request.post(origin+'/api/account/'+path,{headers:{origin,'content-type':'application/json'},data:body});
  const j=await r.json();assert.equal(r.status(),200,JSON.stringify(j));assert.equal(j.ok,true);
  const after=await slot();assert.equal(after.generation,before.generation+1);assert.equal(after.world.revision,before.world.revision+1);
  httpPosts.push({path,revision:j.revision});await page.reload({waitUntil:'domcontentloaded'});await ready();
  await page.locator('#account-owner').waitFor({state:'visible'});return j;
 }
 await inspectBook('listed',1);
 const discard=await ordinaryPost('discard',{expectedRevision:8,itemId:15,count:1});
 assert.equal(discard.revision,9);assert.equal(discard.details.garbageAdded,5000);
 await inspectBook('empty',0);
 const market=await get('market'),buyOffer=market.offers.find(o=>o.itemId===15&&o.canBuy);
 assert.ok(buyOffer);assert.equal(buyOffer.marketStock,1);assert.equal(buyOffer.price,25000);
 const bought=await ordinaryPost('buy',{expectedRevision:9,itemId:15,requestedCount:1,marketShelf:buyOffer.shelf,expectedPrice:buyOffer.price});
 assert.equal(bought.revision,10);await inspectBook('restocked',1);
 const bookFinal=await slot();assert.equal(bookFinal.world.shops[0].money,75000);
 assert.equal(bookFinal.world.shops[0].trush,5000);assert.equal(bookFinal.world.market.wholesale[14],0);
 assert.equal(bookFinal.world.worldId,initialDisk.world.worldId);
 assert.deepEqual(posts,['register','login','showcase','gift','login','showcase','showcase'].map(x=>'/api/account/'+x));
 assert.deepEqual(errors,[]);
 console.log('C205_BOOK_LINK_RESTOCK '+JSON.stringify({observations,httpPosts,revision:bookFinal.world.revision,generation:bookFinal.generation,cash:75000,garbage:5000,originalShelfPrice:27500,ordinaryHttpMutations:true,browserNavigation:true,formalPlayerAcceptance:false}));

});
