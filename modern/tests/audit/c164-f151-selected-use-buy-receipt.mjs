import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

const root=resolve(process.env.C164_TARGET);
const visual=resolve(process.env.C164_VISUAL);
const pins={
 'modern/local-ui/account-entry.html':'378793896ba5c09023d994fa6a76509a63129943',
 'modern/local-ui/account-entry.js':'c4f3e0149ce471fb468f557a49064b87cca695a0',
 'modern/local-ui/account-entry-client.js':'51acbccf66760d91cc1942f6cd57e9cb3351997b',
 'modern/local-ui/style.css':'862f827b51910ecbd2d6a680737b50a2d3c6e4c2',
 'modern/local-ui/assets/manifest.json':'f9625a37815a117b5065350f4e32459d21a6d25a',
 'modern/scripts/dev-local-account.mjs':'fe0d5c7e4cf3bde8dbe38338c3927089d31741f6',
 'modern/src/r4-account-http.mjs':'3aecd6b8fa677456e33f4050a2fb555c52c37f88',
 'modern/src/r4-account-world-publisher.mjs':'0050e79d49c83363f0a826de7e71874549e60c51',
 'custom/inc-item-data.cgi':'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',
 'modern/tests/browser/f66-native-account-browser.mjs':'f12569a2f6939ff759838b4ee639b1c16ff61ff6',
 'modern/src/original-r4-stable-registration-play.mjs':'15c415d2e3f9c2fb9f1dec75267792febb878ac4',
 'modern/src/original-r4-independent-world-disk.mjs':'248a4b57468e7e1c61074668997c07d66da04fb4',
 'modern/src/original-r4-warehouse-view.mjs':'345d41af9a6ae0a9a79c8d7618515cc4b3558d76'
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
test('C164 F151 selected USE, purchase confirmation and committed receipt via legal inventory',{timeout:240000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c164-player-'));
 await mkdir(visual,{recursive:true});
 let child,exited,browser,origin,page,context,mobile=true,stage='boot';
 const posts=[],pageErrors=[],assetErrors=[];
 async function stop(){if(child?.connected)child.disconnect();if(exited)await exited;child=null;exited=null;}
 t.after(async()=>{if(browser)await browser.close();await stop();await rm(dir,{recursive:true,force:true});});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{cwd:root,env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0',AKIMONO_REVIEWED_OWNER_INFORMATION:'1'},stdio:['ignore','pipe','pipe','ipc']});
  exited=once(child,'exit');child.stderr.resume();
  let out='',timer;
  try{return await Promise.race([new Promise((resolve,reject)=>{
   child.stdout.on('data',b=>{out+=b;const m=out.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
   exited.then(([code])=>reject(Error('candidate exited '+code)),reject);
  }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}
  finally{clearTimeout(timer);}
 }
 const act=async locator=>{assert.equal(await locator.count(),1);await locator.waitFor({state:'visible'});assert.ok(await locator.isEnabled());await (mobile?locator.tap():locator.click());};
 const ready=()=>page.waitForFunction(()=>!document.getElementById('account-refresh').disabled);
 async function open(){
  page=await context.newPage();
  page.on('pageerror',e=>pageErrors.push(e.message));
  page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
  page.on('response',r=>{if(new URL(r.url()).pathname.startsWith('/assets/')&&r.status()>=400)assetErrors.push(r.status());});
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.locator('#account-guest').waitFor({state:'visible'});await ready();
 }
 async function shot(name){await page.screenshot({path:join(visual,name+'.png')});}
 async function submit(button,endpoint,body){
  const pending=page.waitForResponse(r=>r.url()===origin+'/api/account/'+endpoint&&r.request().method()==='POST');
  await act(button);const r=await pending;const j=await r.json();
  assert.equal(r.status(),200,stage+' '+j.code);assert.equal(j.ok,true);
  if(body){assert.deepEqual(r.request().postDataJSON(),body);assert.equal(j.revision,body.expectedRevision+1);assert.equal(j.details.shopId,100);}
  await ready();return j;
 }
 async function nav(group,target){
  await act(page.locator('[data-account-group="'+group+'"]'));
  await act(page.locator('[data-account-owner-target="'+target+'"]'));
 }
 const read=async()=>{
  const r=await page.request.get(origin+'/api/account/commerce');
  assert.equal(r.status(),200);const j=await r.json();assert.equal(j.shop.id,100);
  assert.equal(await page.locator('#account-status-shop').innerText(),j.shop.shopName);
  assert.equal(await page.locator('#account-status-money').innerText(),j.shop.money.toLocaleString('zh-TW')+' G');
  assert.equal(await page.locator('#account-status-time').innerText(),j.ownerClock.label);
  assert.equal(j.warehouse.source,'r4-frozen-owner-warehouse.v1');
  assert.equal(j.warehouse.marketItems.length,79);
  assert.equal(new Set(j.warehouse.marketItems.map(x=>x.itemId)).size,79);
  return j;
 };
 const itemRow=name=>page.locator('#account-warehouse-rows tr').filter({has:page.getByText(name,{exact:true})});
 const useRow=o=>page.locator('#account-use-rows .postal-field').filter({has:page.getByText(o.itemName+'：'+o.useName+'　持有 '+o.owned+'　費用 '+o.moneyPerUse+' G／次　時間 '+o.timePerUseSeconds+' 秒／次',{exact:true})});
 const stock=(j,id)=>j.warehouse.rows.find(r=>r.itemId===id)?.count??0;
 const slots=async()=>{
  const rs=await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(dir,n),'utf8'))));
  const e=rs.sort((a,b)=>b.generation-a.generation)[0];assert.equal(e.format,'akimono.local-world-save.v2');
  return {generation:e.generation,world:JSON.parse(e.world)};
 };
 const phases=[];
 async function record(label,j){const s=await slots();assert.equal(s.world.revision,j.revision);assert.equal(s.world.shops[0].money,j.shop.money);phases.push({label,revision:j.revision,generation:s.generation,cash:j.shop.money,remaining:j.ownerClock.remainingSeconds,map:stock(j,9),gift:stock(j,79),shelves:j.shop.showcaseCount});}
 async function login(){
  await page.locator('#account-login input[name=ownerName]').fill('c154owner');
  await page.locator('#account-login input[name=password]').fill('c154-test-pw');
  return submit(page.locator('#account-login button[type=submit]'),'login');
 }
 const detailsProof=[];
 async function detailFromWarehouse(name,id,j){
  await nav('self','account-warehouse');
  const row=itemRow(name),direct=row.getByRole('button',{name,exact:true});
  const source=j.warehouse.rows.find(r=>r.itemId===id),detail=j.warehouse.marketItems.find(r=>r.itemId===id);
  assert.ok(source&&detail&&source.count>0);
  assert.equal(detail.count,source.count);
  assert.equal(detail.storage,source.storage);
  assert.equal(source.itemLink.no,id);
  const before=await inventory(dir),n=posts.length;
  await act(direct);
  const pane=page.locator('#account-item-detail');
  assert.equal(await pane.isVisible(),true);
  assert.equal(await pane.getByRole('heading',{name,exact:true}).count(),1);
  assert.equal(await page.locator('[data-account-page="stock"]').isVisible(),false);
  const titleArt=pane.locator('.account-item-title .account-item-art'),category=pane.locator('.account-item-category');
  assert.equal(await titleArt.getAttribute('src'),'/assets/image/item-no-'+id+'.png');
  assert.equal(await category.getAttribute('src'),'/assets/image/item-type'+source.typeId+'.png');
  const fact=label=>pane.locator('.account-item-facts tr').filter({has:page.getByRole('rowheader',{name:label,exact:true})}).locator('td');
  const money=v=>v===null?'—':v.toLocaleString('zh-TW')+' G';
  assert.equal(await fact('庫存').innerText(),detail.count+' '+(id===79?'枚':'份')+'／'+detail.stockLimit);
  assert.equal(await fact('標準價格').innerText(),money(detail.standardPrice));
  assert.equal(await fact('維護費').innerText(),money(detail.compiledCost));
  assert.equal(await fact('說明').innerText(),id===79?'得到你想要的！':'可以採集各種礦物');
  // Frozen #9 flag noshowcase includes s; #79 has no storage flag.
  assert.equal(source.storage,id===9);
  assert.ok(detail.graphDisplay);
  if(source.storage){
   for(const label of ['市價','最低價','最高價','供需','本期／前期銷售數'])assert.equal(await fact(label).count(),0,label);
  }else{
   assert.equal(await fact('市價').innerText(),detail.marketPrice===null?'沒有販售店舖':money(detail.marketPrice));
   if(detail.marketPrice!==null){
    assert.equal(await fact('最低價').innerText(),money(detail.lowestPrice));
    assert.equal(await fact('最高價').innerText(),money(detail.highestPrice));
   }else{
    assert.equal(await fact('最低價').count(),0);assert.equal(await fact('最高價').count(),0);
   }
   assert.equal(await fact('本期／前期銷售數').innerText(),source.soldToday+'／'+source.soldYesterday);
   const graph=fact('供需').locator('.source-market-graph');
   assert.equal(await graph.getAttribute('aria-label'),detail.graphDisplay.text);
   assert.deepEqual(await graph.locator('img').evaluateAll(imgs=>imgs.map(i=>[i.getAttribute('src'),i.width,i.height])),
     detail.graphDisplay.segments.filter(s=>s.kind==='image').map(s=>['/assets/image/'+s.asset,Math.max(0,s.width),s.height]));
  }
  for(const img of await pane.locator('img').all())await img.evaluate(i=>i.decode());
  assert.deepEqual(await pane.locator('.account-item-operation button[type="submit"]').allTextContents(),id===79?['陳列','丟棄']:['丟棄']);
  if(id===79){
   assert.deepEqual(await pane.locator('select[aria-label="展示架"] option').evaluateAll(opts=>opts.map(o=>o.value)),j.showcase.rows.map(r=>String(r.shelf)));
   assert.deepEqual(await pane.locator('select[aria-label="標準價格百分比"] option').evaluateAll(opts=>opts.map(o=>o.value)),['50','60','70','80','90','100','110','120']);
  }
  const bounds=await pane.evaluate(el=>({width:innerWidth,client:el.clientWidth,scroll:el.scrollWidth,left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right}));
  assert.ok(bounds.scroll<=bounds.client+1&&bounds.left>=-1&&bounds.right<=bounds.width+1,JSON.stringify(bounds));
  assert.equal(bounds.width,390);
  const named=j.useOffers.filter(o=>o.itemId===id);
  assert.deepEqual(await pane.locator('.account-item-use-links button').allTextContents(),named.map(o=>'● '+o.useName+(o.canUse?'':'（目前不可使用）')));
  const links={};
  for(const [section,label,offers] of [['account-use','查看物品使用',j.useOffers],['account-market','查看市場商品',j.marketOffers?.filter(o=>o.marketStock>0)]]){
   const expected=offers?.some(o=>o.itemId===id)??false;
   assert.equal(await pane.getByRole('button',{name:label,exact:true}).count(),expected?1:0);
   links[section]=expected;
  }
  await shot('mobile-item-'+id+'-detail-actions');
  await act(pane.getByRole('button',{name:'返回倉庫',exact:true}));
  assert.equal(await pane.isVisible(),false);assert.equal(await pane.evaluate(el=>el.childElementCount),0);
  assert.equal(await direct.evaluate(el=>document.activeElement===el),true);
  assert.equal(posts.length,n);assert.deepEqual(await inventory(dir),before);
  await act(direct);
  assert.equal(await pane.isVisible(),true);
  assert.equal(posts.length,n);assert.deepEqual(await inventory(dir),before);
  detailsProof.push({id,name,revision:j.revision,viewport:bounds.width,bounds,links,storage:source.storage,displayedGraph:source.storage?null:detail.graphDisplay.text,namedUseIds:named.map(o=>o.useId),readOnlyOpeningAndReturn:true});
  return {pane,row,before,n,links};
 }
 async function use(j,id,useId,endpoint){
  if(id===79){
   const d=await detailFromWarehouse('禮物卷',79,j);
   assert.equal(d.links['account-use'],true);
   const selected=j.useOffers.find(o=>o.itemId===id&&o.useId===useId);
   assert.ok(selected?.canUse);
   await act(d.pane.locator('.account-item-use-links').getByRole('button',{name:'● '+selected.useName,exact:true}));
   assert.equal(await page.locator('#account-use').isVisible(),true);
   assert.equal(await d.pane.isVisible(),false);
   assert.equal(await d.pane.evaluate(el=>el.childElementCount),0);
   assert.equal(await page.locator('#account-use-rows [data-account-item-id="79"][data-account-use-id="'+useId+'"]').evaluate(el=>document.activeElement===el),true);
   assert.equal(posts.length,d.n);assert.deepEqual(await inventory(dir),d.before);
   const useHost=page.locator('#account-use-rows'),detail=useHost.locator('.account-use-detail:visible');
   assert.equal(await detail.count(),1);
   assert.equal(await useHost.locator('.account-use-offer:visible').count(),1);
   const fact=key=>detail.getByRole('rowheader',{name:key,exact:true}).locator('..').locator('td');
   for(const [key,value] of [['用途',selected.useName],['費用',selected.moneyPerUse+' G／次'],['時間',selected.timePerUseSeconds+' 秒／次'],['持有',selected.itemName+' '+selected.owned]])
    assert.equal(await fact(key).innerText(),value);
   assert.deepEqual((await detail.locator('.account-use-materials tr').allTextContents()).slice(1),selected.materialRoutes.map(m=>m.name+String(m.required)+String(m.owned)+String(m.missing)));
   assert.equal(await detail.getByRole('button',{name:'使用',exact:true}).count(),1);
   assert.ok(await detail.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await shot('mobile-item-79-use-selected');
   await act(detail.getByRole('button',{name:'返回物品使用清單',exact:true}));
   assert.equal(await useHost.locator('.account-use-detail:visible').count(),0);
   const reopen=useHost.getByRole('button',{name:'查看用途：'+selected.useName,exact:true});
   assert.equal(await reopen.evaluate(el=>document.activeElement===el),true);
   assert.equal(posts.length,d.n);assert.deepEqual(await inventory(dir),d.before);
   await act(reopen);assert.equal(await useHost.locator('.account-use-detail:visible').count(),1);
   assert.equal(posts.length,d.n);assert.deepEqual(await inventory(dir),d.before);
  }else await nav('self','account-use');
  const o=j.useOffers.find(o=>o.itemId===id&&o.useId===useId);
  assert.ok(o?.canUse&&o.maxUseCount>=1);
  const row=useRow(o);assert.equal(await row.count(),1);
  if(!o.singleUseOnly)await row.locator('input[aria-label="自訂數量"]').fill('1');
  return submit(row.getByRole('button',{name:'使用',exact:true}),endpoint,{expectedRevision:j.revision,itemId:id,useId,requestedCount:1});
 }
 try{
  origin=await boot();browser=await chromium.launch({headless:true});
  context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await open();
  assert.equal(await page.evaluate(()=>navigator.maxTouchPoints>0),true);assert.deepEqual(page.viewportSize(),{width:390,height:844});
  await shot('01-mobile-guest');
  stage='mobile registration';
  await act(page.locator('#account-register-open'));
  await page.locator('#account-register input[name=ownerName]').fill('c154owner');
  await page.locator('#account-register input[name=shopName]').fill('C154 mobile shop');
  await page.locator('#account-register select[name=icon]').selectOption('3');
  await page.locator('#account-register input[name=password]').fill('c154-test-pw');
  await page.locator('#account-register input[name=confirmation]').fill('c154-test-pw');
  assert.equal((await submit(page.locator('#account-register button[type=submit]'),'register')).revision,2);
  stage='mobile login';assert.equal((await login()).revision,3);
  await page.locator('#account-owner').waitFor({state:'visible'});await page.locator('#account-shop-art').waitFor({state:'visible'});
  let state=await read();assert.equal(stock(state,79),5);assert.equal(state.shop.money,100000);await record('login',state);
  await shot('02-mobile-owner');
  stage='warehouse hotspot';await act(page.locator('#account-scene-stock'));
  assert.ok(await page.locator('#account-warehouse').isVisible());assert.equal(await page.locator('#account-shop-scene').isVisible(),false);
  assert.equal(await itemRow('禮物卷').getByRole('button',{name:'禮物卷',exact:true}).count(),1);
  await shot('03-mobile-warehouse');
  stage='first legal gift map';
  await use(state,79,0,'gift');state=await read();
  assert.equal(stock(state,9),1);assert.equal(stock(state,79),3);await record('gift-first',state);
  stage='second legal gift map';
  await use(state,79,0,'gift');state=await read();
  for(const id of [9,12,14])assert.equal(stock(state,id),2);
  assert.equal(stock(state,79),1);await record('gift-second',state);
  stage='denied named USE remains read only';
  const deniedOffer=state.useOffers.find(o=>o.itemId===79&&o.useId===0);
  assert.equal(deniedOffer.canUse,false);assert.equal(deniedOffer.maxUseCount,0);
  const deniedDetail=await detailFromWarehouse('禮物卷',79,state);
  await act(deniedDetail.pane.locator('.account-item-use-links').getByRole('button',{name:'● '+deniedOffer.useName+'（目前不可使用）',exact:true}));
  const deniedUse=page.locator('#account-use-rows .account-use-detail:visible');
  assert.equal(await deniedUse.count(),1);
  assert.equal(await deniedUse.getByRole('heading',{name:deniedOffer.useName,exact:true}).count(),1);
  assert.equal(await deniedUse.locator('form').count(),0);
  assert.ok((await deniedUse.innerText()).includes(deniedOffer.reason));
  await shot('mobile-denied-use');
  await act(deniedUse.getByRole('button',{name:'返回物品使用清單',exact:true}));
  assert.equal(posts.length,deniedDetail.n);assert.deepEqual(await inventory(dir),deniedDetail.before);
  stage='partial legal discard from detail';
  const d=await detailFromWarehouse('到附近礦山的地圖',9,state);
  assert.equal(d.links['account-market'],false);
  assert.equal(await d.pane.getByRole('button',{name:'陳列',exact:true}).count(),0);
  await d.pane.locator('input[aria-label="自訂數量"]').fill('1');
  const discarded=await submit(d.pane.getByRole('button',{name:'丟棄',exact:true}),'discard',{expectedRevision:state.revision,itemId:9,count:1});
  assert.equal(discarded.details.stockAfter,1);assert.equal(discarded.details.discardedCount,1);
  assert.equal(await d.pane.isVisible(),false);assert.equal(await d.pane.evaluate(el=>el.childElementCount),0);
  state=await read();assert.equal(stock(state,9),1);await record('partial-discard',state);
  const offer=state.marketOffers.find(x=>x.itemId===9);
  assert.ok(offer?.canBuy&&offer.price>0&&offer.marketStock>0);assert.equal(offer.owned,1);
  stage='positive detail market link and exact row';
  const positive=await detailFromWarehouse('到附近礦山的地圖',9,state);
  assert.equal(positive.links['account-market'],true);
  await shot('mobile-positive-detail-market-link');
  await act(positive.pane.getByRole('button',{name:'查看市場商品',exact:true}));
  assert.equal(await page.locator('#account-market').isVisible(),true);
  assert.equal(await positive.pane.isVisible(),false);assert.equal(await positive.pane.evaluate(el=>el.childElementCount),0);
  const host=page.locator('#account-market-rows');
  const market=host.locator('.account-market-table tr[data-market-item="9"][data-market-shelf="'+offer.shelf+'"]');
  const link=market.getByRole('button',{name:offer.name,exact:true});
  const row=host.locator('.account-market-detail[data-market-item="9"][data-market-shelf="'+offer.shelf+'"]');
  assert.equal(await row.isVisible(),true);
  assert.equal(await host.locator('.account-market-detail:visible').count(),1);
  assert.equal(await host.locator('.account-market-list').isVisible(),false);
  assert.equal(await row.getByRole('heading',{name:'購買',exact:true}).evaluate(el=>document.activeElement===el),true);
  const fact=key=>row.getByRole('rowheader',{name:key,exact:true}).locator('..').locator('td');
  for(const [key,value] of [['店名','市場'],['商品',offer.name],['說明','可以採集各種礦物'],['價格','@'+offer.price+' G'],['販售庫存數',offer.marketStock+'份'],['自店持有數',offer.owned+'份']])
   assert.equal(await fact(key).innerText(),value);
  if(offer.form?.available)assert.deepEqual(await row.locator('select option').evaluateAll(opts=>opts.map(o=>[o.value,o.textContent])),[['0','請選擇'],...offer.form.options.map(o=>[String(o.count),o.label])]);
  assert.equal(posts.length,positive.n);assert.deepEqual(await inventory(dir),positive.before);
  assert.equal((await read()).revision,state.revision);
  assert.equal(await host.locator('.account-market-receipt').count(),0);
  await shot('mobile-positive-buy-confirmation');
  await act(row.getByRole('button',{name:'返回市場',exact:true}).first());
  assert.equal(await row.isVisible(),false);assert.equal(await host.locator('.account-market-list').isVisible(),true);
  assert.equal(await link.evaluate(el=>document.activeElement===el),true);
  assert.equal(await market.locator('td').nth(1).innerText(),'@'+offer.price+' G');
  assert.equal(await market.locator('td').nth(2).innerText(),'剩下'+offer.marketStock+'份');
  assert.equal(await market.locator('td').nth(3).innerText(),'持有'+offer.owned+'份');
  assert.equal(await market.locator('img.account-item-art').count(),1);
  await market.locator('img.account-item-art').evaluate(img=>img.decode());
  assert.equal(posts.length,positive.n);assert.deepEqual(await inventory(dir),positive.before);
  await shot('mobile-market-return');
  await act(link);
  assert.equal(await row.isVisible(),true);assert.equal(await host.locator('.account-market-detail:visible').count(),1);
  assert.equal(await host.locator('.account-market-receipt').count(),0);
  assert.equal(posts.length,positive.n);assert.deepEqual(await inventory(dir),positive.before);
  stage='buy through exact confirmation';
  await row.locator('input[aria-label="自訂數量"]').fill('1');
  const command={expectedRevision:state.revision,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price};
  const cash=state.shop.money,result=await submit(row.getByRole('button',{name:'購買',exact:true}),'buy',command);
  assert.equal(result.details.totalPaid,offer.price);
  state=await read();assert.equal(state.shop.money,cash-offer.price);assert.equal(stock(state,9),2);await record('linked-buy',state);
  const afterOffer=state.marketOffers.find(o=>o.itemId===9);
  assert.equal(afterOffer?.marketStock??0,offer.marketStock-1);
  const receipt=host.locator('.account-market-receipt');
  assert.equal(await receipt.count(),1);assert.equal(await receipt.isVisible(),true);
  assert.equal(await host.locator('.account-market-detail:visible').count(),0);
  assert.ok((await receipt.innerText()).includes('購買市場的'+offer.name+result.details.purchasedCount+'份'));
  assert.ok((await receipt.innerText()).includes('合計 '+result.details.totalPaid+' G'));
  assert.ok((await receipt.innerText()).includes('消費時間 '+result.details.timeConsumedSeconds+' 秒'));
  assert.ok((await receipt.innerText()).includes('本次已提交版本：'+result.revision));
  const receiptHashes=await inventory(dir),receiptPosts=posts.length;
  await shot('mobile-buy-committed-receipt');
  await act(receipt.getByRole('button',{name:'去倉庫',exact:true}));
  assert.equal(await receipt.count(),0);assert.equal(await page.locator('#account-warehouse').isVisible(),true);
  assert.equal(posts.length,receiptPosts);assert.deepEqual(await inventory(dir),receiptHashes);
  const after=await detailFromWarehouse('到附近礦山的地圖',9,state);
  assert.equal(after.links['account-market'],offer.marketStock>1);
  await shot('mobile-after-linked-buy-detail');
  const beforeDenied=await inventory(dir);
  const stale=await page.request.post(origin+'/api/account/buy',{headers:{origin},data:command});
  assert.ok(stale.status()>=400&&stale.status()<500);assert.equal((await stale.json()).ok,false);assert.deepEqual(await inventory(dir),beforeDenied);
  stage='logout while detail open';
  await submit(page.locator('#account-logout'),'logout');await page.locator('#account-guest').waitFor({state:'visible'});
  assert.equal(await after.pane.isVisible(),false);assert.equal(await after.pane.evaluate(el=>el.childElementCount),0);
  assert.equal((await page.request.get(origin+'/api/account/commerce')).status(),401);
  assert.deepEqual(posts,['register','login','gift','gift','discard','buy','logout'].map(x=>'/api/account/'+x));
  assert.deepEqual(pageErrors,[]);assert.deepEqual(assetErrors,[]);
  console.log('C164_PLAYER '+JSON.stringify({phases,detailsProof,positiveMarketLink:true,focusedItemId:9,namedUseNavigation:true,deniedUseNoForm:true,exactConfirmation:true,committedReceipt:true,receiptReturnReadOnly:true,ownerInformationReview:true,offer,paid:result.details.totalPaid,postPurchaseMarketStock:afterOffer?.marketStock??0,actualTouch:true,uiPosts:posts.length,formalPlayerAcceptance:false}));
 }catch(e){console.error('C164 stage='+stage);throw e;}
});
