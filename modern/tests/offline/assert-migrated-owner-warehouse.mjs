import assert from 'node:assert/strict';

// A52 owner DTO intentionally adds source-labelled fields and separates storage
// and retail order. Compare every historic row field by stable item identity,
// not a partial balance check. The caller still compares the entire migrated
// save envelope (except the newly authenticated MAC) and original disk bytes.
export function assertMigratedOwnerWarehouse(after,before,shopId){
 assert.equal(after.source,'r4-frozen-owner-warehouse.v1');
 assert.equal(after.shopId,shopId);
 assert.equal(after.mobile,false);
 assert.equal(after.tp,0);
 assert.equal(after.blocked,before.blocked);
 assert.deepEqual(after.types,before.types);
 assert.deepEqual(after.rows,[...after.storageRows,...after.retailRows]);
 assert.ok(after.storageRows.every(r=>r.storage));
 assert.ok(after.retailRows.every(r=>!r.storage));
 const byId=(a,b)=>a.itemId-b.itemId;
 function compareRows(actual,expected){
  assert.equal(actual.length,expected.length);
  assert.equal(new Set(actual.map(r=>r.itemId)).size,actual.length);
  const projected=actual.map(r=>{
   const prior=expected.find(p=>p.itemId===r.itemId);
   assert.ok(prior,'unexpected item '+r.itemId);
   assert.ok(typeof r.name==='string'&&r.name.length>0);
   return Object.fromEntries(Object.keys(prior).map(k=>[k,r[k]]));
  });
  assert.deepEqual(projected.sort(byId),[...expected].sort(byId));
 }
 assert.equal(after.marketItems.length,79);
 compareRows(after.marketItems,before.marketItems);
 compareRows(after.rows,before.rows);
 // The historical survey array represented the displayed positive-stock
 // subset of marketItems. A52 exposes this via the source market survey,
 // not as a second owner-private survey field.
 compareRows(after.marketItems.filter(r=>r.displayedStock>0),before.survey);
}
