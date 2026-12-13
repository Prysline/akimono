import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

const root=resolve(process.env.C166_TARGET);
const visual=resolve(process.env.C166_VISUAL);
const pins={
  "modern/local-ui/account-entry.html": "378793896ba5c09023d994fa6a76509a63129943",
  "modern/local-ui/account-entry.js": "c5f856dedc40a899cd83c97d8581adf460187d89",
  "modern/local-ui/account-entry-client.js": "51acbccf66760d91cc1942f6cd57e9cb3351997b",
  "modern/local-ui/style.css": "59923d863dd1c8f308fa6c0c5bbe27c693bf2742",
  "modern/local-ui/assets/manifest.json": "f9625a37815a117b5065350f4e32459d21a6d25a",
  "modern/scripts/dev-local-account.mjs": "fe0d5c7e4cf3bde8dbe38338c3927089d31741f6",
  "modern/src/r4-account-http.mjs": "3aecd6b8fa677456e33f4050a2fb555c52c37f88",
  "modern/src/r4-account-world-publisher.mjs": "0050e79d49c83363f0a826de7e71874549e60c51",
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/tests/browser/f66-native-account-browser.mjs": "d61281685f7f1b81e464524de1fdffa17217ca34",
  "modern/src/original-r4-stable-registration-play.mjs": "15c415d2e3f9c2fb9f1dec75267792febb878ac4",
  "modern/src/original-r4-independent-world-disk.mjs": "248a4b57468e7e1c61074668997c07d66da04fb4",
  "modern/src/original-r4-warehouse-view.mjs": "345d41af9a6ae0a9a79c8d7618515cc4b3558d76",
  "modern/src/b-account-street-lists.mjs": "a42a5d1d7b2d9ff89c65ea1b9f1c145c80d60dfb",
  "modern/tests/original-perl/core-shop-c.cgi": "2cfdc8acbae1b2259cbf966d8e490b6a6329355f",
  "modern/tests/original-perl/pinned-street-shop-page.cgi": "aa8b04dcec124276cb5b4eeeba650137b4449779"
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
test('C166 F152 legal listing, category exclusion, survey graph and actual market purchase',{timeout:240000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c166-player-'));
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
  await page.locator('#account-login input[name=ownerName]').fill('c166owner');
  await page.locator('#account-login input[name=password]').fill('c166-test-pw');
  return submit(page.locator('#account-login button[type=submit]'),'login');
 }

 async function detail(name){
  await nav('self','account-warehouse');
  await act(itemRow(name).getByRole('button',{name,exact:true}));
  const panel=page.locator('#account-item-detail');await panel.waitFor({state:'visible'});return panel;
 }
 async function gift(state){
  const offer=state.useOffers.find(o=>o.itemId===79&&o.useId===0);
  assert.ok(offer?.canUse);
  const panel=await detail('禮物卷');
  await act(panel.getByRole('button',{name:'● '+offer.useName,exact:true}));
  const row=useRow(offer);assert.equal(await row.count(),1);
  if(!offer.singleUseOnly)await row.locator('input[aria-label="自訂數量"]').fill('1');
  return submit(row.getByRole('button',{name:'使用',exact:true}),'gift',{expectedRevision:state.revision,itemId:79,useId:0,requestedCount:1});
 }
 async function get(endpoint){const r=await page.request.get(origin+'/api/account/'+endpoint);assert.equal(r.status(),200,endpoint);return r.json();}
 async function getByAction(path,button){
  const pending=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/account/'+path&&r.request().method()==='GET');
  await act(button);const response=await pending;assert.equal(response.status(),200);return response.json();
 }
 const street=()=>page.locator('#account-street-lists-panel');
 const survey=()=>page.locator('#account-survey-panel');
 const money=v=>v===null?'':v.toLocaleString('zh-TW')+' G';
 async function category(id){
  const dto=await getByAction('street-lists',street().locator('[data-source-type="'+id+'"]'));
  await street().locator('[data-source-type="'+id+'"][aria-pressed="true"]').waitFor();
  assert.equal(dto.filters.tp,id);assert.equal(dto.filters.itn,0);assert.equal(dto.revision,(await read()).revision);
  assert.equal(await street().locator('tr').count(),dto.products.rows.length);
  return dto;
 }
 try{
  origin=await boot();browser=await chromium.launch({headless:true});
  context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await open();assert.equal(await page.evaluate(()=>navigator.maxTouchPoints>0),true);
  stage='registration and initial empty street';
  await act(page.locator('#account-register-open'));
  await page.locator('#account-register input[name=ownerName]').fill('c166owner');
  await page.locator('#account-register input[name=shopName]').fill('C166 mobile shop');
  await page.locator('#account-register select[name=icon]').selectOption('25');
  await page.locator('#account-register input[name=password]').fill('c166-test-pw');
  await page.locator('#account-register input[name=confirmation]').fill('c166-test-pw');
  assert.equal((await submit(page.locator('#account-register button[type=submit]'),'register')).revision,2);
  assert.equal((await login()).revision,3);await page.locator('#account-owner').waitFor({state:'visible'});
  let state=await read();assert.equal(stock(state,79),5);await record('login',state);
  await nav('trade','account-street-lists-open');
  await street().locator('[data-source-type="0"][aria-pressed="true"]').waitFor();
  assert.equal(await street().locator('tr').count(),0);
  const initial=await get('street-lists?tp=0');assert.equal(initial.products.rows.length,0);
  assert.deepEqual(await street().locator('[data-source-type] span').allTextContents(),initial.typeChoices.map(c=>c.name));
  stage='legal gifts and positive market transaction';
  await gift(state);state=await read();assert.equal(stock(state,9),1);
  await gift(state);state=await read();assert.equal(stock(state,9),2);assert.equal(stock(state,79),1);
  const mapDetail=await detail('到附近礦山的地圖');
  await mapDetail.locator('input[aria-label="自訂數量"]').fill('1');
  await submit(mapDetail.getByRole('button',{name:'丟棄',exact:true}),'discard',{expectedRevision:state.revision,itemId:9,count:1});
  state=await read();assert.equal(stock(state,9),1);await record('discard',state);
  const offer=state.marketOffers.find(o=>o.itemId===9);assert.ok(offer?.canBuy&&offer.price>0&&offer.marketStock>0);
  await nav('trade','account-market');
  const market=page.locator('#account-market-rows');
  await act(market.locator('tr[data-market-item="9"][data-market-shelf="'+offer.shelf+'"]').getByRole('button',{name:offer.name,exact:true}));
  const confirm=market.locator('.account-market-detail:visible');
  await confirm.locator('input[aria-label="自訂數量"]').fill('1');
  const paid=await submit(confirm.getByRole('button',{name:'購買',exact:true}),'buy',{expectedRevision:state.revision,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
  const cash=state.shop.money;state=await read();assert.equal(state.shop.money,cash-offer.price);assert.equal(paid.details.totalPaid,offer.price);assert.equal(stock(state,9),2);
  await record('purchase',state);
  stage='legal gift listing at 110 percent';
  const giftDetail=await detail('禮物卷');
  await giftDetail.locator('select[aria-label="展示架"]').selectOption('0');
  await giftDetail.locator('select[aria-label="標準價格百分比"]').selectOption('110');
  const listing=await submit(giftDetail.getByRole('button',{name:'陳列',exact:true}),'showcase',{expectedRevision:state.revision,shelf:0,itemId:79,per:110,priceOverride:0});
  state=await read();assert.equal(state.shop.showcase[0],79);assert.equal(state.shop.prices[0],listing.details.unitPrice);await record('listed',state);
  const before=await inventory(dir),n=posts.length;
  await nav('trade','account-street-lists-open');
  await street().locator('[data-source-type="0"][aria-pressed="true"]').waitFor();
  const raw=await get('street-lists?tp=0');
  assert.equal(raw.revision,state.revision);assert.equal(raw.products.rows.length,1);assert.equal(raw.peerPurchaseAvailable,false);
  const listed=raw.products.rows[0];assert.equal(listed.itemId,79);assert.equal(listed.price,listing.details.unitPrice);assert.equal(listed.stock,1);assert.equal(listed.buy,null);
  assert.deepEqual(await street().locator('[data-source-type] span').allTextContents(),raw.typeChoices.map(c=>c.name));
  const wrong=raw.typeChoices.find(c=>c.id!==0&&c.id!==listed.itemType).id;
  stage='category exclusion and restoration';
  const excluded=await category(wrong);assert.equal(excluded.products.rows.length,0);
  const included=await category(listed.itemType);assert.deepEqual(included.products.rows,[listed]);
  assert.deepEqual(await street().locator('tr td').allTextContents(),[listed.name,'@'+money(listed.price),'剩下'+listed.stock+listed.scale,'RANK '+listed.rank,listed.shopname]);
  for(const img of await street().locator('img').all())await img.evaluate(i=>i.decode());
  assert.equal(await street().locator('a,form').count(),0);
  assert.equal(await street().locator('img[src="/assets/image/item-no-79.png"]').count(),1);
  await shot('street-included-category');
  await category(0);
  await street().getByLabel('商品搜尋',{exact:true}).selectOption('79');
  const searched=await getByAction('street-lists',street().getByRole('button',{name:'依商品搜尋',exact:true}));
  await street().locator('tr').getByText(listed.name,{exact:true}).waitFor();assert.equal(searched.filters.itn,79);
  await act(street().getByRole('button',{name:'依店名顯示',exact:true}));
  await street().getByRole('heading',{name:'●商店街：依店名顯示'}).waitFor();
  await street().locator('tr').getByText(listed.name,{exact:true}).waitFor();
  const grouped=searched.shops.groups[0].rows[0];
  assert.deepEqual(await street().locator('tr td').allTextContents(),[grouped.name,'@'+money(grouped.price),'剩下'+grouped.stock+grouped.scale,'已售'+grouped.sold+grouped.scale]);
  assert.equal(await street().locator('[data-source-type]').count(),0);
  await shot('street-shop-grouped');
  stage='survey graph and return to exact item';
  const sourceSurvey=await getByAction('market-survey',street().getByRole('button',{name:'市場調查',exact:true}));
  await survey().getByRole('heading',{name:'●'+sourceSurvey.survey.title}).waitFor();
  assert.equal(sourceSurvey.revision,state.revision);
  const srow=sourceSurvey.survey.rows.find(r=>r.itemId===79);assert.ok(srow);
  assert.equal(srow.marketPrice,listed.price);assert.equal(srow.lowestPrice,listed.price);assert.equal(srow.highestPrice,listed.price);
  const sr=survey().locator('tr').filter({has:page.getByRole('button',{name:listed.name,exact:true})});
  await sr.waitFor();assert.deepEqual((await sr.locator('td').allTextContents()).slice(1,6),[srow.soldToday+'/'+srow.soldYesterday,...['lowestPrice','highestPrice','marketPrice','standardPrice'].map(k=>money(srow[k]))]);
  const graph=sr.locator('td').last().locator('span[aria-label]');
  assert.equal(await graph.getAttribute('aria-label'),srow.graphDisplay.text);
  assert.deepEqual(await graph.locator('img').evaluateAll(imgs=>imgs.map(i=>[i.getAttribute('src'),i.width,i.height])),srow.graphDisplay.segments.filter(s=>s.kind==='image').map(s=>['/assets/image/'+s.asset,Math.max(0,s.width),s.height]));
  assert.equal(await sr.locator('img[src="/assets/image/item-no-79.png"]').count(),1);
  for(const img of await sr.locator('img').all())await img.evaluate(i=>i.decode());
  assert.equal(await survey().locator('a,form').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await shot('survey-mobile');
  const back=await getByAction('street-lists',sr.getByRole('button',{name:listed.name,exact:true}));
  await street().locator('tr').getByText(listed.name,{exact:true}).waitFor();
  assert.equal(back.filters.itn,79);assert.equal(await page.locator('[data-account-page="survey"]').isVisible(),false);
  assert.equal(posts.length,n);assert.deepEqual(await inventory(dir),before);
  stage='guest read-only visibility and no peer purchase';
  const visitor=await browser.newContext({viewport:{width:1280,height:900}});
  try{
   const p=await visitor.newPage();await p.goto(origin,{waitUntil:'domcontentloaded'});
   await p.locator('#account-guest').waitFor({state:'visible'});
   await p.locator('#account-guest-street-lists-open').click();
   const guest=p.locator('#account-guest-street-lists-panel');await guest.locator('tr').getByText(listed.name,{exact:true}).waitFor();
   assert.equal(await guest.locator('a,form').count(),0);
   const publicDto=await (await visitor.request.get(origin+'/api/account/street-lists/public')).json();
   assert.equal(publicDto.revision,state.revision);assert.equal(publicDto.products.rows[0].itemId,79);assert.equal(publicDto.products.rows[0].sourceBuyIntent,null);
   await p.screenshot({path:join(visual,'street-guest-desktop.png')});
  }finally{await visitor.close();}
  assert.deepEqual(await inventory(dir),before);assert.equal(posts.length,n);
  stage='remove listing and confirm no stale row';
  await nav('self','account-shelves');
  await submit(page.locator('#account-shelves-rows').getByRole('button',{name:'停止陳列',exact:true}),'showcase',{expectedRevision:state.revision,shelf:0,itemId:0,per:100,priceOverride:0});
  state=await read();assert.equal(state.shop.showcase[0],0);await record('removed',state);
  const finalHashes=await inventory(dir);
  await nav('trade','account-street-lists-open');await street().locator('[data-source-type="0"][aria-pressed="true"]').waitFor();
  assert.equal(await street().locator('tr').count(),0);assert.equal((await get('street-lists?tp=0')).products.rows.length,0);
  assert.deepEqual(await inventory(dir),finalHashes);
  await submit(page.locator('#account-logout'),'logout');await page.locator('#account-guest').waitFor({state:'visible'});
  assert.deepEqual(posts,['register','login','gift','gift','discard','buy','showcase','showcase','logout'].map(x=>'/api/account/'+x));
  assert.deepEqual(pageErrors,[]);assert.deepEqual(assetErrors,[]);
  console.log('C166_PLAYER '+JSON.stringify({phases,paid:paid.details.totalPaid,listingPrice:listed.price,wrongCategory:wrong,correctCategory:listed.itemType,surveyGraph:srow.graphDisplay.text,readOnlyHashes:true,guestNoPeerPurchase:true,listingRemoved:true,uiPosts:posts.length,formalPlayerAcceptance:false}));
 }catch(e){console.error('C166 stage='+stage);throw e;}
});
