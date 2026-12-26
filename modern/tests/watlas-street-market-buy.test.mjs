import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {WATLAS_STREET_PROFILE as profile} from '../src/watlas-street-profile.mjs';
import {parseDsl} from '../src/parse-dsl.mjs';
import {loadStandardStreetModel} from '../src/standard-street-model.mjs';
import {compileStreetItemLimits} from '../src/street-item-limits.mjs';
import {compileStandardStreetMarketBuyRegistry} from '../src/standard-street-market-buy-registry.mjs';
import {reviewOriginalWholesaleVoucher,drawWholesaleVoucher} from '../src/original-r4-wholesale-voucher.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';

const at=p=>new URL('../../'+p,import.meta.url),read=p=>normalizeLocalSourceText(readFileSync(at(p),'utf8'));
const dir='modern/streets/watlas/custom/',itemDsl=read(dir+'inc-item-data.cgi'),rebelDsl=read(dir+'inc-rebel-data.cgi');
const core=n=>read('modern/tests/original-perl/'+n);
const model=loadStandardStreetModel(itemDsl,rebelDsl,profile);
const items=[...parseDsl(itemDsl,'custom/inc-item-data.cgi').blocks,...parseDsl(rebelDsl,'custom/inc-rebel-data.cgi').blocks].filter(b=>b.kind==='ITEM');
const limits=compileStreetItemLimits({items,model});
const voucher=reviewOriginalWholesaleVoucher({itemDsl,buySource:core('buy-s.cgi'),helperSource:core('core-inc-item.cgi')},profile);
const registry=compileStandardStreetMarketBuyRegistry({itemDsl,rebelDsl,model,profile,
 compiled:{limits:limits.map(l=>({code:true,limit:l.limit,wslimit:l.wslimit}))},
 compilerSource:core('inc-makeitem.cgi'),buySource:core('buy-s.cgi'),wholeSource:core('whole.cgi'),itemSource:core('item.cgi'),
 globalBuyCallback:{key:voucher.key,source:voucher.source,minTotal:voucher.minTotal},includeReviewedShowcaseTool:true});
const original=request=>JSON.parse(execFileSync('perl',['original-watlas-market-buy.pl'],
 {cwd:fileURLToPath(at('modern/tests/original-perl/')),input:JSON.stringify(request),encoding:'utf8',maxBuffer:1<<26}));
const shop=(...held)=>{const item=Array(88).fill(0);return {id:7,job:held[0]??'',item};};

test('sea street limits, prices, delivery times and vouchers match the original Perl',()=>{
 const buyable=registry.entries.filter(e=>registry.getRule(e.itemId)),quotes=[],shops=[shop(),shop('explore'),shop('trader')];
 assert.ok(buyable.length>10,'buyable goods '+buyable.length);
 for(const e of buyable)for(const s of shops)for(const stock of e.zeroPriceReviewed?[1]:[1,7,150,4000,90000])quotes.push({itemId:e.itemId,stock,num:3,shop:s});
 const vouchers=[[0,11,990001],[0,11,990000],[0,10,999999],[9,500,999999],[10,11,999999],[3,200,0]].map(([owned,num,draw])=>({shopId:7,owned,num,draw,price:1}));
 const perl=original({quotes,vouchers});
 assert.deepEqual(limits.map(({limit,wslimit})=>({limit,wslimit})),perl.limits);
 quotes.forEach((q,i)=>assert.deepEqual({...registry.quote({rule:registry.getRule(q.itemId),marketStock:q.stock,shop:q.shop})},perl.quotes[i],JSON.stringify([q.itemId,q.stock,i%15])));
 vouchers.forEach((v,i)=>{
  const {granted,calls}=drawWholesaleVoucher({review:voucher,...v});
  assert.deepEqual({owned:v.owned+granted,log:calls},perl.vouchers[i],'voucher '+i);
 });
});
// Fleets, reports and maps have no price and are used up by the market, never
// refilled, so the original market never holds any. They stay refused here.
test('goods the original market never offers cannot be bought',()=>{
 for(const e of registry.entries)if(limits[e.itemId-1].wslimit===0)assert.equal(registry.getRule(e.itemId),null,e.itemName);
 assert.deepEqual(registry.entries.filter(e=>e.reason&&limits[e.itemId-1].wslimit>0).map(e=>e.itemId).sort((a,b)=>a-b),Array.from({length:50},(_,i)=>i+1).filter(id=>id>=26&&id!==38));
});
