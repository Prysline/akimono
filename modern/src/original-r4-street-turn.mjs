/** One original inc-turn.cgi command for a street with several shops.
 *
 * The single-shop coordinator stays the reviewed path for one shop. This one
 * reuses its per-shop arithmetic (sale, ledger, closure, EVENT callbacks) and
 * adds what the original computes over @DT: shared demand, the ranking order,
 * prizes by place, city tax and population, market caps and EVENT loops.
 * Source-only candidate: it never writes a WorldState or a file.
 */
import {createHash} from 'node:crypto';
import {projectStreetDemand,projectSharedNaturalSale} from './shared-natural-sale-core.mjs';
import {projectR3ItemCallbackStage} from './r3-reviewed-item-callback-stage.mjs';
import {projectOriginalSparseAllPlus} from './original-sparse-all-plus.mjs';
import {projectOriginalSoloSort,isStableSoloSortReview} from './original-period-solo-sort.mjs';
import {projectOriginalPeriodShopLedger} from './original-period-shop-ledger.mjs';
import {projectOriginalPeriodTerritory} from './original-period-territory.mjs';
import {projectR4PeriodShopExpiry} from './original-r4-period-shop-expiry.mjs';
import {projectR4CloseShopEffects} from './original-r4-close-shop-effects.mjs';
import {resolveR4StableCloseArchiveHashOrders} from './original-r4-close-archive-hash.mjs';
import {R4_DRAGON_BALANCE_SOURCE,reviewR4DragonBalance} from './original-r4-dragon-balance.mjs';
import {reviewDragonShopLedgerLog,projectDragonShopLedgerLog} from './b-dragon-shop-ledger-log.mjs';
import {projectR4DignityDecay} from './original-r4-period-dignity-decay.mjs';
import {projectOriginalSupportEventCallback} from './original-b57-support-event-callbacks.mjs';
import {projectOriginalInstantEventCallback} from './original-instant-event-callbacks.mjs';
import {projectOriginalLotoStartfunc,LOTO_RANGE} from './original-b58-loto-startfunc.mjs';
import {projectOriginalHappyNow} from './original-b60-happy-event-nowfunc.mjs';
import {R4_DECLARATIVE_EVENT_CODES} from './original-r4-declarative-event-cycle.mjs';
import {R4_MULTI_EVENT_FIXTURE_SOURCE,isStableMultiEventReview} from './original-r4-multi-event-order-fixture.mjs';
import {projectOriginalR4TimeSlices} from './original-r4-time-slices.mjs';
import {projectR4PreEventItemOverlay} from './original-r4-pre-event-item-overlay.mjs';
import {resolveR4CommandHashOrders} from './original-r4-perl-hash-replay.mjs';
import {createR4StreetDraws} from './r4-time-command-draws.mjs';
import {validateP3Inventory,turnSaleRules,turnUpkeepCosts,hasReviewedMarketDemandCarry} from './original-b41-playable-sale.mjs';
import {MAX_SOURCE_TURN_SLICES,sourceTimeDuration} from './r4-source-time-duration.mjs';
import {isStableSoloPeriodReview} from './original-period-solo-chain.mjs';
import {isStableSortedPreEventReview} from './original-r4-sorted-pre-event.mjs';
import {beginStreetGuildTurn,guildFeeReview,isGuildCode,isStreetGuildReview} from './original-r4-street-guild.mjs';
import {isStreetLordReview,streetSaleTaxRate,projectStreetUnrest,projectStreetRebellion,EMPTY_ARMY_FILE} from './original-r4-street-lord.mjs';

export const R4_STREET_TURN_SOURCE='r4-reviewed-street-turn-candidate.v1';
const fail=s=>{throw new RangeError('R4 street turn: '+s)};
const CANDIDATE='source-cross-period-candidate-not-committed';
const NO_SHOP_EVENTS=['getmoney','getpop','manbiki','goutou','loto'];
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const reviews=new WeakSet();
/** Everything one turn of another street does differently. Only registered
 * rules are accepted; without them this file runs the standard street.
 * See uron-street-turn-rules.mjs for the parts and what each returns. */
const streetTurnRules=new WeakSet();
export const isStreetTurnRules=rules=>streetTurnRules.has(rules);
export function registerStreetTurnRules(rules){
  if(!rules?.profile||['check','overlay','itemTurn','prizes','refill','timed','start','happy'].some(k=>typeof rules[k]!=='function'))fail('complete street turn rules');
  const token=Object.freeze({...rules});streetTurnRules.add(token);return token;
}

/** UpdateTodayPrize: places 1, 2, 3, then 10, 20, ... while $i<$#DT. */
export function reviewR4StreetPrizes({itemDsl,limits}){
  if(typeof itemDsl!=='string'||blob(itemDsl)!=='7a18185e98b32aee82ca1ce30d6f3c395157dbcb')fail('source drift itemDsl');
  const from=itemDsl.indexOf('my @TOP123=('),to=itemDsl.indexOf('TopGetItem($DT[0]',from),names=new Map();
  for(const block of itemDsl.split(/^@@ITEM[ \t]*(?:#.*)?\r?\n/mi)){
    const id=block.match(/^\s*no\s+(\d+)\s*(?:#.*)?$/m)?.[1],name=block.match(/^\s*name\s+([^\r\n#]+)/m)?.[1]?.trim();
    const scale=block.match(/^\s*scale\s+([^\r\n#]+)/m)?.[1]?.trim()??'';
    if(id&&name)names.set(name,{itemId:Number(id),scale});
  }
  const rows=[...itemDsl.slice(from,to).matchAll(/\['([^']+)',\s*\[\[@@ITEMNO "([^"]+)", (\d+)\],/g)].map(([,label,itemName,count])=>{
    const item=names.get(itemName),limit=limits?.[item?.itemId-1]?.limit;
    if(!item||!Number.isSafeInteger(limit)||limit<1)fail('unknown prize ITEM '+itemName);
    return Object.freeze({label,itemName,count:Number(count),limit,...item});
  });
  if(from<0||to<from||rows.length!==36)fail('four prize tables of nine required');
  const r=Object.freeze({tables:Object.freeze([0,1,2,3].map(i=>Object.freeze(rows.slice(i*9,i*9+9))))});
  reviews.add(r);return r;
}

/** drapay-<street> of the arena, read once by the settlement (period.cgi
 * DragonBalance and its per-shop ledger). The rows arrive with the command. */
const arenaReviews=new WeakMap();
export function reviewR4StreetArena({periodSource,funcSource}){
  const token=Object.freeze({committable:false});
  arenaReviews.set(token,{file:reviewR4DragonBalance({periodSource}),ledger:reviewDragonShopLedgerLog({periodSource,funcSource})});
  return token;
}
export const isArenaPayments=rows=>Array.isArray(rows)&&rows.length>=1&&rows.length<=2000&&
  rows.every(r=>Array.isArray(r)&&r.length===2&&Number.isSafeInteger(r[0])&&r[0]>=1&&Number.isSafeInteger(r[1])&&Math.abs(r[1])<=1e12);

// SortDT: drop closed shops, refresh points, ranked shops first, stable.
export function sortStreet(shops,sort){
  return shops.filter(s=>s.status).map(shop=>projectOriginalSoloSort({shop,reviewed:sort}).shop)
    .sort((a,b)=>Number(!a.rankingyesterday)-Number(!b.rankingyesterday)||b.point-a.point);
}

function preEvent({rules,taxRate,shops,market,period,origin,spanSeconds,overlay,street,sort,demandBase,draw}){
  const sale=rules?null:street.reviewedB41,saleStyle=rules?.saleStyle??null,population=period.dtPeople;let base=demandBase,sold=0,affected=0;
  if(shops.length){
    const demand=projectStreetDemand({shops,saleRules:overlay.saleRules,population,sourceDemandBaseBefore:base,saleStyle});
    base=demand.sourceDemandBase;
    shops=shops.map(shop=>{
      const single=shop.showcase.length===1;
      const result=withDraws(121,draw,randomDraws=>projectSharedNaturalSale({shop,
        rule:single&&shop.showcase[0]?overlay.saleRules[shop.showcase[0]]:null,saleRules:single?null:overlay.saleRules,
        upkeepCosts:rules?rules.upkeepCosts:turnUpkeepCosts(sale,shop),saleStyle,spanSeconds,randomDraws,population,reviewedSignedCash:true,streetDemand:demand,
        plusTaxRate:streetSaleTaxRate({shop,taxRate,rebel:Boolean(period.eventState.rebel)})}));
      sold+=result.sold;return result.shop;
    });
  }
  if(rules){
    const turned=rules.itemTurn({shops,spanSeconds,draw:()=>draw(1000000)});
    return {shops:sortStreet(turned.shops,sort),demandBase:base,sold,affected:turned.affected,logs:turned.logs};
  }
  // One FUNCTURN call covers every holder, so its rand(1) is drawn once,
  // also when nobody holds ITEM 70.
  const turnDraw=spanSeconds<86.4?[draw(1000000)]:[];
  shops=shops.map(shop=>{
    const stage=projectR3ItemCallbackStage({reviewed:sale.itemCallbacks,shop,spanSeconds,randomDraws:turnDraw,reviewedNayuta:street.reviewedNayuta});
    affected+=stage.itemTurnAffectedShops;return stage.shop;
  });
  return {shops:sortStreet(shops,sort),demandBase:base,sold,affected};
}

function withDraws(max,draw,run){
  const samples=[];
  for(;;){
    let result;
    try{result=run(samples);}
    catch(error){
      if(!/missing.*(draw|sample)|requires.*random|RNG exhausted/.test(error.message)||samples.length>=max)throw error;
      samples.push(draw(1000000));continue;
    }
    return result;
  }
}

function settle({rules,lord,eventState,arena,arenaReview,guild,guildFee,files=null,shops,town,dtPeople,shopCount,nowSeconds,reviewedPeriod,prizes,sort,draw,sessionFileNames,archiveOrders}){
  guild?.openPeriod();
  const logs=[],closures=[],top=shops[0],points=shops.map(s=>s.point);
  const count=(top.rankingcount??0)+1;
  logs.push([1,0,'「今期の優勝店は'+top.shopname+'さんでした。'+(count===1?'初優勝':count+'度目の優勝')+'おめでとうございます」']);
  logs.push([1,0,'「点数は'+points[0]+'点'+(shops.length>1?'で、2位との差は'+(points[0]-points[1])+'点':'')+'でした」']);
  shops=shops.map((s,i)=>({...s,item:[...s.item],...(i===0?{rankingcount:count}:{})}));
  const award=(place,table,head)=>{
    const shop=shops[place];if(!shop)return;
    const prize=prizes.tables[table][Math.trunc(draw(1000000)*9/1000000)],old=shop.item[prize.itemId-1];
    if(old>prize.limit)fail('stock over the source cap before a prize');
    const granted=Math.min(prize.count,prize.limit-old);shop.item[prize.itemId-1]=old+granted;
    logs.push([2,0,head+shop.shopname+'收到'+prize.label]);
    logs.push([0,shop.id,head+'作為'+prize.itemName+'的獎品，獲得'+prize.count+prize.scale]);
    if(granted<prize.count)logs.push([0,shop.id,'但是由於超過了最大持有數量，'+(prize.count-granted)+prize.scale+'被丟棄了']);
  };
  if(rules){const given=rules.prizes({shops,draw:()=>draw(1000000)});shops=given.shops;logs.push(...given.logs);}
  else{award(0,0,'本次優勝');award(1,1,'可惜第二名的');award(2,2,'勉強得名的');}
  if(!rules)for(let i=9;i<shops.length-1;i+=10)award(i,3,'作為特別獎'+(i+1)+'名的');
  // DragonBalance runs before the prizes; it touches only this one field.
  if(arena){
    const due=new Map(shops.map(s=>[s.id,0]));
    for(const [id,amount] of arena)if(due.has(id))due.set(id,due.get(id)+amount);
    shops=shops.map(s=>({...s,dragon:due.get(s.id)}));
  }
  let taxIn=0,sessions=[...sessionFileNames];
  const receipts=[];
  shops=shops.map((shop,i)=>{
    const before={cash:shop.money,sale:shop.saletoday,pay:shop.paytoday,tax:shop.taxtoday};
    let effect=null;
    if(projectR4PeriodShopExpiry({reviewed:reviewedPeriod.shopExpiry,shop,nowSeconds}).expiredOwner){
      if(!reviewedPeriod.actualClose)fail('original CloseShop sources required');
      const full={...shop,itemyesterday:shop.itemyesterday??{},itemtoday:shop.itemtoday??{},exp:shop.exp??{},user:shop.user??{}};
      effect=projectR4CloseShopEffects({reviewed:reviewedPeriod.actualClose,shopId:shop.id,shop:full,
        archiveHashOrders:archiveOrders(shop),reason:'沒有上線',sessionFileNames:sessions});
      sessions=[...effect.remainingSessions];closures.push({shopId:shop.id,effect});shop=effect.shop;
      logs.push([1,0,shop.shopname+'因為沒有上線所以店鋪被關閉了。']);
    }
    let arenaLedger=null;
    if(arenaReview){
      const money=projectDragonShopLedgerLog({review:arenaReview.ledger,currentShop:{...shop,dragon:shop.dragon??0,drmoney:shop.drmoney??0},format:{prefix:rules?.profile.currencyPrefix??'\\',suffix:'',label:'賽龍收支'}});
      logs.push(...money.logs);shop=money.shop;
      arenaLedger={source:R4_DRAGON_BALANCE_SOURCE,committable:false,shops:[shop]};
    }
    const ledger=projectOriginalPeriodShopLedger({shop,reviewedDragonSettlement:arenaLedger,reviewed:reviewedPeriod.ledger,reviewedDignity:reviewedPeriod.dignity,reviewedGuild:guildFee,
      reviewedActualClose:effect,limits:reviewedPeriod.compiledLimits});
    const {dragon:paid,...settled}=ledger.shop;
    let next={...settled,rankingyesterday:i+1};
    if(guild)next=guild.fee(next);
    taxIn+=next.taxyesterday;
    if(next.dignity)next={...next,dignity:projectR4DignityDecay({reviewed:reviewedPeriod.dignity,dignity:next.dignity,
      randomDrawMillionths:draw(1000000)}).dignityAfter};
    receipts.push({shopId:shop.id,place:i+1,point:points[i],maintenance:ledger.chargedMaintenance,cashBeforeLedger:before.cash,cashAfterLedger:next.money,
      saleBeforeLedger:before.sale,payBeforeLedger:before.pay,taxBeforeLedger:before.tax,closed:effect!==null});
    return next;
  });
  shops=sortStreet(shops,sort);
  // RebelRobin speaks after the warning about too few guards.
  const leaderShopExists=lord!==null&&shops.some(s=>s.id===town.leader);let unrest=null;
  if(lord===null&&(town.leader!==0||eventState.rebel))fail('street lord sources required');
  const city=projectOriginalPeriodTerritory({reviewed:reviewedPeriod.territory,town,dtPeople,shopCount,taxIn,
    drawMillionths:[draw(1000000),draw(1000000)],leaderShopExists,activeEventKeys:[],reviewedStreet:true,
    ...(lord===null?{}:{unrest:state=>{unrest=withDraws(3,draw,randomDraws=>projectStreetUnrest({reviewed:lord,town:state,nowSeconds,leaderShopExists,
      activeUntilSeconds:eventState.rebel??null,randomDraws}));return unrest.robinb;}})});
  if(town.army+town.robina<10000)logs.push([2,0,'街の護衛軍が少ないため，治安が悪化しています。']);
  if(unrest)logs.push(...unrest.logs);
  if(city.insolvent)logs.push([2,0,'街資金が底をつき，街の護衛軍に給料を支払えないようです。']);
  // UpdateResetAfter needs over 4000 EXP; the reviewed holding cap is 3600.
  if(!rules?.afterSettlement&&shops.some(s=>Object.values(s.exp??{}).reduce((a,b)=>a+b,0)>4000))fail('unreviewed high EXP');
  const after=rules?.afterSettlement?.({shops,files,nowSeconds,draw:()=>draw(1000000)})??null;
  if(after){shops=after.shops;logs.push(...after.logs);}
  if(guild){const made=guild.closePeriod(shops);shops=made.shops;logs.push(...made.logs);}
  return {shops,town:city.town,dtPeople:city.dtPeople,rebelUntil:unrest?.activeUntilSeconds??null,logs,closures,receipts,taxIn,files:after?.files??null};
}

function events({rules,shops,reviewed,startSeconds,spanSeconds,eventState,activeOrder,eventOrder,inventory,draw,resolveNowOrder,rebellion}){
  const next={...eventState},logs=[],started=[],expired=[],groups=new Set(),end=startSeconds+spanSeconds;
  shops=[...shops];
  const catalog=rules?.catalog??reviewed.catalog;
  const meta=code=>rules?rules.timed(code)??(code==='rebel'&&rebellion?{endMessage:null}:null):R4_DECLARATIVE_EVENT_CODES.includes(code)?reviewed.seven.events[code]:
    code==='rebel'&&rebellion?{endMessage:null}:reviewed.manual&&Object.hasOwn(reviewed.manual.rules,code)?{endMessage:reviewed.manual.endMessages[code],manual:true}:code==='happy'?reviewed.happy:code==='plusup-tetu'?reviewed.iron:code==='ken-sale'?reviewed.sword:null;
  for(const code of activeOrder){
    if(!meta(code))fail('unreviewed active EVENT '+code);
    if(next[code]<end){delete next[code];expired.push(code);if(meta(code).endMessage!==null)logs.push([2,0,meta(code).endMessage]);}
    else if(!meta(code).manual)groups.add(catalog.find(e=>e.code===code).group);
  }
  const unit=range=>draw(1000000)/1000000*range;
  // Each STARTFUNC below returns at the first shop it hits.
  const visit=(order,project)=>{
    for(const i of order){
      const result=project(shops[i]);
      if(result.returnCode!==0)fail('STARTFUNC must return zero');
      shops[i]=result.shop;
      if(result.message!==null){logs.push([2,0,result.message]);return;}
    }
  };
  for(const code of eventOrder){
    const e=catalog.find(x=>x.code===code);
    if(groups.has(e.group))continue;
    if(!(unit(100000)<spanSeconds*e.startProba/864||e.startProba===0))continue;
    const m=meta(code);
    // rebel has no duration of its own, so START only reserves its group.
    if(m&&code!=='rebel'){
      next[code]=startSeconds+Math.trunc(unit(spanSeconds))+m.baseTimeSeconds+Math.trunc(unit(m.plusTimeSeconds));
      started.push(code);logs.push([2,0,m.startMessage]);groups.add(e.group);
    }else if(rules&&e.callbacks.start!==null){
      const result=rules.start({code,shops,draw:()=>draw(1000000),drawLottery:draw});
      shops=result.shops;logs.push(...result.logs);
    }else if(code==='getmoney'||code==='getpop'){
      visit([...shops.keys()].reverse(),shop=>projectOriginalSupportEventCallback({reviewed:reviewed.support,eventCode:code,shop,
        randomDraws:[draw(1000000)],reviewedInventory:inventory}));
    }else if(code==='manbiki'||code==='goutou'){
      visit([...shops.keys()],shop=>{
        const samples=[draw(1000000)];
        if(code==='manbiki'&&samples[0]/1000<=400&&shop.item[63]>0)samples.push(draw(1000000));
        return projectOriginalInstantEventCallback({reviewed:reviewed.instant,eventCode:code,shop,randomDraws:samples,reviewedInventory:inventory});
      });
    }else if(code==='loto'){
      logs.push([2,0,'抽獎卷的開獎開始了']);
      shops=shops.map(shop=>{
        const result=projectOriginalLotoStartfunc({reviewed:reviewed.loto,shop,
          randomDraws:Array.from({length:shop.item[10]},()=>draw(LOTO_RANGE)),reviewedInventory:inventory});
        for(const log of result.logs.slice(1))logs.push([log.level,log.shopId,log.message]);
        return result.shop;
      });
    }else if(e.startProba===0&&e.callbacks.start===null&&e.baseTimeSeconds===0&&e.plusTimeSeconds===0)groups.add(e.group);
    else fail('unsupported original EVENT '+code);
  }
  const nowOrder=resolveNowOrder({expired,started,activeUntilSeconds:next});
  if([...nowOrder].sort().join(',')!==Object.keys(next).sort().join(','))fail('native active EVENT order');
  let rebel=null;
  for(const code of nowOrder){
    if(rules&&code==='happy')shops=rules.happy({shops,spanSeconds,draw:()=>draw(1000000)});
    else if(code==='happy')shops=shops.map(shop=>projectOriginalHappyNow({reviewed:reviewed.happy,shop,timespanSeconds:spanSeconds,
      randomDraws:[draw(1000000)],reviewedSubminute:true}).shop);
    if(code==='rebel'){
      rebel=rebellion({shops,activeUntilSeconds:next.rebel});shops=rebel.shops;logs.push(...rebel.logs);
      if(rebel.activeUntilSeconds===null)delete next.rebel;
    }
  }
  return {shops,logs,nowOrder,rebel,eventState:Object.fromEntries(nowOrder.filter(code=>Object.hasOwn(next,code)).map(code=>[code,next[code]]))};
}

export function projectR4StreetTurnCandidate({rules=null,world,exactSeconds,street,reviewedR4,reviewedDataRead,reviewedHash,reviewedEvents,reviewedPeriod,
  reviewedPrizes,reviewedArena=null,arena=null,reviewedGuild=null,guildFiles=null,guild:guildInput=null,reviewedLord=null,lord:lordInput=null,streetFiles=null,reviewedCloseHash=null,sessionFileNames=[],expectedInterpreter=null}){
  if(world?.schema!=='akimono.memory-world.v2'||world.events!==null||rules!==null&&!streetTurnRules.has(rules)||world.streetId!==(rules?.profile.ruleModuleId??'standard-street')||
     !Array.isArray(world.shops)||world.shops.length<1||world.shops.length>50||
     world.shops.some(s=>!Number.isSafeInteger(s.id)||s.id<100||s.status!==1||(s.guild??'')!==''&&!(isStreetGuildReview(reviewedGuild)&&isGuildCode(s.guild))||(s.dragon??0)!==0||(s.drmoney??0)!==0&&!arenaReviews.has(reviewedArena)||
       ![undefined,0].includes(s.taxmode)&&!(lordInput!==null&&[1,2].includes(s.taxmode)))||new Set(world.shops.map(s=>s.id)).size!==world.shops.length||
     !isStableSortedPreEventReview(reviewedR4)||!rules&&!isStableMultiEventReview(reviewedEvents)||!isStableSoloPeriodReview(reviewedPeriod)||
     !rules&&reviewedEvents.source!==R4_MULTI_EVENT_FIXTURE_SOURCE||!isStableSoloSortReview(reviewedR4.sort)||!rules&&!reviews.has(reviewedPrizes)||
     reviewedPeriod.guild!==null||reviewedPeriod.dragon!==null||reviewedPeriod.dignity===null||reviewedPeriod.shopExpiry===null||
     !rules&&!hasReviewedMarketDemandCarry(street?.reviewedB41)||NO_SHOP_EVENTS.length!==5)
    fail('reviewed stable street sources required');
  if((rules?rules.catalog.map(e=>e.code):reviewedEvents.eventCodes).join(',')!==reviewedHash?.declarationOrder?.join(','))fail('EVENT catalog mismatch');
  const inventory=rules?null:{sale:street.reviewedB41,compiled:street.reviewedGiftMapUse},sort=reviewedR4.sort;
  const check=rules?rules.check:shop=>validateP3Inventory(shop,inventory.compiled,inventory.sale);
  world.shops.forEach(check);
  const duration=sourceTimeDuration({exactSeconds}),commandNow=world.nowSeconds+duration.seconds;
  const plan=projectOriginalR4TimeSlices({reviewed:rules?.turnSlices??street.reviewedB41.turnSlices,lastSeconds:world.nowSeconds,nowSeconds:commandNow});
  if(plan.effectiveSlices.length<1||plan.effectiveSlices.length>MAX_SOURCE_TURN_SLICES)fail('bounded source slices');
  // The original would add an unpaid balance again at a second settlement of
  // the same command, so a command with payments holds exactly one.
  if(arena!==null&&(!arenaReviews.has(reviewedArena)||!isArenaPayments(arena)||plan.effectiveSlices.filter(s=>s.dateupdate===1).length!==1))fail('arena payments need one settlement');
  // Files of the street that its settlement reads and writes, by name.
  if((streetFiles===null)===Boolean(rules?.afterSettlement))fail('files of the street');
  let writtenFiles={};
  if((guildFiles===null)!==(reviewedGuild===null)||guildFiles===null&&guildInput!==null)fail('guild files and their review');
  // lord: the committed tax rate and army file. Without them the street has
  // no lord, no tax and no rebellion.
  if(lordInput!==null&&(!isStreetLordReview(reviewedLord)||Object.keys(lordInput).sort().join(',')!=='armyBytes,taxRate'||
     lordInput.armyBytes!==null&&typeof lordInput.armyBytes!=='string'))fail('street lord sources and files');
  const lordReview=lordInput===null?null:reviewedLord;let taxRate=lordInput?.taxRate??0,armyBytes=null;
  const guild=guildFiles===null?null:beginStreetGuildTurn({reviewed:reviewedGuild,files:guildFiles,input:guildInput});
  const initialHash=resolveR4CommandHashOrders({reviewed:reviewedHash,world,exactSeconds,expectedInterpreter});
  const candidateSettled=world.period.state===CANDIDATE;
  // ITEM metadata is global: DataRead applies the EVENT files once per command.
  const overlay=rules?rules.overlay({world,activeOrder:initialHash.initialOrder,rebellion:lordReview!==null}):projectR4PreEventItemOverlay({reviewed:reviewedDataRead,world,activeOrder:initialHash.initialOrder,
    saleReview:street.reviewedB41,plusReview:street.reviewedAllPlus,candidateSettled,rebellion:lordReview!==null});
  const tape=createR4StreetDraws({world,exactSeconds},rules?.drawsPerShop);let used=0;
  const shopCount=world.shops.length,ironEventActive=Object.hasOwn(world.period.eventState,'plusup-tetu');
  let shops=world.shops,market=world.market,period=world.period,now=world.nowSeconds,hash=initialHash,demandBase={};
  const steps=[],slices=[],closures=[];
  for(const part of plan.effectiveSlices){
    const spanSeconds=part.timespanSeconds,samples=[],ranges=[];
    const draw=range=>{const n=range===LOTO_RANGE?tape.lottery(used++).result:tape.unit(used++);samples.push(n);ranges.push(range);return n;};
    const pre=preEvent({rules,taxRate,shops,market,period,origin:world,spanSeconds,overlay,street,sort,demandBase,draw});
    shops=pre.shops;demandBase=pre.demandBase;
    let settlement=null;const before=[];
    if(part.dateupdate===1&&shops.length){
      settlement=settle({rules,lord:lordReview,eventState:period.eventState,arena,arenaReview:arenaReviews.get(reviewedArena)??null,guild,guildFee:guildFeeReview(reviewedGuild),files:streetFiles,shops,town:period.town,dtPeople:period.dtPeople,shopCount,nowSeconds:commandNow,reviewedPeriod,prizes:reviewedPrizes,sort,draw,
        sessionFileNames:sessionFileNames.filter(n=>!closures.some(c=>c.effect.deletedSessions.includes(n))),
        // Absent owners are always found at the command's first settlement.
        archiveOrders:shop=>{
          if(slices.length)fail('closure after the first source settlement');
          return resolveR4StableCloseArchiveHashOrders({reviewed:reviewedCloseHash,world,exactSeconds,shop,expectedInterpreter:initialHash.interpreter}).archiveHashOrders;
        }});
      shops=settlement.shops;closures.push(...settlement.closures);
      // As in the original, a second settlement of one command reads the files
      // as they were before the command.
      if(settlement.files)writtenFiles={...writtenFiles,...settlement.files};
      period={...period,town:settlement.town,dtPeople:settlement.dtPeople,settledCount:period.settledCount+1,
        lastSettledBoundarySeconds:now+spanSeconds,state:CANDIDATE};
      if(settlement.rebelUntil!==null){
        before.push(['rebel',settlement.rebelUntil]);period={...period,eventState:{...period.eventState,rebel:settlement.rebelUntil}};
        const entered=resolveR4CommandHashOrders({reviewed:reviewedHash,world,exactSeconds,steps:[...steps,{before,expired:[],started:[]}],expectedInterpreter:hash.interpreter});
        hash={...hash,nowOrder:entered.steps.at(-1).prior};
      }
    }
    const plus=rules?rules.refill({shops,market,population:period.dtPeople,spanSeconds,plusSeconds:overlay.plusSeconds,draw:()=>draw(1000000)}):withDraws(118,draw,randomDraws=>projectOriginalSparseAllPlus({
      world:{...world,shops,market,period:{...period,town:{...period.town,leader:0},eventState:world.period.eventState}},reviewed:street.reviewedAllPlus,compiled:inventory.compiled,
      timespanSeconds:spanSeconds,randomDraws,r4PeriodPopulation:true,reviewedB59Iron:street.reviewedB59Iron,ironEventActive,
      reviewedEventTimeSlice:true,r4DataReadOverlay:overlay}));
    market=plus.market;const preEventDraws=samples.length,preEventShops=shops;
    const event=events({rules,shops,reviewed:reviewedEvents,startSeconds:now,spanSeconds,eventState:period.eventState,
      activeOrder:hash.nowOrder,eventOrder:hash.eventOrder,inventory,draw,
      resolveNowOrder:({expired,started,activeUntilSeconds})=>{
        steps.push({...(before.length?{before}:{}),expired:[...expired],started:started.map(code=>[code,activeUntilSeconds[code]])});
        const final=resolveR4CommandHashOrders({reviewed:reviewedHash,world,exactSeconds,steps,expectedInterpreter:hash.interpreter});
        if(final.steps.at(-1).prior.join(',')!==hash.nowOrder.join(',')||final.eventOrder.join(',')!==hash.eventOrder.join(','))fail('native command hash lineage');
        hash={...final,activeOrder:hash.nowOrder};return final.nowOrder;
      },
      ...(lordReview===null?{}:{rebellion:({shops,activeUntilSeconds})=>withDraws(2,draw,randomDraws=>projectStreetRebellion({reviewed:lordReview,
        town:period.town,shops,armyBytes:lordInput.armyBytes??EMPTY_ARMY_FILE,taxRate,startSeconds:now,spanSeconds,activeUntilSeconds,randomDraws}))})});
    if(event.rebel){
      period={...period,town:event.rebel.town};taxRate=event.rebel.taxRate;armyBytes=event.rebel.armyBytes;
      if(event.rebel.activeUntilSeconds===null){steps.at(-1).after=['rebel'];hash={...hash,endedNowOrder:hash.nowOrder,nowOrder:hash.nowOrder.filter(code=>code!=='rebel')};}
    }
    shops=event.shops;shops.forEach(check);
    period={...period,eventState:event.eventState};now+=spanSeconds;
    slices.push({dateupdate:part.dateupdate,spanSeconds,startSeconds:now-spanSeconds,nowSeconds:now,naturalSaleCount:pre.sold,itemTurnAffectedShops:pre.affected,...(rules?{itemTurnLogs:pre.logs}:{}),
      settlement,preEventShops,market,preEventDraws,draws:samples,ranges,activeOrder:[...hash.activeOrder],eventOrder:[...hash.eventOrder],nowOrder:[...event.nowOrder],...(lordReview===null?{}:{town:period.town,taxRate,armyBytes}),
      eventLogs:event.logs,eventState:event.eventState,shops});
  }
  if(now!==commandNow)fail('complete source command required');
  const made=guild?.finish(shops)??null;if(made)shops=made.shops;
  // DataWrite sorts once more before the rows are written.
  return Object.freeze({source:R4_STREET_TURN_SOURCE,committable:false,worldStateWritten:false,
    shops:sortStreet(shops,sort),market,period,nowSeconds:now,closures,...(streetFiles===null?{}:{streetFiles:writtenFiles}),...(lordReview===null?{}:{lord:{taxRate,armyBytes}}),...(made?{guild:{files:made.files,dissolved:made.dissolved,logs:made.logs}}:{}),
    evidence:{drawPolicy:tape.policy,hashPolicy:hash.policy,seed:hash.seed,interpreter:hash.interpreter,
      dataReadOrder:initialHash.initialOrder,plusSeconds:overlay.plusSeconds,drawsUsed:used,slices}});
}
