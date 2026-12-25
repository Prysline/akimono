import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {URON_STREET_PROFILE as profile} from '../src/uron-street-profile.mjs';
import {parseDsl} from '../src/parse-dsl.mjs';
import {loadStandardStreetModel} from '../src/standard-street-model.mjs';
import {compileStreetItemLimits} from '../src/street-item-limits.mjs';
import {compileStandardStreetMarketBuyRegistry} from '../src/standard-street-market-buy-registry.mjs';
import {reviewOriginalWholesaleVoucher,runReviewedWholesaleVoucher} from '../src/original-r4-wholesale-voucher.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';

const at=p=>new URL('../../'+p,import.meta.url),read=p=>normalizeLocalSourceText(readFileSync(at(p),'utf8'));
const dir='modern/streets/uron/custom/',itemDsl=read(dir+'inc-item-data.cgi'),rebelDsl=read(dir+'inc-rebel-data.cgi');
const core=n=>read('modern/tests/original-perl/'+n);
const model=loadStandardStreetModel(itemDsl,rebelDsl,profile);
const items=[...parseDsl(itemDsl,'custom/inc-item-data.cgi').blocks,...parseDsl(rebelDsl,'custom/inc-rebel-data.cgi').blocks].filter(b=>b.kind==='ITEM');
const limits=compileStreetItemLimits({items,model});
const voucher=reviewOriginalWholesaleVoucher({itemDsl,buySource:core('buy-s.cgi'),helperSource:core('core-inc-item.cgi')},profile);
const registry=compileStandardStreetMarketBuyRegistry({itemDsl,rebelDsl,model,profile,
 compiled:{limits:limits.map(l=>({code:true,limit:l.limit,wslimit:l.wslimit}))},
 compilerSource:core('inc-makeitem.cgi'),buySource:core('buy-s.cgi'),wholeSource:core('whole.cgi'),itemSource:core('item.cgi'),
 globalBuyCallback:{key:voucher.key,source:voucher.source,minTotal:voucher.minTotal},includeReviewedShowcaseTool:true});
const original=request=>JSON.parse(execFileSync('perl',['original-uron-market-buy.pl'],
 {cwd:fileURLToPath(at('modern/tests/original-perl/')),input:JSON.stringify(request),encoding:'utf8',maxBuffer:1<<26}));
const shop=(...held)=>{const item=Array(83).fill(0);for(const id of held)item[id-1]=1;return {id:7,job:'',item};};

test('udon street limits, prices, delivery times and vouchers match the original Perl',()=>{
 const buyable=registry.entries.filter(e=>registry.getRule(e.itemId)),quotes=[],shops=[shop(),shop(79),shop(82),shop(79,82)];
 assert.ok(buyable.length>30,'buyable goods '+buyable.length);
 for(const e of buyable)for(const s of shops)for(const stock of [1,7,150,4000,90000])quotes.push({itemId:e.itemId,stock,num:3,shop:s});
 const vouchers=[[0,1,499999],[0,1,500000],[5,3,500000],[998,10,500000],[1000,1,900000]].map(([owned,num,price])=>({shopId:7,owned,num,price}));
 const perl=original({quotes,vouchers});
 assert.deepEqual(limits.map(({limit,wslimit})=>({limit,wslimit})),perl.limits);
 quotes.forEach((q,i)=>assert.deepEqual({...registry.quote({rule:registry.getRule(q.itemId),marketStock:q.stock,shop:q.shop})},perl.quotes[i],JSON.stringify([q.itemId,q.stock,i%20])));
 vouchers.forEach((v,i)=>{
  const s=shop();s.item[58]=v.owned;
  const total=v.num*v.price,receipt={action:'market-buy',shopId:7,itemId:2,purchasedCount:v.num,unitPrice:v.price,totalPaid:total};
  if(total<voucher.minTotal){assert.deepEqual(perl.vouchers[i],{owned:v.owned,log:[]});return;}
  const done=runReviewedWholesaleVoucher({review:voucher,key:voucher.key,phase:'global',shop:s,wholesale:[],receipt});
  assert.deepEqual({owned:done.shop.item[58],log:receipt.originalBuyLogCalls},perl.vouchers[i],'voucher '+i);
 });
});
test('goods the original market never offers cannot be bought',()=>{
 for(const e of registry.entries)if(limits[e.itemId-1].wslimit===0)assert.equal(registry.getRule(e.itemId),null,e.itemName);
 assert.deepEqual(registry.entries.filter(e=>e.reason&&limits[e.itemId-1].wslimit>0).map(e=>[e.itemId,e.reason]),[]);
});
