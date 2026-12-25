/** The guild hall for one signed-in owner: gd.cgi and the pages behind it.
 *
 * Definitions (gd-b.cgi), invitations (gd-m.cgi) and war rooms (gd-bbs.cgi) are
 * files all streets share. Who may do what is decided here from those files and
 * the committed shop; what changes in the street itself goes on as a command of
 * original-r4-owner-guild.mjs. The rules are the reviewed guild modules'. This
 * file adds the refusals, the frozen zh_TW words and one plain page shape. */
import {streetProfileOf} from './platform/street-rule-profiles.mjs';
import {isGuildCode,isGuildShortname,readStreetGuildFiles,MAX_GUILDS} from './original-r4-street-guild.mjs';
import {GUILD_EMBLEMS,isGuildEmblem,GUILD_DEFINITIONS_FILE,readGuildDefinitions,guildDefinitionsFile} from './r4-guild-definitions.mjs';
import {isGuildTitle} from './original-r4-owner-guild.mjs';
import {reviewGuildEstablishment,projectGuildEstablishment} from './original-r4-guild-establishment.mjs';
import {reviewGuildEntry,projectGuildEntry,readActiveGuildEntryRows} from './original-r4-guild-entry.mjs';
import {reviewGuildHall,projectGuildHall} from './original-r4-guild-hall-view.mjs';
import {reviewGuildCommandForms,projectGuildCommandForms} from './original-r4-guild-command-forms.mjs';
import {reviewGuildDetail,projectGuildDetail} from './original-r4-guild-detail-view.mjs';
import {reviewGuildIntelligence,projectGuildIntelligence} from './original-r4-guild-intelligence.mjs';
import {reviewBulletinBoards,projectGuildBoardPost} from './original-r4-bulletin-boards.mjs';
import {parseDsl} from './parse-dsl.mjs';
import {reviewExchangeViews,projectGuildBoardView} from './original-r4-exchange-views.mjs';
export const GUILD_ENTRY_FILE='guildentry';
export const GUILD_FOUNDER_DIGNITY=16;
const roomFile=code=>'bbslog-'+code;
const reviews=new WeakMap();
const fail=m=>{throw new RangeError('guild office: '+m)};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).sort().join()===keys;
const natural=n=>Number.isSafeInteger(n)&&n>=0,shopId=n=>natural(n)&&n>=100,street=s=>typeof s==='string'&&/^[a-z][a-z0-9_]{0,63}$/.test(s);
const FIELDS=['name','shortname','dealrate','feerate','member','comment','appeal','needed'];
const typed=(o,keys)=>exact(o,[...keys].sort().join())&&keys.every(k=>typeof o[k]==='string'&&o[k].length<=300);
const shapes={
 found:c=>exact(c,'code,emblem,fields,kind')&&isGuildEmblem(c.emblem)&&typeof c.code==='string'&&c.code.length<=40&&typed(c.fields,FIELDS),
 edit:c=>exact(c,'emblem,fields,kind,officers')&&isGuildEmblem(c.emblem)&&typed(c.fields,[...FIELDS,'url'])&&c.officers!==null&&typeof c.officers==='object'&&Object.getPrototypeOf(c.officers)===Object.prototype&&
  Object.entries(c.officers).every(([s,id])=>street(s)&&shopId(id)),
 grant:c=>exact(c,'kind,shopId,street')&&street(c.street)&&shopId(c.shopId),
 join:c=>exact(c,'code,kind')&&isGuildCode(c.code),leave:c=>exact(c,'kind'),
 title:c=>exact(c,'kind,targetId,title')&&shopId(c.targetId)&&typeof c.title==='string'&&c.title.length<=100,
 fire:c=>exact(c,'kind,targetId')&&shopId(c.targetId),
 fund:c=>exact(c,'amount,kind')&&natural(c.amount)&&c.amount>0,
 force:c=>exact(c,'kind'),break:c=>exact(c,'kind,target')&&isGuildCode(c.target),
 post:c=>exact(c,'kind,message')&&typeof c.message==='string'&&c.message.length<=1000,
};
export const isGuildOfficeCommand=c=>c!==null&&typeof c==='object'&&Object.hasOwn(shapes,c.kind)&&shapes[c.kind](c);
export function isGuildView(view,arg){
 return view==='detail'?isGuildCode(arg):['list','info','room'].includes(view)?/^(?:0|[1-9]\d{0,3})$/.test(arg):['join','found','office','staff','permit','leave'].includes(view)&&arg==='0';
}
export function reviewGuildOffice(s){
 const token=Object.freeze({committable:false}),dsl=parseDsl(s.itemDsl,'custom/inc-item-data.cgi').blocks,define=dsl.find(b=>b.kind==='DEFINE').fields;
 const {typeCount,itemCount}=streetProfileOf({itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb'},s),typeOf=new Map(Array.from({length:typeCount+1},(_,i)=>[define['type'+i][0].value,i]));
 const catalog=[{no:0,type:0},...dsl.filter(b=>b.kind==='ITEM').map(b=>({no:Number(b.fields.no[0].value),type:typeOf.get(b.fields.type[0].value)}))];
 if(catalog.length!==itemCount+1||catalog.some(x=>x.type===undefined))fail('item types');
 reviews.set(token,{catalog,jobs:new Map(define.job.map(r=>r.value.trim().split(/\s+/))),found:reviewGuildEstablishment({handler:s.establish,sub:s.sub,config:s.config}),entry:reviewGuildEntry({reader:s.permit,entry:s.entry}),
  hall:reviewGuildHall({hall:s.hall,menu:s.menu,page:s.page,time:s.time}),forms:reviewGuildCommandForms(s.commandForms),detail:reviewGuildDetail({detail:s.detail,page:s.page,time:s.time,letter:s.letter}),
  info:reviewGuildIntelligence({handler:s.intelligence,page:s.page,time:s.time}),room:reviewBulletinBoards(s.board),roomView:reviewExchangeViews({...s.board,board:s.board})});
 return token;
}
function open({review,world,actor,port,now,streetNow=now}){
 const r=reviews.get(review),shop=world.shops.find(s=>s.id===actor.shopId);if(!r||!shop||!natural(now))fail('reviewed context required');
 const defs=readGuildDefinitions(port),own=shop.guild?defs.get(shop.guild)??null:null,here=port.streetCode,entry=port.read(GUILD_ENTRY_FILE);
 const leader=own!==null&&own.leadt===here&&own.leader===shop.id,officer=own!==null&&own.officers[here]===shop.id;
 return {r,world,shop,port,now,streetNow,defs,own,here,leader,staff:leader||officer,...readStreetGuildFiles(world),entryText:entry.status==='present'?entry.bytes:''};
}
/** The establishment rule wants the picture it stores. A guild picks one of the
 * built-in emblems instead, so it gets this stand-in and nothing is stored. */
const STAND_IN='R0lGODlhAQABAAAAACw=';
const plainText=s=>(s??'').replace(/&(amp|lt|gt|quot);/g,(_,k)=>({amp:'&',lt:'<',gt:'>',quot:'"'})[k]);
function define(c,command){
 const editing=command.kind==='edit',code=editing?c.shop.guild:command.code;
 let d;
 try{d=projectGuildEstablishment({reviewed:c.r.found,street:c.here,actor:{id:c.shop.id},townOrder:[],existing:{definitionText:null,imageBase64:null},
  command:{mode:editing?'edit':'make',code,fields:{url:'',...command.fields},representatives:{},imageBase64:STAND_IN,mime:'image/gif'}}).definition;}
 catch(error){
  if(!(error instanceof RangeError))throw error;
  if(/invalid rate/.test(error.message))return {refusal:'rate'};
  if(/required field/.test(error.message))return {refusal:'fields'};
  throw error;
 }
 const row={emblem:command.emblem,mtime:c.now,officers:editing?command.officers:{},leadt:c.here,leader:c.shop.id,dealrate:Number(d.dealrate),feerate:Number(d.feerate)};
 for(const k of ['name','shortname','member','comment','appeal','needed','url'])row[k]=plainText(d[k]);
 if(['name','shortname','member','comment','appeal','needed'].some(k=>row[k]===''))return {refusal:'fields'};
 if(Object.values(row).some(v=>typeof v==='string'&&/[\x00-\x1f\x7f]/.test(v))||!isGuildShortname(row.shortname)||row.url&&!/^https?:\/\/[^\s"<>]+$/.test(row.url))return {refusal:'characters'};
 return {refusal:null,code,file:guildDefinitionsFile(new Map(c.defs).set(code,row),c.now)};
}
const byOriginal=c=>Object.fromEntries([...c.defs].map(([code,d])=>[code,{name:c.guilds.get(code)?.shortname??d.shortname,member:d.member,leadt:d.leadt,leader:d.leader,representatives:d.officers}]));
function invitation(c,command,streets){
 return projectGuildEntry({reviewed:c.r.entry,street:c.here,actor:c.shop,definitions:byOriginal(c),townOrder:streets.map(t=>t.code),entryText:c.entryText,now:c.now,guildbattle:false,command}).entryText;
}
/** What a command means: a refusal, a change to the shared files, a command for
 * the street, or both. `found` names the guild that lives only if the street
 * command is saved; `after` holds what follows a saved one. */
export function planGuildOffice({command:c,random,...input}){
 if(!isGuildOfficeCommand(c))fail('office command');
 const o=open(input),{shop,own,staff}=o,refuse=refusal=>({refusal});
 if(c.kind==='found'){
  if(shop.guild)return refuse('member');
  if(shop.dignity<GUILD_FOUNDER_DIGNITY)return refuse('dignity');
  if(!isGuildCode(c.code))return refuse('code');
  if(o.defs.has(c.code)||o.guilds.has(c.code))return refuse('taken');
  if(o.defs.size>=MAX_GUILDS)return refuse('full');
  const d=define(o,c);return d.refusal?d:{refusal:null,street:{kind:'found',code:c.code},found:{code:c.code,file:d.file}};
 }
 if(c.kind==='join'){
  if(shop.guild)return refuse('member');
  const row=o.defs.get(c.code);
  if(!row||!readActiveGuildEntryRows({reviewed:o.r.entry,entryText:o.entryText,now:o.now}).some(r=>r.town===o.here&&r.id===shop.id&&r.guild===c.code))return refuse('uninvited');
  return {refusal:null,street:{kind:'join',code:c.code,name:o.guilds.get(c.code)?.shortname??row.shortname,member:row.member},
   after:{[GUILD_ENTRY_FILE]:{bytes:invitation(o,{kind:'join',guild:c.code},[]),mtime:o.now}}};
 }
 if(!shop.guild)return refuse('none');
 if(c.kind==='leave')return o.leader?refuse('leader'):{refusal:null,street:{kind:'leave'}};
 if(c.kind==='post'){
  const said=c.message.replace(/["',]/g,' ').replace(/[\x00-\x1f]/g,''),file=o.port.read(roomFile(shop.guild));
  if(!said.trim()||said==='0')return refuse('empty');
  if([...said].length>180)return refuse('length');
  try{return {refusal:null,shared:{[roomFile(shop.guild)]:{mtime:o.now,bytes:projectGuildBoardPost({reviewed:o.r.room,actor:shop,definition:{code:shop.guild},
   boardBytes:file.status==='present'?file.bytes:'',nowSeconds:o.now,townTitle:o.port.label,message:c.message}).boardBytes}}};}
  catch(error){if(error instanceof RangeError&&/duplicate post/.test(error.message))return refuse('repeat');throw error;}
 }
 if(['edit','grant','title','fire','force'].includes(c.kind)&&!(c.kind==='edit'?o.leader:staff))return refuse('staff');
 if(c.kind==='edit'){
  const streets=o.port.streets();
  if(!Object.entries(c.officers).every(([s,id])=>streets.some(t=>t.code===s&&t.shops.some(x=>x.id===id))))return refuse('gone');
  const d=define(o,c);return d.refusal?d:{refusal:null,shared:{[GUILD_DEFINITIONS_FILE]:d.file}};
 }
 if(c.kind==='grant'){
  const streets=o.port.streets();
  if(!streets.some(t=>t.code===c.street&&t.shops.some(s=>s.id===c.shopId)))return refuse('gone');
  try{return {refusal:null,shared:{[GUILD_ENTRY_FILE]:{mtime:o.now,bytes:invitation(o,{kind:'grant',selections:{[c.street]:c.shopId}},streets)}}};}
  catch(error){if(error instanceof RangeError&&/duplicate invitation/.test(error.message))return refuse('invited');throw error;}
 }
 if(c.kind==='title')return isGuildTitle(c.title)?{refusal:null,street:{...c}}:refuse([...c.title].length>20?'length':'characters');
 if(c.kind==='fire')return own.leadt===o.here&&own.leader===c.targetId?refuse('leader'):{refusal:null,street:{...c}};
 return {refusal:null,street:c.kind==='break'?{...c,draw:random()}:{...c}};
}

// Pages. Words are the frozen zh_TW.po where it has them.
const money=n=>'￥'+n.toLocaleString('en-US');
const blocked={'資金の余裕がありません':'資金不足。捐款後店裡至少要留下 100,000 G。','肩書きがつかないと実行できません':'沒有頭銜，無法執行。','時間が足りません':'所需時間不足','相手がいません':'沒有對象','増強の必要がありません':'沒有提高的必要性'};
const pageOf=(rows,arg,size)=>{const last=Math.max(0,Math.ceil(rows/size)-1);return {page:Math.min(Number(arg),last),lastPage:last};};
const form=(kind,title,submit,fields=[],extra={})=>({kind,title,submit,fields,fixed:{},hint:'',confirm:false,...extra});
const pick=(name,label,options)=>({name,label,options,value:'',max:0}),write=(name,label,max,value='',hint='')=>({name,label,max,value,options:null,hint});
const profile=(d={})=>[{...pick('emblem','商會圖示',Array.from({length:GUILD_EMBLEMS},(_,i)=>({value:String(i+1),label:'圖示 '+(i+1)}))),value:String(d.emblem??1)},write('name','商會正式名稱（30 字以內，顯示詳細訊息時使用）',30,d.name),write('shortname','商會簡稱（12 字以內，常用名稱）',12,d.shortname),
 write('dealrate','商會內折扣增加率（請輸入 10 倍的值，30% 請輸入 300，10～500）',3,String(d.dealrate??'')),write('feerate','商會會費費率（請輸入 10 倍的值，3% 請輸入 30，10～500）',3,String(d.feerate??'')),
 write('member','會員稱呼（6 字以內）',6,d.member),write('comment','評論（30 字以內）',30,d.comment),write('appeal','商會介紹（120 字以內）',120,d.appeal),write('needed','加入條件（120 字以內）',120,d.needed)];
/** Which emblem stands beside a guild's short name on the street's pages. A
 * street may still use the name from before a change, so both names count. Two
 * guilds of one name with different emblems show none. */
export function readGuildEmblems({world,port}){
 const {guilds}=readStreetGuildFiles(world),found=new Map();
 for(const [code,d] of readGuildDefinitions(port))for(const name of new Set([d.shortname,guilds.get(code)?.shortname??d.shortname]))
  found.set(name,found.has(name)&&found.get(name)!==(d.emblem??null)?null:d.emblem??null);
 return [...found].filter(([,emblem])=>emblem!==null).map(([name,emblem])=>({name,emblem}));
}
export function readGuildOffice({view,arg,...input}){
 if(!isGuildView(view,arg))fail('page');
 const o=open(input),{shop,own,here,leader,staff,world,now}=o,streets=o.port.streets();
 const named=code=>o.guilds.get(code)?.shortname??o.defs.get(code)?.shortname??'';
 const member=shop.guild!=='',page={ok:true,code:'OWNER_GUILD',revision:world.revision,shopId:shop.id,view,arg,title:'',guild:member?{code:shop.guild,name:named(shop.guild)}:null,
  menu:[['list','商會一覽'],...(member?[['room','戰情室'],['info','探偵室'],...(leader?[['office','辦公室']]:[]),...(staff?[['staff','人事室'],['permit','加入許可']]:[]),...(leader?[]:[['leave','退出商會']])]:[['join','加入手續'],['found','成立宣言']])].map(([to,label])=>({view:to,label})),
  messages:[],facts:[],tables:[],forms:[],posts:[],page:0,lastPage:0};
 const denied=text=>({...page,messages:[text]});
 const where=code=>streets.find(t=>t.code===code)?.label??code,who=(code,id)=>streets.find(t=>t.code===code)?.shops.find(s=>s.id===id)?.name??'(不明)';
 const options=()=>streets.flatMap(t=>t.shops.map(s=>({value:t.code+':'+s.id,label:t.label+'　'+s.name})));
 const guilds=()=>[...o.guilds].map(([code,g])=>{const m=o.data.get(code)??{},d=o.defs.get(code);
  return {code,name:g.shortname,dealrate:g.dealrate,feerate:g.feerate,money:m.money??0,income:m.in??0,outgo:m.out??0,atk:m.atk??0,def:m.def??0,
   detail:d?{member:d.member,comment:d.comment,url:d.url,leadt:d.leadt,leader:d.leader,representative:d.officers[here]??0}:null};});
 if(view==='list'){
  const list=guilds(),v=projectGuildHall({review:o.r.hall,street:here,guest:false,actorId:shop.id,shops:world.shops,guilds:list,now,page:Number(arg)});
  page.title=v.mode==='headquarters'?named(shop.guild)+' 本部':'商會櫃台';
  if(v.mode==='forming')return {...page,messages:[shop.shopname+'正在組建商會。','幾分鐘後就會完成，請稍候。','※剛成立時捐款等動作不會生效，請留意。']};
  page.messages.push(v.mode==='headquarters'?'商會的現況如下。':'目前的商會列表。');page.page=v.pageInfo[0];page.lastPage=v.pageInfo[5];
  page.tables.push({title:'',columns:['順位','商會','資金','攻擊力','防禦力','收入','支出','商會內折扣增加率','商會會費費率','會員','評論'],rows:v.rows.map(g=>({link:{view:'detail',arg:g.code},bars:{3:g.attackWidth,4:g.defenseWidth},
   cells:['No.'+g.rank,g.name,money(g.money)+(g.deficit?'（赤字）':''),'','',money(g.income),money(g.outgo),g.dealPercent+'%',g.feePercent+'%',g.member+' '+g.memberCount+'名',g.comment]}))});
  if(v.commandsVisible){
   // inc-info.cgi estimates this period's fee the same way.
   const rate=o.guilds.get(shop.guild).feerate;
   page.messages.push('本期會費（決算時徵收）：'+money(Math.trunc((shop.saletoday??0)*rate/1000))+'／銷售額的 '+rate/10+'%');
   const f=projectGuildCommandForms({review:o.r.forms,street:here,actor:{id:shop.id,status:shop.status,guild:shop.guild,money:shop.money,title:shop.user._so_e??''},guilds:list,stockSeconds:Math.max(0,Math.min(o.streetNow-shop.time,259200))});
   const add=(part,title,make)=>page.forms.push(part.reason?form('',title,'',[],{hint:blocked[part.reason]}):make());
   add(f.fund,'商會捐款',()=>form('fund','商會捐款','捐款',[write('amount','金額（最多 '+money(shop.money-100000)+'）',15)]));
   add(f.break,'商會對抗戰',()=>form('break','商會對抗戰','攻擊',[pick('target','攻擊對象',f.break.targets.filter(t=>t.value).map(({value,label})=>({value,label})))],{hint:'消耗時間：3 小時'}));
   if(f.force)add(f.force,'加強軍備',()=>form('force','加強軍備','強化',[],{hint:'提高攻擊力，消耗 4 分之 1 商會資金。消耗時間：3 小時'}));
  }
  return page;
 }
 if(view==='detail'){
  const d=o.defs.get(arg);page.title='商會詳細';
  if(!d)return denied('這個商會已經不在了。');
  const read=at=>projectGuildDetail({review:o.r.detail,street:here,guest:false,guild:arg,catalog:o.r.catalog,leaderDirectory:streets.find(t=>t.code===d.leadt)?.shops??[],townName:where(d.leadt),now,page:at,
   detail:{name:d.name,url:d.url,appeal:d.appeal,needed:d.needed,leadt:d.leadt,leader:d.leader,representative:d.officers[here]??0},
   shops:world.shops.map(s=>({id:s.id,guild:s.guild,shopname:s.shopname,name:s.name,icon:String(s.icon),title:s.user._so_e??'',comment:s.comment??'',job:0,rankingyesterday:Number(s.rankingyesterday)||0,
    rankingcount:s.rankingcount,foundation:Math.min(s.foundation,now),dignity:s.dignity,point:s.point,showcasecount:s.showcasecount,showcase:s.showcase}))}),v=read(0);
  // One table instead of pages of ten.
  const rows=[...v.rows];for(let at=1;at<=v.pageInfo[5];at++)rows.push(...read(at).rows);
  page.facts=[['正式名稱',d.name],['商會會長',v.leader.name+'（'+v.leader.townName+'）'],['這條街的軍師',v.representative==='不在'?'沒有':v.representative],['商會介紹',d.appeal],['加入條件',d.needed],...(d.url?[['商會首頁',d.url]]:[])].map(([label,value])=>({label,value}));
  page.tables.push({title:'這條街的會員',columns:['點數','店長','職業','頭銜　店名','商品【創業】評論'],rows:rows.map(m=>{const job=world.shops.find(s=>s.id===m.shopId).job||'';
   return {link:null,bars:{},cells:['No.'+m.rank+m.rankLabel+'\n'+m.point,m.ownerName,job?o.r.jobs.get(job)??job:'自由業',m.title+'\n'+m.shopName,'【'+m.foundedLabel.replace('時間',' 小時').replace('日',' 天')+'】'+m.comment],
    member:{shopId:m.shopId,icon:Number(m.icon),job,specialty:Math.max(0,m.itemType??0),goods:m.shelves.filter(Boolean).map(id=>({itemId:id,typeId:o.r.catalog.find(x=>x.no===id).type}))}};})});
  return page;
 }
 if(view==='join'||view==='found'){
  page.title=view==='join'?'加入手續':'成立宣言';
  if(member)return denied('已經加入商會。');
  if(view==='found'){
   if(shop.dignity<GUILD_FOUNDER_DIGNITY)return denied('創立商會需要 '+GUILD_FOUNDER_DIGNITY+' 點以上的爵位。目前不符合條件。');
   page.messages=['新商會會長，打算組建什麼樣的商會？'];
   page.forms.push(form('found','成立宣言','成立',[write('code','商會代碼（半形英文小寫，10 字以內）',10),...profile()],{hint:'需要幾分鐘才會生效'}));return page;
  }
  page.messages=['加入商會必須取得商會會長或者軍師的同意。','請先看想加入的商會的加入條件，再寫信詢問。'];
  const open=[...new Set(readActiveGuildEntryRows({reviewed:o.r.entry,entryText:o.entryText,now}).filter(r=>r.town===here&&r.id===shop.id&&o.defs.has(r.guild)).map(r=>r.guild))];
  for(const code of open)page.forms.push(form('join',named(code),'加入商會',[],{fixed:{code},hint:'可以加入商會。'}));
  if(!open.length)page.messages.push('目前沒有任何商會允許您加入。');
  return page;
 }
 if(!member)return denied('沒有加入商會。');
 if(view==='leave'){
  page.title='退出商會';if(leader)return denied('商會會長是無法退出商會的。');
  page.messages=['想離開商會嗎？','建議在離開前與會員聯絡。'];page.forms.push(form('leave','退出商會','退出商會',[],{confirm:true}));return page;
 }
 if(view==='info'){
  page.title='探偵室';const live=world.period.disk.live;if(!o.guilds.has(shop.guild))return denied('商會尚在組建中。');
  const v=projectGuildIntelligence({review:o.r.info,actorId:shop.id,shops:world.shops,guild:{code:shop.guild,name:named(shop.guild),money:o.data.get(shop.guild)?.money??0},log0:live['log0.cgi']?.bytes??'',log1:live['log1.cgi']?.bytes??'',page:Number(arg)});
  page.messages=['收集'+v.guildName+'的情報。','目前情報收集等級為 '+v.level+'。'];page.page=v.pagination.page;page.lastPage=v.pagination.max;
  const rows=v.rows.filter(x=>x.message);if(!rows.length)page.messages.push('沒有資料');
  else page.tables.push({title:'',columns:['時間','店名','內容'],rows:rows.map(x=>({link:null,bars:{},cells:[x.time,x.shopName,x.message]}))});
  return page;
 }
 if(view==='room'){
  const file=o.port.read(roomFile(shop.guild)),v=projectGuildBoardView({review:o.r.roomView,actor:shop,definition:{code:shop.guild,name:named(shop.guild)},boardBytes:file.status==='present'?file.bytes:'',page:Number(arg),nowSeconds:now});
  page.title='戰情室';page.messages=['可以在這裡找到來自會員的訊息。'];page.posts=v.rows.map(({no,icon,town,shopname,name,timeLabel,message})=>({no,icon,street:town,shopName:shopname,ownerName:name,time:timeLabel,message}));
  ({page:page.page,lastPage:page.lastPage}=pageOf(file.status==='present'?file.bytes.split('\n').length-1:0,arg,10));
  page.forms.push(form('post','發表訊息','發表',[write('message','內容（180 字以內）',180)]));return page;
 }
 page.title={office:'辦公室',staff:'人事室',permit:'加入許可'}[view];
 if(view==='office'){
  if(!leader)return denied('只有商會會長可以進行變更');
  page.messages=['會長，您對商會的未來有什麼打算呢？','商會代碼：'+shop.guild];
  page.forms.push(form('edit','變更商會資料','變更',[write('url','商會首頁（60 字以內，可留空）',60,own.url),...profile(own),
   ...streets.map(t=>({...pick('officer '+t.code,'軍師：'+t.label,[{value:'',label:'－－－－'},...t.shops.map(s=>({value:String(s.id),label:s.name}))]),value:String(own.officers[t.code]??'')}))],{hint:'每個街道最多 1 名軍師。需要幾分鐘才會生效。'}));return page;
 }
 if(!staff)return denied('只有商會會長與這條街的軍師可以使用。');
 if(view==='staff'){
  page.messages=['在人事室中，可以授予成員頭銜或進行解僱。','但是，僅限於這個城鎮的成員。'];
  const members=world.shops.filter(s=>s.guild===shop.guild).map(s=>({value:String(s.id),label:s.shopname}));
  page.forms.push(form('title','授予頭銜','命名',[pick('targetId','會員',members),write('title','頭銜（20 字以內，留空即取消）',20)]),form('fire','逐出商會','逐出商會',[pick('targetId','會員',members)],{confirm:true}));return page;
 }
 page.messages=['要允許誰加入商會呢？','請注意，一旦獲得許可就不能撤回。'];
 page.forms.push(form('grant','加入許可','同意加入商會',[pick('shop','店鋪',options())]));
 const rows=readActiveGuildEntryRows({reviewed:o.r.entry,entryText:o.entryText,now}).filter(r=>r.guild===shop.guild);
 if(rows.length)page.tables.push({title:'',columns:['店名','所屬街道','有效期限'],rows:rows.map(r=>{const left=r.tm-now,h=Math.trunc(left/3600),m=Math.trunc(left%3600/60);return {link:null,bars:{},cells:[who(r.town,r.id),where(r.town),h?h+' 小時'+(m?' '+m+' 分':''):m+' 分']};})});
 return page;
}
