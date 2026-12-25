/** Sanitized private representation of original login's user.cgi index.
 * Rows intentionally need NOT equal current WorldState: the original login
 * prunes inactive names and replaces the current owner's row only at login.
 * No password, verifier, cookie, raw legacy file, or public projection.
 * Bounded representation is a modern safety adaptation, not a game rule. */
const fail=()=>{throw new RangeError('R4 owner directory: invalid private index')};
const keys=['ownerName','shopName','shopId','ip','userAgent'];
const str=(s,max,empty=false)=>typeof s==='string'&&s.length<=max&&(empty||s.length>0)&&!/[\t\r\n\0]/.test(s);
export function validateOwnerDirectory(records){
 if(!Array.isArray(records)||records.length>50)fail();
 const names=new Set();
 const rows=records.map(row=>{
   if(!row||Object.getPrototypeOf(row)!==Object.prototype||
      Reflect.ownKeys(row).length!==keys.length||!keys.every(k=>{
        const d=Object.getOwnPropertyDescriptor(row,k);return d&&Object.hasOwn(d,'value')&&d.enumerable;
      })||!str(row.ownerName,100)||!str(row.shopName,100)||
      !Number.isSafeInteger(row.shopId)||row.shopId<1||
      !str(row.ip,256)||!str(row.userAgent,2048,true)||names.has(row.ownerName))fail();
   names.add(row.ownerName);
   return Object.freeze(Object.fromEntries(keys.map(k=>[k,row[k]])));
 });
 return Object.freeze(rows); // preserve source row order and stale entries
}
