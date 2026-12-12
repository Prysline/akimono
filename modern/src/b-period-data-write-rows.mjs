/** B86 original DataWrite row mutations AFTER SortDT. Not a sorter, codec,
 * writer, cap policy, clock, transaction or permission to persist.
 */
import {createHash} from 'node:crypto';
const pins={write:'203f33b37511e838800a45b84183af98fcf46e4c',detail:'9a83d26fb29edee4032958f1e6de837a250f3384',read:'e7a8add7b0291901e71fe797783b664dff1568a0'};
const reviews=new WeakSet(),fail=m=>{throw new RangeError('DataWrite row mutation: '+m)};
export function reviewDataWriteRows(sources){
  if(!sources||Object.keys(sources).length!==3)fail('exact source set required');
  for(const [k,sha] of Object.entries(pins)){
    const s=sources[k];
    if(typeof s!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);
  }
  const r=Object.freeze({committable:false});reviews.add(r);return r;
}
const safe=n=>Number.isSafeInteger(n);
function number(v,k){
  if(typeof v==='string'&&/^-?(0|[1-9]\d*)$/.test(v)&&v!=='-0')v=Number(v);
  if(!safe(v))fail('explicit integer '+k);
  return v;
}
/** The caller supplies the actual, already sorted active rows from a reviewed
 * source snapshot and trusted NOW_TIME/MAX_MONEY. No order is invented;
 * SortDT point and identity maps were calculated before these mutations.
 * Missing foundation must be explicit null (Perl undef); no unknown row.
 */
export function projectDataWriteRows({review,sortedRows,nowSeconds,maxMoney}={}){
  if(!reviews.has(review))fail('source review required');
  if(!safe(nowSeconds)||nowSeconds<0||!safe(maxMoney)||maxMoney<0||!Array.isArray(sortedRows))fail('explicit source time, cap and sorted rows required');
  const ids=new Set(),names=new Set();
  const rows=sortedRows.map(row=>{
    if(!row||Object.getPrototypeOf(row)!==Object.prototype||row.status!==1||!safe(row.id)||row.id<=0||typeof row.name!=='string'||!row.name||ids.has(row.id)||names.has(row.name)||!safe(row.point)||!Object.hasOwn(row,'foundation'))fail('unique active sorted source row required');
    ids.add(row.id);names.add(row.name);
    const money=number(row.money,'money');
    const foundation=row.foundation===null||row.foundation===''?0:number(row.foundation,'foundation');
    // DataWrite does not round or lower-bound money; only an upper cap.
    // Preserve the exact reviewed lexical spelling when not mutated.
    const capped=money>maxMoney,initialized=foundation===0;
    return Object.freeze({id:row.id,name:row.name,point:row.point,money:capped?maxMoney:row.money,foundation:initialized?nowSeconds:row.foundation,capped,initialized});
  });
  return Object.freeze({rows:Object.freeze(rows),committable:false,worldStateWritten:false,serializationComplete:false,sortRecomputed:false,identityMapsRecomputed:false});
}
