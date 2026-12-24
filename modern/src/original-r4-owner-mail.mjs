/** letter.cgi for a signed-in owner. The box is one file all streets share, so
 * nothing here belongs to a street's world or history. The rules are the
 * reviewed letter box; this adds the page, refusals and the zh_TW words. */
import {projectPostalView} from './original-r4-postal-views.mjs';
import {parseLetterBox,projectLetterBox,projectDwarfNotice} from './original-r4-letter-box.mjs';
export {reviewPostalViews as reviewOwnerMail} from './original-r4-postal-views.mjs';
export const MAIL_FILE='box';
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).sort().join()===keys;
const id=n=>Number.isSafeInteger(n)&&n>0,text=(s,n)=>typeof s==='string'&&s.length<=n;
const words={'（無題）':'（未命名）','(宅配便のお知らせ)':'(宅急便通知)','(不明)':'(不明)','宅配便到着のお知らせ':'宅急便通知到貨通知',
 'こちらドワーフ宅配便です。%1さんより，小包が届けられましたので，ご確認をお願いいたします。':'這是矮人宅急便。來自%1的包裹已送達，請查收。'};
const localize=(key,...args)=>words[key].replace('%1',()=>args[0]);
export function isMailCommand(c){
 return exact(c,'kind')&&c.kind==='inbox'||exact(c,'kind,msg,title,toId,toTown')&&c.kind==='send'&&/^[a-z0-9_]{1,80}$/.test(c.toTown)&&id(c.toId)&&text(c.title,200)&&text(c.msg,2000)||
  exact(c,'kind,mailbox,numbers')&&c.kind==='delete'&&['inbox','sent'].includes(c.mailbox)&&Array.isArray(c.numbers)&&c.numbers.length>0&&c.numbers.length<=1000&&c.numbers.every(id)&&new Set(c.numbers).size===c.numbers.length;
}
const bytesOf=box=>box.status==='present'?box.bytes:'';
const context=({review,box,street,actor,nowSeconds})=>({reviewed:review.transactionReview,letterBytes:bytesOf(box),street,actor,nowSeconds});
export function readOwnerMail({review,box,street,streets,actor,nowSeconds}){
 const page=view=>projectPostalView({review,view,letterBytes:bytesOf(box),nowSeconds,street,actor,directory:streets});
 const inbox=page('inbox'),sent=page('sent');
 const rows=v=>v.rows.map(r=>({no:r.no,unread:r.unread,timeLabel:r.timeLabel,peer:{street:r.peer.street,id:r.peer.id,name:words[r.peer.name]??r.peer.name,streetLabel:r.peer.townLabel},title:r.title,msg:r.msg}));
 return {ok:true,code:'OWNER_MAIL',shopId:actor.id,capacity:sent.capacity,remaining:sent.remaining,unread:inbox.unread,inbox:rows(inbox),sent:rows(sent),
  streets:streets.map(t=>({code:t.code,label:t.label,shops:t.shops.map(s=>({...s}))}))};
}
/** null when letter.cgi accepts it, otherwise a reason the page can explain. */
export function refuseOwnerMail({command:c,...input}){
 const rows=parseLetterBox(bytesOf(input.box)).filter(r=>input.nowSeconds-r.time<=172800),{street,actor}=input;
 const outgoing=rows.filter(r=>r.fromt===street&&r.fromid===actor.id);
 if(c.kind==='send'){
  const said=c.msg.replace(/["',]/g,' ').replace(/[\x00-\x1f]/g,''),titled=c.title.replace(/[\x00-\x1f]/g,'');
  if(outgoing.length>=5)return 'capacity';
  if(!input.streets.some(t=>t.code===c.toTown&&t.shops.some(s=>s.id===c.toId)))return 'recipient';
  if(!said||said==='0')return 'empty';
  return [...titled].length>40||[...said].length>400?'length':null;
 }
 if(c.kind==='delete'){
  const own=c.mailbox==='sent'?outgoing:rows.filter(r=>r.tot===street&&r.toid===actor.id);
  return c.numbers.every(n=>own.some(r=>r.no===n))?null:'gone';
 }
 return null;
}
/** The next box text, or null when reading changed nothing. */
export function projectOwnerMail({command,...input}){
 const c=command.kind==='inbox'?{kind:'read'}:command;
 const r=projectLetterBox({...context(input),command:c,directory:Object.fromEntries(input.streets.map(t=>[t.code,t.shops.map(s=>s.id)])),localize});
 return {bytes:r.writeRequired?r.letterBytes:null,count:c.kind==='delete'?c.numbers.length:c.kind==='send'?1:r.visible.length};
}
/** The letter dwarf.cgi leaves for the receiver of a new parcel. */
export const projectParcelNotice=({toId,...input})=>projectDwarfNotice({...context(input),toId,localize}).letterBytes;
