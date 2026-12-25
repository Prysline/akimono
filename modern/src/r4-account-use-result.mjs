/** F69: read-only presentation of the exact committed USE successor.
 * Never called with a later read() snapshot or on a failed transaction. */
import {STANDARD_STREET_PROFILE,streetProfileOf} from './platform/street-rule-profiles.mjs';
import {reviewOriginalUseResult,describeOriginalUseResult} from './original-r4-use-result.mjs';
import {parseDsl} from './parse-dsl.mjs';

export function createAccountUseResultPresenter(sources){
 const reviewed=reviewOriginalUseResult(sources);
 // The original compiler clears the message on each USE; unlike scale,
 // ngmsg does not carry. The reviewed D stable 13/63/79 and candidate 78 rules have none.
 // Do not invent a missing message for an unrelated future USE.
 const blocks=parseDsl(sources.itemDsl,'custom/inc-item-data.cgi').blocks;
 const absent=new Set(),standard=streetProfileOf({itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb'},sources)===STANDARD_STREET_PROFILE;
 for(const item of blocks.filter(b=>b.kind==='ITEM')){
  const id=Number(item.fields.no?.at(-1)?.value);
  if(!standard||![13,63,78,79].includes(id))continue;
  for(const [useId,use] of blocks.filter(b=>b.kind==='USE'&&b.ownerItemLine===item.startLine).entries()){
   if(use.fields.ngmsg?.length)throw new RangeError('stable USE message boundary changed');
   absent.add(id+':'+useId);
  }
 }
 // Another street has no such uses: its receipts always carry the message.
 if(standard&&absent.size!==29)throw new RangeError('stable USE source scope changed');
 return result=>{
  const receipt=result.details,world=result.world;
  if(result.ok!==true||result.code!=='COMMITTED'||!Number.isSafeInteger(world?.revision)||receipt?.action!=='use-item')
   throw new RangeError('committed USE required');
  const shop=world.shops.find(s=>s.id===receipt.shopId&&s.status===1);
  // This copy is a presentation input, not a replacement receipt or replay record.
  const input=Object.hasOwn(receipt,'originalResultNg')?receipt:
   absent.has(receipt.itemId+':'+receipt.useId)?{...receipt,originalResultNg:null}:receipt;
  const view=describeOriginalUseResult({reviewed,receipt:input,shop});
  if(!view.performed||view.shopId!==receipt.shopId)throw new RangeError('committed USE owner mismatch');
  return {...view,revision:world.revision};
 };
}

// A projection error occurs AFTER durable publication. Keep COMMITTED and
// the original receipt; never convert presentation failure into a denial.
export function attachCommittedUseResult(details,result,presenter){
 try{return {...details,useResultStatus:'available',useResult:presenter(result)};}
 catch{return {...details,useResultStatus:'unavailable'};}
}
