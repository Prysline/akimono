import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewScopedDragonBalance,projectScopedDragonBalanceFile} from '../src/b-dragon-balance-file-scope.mjs';
import {reviewR4DragonBalance,projectR4DragonShopLedger} from '../src/original-r4-dragon-balance.mjs';
const root=new URL('./original-perl/',import.meta.url);
const source={periodSource:readFileSync(new URL('period.cgi',root),'utf8'),turnSource:readFileSync(new URL('inc-turn.cgi',root),'utf8')};
const review=reviewScopedDragonBalance(source),ledger=reviewR4DragonBalance(source);
const oracle=JSON.parse(execFileSync('perl',['original-r4-dragon-balance-probe.pl'],{cwd:fileURLToPath(root),encoding:'utf8'})).cases;
const periodScope={worldId:'world-one',streetId:'street-one',revision:9,generation:4,periodBoundarySeconds:129600,observedAtSeconds:129605};
const commonScope={namespace:'common',version:7,sourceStreetCode:'street'};
const make=(row=oracle[0])=>({review,periodScope:{...periodScope},commonScope:{...commonScope},sortedShops:structuredClone(row.input.shops),
 common:{...periodScope,...commonScope,files:{'drapay-street':row.input.payoutText===null?{status:'absent'}:{status:'present',bytes:row.input.payoutText,mtime:129599}}}});
test('all nine real Perl file and ledger cases preserve split stages, order and immutable inputs',()=>{
 assert.equal(oracle.length,9);
 for(const row of oracle){
  const a=make(row),before=structuredClone(a.sortedShops),got=projectScopedDragonBalanceFile(a);
  assert.equal(got.ok,true,row.name);assert.equal(got.committable,false);assert.equal(got.commonWritten,false);assert.equal(got.worldStateWritten,false);
  assert.deepEqual(a.sortedShops,before);
  assert.deepEqual(got.shopDragonChanges.map(x=>x.id),before.map(x=>x.id));
  const stage1=before.map((s,i)=>({...s,dragon:got.shopDragonChanges[i].after}));
  for(let i=0;i<before.length;i++)for(const k of ['money','drmoney','saletoday','paytoday'])assert.equal(stage1[i][k],before[i][k]);
  const result=projectR4DragonShopLedger({reviewed:ledger,shops:stage1});
  assert.deepEqual(result.shops,row.output.shops,row.name);assert.deepEqual(result.logs,row.output.logs,row.name);
  assert.equal(got.operations.length,row.output.payoutFilePresent?1:0);
  assert.deepEqual(got.nextSourceStages,['UpdateResetBefore','per-shop-expiry-CloseShop','dragon-shop-ledger','prior-period-history']);
 }
});
test('empty present file requires unlink attempt, absent file does not, unknown denies',()=>{
 const empty=projectScopedDragonBalanceFile(make(oracle[3]));
 assert.deepEqual(empty.operations,[{kind:'unlink-live-attempt',file:'drapay-street',sourceIgnoresReturn:true}]);
 assert.deepEqual(empty.stages,['source-read-live','source-accumulate-dragon','source-unlink-attempt']);
 const missing=projectScopedDragonBalanceFile(make(oracle[2]));assert.deepEqual(missing.operations,[]);
 assert.equal(missing.shopDragonChanges[0].after,250);
 const a=make();a.common.files['drapay-street']={status:'unknown'};
 assert.deepEqual(projectScopedDragonBalanceFile(a),{ok:false,code:'COMMON_OBSERVATION_REQUIRED'});
 a.common=null;assert.equal(projectScopedDragonBalanceFile(a).ok,false);
});
test('wrong world, generation, street, boundary, namespace, version or file key rejects',()=>{
 for(const [k,v] of Object.entries({worldId:'world-other',streetId:'street-other',revision:10,generation:5,periodBoundarySeconds:129599,observedAtSeconds:129606,namespace:'other',version:8,sourceStreetCode:'other'})){
  const a=make();a.common[k]=v;assert.throws(()=>projectScopedDragonBalanceFile(a),/scope|mismatch/);
 }
 const a=make();a.common.files['drapay-other']=a.common.files['drapay-street'];delete a.common.files['drapay-street'];
 assert.throws(()=>projectScopedDragonBalanceFile(a),/exact source payout file/);
 const b=make();b.common.files['drapay-street']={status:'present',bytes:'',mtime:-1};assert.throws(()=>projectScopedDragonBalanceFile(b),/observation/);
});
test('does not reorder/filter source rows or overwrite intervening prize/expiry effects',()=>{
 const a=make();a.sortedShops.reverse();a.sortedShops[0].status=0;
 const got=projectScopedDragonBalanceFile(a);
 assert.deepEqual(got.shopDragonChanges.map(x=>x.id),[2,1]);
 const current={...a.sortedShops[0],dragon:got.shopDragonChanges[0].after,money:2100,status:0};
 const settled=projectR4DragonShopLedger({reviewed:ledger,shops:[current]}).shops[0];
 assert.equal(settled.money,1800);assert.equal(settled.status,0);
 const b=make();b.sortedShops.push({...b.sortedShops[0]});assert.throws(()=>projectScopedDragonBalanceFile(b),/original shop cash/);
});
test('frozen source drift, fabricated review and malformed payout fail closed',()=>{
 assert.throws(()=>reviewScopedDragonBalance({...source,periodSource:source.periodSource.replace('chop $req','chomp $req')}),/source drift/);
 assert.throws(()=>reviewScopedDragonBalance({...source,turnSource:source.turnSource+'\n'}),/source drift/);
 assert.throws(()=>projectScopedDragonBalanceFile({...make(),review:{committable:false}}),/period scope/);
 const a=make();a.common.files['drapay-street'].bytes='1\tbad\n';assert.throws(()=>projectScopedDragonBalanceFile(a),/original DragonBalance/);
});
