/** Trusted street board presentation dates, reusing the existing frozen
 * exchange view formatter. No second clock, formatter, HTML or publication.
 * Only date labels from the legacy source projector cross this bridge.
 */
import {reviewStreetBoardMessageDisplay,describeStreetBoardMessageDisplay} from './b-street-board-message-display.mjs';
import {reviewExchangeViews,projectStreetBoardView} from './original-r4-exchange-views.mjs';
const reviews=new WeakMap();
const fail=m=>{throw new RangeError('Street board date display: '+m)};
export function reviewStreetBoardDateDisplay(sources){
 const {wis,page,time,...board}=sources??{};
 const token=Object.freeze({committable:false});
 reviews.set(token,{display:reviewStreetBoardMessageDisplay(board),
  exchange:reviewExchangeViews({board,wis,page,time,list:board.list,all:board.all})});
 return token;
}
export function describeStreetBoardDateDisplay(input={}){
 const r=reviews.get(input.review);if(!r)fail('source review required');
 const view=describeStreetBoardMessageDisplay({...input,review:r.display});
 if(!view.ok)return view;
 const shop=input.world.shops.find(s=>s.id===view.shopId);
 // B98 has already validated this exact committed owner and observation.
 // The original date config is fixed JST +9h, NOT browser/host local time.
 // The unused form of the legacy projector is never exposed or authorized.
 const selection=view.view==='list'?{mode:'list'}:view.view==='thread'?{mode:'allread',no:view.rootNo}:
  {mode:'msgview',no:view.article.number,oya:view.rootNo};
 const source=projectStreetBoardView({review:r.exchange,actor:{id:shop.id,shopname:shop.shopname},
  townTitle:'',boardBytes:input.board.file.status==='absent'?'':input.board.file.bytes,
  nowSeconds:input.observedAtSeconds,tzSeconds:32400,page:view.page,...selection});
 const attach=(rows,labels)=>{
  if(rows.length!==labels.length||rows.some((x,i)=>x.number!==labels[i].no||x.rootNo!==labels[i].rootNo||
    typeof labels[i].timeLabel!=='string'))fail('source presentation selection mismatch');
  return rows.map((x,i)=>({...x,timeLabel:labels[i].timeLabel}));
 };
 if(view.view==='list')return {...view,rows:attach(view.rows,source.rows)};
 // Original allread/Msgview display date in full article, not their
 // related/anchor index (which prints the original $dat placeholder).
 if(view.view==='thread')return {...view,rows:attach(view.rows,source.articles)};
 return {...view,article:attach([view.article],source.articles)[0]};
}
