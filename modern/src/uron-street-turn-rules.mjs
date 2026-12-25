/** The udon street's part of one original turn (inc-turn.cgi, period.cgi),
 * put together from its reviewed pieces for original-r4-street-turn.mjs.
 */
import {createHash} from 'node:crypto';
import {parseDsl} from './parse-dsl.mjs';
import {URON_STREET_PROFILE as profile} from './uron-street-profile.mjs';
import {streetSourcePins} from './platform/street-rule-profiles.mjs';
import {loadStandardStreetModel} from './standard-street-model.mjs';
import {compileStreetItemLimits} from './street-item-limits.mjs';
import {reviewNormalCommerceItems,validateNormalCommerceInventory} from './reviewed-normal-commerce-items.mjs';
import {reviewOriginalCompiledEventCatalog} from './original-event-compiled-catalog.mjs';
import {reviewR4EventItemParams,projectR4EventItemParams} from './original-r4-event-item-param.mjs';
import {reviewOriginalR4TimeSlices} from './original-r4-time-slices.mjs';
import {refillMarket} from './original-sparse-all-plus.mjs';
import {registerStreetTurnRules} from './original-r4-street-turn.mjs';
import {URON_SALE_STYLE,projectUronItemTurn,reviewUronPrizes,projectUronPrizes} from './uron-street-turn.mjs';
import {URON_START_EVENTS,projectUronEventStart,projectUronHappy} from './uron-street-events.mjs';
const fail=m=>{throw new RangeError('udon street turn rules: '+m);};
const count=profile.itemCount,MAX_USER=50,LOTS=65;
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const SHAPE='whole-store-'+count;
/** The wholesale line as it is saved: only used slots, or all of them once the
 * original has written the whole list. */
export function writeUronMarket(market,wholesale,slots){
 const written=[...slots].sort((a,b)=>a-b),used=new Set(written),length=market.sourceWriteShape===SHAPE?count:(written.at(-1)??-1)+1;
 return {...market,wholesale:[...wholesale],sparseWrittenSlots:written,originalWholesaleCsv:Array.from({length},(_,i)=>used.has(i)?String(wholesale[i]):'').join(',')};
}
const isMarket=m=>Array.isArray(m?.wholesale)&&m.wholesale.length===count&&m.wholesale.every(n=>Number.isSafeInteger(n)&&n>=0)&&
 [undefined,SHAPE].includes(m.sourceWriteShape)&&Array.isArray(m.sparseWrittenSlots)&&m.sparseWrittenSlots.every((n,i,a)=>Number.isSafeInteger(n)&&n>=0&&n<count&&(i===0||n>a[i-1]))&&
 m.wholesale.every((n,i)=>n===0||m.sparseWrittenSlots.includes(i))&&writeUronMarket(m,m.wholesale,m.sparseWrittenSlots).originalWholesaleCsv===m.originalWholesaleCsv;
/** turnSource is this street's own file, standardTurnSource the shared one
 * that the goods review reads; the two differ only in how goods are sold. */
export function reviewUronStreetTurn({itemDsl,rebelDsl,compilerSource,turnSource,standardTurnSource,showcaseSource,configSource}){
 const pins=streetSourcePins({itemDsl:'',rebelDsl:'',turnSource:''},profile),sources={itemDsl,rebelDsl,turnSource};
 for(const [key,pin] of Object.entries(pins))if(typeof sources[key]!=='string'||blob(sources[key])!==pin)fail('source drift '+key);
 const model=loadStandardStreetModel(itemDsl,rebelDsl,profile),blocks=[itemDsl,rebelDsl].flatMap(t=>parseDsl(t,'custom').blocks);
 const limits=compileStreetItemLimits({items:blocks.filter(b=>b.kind==='ITEM'),model});
 const goods=reviewNormalCommerceItems({itemDsl,compilerSource,showcaseSource,turnSource:standardTurnSource},profile);
 const events=reviewOriginalCompiledEventCatalog({itemDsl,rebelDsl,compilerSource,turnSource},profile);
 const params=reviewR4EventItemParams({catalog:events,compilerSource,model},profile),prizes=reviewUronPrizes({itemDsl,model,limits});
 const plusSeconds=Object.freeze([...model.items].sort((a,b)=>a.id-b.id).map(({plusRaw})=>{
  if(plusRaw===null)return 0;
  const m=/^(-?)([1-9]\d*)([mhd])$/.exec(plusRaw);if(!m)fail('market refill '+plusRaw);
  return (m[1]?-1:1)*Number(m[2])*{m:60,h:3600,d:86400}[m[3]];
 }));
 if(plusSeconds.filter(Boolean).length!==profile.turnCounts.refilledGoods)fail('refilled goods');
 const messages={};
 for(const b of blocks)if(b.kind==='EVENT'&&b.fields.startmsg)
  messages[b.fields.code[0].value]=Object.freeze({startMessage:b.fields.startmsg[0].value,endMessage:b.fields.endmsg[0].value});
 for(const e of events.compiled)if(e.compiled&&(e.callbacks.start!==null)!==URON_START_EVENTS.includes(e.code)||Object.hasOwn(messages,e.code)!==(e.baseTimeSeconds>0))fail('event kind '+e.code);
 for(const [code,m] of Object.entries(messages)){const e=events.compiled.find(x=>x.code===code);messages[code]=Object.freeze({...m,baseTimeSeconds:e.baseTimeSeconds,plusTimeSeconds:e.plusTimeSeconds});}
 return registerStreetTurnRules({profile,limits,model,goods,saleStyle:URON_SALE_STYLE,upkeepCosts:goods.upkeepCosts,plusSeconds,
  catalog:events.compiled,eventCatalog:events,params,turnSlices:reviewOriginalR4TimeSlices({turnSource,configSource}),
  // Sales 121, item turns 3, decay, a start and an event draw or two, all lots.
  drawsPerShop:175+limits[LOTS-1].limit,
  check:shop=>validateNormalCommerceInventory(shop,{limits},goods),
  timed:code=>Object.hasOwn(messages,code)?messages[code]:null,
  overlay({world,activeOrder,rebellion}){
   if(!isMarket(world.market))fail('market');
   const state=world.period.eventState,groups=activeOrder.map(code=>events.compiled.find(e=>e.code===code)?.group);
   if([...activeOrder].sort().join()!==Object.keys(state).sort().join()||activeOrder.some(code=>!Object.hasOwn(messages,code)&&!(code==='rebel'&&rebellion))||
    new Set(groups).size!==groups.length)fail('active events');
   let items=plusSeconds.map((plus,i)=>({itemId:i+1,popular:goods.saleRules[i+1]?.popularSeconds??0,point:goods.saleRules[i+1]?.point??0,plus}));
   for(const code of activeOrder)if(params.rules[code].length)items=projectR4EventItemParams({reviewed:params,eventCode:code,items}).items;
   return Object.freeze({activeOrder:Object.freeze([...activeOrder]),plusSeconds:Object.freeze(items.map(i=>i.plus)),
    saleRules:Object.freeze(Object.fromEntries(Object.entries(goods.saleRules).map(([id,r])=>[id,Object.freeze({...r,popularSeconds:items[id-1].popular,point:items[id-1].point})])))});
  },
  itemTurn({shops,spanSeconds,draw}){
   const turned=projectUronItemTurn({shops,spanSeconds,draw,limits});
   return {...turned,affected:turned.shops.filter((s,i)=>s.item.some((n,k)=>n!==shops[i].item[k])).length};
  },
  prizes:({shops,draw})=>projectUronPrizes({reviewed:prizes,shops,draw}),
  refill({shops,market,population,spanSeconds,plusSeconds,draw}){
   const {next,slots}=refillMarket({wholesale:market.wholesale,writtenSlots:market.sparseWrittenSlots,shops,limits,timespanSeconds:spanSeconds,population,maxUsers:MAX_USER,plusSeconds,rand:()=>draw()/1000000});
   return {market:writeUronMarket(market,next,slots)};
  },
  start:({code,shops,draw,drawLottery})=>projectUronEventStart({code,shops,draw,drawLottery}),
  happy:({shops,draw})=>projectUronHappy({shops,draw}),
 });
}
