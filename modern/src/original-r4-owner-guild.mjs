/** Guild commands of one shop on its own street: gd-s.cgi (donate, break,
 * strengthen), gd-e.cgi (title, dismiss), user.cgi (leave), inc-gd-entry.cgi
 * (join) and the membership gd-b.cgi gives a founder.
 *
 * Guild definitions and invitations are shared by all streets, so who may do
 * what is decided by r4-guild-office.mjs. A command carries the shared facts it
 * used, and replaying it never reads a shared file. */
import {STANDARD_STREET_PROFILE,findStreetRuleProfile} from './platform/street-rule-profiles.mjs';
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {isGuildCode,readStreetGuildFiles,writeGuildLedger} from './original-r4-street-guild.mjs';
import {reviewGuildCommands,projectGuildCommand} from './original-r4-guild-commands.mjs';
import {reviewGuildPersonnel,projectGuildPersonnel} from './original-r4-guild-personnel.mjs';
export const OWNER_GUILD_KIND='owner-guild';
export const OWNER_GUILD_SOURCE='r4-frozen-guild-actions.v1';
const reviews=new WeakMap(),STREET='street';
const safe=n=>Number.isSafeInteger(n)&&n>=0,shopId=n=>safe(n)&&n>=100;
const fail=m=>{throw new RangeError('R4 owner guild: '+m)};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).sort().join()===keys;
const words=(s,max)=>typeof s==='string'&&[...s].length<=max&&!/[\x00-\x1f\x7f]/.test(s);
/** The save separates user entries with these characters. */
export const isGuildTitle=s=>words(s,20)&&!/[,:]/.test(s);
const shapes={
 fund:c=>exact(c,'amount,kind')&&safe(c.amount)&&c.amount>0,
 force:c=>exact(c,'kind'),
 break:c=>exact(c,'draw,kind,target')&&isGuildCode(c.target)&&safe(c.draw)&&c.draw<1000000,
 title:c=>exact(c,'kind,targetId,title')&&shopId(c.targetId)&&isGuildTitle(c.title),
 fire:c=>exact(c,'kind,targetId')&&shopId(c.targetId),
 leave:c=>exact(c,'kind'),
 join:c=>exact(c,'code,kind,member,name')&&isGuildCode(c.code)&&words(c.name,60)&&words(c.member,30),
 found:c=>exact(c,'code,kind')&&isGuildCode(c.code),
};
export const isGuildStreetAction=c=>c!==null&&typeof c==='object'&&Object.hasOwn(shapes,c.kind)&&shapes[c.kind](c);
export function isOwnerGuildCommand(c){
 const clocked=c&&Object.hasOwn(c,'observedAtSeconds');
 return exact(c,clocked?'expectedRevision,guild,kind,observedAtSeconds,shopId':'expectedRevision,guild,kind,shopId')&&
  c.kind===OWNER_GUILD_KIND&&safe(c.expectedRevision)&&shopId(c.shopId)&&(!clocked||safe(c.observedAtSeconds))&&isGuildStreetAction(c.guild);
}
export function reviewOwnerGuild(sources){
 const token=Object.freeze({committable:false});
 reviews.set(token,{commands:reviewGuildCommands(sources),personnel:reviewGuildPersonnel(sources)});return token;
}
// Frozen zh_TW.po, its mistranslated title and donation sentences included.
const sentences={
 '%1がギルド「%2」から退団しました。':'%1從「%2」商會退出了。','解散したギルド':'已解散的商會',
 'ギルド「%1」は%2':'商會「%1」','%1を「%2」に叙しました。':'%1 已更名為「%2」。',
 '%1がギルド「%2」から除名されました。':'%1被逐出了商會「%2」。','%1がギルド「%2」の%3となりました。':'%1在商會「%2」擔任%3的職位。',
 '%1がギルド「%2」に%3寄付しました。':'%1向商會「%2」進行了捐款。','ギルド「%1」が軍備を増強しました。':'商會「%1」將軍備提升了。',
 'ギルド「%1」のブレイク。':'對商會「%1」的突破戰。','しかし「%1」は防御！':'但是「%1」防守住了！','「%1」から%2を奪取！':'從「%1」中奪取了%2！'};
function say(m,sign){
 if(typeof m==='string')return m;
 if(m?.source==='GetMoneyString')return sign+m.amount.toLocaleString('en-US');
 if(!m||!Object.hasOwn(sentences,m.key))fail('unknown announcement');
 return sentences[m.key].replace(/%([1-3])/g,(_,n)=>say(m.args[n-1]??'',sign));
}
/** PushLog(level,0,text). The break reward's own call lacks an argument in the
 * original and reaches no reader; the reply on the page tells it instead. */
const announceWith=sign=>calls=>calls.filter(c=>c.length===3).map(([level,,text])=>[level,(Array.isArray(text)?text:[text]).map(m=>say(m,sign)).join('')]);
function effect(r,{world,shop,guild:c,nowSeconds}){
 const announce=announceWith((findStreetRuleProfile(world.streetId)??STANDARD_STREET_PROFILE).currencyPrefix);
 const {guilds,data}=readStreetGuildFiles(world),named=code=>({name:guilds.get(code)?.shortname??''});
 if(c.kind==='join'||c.kind==='found'){
  if(shop.guild)fail('already a member');
  return {shops:[{...shop,guild:c.code}],announcements:c.kind==='found'?[]:announce([[1,0,{key:'%1がギルド「%2」の%3となりました。',args:[shop.shopname,c.name,c.member]}]])};
 }
 if(!isGuildCode(shop.guild))fail('not a member');
 if(['leave','title','fire'].includes(c.kind)){
  // The office has checked who asks; here the asker stands as the street's officer.
  const e=projectGuildPersonnel({reviewed:r.personnel,street:STREET,shops:world.shops,actorId:shop.id,
   definitions:guilds.has(shop.guild)?{[shop.guild]:{...named(shop.guild),leadt:'elsewhere',leader:1,representatives:{[STREET]:shop.id}}}:c.kind==='leave'?{}:{[shop.guild]:{name:'',leadt:'elsewhere',leader:1,representatives:{[STREET]:shop.id}}},
   command:c.kind==='title'?{kind:'name',targetId:c.targetId,title:c.title}:c.kind==='fire'?{kind:'fire',targetId:c.targetId,confirmation:'leave'}:{kind:'leave',confirmation:'leave'}});
  const target=e.shops.find(s=>s.id===e.targetId);
  // An empty title counts as none everywhere.
  if(target.user._so_e==='')delete target.user._so_e;
  return {shops:[target],announcements:announce(e.logCalls)};
 }
 const rows=Object.fromEntries([...guilds.keys()].map(code=>{const g=data.get(code)??{};return [code,{money:g.money??0,in:g.in??0,out:g.out??0,atk:g.atk??0,def:g.def??0}];}));
 const e=projectGuildCommand({reviewed:r.commands,actor:shop,street:STREET,ledgers:rows,nowSeconds,
  definitions:Object.fromEntries([...guilds].map(([code,g])=>[code,{name:g.shortname,leadt:STREET,leader:shop.id}])),
  command:c.kind==='break'?{kind:'break',targetGuild:c.target}:{...c},randomDraws:c.kind==='break'?[c.draw]:[]});
 for(const [code,after] of Object.entries(e.ledgers)){
  const row=data.get(code)??{};
  for(const [k,n] of Object.entries(after))if(n!==0||Object.hasOwn(row,k))row[k]=n;
  data.set(code,row);
 }
 return {shops:[e.actor],announcements:announce(e.logCalls),guildLedger:writeGuildLedger(data,guilds.keys()),ending:e.definitionRemoval,
  count:e.receipt.count??e.receipt.amount??e.receipt.attack,income:e.receipt.income??0};
}
const refusals=[[/leave 100000|fund amount/,'funds'],[/title required/,'title'],[/three hours/,'time'],[/upgrade unavailable/,'strong'],[/richer target/,'target'],
 [/member definition unavailable|not a member|actor not found/,'forming'],[/target not found|different guild/,'gone'],[/already a member/,'member']];
/** What the street makes of an action: a reason to show, or the guilds it ends. */
export function planOwnerGuild({reviewed,world,shopId:id,guild,nowSeconds}){
 const r=reviews.get(reviewed),shop=world.shops.find(s=>s.id===id);if(!r||!shop||!isGuildStreetAction(guild))fail('source review required');
 try{const {ending=[]}=effect(r,{world,shop,guild,nowSeconds});return {refusal:null,ending};}
 catch(error){const known=error instanceof RangeError&&refusals.find(([p])=>p.test(error.message));if(!known)throw error;return {refusal:known[1],ending:[]};}
}
export function projectOwnerGuild({reviewed,world,command}){
 const r=reviews.get(reviewed),multi=world?.shops?.length>1;
 if(!r||!isOwnerGuildCommand(command)||command.expectedRevision!==world.revision||Object.hasOwn(command,'observedAtSeconds')!==multi)fail('exact command');
 const s=selectOriginalOwnerReadShop({world,ownerId:command.shopId});
 if(!s||s.status!==1)fail('active owner shop');
 if(!isOrdinaryEventState(world.period?.eventState??null)||multi&&(world.events!==null||command.observedAtSeconds<s.lastlogin))fail('trusted actor or clock');
 const now=multi?originalOwnerReadNow({world,shop:s,observedAtSeconds:command.observedAtSeconds}):world.nowSeconds;
 const e=effect(r,{world,shop:s,guild:command.guild,nowSeconds:now}),changed=new Map(e.shops.map(row=>[row.id,row]));
 return {shops:world.shops.map(row=>{const next=changed.get(row.id)??row;return row.id===s.id?{...next,lastlogin:now}:next;}),
  receipt:{action:OWNER_GUILD_KIND,source:OWNER_GUILD_SOURCE,shopId:s.id,guild:command.guild.kind,count:e.count??0,income:e.income??0,
   announcements:e.announcements,...(e.guildLedger===undefined?{}:{guildLedger:e.guildLedger})}};
}
export function projectOwnerGuildLogRows({command,receipt:r,nowSeconds}){
 if(!isOwnerGuildCommand(command)||r?.source!==OWNER_GUILD_SOURCE||r.shopId!==command.shopId||r.guild!==command.guild.kind||!safe(nowSeconds))fail('committed guild command required');
 return r.announcements.map(([level,text])=>[nowSeconds,level,0,text].join('\t')+'\n').reverse();
}
/** A title or a dismissal changes one other member and nothing else of it. */
export function keepsOwnerGuildPeer({command,before,after}){
 const c=command.guild;if(!['title','fire'].includes(c?.kind)||before.id!==c.targetId||before.id!==after?.id)return false;
 const user=c.kind==='title'&&c.title!==''?{_so_e:c.title}:{};
 return before.guild!==''&&JSON.stringify({...before,guild:c.kind==='fire'?'':before.guild,user})===JSON.stringify(after);
}
