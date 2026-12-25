/**
 * B-37 reviewed original 59/79 PLUS directives from fixed Standard Street DSL.
 * Runs ORIGINAL inc-turn PLUS ordering and one CheckWholeStore numeric projection
 * after assumed preceding natural sales. Does NOT execute a whole CGI/turn.
 * Perl source-executed probe validates every compiled PLUS and sparse wire.
 */
import {isGoodsCount,wholeStoreShape} from './platform/street-rule-profiles.mjs';
import {SOURCE_PERIOD_SECONDS} from './r4-source-time-duration.mjs';
import {ORIGINAL_SPARSE_MARKET_SOURCE,validateSourceSparseMarket}
  from './original-admin-world-bootstrap.mjs';
import {reviewOriginalSparseMultiPlus} from './original-sparse-multi-plus.mjs';
import {B59_IRON_SOURCE} from './original-b59-iron-event-lifecycle.mjs';
import {reviewedR4OverlayPlus} from './original-r4-pre-event-item-overlay.mjs';
import {PERIOD_WORLD_SCHEMA} from './game-core-contract.mjs';

export const ALL_PLUS_SOURCE='core-b37-all-59-plus-original-sequence';
export const ORIGINAL_PLUS_PIN="-20m|-20m|-20m|-20m|-20m|-20m|-20m|6h|1h|20m|10m|1h|10h|1h|20h|20h|20h|-|-|20h|20h|20h|20h|-|1d|-|-|-|-|2h|-1h|5h|-1h|-1h|-|-|1d|-|5h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|-1h|5d|1d|30m|1d|20h|-|-1h|-1h|-|-|-|-|-|-|-|-|1h|-";
const bad=x=>{throw new RangeError('B-37 all original PLUS: '+x);};
const safe=(n,key,min=0)=>{if(!Number.isSafeInteger(n)||n<min)bad(key);return n;};
const marker=(s,fragment)=>{if(typeof s!=='string'||!s.includes(fragment))
  bad('original compiler/source drift: '+fragment);};
export function reviewOriginalSparseAllPlus({
  turnSource,wholeSource,configSource,compilerSource,model,compiled,
}){
  const prior=reviewOriginalSparseMultiPlus({
    turnSource,wholeSource,configSource,model,compiled,
  });
  marker(compilerSource,'$g_item->{plus}=0;');
  marker(compilerSource,'$g_item->{plus}=GetTime($1);');
  marker(compilerSource,'sub GetTime');
  marker(turnSource,'foreach my $cnt (1..$MAX_ITEM)');
  marker(turnSource,'$add=$timespan/abs($ITEM->{plus})*$DTpeople/');
  marker(turnSource,'$DTwholestore[$cnt-1]+=$ITEM->{plus}>0 ? $add : -$add;');
  marker(wholeSource,'sub CheckWholeStore');
  const rows=[...model.items].sort((a,b)=>a.id-b.id);
  if(!isGoodsCount(rows.length)||model.maxItem!==rows.length||
    rows.some((r,i)=>r.id!==i+1||!r.code||r.source!=='custom/inc-item-data.cgi'))
    bad('79 original items unavailable');
  if(rows.map(r=>r.plusRaw??'-').join('|')!==ORIGINAL_PLUS_PIN)
    bad('fixed 79-item PLUS inventory changed');
  if(!Array.isArray(compiled?.limits)||!isGoodsCount(compiled.limits.length)||
    compiled.limits.some(v=>!v.code||!Number.isFinite(v.wslimit)))
    bad('original 79 item source wholesale caps missing');
  const factor={m:60,h:3600,d:86400,k:1000};
  const seconds=rows.map((r)=>{
    if(r.plusRaw===null)return 0;
    const m=/^(-?)([1-9][0-9]*)([mhd k])$/.exec(r.plusRaw);
    if(!m||m[3]===' ')bad('unsupported literal PLUS');
    const num=Number(m[2])*factor[m[3]];
    if(!Number.isSafeInteger(num)||num===0)bad('unsafe PLUS seconds');
    return m[1]?-num:num;
  });
  if(seconds.filter(Boolean).length!==59||
    seconds[0]!==-1200||seconds[9]!==1200||seconds[39]!==-3600)
    bad('original 59 item compiled evidence drift');
  return Object.freeze({
    source:ALL_PLUS_SOURCE,population:prior.population,maxUsers:prior.maxUsers,
    plusSeconds:Object.freeze(seconds),activeCount:59,absentCount:20,
    scope:'all actual 59 fixed PLUS item declarations; post-sale source loop & full 79 caps; not full inc-turn',
  });
}

/** The original PLUS loop and CheckWholeStore for the goods list of any street.
 * plusSeconds holds one entry per goods, 0 when the market leaves it alone;
 * rand() gives a fraction below 1. Checks no world: callers do. */
export function refillMarket({wholesale,writtenSlots,shops,limits,timespanSeconds,population,maxUsers,plusSeconds,rand}){
  if(plusSeconds?.length!==wholesale.length||limits?.length!==wholesale.length)bad('one PLUS and cap per ITEM');
  const next=[...wholesale],slots=new Set(writtenSlots),changes=[];
  const coeff=(maxUsers+shops.length-2)*0.2+1;
  for(let i=0;i<next.length;i++){
    const plus=plusSeconds[i];
    if(plus===0)continue;
    let drawn=0;const sample=()=>{drawn++;return rand();};
    let add=timespanSeconds/Math.abs(plus)*population/
      (100000/coeff);
    if(!Number.isFinite(add)||add<0)bad('unsafe original PLUS arithmetic');
    if(add>0){
      add=add/2+sample()*(add/2);
      if(add<1&&add>0&&sample()*(1/add)<1)add=1;
    }else add=0;
    const amount=safe(Math.trunc(add),'original int(add)');
    const signed=plus>0?amount:-amount;
    const updated=next[i]+signed;
    if(!Number.isSafeInteger(updated))bad('unrepresentable pre-cap wholesale');
    next[i]=updated;
    slots.add(i); // Perl += writes a previously undefined slot, even for 0.
    changes.push({itemId:i+1,plusSeconds:plus,drawsUsed:drawn,
      units:amount,signedDelta:signed});
  }
  for(let i=0;i<next.length;i++){
    const limit=limits[i];if(!limit.code)continue;
    const cap=limit.wslimit<0?-limit.wslimit:
      Math.trunc(limit.wslimit*(shops.length||1)+0.99);
    safe(cap,'compiled source CheckWholeStore cap');
    const held=shops.reduce((n,shop)=>n+shop.item[i],0);
    if(held+next[i]>cap){
      next[i]=cap-Math.min(held,cap);
      slots.add(i);
    }
    if(next[i]<0){next[i]=0;slots.add(i);}
    safe(next[i],'final wholesale');
  }
  return {next,slots,changes};
}

export function projectOriginalSparseAllPlus({
  world,reviewed,compiled,timespanSeconds,randomDraws,
  reviewedB39Span8640=false,
  reviewedB59Iron=null,ironEventActive=false,
  reviewedEventTimeSlice=false,r4PeriodPopulation=false,r4DataReadOverlay=null,
}){
  if(reviewed?.source!==ALL_PLUS_SOURCE||
    reviewed.population!==500000||reviewed.maxUsers!==50||
    reviewed.activeCount!==59||reviewed.absentCount!==20||
    !isGoodsCount(reviewed.plusSeconds?.length))
    bad('reviewed source metadata');
  safe(timespanSeconds,'positive timespan',1);
  // B-37's public command stays <=3600. A reviewed EVENT time slice may span
  // one whole source period. Otherwise only a B-39 source-reviewed
  // internal caller can request exactly 8640s; never surfaced as command input.
  if(timespanSeconds>(reviewedEventTimeSlice===true?SOURCE_PERIOD_SECONDS:3600) && !(reviewedB39Span8640===true &&
    timespanSeconds===8640))bad('post-sale timespan beyond reviewed bound');
  if(!Array.isArray(randomDraws)||randomDraws.length>118||
    randomDraws.some(v=>!Number.isSafeInteger(v)||v<0||v>=1000000))
    bad('explicit random millionths, maximum 118 samples');
  if(world?.market?.source!==ORIGINAL_SPARSE_MARKET_SOURCE||
    !validateSourceSparseMarket(world.market)||
    world.events!==null||!Array.isArray(world.shops)||
    (world.shops.length!==1&&!(world.shops.length<=50&&r4PeriodPopulation===true&&reviewedEventTimeSlice===true)))
    bad('requires original sparse market and exactly one shop');
  if(!Array.isArray(compiled?.limits)||!isGoodsCount(compiled.limits.length))
    bad('79 source caps required');
  // An isolated PLUS command must not silently bypass an already-known
  // persistent source EVENT: only B-56/B-59 can authorize its market effect.
  if(world?.period?.eventState&&
     typeof world.period.eventState==='object'&&
     Object.hasOwn(world.period.eventState,'plusup-tetu')&&
     ironEventActive!==true)
    bad('known source iron EVENT requires reviewed active PLUS overlay');
  if(world?.period?.eventState&&
     typeof world.period.eventState==='object'&&
     Object.hasOwn(world.period.eventState,'happy')&&
     reviewedEventTimeSlice!==true)
    bad('known source festival NOWFUNC cannot be bypassed by isolated PLUS');
  if(world?.period?.eventState&&
     typeof world.period.eventState==='object'&&
     Object.hasOwn(world.period.eventState,'ken-sale')&&
     reviewedEventTimeSlice!==true)
    bad('known source sword demand EVENT requires reviewed full lifecycle, not isolated PLUS');
  if(typeof ironEventActive!=='boolean'||
     (ironEventActive&&(
       reviewedB59Iron?.source!==B59_IRON_SOURCE||
       reviewedB59Iron.itemId!==5||
       reviewedB59Iron.plusSeconds!==720||
       reviewedB59Iron.basePlusSeconds!==-1200||
       reviewed.plusSeconds[4]!==-1200)))
    bad('unsupported original active EVENT item PLUS modifier');
  // In the actual frozen inc-turn, PLUS uses dynamic $DTpeople. R3's
  // reviewed 500000 initial-city constant may not silently survive the
  // 36h settlement where the original city population changes.
  if(typeof r4PeriodPopulation!=='boolean')
    bad('explicit reviewed population mode required');
  if(world?.period!==undefined&&
     world.period?.dtPeople!==reviewed.population&&
     r4PeriodPopulation!==true)
    bad('post-period population must use source-reviewed R4 PLUS mode');
  if(r4PeriodPopulation===true&&(
     world?.schema!==PERIOD_WORLD_SCHEMA||
     !Number.isSafeInteger(world.period?.dtPeople)||
     world.period.dtPeople<1||world.period.dtPeople>1000000000))
    bad('R4 dynamic population requires source-period numeric state');
  const sourcePopulation=r4PeriodPopulation?
    world.period.dtPeople:reviewed.population;
  const derivedPlus=r4DataReadOverlay===null?null:reviewedR4OverlayPlus(r4DataReadOverlay,world,reviewed);
  // An empty street holds no stock against CheckWholeStore; $#DT is -1.
  if(world.shops.some(shop=>!Array.isArray(shop?.item)||!isGoodsCount(shop.item.length)||
    shop.item.some(v=>!Number.isSafeInteger(v)||v<0)))
    bad('79 safe shop inventories required');
  let used=0;
  function rand(){
    if(used===randomDraws.length)bad('missing original random draw');
    return randomDraws[used++]/1000000;
  }
  const {next,slots,changes}=refillMarket({wholesale:world.market.wholesale,writtenSlots:world.market.sparseWrittenSlots,
    shops:world.shops,limits:compiled.limits,timespanSeconds,population:sourcePopulation,maxUsers:reviewed.maxUsers,rand,
    // Original DataRead loads the active plusup-tetu EVENT file before
    // inc-turn. Its generated ITEM #5 plus=720 overrides the compiled
    // -20m for this entire timespan, even if the EVENT expires later.
    plusSeconds:derivedPlus??reviewed.plusSeconds.map((plus,i)=>ironEventActive&&i===4?720:plus)});
  if(used!==randomDraws.length)bad('unused source random samples');
  const defined=[...slots].sort((a,b)=>a-b),present=new Set(defined);
  // Once original SetWholeStore has expanded the Perl wholesale array to
  // MAX_ITEM, later PLUS steps retain its 79-cell wire length.
  const wireLength=world.market.sourceWriteShape===wholeStoreShape(next)?
    next.length:(defined.at(-1)??-1)+1;
  const csv=Array.from({length:wireLength},
    (_,i)=>present.has(i)?String(next[i]):'').join(',');
  const market={...world.market,wholesale:next,
    originalWholesaleCsv:csv,sparseWrittenSlots:defined};
  if(!validateSourceSparseMarket(market))bad('invalid source sparse result');
  return {shops:world.shops,market,receipt:{
    action:'reviewed-sparse-all-plus',source:ALL_PLUS_SOURCE,
    timespanSeconds,drawsUsed:used,
    activeItemIds:changes.map(c=>c.itemId),
    signedChanges:changes,
    sparseWrittenSlots:defined,originalWholesaleCsv:csv,
    scope:ironEventActive?
      '59 original PLUS with active original ITEM #5 plus=720 loaded at DataRead; cap and RNG source reviewed; no general EVENT engine':
      'all 59 original PLUS declarations + one full 79 item cap, with explicit sampled rand; no natural sales/events/real time/CGI/persistence',
    ironVeinModifierApplied:ironEventActive,
  }};
}
