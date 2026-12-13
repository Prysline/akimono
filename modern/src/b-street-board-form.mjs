/** Frozen normal street bulletin msg_form projection. Private server context.
 * New form needs authenticated DT, not treelog. Reply uses the B95 detail
 * read with trusted board observation. No submission, raw HTML, IO or authority.
 */
import {reviewStreetBoardViews,describeStreetBoardView} from './b-street-board-views.mjs';
const reviews=new WeakMap();
const fail=m=>{throw new RangeError('Street board form: '+m)};
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const pos=n=>nat(n)&&n>0;
const id=n=>nat(n)&&n>=100;
const nonempty=s=>typeof s==='string'&&s.length>0;
const labels=Object.freeze(['(選択)','連絡','質問','回答','参考','依頼','意見','感想','取引','解決','その他']);
export function reviewStreetBoardForm(sources){
 const token=Object.freeze({committable:false});
 reviews.set(token,reviewStreetBoardViews(sources));
 return token;
}
export function describeStreetBoardForm(input={}){
 const reviewed=reviews.get(input.review);
 if(!reviewed)fail('source review required');
 const {body,world,actor,townTitle}=input;
 const keys=['expectedRevision','page','kind'];
 if(!plain(body)||!nat(body.expectedRevision)||!nat(body.page)||!nat(body.page+10))fail('exact form selection');
 if(body.kind==='new'){if(!exact(body,keys))fail('exact new form selection')}
 else if(body.kind==='reply'){
  if(!exact(body,[...keys,'rootNo','parentNo'])||!pos(body.rootNo)||!pos(body.parentNo))fail('exact reply form selection');
 }else fail('unknown form selection');
 // This checks the private D-supplied committed owner context, not credentials,
 // actor issuance, a clock, or authorization for a write.
 if(world?.schema!=='akimono.memory-world.v2'||!nat(world.revision)||world.revision!==body.expectedRevision||
    !nat(world.nowSeconds)||!nonempty(world.worldId)||!nonempty(world.streetId)||!Array.isArray(world.shops)||
    world.shops.some(s=>!plain(s)||!id(s.id)||!nat(s.status))||
    new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('full current committed street');
 if(!actor||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.revision!==world.revision||
    !id(actor.shopId)||!nonempty(actor.ownerName))fail('trusted owner scope');
 const shop=world.shops.find(s=>s.id===actor.shopId&&s.status===1&&s.name===actor.ownerName);
 if(!shop||typeof shop.shopname!=='string'||!nonempty(townTitle))fail('current active owner and town');
 let subjectText='',selection={kind:body.kind,page:body.page};
 if(body.kind==='reply'){
  const view=describeStreetBoardView({review:reviewed,world,actor,commonScope:input.commonScope,
   board:input.board,observedAtSeconds:input.observedAtSeconds,
   body:{expectedRevision:body.expectedRevision,page:body.page,view:'detail',rootNo:body.rootNo,number:body.parentNo}});
  if(!view.ok)return view;
  subjectText=view.replyDraft.subjectText;
  selection={...selection,parentNo:view.replyDraft.parentNo,rootNo:view.replyDraft.rootNo};
 }
 return {ok:true,code:'STREET_BOARD_FORM',revision:world.revision,shopId:shop.id,
  selection,author:{shopName:shop.shopname,town:townTitle},
  fields:{subject:{value:subjectText,size:38},message:{value:'',rows:10,cols:62,wrap:'soft'},
   category:{value:0,options:labels.map((sourceLabel,value)=>({value,sourceLabel}))}},
  guideSourceText:body.kind==='new'?['題名は，内容が分かるようにお願いします。','質問するときには先に図書館で調べましょう。']:[],
  headingSourceText:body.kind==='reply'?'返信フォーム':null,
  submitSourceText:'記事を投稿する',submissionAvailable:false};
}
