import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

// Exact F164: independent public news navigation and response ordering audit.
const root=resolve(process.env.C172_TARGET),visual=resolve(process.env.C172_VISUAL);
const pins={
  "modern/tests/original-perl/core-inc-html-ranking-2.cgi": "d2228182c15278cb73b68617261ae3ba618fdc46",
  "modern/tests/original-perl/core-inc-html-ranking.cgi": "874c006b7cb51eebd0ace80916b09266d5986154",
  "modern/src/original-r4-news-view.mjs": "ba3a7873cd094d6b133234585c2b5b4254b0d30c",
  "modern/src/original-r4-news-ranking.mjs": "6bd01d9aaa520659aebc5199e7ffcb8af4f89eab",
  "modern/src/original-r4-news-awards.mjs": "27bd8e4dbfa91848e251e03e35a2b80d3ab93a2f",
  "modern/local-ui/account-entry.js": "92d721cd3a2347ea9befaca265f9ab4b5f22ad62",
  "modern/local-ui/account-entry.html": "455047e37269ac4c0521c77a8b590eea10e1510b",
  "modern/local-ui/account-entry-client.js": "51acbccf66760d91cc1942f6cd57e9cb3351997b",
  "modern/local-ui/style.css": "6973ea175f435bc200331605ed1187e15e54746e",
  "modern/src/r4-account-entry-static.mjs": "9c01c4eedc532989de2aff87abbce7ee8fd9ab09",
  "modern/scripts/dev-local-account.mjs": "fe0d5c7e4cf3bde8dbe38338c3927089d31741f6",
  "modern/src/r4-account-http.mjs": "3aecd6b8fa677456e33f4050a2fb555c52c37f88",
  "modern/src/r4-account-world-publisher.mjs": "6f03100dcf4b457b5adb789f4b7196cd9928bab2",
  "modern/src/local-world-save-store.mjs": "f389494f5d656f92599380244271dcb43353a4de",
  "modern/src/original-r4-independent-world-disk.mjs": "06ef231613c62f4c801599e984ce8adb52d92ddc",
  "custom/library.cgi": "b2f6bd867fb87fd3bd7153b0fdb173de97726e76",
  "modern/src/original-library-view.mjs": "e082192f6406044d4c6b0ebbe3de240233949349",
  "modern/tests/browser/f66-native-account-browser.mjs": "7032b75be5b470cf260cb9d1365c9ab8973d7ed2"
};
for(const [path,sha] of Object.entries(pins)){
 const bytes=await readFile(join(root,path));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,path);
}
console.log('C172_PINS '+JSON.stringify(pins));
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

test('C172 F164 public news navigation: actual reads, isolated pages and stale response ordering',{timeout:180000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c172-news-'));await mkdir(visual,{recursive:true});
 const child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{cwd:root,env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0'},stdio:['ignore','pipe','pipe','ipc']});
 const exited=once(child,'exit');child.stderr.resume();let browser,output='',timer;
 t.after(async()=>{try{if(browser)await browser.close();if(child.connected)child.disconnect();const [code]=await exited;assert.equal(code,0);}finally{await rm(dir,{recursive:true,force:true});}});
 let origin;try{origin=await Promise.race([new Promise((resolve,reject)=>{child.stdout.on('data',b=>{output+=b;const m=output.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});exited.then(([code])=>reject(Error('candidate exited '+code)),reject);}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}finally{clearTimeout(timer);}
 const before=await hashes(dir),posts=[],errors=[],phases=[];
 const read=async path=>{const r=await fetch(origin+path);assert.equal(r.status,200,path);return r.json();};
 const rev=(await read('/api/account/status')).revision;assert.equal(rev,1);
 const publicNews=await read('/api/account/news/public'),dignity=await read('/api/account/news-dignity/public'),library=await read('/api/account/library');
 assert.equal(publicNews.revision,rev);assert.equal(publicNews.news.guest,true);assert.equal(publicNews.news.rows.some(r=>r.private),false);
 assert.equal(dignity.revision,rev);assert.equal(dignity.ownerInfo,null);assert.deepEqual(dignity.ranking.rows.map(r=>r.level),[6,5,4,3,2,1]);assert.equal(library.chapters.length,8);
 browser=await chromium.launch({headless:true});
 async function open(width,height,mobile){
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});const page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
  await page.goto(origin,{waitUntil:'domcontentloaded'});await page.locator('#account-guest-home').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.body.dataset.accountNative==='1'&&!document.getElementById('account-refresh').disabled);
  return {ctx,page};
 }
 const newsButton=p=>p.locator('#account-guest-heading [data-guest-shortcut="account-guest-news-open"]');
 const libraryButton=p=>p.locator('#account-guest-heading [data-guest-shortcut="account-library-open"]');
 const panel=p=>p.locator('#account-guest-news-panel');
 const click=async l=>{assert.equal(await l.count(),1);await l.waitFor({state:'visible'});assert.ok(await l.isEnabled());await l.click();};
 const get=async(p,path,action)=>{const response=p.waitForResponse(r=>r.url()===origin+path&&r.request().method()==='GET');await click(action);const r=await response;assert.equal(r.status(),200);return r.json();};
 async function exclusive(p){
  for(const s of ['#account-street-brand','#account-guest-home','#account-login','#account-guest-home-top-panel','#account-public-market-open','#account-library-open','#account-guest-register','#account-owner'])assert.equal(await p.locator(s).isVisible(),false,s);
  assert.equal(await p.locator('#account-guest-top').isVisible(),true);assert.equal(await p.locator('#account-guest-news-page').isVisible(),true);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no whole-page horizontal overflow');
 }
 async function news(p){
  const actual=await get(p,'/api/account/news/public',newsButton(p));assert.deepEqual(actual,publicNews);
  const n=panel(p);await n.getByRole('heading',{name:publicNews.news.title,exact:true}).waitFor();
  assert.equal(await n.locator('.account-news-private').count(),0);assert.equal(await n.locator('.account-news-row').count(),publicNews.news.rows.length||1);
  await exclusive(p);
 }
 async function home(p){await click(p.locator('#account-guest-top'));await p.locator('#account-login').waitFor({state:'visible'});assert.equal(await panel(p).isVisible(),false);assert.equal(await panel(p).locator('*').count(),0);}
 for(const [width,height,mobile] of [[1280,900,false],[390,844,true]]){
  const {ctx,page:p}=await open(width,height,mobile);await news(p);await p.screenshot({path:join(visual,width+'-news.png'),fullPage:true});
  const actual=await get(p,'/api/account/news-dignity/public',panel(p).getByRole('button',{name:'爵位列表',exact:true}));assert.deepEqual(actual,dignity);
  await panel(p).getByRole('heading',{name:dignity.ranking.title,exact:true}).waitFor();await exclusive(p);
  assert.equal(await panel(p).locator('table tr').count(),7);const imgs=await panel(p).locator('table img').all();assert.equal(imgs.length,6);
  for(let i=0;i<imgs.length;i++){const img=imgs[i],row=dignity.ranking.rows[i];assert.equal(await img.getAttribute('src'),'/assets/image/dig'+row.level+'.png');await img.evaluate(e=>e.decode());assert.ok(await img.evaluate(e=>e.naturalWidth>0));}
  await p.screenshot({path:join(visual,width+'-dignity.png'),fullPage:true});
  const actualLibrary=await get(p,'/api/account/library',libraryButton(p));assert.deepEqual(actualLibrary,library);
  await p.locator('#account-library-panel .account-library-index button').last().waitFor({state:'visible'});assert.equal(await panel(p).isVisible(),false);assert.equal(await panel(p).locator('*').count(),0);
  await news(p);await home(p);assert.equal((await read('/api/account/status')).revision,rev);assert.deepEqual(await hashes(dir),before);
  phases.push({width,kind:'unmodified native HTTP and Chromium',revision:rev,saveHashesUnchanged:true});await ctx.close();
 }
 // Controlled transport timing ONLY: fetch the actual unmodified GET response,
 // hold its delivery to this browser, navigate via visible controls, then deliver it.
 // No response fabrication, no gameplay clock/RNG/actor/asset injection.
 const {ctx,page:p}=await open(390,844,true);
 let release,ready,received,routeError;const held=new Promise(r=>{release=r;}),arrived=new Promise(r=>{ready=r;});
 const match=origin+'/api/account/news/public';
 const handler=async route=>{try{const response=await route.fetch();assert.equal(response.status(),200);received=await response.json();ready();await held;await route.fulfill({response});}catch(e){routeError=e;ready();throw e;}};
 await p.route(match,handler,{times:1});
 try{
  await click(newsButton(p));await arrived;if(routeError)throw routeError;assert.deepEqual(received,publicNews);await exclusive(p);
  await get(p,'/api/account/library',libraryButton(p));await p.locator('#account-library-panel .account-library-index button').last().waitFor({state:'visible'});
  assert.equal(await panel(p).locator('*').count(),0);
  // Re-enter the newspaper while the earlier request is still held, then
  // change to a different real ranking so a late response cannot be masked.
  await news(p);await get(p,'/api/account/news-dignity/public',panel(p).getByRole('button',{name:'爵位列表',exact:true}));
  await panel(p).getByRole('heading',{name:dignity.ranking.title,exact:true}).waitFor();const current=await panel(p).innerText();
  const finished=p.waitForEvent('requestfinished',{predicate:r=>r.url()===match&&r.method()==='GET'});
  release();await finished;await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await panel(p).innerText(),current,'late original newspaper response must not replace current ranking');await exclusive(p);
  await home(p);assert.equal((await read('/api/account/status')).revision,rev);assert.deepEqual(await hashes(dir),before);
  phases.push({width:390,kind:'controlled delivery timing of real GET',revision:rev,saveHashesUnchanged:true,staleResponseIgnored:true});
 }finally{release();await ctx.close();}
 assert.deepEqual(posts,[]);assert.deepEqual(errors,[]);
 console.log('C172_NEWS '+JSON.stringify({phases,posts:posts.length,formalPlayerAcceptance:false}));
});
