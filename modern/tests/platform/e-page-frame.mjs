/** The frame every page of the design has, on a street two players share:
 * settlement notice, rank and score, one title, live mailbox and courier,
 * the comment field of the shop, and whispers that arrive with the menu. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {withStreet} from '../support/platform-street.mjs';
const {chromium}=await import(process.env.F129_PLAYWRIGHT_MODULE);
test('two owners see the complete page frame on a desktop and on a phone',{timeout:300000},()=>withStreet(async({origin,advance,player})=>{
 const one=player(1),two=player(2);await one.open();await two.open();await advance(301);
 assert.equal(await one.enter(),200);assert.equal(await two.enter(),200);
 // Server: the place in the saved order is the RANK, and it agrees with the ranking page.
 const seen=[];
 for(const p of [one,two]){
  const c=(await p.game('commerce')).body,b=c.balance;assert.equal(b.source,'r4-frozen-inc-info-owner.v1');assert.equal(b.shopId,c.shop.id);
  const own=await p.pages.newsRanking();assert.equal(own.kind,'ok');assert.equal(own.ownerInfo.rankPosition,b.rankPosition);assert.equal(own.ownerInfo.point,b.point);
  seen.push(b.rankPosition);
 }
 assert.deepEqual([...seen].sort(),[1,2]);
 const status=(await one.game('status')).body;assert.match(status.menu.settlement,/^\[下次決算 .+ 還有.+\]$/);assert.deepEqual([...status.menu.activeShops].sort(),['第一小店','第二小店']);
 const browser=await chromium.launch(),errors=[];
 try{
  for(const width of [1000,390]){
   const x=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height:850}}),p=await x.newPage();p.on('pageerror',e=>errors.push(e.message));
   await x.request.post(origin+'/api/platform/master/login',{headers:{Origin:origin,'X-Akimono-Csrf':'1'},data:one.master});
   await p.goto(origin+'/street/street-a/');await p.locator('#account-guest-settlement').filter({hasText:'下次決算'}).waitFor();
   // A whisper sent before the login is there with the first menu.
   assert.equal(await two.enter(),200);const text='晚上好 '+width,{revision}=(await two.game('status')).body;
   assert.equal((await two.pages.wisSend({expectedRevision:revision,recipientId:100,message:text})).kind,'ok');
   await p.reload();await p.locator('#account-login [name=ownerName]').fill(one.owner.ownerName);await p.locator('#account-login input[type=password]').fill(one.owner.password);await p.locator('#account-login button[type=submit]').click();
   await p.locator('#account-wis-menu-output').filter({hasText:text}).waitFor();
   assert.match(await p.locator('#account-settlement').innerText(),/下次決算/);assert.equal(await p.locator('#account-shop-rank').innerText(),'RANK '+seen[0]);
   assert.equal(await p.locator('#account-shop-popularity-row').isVisible(),true);assert.match(await p.locator('#account-money').innerText(),/^￥[\d,]+$/);
   await p.locator('#account-shop-comment-form input').fill('歡迎 '+width);await p.locator('#account-shop-comment-form button').click();
   await p.locator('#account-notice').filter({hasText:'變更評論已由伺服器確認'}).waitFor();assert.equal(await p.locator('#account-shop-comment-form input').inputValue(),'歡迎 '+width);
   await p.locator('#account-scene-mail').click();await p.locator('#account-mail-panel .account-speaker').waitFor();
   // The whisper was handed over once; the next page shows who is about.
   await p.locator('#account-wis-menu-output').filter({hasText:'活動中'}).waitFor();
   assert.equal(await p.locator('#account-status-rank').innerText(),String(seen[0]));
   for(const [group,target,title] of [['self','account-shop-scene'],['trade','account-requests-open','委託所'],['trade','account-palace-open','皇宮'],['facility','account-owner-lord-open','領主情報'],['facility','account-army-open','傭兵所']]){
    await p.locator('[data-account-group='+group+']').click();await p.locator('[data-account-owner-target='+target+']').click();
    if(!title){await p.locator('#account-shop-scene').waitFor();continue}
    const page=p.locator('[data-account-page]:visible'),heading=page.locator(':is(h3,h4):visible').filter({hasText:new RegExp('^●\\s*'+title+'$')});
    // The page before it stays until this one has been read.
    await heading.first().waitFor();await page.locator('.account-speaker').first().waitFor();
    assert.equal(await page.locator('>button:visible').count(),0,title+' has no second way in');
    assert.equal(await heading.count(),1,title);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),title+' fits '+width);
   }
   // buy.cgi: the sentence with its choice of amounts, 1 first, and the time.
   await p.locator('[data-account-group=trade]').click();await p.locator('[data-account-owner-target=account-market]').click();
   await p.locator('.account-market-item-link').first().click();const buy=p.locator('.account-market-detail:visible form');
   assert.equal(await buy.getByLabel('數量選擇').inputValue(),'1');assert.match(await buy.innerText(),/上述物品以[\s\S]*或者[\s\S]*購買[\s\S]*消耗時間：/);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'buy form fits '+width);
   // The links over a page stand in place of its title: letters, parcels, news.
   for(const [group,target,panel,tabs] of [['social','account-dwarf-open','account-dwarf-panel',['[宅急便列表]','[寄出宅急便]']],['social','account-mail-open','account-mail-panel',['[收件箱]','[寄件箱]','[寫信]']],['info','account-owner-news-open','account-owner-news-panel',['[速報]','[得獎]','[排名]','[爵位]']]]){
    await p.locator('[data-account-group='+group+']').click();await p.locator('[data-account-owner-target='+target+']').click();
    const line=p.locator('#'+panel+' .account-tabs');await line.waitFor();assert.deepEqual((await line.innerText()).split(/\s+/).filter(Boolean),tabs);
    assert.equal(await p.locator('[data-account-page]:visible .section-title:visible').count(),0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),target+' fits '+width);
   }
   // shop-a.cgi: two searches and the survey, nothing in Japanese. other.cgi: the portraits.
   await p.locator('[data-account-group=trade]').click();await p.locator('[data-account-owner-target=account-street-lists-open]').click();
   await p.locator('#account-street-lists-panel .account-trade-controls').waitFor();
   assert.deepEqual(await p.locator('#account-street-lists-panel .account-trade-controls button').allInnerTexts(),['搜尋商品','搜尋店名','市場調查']);
   assert.equal(await p.locator('#account-street-lists-panel select[aria-label=商品搜尋] option').first().innerText(),'無');
   await p.locator('#account-street-lists-panel button').filter({hasText:'搜尋店名'}).click();await p.locator('#account-street-lists-panel h3').filter({hasText:'依店名顯示'}).waitFor();
   await p.locator('[data-account-group=self]').click();await p.locator('[data-account-owner-target=account-password]').click();
   await p.locator('#account-profile-icons').click();assert.equal(await p.locator('#account-profile-icon-grid img:visible').count(),25);await p.locator('#account-profile-icons').click();
   // item.cgi and item-m.cgi: from the warehouse to one use, its table and its result.
   await p.locator('[data-account-group=self]').click();await p.locator('[data-account-owner-target=account-warehouse]').click();
   const tool=p.locator('#account-warehouse a:visible, #account-warehouse button:visible').filter({hasText:'展示架擴建拆卸工具'});await tool.first().waitFor();await tool.first().click();
   const offer=p.locator('.account-item-use-links button').filter({hasText:'將展示架改為3個'});await offer.waitFor();await offer.click();
   const detail=p.locator('.account-use-detail:visible');await detail.waitFor();
   const facts=await detail.locator('.account-use-facts > tr').evaluateAll(rows=>rows.map(x=>[x.children[0].textContent,x.children[1].textContent]));
   assert.deepEqual(facts,[['備註','將展示架改為3個'],['費用','￥30,000'],['時間','1小時30分'],['使用','展示架擴建拆卸工具1剩下1消耗']],JSON.stringify(facts));
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'use page fits '+width);
   assert.equal(await detail.locator('form button').innerText(),'施工');
   if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/use-'+width+'.png'});
   // The tool is spent: only the last width builds.
   if(width===390){
    await detail.locator('form button').click();await p.locator('#account-use-result').filter({hasText:'結果'}).waitFor();
    assert.match(await p.locator('#account-use-result').innerText(),/展示架/);
    if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/use-result.png'});
   }
   await x.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}));
