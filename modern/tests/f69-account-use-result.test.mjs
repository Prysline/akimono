import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAccountUseResultPresenter,attachCommittedUseResult} from '../src/r4-account-use-result.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8'),f=p=>read('./original-perl/'+p);
const source={submitSource:f('core-item-s.cgi'),useSource:f('use.cgi'),itemDsl:read('../../custom/inc-item-data.cgi'),compilerSource:f('inc-makeitem.cgi'),calcSource:f('calc.cgi'),readSource:f('inc-func.cgi'),localeSource:f('pinned-core-zh_TW.po')};
const presenter=createAccountUseResultPresenter(source);
const clientCode=read('../local-ui/account-entry-client.js');
const {createAccountEntryClient}=await import('data:text/javascript;base64,'+Buffer.from(clientCode).toString('base64'));
const details={action:'use-item',shopId:100,itemId:79,useId:0,effectiveCount:1,moneySpent:0,timeSpentSeconds:1800,useTimeSeconds:1800,originalAddItem:[[9,1]],originalUseItem:[[79,2]],originalAddMsg:[null],originalUseMsg:[],discarded:[],originalFunctionReturn:null,originalResultOk:'感謝您的使用'};
const shop={id:100,status:1,item:Array(79).fill(0),pass:'private'};
shop.item[8]=1;shop.item[78]=3;
const result={ok:true,code:'COMMITTED',world:{revision:4,shops:[shop]},details};
test('F69 source result uses same committed world, does not mutate receipt or expose private owner row',()=>{
 const before=structuredClone(result);const view=presenter(result);
 assert.equal(view.revision,4);assert.equal(view.shopId,100);
 assert.equal(view.lines.find(l=>l.kind==='consumed').rows[0].remaining,3);
 assert.equal(view.lines.find(l=>l.kind==='acquired').rows[0].remaining,1);
 assert.deepEqual(result,before);assert.ok(!JSON.stringify(view).includes('private'));
 assert.throws(()=>presenter({...result,code:'DENIED'}),/committed USE/);
 assert.throws(()=>presenter({...result,details:{...details,itemId:35}}),/committed full-commerce/);
 assert.throws(()=>createAccountUseResultPresenter({...source,itemDsl:source.itemDsl+'\n'}),/source drift/);
});
test('F69 projection failure and foreign revision keep successful transaction confirmed; no retry',async()=>{
 const publicDetails={shopId:100,itemId:79,useId:0,effectiveCount:1,moneySpent:0,timeSpentSeconds:1800};
 const fail=attachCommittedUseResult(publicDetails,result,()=>{throw Error('private error')});
 assert.deepEqual(fail,{...publicDetails,useResultStatus:'unavailable'});
 const good=attachCommittedUseResult(publicDetails,result,presenter);
 for(const [d,expected] of [[good,'available'],[fail,'unavailable'],[{...good,useResult:{...good.useResult,revision:5}},'unavailable']]){
  let calls=0;
  const api=createAccountEntryClient(async()=>{calls++;return {status:200,json:async()=>({ok:true,code:'COMMITTED',revision:4,details:d})};});
  const r=await api.gift({expectedRevision:3,itemId:79,useId:0,requestedCount:1});
  assert.equal(r.kind,'ok');assert.equal(r.revision,4);assert.equal(r.useResultStatus,expected);assert.equal(calls,1);
 }
});
