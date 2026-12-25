/** Original lord.cgi public fiscal/military view, distinct from lord-f authority. */
import {createHash} from 'node:crypto';
import {parseArmyFile} from './original-r4-army-files.mjs';
import {reviewLordGuard,describeLordGuard} from './original-r4-lord-guard.mjs';
const reviews=new WeakMap(),fail=m=>{throw new RangeError('R4 lord views: '+m)};
const int=Number.isSafeInteger,nat=n=>int(n)&&n>=0,id=n=>nat(n)&&n>0,text=x=>typeof x==='string';
export function reviewLordViews(sources){
 const pins={public:'e830d66e520801bd0d75f778a93e17786e7c9fe1',army:'cd29bcbfe52bac84794c4c79426bd559d7616d85',detail:'9a83d26fb29edee4032958f1e6de837a250f3384',custom:'93d7f77df648df0c46e5dca4763afd3d2c48654b',func:'e7a8add7b0291901e71fe797783b664dff1568a0',config:'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'};
 for(const [k,sha] of Object.entries(pins)){const s=sources?.[k];if(!text(s)||createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex')!==sha)fail('source drift '+k);}
 const guard=reviewLordGuard({view:sources.office,command:sources.command,calc:sources.calc,config:sources.config});
 const token=Object.freeze({committable:false});reviews.set(token,guard);return token;
}
const dignity=n=>n===0?'':['平民','士爵','子爵','伯爵','侯爵','公爵','大公'][[1,2,4,8,16,32].filter(x=>n>=x).length];
const portrait=s=>({kind:'player',id:s.id,name:s.name,shopname:s.shopname,icon:s.icon,dignity:dignity(s.dignity),comment:s.comment});
const npc=rebel=>({kind:'npc',id:null,name:'バルバロス',shopname:'山賊',icon:'bal',dignity:'',comment:rebel?'領主の弱兵など相手にならんぞ！ぐわっはっは！':'この街はオレの物だ。ぐわっはっは！'});
const field=(type,name,value=null,size=null)=>({type,name,value,size});
const hidden=(name,value)=>field('hidden',name,String(value));
const submit=label=>field('submit',null,label);
const select=(name,options)=>({type:'select',name,options});
const form=(route,fields,extra={})=>({action:'action.cgi',route,fields,...extra});
export function projectLordPublicView({review,shops,town,actorId=null,guest=false,taxRate,people,userCount,armyBytes='\n\n',rebellion=false,mobile=false,terms=['\\','','円','サラ金生活']}){
 if(!reviews.has(review)||!Array.isArray(shops)||!town||!nat(taxRate)||taxRate>40||!nat(people)||!nat(userCount)||typeof guest!=='boolean'||typeof rebellion!=='boolean'||typeof mobile!=='boolean'||!Array.isArray(terms)||terms.length!==4||!terms.every(text))fail('trusted current town context');
 for(const k of ['leader','devem','safem','army','robina','robinb'])if(!nat(town[k]))fail('town '+k);
 for(const k of ['money','in','out','develop','safety'])if(!int(town[k]))fail('town '+k);
 if(town.rebel!==undefined&&!nat(town.rebel))fail('town rebel');
 const local=new Map();
 for(const s of shops){if(!s||!id(s.id)||local.has(s.id)||!text(s.name)||!text(s.shopname)||!text(s.comment)||!nat(s.dignity)||!nat(s.icon)||!['',0,1,2,'0','1','2'].includes(s.taxmode)||!(s.army===undefined||nat(s.army)))fail('canonical ordered DT');local.set(s.id,s);}
 if(!guest&&!local.has(actorId))fail('actor not active');
 const army=parseArmyFile(armyBytes,shops.map(s=>s.id)),leader=local.get(town.leader);
 const unitUpkeep=200-Math.trunc(town.safety/100),upkeep=town.army*unitUpkeep,guard=town.army+town.robina;
 const threshold=24000*userCount+100000+town.develop*30+town.safety*20;
 const purpose=taxRate<20?'人民解放':upkeep*2>town.devem+town.safem?'軍事重視':'内政重視';
 const trend=people>threshold+10000?'(↓衰退)':people>threshold-10000?'(→停滞)':'(↑発展)';
 const money=n=>{if(!int(n))fail('money overflow');return terms[0]+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',')+terms[1]};
 const armyBar=(n,color)=>({count:n,label:n+'人',filled:Math.min(100,Math.trunc(n/500)),empty:100-Math.min(100,Math.trunc(n/500)),color,mobile});
 const rankBar=n=>({label:Math.trunc(n/100)+'%',filled:Math.max(0,Math.trunc(n/100)),empty:100-Math.max(0,Math.trunc(n/100)),mobile});
 const result={committable:false,leader:leader?portrait(leader):npc(false),fiscal:{people:Math.trunc(people/10),trend,purpose,money:money(town.money),taxRate,taxBar:{label:taxRate+'%',filled:taxRate*2,empty:100-taxRate*2,mobile},income:money(town.in),expense:money(town.out),develop:rankBar(town.develop),safety:rankBar(town.safety),developmentBudget:money(town.devem),safetyBudget:money(town.safem),freeShops:shops.filter(s=>Number(s.taxmode)===1).map(s=>s.shopname),doubleShops:shops.filter(s=>Number(s.taxmode)===2).map(s=>s.shopname)},military:{guard:armyBar(guard,'b'),upkeep:money(upkeep),unitUpkeep,status:rebellion?'反乱':'平穏',rebel:null,rebelLeader:null},forms:[]};
 if(rebellion){
  const riots=new Set(army.riotIds),rows=shops.map(s=>({s,army:riots.has(s.id)?army.armyById[s.id]??0:s.army??0})).sort((a,b)=>b.army-a.army);
  const strongest=rows[0]?.s.id===town.leader?rows[1]??{s:shops[0],army:0}:rows[0]; // $DT[undef] is the first row
  const total=(town.rebel??0)+town.robinb+army.riotIds.reduce((n,i)=>n+(army.armyById[i]??0),0);
  if(!nat(total))fail('rebel total overflow');
  result.military.rebel=armyBar(total,'r');
  if(town.robinb>(strongest?.army??0))result.military.rebelLeader=npc(true);
  else if(strongest)result.military.rebelLeader=portrait(strongest.s);
  else fail('undefined original rebel leader display');
 }
 if(!guest&&actorId===town.leader)result.forms.push(form('lord-f',[hidden('key','lord-f'),hidden('form','plus'),submit('政務を執り行う')]));
 return result;
}
/** Normal member office, source guard description is reused without duplicating transaction rules. */
export function projectLordOfficeView({review,fixture}){
 if(!reviews.has(review))fail('review required');
 const q=describeLordGuard({reviewed:reviews.get(review),fixture});
 const prefix=mode=>[hidden('key','lord-s'),hidden('mode',mode)];
 const shops=fixture.shops.map(s=>({value:s.id,label:s.shopname}));
 const result={committable:false,quote:q,forms:[
  form('lord-s',[...prefix('inside'),field('text','taxrate',String(q.taxRate),5),field('text','devem',String(q.devem),10),field('text','safem',String(q.safem),10),submit('以上の内容で決定')]),
  form('lord-s',[...prefix('taxside'),select('tg',shops),select('md',[{value:'normal',label:'通常'},{value:'free',label:'免除'},{value:'double',label:'２倍'}]),submit('設定する')]),
  form('lord-s',[...prefix('treset'),submit('リセットする')])],messages:[]};
 if(q.canExpose)result.forms.push(form('lord-s',[...prefix('expose'),select('tg',shops),submit('取り締まる')],{cost:1000000}));
 else result.messages.push({rebellion:'反乱中のため実行できません',army:'取り締まりに必要な兵士数が足りません',funds:'費用が足りません'}[q.exposeReason]);
 for(const [mode,enabled,opts,label,unitCost] of [['outside',q.canHire,q.hireOptions,'増強する',1200],['outdel',q.canFire,q.fireOptions,'解雇する',0]]){
  if(enabled)result.forms.push(form('lord-s',[...prefix(mode),select('cnt1',[{value:0,label:'',selected:true},...opts.map(x=>({value:x.count,label:x.label}))]),field('text','cnt2',null,7),submit(label)],{unitCost}));
 }
 return result;
}
