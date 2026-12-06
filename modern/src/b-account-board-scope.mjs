/** Normal player guild board and safe board read DTOs.
 * Private effect adapter, not an authentication, common file or CAS authority.
 * D supplies committed DT and observed source file; E supplies the true
 * common namespace/version. Do not expose expectedFile or commonWrite to UI.
 */
import {createHash} from 'node:crypto';
import {reviewBulletinBoards,projectGuildBoardPost,listStreetBoardPosts} from './original-r4-bulletin-boards.mjs';
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const id=n=>nat(n)&&n>=100;
const str=x=>typeof x==='string';
const nonempty=x=>str(x)&&x.length>0;
const code=x=>str(x)&&/^[A-Za-z][A-Za-z0-9_]*$/.test(x)&&!['constructor','prototype'].includes(x);
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{
 const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');
});
const fail=m=>{throw new RangeError('Account board scope: '+m)};
const reviews=new WeakMap();
const unavailable=()=>({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
export function reviewAccountBoardScope(sources){
 const {guildMenu,...boardSources}=sources??{};
 if(!str(guildMenu)||createHash('sha1').update('blob '+Buffer.byteLength(guildMenu)+'\0').update(guildMenu).digest('hex')!=='fc29abc74d79ee282b86a05a5fa56d9ffd35aa2c')fail('guild menu source drift');
 const token=Object.freeze({committable:false});
 reviews.set(token,reviewBulletinBoards(boardSources));
 return token;
}
function context(input,expectedRevision,kind){
 const {review,world,actor,observedAtSeconds,commonScope}=input,reviewed=reviews.get(review);
 if(!reviewed)fail('source review required');
 if(world?.schema!=='akimono.memory-world.v2'||!nat(world.revision)||world.revision!==expectedRevision||
    !nat(world.nowSeconds)||!nat(observedAtSeconds)||observedAtSeconds<world.nowSeconds||
    !nonempty(world.worldId)||!nonempty(world.streetId)||!Array.isArray(world.shops)||
    world.shops.some(s=>!plain(s)||!id(s.id)||!nat(s.status))||
    new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('full current committed street');
 if(!actor||actor.worldId!==world.worldId||actor.streetId!==world.streetId||
    actor.revision!==world.revision||!id(actor.shopId)||!nonempty(actor.ownerName))fail('trusted owner scope');
 const shop=world.shops.find(s=>s.id===actor.shopId&&s.status===1&&s.name===actor.ownerName);
 if(!shop||!str(shop.shopname))fail('current active owner');
 // gd-bbs normal route derives code from DT.guild, not hidden Q.code.
 // inc-gd shows the room even while forming; a missing local generated
 // guild name must not become an additional leader/rank/formation gate.
 if(kind==='guild'&&!code(shop.guild))fail('current guild membership required');
 if(!exact(commonScope,['namespace','version'])||!nonempty(commonScope.namespace)||
    !(nat(commonScope.version)||nonempty(commonScope.version)))fail('trusted common scope');
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,
   observedAtSeconds,namespace:commonScope.namespace,commonVersion:commonScope.version,
   sourceName:kind==='guild'?'bbslog-'+shop.guild:'treelog'};
 const board=input.board;
 if(!board)return null;
 if(!exact(board,[...Object.keys(scope),'file'])||Object.entries(scope).some(([k,v])=>board[k]!==v))fail('common file scope or version mismatch');
 const f=board.file;
 if(exact(f,['status'])&&f.status==='unknown')return null;
 const absent=exact(f,['status'])&&f.status==='absent';
 const present=exact(f,['status','bytes','mtime'])&&f.status==='present'&&str(f.bytes)&&nat(f.mtime)&&f.mtime<=observedAtSeconds;
 if(!absent&&!present)fail('invalid common file evidence');
 return {reviewed,shop,scope,board,bytes:present?f.bytes:''};
}
export function parseAccountGuildBoardCommand(body){
 if(!exact(body,['expectedRevision','command'])||!nat(body.expectedRevision)||
    !exact(body.command,['kind','message'])||body.command.kind!=='guild-post'||!str(body.command.message))fail('exact guild post command');
 return structuredClone(body);
}
export function materializeAccountGuildBoardEffect(input={}){
 const {expectedRevision,command}=parseAccountGuildBoardCommand(input.body);
 const c=context(input,expectedRevision,'guild');
 if(!c)return unavailable();
 if(!nonempty(input.townTitle)||!nat(c.shop.icon)||!nonempty(c.shop.name))fail('committed guild author and town required');
 // The legacy helper requires a matching code, not a new definition
 // authority. This is only the code derived from the current DT row.
 const e=projectGuildBoardPost({reviewed:c.reviewed,actor:{id:c.shop.id,icon:c.shop.icon,name:c.shop.name,
   shopname:c.shop.shopname,guild:c.shop.guild},definition:{code:c.shop.guild},
   boardBytes:c.bytes,nowSeconds:c.scope.observedAtSeconds,townTitle:input.townTitle,message:command.message});
 return {ok:true,code:'GUILD_BOARD_SOURCE_EFFECT',committable:false,
   scope:{...c.scope,shopId:c.shop.id},expectedBoard:structuredClone(c.board),
   commonWrite:{sourceName:c.scope.sourceName,bytes:e.boardBytes},dataWrite:false,logCalls:[],
   // Original WriteGBBS reads/duplicates BEFORE CoLock; WriteBoard
   // rereads under the lock. This effect assumes both reads match the
   // same exact snapshot; D must recheck under lock, not reuse stale bytes.
   stages:['source-data-read','source-check-user','source-read-guild','source-board-read','source-duplicate-check',
     'source-common-lock','source-board-reread','source-stage-write','source-stage-close','source-common-publish','source-common-unlock','source-board-read-after-publish'],
   responseAfterPublication:{ok:true,code:'GUILD_BOARD_POSTED',shopId:c.shop.id,guild:c.shop.guild,number:e.number}};
}
const decode=s=>s.replace(/&(amp|gt|lt|quot);/g,(_,v)=>({amp:'&',gt:'>',lt:'<',quot:'"'}[v]));
const streetText=s=>decode(s.replace(/<br>/g,'\n'));
const number=s=>{if(!/^(?:0|[1-9][0-9]*)$/.test(s)||!nat(Number(s)))fail('invalid board numeric field');return Number(s)};
function guildRows(bytes){
 if(bytes!==''&&!bytes.endsWith('\n'))fail('canonical guild board bytes');
 return (bytes===''?[]:bytes.slice(0,-1).split('\n')).map(line=>{
   const a=line.split(',');if(a.length!==6)fail('guild board row');
   const [tm,icon,town,to,msg,no]=a,parts=msg.split('\t'),author=number(to);
   if(author===0?parts.length!==1:parts.length!==3)fail('guild board author row');
   return {number:number(no),postedAtSeconds:number(tm),icon:number(icon),town,
     shopId:author,shopName:author===0?'★管理者':parts[1],ownerName:author===0?null:parts[2],
     messageText:decode(parts[0])};
 });
}
// The DTO is plain text ONLY; F must render textContent, not HTML.
// Street source rows omit both raw host and header addr; no raw bytes.
// Source page UI, auto-links, time display and committed refresh belong
// to the read integration; this is the ordered safe row input to it.
export function describeAccountBoard(input={}){
 const body=input.body;
 if(!exact(body,['expectedRevision','boardKind'])||!nat(body.expectedRevision)||!['street','guild'].includes(body.boardKind))fail('exact board read command');
 const c=context(input,body.expectedRevision,body.boardKind);
 if(!c)return unavailable();
 const rows=body.boardKind==='guild'?guildRows(c.bytes):listStreetBoardPosts(c.bytes).map(r=>({
   number:r.no,parentNo:r.reno==='no'?null:r.reno,depth:r.lx,rootNo:r.oya,replyCount:r.res,
   subjectText:streetText(r.sub),town:r.town,shopName:r.name,messageText:streetText(r.message),
   postedAtSeconds:r.tm,category:r.smail}));
 return {ok:true,code:'ACCOUNT_BOARD_ROWS',boardKind:body.boardKind,revision:c.scope.revision,
   shopId:c.shop.id,guild:body.boardKind==='guild'?c.shop.guild:null,rows,submissionAvailable:false};
}
