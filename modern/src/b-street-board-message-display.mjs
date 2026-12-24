/** Original allread/Msgview auto_link on stored escaped bulletin message.
 * No HTML, DOM, network, navigation side effect or new authority.
 * F renders text nodes and explicitly permitted HTTP(S) href only.
 */
import {reviewStreetBoardViews,describeStreetBoardView} from './b-street-board-views.mjs';
import {listStreetBoardPosts} from './original-r4-bulletin-boards.mjs';
const reviews=new WeakMap();
const fail=m=>{throw new RangeError('Street board message display: '+m)};
export function reviewStreetBoardMessageDisplay(sources){
 const token=Object.freeze({committable:false});
 reviews.set(token,reviewStreetBoardViews(sources));return token;
}
const decode=s=>s.replace(/<br>/g,'\n').replace(/&(amp|gt|lt|quot);/g,(_,v)=>({amp:'&',gt:'>',lt:'<',quot:'"'}[v]));
// Perl Unicode \w = Alphabetic, Mark, Decimal_Number, Connector_Punctuation,
// Join_Control. Match stored bytes before decoding entities, and consume
// the preceding character exactly as the original global substitution.
const sourcePattern=()=>/([^=^"]|^)(https?:\/\/[\p{Alphabetic}\p{Mark}\p{Decimal_Number}\p{Connector_Punctuation}\p{Join_Control}.~\-/?&=;#:%+@]+)/gu;
function safeHref(text){
 try{
  const u=new URL(text);
  // Invalid/credential-bearing source matches retain their visible label.
  // Never convert them to navigable links or infer a different destination.
  if(!['http:','https:'].includes(u.protocol)||!u.hostname||u.username||u.password)return null;
  return u.href;
 }catch{return null}
}
function parts(stored){
 const out=[];let end=0;
 const text=s=>{if(s)out.push({kind:'text',text:decode(s)})};
 for(const m of stored.matchAll(sourcePattern())){
  const start=m.index+m[1].length,stop=start+m[2].length;
  text(stored.slice(end,start));
  const label=decode(m[2]);out.push({kind:'source-link',text:label,href:safeHref(label),target:'_blank',rel:'noopener noreferrer'});
  end=stop;
 }
 text(stored.slice(end));return out;
}
export function describeStreetBoardMessageDisplay(input={}){
 const review=reviews.get(input.review);
 if(!review)fail('source review required');
 const view=describeStreetBoardView({...input,review});
 if(!view.ok||view.view==='list')return view;
 const raw=listStreetBoardPosts(input.board.file.status==='absent'?'':input.board.file.bytes);
 const byNo=new Map(raw.map(r=>[r.no,r]));
 const decorate=row=>{
  const r=byNo.get(row.number);if(!r)fail('article unavailable');
  const messageParts=parts(r.message);
  if(messageParts.map(p=>p.text).join('')!==row.messageText)fail('message text mismatch');
  return {...row,messageParts};
 };
 if(view.view==='detail')return {...view,article:decorate(view.article)};
 return {...view,rows:view.rows.map(decorate)};
}
