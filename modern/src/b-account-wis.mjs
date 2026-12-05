/** Account WIS source effect for the single D owner/publication authority.
 * WIS is street-local subdata, not a new common chat store or play.cgi write.
 * Trusted committed play order, authenticated actor and file evidence are
 * supplied by D. This module performs no IO, auth, CAS, clock or retry. */
import {reviewWis,projectWisSend,projectWisRead} from './original-r4-wis.mjs';
const reviews=new WeakMap();
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const id=n=>nat(n)&&n>=100;
const str=x=>typeof x==='string';
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{
 const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');
});
const fail=m=>{throw new RangeError('Account wis: '+m)};
const unavailable=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
export function reviewAccountWis(sources){
 if(!exact(sources,['wis','menu','query']))fail('exact frozen sources required');
 const token=Object.freeze({committable:false});reviews.set(token,reviewWis(sources));return token;
}
function context({review,world,actor,observedAtSeconds}){
 const reviewed=reviews.get(review);
 if(!reviewed||world?.schema!=='akimono.memory-world.v2'||!nat(world.revision)||!nat(world.nowSeconds)||
    !str(world.worldId)||!world.worldId||!str(world.streetId)||!world.streetId||
    !nat(observedAtSeconds)||observedAtSeconds<world.nowSeconds||!Array.isArray(world.shops)||
    world.shops.some(s=>!plain(s)||!id(s.id)||!nat(s.status))||
    new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('trusted full committed street and request clock required');
 const active=world.shops.filter(s=>s.status===1);
 if(active.some(s=>!str(s.name)||!s.name||!str(s.shopname)))fail('active source rows required');
 if(!actor||actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||
    !id(actor.shopId)||!str(actor.ownerName))fail('trusted stable owner required');
 const shop=active.find(s=>s.id===actor.shopId&&s.name===actor.ownerName);
 if(!shop)fail('current active owner required');
 return {reviewed,world,shop,active,observedAtSeconds};
}
function scope(c,shopId){
 return {worldId:c.world.worldId,streetId:c.world.streetId,revision:c.world.revision,
   observedAtSeconds:c.observedAtSeconds,shopId,subdataName:shopId+'-wis.cgi'};
}
function scopedFile(c,mailbox,shopId){
 // A missing snapshot is not confirmed absence. The owner supplies the
 // scoped file identity/status/bytes/mtime from the same street generation.
 if(!mailbox)return null;
 const expected=scope(c,shopId);
 if(!exact(mailbox,[...Object.keys(expected),'file'])||
    Object.entries(expected).some(([k,v])=>mailbox[k]!==v))fail('mailbox generation or target mismatch');
 const f=mailbox.file;
 if(exact(f,['status'])&&f.status==='unknown')return null;
 if(exact(f,['status'])&&f.status==='absent')return structuredClone(mailbox);
 if(!exact(f,['status','bytes','mtime'])||f.status!=='present'||!str(f.bytes)||
    !nat(f.mtime)||f.mtime>c.observedAtSeconds)fail('invalid source mailbox evidence');
 return structuredClone(mailbox);
}
export function describeAccountWisForm(input){
 const c=context(input);
 // WisForm includes self and iterates actual active DT order, no invented
 // sort, presence check, recipient filter or hidden user/password argument.
 return {ok:true,code:'WIS_FORM',revision:c.world.revision,shopId:c.shop.id,submissionAvailable:false,
  form:{route:'wis',mode:'plus',form:'plus',recipientOptions:[{value:-1,label:'－－相手選択－－'},
   ...c.active.map(s=>({value:s.id,label:s.shopname}))],messageSize:60,maxMessageCharacters:72,
   help:['相手に話しかけることができますよ。','くれぐれも失礼のないようにしてください。'],
   warnings:['・相手が受信する前に別なwisが送られると，最初のwisは消えてしまいます。','・相手がログインしていない場合，後になって受信されることがあります。','・チャット代わりに使うのは避けましょう。'],
   submitLabel:'送信',overwriteUnread:true}};
}
export function parseAccountWisCommand(body){
 if(!exact(body,['expectedRevision','command'])||!nat(body.expectedRevision)||
    !exact(body.command,['kind','recipientId','message'])||body.command.kind!=='send-wis'||
    !id(body.command.recipientId)||!str(body.command.message))fail('exact normal wis command');
 return structuredClone(body);
}
export function materializeAccountWisSend(input){
 const c=context(input),{expectedRevision,command}=parseAccountWisCommand(input.body);
 if(expectedRevision!==c.world.revision)fail('exact current revision required');
 if(!c.active.some(s=>s.id===command.recipientId))fail('current active recipient required');
 const expectedMailbox=scopedFile(c,input.mailbox,command.recipientId);
 if(!expectedMailbox)return unavailable();
 const e=projectWisSend({reviewed:c.reviewed,actor:{id:c.shop.id,name:c.shop.name},
   activeShopIds:c.active.map(s=>s.id),recipientId:command.recipientId,message:command.message});
 return {ok:true,code:'WIS_SEND_EFFECT',committable:false,scope:scope(c,c.shop.id),expectedMailbox,
   subdataWrite:{subdataName:e.subdataName,bytes:e.sourceBytes,overwrite:true},subdataDelete:null,
   dataWrite:false,logCalls:[],suppressMenu:true,stages:['source-open-overwrite','source-close'],
   responseAfterPublication:{ok:true,code:'WIS_SENT',shopId:c.shop.id,recipientId:e.recipientId,
     sourceMessage:'wis送信しました。'}};
}
// Return structured TEXT only. The old source file is HTML-shaped data, not
// trusted browser HTML. Decode exactly the three WisWrite escapes once;
// unrecognized historical bytes remain opaque literal text. Empty present
// files still select WisRead and unlink rather than LoginMember.
function safeDisplay(bytes){
 const m=/^<SPAN>([\s\S]*?)<\/SPAN> > <b>([\s\S]*)<\/b>$/.exec(bytes);
 if(!m)return {kind:'source-text',text:bytes};
 return {kind:'wis',sender:m[1],text:m[2].replace(/&(amp|gt|lt);/g,(_,s)=>({amp:'&',gt:'>',lt:'<'}[s]))};
}
export function materializeAccountWisMenuRead(input){
 const c=context(input),expectedMailbox=scopedFile(c,input.mailbox,c.shop.id);
 if(!expectedMailbox)return unavailable();
 const file=expectedMailbox.file,present=file.status==='present';
 const e=projectWisRead({reviewed:c.reviewed,actorId:c.shop.id,sourceBytes:present?file.bytes:null});
 return {ok:true,code:'WIS_MENU_EFFECT',committable:false,scope:scope(c,c.shop.id),expectedMailbox,
   subdataWrite:null,subdataDelete:e.deleteRequired?{subdataName:e.subdataName}:null,
   dataWrite:false,logCalls:[],stages:e.deleteRequired?['source-open-read','source-read','source-close','source-unlink']:[],
   responseAfterPublication:{ok:true,code:'WIS_MENU_ACTIVITY',shopId:c.shop.id,
     mailboxPresent:present,display:present?safeDisplay(e.sourceBytes):null}};
}
