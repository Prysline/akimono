/** Moves the arena account of one street from the shared files into its world.
 * The rows leave the live file for a marked copy first, naming the world
 * revision they are for. After a stop in between, that revision tells whether
 * the settlement was saved: the copy is then dropped, or put back. */
import {isDeepStrictEqual as same} from 'node:util';
const text=f=>f.status==='present'?f.bytes:'';
const ROW=/^([1-9]\d*)\t(-?(?:0|[1-9]\d*))$/;
export function readArenaPayments(bytes){
 const due=new Map();
 for(const line of bytes.split('\n').slice(0,-1)){
  const m=ROW.exec(line),id=Number(m?.[1]),sum=(due.get(id)??0)+Number(m?.[2]);
  if(!m||!Number.isSafeInteger(id)||!Number.isSafeInteger(sum))throw new RangeError('arena payment row');
  due.set(id,sum);
 }
 if(bytes!==''&&!bytes.endsWith('\n'))throw new RangeError('arena payment row');
 return due;
}
export function createArenaPayoutTransfer({port}){
 const live='drapay-'+port.streetCode,taken='drtake-'+port.streetCode;
 const restore=(rows,mtime)=>port.replace({[live]:{bytes:rows+text(port.read(live)),mtime},[taken]:null});
 return Object.freeze({live,
  /** Settles what an interrupted settlement left. Call before other commits. */
  resolve(revision){
   const f=port.read(taken);if(f.status!=='present')return;
   const mark=JSON.parse(f.bytes);
   if(!same(Object.keys(mark).sort(),['revision','rows'])||!Number.isSafeInteger(mark.revision)||mark.revision>revision||typeof mark.rows!=='string')throw new RangeError('arena payment mark');
   if(revision>mark.revision)port.replace({[taken]:null});else restore(mark.rows,f.mtime);
  },
  /** Runs commit(payments) with the rows of these shops; ids of closed shops
   * are read and dropped, as in the original. */
  settle({revision,shopIds,commit}){
   const f=port.read(live),rows=text(f);if(rows==='')return commit(null);
   const due=readArenaPayments(rows),payments=shopIds.filter(id=>due.has(id)).map(id=>[id,due.get(id)]);
   port.replace({[live]:null,[taken]:{bytes:JSON.stringify({revision,rows}),mtime:f.mtime}});
   const result=commit(payments.length?payments:null);
   if(result.ok)port.replace({[taken]:null});else restore(rows,f.mtime);
   return result;
  }
 });
}
