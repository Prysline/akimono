/** slime.cgi, slime-l.cgi and slime-s.cgi for a signed-in owner. Dragons,
 * races and their clock are files all streets share; money only ever goes to
 * the payment file of a street, which its next settlement reads. The rules are
 * the reviewed arena modules; this picks their files, dice and words. */
import {reviewScopedDragonWriteRequest,parseScopedDragonWriteRequest,materializeScopedDragonWriteRequest} from './b-dragon-write-request-scope.mjs';
import {reviewScopedDragonClockInitialization,materializeScopedDragonClockInitializationEffect} from './b-dragon-clock-initialization-scope.mjs';
import {reviewScopedDragonTraining,materializeScopedDragonTrainingEffect} from './b-dragon-training-scope.mjs';
import {reviewScopedDragonRaceClosure,materializeScopedDragonRaceClosureEffect} from './b-dragon-race-closure-scope.mjs';
import {reviewScopedDragonRaceProgress,materializeScopedDragonRaceProgressEffect} from './b-dragon-race-progress-scope.mjs';
import {reviewScopedDragonRaceFinish,materializeScopedDragonRaceFinishEffect} from './b-dragon-race-finish-scope.mjs';
import {reviewDragonDispatchSources,projectDragonDispatch} from './original-r4-dragon-dispatch.mjs';
import {reviewDragonNews,projectDragonNews} from './original-r4-dragon-news.mjs';
import {reviewDragonPublicView,projectDragonPublicView,reviewDragonOwnerJockey,projectDragonOwnerJockey} from './original-r4-dragon-public-view.mjs';
import {reviewDragonOwnerFacilityView,projectDragonOwnerFacilityView} from './original-r4-dragon-owner-facility-view.mjs';
import {reviewDragonOwnerDetailView,projectDragonOwnerDetailView} from './original-r4-dragon-owner-detail-view.mjs';
import {createArenaWords} from './original-r4-arena-words.mjs';
const LOGS=['dra-log0','dra-log1','dra-log2'],CLOCK='dr-last',SPACE='common-files';
export const ARENA_FILES=Object.freeze([CLOCK,'dra-dr','dra-pr','dra-rc','dra-st','dra-jk','dra-rd0','dra-rd1','dra-rlog0','dra-rlog1',...LOGS]);
const modes={'ranch-new':'rcedit','stable-new':'stedit','stable-large':'stedit','jockey-new':'jkedit','dragon-new':'dredit',ent:'dredit',torace:'dredit',retire:'predit',preg:'predit'};
/** Views that go through slime.cgi and so move the clock; the rest only read. */
const main=new Set(['news','race','ranch','stable','jockey','dragon','parent']);
const lists={schedule:'sche',dragons:'dra',parents:'pr',ranches:'rc',stables:'st',jockeys:'jk'};
export const isArenaView=(view,number)=>Number.isSafeInteger(number)&&number>=0&&(['news',...Object.keys(lists)].includes(view)||['race','entries'].includes(view)&&number<2||
  ['ranch','stable','jockey'].includes(view)&&number===0||['dragon','parent'].includes(view)&&number>0);
const reviews=new WeakMap();
export function reviewOwnerArena(s){
  const shared={config:s.config,auth:s.auth,wrapper:s.edit,dragon:s.dragon,readA:s.readA,readB:s.readB,readC:s.readC,writer:s.writer,pay:s.log,log:s.log,name:s.name,detail:s.detail,parentView:s.parent};
  const page={...shared,wrapper:s.main,list:s.list,status:s.race,page:s.page,time:s.time,info:s.news,jock:s.jockey,stable:s.stable,ranch:s.ranch,pr:s.parent};
  const name=/@NG_SHOP_NAME\s*=\s*qw\(([^)]+)\)/.exec(s.config);if(!name)throw new RangeError('R4 arena: source name list');
  const token=Object.freeze({committable:false});
  reviews.set(token,{ngNames:name[1].trim().split(/\s+/),words:createArenaWords(s.coreWords,s.newsWords),
    write:reviewScopedDragonWriteRequest({facility:{...shared,ranch:s.ranchEdit,stable:s.stableEdit,jockey:s.jockeyEdit},purchase:{...shared,handler:s.dragonEdit,reader:s.readB},entry:{...shared,handler:s.dragonEdit},parent:{...shared,handler:s.parentEdit}}),
    start:reviewScopedDragonClockInitialization(page),training:reviewScopedDragonTraining({...page,handler:s.trainingStep}),
    closure:reviewScopedDragonRaceClosure({...page,handler:s.raceStep}),progress:reviewScopedDragonRaceProgress({...page,handler:s.raceStep}),finish:reviewScopedDragonRaceFinish({...page,handler:s.raceStep}),
    dispatch:reviewDragonDispatchSources(page),news:reviewDragonNews(page),public:reviewDragonPublicView(page),jockey:reviewDragonOwnerJockey(page),facility:reviewDragonOwnerFacilityView(page),detail:reviewDragonOwnerDetailView(page)});
  return token;
}
const bytes=f=>f.status==='present'?f.bytes:null;
const rowsOf=f=>(bytes(f)??'').split('\n').slice(0,-1).map(line=>line.split(','));
/** How often the source rolls depends on what it rolls: ask with ever more of
 * the same dice until the exact number was used. */
function withDice(random,run){
  const dice=[],roll=n=>{while(dice.length<n)dice.push(random());return dice.slice(0,n);};
  let low=0,high=Infinity;
  for(let n=0;;){
    try{return run(roll(n));}
    catch(error){
      if(!(error instanceof RangeError))throw error;
      if(/insufficient RNG draws|missing source RNG|insufficient source draws|unreviewed RNG$/.test(error.message))low=n+1;
      else if(/unused (RNG|source)|unreviewed draw or schedule result/.test(error.message))high=n-1;
      else throw error;
      if(low>high||n>1e6)throw error;
    }
    n=high===Infinity?Math.max(low,2*n):(low+high)>>1;
  }
}
const scopeOf=({world,street,now})=>({worldId:world.worldId,streetId:world.streetId,revision:world.revision,observedAtSeconds:now,namespace:SPACE,version:0,sourceStreetCode:street});
const pick=(read,names)=>Object.fromEntries(names.map(n=>[n,read(n)]));
/** One effect as the files it leaves behind; null removes a file. */
function changesOf(operations,read,now){
  const next={},file=n=>Object.hasOwn(next,n)?next[n]:(f=>f.status==='present'?{bytes:f.bytes,mtime:f.mtime}:null)(read(n));
  for(const o of operations){
    if(o.kind==='write-stage')next[o.file]={bytes:o.bytes,mtime:now};
    else if(o.kind==='append-live')next[o.file]={bytes:(file(o.file)?.bytes??'')+o.bytes,mtime:now};
    else if(o.kind==='rename-live'){next[o.to]=file(o.from);next[o.from]=null;}
    else if(o.kind==='unlink-live')next[o.file]=null;
    // A prize for a shop that is gone reaches nobody: no settlement reads it.
    else if(!['draw','quarantine-payment-evidence','common-commit','common-unlock'].includes(o.kind))throw new RangeError('R4 arena: unknown effect '+o.kind);
  }
  return next;
}
/** What slime.cgi does before it shows a page: at most one due step. */
export function stepOwnerArena({review,world,actor,read,street,streets,now,random}){
  const r=reviews.get(review),clock=read(CLOCK),base={world,commonScope:{namespace:SPACE,version:0,sourceStreetCode:street},observedAtSeconds:now,prelockDrLast:clock};
  if(clock.status==='absent'){
    const {revision:unused,...requestScope}=scopeOf({world,street,now});delete requestScope.observedAtSeconds;
    const e=materializeScopedDragonClockInitializationEffect({review:r.start,requestScope,common:{...requestScope,observedAtSeconds:now,files:{[CLOCK]:clock}},observedAtSeconds:now,prelockDrLast:clock});
    if(!e.ok)throw new RangeError('R4 arena: clock');
    return changesOf(e.operations,read,now);
  }
  const due=projectDragonDispatch({review:r.dispatch,now,drTime:timesOf(clock)});
  if(due.dispatch==='none')return null;
  const activeByStreet=Object.fromEntries(streets.map(t=>[t.code,t.shops.map(s=>s.id)]));
  const race=due.raceCode===null?null:(rowsOf(read('dra-rd'+due.raceCode))[0]??['0'])[0],payees=new Set(due.dispatch==='training'||race==='4'?rowsOf(read('dra-dr')).map(f=>f[5]):[]);
  if(due.dispatch==='training')for(const f of rowsOf(read('dra-st')))payees.add(f[3]);
  // Fees and prizes need every street concerned; until then the arena waits.
  if([...payees].some(t=>!Object.hasOwn(activeByStreet,t)))return null;
  const [token,run,names]=due.dispatch==='training'?[r.training,materializeScopedDragonTrainingEffect,[CLOCK,'dra-dr','dra-st','dra-rc',...LOGS]]:
    race==='0'?[r.closure,materializeScopedDragonRaceClosureEffect,[CLOCK,'dra-dr','dra-jk','dra-rd0','dra-rd1','dra-rlog0','dra-rlog1',...LOGS]]:
    race==='4'?[r.finish,materializeScopedDragonRaceFinishEffect,[CLOCK,'dra-rd0','dra-rd1','dra-rlog0','dra-rlog1','dra-dr','dra-jk','dra-rc','dra-st',...LOGS]]:
    [r.progress,materializeScopedDragonRaceProgressEffect,[CLOCK,'dra-rd0','dra-rd1','dra-rlog0','dra-rlog1']];
  const {worldId,streetId,revision}=world,shop=world.shops.find(s=>s.id===actor.shopId);
  const common={...scopeOf({world,street,now}),files:pick(read,[...names,...[...payees].map(t=>'drapay-'+t)]),activeByStreet};
  const e=withDice(random,draws=>run({...base,review:token,admission:{worldId,streetId,revision,kind:'player',shopId:shop.id,ownerName:shop.name},common,draws,translate:r.words.say}));
  if(!e.ok)throw new RangeError('R4 arena: due step');
  return changesOf(e.operations,read,now);
}
function timesOf(clock){
  const m=/^@DRTIME=\((\d+),(\d+),(\d+)\);\n1;\n$/.exec(bytes(clock)??'');
  if(!m)throw new RangeError('R4 arena: clock file');
  return m.slice(1).map(Number);
}
export function isArenaCommand(command){
  try{return Object.hasOwn(modes,command?.kind)&&(typeof command.name!=='string'||command.name.length<=200)&&Boolean(parseScopedDragonWriteRequest({mode:modes[command.kind],body:{expectedRevision:0,command}}));}
  catch{return false;}
}
const refusals=[[/insufficient money$/,'funds'],[/invalid (or unreviewed )?name$/,'name'],[/(dragon|facility) capacity$/,'capacity'],[/already owned$/,'owned'],[/one current ranch required$/,'ranch'],
  [/too early to enlarge$/,'early'],[/facility level cap$/,'level'],[/race closed or unreviewed header$/,'closed'],[/dragon currently racing$/,'racing'],[/requires no prior prize$/,'prize'],
  [/jockey not in current source form$/,'jockey'],[/normal retire form or confirmation denied$/,'retire'],[/normal breeding form denied$/,'breed'],[/(dragon not owned|stable not owned|stable not in current source form|duplicate race entry)$/,'gone']];
/** {refusal} when slime-s.cgi would not do it, otherwise the changed files. */
export function projectOwnerArena({review,world,actor,read,street,now,random,command}){
  const r=reviews.get(review),k=command.kind,shop=world.shops.find(s=>s.id===actor.shopId),payment='drapay-'+street;
  const names=k==='ranch-new'?['dra-rc',payment,...LOGS]:k==='stable-new'||k==='stable-large'?['dra-st',payment,...LOGS]:k==='jockey-new'?['dra-jk',payment,...LOGS]:k==='dragon-new'?['dra-rc','dra-dr',payment]:
    k==='ent'?['dra-dr','dra-st']:k==='torace'?['dra-dr','dra-st','dra-rc','dra-rd'+command.rcode,...(command.jock?['dra-jk']:[])]:['dra-dr','dra-pr',...(k==='retire'?LOGS:[])];
  const run=draws=>materializeScopedDragonWriteRequest({review:r.write,mode:modes[k],body:{expectedRevision:world.revision,command},world,
    actor:{worldId:world.worldId,streetId:world.streetId,revision:world.revision,shopId:shop.id,ownerName:shop.name},commonScope:{namespace:SPACE,version:0,sourceStreetCode:street},
    common:{...scopeOf({world,street,now}),files:pick(read,names)},observedAtSeconds:now,draws,checkNGName:name=>r.ngNames.some(s=>name.includes(s))});
  const fixed={'ranch-new':0,'stable-new':3,'stable-large':0,'jockey-new':2,'dragon-new':10,ent:0,torace:0}[k];
  try{
    const e=fixed===undefined?withDice(random,run):run(Array.from({length:fixed},random));
    if(!e.ok)throw new RangeError('R4 arena: command');
    return {changes:changesOf(e.operations,read,now)};
  }catch(error){
    const refusal=error instanceof RangeError&&refusals.find(([pattern])=>pattern.test(error.message));
    if(!refusal)throw error;
    return {refusal:refusal[1]};
  }
}
const columns={race:['枠番','名前','年齢','性別','ハンデ','牧場','厩舎','騎手','総賞金','脚質','人気','通過タイム'],entries:['名称','年齢','性別','スピ','勝負','瞬発','パワ','体調','体重','距離適性'],
  dragons:['名称','年齢','性別','スピ','勝負','瞬発','パワ','体調','体重','距離適性','総賞金','成績'],parents:['名称','年齢','性別','スピ','勝負','瞬発','パワ','健康','柔軟','距離適性','総賞金','成績'],
  ranches:['名称','所属','創立','平均賞金','総賞金','成績'],stables:['名称','方針','調教','体調','体重','コース','併竜','坂路','ダート','温泉','繋養','成績'],jockeys:['名前','勤続','逃先','差追','成績','特殊能力','出走']};
const kinds={'rcedit new':'ranch-new','stedit new':'stable-new','stedit large':'stable-large','jkedit new':'jockey-new','dredit new':'dragon-new','dredit ent':'ent','dredit torace':'torace','predit retire':'retire','predit preg':'preg'};
const optionLabels=new Set(['emp','lar','fm','dist','rcode','str']);
/** One page as titles, tables, notices and forms in the frozen words. */
export function readOwnerArena({review,world,actor,read,street,streets,now,view,number}){
  const r=reviews.get(review),{say,cell,news,commentary}=r.words,file=n=>bytes(read(n)),drTime=read(CLOCK).status==='present'?timesOf(read(CLOCK)):null;
  const activeShopIds=world.shops.filter(s=>s.status===1).map(s=>s.id),owner={now,street,activeShopIds,actorId:actor.shopId};
  const out={ok:true,code:'OWNER_ARENA',shopId:actor.shopId,view,number,title:'',messages:[],tables:[],notices:[],forms:[],bars:[],news:[],commentary:[],weather:null,page:0,lastPage:0};
  const amount=n=>Number(n).toLocaleString('en-US')+' G',arg=a=>typeof a==='number'?a>=1000?amount(a):String(a):cell(a);
  const phrase=m=>say(m.key,...m.args.map(arg)).replace(/<\/?b>/g,'');
  // The first cell is a name a player chose, except in the race calendar.
  const table=(title,heads,rows,names=[0],moneyAt=-1)=>out.tables.push({title,columns:heads.map(h=>say(h)),rows:rows.map(x=>({
    cells:x.cells.map((c,i)=>names.includes(i)?c:i===moneyAt?amount(c):cell(c)),image:x.imageKey??null,link:x.link?{view:x.link.mode==='pr'?'parent':'dragon',number:x.link.dr}:null}))});
  const form=f=>out.forms.push({title:say(f.titleKey),kind:kinds[f.mode+' '+f.code],fixed:f.hidden??{},hint:f.confirmation?say(f.confirmation.hintKey):null,submit:say(f.submitKey),
    fields:f.fields.map(x=>({name:x.name,options:x.type==='select'?x.options.filter(o=>o.value!==null).map(o=>({value:o.value,label:optionLabels.has(x.name)||o.value===0?say(o.label):o.label})):null})),
    advice:f.advice.filter(a=>!a.key.startsWith('名前は，')).map(phrase)});
  if(view==='news'){
    const v=projectDragonNews({reviewed:r.news,log0:file('dra-log0'),log1:file('dra-log1'),mobile:false,page:number});
    out.title=say('あきスポ');out.page=v.pageInfo[0];out.lastPage=v.pageInfo[5];
    out.news=v.empty?[]:v.entries.map(e=>({time:e.dateLabel,category:e.category&&say(e.category),text:news(e.sourceMessage)}));
  }else if(view==='race'){
    const v=projectDragonPublicView({review:r.public,mode:'status',now,street,activeShopIds,files:{race:file('dra-rd'+number),commentary:file('dra-rlog'+number)},code:number,drTime});
    out.title=say(v.term);out.weather=v.weatherImageKey;out.commentary=commentary(file('dra-rlog'+number)??'');
    out.messages=[cell(v.statusLabel),cell(v.nextLabel),say(v.race.name)+'（'+say(v.race.rank)+'）'+say(v.race.field)+v.race.distance+'km',
      say('定員')+' '+v.race.capacity+'　'+say('ハンデ')+' '+cell(v.race.handicapLabel)+'　'+say('賞金')+' '+cell(v.race.prizeLabel)];
    table('',columns.race,v.rows,[1,5,6,7]);
  }else if(view==='entries'){
    const v=projectDragonPublicView({review:r.public,mode:'rd',now,street,activeShopIds,files:{race:file('dra-rd'+number),dra:file('dra-dr')},code:number});
    out.title=say('出走竜詳細');table('',columns.entries,v.rows);
  }else if(Object.hasOwn(lists,view)){
    const mode=lists[view],source={dra:'dra-dr',pr:'dra-pr',rc:'dra-rc',st:'dra-st',jk:'dra-jk'}[mode];
    const v=projectDragonPublicView({review:r.public,mode,now,street,activeShopIds,files:source?{[mode]:file(source)}:{},page:number,drTime,townNames:Object.fromEntries(streets.map(t=>[t.code,t.label]))});
    out.title=say({schedule:'スケジュール',dragons:'競争竜一覧',parents:'隠居竜一覧',ranches:'牧場一覧',stables:'厩舎一覧',jockeys:'騎手一覧'}[view]);
    if(view==='schedule'){
      out.messages=v.clockRows.map(x=>cell(x.cells[0])+'　'+x.cells[1]);
      for(const g of v.raceGroups)out.tables.push({title:say('%1開催日程',say(g.term)),columns:[say('名称'),say('ランク'),say('ハンデ'),say('馬場種'),say('坂'),say('距離'),...['１','２','３'].map(n=>say('%1着賞金',n)),say('定員')],
        rows:g.rows.map(x=>({cells:x.cells.map(cell),image:null,link:null}))});
    }else{table('',columns[view],v.rows,view==='ranches'?[0,1]:[0]);out.page=v.pageInfo[0];out.lastPage=v.pageInfo[5];}
  }else if(view==='jockey'){
    const v=projectDragonOwnerJockey({...owner,review:r.jockey,jockeyFile:file('dra-jk')});
    out.title=say('騎手');
    // The last reason only shows when no jockey can be hired.
    if(v.row)table('',columns.jockeys,[v.row]);else out.messages=v.messages.map(m=>say(m));
    if(v.form)form({mode:v.form.mode,code:v.form.code,titleKey:'騎手雇用',submitKey:v.form.submit,fields:[{name:'name',type:'text'}],
      advice:[{key:'騎手を雇用するには，資金<b>%1</b>がかかります。',args:[v.form.cost]},{key:'騎手は全体で <b>%1</b>人の定員があり，満員になると雇用できません。',args:[v.form.capacity]}]});
  }else if(view==='ranch'||view==='stable'){
    const v=projectDragonOwnerFacilityView({...owner,review:r.facility,mode:view,files:{st:file('dra-st'),rc:file('dra-rc'),dra:file('dra-dr'),pr:file('dra-pr')}});
    out.title=say(v.titleKey);out.messages=v.intro?v.intro.messages.map(phrase):[];
    for(const t of v.tables)table(t.key===view?'':say(t.key,...(t.titleArgs??[]).map(a=>say(a))),t.columns,t.rows,[0],t.rows[0]?.moneyCells?.[0].index);
    out.notices=v.notices.map(x=>say(x.sectionKey)+'：'+phrase(x.message));v.forms.forEach(form);
  }else{
    let v;
    try{v=projectDragonOwnerDetailView({...owner,review:r.detail,mode:view==='dragon'?'detail':'pr',dr:number,files:{dra:file('dra-dr'),pr:file('dra-pr'),st:file('dra-st'),jk:file('dra-jk')}});}
    catch(error){if(/bad request/.test(error.message))return null;throw error;}
    out.title=v.summary.cells[0];table('',v.summary.columns,[v.summary],view==='dragon'?[0,4]:[0]);
    out.bars=v.bars.map(b=>({label:say(b.key),text:cell(b.label.trim()),parts:b.segments.filter(p=>p.imageKey!=='t.gif').map(p=>Math.max(0,Math.min(100,p.width)))}));v.forms.forEach(form);
  }
  return out;
}
export const arenaViewMoves=view=>main.has(view);
