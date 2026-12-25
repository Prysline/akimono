/** Stock and wholesale limits of every ITEM of one street, compiled from its
 * literal PRICE and LIMIT rows in source order. Fails closed when a street
 * repeats either row or uses a syntax that has not been reviewed.
 */
import {compileOrderedItemLimit,compileLiteralItemLimit} from './item-limit-model.mjs';
const fail=s=>{throw new RangeError('street item limits: '+s);};
const first=(block,k)=>block.fields[k]?.[0]?.value;
export function compileStreetItemLimits({items,model}){
  if(!Array.isArray(items)||!Array.isArray(model?.items)||items.length!==model.items.length)fail('ITEM blocks and model');
  const limits=items.map(block=>{
    const id=Number(first(block,'no'));
    if(!Number.isSafeInteger(id)||id<1)fail('ITEM id');
    const priceRows=block.fields.price??[],limitRows=block.fields.limit??[];
    if(priceRows.length!==1||limitRows.length!==1)
      fail('unreviewed repeated PRICE/LIMIT at '+id);
    const modelItem=model.items.find(x=>x.id===id);
    if(!modelItem||modelItem.code!==first(block,'code'))
      fail('mismatched ITEM model '+id);
    if(!/^\d+$/.test(priceRows[0].value)||
       !/^\d+(?:\/\d+(?:\.\d+)?)?$/.test(limitRows[0].value)||
       limitRows[0].line<priceRows[0].line)
      fail('unreviewed PRICE/LIMIT syntax or order at '+id);
    // Frozen GetBuffer only installs a PRICE-based default when PRICE>0.
    const price=Number(priceRows[0].value);
    const compiled=price===0
      ? compileLiteralItemLimit(limitRows[0].value)
      : compileOrderedItemLimit({
          price,priceLine:priceRows[0].line,
          limitRaw:limitRows[0].value,limitLine:limitRows[0].line,
        });
    return {id,code:modelItem.code,limit:compiled.limit,wslimit:compiled.wslimit};
  });
  limits.sort((a,b)=>a.id-b.id);
  if(limits.some((x,i)=>x.id!==i+1))fail('noncontiguous item limits');
  return limits;
}
