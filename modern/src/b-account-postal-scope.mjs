/** B59: server-private versioned common mailbox source adapter.
 * No IO, auth, CAS, publisher, history, replay or HTTP. E/D must provide
 * actual common version and sanitized directory observations. user.cgi
 * contains secrets: only source hash/mtime and ordered public rows enter.
 */
import {reviewPostalViews,projectPostalView} from './original-r4-postal-views.mjs';
import {projectLetterBox,parseLetterBox,serializeLetterBox,countOriginalUnreadIncoming} from './original-r4-letter-box.mjs';
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const id=x=>nat(x)&&x>0;
const str=x=>typeof x==='string';
const nonempty=x=>str(x)&&x.length>0;
const town=x=>str(x)&&/^[A-Za-z0-9_]+$/.test(x);
const version=x=>nat(x)||nonempty(x);
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const fail=m=>{throw new RangeError('Versioned postal: '+m)};
const deny=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
function command(body){
 if(!exact(body,['expectedRevision','command'])||!nat(body.expectedRevision)||!plain(body.command))fail('exact command envelope');
 const c=body.command;
 if(['unread','sent','inbox'].includes(c.kind)){if(!exact(c,['kind']))fail('read command');}
 else if(c.kind==='send'){if(!exact(c,['kind','toTown','toId','title','msg'])||!town(c.toTown)||!id(c.toId)||!str(c.title)||!str(c.msg))fail('send command');}
 else if(c.kind==='delete'){if(!exact(c,['kind','mailbox','numbers'])||!['inbox','sent'].includes(c.mailbox)||!Array.isArray(c.numbers)||!Array.from(c.numbers).every(id)||new Set(c.numbers).size!==c.numbers.length)fail('delete command');}
 else if(['compose','confirm'].includes(c.kind)){
  if(!exact(c,['kind','selection','title','msg'])||!plain(c.selection)||!str(c.title)||!str(c.msg)||Reflect.ownKeys(c.selection).some(k=>!town(k)||!exact(c.selection,Object.keys(c.selection))||!(c.selection[k]===-1||id(c.selection[k]))))fail('compose command');
 }else fail('unknown command');
 return structuredClone(body);
}
export const reviewVersionedPostal=reviewPostalViews;
function context(input,revision){
 const {review,world,actor,commonScope,common}=input;
 if(world?.schema!=='akimono.memory-world.v2'||!nat(world.revision)||world.revision!==revision||!nat(world.nowSeconds)||
  !nonempty(world.worldId)||!nonempty(world.streetId)||!Array.isArray(world.shops)||
  world.shops.some(s=>!plain(s)||!nat(s.id)||s.id<100||!nat(s.status))||new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('committed world');
 if(!actor||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.revision!==revision||!nonempty(actor.ownerName))fail('owner scope');
 const shop=world.shops.find(s=>s.id===actor.shopId&&s.status===1&&s.name===actor.ownerName);
 if(!shop||!str(shop.shopname))fail('active owner');
 if(!exact(commonScope,['namespace','version','sourceStreetCode'])||!nonempty(commonScope.namespace)||!version(commonScope.version)||!town(commonScope.sourceStreetCode))fail('trusted common scope');
 if(!common)return null;
 const scope={worldId:world.worldId,streetId:world.streetId,revision,nowSeconds:world.nowSeconds,sourceStreetCode:commonScope.sourceStreetCode,namespace:commonScope.namespace,version:commonScope.version,sourceName:'box'};
 if(!exact(common,[...Object.keys(scope),'box','directory'])||Object.entries(scope).some(([k,v])=>common[k]!==v))fail('common scope or version mismatch');
 const f=common.box;
 if(!f||exact(f,['status'])&&f.status==='unknown')return null;
 const absent=exact(f,['status'])&&f.status==='absent';
 if(!absent&&!(exact(f,['status','bytes','mtime'])&&f.status==='present'&&str(f.bytes)&&nat(f.mtime)&&f.mtime<=world.nowSeconds))fail('common box evidence');
 return {review,world,shop,scope,common,letterBytes:absent?'':f.bytes,street:scope.sourceStreetCode,actor:{id:shop.id,shopname:shop.shopname},nowSeconds:world.nowSeconds};
}
// ReadLetterName stops on the first failed open in OtherDir order.
// Never sort, skip an unavailable file, or silently turn it into empty.
// This normal complete-directory slice refuses incomplete evidence;
// it does not claim to reproduce the original partial rendering.
function directory(c){
 const d=c.common.directory;
 if(!d||exact(d,['status'])&&d.status==='unknown')return null;
 if(!exact(d,['status','namespace','version','otherDir','entries'])||d.status!=='present'||d.namespace!==c.scope.namespace||d.version!==c.scope.version||
   !Array.isArray(d.otherDir)||!d.otherDir.every(town)||new Set(d.otherDir).size!==d.otherDir.length||!Array.isArray(d.entries)||d.entries.length!==d.otherDir.length)fail('ordered directory scope');
 const result=[];
 for(let i=0;i<d.entries.length;i++){
  const e=d.entries[i];
  if(!exact(e,['code','label','file'])||e.code!==d.otherDir[i]||!str(e.label))fail('OtherDir order');
  const f=e.file;
  if(exact(f,['status'])&&['absent','unknown'].includes(f.status))return null;
  if(!exact(f,['status','sha256','mtime','shops'])||f.status!=='present'||!str(f.sha256)||!/^[0-9a-f]{64}$/.test(f.sha256)||
     !nat(f.mtime)||f.mtime>c.nowSeconds||!Array.isArray(f.shops)||f.shops.some(s=>!exact(s,['id','name'])||!id(s.id)||!str(s.name))||
     new Set(f.shops.map(s=>s.id)).size!==f.shops.length)fail('sanitized ordered user directory evidence');
  result.push({code:e.code,label:e.label,shops:structuredClone(f.shops)});
 }
 const local=result.find(t=>t.code===c.street),active=c.world.shops.filter(s=>s.status===1);
 // user.cgi login order is not WorldState row order. Compare membership,
 // not positions; preserve actual source directory iteration order.
 if(!local||local.shops.length!==active.length||active.some(s=>!local.shops.some(x=>x.id===s.id&&x.name===s.shopname)))fail('local directory membership');
 return result;
}
function publicView(v){
 const {forms,links,readCommand,committable,...view}=v;
 view.rows=view.rows.map(({reply,...r})=>r);
 return view;
}
export function projectVersionedPostal(input={}){
 const {expectedRevision,command:cmd}=command(input.body),c=context(input,expectedRevision);
 if(!c)return deny();
 const {review,letterBytes,street,actor,nowSeconds}=c;
 if(cmd.kind==='unread')return {ok:true,code:'POSTAL_UNREAD_COUNT',revision:expectedRevision,shopId:actor.id,
   unread:countOriginalUnreadIncoming({reviewed:review?.transactionReview,letterBytes,street,actor,nowSeconds})};
 const towns=directory(c);if(!towns)return deny();
 const viewInput={review,letterBytes,street,actor,nowSeconds,directory:towns};
 const scope={...c.scope,shopId:actor.id};
 const expected={scope,actor:structuredClone(input.actor),box:structuredClone(c.common.box),directory:structuredClone(c.common.directory)};
 if(cmd.kind==='compose'||cmd.kind==='confirm'){
  if(Object.keys(cmd.selection).some(k=>!towns.some(t=>t.code===k)))fail('unknown town selection');
  const v=projectPostalView({...viewInput,view:cmd.kind,selection:cmd.selection,title:cmd.title,msg:cmd.msg});
  const {forms,links,readCommand,committable,rows,...display}=v;
  // Preserve source form field/option order; only original public fields.
  // F renders these strings as text, never as HTML or raw CGI actions.
  return {ok:true,code:'POSTAL_FORM_VIEW',revision:expectedRevision,shopId:actor.id,
    submissionAvailable:false,form:{...display,fields:forms[0]?.fields??[]}};
 }
 const viewKind=cmd.kind==='send'?'sent':cmd.kind==='delete'?cmd.mailbox:cmd.kind;
 const original=projectPostalView({...viewInput,view:viewKind});
 if(cmd.kind==='sent')return {ok:true,code:'POSTAL_SENT_VIEW',revision:expectedRevision,shopId:actor.id,submissionAvailable:false,sent:publicView(original)};
 if(cmd.kind==='send'&&typeof input.localize!=='function')fail('trusted locale');
 const sourceCommand=cmd.kind==='inbox'?{kind:'read'}:cmd;
 const e=projectLetterBox({reviewed:review.transactionReview,letterBytes,street,actor,nowSeconds,command:sourceCommand,
   directory:Object.fromEntries(towns.map(t=>[t.code,t.shops.map(s=>s.id)])),localize:input.localize});
 const displayBytes=cmd.kind==='inbox'?letterBytes:cmd.kind==='delete'&&viewKind==='inbox'?
   serializeLetterBox(parseLetterBox(letterBytes).filter(r=>!cmd.numbers.includes(r.no))):e.letterBytes;
 const v=projectPostalView({...viewInput,view:viewKind,letterBytes:displayBytes});
 if(viewKind==='inbox'&&(v.rows.length!==e.visible.length||v.rows.some((r,i)=>r.no!==e.visible[i].no||r.unread!==(e.visible[i].mode===1))))fail('source pre-read rows');
 const mutate=cmd.kind!=='inbox';
 // letter.cgi obtains CoLock before DataRead for explicit mode;
 // normal inbox only obtains it after read/render if WriteFlag is set.
 // Late-lock inbox plans assume exact snapshot still matches under lock.
 // The authority must revalidate globally, never write stale bytes.
 const stages=[...(mutate?['source-common-lock']:[]),'source-data-read','source-check-user','source-directory-read','source-letter-read',
   ...(mutate?['source-letter-edit']:[]),'source-mailbox-render',
   ...(e.writeRequired?[...(!mutate?['source-common-lock']:[]),'source-letter-stage','source-stage-close','source-common-publish','source-common-unlock']:[])];
 return {ok:true,code:'POSTAL_VERSIONED_SOURCE_EFFECT',committable:false,expected,
   commonWrite:e.writeRequired?{sourceName:'box',bytes:e.letterBytes}:null,dataWrite:false,stages,
   responseAfterPublication:{ok:true,code:viewKind==='inbox'?'POSTAL_INBOX_VIEW':'POSTAL_SENT_VIEW',shopId:actor.id,submissionAvailable:false,[viewKind]:publicView(v)}};
}
