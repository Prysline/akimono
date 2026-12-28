/** Read-only custom/library.cgi with reviewed corrections: no Perl execution, world or save authority. */
import {createHash} from 'node:crypto';
// Each street has a guide of its own; the source name tells them apart.
const books={'b2f6bd867fb87fd3bd7153b0fdb173de97726e76':'frozen-standard-library.v1','846aedcdd29d905eaee4bd51d3e0b78493605abc':'frozen-uron-library.v1','4a6f87b41051dfab3e2ce9b247527e084ff93630':'frozen-watlas-library.v1'};
const CHAPTERS={'frozen-watlas-library.v1':12},FILES={'uron-street':'modern/streets/uron/custom/library.cgi','watlas-street':'modern/streets/watlas/custom/library.cgi'};
/** Path of a street's guide from the repository root. */
export const libraryFileOf=ruleModuleId=>FILES[ruleModuleId]??'custom/library.cgi';
// Sentences of the frozen guides that are untrue in this version. The files stay
// as they are; only what players read is corrected. Each must match the stated
// number of times, so a changed guide cannot silently lose a correction.
const oneShop=['任何人都不應該擁有一家以上的商店。','任何人在同一條街都不應該擁有一家以上的商店。\n不同的街可以各開一家。',1];
const openingMoney=['一開始會有10萬的初始金','一開始會有20萬的初始金',1];
const CORRECTIONS={
  'frozen-standard-library.v1':[oneShop],
  'frozen-uron-library.v1':[oneShop,openingMoney],
  'frozen-watlas-library.v1':[oneShop,openingMoney,['可以先買小麥粉或蕎麥粉來囤貨','可以先買麵包或蘭姆酒來囤貨',1],['【施設】的[港口]','【施設】的[碼頭]',4]],
};
function correct(name,source){
  for(const [from,to,times] of CORRECTIONS[name]){
    const pieces=source.split(from);
    if(pieces.length!==times+1)throw new RangeError('original library correction mismatch');
    source=pieces.join(to);
  }
  return source;
}
const reviews=new WeakSet();
export function reviewOriginalLibrary(source){
  const name=typeof source==='string'?books[createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex')]:undefined;
  if(!name)
    throw new RangeError('original library source drift');
  const chapters=[...correct(name,source).matchAll(/^\$TITLE\[(\d+)\]="([^"\n]*)";\n\$CONTENT\[(\d+)\]=<<'HTML';\n([\s\S]*?)^HTML$/gm)].map((m,i)=>{
    if(Number(m[1])!==i||m[1]!==m[3]||!m[2]||!m[4])throw new RangeError('original library chapter order');
    // Only source SPAN headings are markup; everything else is literal text.
    const body=m[4],parts=body.split(/(<SPAN>[\s\S]*?<\/SPAN>)/).filter(Boolean).map(value=>{
      const heading=value.startsWith('<SPAN>');
      const text=heading?value.slice(6,-7):value;
      if(/[<>]/.test(text))throw new RangeError('original library unsupported markup');
      return Object.freeze({heading,text});
    });
    return Object.freeze({id:i,title:m[2],parts:Object.freeze(parts)});
  });
  if(chapters.length!==(CHAPTERS[name]??8))throw new RangeError('original library chapter count');
  const reviewed=Object.freeze({source:name,chapters:Object.freeze(chapters)});reviews.add(reviewed);return reviewed;
}
export function describeOriginalLibrary(reviewed,id=null){
  if(!reviews.has(reviewed))throw new RangeError('original library review required');
  const {source}=reviewed;
  if(id===null)return {source,chapters:reviewed.chapters.map(({id,title})=>({id,title}))};
  if(!Number.isSafeInteger(id)||id<0||id>=reviewed.chapters.length)throw new RangeError('original library chapter unavailable');
  return {source,chapter:reviewed.chapters[id]};
}
