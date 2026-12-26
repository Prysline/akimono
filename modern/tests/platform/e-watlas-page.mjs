/** Every page of a sea street in a real browser, on a desktop and a phone, and
 * a fleet formed at the dock, sent out to a named sea and shown as away. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
// The shop starts as a trader with ships, supplies and enough skill.
let raised=0;
registerHooks({load(url,context,next){
 const loaded=next(url,context);
 if(url.endsWith('/src/original-r4-registration-state.mjs'))return {...loaded,source:String(loaded.source).replace("pass:'',exp:{}",()=>{raised++;return "pass:'',exp:{30:300,31:300}"})};
 if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 return {...loaded,source:String(loaded.source).replace(/  return \{\n    id, status: 1,[\s\S]*?\n  \};/,text=>{raised++;return text.replace('  return {','  const shop={').concat("\n  return {...shop,job:'trader',item:shop.item.map((n,i)=>i>=25&&i<37?0:Math.max(n,Math.min(500,Math.ceil(parseInt(model.items.find(x=>x.id===i+1)?.limitRaw??1)*0.8)||1))),money:3000000};")})};
}});
const {withStreet}=await import('../support/platform-street.mjs');
const {chromium}=await import(process.env.F129_PLAYWRIGHT_MODULE);
test('an owner of a sea street opens every page and sends a fleet out',{timeout:400000},()=>{
 assert.equal(raised,2);
 return withStreet(async({origin,advance,player})=>{
 const one=player(1),two=player(2);await one.open();await two.open();await advance(301);assert.equal(await two.enter(),200);
 const browser=await chromium.launch(),errors=[],problems=[];
 try{
  for(const [round,width] of [1000,390].entries()){
   const x=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height:850}}),p=await x.newPage();
   const shot=async name=>{if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/sea-'+width+'-'+name+'.png',fullPage:true})};
   const go=async(group,target)=>{await p.locator('[data-account-group='+group+']').click();await p.locator('[data-account-subgroup='+group+'] [data-account-owner-target='+target+']').click();await p.waitForLoadState('networkidle');await p.waitForTimeout(150)};
   const look=async name=>{
    const seen=await p.evaluate(()=>({text:document.body.innerText,wide:document.documentElement.scrollWidth>innerWidth,
     // The menu stands beside the job picture, and every goods row has its own picture.
     // The street's category marks are never shrunk.
     layout:(()=>{const art=document.querySelector('#account-header-job'),box=e=>e?.checkVisibility()?e.getBoundingClientRect():null,a=box(art);
      const row=box(document.querySelector('#account-wis-menu')),menu=box(document.querySelector('#account-menu'));
      return [menu&&!a&&'no job picture',...[...document.querySelectorAll('img[src*="/item-type"]')].filter(i=>i.checkVisibility()&&i.naturalWidth&&(i.width!==i.naturalWidth||i.height!==i.naturalHeight)).map(i=>'mark '+i.width+' for '+i.naturalWidth),
       menu&&a&&row&&(row.left<a.right||Math.abs(row.left-menu.left)>1)&&'header squeezed',
       ...[...document.querySelectorAll('#account-owner [data-account-item-id]')].filter(e=>e.checkVisibility()&&!e.querySelector('img')).map(e=>'no picture '+e.dataset.accountItemId)].filter(Boolean)})(),
     broken:[...document.images].filter(i=>i.src&&i.checkVisibility()&&i.complete&&!i.naturalWidth).map(i=>i.getAttribute('src'))}));
    const bad=/未能確認|無法確認|無法讀取|標準街|烏龍麵街|undefined|NaN|\bnull\b|\\\d/.exec(seen.text);
    if(bad||seen.wide||seen.broken.length||seen.layout.length)problems.push([width,name,bad&&seen.text.slice(Math.max(0,bad.index-60),bad.index+60),seen.wide,seen.broken,seen.layout]);
    await shot(name);
   };
   p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&r.status()!==401)errors.push(r.status()+' '+new URL(r.url()).pathname)});
   await x.request.post(origin+'/api/platform/master/login',{headers:{Origin:origin,'X-Akimono-Csrf':'1'},data:one.master});
   await p.goto(origin+'/street/street-a/');assert.equal(await p.title(),'商人物語｜海商街');
   // Visitors read the trade house too.
   await p.locator('[data-guest-shortcut=account-guest-tradehouse-open]').click();await p.locator('#account-guest-tradehouse-panel').getByText('倫敦市').waitFor();await look('visitor-tradehouse');
   await p.locator('#account-guest-top').click();
   await p.locator('#account-login [name=ownerName]').fill(one.owner.ownerName);await p.locator('#account-login input[type=password]').fill(one.owner.password);await p.locator('#account-login button[type=submit]').click();
   await p.locator('#account-shop-scene').waitFor();
   const targets=await p.locator('[data-account-subgroup] [data-account-owner-target]').evaluateAll(all=>all.map(b=>[b.closest('[data-account-subgroup]').dataset.accountSubgroup,b.dataset.accountOwnerTarget]));
   for(const t of ['account-dock-open','account-tradehouse-open'])assert.ok(targets.some(([,name])=>name===t),t);
   for(const [group,target] of targets){await go(group,target);await look(target)}
   // The guide has twelve chapters and the credits name this street's artists.
   await go('info','account-library-open');assert.equal(await p.locator('#account-library-panel button').count(),12);
   assert.match(await p.locator('#account-staff-panel').textContent(),/圖示（商品）みゎこ/);
   const trade=p.locator('#account-tradehouse-panel');await go('trade','account-tradehouse-open');await trade.getByText('倫敦市').waitFor();
   await trade.getByRole('button',{name:'[非洲]'}).click();await trade.getByText('這個海域還沒有貿易城市。').waitFor();
   // Desktop uses the first fleet, the phone the second one.
   const dock=p.locator('#account-dock-panel'),fleet=['第一','第二'][round];
   await go('facility','account-dock-open');await dock.getByRole('button',{name:'['+fleet+'艦隊]'}).click();
   await dock.getByLabel('單船桅小型船').selectOption('2');await dock.getByRole('button',{name:'組織艦隊'}).click();await p.waitForLoadState('networkidle');
   await go('facility','account-dock-open');await dock.getByRole('button',{name:'['+fleet+'艦隊]'}).click();await dock.getByText('40 %').waitFor();await look('dock-formed');
   await go('self','account-use');
   const offer=p.locator('.account-use-offer').filter({hasText:'派往歐洲貿易'}).first();await offer.getByRole('button',{name:'派往歐洲貿易'}).click();await offer.getByLabel('目的地').selectOption({label:'倫敦市'});await look('destination');
   // The report of a voyage shows its discovery; here the name is put into a real result.
   await p.route('**/api/account/use',async route=>{const r=await route.fetch(),v=await r.json(),line=v.details?.useResult?.lines?.find(l=>l.kind==='message');if(line)line.text+=(round?'<br><br>已經是艦隊返回的時間了。<br>建立了商館。':'<br><br>提督：平安歸來。<br><br>米諾陶洛斯之斧<br><br>');await route.fulfill({response:r,json:v})});
   await offer.locator('button[type=submit]').click();await p.waitForLoadState('networkidle');await p.waitForTimeout(300);await p.locator('#account-use-result .account-result-art').first().waitFor();
   assert.deepEqual(await p.locator('.account-result-art').evaluateAll(all=>all.map(i=>i.getAttribute('src').split('/watlas-street/')[1]+(i.classList.contains('account-lost-ship')?' lost':''))),
    round?['ship.png','harbor.png','lost-ship.png lost','trade.png']:['ship.png','harbor.png','ship.png','discover.png','disc/1-2.png']);await look('departed');
   // The street's own art keeps its own size.
   assert.deepEqual(await p.locator('#account-header-job img').evaluate(i=>[i.width,i.height,i.naturalWidth,i.naturalHeight]),[48,64,48,64]);
   await go('self','account-warehouse');await p.getByText(fleet+'貿易艦隊（出航中）').waitFor();await look('away');
   await go('facility','account-dock-open');await dock.getByRole('button',{name:'['+fleet+'艦隊]'}).click();await dock.getByText('無法修改出航中的船隊編制。').waitFor();
   await x.close();
  }
  assert.deepEqual(problems,[]);assert.deepEqual(errors,[]);
 }finally{await browser.close()}
 },{rule:'watlas-street'});
});
