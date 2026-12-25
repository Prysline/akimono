/** Original palace task configuration and guarded local player transition.
 * Uses the existing reviewed shop score, shared TownData wire and server
 * command-draw policy. Does not authorize guilds, armies or multi-shop play.
 * The HTTP/CAS/history owner must verify the whole successor.
 */
import {MAX_GOODS_ID,isGoodsCount} from './platform/street-rule-profiles.mjs';
import {createHash} from 'node:crypto';
import {calculateSourceShopPoint} from './original-period-solo-sort.mjs';
import {getTownData,setTownData} from './original-r4-town-files.mjs';
import {sourceCommandDraws} from './local-source-command-draws.mjs';
export const PALACE_COMMAND='complete-palace-mission';
const pins={viewSource:'e197a6f05c6d155e3a38aadebf92682a4b20b565',
  handlerSource:'f3a918d6fcffd435e478dce53b812a89c1429ef2',
  configSource:'d8ccf91ccb8978c2de542d5a19db59ca168ec47e',
  readSource:'e7a8add7b0291901e71fe797783b664dff1568a0'};
/** Each street has its own list of tasks. The udon street's is still in
 * Japanese; the wording is the one of its frozen locale/zh_TW.po. */
const taskLists={[pins.configSource]:{count:6},
  '399dafc49cc4021c72ed5ae1dee896dd36d606ca':{count:7,wording:{'余は，いまグルメに凝っていてな。珍味を食したいと思っておるのじゃ。':'朕現在對美食很著迷。希望能吃點稀奇的食物。',
    'ずっと食べたいと思っているのじゃが，この身では博多には行けぬ。':'我一直想吃，但我一個人去不了博多。',
    '我が国には，その日の食べ物すらままならない子供たちがおるのじゃ。':'我們國家有一些孩子都沒有飯吃。'}},
  'be9d45df629b040e34253813e6c400be71bc5d8a':{count:5,wording:{'王室所有の船が台風で破損してしまい，修復のための材料が必要じゃ。':'一艘皇家船在颱風中受損，需要維修材料。',
    '最近，王室の財宝を狙う盗賊が現れているようじゃ。':'最近好像有盜賊瞄準皇家寶物。',
    '我が国の民には，その日のパンも食べられない子どもがおるのじゃ。':'在我們的人民中，有些孩子甚至連麵包都吃不到。',
    '我が国の民を元気付けるため，ラム酒を振る舞いたいと思っておる。':'我想提供蘭姆酒來振作我的人民。'}}};
const fail=m=>{throw new RangeError('R4 palace: '+m)};
const reviews=new WeakSet();
const safe=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,k)=>plain(x)&&Object.keys(x).sort().join(',')===k;
export function reviewOriginalPalaceRules(sources){
  if(!exact(sources,Object.keys(pins).sort().join(',')))fail('exact source set required');
  let list;
  for(const [k,sha] of Object.entries(pins)){
    const s=sources[k],hash=typeof s==='string'?createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex'):null;
    if(k==='configSource'?!Object.hasOwn(taskLists,hash):hash!==sha)fail('source drift '+k);
    if(k==='configSource')list=taskLists[hash];
  }
  const rows=[...sources.configSource.matchAll(/^\(\$msg\[(\d+)\],\$itemno\[(\d+)\],\$count\[(\d+)\]\)=\(l\('([^']*)'\),(\d+),(\d+)\);$/gm)];
  const threshold=Number(sources.configSource.match(/^\$deny_point=(\d+);$/m)?.[1]);
  if(rows.length!==list.count||list.wording&&rows.some(row=>!Object.hasOwn(list.wording,row[4]))||threshold!==20000||rows.some((row,i)=>row.slice(1,4).some(n=>Number(n)!==i)||!safe(Number(row[5]),1)||Number(row[5])>MAX_GOODS_ID||!safe(Number(row[6]),1)))fail('unreviewed palace configuration');
  const r=Object.freeze({source:'r4-frozen-palace-mission.v1',threshold,
    tasks:Object.freeze(rows.map((row,index)=>Object.freeze({index,message:list.wording?.[row[4]]??row[4],itemId:Number(row[5]),count:Number(row[6])})))});
  reviews.add(r);return r;
}
const isTaskIndex=(reviewed,raw)=>/^\d$/.test(raw)&&Number(raw)<reviewed.tasks.length;
function check(r){if(!reviews.has(r))fail('source review required')}
export function validatePalaceTown({reviewed,townReview,town}){
  check(reviewed);
  // DTtown is separate from STATE city fields and DTevent. Only evt is
  // currently reviewed in the independent player runtime.
  if(!plain(town)||Object.keys(town).some(k=>k!=='evt')||
     (Object.hasOwn(town,'evt')&&(typeof town.evt!=='string'||!isTaskIndex(reviewed,town.evt))))fail('unreviewed shared palace town wire');
  const raw=getTownData({reviewed:townReview,town,key:'evt'});
  if(raw!==''&&!isTaskIndex(reviewed,raw))fail('invalid mission index');
  return raw===''?0:Number(raw);
}
export function describeOriginalPalace({reviewed,townReview,world}){
  check(reviewed);
  const index=validatePalaceTown({reviewed,townReview,town:world.period?.disk?.townData});
  if(world.shops.length===0)return null;
  if(world.shops.length!==1||world.shops[0].id!==1||world.shops[0].status!==1)fail('single active source shop required');
  return describePalaceShop(reviewed,world.shops[0],index);
}
function describePalaceShop(reviewed,shop,index){
  const task=reviewed.tasks[index];
  if(!Array.isArray(shop.item)||!isGoodsCount(shop.item.length)||!safe(shop.item[task.itemId-1])||!safe(shop.dignity))fail('source inventory and dignity required');
  const point=calculateSourceShopPoint(shop),owned=shop.item[task.itemId-1];
  return Object.freeze({index,message:task.message,itemId:task.itemId,count:task.count,owned,
    point,requiredPoint:reviewed.threshold,dignity:shop.dignity,
    canMeet:point>=reviewed.threshold,canComplete:point>=reviewed.threshold&&owned>=task.count});
}
export function projectOriginalPalaceMission({reviewed,townReview,world,command}){
  check(reviewed);
  if(world.schema!=='akimono.memory-world.v2'||world.events!==null||
     !exact(command,'expectedRevision,kind,shopId')||command.kind!==PALACE_COMMAND||command.shopId!==1||
     !safe(world.revision)||command.expectedRevision!==world.revision)fail('exact source command and revision required');
  const status=describeOriginalPalace({reviewed,townReview,world});
  if(!status?.canMeet)fail('original audience requires 20000 source-derived points');
  if(!status.canComplete)fail('mission inventory insufficient');
  if(!safe(world.shops[0].dignity+1))fail('dignity overflow');
  // Original int(rand(6)); use the established repeatable server millionth
  // draw policy, not a supplied Perl stream or client-provided RNG.
  const [sample]=sourceCommandDraws({world,kind:PALACE_COMMAND,args:{shopId:1},count:1});
  const effect=applyPalaceTask({reviewed,townReview,shop:world.shops[0],town:world.period.disk.townData,status,sample});
  return {shops:[effect.shop],town:effect.town,receipt:effect.receipt};
}
function applyPalaceTask({reviewed,townReview,shop:original,town:originalTown,status,sample}){
  const shop=structuredClone(original);
  if(!safe(shop.dignity+1))fail('dignity overflow');
  if(!safe(sample)||sample>=1000000)fail('trusted source draw required');
  const nextIndex=Math.floor(sample*reviewed.tasks.length/1000000);
  shop.item[status.itemId-1]-=status.count;
  shop.dignity++;
  const town=setTownData({reviewed:townReview,town:originalTown,key:'evt',value:String(nextIndex)}).town;
  return {shop,town,receipt:{action:PALACE_COMMAND,source:reviewed.source,
    point:status.point,missionIndex:status.index,nextMissionIndex:nextIndex,itemId:status.itemId,
    consumedCount:status.count,dignityBefore:status.dignity,dignityAfter:shop.dignity}};
}

/** Multi-shop source candidate. The caller is the trusted same-street world
 * owner; this function is not a player endpoint, authentication or CAS.
 * Other reviewed DTtown keys survive; the old local v2 guard remains strict. */
export function describeOriginalPalaceForActor({reviewed,townReview,town,shops,actorId}){
  check(reviewed);
  if(!Array.isArray(shops)||!safe(actorId,1))fail('trusted active street context required');
  const seen=new Set();
  for(const shop of shops){
    if(!plain(shop)||!safe(shop.id,1)||shop.status!==1||seen.has(shop.id))fail('invalid active street shop');
    seen.add(shop.id);
  }
  const actor=shops.find(s=>s.id===actorId);
  if(!actor)fail('actor not in current street');
  const raw=getTownData({reviewed:townReview,town,key:'evt'});
  if(raw!==''&&!isTaskIndex(reviewed,raw))fail('invalid mission index');
  return describePalaceShop(reviewed,actor,raw===''?0:Number(raw));
}
export function projectOriginalPalaceForActor({reviewed,townReview,town,shops,actorId,sample}){
  const status=describeOriginalPalaceForActor({reviewed,townReview,town,shops,actorId});
  // Normal source audience policy; raw palace-s omits the point check.
  if(!status.canMeet)fail('original audience requires 20000 source-derived points');
  if(!status.canComplete)fail('mission inventory insufficient');
  const actor=shops.find(s=>s.id===actorId);
  if(typeof actor.shopname!=='string'||!actor.shopname)fail('source shop name required');
  const effect=applyPalaceTask({reviewed,townReview,shop:actor,town,status,sample});
  return {shops:shops.map(s=>s.id===actorId?effect.shop:structuredClone(s)),town:effect.town,
    receipt:effect.receipt,logCalls:[[0,0,{key:'%1が王様の使命を達成しました。',args:[actor.shopname]}]],
    drawRanges:[reviewed.tasks.length],publicationIntent:['renew-log','data-write','commit-request','unlock'],committable:false,worldStateWritten:false};
}

// D supplies the decoded committed DTtown and full authoritative WorldState.
// No new publisher, RNG stream, or client-provided actor/town/draw is allowed.
const exactData=(o,keys)=>plain(o)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{
  const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value');
});
export function parseAccountPalaceMissionCommand(body){
  if(!exactData(body,['expectedRevision','command'])||!safe(body.expectedRevision)||
    !exactData(body.command,['kind'])||body.command.kind!==PALACE_COMMAND)fail('normal palace command envelope');
  return structuredClone(body);
}
export function materializeAccountPalaceMissionEffect({reviewed,townReview,world,actor,town,body}={}){
  const {expectedRevision}=parseAccountPalaceMissionCommand(body);
  if(world?.schema!=='akimono.memory-world.v2'||world.events!==null||!safe(world.revision)||
    world.revision!==expectedRevision||!safe(world.nowSeconds)||!Array.isArray(world.shops)||!world.shops.length||
    world.shops.some(s=>!plain(s)||!safe(s.id,1)||!safe(s.status))||
    new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('full current street required');
  if(!actor||actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||
    !safe(actor.shopId,100)||typeof actor.ownerName!=='string')fail('trusted stable actor required');
  const active=world.shops.filter(s=>s.status===1),shop=active.find(s=>s.id===actor.shopId&&s.name===actor.ownerName);
  if(!shop||typeof shop.shopname!=='string'||!shop.shopname)fail('active owner row required');
  const status=describeOriginalPalaceForActor({reviewed,townReview,town,shops:active,actorId:shop.id});
  // Every normal audience/stock refusal and dignity overflow precedes the
  // only command draw. Never consume a draw to probe whether a task is legal.
  if(!status.canMeet)fail('original audience requires 20000 source-derived points');
  if(!status.canComplete)fail('mission inventory insufficient');
  if(!safe(shop.dignity+1))fail('dignity overflow');
  const [sample]=sourceCommandDraws({world,kind:PALACE_COMMAND,args:{shopId:shop.id},count:1});
  const r=projectOriginalPalaceForActor({reviewed,townReview,town,shops:active,actorId:shop.id,sample});
  const next=r.shops.find(s=>s.id===shop.id);
  return {committable:false,expectedRevision,expectedTown:structuredClone(town),
    shops:world.shops.map(s=>structuredClone(s.id===shop.id?next:s)),town:r.town,
    receipt:r.receipt,drawRanges:r.drawRanges,logCalls:r.logCalls,dataWrite:true,
    stages:['push-log',...r.publicationIntent]};
}
