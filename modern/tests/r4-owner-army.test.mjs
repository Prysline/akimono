/** The personnel rule is compared with Perl in the B37 and B44 tests and played
 * through in platform/e-owner-army.mjs; here the command, its private log and
 * what a save may contain. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {OWNER_ARMY_KIND as kind,OWNER_ARMY_SOURCE as source,isOwnerArmyCommand,projectOwnerArmy,projectOwnerArmyFiles,projectOwnerArmyLogRows} from '../src/original-r4-owner-army.mjs';
import {isReviewedMultiOwnerActionCommand,ownerActionRenewsLog} from '../src/original-r4-owner-actions.mjs';
import {validateStreetLocalFileState,latestStreetLocalFileTime} from '../src/r4-reviewed-request-publication.mjs';
const personnel={kind:'hire-army',requestedCount:3},command={kind,expectedRevision:7,shopId:100,personnel},clocked={...command,observedAtSeconds:150};
test('a barracks command names an action and a number only',()=>{
 for(const c of [command,clocked,{...command,personnel:{kind:'fire-army',requestedCount:1}}])assert.equal(isOwnerArmyCommand(c),true);
 for(const bad of [null,{...command,shopId:1},{...command,price:1},{...command,personnel:{...personnel,requestedCount:0}},{...command,personnel:{kind:'rebelon',requestedCount:1}},{...command,personnel:{...personnel,unitPrice:1}},{...clocked,observedAtSeconds:-1}])assert.equal(isOwnerArmyCommand(bad),false);
 assert.equal(isReviewedMultiOwnerActionCommand(clocked,{reviewedOwnerActions:[kind]}),true);assert.equal(ownerActionRenewsLog(kind),true);
 assert.throws(()=>projectOwnerArmy({reviewed:{},world:{},command}),RangeError);
});
test('the receipt gives a private log row and the whole army file',()=>{
 const receipt={source,shopId:100,personnel:'hire-army',count:3,unitPrice:1000,cost:3000,soldiers:3,timeSeconds:2400,armyBytes:'100,3\n\n'},files={'bride.cgi':{status:'absent'},'request.cgi':{status:'absent'}};
 assert.deepEqual(projectOwnerArmyLogRows({command,receipt,nowSeconds:150}),['150\t0\t100\t在軍營僱傭了 3 名矮人士兵 @\\1,000(合計\\3,000名)/消費時間40分\n']);
 assert.deepEqual(projectOwnerArmyFiles({files,receipt,nowSeconds:150}),{...files,'army.cgi':{status:'present',bytes:'100,3\n\n',mtime:150}});
 assert.throws(()=>projectOwnerArmyFiles({files,receipt:{...receipt,source:'other'},nowSeconds:150}),RangeError);
 assert.throws(()=>projectOwnerArmyLogRows({command,receipt:{...receipt,shopId:101},nowSeconds:150}),RangeError);
});
test('a street may keep soldiers of its shops, and its rebels',()=>{
 const files=bytes=>({'bride.cgi':{status:'absent'},'request.cgi':{status:'absent'},'army.cgi':{status:'present',bytes,mtime:150}}),good=files('100,3,101,20\n\n');
 assert.equal(validateStreetLocalFileState(good,'board'),good);const rebels=files('100,3\n100\n');assert.equal(validateStreetLocalFileState(rebels,'board'),rebels);assert.equal(latestStreetLocalFileTime(good),150);assert.throws(()=>validateStreetLocalFileState(good,true),RangeError);
 for(const bytes of ['1,3\n\n','100,0\n\n','100,3\n1\n','100,3\n101,100\nx','100,3\n','x\n\n'])assert.throws(()=>validateStreetLocalFileState(files(bytes),'board'),RangeError);
});
