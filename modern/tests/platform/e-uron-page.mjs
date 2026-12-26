/** Every page of an udon street in a real browser, on a desktop and a phone:
 * its own goods, jobs and pictures, and nothing refused by the page's checks. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
// The first shop is an udon maker; the second one has no job.
let raised=0;
registerHooks({load(url,context,next){
 const loaded=next(url,context);if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 return {...loaded,source:String(loaded.source).replace(/  return \{\n    id, status: 1,[\s\S]*?\n  \};/,text=>{raised++;return text.replace('  return {','  const shop={').concat("\n  return id===(globalThis.udonMaker??=id)?{...shop,job:'udon'}:shop;")})};
}});
const {withStreet}=await import('../support/platform-street.mjs');
const {chromium}=await import(process.env.F129_PLAYWRIGHT_MODULE);
test('an owner of an udon street opens every page',{timeout:400000},()=>withStreet(async({origin,advance,player})=>{
 assert.equal(raised,1);
 const one=player(1),two=player(2);await one.open();await two.open();await advance(301);assert.equal(await two.enter(),200);
 const browser=await chromium.launch(),errors=[],problems=[];
 try{
  for(const width of [1000,390]){
   const x=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height:850}}),p=await x.newPage();
   p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&r.status()!==401)errors.push(r.status()+' '+new URL(r.url()).pathname)});
   await x.request.post(origin+'/api/platform/master/login',{headers:{Origin:origin,'X-Akimono-Csrf':'1'},data:one.master});
   await p.goto(origin+'/street/street-a/');assert.equal(await p.title(),'商人物語｜烏龍麵街');
   await p.locator('#account-login [name=ownerName]').fill(one.owner.ownerName);await p.locator('#account-login input[type=password]').fill(one.owner.password);await p.locator('#account-login button[type=submit]').click();
   await p.locator('#account-shop-scene').waitFor();
   const targets=await p.locator('[data-account-subgroup] [data-account-owner-target]').evaluateAll(all=>all.map(b=>[b.closest('[data-account-subgroup]').dataset.accountSubgroup,b.dataset.accountOwnerTarget]));
   assert.ok(targets.length>=20,String(targets.length));assert.ok(targets.some(([,t])=>t==='account-hall-open'));
   for(const [group,target] of targets){
    await p.locator('[data-account-group='+group+']').click();
    await p.locator('[data-account-subgroup='+group+'] [data-account-owner-target='+target+']').click();await p.waitForLoadState('networkidle');await p.waitForTimeout(150);
    const seen=await p.evaluate(()=>({text:document.body.innerText,notice:document.querySelector('#account-notice')?.innerText,wide:document.documentElement.scrollWidth>innerWidth,
     // The menu stands beside the job picture, and every goods row has its own picture.
     layout:(()=>{const art=document.querySelector('#account-header-job'),box=e=>e?.checkVisibility()?e.getBoundingClientRect():null,a=box(art);
      const row=box(document.querySelector('#account-wis-menu')),menu=box(document.querySelector('#account-menu'));
      return [menu&&!a&&'no job picture',...[...document.querySelectorAll('.account-market-table td')].filter(d=>d.checkVisibility()&&d.getBoundingClientRect().width<20).slice(0,1).map(()=>'empty market column'),...[...document.querySelectorAll('img[src*="/item-type"],#account-header-job img')].filter(i=>i.checkVisibility()&&i.naturalWidth&&(i.width!==i.naturalWidth||i.height!==i.naturalHeight)).map(i=>'picture '+i.width+' for '+i.naturalWidth+' '+i.getAttribute('src')),menu&&a&&row&&(row.left<a.right||Math.abs(row.left-menu.left)>1)&&'header squeezed',
       ...[...document.querySelectorAll('#account-owner [data-account-item-id]')].filter(e=>e.checkVisibility()&&!e.querySelector('img')).map(e=>'no picture '+e.dataset.accountItemId)].filter(Boolean)})(),
     broken:[...document.images].filter(i=>i.src&&i.checkVisibility()&&i.complete&&!i.naturalWidth).map(i=>i.getAttribute('src'))}));
    const bad=/未能確認|無法確認|無法讀取|標準街|undefined|NaN|\bnull\b|\\\d/.exec(seen.text);
    if(bad||seen.wide||seen.broken.length||seen.layout.length)problems.push([width,target,bad&&seen.text.slice(Math.max(0,bad.index-60),bad.index+60),seen.wide,seen.broken,seen.layout]);
    if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/'+width+'-'+target+'.png',fullPage:true});
   }
   // With only some goods held, a blank cell looks like the rest of its row.
   await p.locator('[data-account-group=trade]').click();await p.locator('[data-account-owner-target=account-market]').click();await p.locator('#account-market-rows .account-market-table').waitFor();
   assert.deepEqual(await p.evaluate(()=>{const t=document.querySelector('#account-market-rows .account-market-table'),cell=t.rows[0].cells[3];t.classList.remove('account-market-none-held');cell.textContent='持有1人';
    return [...t.rows].filter(r=>new Set([...r.cells].map(c=>getComputedStyle(c).backgroundColor)).size>1).length}),0);
   if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/'+width+'-market-some.png',fullPage:true});
   assert.deepEqual(await p.locator('#account-header-job img').evaluate(i=>[i.getAttribute('src'),i.width,i.height]),['/assets/streets/uron-street/job/jobudon.gif',32,48]);
   // Money carries the street's own sign in the awards and the ranking too.
   await p.locator('[data-account-group=info]').click();await p.locator('[data-account-owner-target=account-owner-news-open]').click();
   for(const tab of ['[得獎]','[排名]']){await p.getByRole('button',{name:tab}).click();const panel=p.locator('#account-owner-news-panel');await panel.filter({hasText:/￥\d/}).waitFor();const text=await panel.innerText();assert.match(text,/￥\d/,tab);assert.doesNotMatch(text,/\\\d/,tab)}
   // The guide, the credits and the hall are the street's own.
   await p.locator('[data-account-group=info]').click();await p.locator('[data-account-owner-target=account-hall-open]').click();await p.getByText('●原創烏龍麵店').waitFor();
   await p.locator('#account-hall-panel').getByRole('button',{name:'[蕎麥麵]'}).click();await p.getByText('●原創蕎麥麵店').waitFor();
   assert.match(await p.locator('#account-staff-panel').textContent(),/烏龍麵蕎麥麵版本原作ルミコ/);
   // The warehouse names the street's goods and its use page shows a use.
   await p.locator('[data-account-group=self]').click();await p.locator('[data-account-owner-target=account-warehouse]').click();
   const guide=p.locator('#account-warehouse a:visible, #account-warehouse button:visible').filter({hasText:'攻略本'}).first();await guide.waitFor();
   assert.match(await p.locator('#account-warehouse img[src*="item-no-67"], #account-warehouse img[src*="item-type"]').first().getAttribute('src'),/^\/assets\/streets\/uron-street\//);
   await guide.click();await p.waitForLoadState('networkidle');
   assert.doesNotMatch(await p.locator('body').innerText(),/<\/?b/);
   if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/'+width+'-guide.png',fullPage:true});
   await x.close();
  }
  assert.deepEqual(problems,[]);assert.deepEqual(errors,[]);
 }finally{await browser.close()}
},{rule:'uron-street'}));
