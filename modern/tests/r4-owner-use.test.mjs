/** item-s.cgi for an owner: the command, the texts and the log, on a street
 * of one and of two players. What each rule does is compared with the frozen
 * Perl elsewhere; here all of them pass the one command of the owner. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readAccountSources} from '../scripts/dev-local-account.mjs';
import {createStandardStreetModule} from '../src/standard-street-module.mjs';
import {OWNER_USE_KIND as kind,UNKNOWN_USE,isOwnUseRule,isOwnerUseCommand,reviewOwnerUse,describeOwnerUse,projectOwnerUseLogRows} from '../src/original-r4-owner-use.mjs';
import {isOwnerActionKind,ownerActionChangesMarket} from '../src/original-r4-owner-actions.mjs';
import {isReviewedMultiOwnerActionCommand} from '../src/original-r4-owner-actions.mjs';
const s=await readAccountSources(),command={kind,expectedRevision:7,shopId:100,itemId:12,useId:0,requestedCount:1,draw:5};
const reviewed=reviewOwnerUse({submitSource:s.originalUseSubmitSource,useSource:s.originalUseSource,itemDsl:s.itemDsl});
const rules=createStandardStreetModule({itemDsl:s.itemDsl,rebelDsl:s.rebelDsl}).useItem;
test('the command names a use and one number of the server, nothing it produced',()=>{
 assert.equal(isOwnerUseCommand(command),true);assert.equal(isOwnerUseCommand({...command,observedAtSeconds:150}),true);
 for(const bad of [null,{...command,shopId:1},{...command,itemId:80},{...command,requestedCount:0},{...command,draw:2**40},{...command,draw:undefined},{...command,randomDraws:[0]},{...command,targetShopId:101},{...command,itemId:65},{...command,itemId:62,useId:2,targetShopId:101},{...command,itemId:65,targetShopId:1}])
  assert.equal(isOwnerUseCommand(bad),false);
 for(const good of [{...command,itemId:65,targetShopId:101},{...command,itemId:62,useId:1,targetShopId:100},{...command,itemId:62,useId:2}])assert.equal(isOwnerUseCommand(good),true);
 assert.equal(isOwnerActionKind(kind),true);assert.equal(ownerActionChangesMarket(kind),true);assert.equal(ownerActionChangesMarket('edit-owner-profile'),false);
 const street={reviewedOwnerActions:[kind]};assert.equal(isReviewedMultiOwnerActionCommand({...command,observedAtSeconds:150},street),true);assert.equal(isReviewedMultiOwnerActionCommand(command,street),false);
 assert.throws(()=>reviewOwnerUse({}),RangeError);
});
test('a use is named only while its materials are in the warehouse, with the texts of its page',()=>{
 let open=0;const none=Array(79).fill(0),all=Array(79).fill(99);
 for(let itemId=1;itemId<=79;itemId++)for(let useId=0;useId<30;useId++){
  const rule=rules.getRule(itemId,useId);if(!isOwnUseRule(rule))continue;open++;
  const page=describeOwnerUse({reviewed,rule,item:all});assert.equal(page.known,true);assert.ok(page.scale&&page.action);
  if(rule.uses.length||rule.requiresOwnedItem)assert.equal(describeOwnerUse({reviewed,rule,item:none}).known,false);
 }
 assert.ok(open>=110,String(open));assert.equal(UNKNOWN_USE,'？？？？？？？？');
 assert.equal(isOwnUseRule(rules.getRule(62,1)),false);assert.equal(isOwnUseRule(null),false);
 assert.deepEqual(describeOwnerUse({reviewed,rule:rules.getRule(63,1),item:all}),{known:true,info:'將展示架改為2個',scale:'回',action:'施工'});
});
test('only the news of a callback reaches the log, latest first',()=>{
 const receipt={source:'r4-frozen-item-s-owner.v1',shopId:100,use:{itemId:12,originalInlineLogCalls:[[0,100,'自己'],[3,0,'大家']]}};
 assert.deepEqual(projectOwnerUseLogRows({command,receipt,nowSeconds:150}),['150\t3\t0\t大家\n','150\t0\t100\t自己\n']);
 assert.deepEqual(projectOwnerUseLogRows({command,receipt:{...receipt,use:{itemId:12}},nowSeconds:150}),[]);
 for(const row of [[0,101,'他店'],[3,0,'a\nb'],[4,0,'x']])assert.throws(()=>projectOwnerUseLogRows({command,receipt:{...receipt,use:{itemId:12,originalInlineLogCalls:[row]}},nowSeconds:150}),RangeError);
});
