/** The board's rule and pages are compared with Perl in their own tests and
 * played through in platform/e-owner-requests.mjs; here the command, the file
 * it replaces and what a save may contain. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {OWNER_REQUEST_KIND as kind,OWNER_REQUEST_SOURCE as source,isOwnerRequestCommand,projectOwnerRequest,projectOwnerRequestFiles} from '../src/original-r4-owner-requests.mjs';
import {isReviewedMultiOwnerActionCommand,ownerActionRenewsLog,projectOwnerActionFiles,projectOwnerActionLogRows} from '../src/original-r4-owner-actions.mjs';
import {validateStreetLocalFileState} from '../src/r4-reviewed-request-publication.mjs';
const request={kind:'new',itemno:31,num:2,prn:-1,pr:500,unit:false},command={kind,expectedRevision:7,shopId:100,request},clocked={...command,observedAtSeconds:150};
test('a request command names goods and amounts only',()=>{
 for(const c of [command,clocked,{...command,request:{kind:'plus',no:3}}])assert.equal(isOwnerRequestCommand(c),true);
 for(const bad of [null,{...command,shopId:1},{...command,actor:100},{...command,request:{...request,id:100}},{...command,request:{...request,prn:31}},{...command,request:{kind:'plus',no:0}},{...command,request:{kind:'close',no:1}},{...clocked,observedAtSeconds:-1}])
  assert.equal(isOwnerRequestCommand(bad),false);
 assert.equal(isReviewedMultiOwnerActionCommand(clocked,{reviewedOwnerActions:[kind]}),true);assert.equal(isReviewedMultiOwnerActionCommand(clocked,{reviewedOwnerActions:[]}),false);
 assert.throws(()=>projectOwnerRequest({reviewed:{},world:{},command}),RangeError);
});
test('the whole request file is replaced, without an announcement',()=>{
 const bytes='1,172950,100,31,2,-1,500,0\n',files={'bride.cgi':{status:'absent'},'request.cgi':{status:'absent'}},receipt={source,requestBytes:bytes};
 assert.deepEqual(projectOwnerActionFiles({command,files,receipt,nowSeconds:150}),{...files,'request.cgi':{status:'present',bytes,mtime:150}});
 assert.equal(projectOwnerActionFiles({command:{kind:'edit-owner-profile'},files,receipt:{},nowSeconds:150}),null);
 assert.deepEqual(projectOwnerActionLogRows({command}),[]);assert.equal(ownerActionRenewsLog(kind),false);assert.equal(ownerActionRenewsLog('edit-owner-profile'),true);assert.equal(ownerActionRenewsLog('market-sale'),false);
 assert.throws(()=>projectOwnerRequestFiles({files,receipt:{...receipt,source:'other'},nowSeconds:150}),RangeError);
});
test('only the complete board accepts goods as a reward',()=>{
 const files=bytes=>({'bride.cgi':{status:'absent'},'request.cgi':{status:'present',bytes,mtime:150}}),goods=files('1,172950,100,31,2,-1,500,0\n');
 assert.equal(validateStreetLocalFileState(goods,'board'),goods);assert.throws(()=>validateStreetLocalFileState(goods,true),RangeError);
 for(const bytes of ['1,172950,1,31,2,-1,500,0\n','1,172950,100,31,2,-1,500,100\n','1,172950,100,31,2,31,500,0\n','x\n'])assert.throws(()=>validateStreetLocalFileState(files(bytes),'board'),RangeError);
});
