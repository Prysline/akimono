// F66: same F66 assertions, but execute the native account server and static files from a single candidate tree. Not formal player acceptance.
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm,readFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const root=resolve('modern/local-ui'),sourceRoot=root,script=resolve('modern/scripts/dev-local-account.mjs');
const directory=await mkdtemp(join(tmpdir(),'f56-account-'));
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')));
const ownerInformation=process.env.F67_OWNER_INFORMATION==='1';
const useResult=process.env.F69_USE_RESULT==='1';
const publicMarket=process.env.F77_PUBLIC_MARKET==='1';
const log=(key,value)=>console.log('F66 '+key+' '+JSON.stringify(value));
let child,exited,browser,stage='boot';
async function boot(){
  child=fork(script,[],{env:{...env,AKIMONO_SAVE_DIR:directory,AKIMONO_PORT:'0',...(ownerInformation?{AKIMONO_REVIEWED_OWNER_INFORMATION:'1'}:{}),...(useResult?{AKIMONO_REVIEWED_USE_RESULT:'1'}:{})},stdio:['ignore','pipe','pipe','ipc']});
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
const manifest=JSON.parse(await readFile(join(sourceRoot,'assets/manifest.json'),'utf8'));
const paths=new Map([['/','account-entry.html'],['/account-entry.js','account-entry.js'],
  ['/account-entry-client.js','account-entry-client.js'],['/style.css','style.css'],['/assets/logo.gif','assets/logo.gif']]);
const errors=[],posts=[],served=[],guestReadOrder=[],assetFailures=[];
async function pageFor(origin,context){
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{
    const path=new URL(r.url()).pathname;
    if(r.method()==='POST')posts.push(path);
    if(r.method()==='GET'&&['/api/account/status','/api/account/commerce','/api/account/news-top/public'].includes(path))guestReadOrder.push(path);
  });
  page.on('response',r=>{const path=new URL(r.url()).pathname;if(r.status()===200)served.push(path);if(path.startsWith('/assets/')&&r.status()>=400)assetFailures.push({path,status:r.status()});});
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.locator('#account-guest').waitFor({state:'visible'});
  await page.locator('#account-login input[name=ownerName]').waitFor({state:'visible'});
  return page;
}
const armySlots=()=>Promise.all(['world-a.json','world-b.json'].map(n=>readFile(join(directory,n))));
async function ownerNav(page,group,target){
 await page.locator('[data-account-group="'+group+'"]').click();
 await page.locator('[data-account-owner-target="'+target+'"]').click();
}
async function assertArmyOwner(page,origin,revision){
 const before=await armySlots(),postCount=posts.length;
 const response=await page.request.get(origin+'/api/account/army');
 assert.equal(response.status(),200);const wire=await response.json();
 assert.equal(wire.revision,revision);assert.equal(wire.shopId,100);
 assert.equal(wire.count,0);assert.equal(wire.armyFilePresent,false);assert.equal(wire.submissionAvailable,false);
 const panel=page.locator('#account-army-panel');
 const read=page.waitForResponse(r=>r.url()===origin+'/api/account/army'&&r.request().method()==='GET');
 await ownerNav(page,'facility','account-army-open');assert.equal((await read).status(),200);
 await panel.getByRole('heading',{name:wire.shopName+'的雇用狀態',exact:true}).waitFor();
 assert.deepEqual(await panel.locator('tr td').allTextContents(),['爵位','經驗值 '+wire.dignity+'pt','雇用最大值',wire.maximum+'人','雇用費','@'+wire.unitPrice+' G','雇用數',wire.count+'人','狀態','待機']);
 assert.equal(await panel.locator('a,form,button,input,select').count(),0);
 assert.ok((await panel.innerText()).includes('軍事操作尚未開放'));
 if(wire.hireReason)assert.ok((await panel.innerText()).includes({'dignity-capacity':'你需要提高你的爵位才能僱傭士兵','funds':'資金不足','time':'所需時間不足'}[wire.hireReason]));
 else assert.ok((await panel.innerText()).includes('可選雇用數：'+wire.hireOptions.join('、')));
 const file='image/kao/kaoarmy.png',bytes=await readFile(join(sourceRoot,'assets',file));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.assets[file].sha256);
 assert.deepEqual(Buffer.from(await(await fetch(origin+'/assets/'+file)).arrayBuffer()),bytes);
 await panel.locator('img').evaluate(img=>img.decode());assert.equal(await panel.locator('img').getAttribute('alt'),'嚮導');
 assert.equal(posts.length,postCount);assert.equal(await status(origin),revision);assert.deepEqual(await armySlots(),before);
 return wire;
}
const status=async origin=>(await(await fetch(origin+'/api/account/status')).json()).revision;
// F118 actual HTTP newspaper rows: no injected markup/route interception.
async function assertSafeNewsRows(panel,news){
 const rows=news.rows.length?news.rows:[news.emptyRow];
 const messages=panel.locator('.account-news-message');
 assert.equal(await messages.count(),rows.length);
 for(const [i,row] of rows.entries()){
  const message=messages.nth(i);
  if(!/[<>]/.test(row.message))assert.equal(await message.textContent(),row.message);
  assert.equal(await message.locator('a,img,svg,script,iframe,style,object,embed,form,input,button').count(),0);
  assert.equal(await message.locator('*').evaluateAll(nodes=>nodes.filter(n=>!['STRONG','BIG','SMALL','SPAN','BR'].includes(n.tagName)||n.attributes.length).length),0);
 }
}
async function assertRankingRows(panel,wire){
  for(const [i,row] of wire.ranking.rows.entries()){
    const tr=panel.locator('table:not(.account-ranking-owner-info) tr').nth(i+1),score=tr.locator('.account-ranking-score'),wealth=tr.locator('.account-ranking-wealth');
    assert.equal(await score.locator('strong').textContent(),'No.'+row.rankPosition);
    assert.equal(await score.locator('br').count(),1);
    assert.equal(await score.locator('span').last().textContent(),String(row.point));
    if(row.rankChange.previousRank===null){assert.equal(await score.locator('small').count(),0);assert.equal(await score.locator('span').first().textContent(),row.rankChange.text);}
    else assert.equal(await score.locator('small').textContent(),'('+row.rankChange.text+')');
    assert.equal(await wealth.textContent(),row.wealth.text);
    if(row.wealth.kind==='debt')assert.equal(await wealth.locator('strong.account-ranking-debt').textContent(),row.wealth.text);
    if(row.wealth.kind==='ceiling')assert.equal(await wealth.locator('small').count(),1);
    assert.equal(await tr.locator('.account-ranking-founded').textContent(),'【'+row.foundedText+'】'+(row.comment&&row.comment!=='0'?row.comment:''));
  }
}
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
  await page.locator('#account-login input[name=ownerName]').fill('f56owner');
  await page.locator('#account-login input[name=password]').fill(password);
  return submit(page,origin,'#account-login','login',expected);
}
try{
  let origin=await boot();
  if(ownerInformation){const guest=await fetch(origin+'/api/account/commerce');assert.equal(guest.status,401);const denied=await guest.json();assert.equal(denied.ok,false);assert.equal(Object.hasOwn(denied,'balance'),false);assert.equal(Object.hasOwn(denied,'showcase'),false);}
  for(const [path,file] of paths){
    const response=await fetch(origin+path);
    assert.equal(response.status,200,path);
    const bytes=await readFile(join(sourceRoot,file));
    assert.deepEqual(await readFile(join(root,file)),bytes,'native candidate static bytes '+file);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes,path);
    if(file.startsWith('assets/'))assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.assets[file.slice(7)].sha256);
  }
  // Verify every approved portrait and deny unapproved paths without altering D authority.
  for(let i=1;i<=25;i++){
    const file='assets/image/kao/kao'+i+'.png',bytes=await readFile(join(sourceRoot,file));
    const response=await fetch(origin+'/'+file);assert.equal(response.status,200,file);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes,file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.assets[file.slice(7)].sha256);
    const head=await fetch(origin+'/'+file,{method:'HEAD'});assert.equal(head.status,200);assert.equal(Number(head.headers.get('content-length')),bytes.length);assert.equal((await head.arrayBuffer()).byteLength,0);
  }
  for(const file of [...['','armor','book','cow','drug','guest','material','peddle','tool','weapon'].map(n=>'assets/image/job/job'+n+'.gif'),...Array.from({length:6},(_,i)=>'assets/image/rank'+(i+1)+'.png'),...Array.from({length:6},(_,i)=>'assets/image/dig'+(i+1)+'.png'),...Array.from({length:10},(_,i)=>'assets/image/item-typesign'+(i+1)+'.png')]){
    const bytes=await readFile(join(sourceRoot,file)),response=await fetch(origin+'/'+file);assert.equal(response.status,200,file);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes,file);assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.assets[file.slice(7)].sha256);
  }
  // F122 approved manifest is now the exact native raster authority.
  for(const [file,meta] of Object.entries(manifest.assets)){
    const path='/assets/'+file,bytes=await readFile(join(sourceRoot,'assets',file));
    const response=await fetch(origin+path);assert.equal(response.status,200,path);
    assert.equal(response.headers.get('content-type'),file.endsWith('.png')?'image/png':'image/gif');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes,path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),meta.sha256,path);
    const head=await fetch(origin+path,{method:'HEAD'});assert.equal(head.status,200,path);assert.equal(Number(head.headers.get('content-length')),bytes.length);assert.equal((await head.arrayBuffer()).byteLength,0);
  }
  log('F122 manifest HTTP raster evidence',{count:Object.keys(manifest.assets).length});
  for(const path of ['/assets/manifest.json','/assets/image/item-no-80.png','/assets/image/map/not-approved.png','/assets/image/dig0.png','/assets/image/dig7.png','/assets/image/item-no-9.png?x=1','/assets/%2e%2e%2faccount-entry.js']){
    const denied=await fetch(origin+path);assert.equal(denied.status,404,path);
  }
  const clientBytes=await readFile(join(sourceRoot,'account-entry-client.js'));
  const {createAccountEntryClient}=await import('data:text/javascript;base64,'+clientBytes.toString('base64'));
  assert.equal(await status(origin),1);
  browser=await chromium.launch({headless:true});
  let context=await browser.newContext(),page=await pageFor(origin,context);
  stage='F122 native five-category navigation';
  assert.equal(await page.locator('#account-menu button').count(),5);
  assert.equal(await page.locator('#account-street-brand').isVisible(),true);
  assert.equal(await page.locator('.account-guest-auth').count(),2);
  assert.equal(await page.locator('#account-menu').isVisible(),false);
  assert.equal(await page.locator('#account-guest-heading').isVisible(),true);
  assert.equal(await page.locator('#account-register').isVisible(),false);
  assert.equal(await page.locator('[data-account-owner-target="account-army-open"]').isDisabled(),true);
  await page.locator('#account-guest-heading img').evaluate(img=>img.decode());
  const guestVisualDir=process.env.F122_VISUAL_DIR;
  async function captureGuest(label){
   if(!guestVisualDir)return;
   await mkdir(guestVisualDir,{recursive:true});
   const original=page.viewportSize(),prefix=ownerInformation?'owner-info':publicMarket?'public-market':'default';
   for(const [name,width,height] of [['desktop',1280,900],['mobile',390,844]]){
    await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:join(guestVisualDir,prefix+'-'+name+'-'+label+'.png'),fullPage:true});
   }
   if(original)await page.setViewportSize(original);
  }
  stage='F105 native homepage ranking initial empty street';
  const home=page.locator('#account-guest-home-top-panel');
  const top=(await (await fetch(origin+'/api/account/news-top/public')).json());assert.equal(top.revision,1);assert.equal(top.ownerInfo,null);
  await home.getByRole('heading',{name:top.ranking.title,exact:true}).waitFor();assert.equal(await home.locator('tr').count(),1);
  assert.equal(await page.locator('#account-refresh').isVisible(),false);
  assert.equal(await page.locator('#account-notice').isVisible(),false);
  for(const id of ['account-guest-street-lists-open','account-guest-survey-open','account-guest-news-open','account-guest-lord-open','account-library-open','account-public-market-open'])assert.equal(await page.locator('#'+id).isVisible(),false,id);
  assert.equal(await page.locator('#account-login button[type=submit]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(77, 91, 66)');
  assert.equal(await page.locator('#account-login input[name=ownerName]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(240, 234, 223)');
  assert.ok(await home.locator('.account-home-ranking-title').evaluate(el=>el.getBoundingClientRect().bottom<=el.parentElement.querySelector('table').getBoundingClientRect().top));
  await captureGuest('street-home');
  await home.getByRole('button',{name:'詳細',exact:true}).click();
  const emptyRank=page.locator('#account-guest-news-panel');await emptyRank.locator('table').waitFor();assert.equal(await emptyRank.locator('tr').count(),1);assert.equal(await status(origin),1);
  stage='F109 empty street original dignity badges';
  const dignity=await(await fetch(origin+'/api/account/news-dignity/public')).json();
  assert.equal(dignity.revision,1);assert.equal(dignity.ownerInfo,null);
  await emptyRank.getByRole('button',{name:'爵位列表',exact:true}).click();
  await emptyRank.getByRole('heading',{name:dignity.ranking.title,exact:true}).waitFor();
  assert.equal(await emptyRank.locator('tr').count(),7);
  assert.equal(await page.locator('#account-guest-home').isVisible(),false);
  assert.equal(await page.locator('#account-street-brand').isVisible(),false);
  assert.equal(await page.locator('#account-public-market-open').isVisible(),false);
  await captureGuest('news-dignity-page');
  const dignityImages=await emptyRank.locator('table img').all();
  assert.equal(dignityImages.length,6);
  for(const [i,badge] of dignityImages.entries()){
    const row=dignity.ranking.rows[i];
    assert.equal(row.level,6-i);
    assert.equal(await badge.getAttribute('src'),'/assets/image/dig'+row.level+'.png');
    assert.equal(await badge.locator('..').textContent(),row.name);
    await badge.evaluate(x=>x.decode());
  }
  assert.equal(await status(origin),1);assert.equal(posts.length,0);
  await page.locator('#account-guest-top').click();
  assert.equal(await page.locator('#account-guest-news-panel').isVisible(),false);
  assert.equal(await page.locator('#account-login').isVisible(),true);
  stage='original library guest navigation';
  const libraryStart=await status(origin);
  const libraryIndex=await (await fetch(origin+'/api/account/library')).json();assert.equal(libraryIndex.chapters.length,8);
  await page.locator('#account-guest-heading [data-guest-shortcut="account-library-open"]').click();
  const panel=page.locator('#account-library-panel');await panel.getByRole('button',{name:'●'+libraryIndex.chapters[0].title,exact:true}).waitFor();
  const librarian=panel.getByRole('img',{name:'圖書館員',exact:true});
  await librarian.evaluate(img=>img.decode());
  assert.equal(await librarian.evaluate(img=>img.naturalWidth>0&&img.naturalHeight>0),true);
  assert.deepEqual(await panel.locator('.account-library-index button').allTextContents(),libraryIndex.chapters.map(c=>'●'+c.title));
  assert.equal(await panel.locator('.account-library-copy br').count(),1);
  assert.equal(await page.locator('#account-street-brand').isVisible(),false);
  assert.equal(await page.locator('#account-login').isVisible(),false);
  assert.equal(await page.locator('#account-guest-home-top-panel').isVisible(),false);
  assert.equal(await page.locator('#account-public-market-open').isVisible(),false);
  assert.equal(await page.locator('#account-guest-top').isVisible(),true);
  const libraryViewport=page.viewportSize();
  for(const [width,height] of [[1280,900],[390,844]]){
   await page.setViewportSize({width,height});
   assert.equal(await panel.locator('.account-library-index').evaluate(el=>getComputedStyle(el).flexDirection),'column');
   const bounds=await panel.locator('.account-library-index button').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));
   assert.ok(bounds.every((y,i)=>i===0||y>bounds[i-1]));
   assert.equal(await page.locator('#account-guest-home').isVisible(),false);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  if(libraryViewport)await page.setViewportSize(libraryViewport);
  await captureGuest('library-index');
  for(const chapter of libraryIndex.chapters){
   await panel.getByRole('button',{name:'●'+chapter.title,exact:true}).click();
   const v=await (await fetch(origin+'/api/account/library?t='+chapter.id)).json();
   await panel.locator('pre').waitFor();
   assert.equal(await panel.locator('pre').textContent(),v.chapter.parts.map(p=>p.text).join(''));
   assert.equal(await panel.locator('pre').evaluate(el=>getComputedStyle(el).textAlign),'left');
   assert.equal(await panel.locator('.account-library-copy button').textContent(),'[回到項目列表]');
   await panel.getByRole('img',{name:'圖書館員',exact:true}).evaluate(img=>img.decode());
   if(chapter.id===libraryIndex.chapters[0].id)await captureGuest('library-chapter');
   await panel.getByRole('button',{name:'[回到項目列表]',exact:true}).click();
   await panel.getByRole('button',{name:'●'+libraryIndex.chapters[0].title,exact:true}).waitFor();
  }
  const libAsset='assets/image/kao/kaolib.png',libBytes=await readFile(join(sourceRoot,libAsset));
  const libResponse=await fetch(origin+'/'+libAsset);assert.equal(libResponse.status,200);assert.deepEqual(Buffer.from(await libResponse.arrayBuffer()),libBytes);
  assert.equal(createHash('sha256').update(libBytes).digest('hex'),manifest.assets[libAsset.slice(7)].sha256);
  assert.equal(await status(origin),libraryStart);assert.equal(posts.length,0);
  await page.locator('#account-guest-top').click();
  assert.equal(await page.locator('#account-login').isVisible(),true);
  assert.equal(await page.locator('#account-street-brand').isVisible(),true);
  assert.equal(await home.isVisible(),true);
  assert.equal(await panel.isVisible(),false);
  assert.equal(await status(origin),libraryStart);assert.equal(posts.length,0);
  if(publicMarket){
   stage='F77 guest blank wholesale';
   await page.locator('#account-guest-directory-open').click();
   await page.locator('#account-guest-market-open').click();
   assert.equal(await page.locator('#account-guest-home').isVisible(),false);
   const m=page.locator('#account-public-market-panel');
   await m.locator('table').waitFor({state:'attached'});
   assert.equal(await m.locator('tr').count(),0);
   assert.equal(await m.locator('form').count(),0);assert.equal(await status(origin),1);
  }
  stage='registration';
  const navRevision=await status(origin),navPosts=posts.length;
  await page.locator('#account-register-open').click();
  assert.equal(await page.locator('#account-register').isVisible(),true);
  assert.equal(await page.locator('#account-login').isVisible(),false);
  assert.equal(await page.locator('#account-street-brand').isVisible(),false);
  await page.locator('#account-guest-register img[data-account-guide-raster]').evaluate(img=>img.decode());
  await captureGuest('street-register');
  await page.locator('#account-register input[name=password]').fill('not-sent');
  await page.locator('#account-register-back').click();
  assert.equal(await page.locator('#account-register input[name=password]').inputValue(),'');
  assert.equal(await page.locator('#account-login').isVisible(),true);
  await page.locator('#account-register-open').click();
  assert.equal(await status(origin),navRevision);assert.equal(posts.length,navPosts);
  await page.locator('#account-register input[name=ownerName]').fill('f56owner');
  await page.locator('#account-register input[name=shopName]').fill('f56 source shop');
  await page.locator('#account-register select[name=icon]').selectOption('3');
  await page.locator('#account-register input[name=password]').fill('f56old');
  await page.locator('#account-register input[name=confirmation]').fill('f56old');
  const registrationReadStart=guestReadOrder.length;
  assert.equal((await submit(page,origin,'#account-register','register',200)).revision,2);
  assert.deepEqual(guestReadOrder.slice(registrationReadStart),['/api/account/status','/api/account/commerce','/api/account/status','/api/account/news-top/public'],'F111 guest TOP revision comes from status after commerce/possible Turn');
  await page.locator('#account-guest').waitFor({state:'visible'});
  await secretFree(page);
  const registeredTop=(await (await fetch(origin+'/api/account/news-top/public')).json());assert.equal(registeredTop.revision,2);assert.equal(registeredTop.ranking.rows.length,1);
  stage='F106 registered public TOP client';
  const registeredClient=await page.evaluate(async()=>{
    const {createAccountEntryClient}=await import('/account-entry-client.js');
    return createAccountEntryClient().newsRanking({guest:true,kind:'top'});
  });
  assert.equal(registeredClient.kind,'ok','registered public TOP wire '+JSON.stringify(registeredTop));
  assert.equal(registeredClient.revision,registeredTop.revision);assert.deepEqual(registeredClient.ranking,registeredTop.ranking);
  stage='F106 registered TOP render';
  try{await home.getByRole('heading',{name:registeredTop.ranking.title,exact:true}).waitFor();}
  catch(error){console.error('F106 public TOP render diagnostics '+JSON.stringify({panelText:await home.textContent(),panelHidden:await home.getAttribute('hidden'),errors}));throw error;}
  assert.equal(await home.locator('tr').count(),2);
  await assertRankingRows(home,registeredTop);
  assert.ok((await home.innerText()).includes('f56 source shop'));for(const img of await home.locator('img').all())await img.evaluate(x=>x.decode());
  stage='login';
  assert.equal((await login(page,origin,'f56old',200)).revision,3);
  await page.locator('#account-owner').waitFor({state:'visible'});
  assert.equal(await page.locator('#account-menu').isVisible(),true);
  assert.equal(await page.locator('#account-guest-heading').isVisible(),false);
  await page.locator('[data-account-group="facility"]').click();assert.equal(await page.locator('[data-account-subgroup="facility"]').isVisible(),true);
  await page.locator('[data-account-group="self"]').click();
  await page.locator('#account-shop-art').waitFor({state:'visible'});
  const ownerArt=page.locator('#account-owner-art');await ownerArt.waitFor({state:'visible'});
  assert.deepEqual(await ownerArt.locator('img').evaluateAll(imgs=>imgs.map(img=>img.getAttribute('src'))),['/assets/image/kao/kao3.png']);
  const headerJob=page.locator('#account-header-job img');assert.equal(await headerJob.getAttribute('src'),'/assets/image/job/job.gif');await headerJob.evaluate(img=>img.decode());
  assert.equal(await page.locator('#account-shop-help').isVisible(),true);await page.locator('#account-shop-help img').evaluate(img=>img.decode());
  assert.equal(await page.locator('#account-shop-shelf-host #account-shelves-rows').count(),1);assert.equal(await page.locator('#account-shop-shelf-host').isVisible(),true);
  assert.equal(await page.locator('#account-shop-title').innerText(),'● f56 source shop店鋪');
  for(const img of await ownerArt.locator('img').all())await img.evaluate(x=>x.decode());
  for(const img of await page.locator('#account-shop-art img[data-account-raster]').all())await img.evaluate(x=>x.decode());
  assert.equal(await page.locator('#account-scene-items img').count(),0);
  assert.equal(await page.locator('#account-scene-dwarf').isDisabled(),true);
  assert.equal(await page.locator('#account-owner-header').isVisible(),true);
  assert.equal(await page.locator('#account-scene-stock').isEnabled(),true);
  await page.locator('#account-scene-stock').click();
  assert.equal(await page.locator('#account-warehouse').evaluate(x=>document.activeElement===x),true);
  assert.equal(await page.locator('[data-account-page=stock]').isVisible(),true);
  assert.equal(await page.locator('[data-account-page=shop]').isVisible(),false);
  await page.locator('#account-owner-home').click();
  assert.equal(await page.locator('[data-account-page=shop]').isVisible(),true);
  assert.equal(await page.locator('[data-account-page=stock]').isVisible(),false);
  assert.equal(await page.locator('#account-owner-name').innerText(),'店主：f56owner');
  assert.equal(await page.locator('#account-shop-name').innerText(),'f56 source shop');
  const oldCookie=(await context.cookies()).find(c=>c.name==='akimono_owner');
  assert.ok(oldCookie?.httpOnly);assert.equal(oldCookie.path,'/api/account');assert.equal(oldCookie.sameSite,'Strict');
  await secretFree(page);
  const readCommerce=async()=>{
    const d=await page.evaluate(async()=>{const r=await fetch('/api/account/commerce',{cache:'no-store'});return {status:r.status,json:await r.json()};});
    assert.equal(d.status,200);assert.equal(d.json.shop.id,100);
    const cookie=(await context.cookies()).find(c=>c.name==='akimono_owner');
    assert.ok(cookie?.httpOnly);
    // Actual F candidate client makes a real read against D98; no fabricated DTO.
    const f=createAccountEntryClient((path,options)=>{
      assert.equal(path,'/api/account/commerce');assert.equal(options.method,'GET');
      return fetch(origin+path,{...options,headers:{...options.headers,cookie:cookie.name+'='+cookie.value}});
    });
    const projected=await f.commerce();
    assert.equal(projected.kind,'ok','exact F candidate client rejected native candidate commerce');
    assert.equal(projected.revision,d.json.revision);
    assert.equal(projected.sceneGarbage,d.json.shop.garbage);
    const expectedBags=Math.min(6,Math.trunc(0.9+d.json.shop.garbage/1000000));
    const bagLayer=page.locator('#account-scene-bags');assert.equal(await bagLayer.locator('img').count(),expectedBags);
    for(const bag of await bagLayer.locator('img').all())await bag.evaluate(x=>x.decode());
    assert.equal(await page.locator('#account-status-shop').innerText(),d.json.shop.shopName);
    assert.equal(await page.locator('#account-status-money').innerText(),d.json.shop.money.toLocaleString('zh-TW')+' G');
    assert.equal(await page.locator('#account-status-time').innerText(),d.json.ownerClock.label);
    assert.equal(projected.ownerClock.remainingSeconds,d.json.nowSeconds-d.json.shop.time);
    assert.deepEqual(projected.ownerClock,d.json.ownerClock);
    assert.equal(projected.warehouse?.blocked,d.json.warehouse.blocked);
    assert.equal(projected.showcase?.rows.length,d.json.shop.showcaseCount);
    assert.ok(projected.balance);
    if(ownerInformation){
      const {balance,showcase,shop}=d.json;
      assert.equal(balance.source,'r4-frozen-inc-info-owner.v1');assert.equal(showcase.source,'r4-frozen-inc-sc-owner.v1');
      assert.equal(projected.balance.source,balance.source);assert.equal(projected.showcase.source,showcase.source);
      assert.equal(balance.shopId,shop.id);assert.equal(showcase.shopId,shop.id);assert.equal(balance.ownerName,shop.ownerName);assert.equal(balance.shopName,shop.shopName);assert.equal(balance.money,shop.money);assert.deepEqual(balance.clock,d.json.ownerClock);
      assert.equal(balance.rankPosition,1);assert.equal(balance.guildFee,null);assert.equal(balance.baseTaxRate,0);assert.equal(showcase.showcaseCount,shop.showcaseCount);
      assert.equal(await status(origin),d.json.revision,'read-only owner projection must not publish a new revision');
      for(const forbidden of ['ownerCredentials','ownerDirectory','careerProof','passwordHash','f56old'])assert.ok(!JSON.stringify(d.json).includes(forbidden));
      const body=await page.locator('#account-balance-rows').innerText();assert.ok(body.includes('本期銷售額'));assert.ok(body.includes('前期支出'));assert.ok(body.includes(String(balance.point)));
      for(const row of showcase.rows){assert.equal(row.itemId,shop.showcase[row.shelf]);if(row.itemId){assert.equal(row.price,shop.prices[row.shelf]);assert.equal(row.removeLink.no,row.shelf);assert.equal(Boolean(row.itemLink),row.stock>0);}else{assert.equal(row.removeLink,null);assert.equal(row.itemLink,null);}}
    }
    assert.equal(await page.locator('#account-time').innerText(),d.json.ownerClock.label);
    assert.equal(await page.locator('#account-money').innerText(),d.json.shop.money.toLocaleString('zh-TW')+' G');
    return d.json;
  };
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
    return result;
  }
  const useAt=async(offer,endpoint,revision)=>{
    await ownerNav(page,'self','account-use');
    assert.equal(await page.locator('#account-use').isVisible(),true);
    assert.equal(await page.locator('#account-warehouse').isVisible(),false);
    assert.ok(offer?.canUse&&offer.maxUseCount>=1,'actual source offer required');
    const row=useRow(offer);
    assert.equal(await row.count(),1);
    const beforePosts=posts.length;
    await row.getByRole('button',{name:'查看用途：'+offer.useName,exact:true}).click();
    assert.equal(await row.locator('.account-use-detail').isVisible(),true);
    assert.equal(await page.locator('#account-use-rows .account-use-detail:visible').count(),1);
    assert.equal(await row.getByRole('heading',{name:offer.useName,exact:true}).isVisible(),true);
    const facts=row.locator('.account-use-facts');
    for(const [key,value] of [['用途',offer.useName],['費用',offer.moneyPerUse+' G／次'],['時間',offer.timePerUseSeconds+' 秒／次'],['持有',offer.itemName+' '+offer.owned]]){
      assert.equal(await facts.getByRole('rowheader',{name:key,exact:true}).locator('..').locator('td').innerText(),value);
    }
    if(Array.isArray(offer.materialRoutes)&&offer.materialRoutes.length){
      const actual=await facts.locator('.account-use-materials tr').allTextContents();
      assert.deepEqual(actual.slice(1),offer.materialRoutes.map(m=>m.name+String(m.required)+String(m.owned)+String(m.missing)));
    }
    assert.equal(await status(origin),revision);assert.equal(posts.length,beforePosts);
    if(offer.itemId===63&&process.env.F122_VISUAL_DIR){
      const original=page.viewportSize(),prefix=ownerInformation?'owner-info':publicMarket?'public-market':'default';
      await mkdir(process.env.F122_VISUAL_DIR,{recursive:true});
      for(const [name,width,height] of [['desktop',1280,900],['mobile',390,844]]){
        await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0));
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await page.screenshot({path:join(process.env.F122_VISUAL_DIR,prefix+'-'+name+'-use.png'),fullPage:true});
      }
      if(original)await page.setViewportSize(original);
    }
    await row.getByRole('button',{name:'返回物品使用清單',exact:true}).click();
    assert.equal(await row.locator('.account-use-detail').isVisible(),false);
    assert.equal(await row.getByRole('button',{name:'查看用途：'+offer.useName,exact:true}).evaluate(el=>el===document.activeElement),true);
    assert.equal(await status(origin),revision);assert.equal(posts.length,beforePosts);
    await row.getByRole('button',{name:'查看用途：'+offer.useName,exact:true}).click();
    const input=row.locator('input[aria-label="自訂數量"]');
    if(!offer.singleUseOnly)await input.fill('1');
    return mutateAt(row.getByRole('button',{name:'使用',exact:true}),endpoint,{expectedRevision:revision,itemId:offer.itemId,useId:offer.useId,requestedCount:1});
  };
  stage='actual initial commerce DTO';
  let state=await readCommerce();
  assert.equal(state.revision,3);
  assert.equal(state.warehouse.blocked,false);
  assert.equal(state.warehouse.rows.find(x=>x.itemId===79).count,5);
  assert.equal(state.shop.showcaseCount,1);
  await ownerNav(page,'self','account-warehouse');assert.equal(await page.locator('#account-warehouse').isVisible(),true);
  assert.equal(await page.locator('#account-use').isVisible(),false);
  const useNavRevision=state.revision,useNavPosts=posts.length;
  await page.locator('#account-use-open').click();
  assert.equal(await page.locator('#account-use').isVisible(),true);
  assert.equal(await page.locator('#account-warehouse').isVisible(),false);
  await page.locator('#account-use-back').click();
  assert.equal(await page.locator('#account-warehouse').isVisible(),true);
  assert.equal(await page.locator('#account-use').isVisible(),false);
  assert.equal(await status(origin),useNavRevision);assert.equal(posts.length,useNavPosts);
  assert.equal(await page.locator('#account-shelves').isVisible(),false);assert.equal(await page.locator('#account-balance').isVisible(),false);
  await ownerNav(page,'self','account-shelves');assert.equal(await page.locator('#account-shelves').isVisible(),true);assert.equal(await page.locator('#account-warehouse').isVisible(),false);
  await ownerNav(page,'self','account-balance');assert.equal(await page.locator('#account-balance').isVisible(),true);assert.equal(await page.locator('#account-shelves').isVisible(),false);
  assert.ok((await page.locator('#account-balance-rows').innerText()).includes(state.balance.jobName));
  const balanceTable=page.locator('.account-native-balance');
  assert.equal(await balanceTable.count(),1);
  assert.ok((await balanceTable.locator('.account-balance-name').innerText()).includes(state.shop.shopName));
  const balanceValue=async label=>await balanceTable.getByRole('rowheader',{name:label,exact:true}).locator('xpath=following-sibling::td[1]').innerText();
  assert.equal(await balanceValue('資金'),state.shop.money.toLocaleString('zh-TW')+' G');
  assert.equal(await balanceValue('擁有時間'),state.ownerClock.label);
  assert.equal(await balanceValue('職業'),state.balance.jobName);
  assert.equal(await balanceValue('本期維持費'),state.balance.accruedMaintenance.toLocaleString('zh-TW')+' G + '+state.balance.shelfMaintenance.toLocaleString('zh-TW')+' G');
  if(ownerInformation){assert.equal(await balanceValue('點數'),String(state.balance.point));assert.equal(await balanceValue('本期銷售額'),state.balance.salesToday.toLocaleString('zh-TW')+' G');
   const metricPosts=posts.length,original=page.viewportSize();
   const p=Math.trunc(state.balance.rank/100),g=Math.min(100,Math.trunc(state.balance.garbage/50000));
   for(const [label,id,asset,n,copy] of [['人氣','account-shop-popularity','b',p,p+'%'],['垃圾','account-shop-garbage','r',g,['漂亮','乾淨','普通','髒亂','垃圾屋'][Math.min(4,Math.trunc(g/20))]]]){
    const expected=[[asset,n],['t',100-n]].filter(([,w])=>w>0).map(([a,w])=>['/assets/image/'+a+'.gif',w,12]);
    const cell=balanceTable.getByRole('rowheader',{name:label,exact:true}).locator('xpath=following-sibling::td[1]');
    for(const host of [cell,page.locator('#'+id)]){
     assert.equal(await host.textContent(),copy);
     assert.deepEqual(await host.locator('img').evaluateAll(imgs=>imgs.map(i=>[i.getAttribute('src'),i.width,i.height])),expected);
     await host.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
    }
   }
   for(const width of [320,390,640,1280]){await page.setViewportSize({width,height:900});assert.ok(await balanceTable.locator('.account-owner-source-metric').evaluateAll(xs=>xs.every(x=>x.scrollWidth<=x.clientWidth+1&&x.getBoundingClientRect().right<=innerWidth+1)));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
   await page.setViewportSize({width:1280,height:900});
   const desktopMetrics=await balanceTable.locator('.account-owner-source-metric').evaluateAll(xs=>xs.map(x=>{
    const bar=x.querySelector('.account-owner-source-bar'),label=x.lastElementChild,cell=x.closest('td');
    if(!bar||!label||!cell)return false;
    const a=bar.getBoundingClientRect(),b=label.getBoundingClientRect(),d=cell.getBoundingClientRect();
    return a.width>=99&&a.width<=101&&b.left>=a.right-1&&b.right<=d.right+1&&Math.abs((a.top+a.bottom-b.top-b.bottom)/2)<=2;
   }));
   assert.deepEqual(desktopMetrics,[true,true]);
   if(original)await page.setViewportSize(original);
   assert.equal(await status(origin),state.revision);assert.equal(posts.length,metricPosts);
   log('F201_BALANCE_DESKTOP_SOURCE_LINE',{bothMetrics:true,barWidth:100,viewport:1280,formalPlayerAcceptance:false});
   log('F200_OWNER_SOURCE_METRICS',{rank:p,garbagePercent:g,bothHosts:true,sourceRasters:true,noMutation:true,widths:[320,390,640,1280],formalPlayerAcceptance:false});
  }
  else{assert.equal(await balanceTable.getByRole('rowheader',{name:'點數',exact:true}).count(),0);assert.equal(await balanceTable.getByRole('rowheader',{name:'本期銷售額',exact:true}).count(),0);}
  for(const img of await page.locator('#account-balance-art img').all())await img.evaluate(x=>x.decode());
  const captureSelfPage=async name=>{
   if(!process.env.F122_VISUAL_DIR)return;
   await mkdir(process.env.F122_VISUAL_DIR,{recursive:true});
   const original=page.viewportSize(),prefix=ownerInformation?'owner-info':publicMarket?'public-market':'default';
   for(const [kind,width,height] of [['desktop',1280,900],['mobile',390,844]]){
    await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:join(process.env.F122_VISUAL_DIR,prefix+'-'+kind+'-'+name+'.png'),fullPage:true});
   }
   if(original)await page.setViewportSize(original);
  };
  await captureSelfPage('balance');
  const procedurePosts=posts.length;
  await ownerNav(page,'self','account-password');
  assert.equal(await page.locator('#account-password').isVisible(),true);
  assert.equal(await page.locator('#account-balance').isVisible(),false);
  assert.equal(await page.locator('[data-account-page="procedures"] form').count(),1);
  assert.equal(await page.locator('.account-procedure-unavailable input,.account-procedure-unavailable button,.account-procedure-unavailable form').count(),0);
  assert.equal(await page.locator('#account-password input[type="password"]').count(),2);
  await captureSelfPage('procedures');
  assert.equal(await status(origin),state.revision);assert.equal(posts.length,procedurePosts);
  const inspectSweep=async label=>{
   assert.ok(state.sweep,'reviewed owner sweep projection');
   const readOnlyPosts=posts.length;
   await ownerNav(page,'self','account-sweep-section');
   assert.equal(await page.locator('#account-sweep-section').isVisible(),true);
   assert.equal(await page.locator('#account-balance').isVisible(),false);
   const art=page.locator('#account-sweep-art img');
   assert.equal(await art.getAttribute('src'),'/assets/image/kao/kaosweep.png');await art.evaluate(x=>x.decode());
   assert.equal(await page.locator('#account-sweep').isVisible(),state.sweep.canSweep);
   const options=await page.locator('#account-sweep select[name="preset"] option').evaluateAll(xs=>xs.map(x=>[x.value,x.textContent]));
   assert.deepEqual(options,[['0','請選擇'],...state.sweep.options.map(x=>[String(x.hours),x.label])]);
   assert.equal(await page.locator('#account-sweep-title').innerText(),'● 打掃');
   assert.equal(await page.locator('#account-sweep button[type=submit]').textContent(),'進行清掃');
   const advice=await page.locator('#account-sweep-advice').innerText();assert.ok(advice.startsWith('清潔人員：'));
   if(state.sweep.garbageKg===0)assert.ok(advice.includes('沒有明顯的垃圾'));
   else{assert.ok(advice.includes(String(state.sweep.garbageKg)+' kg'));assert.ok(advice.includes(String(state.sweep.estimatedHours)+' 小時'));}
   await captureSelfPage(label);
   // C178 regression: actual summary cell and text at mobile width.
   const beforeViewport=page.viewportSize();
   await page.setViewportSize({width:390,height:844});
   const geometry=await page.locator('#account-status-time').evaluate(el=>{
    const host=el.closest('.status-scroll'),r=el.getBoundingClientRect(),h=host.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(el);
    const text=range.getBoundingClientRect();return {inside:r.left>=h.left-1&&r.right<=h.right+1&&text.left>=h.left-1&&text.right<=h.right+1,scroll:host.scrollWidth<=host.clientWidth+1,text:el.textContent};
   });
   assert.equal(geometry.inside,true,JSON.stringify(geometry));assert.equal(geometry.scroll,true);assert.equal(geometry.text,state.ownerClock.label);
   if(beforeViewport)await page.setViewportSize(beforeViewport);
   assert.equal(await status(origin),state.revision);assert.equal(posts.length,readOnlyPosts);
  };
  await inspectSweep('sweep-initial');
  assert.equal(await itemRow('禮物卷').count(),1);
  await ownerNav(page,'self','account-warehouse');
  // F45 real category controls on the actually served renderer.
  const categories=page.locator('#account-warehouse-rows nav[aria-label="販售商品分類"] button');
  assert.equal(await categories.count(),11);
  const voucher=state.warehouse.rows.find(x=>x.itemId===79);
  assert.ok(voucher&&voucher.storage===false);
  const detail=state.warehouse.marketItems.find(x=>x.itemId===79);assert.equal(detail.count,voucher.count);
  const beforeDetailPosts=posts.length;
  assert.equal(await categories.locator('img').count(),10);
  for(const img of await categories.locator('img').all())await img.evaluate(x=>x.decode());
  const voucherLink=itemRow('禮物卷').getByRole('button',{name:'禮物卷',exact:true});
  await voucherLink.click();
  const voucherDetails=page.locator('#account-item-detail');
  assert.equal(await voucherDetails.isVisible(),true);
  assert.equal(await voucherDetails.locator('.account-item-source-description').textContent(),'得到你想要的！');
  assert.equal(await voucherDetails.locator('.account-item-facts tr').filter({has:page.getByRole('rowheader',{name:'庫存',exact:true})}).locator('td').innerText(),detail.count+' 枚／'+detail.stockLimit);
  await voucherDetails.getByRole('button',{name:'返回倉庫',exact:true}).click();
  assert.equal(await voucherLink.evaluate(el=>el===document.activeElement),true);
  assert.equal(posts.length,beforeDetailPosts);assert.equal(await status(origin),state.revision);
  // F207.1: effective Watlas theme overrides legacy IMG.i to 32px;
  // category art remains 16px and mobile retains 44px touch targets.
  const stockViewport=page.viewportSize();
  const stockIcon=voucherLink.locator('img.account-item-art');
  assert.equal(await stockIcon.getAttribute('src'),'/assets/image/item-no-79.png');
  await stockIcon.evaluate(img=>img.decode());
  const stockCategoryIcon=page.locator('#account-warehouse-rows .warehouse-categories img').first();
  await stockCategoryIcon.evaluate(img=>img.decode());
  for(const width of [320,390,640,1280]){
   await page.setViewportSize({width,height:900});
   const geometry=await voucherLink.evaluate(button=>{
    const icon=button.querySelector('img.account-item-art'),r=icon.getBoundingClientRect();
    return {width:r.width,height:r.height,buttonHeight:button.getBoundingClientRect().height,documentWidth:document.documentElement.scrollWidth,viewport:innerWidth};
   });
   assert.equal(geometry.width,32);assert.equal(geometry.height,32);
   assert.deepEqual(await stockCategoryIcon.evaluate(img=>{const r=img.getBoundingClientRect();return [r.width,r.height]}),[16,16]);
   if(width<=640)assert.ok(geometry.buttonHeight>=44,JSON.stringify(geometry));
   else assert.ok(geometry.buttonHeight>=32&&geometry.buttonHeight<44,JSON.stringify(geometry));
   assert.ok(geometry.documentWidth<=geometry.viewport,JSON.stringify(geometry));
  }
  if(stockViewport)await page.setViewportSize(stockViewport);
  assert.equal(posts.length,beforeDetailPosts);assert.equal(await status(origin),state.revision);
  log('F207_1_STOCK_RENDERED_ICON',{itemId:79,icon:32,categoryIcon:16,widths:[320,390,640,1280],mobileTouch:44,noMutation:true,formalPlayerAcceptance:false});
  if(ownerInformation){const wireRow=state.warehouse.rows.find(r=>r.itemId===79),graph=itemRow('禮物卷').locator('.source-market-graph');assert.equal(await graph.getAttribute('aria-label'),wireRow.graphDisplay.text);assert.deepEqual(await graph.locator('img').evaluateAll(imgs=>imgs.map(i=>[i.getAttribute('src'),i.width,i.height])),wireRow.graphDisplay.segments.filter(s=>s.kind==='image').map(s=>['/assets/image/'+s.asset,Math.max(0,s.width),s.height]));}
  if(process.env.F122_VISUAL_DIR){
   await mkdir(process.env.F122_VISUAL_DIR,{recursive:true});const original=page.viewportSize(),prefix=ownerInformation?'owner-info':publicMarket?'public-market':'default';
   for(const [name,width,height] of [['desktop',1280,900],['mobile',390,844]]){await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:join(process.env.F122_VISUAL_DIR,prefix+'-'+name+'-stock.png'),fullPage:true});}
   if(original)await page.setViewportSize(original);
  }
  const other=state.warehouse.types.find(x=>x.id!==voucher.typeId);
  await categories.nth(other.id).click();
  assert.equal(await categories.nth(other.id).evaluate(el=>el===document.activeElement),true);
  assert.equal(await itemRow('禮物卷').count(),0);
  await categories.first().click();assert.equal(await itemRow('禮物卷').count(),1);
  assert.equal(state.balance.source,ownerInformation?'r4-frozen-inc-info-owner.v1':'r4-frozen-inc-info-independent.v1');
  assert.equal(state.showcase.source,ownerInformation?'r4-frozen-inc-sc-owner.v1':'r4-frozen-inc-sc.v1');
  for(const o of state.useOffers.filter(x=>x.itemId===13)){
    assert.equal(o.owned,0);assert.equal(o.canUse,false);
    assert.equal(await useRow(o).count(),1);
    assert.equal(await useRow(o).getByRole('button',{name:'使用',exact:true}).count(),0);
  }
  stage='gift map exchange';
  let result=await useAt(state.useOffers.find(o=>o.itemId===79&&o.useId===0),'gift',state.revision);
  assert.equal(result.details.effectiveCount,1);
  if(useResult){
   const v=result.details.useResult;assert.equal(result.details.useResultStatus,'available');assert.equal(v.revision,result.revision);
   assert.equal(v.shopId,100);assert.equal(v.itemId,79);assert.equal(v.useId,0);
   assert.equal(v.lines.find(l=>l.kind==='consumed').rows.find(r=>r.itemId===79).remaining,3);
   assert.equal(v.lines.find(l=>l.kind==='acquired').rows.find(r=>r.itemId===9).remaining,1);
   assert.equal(await page.locator('#account-use-result').isVisible(),true);
   assert.equal(await page.locator('#account-use').isVisible(),true);
   assert.equal(await page.locator('#account-warehouse').isVisible(),false);
   assert.ok((await page.locator('#account-use-result').innerText()).includes(v.lines.find(l=>l.kind==='consumed').text.trim()));
  }
  state=await readCommerce();
  assert.equal(state.warehouse.rows.find(x=>x.itemId===9).count,1);
  assert.equal(state.warehouse.rows.find(x=>x.itemId===79).count,3);
  stage='legal discard to market';
  await ownerNav(page,'self','account-warehouse');
  const maps=itemRow('到附近礦山的地圖');
  assert.equal(await maps.count(),1);
  await maps.getByRole('button',{name:'到附近礦山的地圖',exact:true}).click();
  const discardHost=page.locator('#account-item-detail');
  assert.equal(await discardHost.isVisible(),true);
  assert.equal(await discardHost.getByRole('button',{name:'陳列',exact:true}).count(),0,'source #9 noshowcase');
  assert.equal(await discardHost.getByRole('button',{name:'丟棄',exact:true}).count(),1);
  await discardHost.locator('input[aria-label="自訂數量"]').fill('1');
  result=await mutateAt(discardHost.getByRole('button',{name:'丟棄',exact:true}),'discard',{expectedRevision:state.revision,itemId:9,count:1});
  assert.equal(await page.locator('#account-item-detail').innerText(),'');
  assert.equal(result.details.discardedCount,1);assert.equal(result.details.stockAfter,0);
  state=await readCommerce();
  await inspectSweep('sweep-after-discard');
  stage='live market quote and paid purchase';
  await ownerNav(page,'trade','account-market');
  const offer=state.marketOffers.find(x=>x.itemId===9);
  assert.ok(offer?.canBuy&&offer.price>0&&offer.marketStock>0);
  const market=page.locator('#account-market-rows .account-market-table tr[data-market-item="'+offer.itemId+'"][data-market-shelf="'+offer.shelf+'"]');
  assert.equal(await market.count(),1);
  assert.equal(await market.getByRole('button',{name:offer.name,exact:true}).count(),1);
  assert.equal(await market.locator('td').nth(1).innerText(),'@'+offer.price+' G');
  assert.equal(await market.locator('td').nth(2).innerText(),'剩下'+offer.marketStock+'份');
  assert.equal(await market.locator('td').nth(3).innerText(),offer.owned?'持有'+offer.owned+'份':'');
  await market.locator('img').evaluate(img=>img.decode());
  const marketNavPosts=posts.length;
  const marketVisual=async name=>{
   if(!process.env.F122_VISUAL_DIR)return;
   const original=page.viewportSize(),prefix=ownerInformation?'owner-info':publicMarket?'public-market':'default';
   await mkdir(process.env.F122_VISUAL_DIR,{recursive:true});
   for(const [viewport,width,height] of [['desktop',1280,900],['mobile',390,844]]){
    await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:join(process.env.F122_VISUAL_DIR,prefix+'-'+viewport+'-'+name+'.png'),fullPage:true});
   }
   if(original)await page.setViewportSize(original);
  };
  await marketVisual('market');
  await market.getByRole('button',{name:offer.name,exact:true}).click();
  const purchase=page.locator('#account-market-rows .account-market-detail[data-market-item="'+offer.itemId+'"][data-market-shelf="'+offer.shelf+'"]');
  assert.equal(await purchase.isVisible(),true);assert.equal(await page.locator('.account-market-detail:visible').count(),1);
  assert.equal(await page.locator('.account-market-list').isVisible(),false);
  const fields=purchase.locator('.account-buy-facts');
  for(const [label,value] of [['店名','市場'],['商品',offer.name],['價格','@'+offer.price+' G'],['販售庫存數',offer.marketStock+'份'],['自店持有數',offer.owned+'份']]){
   assert.equal(await fields.getByRole('rowheader',{name:label,exact:true}).locator('..').locator('td').innerText(),value);
  }
  if(offer.form?.available)assert.deepEqual(await purchase.locator('select option').evaluateAll(opts=>opts.map(o=>[o.value,o.textContent])),[['0','請選擇'],...offer.form.options.map(o=>[String(o.count),o.label])]);
  assert.equal(await status(origin),state.revision);assert.equal(posts.length,marketNavPosts);
  await marketVisual('buy');
  await purchase.getByRole('button',{name:'返回市場',exact:true}).first().click();
  assert.equal(await market.getByRole('button',{name:offer.name,exact:true}).evaluate(el=>el===document.activeElement),true);
  assert.equal(await status(origin),state.revision);assert.equal(posts.length,marketNavPosts);
  let purchaseRow=purchase;
  if(!publicMarket)await market.getByRole('button',{name:offer.name,exact:true}).click();
  if(publicMarket){
   stage='F77 live public market owner purchase';
   const publicRead=await (await fetch(origin+'/api/account/market')).json();
   assert.equal(publicRead.market.guest,true);assert.deepEqual(publicRead.offers,[]);
   assert.ok(publicRead.market.rows.every(r=>r.owned===null&&r.purchaseLink===null));
   const ownerRead=await page.evaluate(async()=>await(await fetch('/api/account/market')).json());
   assert.equal(ownerRead.revision,state.revision);assert.equal(ownerRead.market.guest,false);
   const sourceRow=ownerRead.market.rows.find(r=>r.itemId===9);assert.ok(sourceRow);
   assert.equal(sourceRow.price,offer.price);assert.equal(sourceRow.shelf,offer.shelf);
   await page.locator('#account-public-market-open').click();
   purchaseRow=page.locator('#account-public-market-panel tr').filter({has:page.getByText(offer.name,{exact:true})});
   await purchaseRow.waitFor();assert.equal(await purchaseRow.count(),1);
   assert.ok((await purchaseRow.innerText()).includes(sourceRow.priceText));
   assert.ok((await purchaseRow.innerText()).includes(sourceRow.stockText));
   const icon=purchaseRow.locator('img');await icon.evaluate(img=>img.decode());
   const file='image/item-type'+sourceRow.typeId+'.png',bytes=await readFile(join(sourceRoot,'assets',file));
   assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.assets[file].sha256);
   assert.deepEqual(Buffer.from(await (await fetch(origin+'/assets/'+file)).arrayBuffer()),bytes);
   assert.equal(await status(origin),state.revision);
  }
  await purchaseRow.locator('input[aria-label="自訂數量"]').fill('1');
  result=await mutateAt(purchaseRow.getByRole('button',{name:publicMarket?'進貨':'購買',exact:true}),'buy',{expectedRevision:state.revision,itemId:9,requestedCount:1,marketShelf:offer.shelf,expectedPrice:offer.price});
  assert.equal(result.details.totalPaid,offer.price);assert.equal(result.details.purchasedCount,1);
  const receipt=page.locator('.account-market-receipt');assert.equal(await receipt.isVisible(),true);
  assert.ok((await receipt.innerText()).includes('合計 '+result.details.totalPaid+' G'));
  assert.ok((await receipt.innerText()).includes('消費時間 '+result.details.timeConsumedSeconds+' 秒'));
  assert.ok((await receipt.innerText()).includes('本次已提交版本：'+result.revision));
  assert.equal(await page.locator('.account-market-detail:visible').count(),0);
  await marketVisual('buy-result');
  const receiptPosts=posts.length;await receipt.getByRole('button',{name:'去倉庫',exact:true}).click();
  assert.equal(await page.locator('#account-warehouse').isVisible(),true);assert.equal(await receipt.count(),0);
  assert.equal(posts.length,receiptPosts);
  state=await readCommerce();
  assert.equal(state.warehouse.rows.find(x=>x.itemId===9).count,1);
  stage='F80 owner-only committed street lists empty';
  const streetRoute=origin+'/api/account/street-lists';
  assert.equal((await fetch(streetRoute)).status,401);
  const streetPanel=page.locator('#account-street-lists-panel');
  const streetOpen=page.locator('#account-street-lists-open');
  const streetRead=()=>page.evaluate(async()=>await(await fetch('/api/account/street-lists')).json());
  await ownerNav(page,'trade','account-street-lists-open');
  await streetPanel.getByRole('heading',{name:'●商店街：依商品顯示'}).waitFor();
  await streetPanel.getByRole('button',{name:'依店名顯示',exact:true}).waitFor();
  assert.equal(await streetPanel.locator('tr').count(),0);
  assert.equal(await status(origin),state.revision);
  stage='source legal shelf listing and removal';
  await ownerNav(page,'self','account-warehouse');
  const gift=itemRow('禮物卷');
  assert.equal(state.warehouse.rows.find(x=>x.itemId===79).storage,false);
  await gift.getByRole('button',{name:'禮物卷',exact:true}).click();
  const giftDetail=page.locator('#account-item-detail');assert.equal(await giftDetail.isVisible(),true);
  assert.equal(await giftDetail.getByRole('button',{name:'陳列',exact:true}).count(),1);
  await giftDetail.locator('select[aria-label="展示架"]').selectOption('0');
  await giftDetail.locator('select[aria-label="標準價格百分比"]').selectOption('100');
  result=await mutateAt(giftDetail.getByRole('button',{name:'陳列',exact:true}),'showcase',{expectedRevision:state.revision,shelf:0,itemId:79,per:100,priceOverride:0});
  assert.equal(result.details.displayedItemId,79);
  state=await readCommerce();
  assert.equal(state.shop.showcase[0],79);assert.equal(state.shop.prices[0],result.details.unitPrice);
  stage='F122.1 native listed item art and responsive visual evidence';
  await ownerNav(page,'self','account-shop-scene');
  const sceneGift=page.locator('#account-scene-items img[src="/assets/image/item-no-79.png"]');
  assert.equal(await sceneGift.count(),1);await sceneGift.evaluate(x=>x.decode());
  const warehouseGift=itemRow('禮物卷').locator('img.account-item-art');assert.equal(await warehouseGift.count(),1);
  assert.equal(await warehouseGift.getAttribute('src'),'/assets/image/item-no-79.png');await warehouseGift.evaluate(x=>x.decode());
  const shelfGift=page.locator('#account-shelves-rows img.account-item-art[src="/assets/image/item-no-79.png"]');
  assert.equal(await shelfGift.count(),1);await shelfGift.evaluate(x=>x.decode());
  assert.equal(await page.locator('#account-street-brand').isVisible(),false);
  const sceneReadStart=posts.length,sceneRevision=state.revision;
  const sceneDetail=page.locator('#account-scene-items button').filter({has:page.locator('img[src="/assets/image/item-no-79.png"]')});
  assert.equal(await sceneDetail.count(),1);await sceneDetail.click();
  assert.equal(await page.locator('[data-account-page="stock"]').isVisible(),false);
  assert.equal(await page.locator('[data-account-page="shop"]').isVisible(),false);
  const itemPage=page.locator('#account-item-detail');
  assert.equal(await itemPage.isVisible(),true);
  assert.equal(await page.locator('[data-account-page="stock"]').isVisible(),false);
  assert.equal(await itemPage.getByRole('heading',{name:'禮物卷',exact:true}).isVisible(),true);
  assert.equal(await itemPage.locator('.account-item-title .account-item-art').getAttribute('src'),'/assets/image/item-no-79.png');
  assert.equal(await itemPage.locator('.account-item-category').getAttribute('src'),'/assets/image/item-type'+state.warehouse.rows.find(r=>r.itemId===79).typeId+'.png');
  for(const img of await itemPage.locator('img').all())await img.evaluate(img=>img.decode());
  const exactGift=state.warehouse.marketItems.find(x=>x.itemId===79);
  assert.ok(exactGift);
  const fact=label=>itemPage.locator('.account-item-facts tr').filter({has:page.getByRole('rowheader',{name:label,exact:true})}).locator('td');
  assert.equal(await fact('庫存').innerText(),exactGift.count+' 枚／'+exactGift.stockLimit);
  assert.equal(await fact('標準價格').innerText(),exactGift.standardPrice.toLocaleString('zh-TW')+' G');
  assert.ok((await itemPage.innerText()).includes('得到你想要的！'));
  assert.equal(await itemPage.getByRole('button',{name:'陳列',exact:true}).count(),1);
  const detailShelf=itemPage.locator('select[aria-label="展示架"] option');
  assert.deepEqual(await detailShelf.evaluateAll(opts=>opts.map(o=>o.value)),state.showcase.rows.map(r=>String(r.shelf)));
  assert.deepEqual(await itemPage.locator('select[aria-label="標準價格百分比"] option').evaluateAll(opts=>opts.map(o=>o.value)),['50','60','70','80','90','100','110','120']);
  assert.equal(await itemPage.getByRole('button',{name:'查看物品使用',exact:true}).count(),1);
  assert.equal(await itemPage.locator('.account-item-use-links button').count(),state.useOffers.filter(o=>o.itemId===79).length);
  const itemViewport=page.viewportSize();
  await page.setViewportSize({width:390,height:844});
  assert.equal(await itemPage.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  if(process.env.F122_VISUAL_DIR){
   await mkdir(process.env.F122_VISUAL_DIR,{recursive:true});
   const label=ownerInformation?'owner-info':publicMarket?'public-market':'default';
   await itemPage.screenshot({path:join(process.env.F122_VISUAL_DIR,label+'-mobile-item-detail.png')});
   await page.screenshot({path:join(process.env.F122_VISUAL_DIR,label+'-mobile-full-item-detail.png'),fullPage:true});
   await page.setViewportSize({width:1280,height:900});await page.screenshot({path:join(process.env.F122_VISUAL_DIR,label+'-desktop-full-item-detail.png'),fullPage:true});
  }
  if(itemViewport)await page.setViewportSize(itemViewport);
  await itemPage.getByRole('button',{name:'返回倉庫',exact:true}).click();
  assert.equal(await itemPage.isVisible(),false);
  assert.equal(await itemPage.innerText(),'');
  assert.equal(await page.locator('[data-account-page="stock"]').isVisible(),true);
  assert.equal(await itemRow('禮物卷').getByRole('button',{name:'禮物卷',exact:true}).evaluate(el=>el===document.activeElement),true);
  assert.equal(await status(origin),sceneRevision);assert.equal(posts.length,sceneReadStart);
  await itemRow('禮物卷').getByRole('button',{name:'禮物卷',exact:true}).click();
  await itemPage.getByRole('button',{name:'查看物品使用',exact:true}).click();
  assert.equal(await page.locator('#account-use').isVisible(),true);
  assert.equal(await itemPage.isVisible(),false);assert.equal(await itemPage.innerText(),'');
  assert.equal(await page.locator('#account-use-rows [data-account-item-id="79"]').first().evaluate(el=>document.activeElement===el),true);
  assert.equal(await page.locator('#account-use-rows .account-use-detail:visible').count(),1);
  assert.equal(await status(origin),sceneRevision);assert.equal(posts.length,sceneReadStart);
  await ownerNav(page,'self','account-shop-scene');
  const shopEvents=page.locator('#account-shop-events');const shopTopic=await page.evaluate(async()=>await(await fetch('/api/account/news/topic')).json());
  await shopEvents.locator('.account-news-rows').waitFor();assert.equal(await shopEvents.locator('.account-news-row').count(),shopTopic.news.rows.length||1);await assertSafeNewsRows(shopEvents,shopTopic.news);
  assert.equal(await page.locator('#account-shop-shelf-host #account-shelves-rows').count(),1);
  const visualDir=process.env.F122_VISUAL_DIR;
  if(visualDir){
   await mkdir(visualDir,{recursive:true});
   const label=ownerInformation?'owner-info':publicMarket?'public-market':'default',viewport=page.viewportSize();
   for(const [name,width,height] of [['desktop',1280,900],['mobile',390,844]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:join(visualDir,label+'-'+name+'-entry.png')});
    await page.screenshot({path:join(visualDir,label+'-'+name+'-full-shop.png'),fullPage:true});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const geometry=await page.locator('#account-shop-scene').evaluate(el=>{const scene=el.querySelector('.shop-c-frame').getBoundingClientRect(),facts=el.querySelector('.account-shop-facts').getBoundingClientRect();return {width:scene.width,height:scene.height,sideBySide:facts.left>=scene.right,stacked:facts.top>=scene.bottom}});
    assert.equal(geometry.width,304);assert.equal(geometry.height,192);assert.equal(name==='desktop'?geometry.sideBySide:geometry.stacked,true);
    await page.locator('#account-shop-scene').scrollIntoViewIfNeeded();
    await page.locator('#account-shop-scene').screenshot({path:join(visualDir,label+'-'+name+'-scene.png')});
    assert.equal(await sceneGift.isVisible(),true);
   }
   if(viewport)await page.setViewportSize(viewport);
  }
  log('F123 owner page navigation',{onePane:true,warehouse:true,shelves:true,balance:true,market:true,scene:true});
  log('F122.1 native art',{itemId:79,scene:true,warehouse:true,shelf:true,visualArtifactRequested:Boolean(visualDir)});
  stage='F80 legal listing visible through both live street views';
  const listing=await streetRead();assert.equal(listing.revision,state.revision);
  assert.equal(listing.peerPurchaseAvailable,false);assert.equal(listing.products.rows.length,1);
  const listed=listing.products.rows[0];assert.equal(listed.itemId,79);assert.equal(listed.price,state.shop.prices[0]);assert.equal(listed.buy,null);
  await ownerNav(page,'trade','account-street-lists-open');await streetPanel.locator('tr').getByText(listed.name,{exact:true}).waitFor();
  assert.equal(await streetPanel.locator('tr').count(),1);
  assert.deepEqual(await streetPanel.locator('tr td').allTextContents(),[listed.name,'@'+listed.price.toLocaleString('zh-TW')+' G',listed.stock?'剩下'+listed.stock+listed.scale:'已售完','RANK '+listed.rank,listed.shopname]);
  assert.equal(await streetPanel.locator('a,form').count(),0);
  const streetPosts=posts.length;
  assert.equal(await streetPanel.locator('[data-source-type]').count(),11);
  assert.equal(await streetPanel.locator('[data-source-type="0"]').getAttribute('aria-pressed'),'true');
  await streetPanel.locator('img[src="/assets/image/item-no-79.png"]').evaluate(x=>x.decode());
  for(const img of await streetPanel.locator('.account-trade-categories img').all())await img.evaluate(x=>x.decode());
  await streetPanel.locator('[data-source-type="'+listed.itemType+'"]').click();
  await streetPanel.locator('[data-source-type="'+listed.itemType+'"][aria-pressed="true"]').waitFor();
  await streetPanel.locator('tr').getByText(listed.name,{exact:true}).waitFor();
  await marketVisual('street-products');
  await streetPanel.getByRole('button',{name:'依店名顯示',exact:true}).click();
  await streetPanel.getByRole('heading',{name:'●商店街：依店名顯示'}).waitFor();
  await streetPanel.locator('tr').getByText(listed.name,{exact:true}).waitFor();
  const grouped=listing.shops.groups[0].rows[0];
  assert.deepEqual(await streetPanel.locator('tr td').allTextContents(),[grouped.name,'@'+grouped.price.toLocaleString('zh-TW')+' G',grouped.stock?'剩下'+grouped.stock+grouped.scale:'已售完','已售'+grouped.sold+grouped.scale]);
  assert.equal(await status(origin),state.revision);
  await streetPanel.locator('img[src="/assets/image/item-no-79.png"]').evaluate(x=>x.decode());
  assert.equal(await streetPanel.locator('a,form').count(),0);
  assert.equal(posts.length,streetPosts);assert.equal(await status(origin),state.revision);
  await marketVisual('street-shops');
  stage='F85 native guest selectors and palace denial';
  const visitorContext=await browser.newContext();
  try{
   const visitor=await pageFor(origin,visitorContext),vp=visitor.locator('#account-guest-street-lists-panel');
   await visitor.locator('#account-guest-directory-open').click();
   await visitor.locator('#account-guest-street-lists-open').click();
   assert.equal(await visitor.locator('#account-guest-home').isVisible(),false);
   await vp.locator('tr').getByText(listed.name,{exact:true}).waitFor();
   assert.equal(await vp.locator('a,form').count(),0);
   await vp.getByLabel('商品分類',{exact:true}).selectOption(String(listed.itemType));
   await vp.getByRole('button',{name:'商品分類篩選',exact:true}).click();
   await vp.locator('tr').getByText(listed.name,{exact:true}).waitFor();
   await vp.getByLabel('商品搜尋',{exact:true}).selectOption('79');
   await vp.getByRole('button',{name:'依商品搜尋',exact:true}).click();
   await vp.locator('tr').getByText(listed.name,{exact:true}).waitFor();
   await vp.getByLabel('店名搜尋',{exact:true}).selectOption(String(listed.shopId));
   await vp.getByRole('button',{name:'依店名搜尋',exact:true}).click();
   await vp.getByRole('heading',{name:'●商店街：依店名顯示'}).waitFor();
   await vp.locator('tr').getByText(listed.name,{exact:true}).waitFor();
   assert.equal(await vp.locator('a,form').count(),0);
   assert.equal((await fetch(origin+'/api/account/palace')).status,401);
    assert.equal((await visitor.request.get(origin+'/api/account/army')).status(),401);
    assert.equal(await visitor.locator('#account-army-open').isVisible(),false);
    assert.equal(await visitor.locator('#account-army-panel').isVisible(),false);
   stage='F89 native guest original market survey and item navigation';
   const survey=await (await fetch(origin+'/api/account/market-survey/public')).json();
   assert.equal(survey.revision,state.revision);assert.equal(survey.survey.rows[0].marketPrice,listed.price);
   await vp.getByRole('button',{name:'市場調查',exact:true}).click();
   await vp.getByRole('heading',{name:'●'+survey.survey.title}).waitFor();
   await visitor.locator('#account-guest-directory-open').click();
   await visitor.locator('#account-guest-survey-open').click();
   await vp.getByRole('heading',{name:'●'+survey.survey.title}).waitFor();
   const sr=vp.locator('tr').filter({hasText:listed.name});
   await sr.waitFor();
   assert.deepEqual((await sr.locator('td').allTextContents()).slice(1,6),[survey.survey.rows[0].soldToday+'/'+survey.survey.rows[0].soldYesterday,...['lowestPrice','highestPrice','marketPrice','standardPrice'].map(k=>survey.survey.rows[0][k].toLocaleString('zh-TW')+' G')]);
   for(const img of await sr.locator('img').all())await img.evaluate(x=>x.decode());
   assert.equal(await vp.locator('a,form').count(),0);
   await sr.getByRole('button',{name:listed.name,exact:true}).click();
   await vp.getByRole('heading',{name:'●商店街：依商品顯示'}).waitFor();
   await vp.locator('tr').getByText(listed.name,{exact:true}).waitFor();
   assert.equal(await status(origin),state.revision);
   stage='F92 native guest newspaper no private log';
   const publicNews=await (await fetch(origin+'/api/account/news/public')).json();
   await visitor.locator('#account-guest-heading [data-guest-shortcut="account-guest-news-open"]').click();
   const np=visitor.locator('#account-guest-news-panel');
   await np.getByRole('heading',{name:publicNews.news.title,exact:true}).waitFor();
   assert.equal(await np.locator('.account-news-private').count(),0);
   assert.equal(await np.locator('.account-news-row').count(),publicNews.news.rows.length||1);
   await assertSafeNewsRows(np,publicNews.news);
    assert.equal(await visitor.locator('#account-guest-home').isVisible(),false);
    assert.equal(await visitor.locator('#account-login').isVisible(),false);
    assert.equal(await visitor.locator('#account-guest-home-top-panel').isVisible(),false);
    assert.equal(await visitor.locator('#account-public-market-open').isVisible(),false);
    assert.equal(await visitor.locator('#account-guest-top').isVisible(),true);
    const originalNewsViewport=visitor.viewportSize();
    for(const [width,height] of [[1280,900],[390,844]]){await visitor.setViewportSize({width,height});assert.equal(await np.isVisible(),true);assert.equal(await visitor.locator('#account-guest-home').isVisible(),false);assert.ok(await visitor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
    if(originalNewsViewport)await visitor.setViewportSize(originalNewsViewport);
   assert.ok(!(await np.innerText()).includes('陳列在展示架'));
   stage='F98 native guest awards';
   const awardResponse=visitor.waitForResponse(r=>r.url()===origin+'/api/account/news-awards/public'&&r.request().method()==='GET');
   await np.getByRole('button',{name:'入賞列表',exact:true}).click();
   const ar=await awardResponse;assert.equal(ar.status(),200);const awards=await ar.json();
   assert.equal(awards.revision,state.revision);assert.equal(awards.awards.rows.length,8);
   await np.getByRole('heading',{name:awards.awards.title,exact:true}).waitFor();
   assert.equal(await np.locator('tr').count(),8);
   for(const img of await np.locator('img').all())await img.evaluate(x=>x.decode());
   assert.equal(await status(origin),state.revision);
   stage='F103 native guest ranking dignity top';
    await np.getByRole('button',{name:'新聞',exact:true}).click();
    await np.getByRole('button',{name:'順位列表',exact:true}).waitFor();
    for(const [kind,label] of [['ranking','順位列表'],['dignity','爵位列表'],['top','首頁榜單']]){
      const result=visitor.waitForResponse(r=>r.url()===origin+'/api/account/news-'+kind+'/public'&&r.request().method()==='GET');
      await np.getByRole('button',{name:label,exact:true}).click();
      const response=await result;assert.equal(response.status(),200);const v=await response.json();assert.equal(v.revision,state.revision);
      await np.getByRole('heading',{name:v.ranking.title,exact:true}).waitFor();
      assert.equal(v.ownerInfo===null,true);
      assert.equal(await np.locator('.account-ranking-owner-info,.account-ranking-owner-rule').count(),0);
      assert.equal(await np.locator('tr').count(),v.ranking.rows.length+1);
       if(kind!=='dignity')await assertRankingRows(np,v);
      for(const img of await np.locator('img').all())await img.evaluate(x=>x.decode());
      assert.equal(await status(origin),state.revision);
    }
   await visitor.locator('#account-guest-top').click();
    assert.equal(await np.isVisible(),false);assert.equal(await np.locator('.account-news-row').count(),0);
    assert.equal(await visitor.locator('#account-login').isVisible(),true);
    assert.equal(await status(origin),state.revision);
    stage='F94 native guest lord fiscal and military read';
   const guestLord=await (await fetch(origin+'/api/account/lord/public')).json();
   assert.equal(guestLord.revision,state.revision);assert.equal(guestLord.officeAvailable,false);
   await visitor.locator('#account-guest-directory-open').click();
   await visitor.locator('#account-guest-lord-open').click();
   assert.equal(await visitor.locator('#account-guest-home').isVisible(),false);
   const lp=visitor.locator('#account-guest-lord-panel');await lp.getByRole('heading',{name:'●領主情報'}).waitFor();
   assert.ok((await lp.innerText()).includes(String(guestLord.fiscal.people)+'人'));
   assert.ok((await lp.innerText()).includes(guestLord.military.guard.label));
   assert.equal(await lp.locator('form,button,a').count(),0);
   for(const img of await lp.locator('img').all())await img.evaluate(x=>x.decode());
  }finally{await visitorContext.close();}
  stage='F89 native owner market survey';
  const ownerSurvey=await page.evaluate(async()=>await(await fetch('/api/account/market-survey')).json());
  const surveyPosts=posts.length;
  await streetPanel.getByRole('button',{name:'市場調查',exact:true}).click();
  const surveyPanel=page.locator('#account-survey-panel');
  await surveyPanel.getByRole('heading',{name:'●'+ownerSurvey.survey.title}).waitFor();
  await surveyPanel.getByRole('button',{name:listed.name,exact:true}).waitFor();
  assert.equal(await page.locator('[data-account-page="survey"]').isVisible(),true);
  assert.equal(await page.locator('[data-account-page="streets"]').isVisible(),false);
  assert.equal(ownerSurvey.revision,state.revision);
  assert.equal(await surveyPanel.locator('a,form').count(),0);
  const surveyRow=surveyPanel.locator('tr').filter({hasText:listed.name});
  const sourceSurveyRow=ownerSurvey.survey.rows.find(r=>r.itemId===listed.itemId);
  assert.ok(sourceSurveyRow);
  assert.deepEqual((await surveyRow.locator('td').allTextContents()).slice(1,6),[sourceSurveyRow.soldToday+'/'+sourceSurveyRow.soldYesterday,...['lowestPrice','highestPrice','marketPrice','standardPrice'].map(k=>sourceSurveyRow[k].toLocaleString('zh-TW')+' G')]);
  await surveyRow.locator('img[src="/assets/image/item-no-79.png"]').evaluate(x=>x.decode());
  for(const img of await surveyRow.locator('img').all())await img.evaluate(x=>x.decode());
  await marketVisual('market-survey');
  await surveyPanel.getByRole('button',{name:listed.name,exact:true}).click();
  await streetPanel.getByRole('heading',{name:'●商店街：依商品顯示'}).waitFor();
  assert.equal(await page.locator('[data-account-page="survey"]').isVisible(),false);
  await ownerNav(page,'trade','account-survey-open');
  await surveyPanel.getByRole('heading',{name:'●'+ownerSurvey.survey.title}).waitFor();
  assert.equal(await status(origin),state.revision);assert.equal(posts.length,surveyPosts);
  for(const n of ['t','r','b']){
   const file='image/'+n+'.gif',bytes=await readFile(join(sourceRoot,'assets',file));
   assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.assets[file].sha256);
   assert.deepEqual(Buffer.from(await (await fetch(origin+'/assets/'+file)).arrayBuffer()),bytes);
  }
  stage='F92 native owner newspaper literal search and topic';
  const ownNews=await page.evaluate(async()=>await(await fetch('/api/account/news')).json());
  await ownerNav(page,'info','account-owner-news-open');
  const np=page.locator('#account-owner-news-panel');await np.getByRole('heading',{name:ownNews.news.title,exact:true}).waitFor();
  assert.ok((await np.locator('.account-news-private').allTextContents()).some(x=>x.includes('禮物卷')&&x.includes('陳列')));
  await assertSafeNewsRows(np,ownNews.news);
  await np.getByLabel('新聞關鍵字',{exact:true}).fill('禮物卷');
  const searched=page.waitForResponse(r=>r.url()===origin+'/api/account/news?keyword='+encodeURIComponent('禮物卷')&&r.request().method()==='GET');
  await np.getByRole('button',{name:ownNews.news.search.submitLabel,exact:true}).click();
  const searchedResponse=await searched;assert.equal(searchedResponse.status(),200);
  const searchedNews=await searchedResponse.json();assert.equal(searchedNews.revision,state.revision);
  await np.locator('.account-news-private').first().waitFor();
  const foundPrivate=await np.locator('.account-news-private').allTextContents();
  assert.ok(foundPrivate.length>0);assert.ok(foundPrivate.every(x=>x.includes('禮物卷')));
  assert.equal(foundPrivate.length,searchedNews.news.rows.filter(r=>r.private).length);
  await assertSafeNewsRows(np,searchedNews.news);
  const topic=await page.evaluate(async()=>await(await fetch('/api/account/news/topic')).json());
  await page.locator('#account-owner-topic-open').click();
  const tp=page.locator('#account-owner-topic-panel');await tp.getByRole('heading',{name:topic.news.title,exact:true}).waitFor();
  assert.equal(await tp.locator('.account-news-row').count(),topic.news.rows.length||1);
  await assertSafeNewsRows(tp,topic.news);
  assert.equal(await tp.locator('form').count(),0);assert.equal(await status(origin),state.revision);
  stage='F98 native owner awards';
  const awardResponse=page.waitForResponse(r=>r.url()===origin+'/api/account/news-awards'&&r.request().method()==='GET');
  await np.getByRole('button',{name:'入賞列表',exact:true}).click();
  const ar=await awardResponse;assert.equal(ar.status(),200);const awards=await ar.json();
  assert.equal(awards.revision,state.revision);assert.equal(awards.awards.rows.length,8);
  await np.getByRole('heading',{name:awards.awards.title,exact:true}).waitFor();
  assert.equal(await np.locator('tr').count(),8);
  for(const [i,r] of awards.awards.rows.entries()){assert.ok((await np.locator('tr').nth(i).innerText()).includes(r.shopName));assert.ok((await np.locator('tr').nth(i).innerText()).includes(r.display.text));}
  for(const img of await np.locator('img').all())await img.evaluate(x=>x.decode());
  assert.equal(await status(origin),state.revision);
  stage='F103 native owner ranking dignity top';
    await np.getByRole('button',{name:'新聞',exact:true}).click();
    await np.getByRole('button',{name:'順位列表',exact:true}).waitFor();
    for(const [kind,label] of [['ranking','順位列表'],['dignity','爵位列表'],['top','首頁榜單']]){
      const result=page.waitForResponse(r=>r.url()===origin+'/api/account/news-'+kind&&r.request().method()==='GET');
      await np.getByRole('button',{name:label,exact:true}).click();
      const response=await result;assert.equal(response.status(),200);const v=await response.json();assert.equal(v.revision,state.revision);
      await np.getByRole('heading',{name:v.ranking.title,exact:true}).waitFor();
      assert.equal(v.ownerInfo===null,false);
      const o=v.ownerInfo,summary=np.locator('.account-ranking-owner-info');
      assert.equal(await summary.locator('tr').count(),1);
      assert.deepEqual(await summary.locator('td').allTextContents(),[o.labels.rank+' '+o.rankPosition,o.labels.shopName+'：'+o.shopName,o.labels.point+'：'+o.point,o.labels.money+'：'+o.moneyText,o.labels.time+'：'+o.clock.label]);
      assert.equal(await summary.locator('td > span').count(),5);
      assert.equal(await summary.locator('form,button,a').count(),0);
      assert.equal(await np.locator('table.account-ranking-owner-info + hr.account-ranking-owner-rule').count(),1);
      assert.equal(await np.locator('table:not(.account-ranking-owner-info) tr').count(),v.ranking.rows.length+1);
      assert.equal(await np.locator('tr').count(),v.ranking.rows.length+2);
       if(kind!=='dignity')await assertRankingRows(np,v);
      for(const img of await np.locator('img').all())await img.evaluate(x=>x.decode());
      assert.equal(await status(origin),state.revision);
    }
   stage='F94 native owner lord read';
  const ownLord=await page.evaluate(async()=>await(await fetch('/api/account/lord')).json());
  await ownerNav(page,'facility','account-owner-lord-open');
  const lp=page.locator('#account-owner-lord-panel');await lp.getByRole('heading',{name:'●領主情報'}).waitFor();
  assert.equal(ownLord.revision,state.revision);assert.ok((await lp.innerText()).includes(ownLord.fiscal.money));
  assert.equal(await lp.locator('form,button,a').count(),0);
  const lordFile='image/kao/kaobal.png',lordBytes=await readFile(join(sourceRoot,'assets',lordFile));
  assert.equal(createHash('sha256').update(lordBytes).digest('hex'),manifest.assets[lordFile].sha256);
  assert.deepEqual(Buffer.from(await (await fetch(origin+'/assets/'+lordFile)).arrayBuffer()),lordBytes);
  assert.equal(await status(origin),state.revision);
  const palace=await page.evaluate(async()=>await(await fetch('/api/account/palace')).json());
  assert.equal(palace.revision,state.revision);assert.equal(palace.canMeet,false);assert.equal(palace.mission,null);
  await ownerNav(page,'trade','account-palace-open');
  const palacePanel=page.locator('#account-palace-panel');
  await palacePanel.getByText(/國王陛下目前無法接見/).waitFor();
  assert.equal(await palacePanel.locator('a,form,button').count(),0);
  assert.equal(await status(origin),state.revision);
  stage='F120 owner mercenary read';
  await assertArmyOwner(page,origin,state.revision);
  await ownerNav(page,'self','account-shelves');
  result=await mutateAt(page.locator('#account-shelves-rows').getByRole('button',{name:'停止陳列',exact:true}),'showcase',{expectedRevision:state.revision,shelf:0,itemId:0,per:100,priceOverride:0});
  assert.equal(result.details.displayedItemId,0);
  state=await readCommerce();
  assert.equal(state.shop.showcase[0],0);
  assert.equal(await page.locator('#account-scene-items img').count(),0,'removed listing must clear scene art');
  assert.equal(await streetPanel.isVisible(),false);
  await ownerNav(page,'trade','account-street-lists-open');
  await streetPanel.getByRole('button',{name:'依店名顯示',exact:true}).waitFor();
  assert.equal(await streetPanel.locator('tr').count(),0);
  assert.equal(await status(origin),state.revision);
  stage='reviewed #63 expansion';
  const resize=state.useOffers.find(o=>o.itemId===63&&o.useId===1);
  result=await useAt(resize,'use',state.revision);
  assert.equal(result.details.showcaseCountAfter,2);
  if(useResult){const v=result.details.useResult;assert.equal(result.details.useResultStatus,'available');assert.equal(v.revision,result.revision);assert.equal(v.lines.find(l=>l.kind==='consumed').rows.find(r=>r.itemId===63).remaining,0);assert.ok((await page.locator('#account-use-result').innerText()).includes('展示架已經改成2個了'));}
  state=await readCommerce();
  assert.equal(state.shop.showcaseCount,2);
  if(ownerInformation){assert.equal(await page.locator('#account-shelves-rows tr').count(),3);assert.ok((await page.locator('#account-shelves-rows').innerText()).includes('前期銷售數'));}
  else {assert.equal(await page.locator('#account-shelves-rows tr').count(),3);assert.equal(await page.locator('#account-shelves-rows th').count(),9);assert.equal(await page.locator('#account-shelves-rows tr').nth(1).locator('td').count(),9);}
  await ownerNav(page,'self','account-shelves');
  assert.equal(await page.locator('#account-shelves').isVisible(),true);
  const armyBeforeRestart=await assertArmyOwner(page,origin,state.revision);
  const retained=(await context.cookies()).find(c=>c.name==='akimono_owner');
  assert.ok(retained?.httpOnly);
  const before=state;
  await secretFree(page);
  await context.close();await stop();
  stage='restart actual D98';
  origin=await boot();assert.equal(await status(origin),before.revision);
  context=await browser.newContext();await context.addCookies([{...retained,domain:'127.0.0.1'}]);
  page=await pageFor(origin,context);
  assert.equal(await page.locator('#account-owner').isVisible(),false);
  assert.equal(await page.locator('#account-army-panel').isVisible(),false);
  assert.equal((await page.request.get(origin+'/api/account/army')).status(),401);
  assert.equal((await login(page,origin,'f56old',200)).revision,before.revision+1);
  await page.locator('#account-owner').waitFor({state:'visible'});
  state=await readCommerce();
  assert.deepEqual(state.shop,before.shop);assert.deepEqual(state.warehouse,before.warehouse);
  assert.deepEqual(state.showcase,before.showcase);assert.deepEqual(state.balance,before.balance);
  stage='F120 restart mercenary read';
  const armyAfterRestart=await assertArmyOwner(page,origin,state.revision);
  assert.deepEqual(armyAfterRestart,{...armyBeforeRestart,revision:state.revision});
  await secretFree(page);
  stage='logout';
  const response=page.waitForResponse(r=>r.url()===origin+'/api/account/logout'&&r.request().method()==='POST');
  await page.locator('#account-logout').click();assert.equal((await response).status(),200);
  await page.locator('#account-guest').waitFor({state:'visible'});
  assert.equal(await status(origin),state.revision);
  assert.equal((await context.cookies()).some(c=>c.name==='akimono_owner'),false);
  assert.equal(await page.locator('#account-owner-header').isVisible(),false);
  assert.equal(await page.locator('#account-status-shop').textContent(),'');
  assert.equal(await page.locator('#account-owner-art img,#account-balance-art img,#account-header-job img,#account-sweep-art img').count(),0);
  assert.equal(await page.locator('#account-shop-events').textContent(),'');
  assert.equal(await page.locator('#account-scene-bags img').count(),0);
  assert.equal(await page.locator('#account-street-lists-open').isVisible(),false);assert.equal(await page.locator('#account-street-lists-panel').isVisible(),false);
  assert.equal(await page.locator('#account-army-panel').isVisible(),false);assert.equal(await page.locator('#account-army-panel').innerText(),'');
  assert.equal((await page.request.get(origin+'/api/account/army')).status(),401);
  assert.equal(await page.locator('#account-owner-news-panel').isVisible(),false);assert.equal(await page.locator('#account-owner-topic-panel').isVisible(),false);
  assert.deepEqual(posts,['register','login','gift','discard','buy','showcase','showcase','use','login','logout'].map(x=>'/api/account/'+x));
  assert.deepEqual(errors,[]);
  assert.deepEqual(assetFailures,[],'native UI must not request missing approved artwork');
  for(const path of paths.keys())assert.ok(served.includes(path),path);
  log('ACTUAL_COMMERCE_HTTP',{revision:state.revision,posts:posts.length,positivePrice:offer.price,shelves:state.shop.showcaseCount,staticTransport:'actual-native-candidate-http',formalStaticServing:true,exactFRenderer:true,exactFClient:true,temporaryD98StaticIntake:false,A49OwnerProjectionLive:ownerInformation,committedStreetLists:true,formalPlayerAcceptance:false});
  // F159: explicit fail-closed recovery after a genuinely rejected login.
   // Retain the original ten-POST commerce proof above, then verify a distinct recovery sequence.
   stage='F159 explicit recovery after denied login';
   await page.waitForFunction(()=>!document.getElementById('account-refresh').disabled);
   const deniedRevision=await status(origin);
   const rejected=await login(page,origin,'wrong-f56pw',401);
   assert.equal(rejected.code,'OWNER_LOGIN_DENIED');
   assert.equal(await page.locator('#account-owner').isVisible(),false);
   assert.equal(await page.locator('#account-guest').isVisible(),false);
   assert.equal(await page.locator('#account-login input[name=password]').isDisabled(),true);
   assert.ok((await page.locator('#account-notice').textContent()).includes('重新讀取帳號狀態'));
   assert.equal(await status(origin),deniedRevision);
   await secretFree(page);
   const deniedPosts=posts.length;
   assert.equal(await page.locator('#account-refresh').isVisible(),true);
   await page.locator('#account-refresh').click();
   await page.locator('#account-guest').waitFor({state:'visible'});
   await page.waitForFunction(()=>!document.getElementById('account-refresh').disabled);
   assert.equal(await page.locator('#account-login input[name=password]').isEnabled(),true);
   assert.equal(posts.length,deniedPosts,'explicit state recovery must not reissue login');
   assert.equal(await page.locator('#account-refresh').isVisible(),false);
   assert.equal(await status(origin),deniedRevision);
   assert.equal((await login(page,origin,'f56old',200)).revision,deniedRevision+1);
   await page.locator('#account-owner').waitFor({state:'visible'});
   const recovered=await readCommerce();
   assert.deepEqual(recovered.shop,state.shop);
   assert.deepEqual(recovered.warehouse,state.warehouse);
   assert.deepEqual(recovered.showcase,state.showcase);
   const recoveredLogout=page.waitForResponse(r=>r.url()===origin+'/api/account/logout'&&r.request().method()==='POST');
   await page.locator('#account-logout').click();assert.equal((await recoveredLogout).status(),200);
   await page.locator('#account-guest').waitFor({state:'visible'});
   await page.waitForFunction(()=>!document.getElementById('account-refresh').disabled);
   await secretFree(page);
   assert.deepEqual(posts.slice(10),['login','login','logout'].map(x=>'/api/account/'+x));
   assert.deepEqual(errors,[]);assert.deepEqual(assetFailures,[]);
   log('F159_LOGIN_RECOVERY',{deniedRevision,recoveredRevision:recovered.revision,explicitRefresh:true,automaticRetry:false,formalPlayerAcceptance:false});
   await context.close();
}catch(e){console.error('F66 stage='+stage+' '+(e.stack??e.message));process.exitCode=1;}
finally{if(browser)await browser.close();await stop();await rm(directory,{recursive:true,force:true});}
