/** The mission itself is compared with the frozen palace-s.cgi on real saves
 * in platform/e-owner-palace.mjs; here only the exact command and its list. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {OWNER_PALACE_KIND as kind,OWNER_PALACE_SOURCE as source,isOwnerPalaceCommand,projectOwnerPalaceLogRows,reviewOriginalOwnerPalace,projectOwnerPalace} from '../src/original-r4-owner-palace.mjs';
import {isOwnerActionKind,isOwnerActionCommand,isReviewedMultiOwnerActionCommand,projectOwnerActionTown} from '../src/original-r4-owner-actions.mjs';
import {reviewTownFiles} from '../src/original-r4-town-files.mjs';
const f=n=>readFileSync(new URL('./original-perl/'+n,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const command={kind,expectedRevision:7,shopId:100},clocked={...command,observedAtSeconds:150};
test('the palace command carries no task, stock or draw of its own',()=>{
 for(const c of [command,clocked])assert.equal(isOwnerPalaceCommand(c),true);
 for(const bad of [null,{...command,shopId:1},{...command,expectedRevision:-1},{...command,sample:0},{...command,missionIndex:2},{...clocked,observedAtSeconds:'150'},Object.assign(Object.create({}),command)])
  assert.equal(isOwnerPalaceCommand(bad),false);
 const street={reviewedOwnerActions:[kind]};
 assert.equal(isOwnerActionKind(kind),true);assert.equal(isOwnerActionKind('market-buy'),false);
 assert.equal(isOwnerActionCommand(command,street),true);assert.equal(isOwnerActionCommand(command,{reviewedOwnerActions:['edit-owner-profile']}),false);assert.equal(isOwnerActionCommand(command,{}),false);
 assert.equal(isReviewedMultiOwnerActionCommand(clocked,street),true);assert.equal(isReviewedMultiOwnerActionCommand(command,street),false);
 assert.throws(()=>projectOwnerPalace({reviewed:{},world:{},command}),RangeError);assert.throws(()=>reviewOriginalOwnerPalace({}),RangeError);
});
test('a committed mission leaves one announcement and the next shared task',()=>{
 const receipt={action:kind,source,shopId:100,nextMissionIndex:4},before={id:100,shopname:'第一小店'};
 assert.deepEqual(projectOwnerPalaceLogRows({before,command,receipt,nowSeconds:150}),['150\t0\t0\t第一小店達成了國王的使命\n']);
 assert.throws(()=>projectOwnerPalaceLogRows({before,command,receipt:{...receipt,shopId:101},nowSeconds:150}),RangeError);
 const townReview=reviewTownFiles({custom:f('pinned-custom.cgi'),read:f('inc-func.cgi'),write:f('write.cgi')}),town={evt:'1'};
 assert.deepEqual(projectOwnerActionTown({command,town,townReview,receipt}),{evt:'4'});assert.deepEqual(town,{evt:'1'});
 assert.equal(projectOwnerActionTown({command:{kind:'edit-owner-profile'},town,townReview,receipt:{}}),town);
 assert.throws(()=>projectOwnerActionTown({command,town,townReview,receipt:{...receipt,nextMissionIndex:6}}),RangeError);
});
