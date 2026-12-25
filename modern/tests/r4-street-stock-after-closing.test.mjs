import test from 'node:test';
import assert from 'node:assert/strict';
import {streetStockShops} from '../src/market-buy-core.mjs';
import {quoteCompiledWholesaleRule} from '../src/standard-street-market-buy-registry.mjs';
// LIMIT 1/1 for three shops, then two of them close before the next Turn.
const rule={classification:'common-static',basePrice:0,zeroPriceReviewed:true,wholesaleLimit:1,marketTimeSeconds:600,pricePolicy:{kind:'fixed'}};
test('a free good left over from closed shops keeps its market quote',()=>{
 assert.equal(quoteCompiledWholesaleRule(rule,3,null,streetStockShops({shops:[{id:100}]})).price,0);
 assert.throws(()=>quoteCompiledWholesaleRule(rule,51,null,streetStockShops({shops:[{id:100}]})),/zero-price/);
 // The local single-shop world cannot lose a shop: its bound stays exact.
 assert.throws(()=>quoteCompiledWholesaleRule(rule,2,null,streetStockShops({shops:[{id:1}]})),/zero-price/);
});
