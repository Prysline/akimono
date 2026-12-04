import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(process.argv[2]??'target'),bRoot=resolve(process.argv[3]??'b');
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const readPin=async(p,h)=>{const b=await readFile(join(root,p));assert.equal(blob(b),h,p);return b.toString('utf8');};
const patch=await readFile(join(bRoot,'modern/docs/b-integration-candidates/d132-legal-debt-external.patch'));
assert.equal(createHash('sha256').update(patch).digest('hex'),'6e48ccc07ebd002371c4f69740aa7cde100cb79f764c04c2c3265fd056943216');
const orig=patch.toString('utf8').split('\n').filter(l=>l.startsWith('+')&&!l.startsWith('+++')).map(l=>l.slice(1));
assert.match(orig.find(l=>l.includes('const platformMode=')),/platformMode=false,sourceTimeHttp=true,exactTime=true,stableWork=false,stableDiscard=true,stableHttp=false,stableSweep=false,stableRead=true,stableVariants=false,stableBuy=true,stableGift=true/);
assert.match(orig[193],/publisher\[method\]/);
const originalOpts=orig.find(l=>l.includes('const opts='));
assert.ok(originalOpts.includes('originalMarketSurveySource'));
for(const name of ['originalWholesalePageSource','originalWholesaleLocaleSource'])assert.ok(!originalOpts.includes(name));
const std=await readPin('modern/src/standard-street-module.mjs','5e1b903277bd3fea3567640bfb54a437846454eb');
const loader=await readPin('modern/tests/support/r4-source-inputs.mjs','58e5ddb21716bb6a88ad672b9a393fdc529ad946');
assert.ok(std.includes('originalWholesalePageSource!==null&&originalWholesaleLocaleSource!==null'));
assert.ok(std.includes('...(ownerWarehouseReview?{describeMarketSurvey'));
assert.ok(!loader.includes('originalWholesalePageSource')&&!loader.includes('originalWholesaleLocaleSource'));
const page=await readPin('modern/tests/original-perl/core-page.cgi','aa8b04dcec124276cb5b4eeeba650137b4449779');
const locale=await readPin('modern/tests/original-perl/core-news-zh_TW.po','a512f6887cee214e66828769a382ad2b18bcd5b3');
const imp=p=>import(pathToFileURL(join(root,p)).href);
const {createStandardStreetModule}=await imp('modern/src/standard-street-module.mjs');
const {loadNormalCommerceAuditSources}=await imp('modern/tests/support/r4-source-inputs.mjs');
const {normalizeLocalSourceText}=await imp('modern/src/local-source-text.mjs');
const read=async name=>normalizeLocalSourceText(await readFile(join(root,'modern/tests/original-perl',name),'utf8'));
const sources=Object.fromEntries(Object.entries(await loadNormalCommerceAuditSources()).map(([k,v])=>[k,normalizeLocalSourceText(v)]));
const names={originalStockViewSource:'core-stock.cgi',originalMarketSurveySource:'core-shop-c.cgi',originalItemDetailViewSource:'core-item-detail.cgi',originalShowcaseViewSource:'core-inc-sc.cgi',originalBalanceViewSource:'core-balance.cgi',originalInfoViewSource:'core-inc-info.cgi',originalUseSubmitSource:'core-item-s.cgi',originalMembershipSource:'pinned-membership-user.cgi',originalLoginSource:'pinned-login.cgi',originalIpSource:'pinned-ip.cgi',originalLoginMainSource:'core-main.cgi',originalNameSource:'core-name.cgi',originalDiscardFormSource:'core-inc-item-throw.cgi',originalDiscardSubmitSource:'core-item-t.cgi'};
const opts={...sources,...Object.fromEntries(await Promise.all(Object.entries(names).map(async([k,v])=>[k,await read(v)]))),
 enableReviewedStableGiftVariants:false,enableReviewedStableBookWork:false,enableReviewedStableSourceTime:true,enableReviewedMarketCommerce:true,enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,enableReviewedDiscard:true};
test('C142 exact B23 D132 missing survey construction inputs, two-source diagnostic only',()=>{
 const outcomes={};
 for(const [name,extra,wanted] of [
  ['historical',{},'undefined'],
  ['pageOnly',{originalWholesalePageSource:normalizeLocalSourceText(page)},'undefined'],
  ['localeOnly',{originalWholesaleLocaleSource:normalizeLocalSourceText(locale)},'undefined'],
  ['both',{originalWholesalePageSource:normalizeLocalSourceText(page),originalWholesaleLocaleSource:normalizeLocalSourceText(locale)},'function']
 ]){
  const street=createStandardStreetModule({...opts,...extra});
  assert.equal(street.capabilities.includes('advance-reviewed-world-time'),true);
  assert.equal(street.capabilities.includes('market-buy'),true);
  assert.equal(street.capabilities.includes('edit-showcase'),true);
  assert.equal(street.capabilities.includes('use-item'),true);
  outcomes[name]=typeof street.describeMarketSurvey;
  assert.equal(outcomes[name],wanted,name);
 }
 console.log('C142_CONSTRUCTION '+JSON.stringify(outcomes));
});
