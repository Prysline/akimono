import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const app=await readFile(new URL('../local-ui/app.js',import.meta.url),'utf8');
const html=await readFile(new URL('../local-ui/index.html',import.meta.url),'utf8');
const start=app.indexOf('function balanceView('),end=app.indexOf('function showState(',start);
const fields={source:'r4-frozen-inc-info-independent.v1',foundedSeconds:60,foundedLabel:'1分',accruedMaintenance:123,shelfMaintenance:456,previousMaintenance:789,previousTax:4,baseTaxRate:0,taxModeLabel:'（免稅）',totalExperiencePercent:42,dignity:15,dignityName:'平民',jobName:'自由業',rankingCount:2};
const rows={};
const {balanceView,renderBalanceProjection}=new Function('text','number','money',app.slice(start,end)+';return {balanceView,renderBalanceProjection};')((k,v)=>rows[k]=v,n=>Number.isSafeInteger(n)?String(n):'—',n=>String(n)+' G');
test('F17 renders D63 exact duration maintenance split, tax, class and prior values',()=>{
 const s={shop:{},world:{period:{settledCount:1}},balance:fields,shopSummary:{point:10}};
 assert.equal(balanceView(s),fields);renderBalanceProjection(s);
 for(const [id,value] of Object.entries({'balance-founded':'1分','balance-cost':'123 G + 456 G','balance-prev-cost':'789 G','balance-prev-tax':'4 G','balance-base-tax':'0%（免稅）','balance-experience':'42%','balance-dignity':'平民（經驗值 15pt）','balance-job':'自由業','balance-rank-count':'2 回','balance-point':'10','shop-shelf-maintenance':'456 G'})){
   assert.equal(rows[id],value);assert.ok(html.includes('id="'+id+'"'));
 }
 s.world.period.settledCount=0;renderBalanceProjection(s);assert.equal(rows['balance-prev-cost'],'尚未決算');
});
test('F17 absent, foreign or malformed projection does not calculate or invent ledger values',()=>{
 for(const balance of [undefined,{...fields,source:'other'},{...fields,shelfMaintenance:-1},{...fields,dignityName:42}]){
   const s={shop:{},balance};assert.equal(balanceView(s),null);renderBalanceProjection(s);
   assert.equal(rows['balance-job'],'—');assert.equal(rows['balance-prev-tax'],'—');assert.equal(rows['shop-shelf-maintenance'],'—');
 }
 assert.match(app,/renderBalanceProjection\(s\);/);
});
