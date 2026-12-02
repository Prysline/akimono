/** Frozen plug/page.cgi GetPage and GetPageControl range. */
export function sourcePage(count,pageRows,page=0){
 if(![count,pageRows,page].every(Number.isSafeInteger)||count<0)throw new RangeError('source page inputs');
 const size=Math.max(1,pageRows),pageMax=Math.max(0,Math.trunc((count-1)/size));
 page=Math.max(0,Math.min(pageMax,page));
 const start=page*size,end=Math.min(count-1,start+size-1);
 return {page,pageMax,start,end,pagePrev:page>0?page-1:-1,pageNext:(page+1)*size<count?page+1:0};
}
export function sourcePageNumbers(page,pageMax){
 if(!Number.isSafeInteger(page)||!Number.isSafeInteger(pageMax)||page<0||page>pageMax)throw new RangeError('source page range');
 const range=3;let start=Math.max(0,page-range),end=Math.min(pageMax,page+range);
 if(end-start<range*2){
  if(end===pageMax)start=end-range*2;
  start=Math.max(0,start);
  if(start===0)end=start+range*2;
  end=Math.min(pageMax,end);
 }
 return Array.from({length:end-start+1},(_,i)=>start+i);
}
// ReadLog uses Perl /\Q$keyword\E/oi on UTF-8 rows. Full Unicode folding
// can expand one character (ß -> ss); a match must not cut that expansion.
// Stable full-fold exceptions from Perl Unicode 15.0, plus per-codepoint
// lowercase for ordinary mappings. Newly added Unicode mappings can vary
// with the JS/Perl runtime versions; no locale or normalization is applied.
const foldOverrides=new Map(`b5:3bc df:73,73 149:2bc,6e 17f:73 1f0:6a,30c 345:3b9 390:3b9,308,301 3b0:3c5,308,301 3c2:3c3 3d0:3b2 3d1:3b8 3d5:3c6 3d6:3c0 3f0:3ba 3f1:3c1 3f5:3b5 587:565,582
1c80:432 1c81:434 1c82:43e 1c83:441 1c84:442 1c85:442 1c86:44a 1c87:463 1c88:a64b 1e96:68,331 1e97:74,308 1e98:77,30a 1e99:79,30a 1e9a:61,2be 1e9b:1e61 1e9e:73,73 1f50:3c5,313 1f52:3c5,313,300 1f54:3c5,313,301 1f56:3c5,313,342
1fb2:1f70,3b9 1fb3:3b1,3b9 1fb4:3ac,3b9 1fb6:3b1,342 1fb7:3b1,342,3b9 1fbc:3b1,3b9 1fbe:3b9 1fc2:1f74,3b9 1fc3:3b7,3b9 1fc4:3ae,3b9 1fc6:3b7,342 1fc7:3b7,342,3b9 1fcc:3b7,3b9 1fd2:3b9,308,300 1fd3:3b9,308,301 1fd6:3b9,342 1fd7:3b9,308,342 1fe2:3c5,308,300 1fe3:3c5,308,301 1fe4:3c1,313 1fe6:3c5,342 1fe7:3c5,308,342 1ff2:1f7c,3b9 1ff3:3c9,3b9 1ff4:3ce,3b9 1ff6:3c9,342 1ff7:3c9,342,3b9 1ffc:3c9,3b9
fb00:66,66 fb01:66,69 fb02:66,6c fb03:66,66,69 fb04:66,66,6c fb05:73,74 fb06:73,74 fb13:574,576 fb14:574,565 fb15:574,56b fb16:57e,576 fb17:574,56d`.split(/\s+/).map(entry=>{
 const [from,to]=entry.split(':');return [parseInt(from,16),String.fromCodePoint(...to.split(',').map(x=>parseInt(x,16)))];
}));
function foldChar(c){
 const n=c.codePointAt(0);
 // Cherokee folds to uppercase. Greek iota-subscript folds expand.
 if(n>=0x13a0&&n<=0x13f5)return c;
 if(n>=0x13f8&&n<=0x13fd)return String.fromCodePoint(n-8);
 if(n>=0xab70&&n<=0xabbf)return String.fromCodePoint(n-0xab70+0x13a0);
 if(n>=0x1f80&&n<=0x1faf)return String.fromCodePoint([0x1f00,0x1f20,0x1f60][Math.floor((n-0x1f80)/16)]+(n&7),0x3b9);
 return foldOverrides.get(n)??c.toLowerCase();
}
function foldKeyword(s){return Array.from(s,foldChar).join('');}
function includesFolded(wire,needle){
 if(!needle)return true;
 // Fast path for ordinary ASCII rows. Non-ASCII rows preserve original
 // code-point boundaries at both ends of an expanded casefold match.
 if(/^[\x00-\x7f]*$/.test(wire))return wire.toLowerCase().includes(needle);
 let folded='';const boundaries=new Set([0]);
 for(const c of wire){folded+=foldChar(c);boundaries.add(folded.length);}
 for(let i=folded.indexOf(needle);i!==-1;i=folded.indexOf(needle,i+1)){
  if(boundaries.has(i)&&boundaries.has(i+needle.length))return true;
 }
 return false;
}
/** Browser-safe literal ReadLog filters and frozen GetPage arithmetic.
 * Receives only already authorized local rows; not an authentication API. */
export function queryOriginalNews(source,{mode=0,keyword='',target='',page=0}={}){
 if(!Array.isArray(source?.rows)||![0,1,2,3].includes(mode)||typeof keyword!=='string'||typeof target!=='string'||!Number.isSafeInteger(page)||!Number.isSafeInteger(source.pageRows)||source.pageRows<1)throw new RangeError('source news query');
 // Perl false strings are empty and exactly '0'.
 const needle=keyword==='0'?'':foldKeyword(keyword);
 if(target==='0')target='';
 const found=source.rows.filter(row=>(!mode||row.mode===mode)&&includesFolded(row.wire,needle)&&(!target||row.wire.includes(target)));
 // ReadLog returns one synthetic no-information display row when empty;
 // the view uses a placeholder instead of storing a fabricated log.
 const p=sourcePage(Math.max(1,found.length),source.pageRows,page);
 return {page:p.page,pageMax:p.pageMax,pagePrev:p.pagePrev,pageNext:p.pageNext,total:found.length,rows:found.slice(p.start,p.end+1)};
}
