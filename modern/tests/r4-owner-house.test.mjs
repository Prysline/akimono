/** The marriage rule is compared with Perl in r4-shared-house-source and played
 * through in platform/e-owner-house.mjs; here the command, the file, the
 * announcements and the owner's row. */
import test from 'node:test';
import {STANDARD_STREET_PROFILE} from '../src/platform/street-rule-profiles.mjs';
import assert from 'node:assert/strict';
import {OWNER_HOUSE_KIND as kind,OWNER_HOUSE_SOURCE as source,isOwnerHouseCommand,projectOwnerHouse,projectOwnerHouseFiles,projectOwnerHouseLogRows} from '../src/original-r4-owner-house.mjs';
import {isReviewedMultiOwnerActionCommand,ownerActionKeepsPeer,ownerActionStampsActor} from '../src/original-r4-owner-actions.mjs';
import {validateStreetLocalFileState,latestStreetLocalFileTime} from '../src/r4-reviewed-request-publication.mjs';
const command={kind,expectedRevision:7,shopId:100,house:{kind:'new',targetId:101}},clocked={...command,observedAtSeconds:150},of=house=>({...clocked,house});
test('a marriage command has one exact shape for every step',()=>{
 for(const c of [command,clocked,of({kind:'agree',no:1}),of({kind:'con',no:1,place:110}),of({kind:'plus',no:1,item:-1,count:0}),of({kind:'minus',no:1,item:0,count:3})])assert.equal(isOwnerHouseCommand(c),true);
 for(const bad of [null,{...command,shopId:1},{...clocked,observedAtSeconds:-1},of({kind:'new',targetId:99}),of({kind:'con',no:1,place:100}),of({kind:'agree',no:1,shopId:101}),of({kind:'plus',no:1,item:80,count:1}),of({kind:'other',no:1})])assert.equal(isOwnerHouseCommand(bad,STANDARD_STREET_PROFILE),false);
 assert.equal(isReviewedMultiOwnerActionCommand(clocked,{reviewedOwnerActions:[kind]}),true);assert.equal(isReviewedMultiOwnerActionCommand(clocked,{reviewedOwnerActions:[]}),false);
 assert.throws(()=>projectOwnerHouse({reviewed:{},world:{},command}),RangeError);
});
test('only steps that move money or goods touch the own row, none another row',()=>{
 const before={id:100,money:10,lastlogin:5},stamped={...before,lastlogin:150};
 for(const house of [{kind:'new',targetId:101},{kind:'plus',no:1,item:-1,count:1}]){assert.equal(ownerActionStampsActor({command:of(house),before,after:stamped,nowSeconds:150}),true);assert.equal(ownerActionStampsActor({command:of(house),before,after:before,nowSeconds:150}),false)}
 for(const house of [{kind:'dis',no:1},{kind:'con',no:1,place:101},{kind:'more',no:1},{kind:'divorce',no:1}]){assert.equal(ownerActionStampsActor({command:of(house),before,after:before,nowSeconds:150}),true);assert.equal(ownerActionStampsActor({command:of(house),before,after:stamped,nowSeconds:150}),false)}
 assert.equal(ownerActionKeepsPeer({command:clocked,before,after:stamped}),false);
});
test('the street keeps couples of its own shops and hears about them',()=>{
 const files={'bride.cgi':{status:'absent'},'request.cgi':{status:'absent'}},bytes='1,150,1,100,101,31,2,10000000,0,0\n',receipt={source,shopId:100,house:'agree',brideBytes:bytes,announcements:[[3,'甲接受'],[1,'結婚了']]};
 const next=projectOwnerHouseFiles({files,receipt,nowSeconds:150});assert.deepEqual(next['bride.cgi'],{status:'present',bytes,mtime:150});
 assert.equal(validateStreetLocalFileState(next,'board'),next);assert.equal(latestStreetLocalFileTime(next),150);assert.throws(()=>validateStreetLocalFileState(next,true),RangeError);assert.equal(validateStreetLocalFileState(files,'board'),files);
 for(const bad of ['1,150,1,1,101,0,0,0,0,0\n','1,150,2,100,101,0,0,0,0,0\n','x\n'])assert.throws(()=>validateStreetLocalFileState({...files,'bride.cgi':{status:'present',bytes:bad,mtime:150}},'board'),RangeError);
 assert.deepEqual(projectOwnerHouseLogRows({command:of({kind:'agree',no:1}),receipt,nowSeconds:150}),['150\t1\t0\t結婚了\n','150\t3\t0\t甲接受\n']);
 assert.throws(()=>projectOwnerHouseLogRows({command:clocked,receipt,nowSeconds:150}),RangeError);
});
