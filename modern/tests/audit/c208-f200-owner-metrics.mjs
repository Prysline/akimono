import test from 'node:test';
import assert from 'node:assert/strict';
import {fork,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';

// Independent default vs explicitly reviewed operator startup; no injected game data, time or RNG.
const root=resolve(process.env.C208_TARGET),visual=resolve(process.env.C208_VISUAL);
const pins={
  "custom/inc-item-data.cgi": "7a18185e98b32aee82ca1ce30d6f3c395157dbcb",
  "modern/local-ui/account-entry.js": "7c6628469e98d9a7d4c46870a7a627e17b467311",
  "modern/local-ui/account-entry.html": "97b719d0868a6e8c1f31083d39ba89b41e514e04",
  "modern/local-ui/account-entry-client.js": "e0188f1099ce1e33401d950aea4d3f28fff55dc3",
  "modern/local-ui/style.css": "9476b60f0eeb40b8b8ad50a7c6484ed31ccdd720",
  "modern/scripts/dev-local-account.mjs": "7e02c6d140339ef55300e991771ef654d4681cdf",
  "modern/src/r4-account-http.mjs": "1982c0f29f2d87b6283b73be04ba6b27ab36ed86",
  "modern/src/r4-account-world-publisher.mjs": "9c5ad4e454d167e6318bca5d63a9a46968b01177",
  "modern/src/local-world-save-store.mjs": "d554b69749ae43c2e3a6695160f663f6af96adeb",
  "modern/src/original-r4-discard.mjs": "2c7bbf70e65651b5a81c7eeda212628f8a302592",
  "modern/tests/original-perl/core-item-t.cgi": "ded6d1efc44003b000e4f76562c6eb4ddcda4b29",
  "modern/tests/original-perl/core-detail.cgi": "9a83d26fb29edee4032958f1e6de837a250f3384",
  "modern/tests/original-perl/pinned-custom.cgi": "93d7f77df648df0c46e5dca4763afd3d2c48654b",
  "modern/tests/original-perl/core-news-zh_TW.po": "a512f6887cee214e66828769a382ad2b18bcd5b3",
  "modern/tests/original-perl/core-inc-main.cgi": "5cd020011f6676ec4a8a202ab1bb28b90515ce8d",
  "modern/tests/original-perl/core-inc-info.cgi": "d365aa83da571ce3029589f4c547d0940310e6f3",
  "modern/local-ui/assets/image/b.gif": "aeabd37886179cd321ea5097c673a930cb744af2",
  "modern/local-ui/assets/image/r.gif": "ebe84be33e9de8fef015fd598b9c28dd27072d7b",
  "modern/local-ui/assets/image/t.gif": "1b7ed9d293009cffd52a6eb930edc7f26612a4a1"
};
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
for(const [p,sha] of Object.entries(pins))assert.equal(blob(await readFile(join(root,p))),sha,p);
console.log('C208_PINS '+JSON.stringify(pins));
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('AKIMONO_')&&k!=='NODE_OPTIONS'));
const readSource=p=>readFile(join(root,'modern/tests/original-perl',p),'utf8');
const detail=await readSource('core-detail.cgi'),custom=await readSource('pinned-custom.cgi'),locale=await readSource('core-news-zh_TW.po');
const main=await readSource('core-inc-main.cgi'),info=await readSource('core-inc-info.cgi');
for(const text of [main,info]){assert.ok(text.includes('GetRankMessage($DT->{rank})'));assert.ok(text.includes('GetCleanMessage($DT->{trush})'));}
const labels=Object.fromEntries(['綺麗','清潔','普通','不潔','汚屋敷'].map(k=>{
 const prefix='msgid '+JSON.stringify(k)+'\nmsgstr ';
 const i=locale.indexOf(prefix);assert.ok(i>=0);return [k,JSON.parse(locale.slice(i+prefix.length).split('\n')[0])];
}));
const rankFn=detail.match(/sub GetRankMessage\n\{[\s\S]*?\n\}/)?.[0],cleanFn=custom.match(/sub GetCleanMessage\n\{[\s\S]*?\n\}/)?.[0];
assert.ok(rankFn&&cleanFn);
const perl='use utf8; use JSON::PP; our ($MOBILE,$IMAGE_URL); $IMAGE_URL="/image"; my $j=JSON::PP->new->utf8; my $v=$j->decode(do{local $/;<STDIN>}); our %labels=%{$v->{labels}}; sub l {return $labels{$_[0]}}'+'\n'+rankFn+'\n'+cleanFn+'\n'+
  'my @out; $MOBILE=$v->{mobile}; for my $s (GetRankMessage($v->{rank}),GetCleanMessage($v->{garbage})){my @a; while($s=~m{<img src="/image/([brt])\\.gif" width="(\\d+)" height="12">}g){push @a,[$1,0+$2,12]} $s=~s/<[^>]+>//g; $s=~s/^\\s+|\\s+$//g; push @out,{label=>$s,images=>\\@a};} print $j->encode(\\@out);';
function oracle(rank,garbage,mobile){
 return JSON.parse(execFileSync('perl',['-e',perl],{input:JSON.stringify({labels,rank,garbage,mobile}),encoding:'utf8',timeout:5000}));
}
const itemDsl=await readFile(join(root,'custom/inc-item-data.cgi'),'utf8');
const book=itemDsl.match(/@@ITEM\s+no\s+15\b([\s\S]*?)(?=@@ITEM)/)[1].split(/@@use/i)[0];
const bookPrice=Number(book.match(/\bprice\s+(\d+)\b/)[1]);
assert.equal(bookPrice,25000);
assert.ok((await readSource('core-item-t.cgi')).includes('$DT->{trush}+=int($ITEM[$itemno]->{price} * $count / 5)'));
async function hashes(dir,prefix=''){
 const out={};
 for(const d of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const p=join(dir,d.name),key=prefix+d.name;
  if(d.isDirectory()){out[key+'/']='directory';Object.assign(out,await hashes(p,key+'/'));}
  else{assert.ok(d.isFile());out[key]=createHash('sha256').update(await readFile(p)).digest('hex');}
 }
 return out;
}
for(const reviewed of [false,true])test('C208 F200.2 '+(reviewed?'reviewed startup':'default startup')+' ordinary legal owner metric and restart',{timeout:180000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'c208-owner-'));await mkdir(visual,{recursive:true});
 let child,exited,origin,browser,ctx,page;const posts=[],mutations=[],errors=[];
 const mode=reviewed?'reviewed':'default';
 async function stop(){if(child?.connected)child.disconnect();if(exited){const [code]=await exited;assert.equal(code,0);}child=null;exited=null;}
 t.after(async()=>{try{await browser?.close();await stop();}finally{await rm(dir,{recursive:true,force:true});}});
 async function boot(){
  child=fork(join(root,'modern/scripts/dev-local-account.mjs'),[],{cwd:root,env:{...env,AKIMONO_SAVE_DIR:dir,AKIMONO_PORT:'0',...(reviewed?{AKIMONO_REVIEWED_OWNER_INFORMATION:'1'}:{})},stdio:['ignore','pipe','pipe','ipc']});
  exited=once(child,'exit');child.stderr.resume();let output='',timer;
  try{return await Promise.race([new Promise(resolve=>{child.stdout.on('data',b=>{output+=b;const m=output.match(/AKIMONO_ACCOUNT_READY (http:\/\/127\.0\.0\.1:\d+)\n/);if(m)resolve(m[1]);});}),exited.then(([code])=>{throw Error('candidate exited '+code)}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('boot timeout')),30000);})]);}finally{clearTimeout(timer);}
 }
 origin=await boot();browser=await chromium.launch({headless:true});
 const ready=()=>page.waitForFunction(()=>document.body.dataset.accountNative==='1'&&!document.getElementById('account-refresh').disabled);
 async function open(mobile){
  ctx=await browser.newContext(mobile?{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true}:{viewport:{width:1280,height:900}});
  page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
  await page.goto(origin,{waitUntil:'domcontentloaded'});await page.locator('#account-login').waitFor({state:'visible'});await ready();
 }
 const click=async l=>{assert.equal(await l.count(),1);await l.waitFor({state:'visible'});assert.ok(await l.isEnabled());await l.click();};
 const get=async p=>{const r=await page.request.get(origin+'/api/account/'+p);assert.equal(r.status(),200,p);return r.json();};
 async function submit(button,endpoint){
  const pending=page.waitForResponse(r=>r.url()===origin+'/api/account/'+endpoint&&r.request().method()==='POST');await click(button);
  const r=await pending,j=await r.json();assert.equal(r.status(),200,JSON.stringify(j));assert.equal(j.ok,true);await ready();return j;
 }
 async function login(){
  const l=page.locator('#account-login');await l.locator('[name=ownerName]').fill('c208owner');await l.locator('[name=password]').fill('c208-test-pw');
  const j=await submit(l.locator('button[type=submit]'),'login');await page.locator('#account-owner').waitFor({state:'visible'});return j;
 }
 async function nav(target){await click(page.locator('[data-account-group="self"]'));await click(page.locator('[data-account-owner-target="'+target+'"]'));}
 async function slot(){
  const entries=await Promise.all(['world-a.json','world-b.json'].map(async n=>JSON.parse(await readFile(join(dir,n),'utf8'))));
  const e=entries.sort((a,b)=>b.generation-a.generation)[0];assert.equal(e.format,'akimono.local-world-save.v2');return {generation:e.generation,world:JSON.parse(e.world)};
 }
 const observations=[];
 async function inspect(phase){
  const j=await get('commerce'),s=await slot(),owner=s.world.shops[0],before=await hashes(dir),n=posts.length;
  assert.equal(j.revision,s.world.revision);assert.equal(j.shop.id,owner.id);assert.equal(j.shop.garbage,owner.trush);
  assert.equal(j.balance.source==='r4-frozen-inc-info-owner.v1',reviewed);
  const expected=oracle(owner.rank,owner.trush,false);
  if(reviewed){assert.equal(j.balance.rank,owner.rank);assert.equal(j.balance.garbage,owner.trush);assert.equal(j.balance.mobile,false);}
  const hosts=[];
  for(const target of ['account-shop-scene','account-balance']){
   await nav(target);await page.locator('#'+target).waitFor({state:'visible'});
   const cells=target==='account-shop-scene'?[page.locator('#account-shop-popularity'),page.locator('#account-shop-garbage')]:
    ['人氣','垃圾'].map(label=>page.locator('#account-balance-rows').getByRole('rowheader',{name:label,exact:true}).locator('xpath=following-sibling::td[1]'));
   if(reviewed){
    for(let i=0;i<2;i++){
     const h=cells[i];await h.locator('.account-owner-source-metric').waitFor({state:'visible'});
     const actual={label:await h.textContent(),images:await h.locator('img').evaluateAll(xs=>xs.map(x=>[x.getAttribute('src').split('/').at(-1).replace('.gif',''),x.width,x.height]))};
     assert.deepEqual(actual,expected[i]);await h.locator('img').evaluateAll(xs=>Promise.all(xs.map(x=>x.decode())));
     for(const [name] of actual.images){const p='modern/local-ui/assets/image/'+name+'.gif';const response=await page.request.get(origin+'/assets/image/'+name+'.gif');assert.equal(response.status(),200);assert.equal(blob(await response.body()),pins[p]);}
     hosts.push({target,index:i,...actual});
    }
   }else{
    assert.equal(await page.locator('#'+target+' .account-owner-source-metric').count(),0);
    if(target==='account-shop-scene'){assert.equal(await cells[0].isVisible(),false);assert.equal(await cells[1].isVisible(),false);}
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:join(visual,mode+'-'+phase+'-'+target+'.png'),fullPage:true});
   assert.equal(posts.length,n);assert.deepEqual(await hashes(dir),before);
  }
  const entry={mode,phase,revision:j.revision,generation:s.generation,rank:owner.rank,garbage:owner.trush,source:j.balance.source??null,viewport:page.viewportSize(),serverMobile:j.balance.mobile??null,expected,hosts};
  observations.push(entry);console.log('C208_OWNER_METRICS '+JSON.stringify(entry));return {j,s};
 }
 await open(false);await click(page.locator('#account-register-open'));const reg=page.locator('#account-register');
 await reg.locator('[name=ownerName]').fill('c208owner');await reg.locator('[name=shopName]').fill('C208 metrics');await reg.locator('[name=icon]').selectOption('3');await reg.locator('[name=password]').fill('c208-test-pw');await reg.locator('[name=confirmation]').fill('c208-test-pw');
 assert.equal((await submit(reg.locator('button[type=submit]'),'register')).revision,2);assert.equal((await login()).revision,3);
 const initial=await inspect('initial');assert.equal(initial.s.world.shops[0].trush,0);
 async function ordinaryPost(path,body){
  const before=await slot(),r=await page.request.post(origin+'/api/account/'+path,{headers:{origin,'content-type':'application/json'},data:body}),j=await r.json();
  assert.equal(r.status(),200,JSON.stringify(j));assert.equal(j.ok,true);
  const after=await slot();assert.equal(after.generation,before.generation+1);assert.equal(after.world.revision,before.world.revision+1);
  mutations.push({path,revision:j.revision});
  await page.reload({waitUntil:'domcontentloaded'});await ready();await page.locator('#account-owner').waitFor({state:'visible'});return j;
 }
 assert.equal(initial.s.world.shops[0].item[78],5);
 const gift=await ordinaryPost('gift',{expectedRevision:3,itemId:79,useId:1,requestedCount:1});assert.equal(gift.revision,4);
 const acquired=await slot();assert.equal(acquired.world.shops[0].item[14],1);
 const discarded=await ordinaryPost('discard',{expectedRevision:4,itemId:15,count:1});assert.equal(discarded.revision,5);assert.equal(discarded.details.garbageAdded,Math.trunc(bookPrice/5));
 const after=await inspect('discarded');assert.equal(after.s.world.shops[0].trush,5000);assert.equal(after.s.world.shops[0].item[14],0);
 assert.equal(after.s.world.shops[0].money,100000);assert.equal(after.s.world.worldId,initial.s.world.worldId);
 const saved=await hashes(dir),old=(await ctx.cookies()).find(c=>c.name==='akimono_owner');assert.ok(old?.httpOnly);
 await ctx.close();await stop();origin=await boot();assert.deepEqual(await hashes(dir),saved);
 assert.equal((await fetch(origin+'/api/account/commerce',{headers:{cookie:old.name+'='+old.value}})).status,401);
 await open(true);assert.equal((await login()).revision,6);
 const reopened=await inspect('reopened-narrow');assert.equal(reopened.s.world.shops[0].trush,5000);assert.equal(reopened.s.world.shops[0].rank,after.s.world.shops[0].rank);
 assert.deepEqual(reopened.s.world.shops[0].item,after.s.world.shops[0].item);assert.equal(reopened.s.world.worldId,initial.s.world.worldId);
 assert.deepEqual(posts,['register','login','login'].map(x=>'/api/account/'+x));assert.deepEqual(errors,[]);
 console.log('C208_COMPLETE '+JSON.stringify({mode,mutations,posts,revision:reopened.s.world.revision,generation:reopened.s.generation,ordinaryDefault:!reviewed,reviewedOperatorStartup:reviewed,ordinaryHttpMutations:true,actualBrowser:true,actualProcessRestart:true,formalPlayerAcceptance:false,observations}));
});
