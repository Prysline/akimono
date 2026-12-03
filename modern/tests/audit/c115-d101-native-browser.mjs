import assert from 'node:assert/strict';
import {fork,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm,readFile,stat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const root=resolve('d101/modern/local-ui'),script=resolve('d101/modern/scripts/dev-local-account.mjs');
const target=process.env.C115_TARGET;
assert.ok(['D101','D102','D103.1','D106','D110','D113','D115.1'].includes(target),'explicit exact candidate label required');
const directory=await mkdtemp(join(tmpdir(),'c115-account-'));
assert.equal((await stat(directory)).mode&0o077,0,'private test world');
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
const log=(key,value)=>console.log('C115 '+key+' '+JSON.stringify(value));
let child,exited,browser,stage='boot';
async function boot(){
  child=fork(script,[],{env:{...env,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
  exited=once(child,'exit');
  let stdout='',stderr='',timer;
  child.stderr.on('data',b=>stderr+=b);
  try{return await Promise.race([new Promise((resolve,reject)=>{
    child.stdout.on('data',b=>{stdout+=b;const m=stdout.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});
    exited.then(([code])=>reject(Error('account process exited '+code+' '+stderr)),reject);
  }),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}
  finally{clearTimeout(timer);}
}
async function stop(){if(child?.connected)child.disconnect();if(exited)await exited;child=null;exited=null;}
// Native D101/D102 static allowlist has no manifest file. HTTP denial is asserted below.
const paths=new Map([['/','account-entry.html'],['/account-entry.js','account-entry.js'],
  ['/account-entry-client.js','account-entry-client.js'],['/style.css','style.css'],['/assets/logo.gif','assets/logo.gif']]);
const errors=[],posts=[],served=[];
async function pageFor(origin,context){
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
  page.on('response',r=>{if(r.status()===200)served.push(new URL(r.url()).pathname);});
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.locator('#account-guest').waitFor({state:'visible'});
  await page.locator('#account-login input[name=ownerName]').waitFor({state:'visible'});
  return page;
}
const status=async origin=>(await(await fetch(origin+'/api/account/status')).json()).revision;
const secretFree=async page=>{
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
  assert.ok(!(await page.evaluate(()=>document.cookie)).includes('akimono_owner'));
  assert.deepEqual(await page.locator('input[type=password]').evaluateAll(a=>a.map(x=>x.value)),['','','','','']);
};
async function submit(page,origin,form,endpoint,expected){
  const response=page.waitForResponse(r=>r.url()===origin+'/api/account/'+endpoint&&r.request().method()==='POST');
  await page.locator(form+' button[type=submit]').click();
  const r=await response;assert.equal(r.status(),expected);
  const json=await r.json();assert.equal(json.ok,expected===200);
  await page.waitForFunction(()=>!document.getElementById('account-refresh').disabled);
  return json;
}
async function login(page,origin,password,expected){
  await page.locator('#account-login input[name=ownerName]').fill('auditowner');
  await page.locator('#account-login input[name=password]').fill(password);
  return submit(page,origin,'#account-login','login',expected);
}
try{
  let origin=await boot();
  for(const [route,file] of [...paths,['/account-entry.html','account-entry.html'],...Array.from({length:25},(_,i)=>['/assets/image/kao/kao'+(i+1)+'.png','assets/image/kao/kao'+(i+1)+'.png'])]){
    const response=await fetch(origin+route),expected=await readFile(join(root,file));
    assert.equal(response.status,200,route);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),expected,route);
    assert.equal(response.headers.get('x-content-type-options'),'nosniff');
    assert.match(response.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  }
  for(const route of ['/api/state','/assets/manifest.json','/world-a.json','/assets/image/kao/kao26.png'])assert.equal((await fetch(origin+route)).status,404,route);
  log('STATIC',{target,overlay:false});
  assert.equal(await status(origin),1);
  browser=await chromium.launch({headless:true});
  let context=await browser.newContext(),page=await pageFor(origin,context);
  const streetRoute='/api/account/street-lists';
  const streetGet=async(suffix='')=>page.evaluate(async url=>{
    const response=await fetch(url,{cache:'no-store'});
    return {status:response.status,json:await response.json()};
  },streetRoute+suffix);
  const streetReadEnabled=['D110','D113','D115.1'].includes(target);
  const externalReadEnabled=target==='D115.1';
  const publicRoute=streetRoute+'/public';
  async function guestRead(suffix=''){
    const guest=await browser.newContext();
    try{const r=await guest.request.get(origin+publicRoute+suffix);return {status:r.status(),json:await r.json()};}
    finally{await guest.close();}
  }
  const palaceGet=async(suffix='')=>page.evaluate(async url=>{const r=await fetch(url,{cache:'no-store'});return {status:r.status,json:await r.json()};},'/api/account/palace'+suffix);
  if(externalReadEnabled){const guest=await guestRead();assert.equal(guest.status,200);assert.equal(guest.json.guest,true);assert.deepEqual(guest.json.products.rows,[]);assert.deepEqual(guest.json.shops.groups,[]);assert.equal((await palaceGet()).status,401);}
  if(streetReadEnabled)assert.equal((await streetGet()).status,401);
  stage='registration';
  await page.locator('#account-register input[name=ownerName]').fill('auditowner');
  await page.locator('#account-register input[name=shopName]').fill('audit shop');
  await page.locator('#account-register select[name=icon]').selectOption('3');
  await page.locator('#account-register input[name=password]').fill('auditpass');
  await page.locator('#account-register input[name=confirmation]').fill('auditpass');
  assert.equal((await submit(page,origin,'#account-register','register',200)).revision,2);
  await page.locator('#account-guest').waitFor({state:'visible'});
  await secretFree(page);
  stage='login';
  assert.equal((await login(page,origin,'auditpass',200)).revision,3);
  await page.locator('#account-owner').waitFor({state:'visible'});
  assert.equal(await page.locator('#account-owner-name').innerText(),'店主：auditowner');
  assert.equal(await page.locator('#account-shop-name').innerText(),'店名：audit shop');
  const oldCookie=(await context.cookies()).find(c=>c.name==='akimono_owner');
  assert.ok(oldCookie?.httpOnly);assert.equal(oldCookie.path,'/api/account');assert.equal(oldCookie.sameSite,'Strict');
  await secretFree(page);
  const readCommerce=async()=>{
    const d=await page.evaluate(async()=>{const r=await fetch('/api/account/commerce',{cache:'no-store'});return {status:r.status,json:await r.json()};});
    assert.equal(d.status,200);assert.equal(d.json.shop.id,100);return d.json;
  };
  const streetBytes=()=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n))));
  async function checkStreetLists(state,listed){
    if(!streetReadEnabled)return;
    const before=await streetBytes(), response=await streetGet();
    assert.equal(response.status,200);
    const dto=response.json;
    assert.equal(dto.code,'STREET_LISTS');
    assert.equal(dto.revision,state.revision);
    assert.equal(dto.scope,'stable-independent-desktop');
    assert.equal(dto.peerPurchaseAvailable,false);
    assert.equal(dto.products.committable,false);
    assert.equal(dto.shops.committable,false);
    assert.deepEqual(dto.products.itemOptions,listed?[0,79]:[0]);
    assert.equal(dto.products.rows.length,listed?1:0);
    assert.equal(dto.shops.groups.length,1);
    const group=dto.shops.groups[0];
    assert.equal(group.shopId,state.shop.id);
    assert.equal(group.shopname,'audit shop');
    assert.equal(group.rows.length,listed?1:0);
    if(listed){
      const stock=state.warehouse.rows.find(x=>x.itemId===79).count;
      assert.ok(stock>0);
      for(const row of [dto.products.rows[0],group.rows[0]]){
        assert.equal(row.shopId,state.shop.id);
        assert.equal(row.shopname,'audit shop');
        assert.equal(row.slot,0);
        assert.equal(row.itemId,79);
        assert.equal(row.price,state.shop.prices[0]);
        assert.equal(row.stock,stock);
        assert.equal(row.buy,null);
        assert.equal(row.sourceBuyIntent.buy,[state.shop.id,0,79].join('!'));
      }
      assert.equal(group.rows[0].sourceBuyIntent.bk,'p!0');
    }
    for(const key of ['ownerName','nowSeconds','money','ownerCredentials','ownerDirectory','careerProof','remoteaddr','passwordHash','lastlogin'])
      assert.ok(!JSON.stringify(dto).includes('"'+key+'"'),key);
    if(externalReadEnabled){
      const publicView=await guestRead();
      assert.equal(publicView.status,200);assert.equal(publicView.json.guest,true);
      assert.equal(publicView.json.revision,state.revision);
      assert.equal(publicView.json.peerPurchaseAvailable,false);
      assert.equal(publicView.json.products.rows.length,listed?1:0);
      assert.equal(dto.guest,false);
      assert.equal((await streetGet('/public')).status,401);
      if(listed){
        const row=dto.products.rows[0],guestRow=publicView.json.products.rows[0];
        assert.deepEqual(guestRow,{...row,sourceBuyIntent:null});
        assert.equal(publicView.json.shops.groups[0].rows[0].sourceBuyIntent,null);
        const selected=await guestRead('?tp='+row.itemType+'&itn=79&ds='+state.shop.id+'&senditem='+state.shop.id+'&productPage=100&shopPage=5');
        assert.equal(selected.status,200);assert.equal(selected.json.products.rows.length,1);
        assert.equal(selected.json.products.pageInfo[0],0);
        assert.equal(selected.json.products.shopChoices[0].selected,true);
        const absent=await guestRead('?itn=1');assert.equal(absent.status,200);assert.deepEqual(absent.json.products.rows,[]);
      }
      for(const q of ['?tp=01','?tp=1&tp=2','?actor=100','?time=123'])assert.equal((await guestRead(q)).status,404,q);
      const palace=await palaceGet();assert.equal(palace.status,200);
      const world=JSON.parse(before.map(b=>JSON.parse(b.toString('utf8'))).sort((a,b)=>b.generation-a.generation)[0].world);
      assert.equal(world.revision,state.revision);assert.equal(palace.json.revision,state.revision);
      assert.equal(palace.json.point,world.shops[0].point);assert.ok(palace.json.point<20000);
      assert.equal(palace.json.requiredPoint,20000);assert.equal(palace.json.audience,'denied');
      assert.equal(palace.json.canMeet,false);assert.equal(palace.json.mission,null);
      assert.equal(palace.json.canComplete,false);assert.equal(palace.json.submissionAvailable,false);
      const oracle=JSON.parse(execFileSync('perl',[resolve('d101/modern/tests/original-perl/original-r4-palace-multishop-probe.pl')],{input:JSON.stringify({shops:world.shops,town:{},actorId:world.shops[0].id,sample:0,cachedPoint:world.shops[0].point}),encoding:'utf8',timeout:30000}));
      assert.equal(oracle.canMeet,Number(palace.json.canMeet));assert.equal(oracle.canComplete,Number(palace.json.canComplete));assert.equal(oracle.task,0);assert.equal(oracle.drawCount,0);
      assert.equal((await palaceGet('?point=20000')).status,404);
      for(const key of ['ownerCredentials','ownerDirectory','careerProof','remoteaddr','passwordHash','platformBinding','operationId'])
        assert.ok(!JSON.stringify(palace.json).includes('"'+key+'"'),key);
      log('PUBLIC_STREET_PALACE_READ',{stage,revision:state.revision,listed,point:palace.json.point,mission:null,publication:false});
    }
    assert.equal((await streetGet('?actor=100')).status,404);
    assert.deepEqual(await streetBytes(),before);
    assert.equal(await status(origin),state.revision);
    log('STREET_LISTS_READ',{stage,revision:state.revision,listed,price:listed?state.shop.prices[0]:null,publication:false});
  }
  const itemRow=name=>page.locator('#account-warehouse-rows tr').filter({has:page.getByText(name,{exact:true})});
  const useRow=offer=>page.locator('#account-use-rows .postal-field').filter({has:page.getByText(offer.itemName+'：'+offer.useName+'　持有 '+offer.owned+'　費用 '+offer.moneyPerUse+' G／次　時間 '+offer.timePerUseSeconds+' 秒／次',{exact:true})});
  async function mutateAt(button,endpoint,body){
    const response=page.waitForResponse(r=>r.url()===origin+'/api/account/'+endpoint&&r.request().method()==='POST');
    await button.click();
    const res=await response;
    assert.deepEqual(res.request().postDataJSON(),body);
    const result=await res.json();assert.equal(res.status(),200,JSON.stringify({code:result.code,stage}));
    assert.equal(result.details.shopId,100);
    assert.equal(result.revision,body.expectedRevision+1);
    await page.waitForFunction(()=>!document.getElementById('account-refresh').disabled);
    assert.equal(await page.locator('#account-owner').isVisible(),true,'successful receipt and refresh must remain owner-visible');
    assert.ok((await page.locator('#account-notice').innerText()).includes('已由伺服器確認'));
    log('OPERATION',{stage,endpoint,revision:result.revision,code:result.code});
    return result;
  }
  const useAt=async(offer,endpoint,revision)=>{
    assert.ok(offer?.canUse&&offer.maxUseCount>=1,'actual source offer required');
    const row=useRow(offer);
    assert.equal(await row.count(),1);
    const input=row.locator('input[aria-label="自訂數量"]');
    if(!offer.singleUseOnly)await input.fill('1');
    return mutateAt(row.getByRole('button',{name:'使用',exact:true}),endpoint,{expectedRevision:revision,itemId:offer.itemId,useId:offer.useId,requestedCount:1});
  };
  stage='actual initial commerce DTO';
  let state=await readCommerce();
  assert.equal(state.revision,3);
  await checkStreetLists(state,false);
  assert.equal(state.ownerClock.remainingSeconds,43200);
  assert.equal(state.ownerClock.remainingSeconds,state.nowSeconds-state.shop.time);
  assert.equal(await page.locator('#account-time').innerText(),state.ownerClock.label+(state.sweep?'（掃除可用 '+state.sweep.availableHours+' 小時）':''));
  assert.equal(state.warehouse.blocked,false);
  assert.equal(state.warehouse.rows.find(x=>x.itemId===79).count,5);
  assert.equal(state.shop.showcaseCount,1);
  assert.equal(await page.locator('#account-warehouse').isVisible(),true);
  assert.equal(await page.locator('#account-shelves').isVisible(),true);
  assert.equal(await page.locator('#account-balance').isVisible(),true);
  assert.ok((await page.locator('#account-balance-rows').innerText()).includes(state.balance.jobName));
  assert.equal(await itemRow('禮物卷').count(),1);
  for(const o of state.useOffers.filter(x=>x.itemId===13)){
    assert.equal(o.owned,0);assert.equal(o.canUse,false);
    assert.equal(await useRow(o).getByRole('button',{name:'使用',exact:true}).count(),0);
  }
  stage='gift map exchange';
  let result=await useAt(state.useOffers.find(o=>o.itemId===79&&o.useId===0),'gift',state.revision);
  assert.equal(result.details.effectiveCount,1);
  state=await readCommerce();
  assert.equal(state.warehouse.rows.find(x=>x.itemId===9).count,1);
  assert.equal(state.warehouse.rows.find(x=>x.itemId===79).count,3);
  stage='legal discard to market';
  const maps=itemRow('到附近礦山的地圖');
  assert.equal(await maps.count(),1);
  assert.equal(await maps.getByRole('button',{name:'陳列',exact:true}).count(),0,'source #9 noshowcase');
  await maps.locator('input[aria-label="自訂數量"]').fill('1');
  result=await mutateAt(maps.getByRole('button',{name:'丟棄',exact:true}),'discard',{expectedRevision:state.revision,itemId:9,count:1});
  assert.equal(result.details.discardedCount,1);assert.equal(result.details.stockAfter,0);
  state=await readCommerce();
  stage='live market quote and paid purchase';
  const beforeBuy=state;
  const offer=state.marketOffers.find(x=>x.itemId===9);
  assert.ok(offer?.canBuy&&offer.price>0&&offer.marketStock>0);
  const market=page.locator('#account-market-rows .postal-field').filter({has:page.getByText(offer.name+'　@'+offer.price+' G　剩餘 '+offer.marketStock+'　持有 '+offer.owned,{exact:true})});
  assert.equal(await market.count(),1);
  await market.locator('input[aria-label="自訂數量"]').fill('1');
  result=await mutateAt(market.getByRole('button',{name:'進貨',exact:true}),'buy',{expectedRevision:state.revision,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
  assert.equal(result.details.totalPaid,offer.price);assert.equal(result.details.purchasedCount,1);
  state=await readCommerce();
  assert.equal(state.warehouse.rows.find(x=>x.itemId===9).count,1);
  assert.equal(state.shop.money,beforeBuy.shop.money-result.details.totalPaid);
  assert.equal(state.ownerClock.remainingSeconds,beforeBuy.ownerClock.remainingSeconds-result.details.timeConsumedSeconds);
  stage='source legal shelf listing and removal';
  const beforeListing=state;
  const gift=itemRow('禮物卷');
  assert.equal(state.warehouse.rows.find(x=>x.itemId===79).storage,false);
  assert.equal(await gift.getByRole('button',{name:'陳列',exact:true}).count(),1);
  await gift.locator('select[aria-label="展示架"]').selectOption('0');
  await gift.locator('select[aria-label="標準價格百分比"]').selectOption('100');
  result=await mutateAt(gift.getByRole('button',{name:'陳列',exact:true}),'showcase',{expectedRevision:state.revision,shelf:0,itemId:79,per:100,priceOverride:0});
  assert.equal(result.details.displayedItemId,79);
  state=await readCommerce();
  assert.equal(state.shop.showcase[0],79);assert.equal(result.details.unitPrice,10000);assert.equal(state.shop.prices[0],10000);
  assert.equal(state.shop.money,beforeListing.shop.money);
  assert.equal(state.warehouse.rows.find(x=>x.itemId===79).count,beforeListing.warehouse.rows.find(x=>x.itemId===79).count);
  assert.equal(state.shop.time,beforeListing.shop.time+600);
  await checkStreetLists(state,true);
  stage='source legal repricing';
  const beforeReprice=state;
  await gift.locator('select[aria-label="展示架"]').selectOption('0');
  await gift.locator('select[aria-label="標準價格百分比"]').selectOption('110');
  result=await mutateAt(gift.getByRole('button',{name:'陳列',exact:true}),'showcase',{expectedRevision:state.revision,shelf:0,itemId:79,per:110,priceOverride:0});
  assert.equal(result.details.displayedItemId,79);
  state=await readCommerce();assert.equal(result.details.unitPrice,11000);assert.equal(state.shop.prices[0],11000);
  assert.equal(state.shop.money,beforeReprice.shop.money);
  assert.equal(state.warehouse.rows.find(x=>x.itemId===79).count,beforeReprice.warehouse.rows.find(x=>x.itemId===79).count);
  assert.equal(state.shop.time,beforeReprice.shop.time+600);
  await checkStreetLists(state,true);
  const beforeRemove=state;
  result=await mutateAt(page.locator('#account-shelves-rows').getByRole('button',{name:'停止陳列',exact:true}),'showcase',{expectedRevision:state.revision,shelf:0,itemId:0,per:100,priceOverride:0});
  assert.equal(result.details.displayedItemId,0);
  state=await readCommerce();
  assert.equal(state.shop.showcase[0],0);assert.equal(state.shop.prices[0],0);
  assert.equal(state.shop.money,beforeRemove.shop.money);assert.equal(state.shop.time,beforeRemove.shop.time+600);
  await checkStreetLists(state,false);
  stage='reviewed #63 expansion';
  const resize=state.useOffers.find(o=>o.itemId===63&&o.useId===1);
  result=await useAt(resize,'use',state.revision);
  assert.equal(result.details.showcaseCountAfter,2);
  state=await readCommerce();
  assert.equal(state.shop.showcaseCount,2);
  assert.equal(await page.locator('#account-shelves-rows .postal-field').count(),2);
  stage='legal garbage accumulation and sweep';
  for(const [id,name,count] of [[79,'禮物卷',3],[9,'到附近礦山的地圖',1]]){
    const row=itemRow(name);await row.locator('input[aria-label="自訂數量"]').fill(String(count));
    result=await mutateAt(row.getByRole('button',{name:'丟棄',exact:true}),'discard',{expectedRevision:state.revision,itemId:id,count});
    assert.equal(result.details.discardedCount,count);state=await readCommerce();
  }
  assert.equal(state.sweep.canSweep,true);assert.equal(state.sweep.garbageKg,1);
  const prior=state;
  await page.locator('#account-sweep input[name=hours]').fill('1');
  result=await mutateAt(page.locator('#account-sweep button[type=submit]'),'sweep',{expectedRevision:state.revision,requestedHours:1});
  assert.equal(result.details.garbageRemoved,10000);assert.equal(result.details.timeSpentSeconds,1320);
  state=await readCommerce();assert.equal(state.sweep.garbageKg,0);assert.equal(state.ownerClock.remainingSeconds,prior.ownerClock.remainingSeconds-1320);
  const retained=(await context.cookies()).find(c=>c.name==='akimono_owner');
  assert.ok(retained?.httpOnly);
  const before=state;
  const slotGeneration=async()=>{
    const slots=await Promise.all(['world-a.json','world-b.json'].map(async name=>JSON.parse(await readFile(join(directory,name),'utf8'))));
    assert.ok(slots.every(x=>Number.isSafeInteger(x.generation)&&x.generation>0));
    return Math.max(...slots.map(x=>x.generation));
  };
  const generationBefore=await slotGeneration();
  await secretFree(page);
  await context.close();await stop();
  stage='restart actual '+target;
  origin=await boot();assert.equal(await status(origin),before.revision);
  assert.equal(await slotGeneration(),generationBefore);
  context=await browser.newContext();await context.addCookies([{...retained,domain:'127.0.0.1'}]);
  page=await pageFor(origin,context);
  assert.equal(await page.locator('#account-owner').isVisible(),false);
  if(streetReadEnabled)assert.equal((await streetGet()).status,401);
  if(externalReadEnabled){assert.equal((await streetGet('/public')).status,401);assert.equal((await palaceGet()).status,401);assert.equal((await guestRead()).status,200);}
  assert.equal((await login(page,origin,'auditpass',200)).revision,before.revision+1);
  await page.locator('#account-owner').waitFor({state:'visible'});
  state=await readCommerce();
  assert.deepEqual(state.shop,before.shop);assert.deepEqual(state.warehouse,before.warehouse);
  assert.deepEqual(state.showcase,before.showcase);assert.deepEqual(state.balance,before.balance);
  await checkStreetLists(state,false);
  await secretFree(page);
  stage='continued purchase after restart';
  const beforeContinuedBuy=state;
  const nextOffer=state.marketOffers.find(o=>o.itemId===9);assert.ok(nextOffer?.canBuy&&nextOffer.price>0);
  const nextMarket=page.locator('#account-market-rows .postal-field').filter({has:page.getByText(nextOffer.name+'　@'+nextOffer.price+' G　剩餘 '+nextOffer.marketStock+'　持有 '+nextOffer.owned,{exact:true})});
  await nextMarket.locator('input[aria-label="自訂數量"]').fill('1');
  result=await mutateAt(nextMarket.getByRole('button',{name:'進貨',exact:true}),'buy',{expectedRevision:state.revision,itemId:9,requestedCount:1,marketShelf:nextOffer.shelf,expectedPrice:nextOffer.price});
  assert.equal(result.details.totalPaid,nextOffer.price);state=await readCommerce();
  assert.equal(state.shop.money,beforeContinuedBuy.shop.money-result.details.totalPaid);
  assert.equal(state.ownerClock.remainingSeconds,beforeContinuedBuy.ownerClock.remainingSeconds-result.details.timeConsumedSeconds);
  assert.ok(await slotGeneration()>generationBefore);
  log('DURABLE_CONTINUATION',{revision:state.revision,generationBefore,generationAfter:await slotGeneration()});
  stage='logout';
  const response=page.waitForResponse(r=>r.url()===origin+'/api/account/logout'&&r.request().method()==='POST');
  await page.locator('#account-logout').click();assert.equal((await response).status(),200);
  await page.locator('#account-guest').waitFor({state:'visible'});
  assert.equal(await status(origin),state.revision);
  assert.equal((await context.cookies()).some(c=>c.name==='akimono_owner'),false);
  if(streetReadEnabled)assert.equal((await streetGet()).status,401);
  if(externalReadEnabled){assert.equal((await palaceGet()).status,401);assert.equal((await guestRead()).status,200);}
  assert.deepEqual(posts,['register','login','gift','discard','buy','showcase','showcase','showcase','use','discard','discard','sweep','login','buy','logout'].map(x=>'/api/account/'+x));
  assert.deepEqual(errors,[]);
  for(const path of paths.keys())assert.ok(served.includes(path),path);
  log('ACTUAL_COMMERCE_HTTP',{revision:state.revision,posts:posts.length,positivePrice:offer.price,shelves:state.shop.showcaseCount,staticTransport:'actual-'+target+'-http',formalStaticServing:true,temporaryOverlay:false,formalPlayerAcceptance:false});
  await context.close();
}catch(e){console.error('C115 stage='+stage+' '+e.message);process.exitCode=1;}
finally{if(browser)await browser.close();await stop();await rm(directory,{recursive:true,force:true});}