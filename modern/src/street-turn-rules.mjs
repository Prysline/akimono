/** What every street except the standard one brings to an original turn
 * (inc-turn.cgi, period.cgi): its goods, caps, events and market, read from
 * its own rule files. The street adds its own callbacks as `parts`; see
 * original-r4-street-turn.mjs for what each returns.
 */
import {createHash} from 'node:crypto';
import {parseDsl} from './parse-dsl.mjs';
import {streetSourcePins} from './platform/street-rule-profiles.mjs';
import {loadStandardStreetModel} from './standard-street-model.mjs';
import {compileStreetItemLimits} from './street-item-limits.mjs';
import {reviewNormalCommerceItems,validateNormalCommerceInventory} from './reviewed-normal-commerce-items.mjs';
import {reviewOriginalCompiledEventCatalog} from './original-event-compiled-catalog.mjs';
import {reviewR4EventItemParams,projectR4EventItemParams} from './original-r4-event-item-param.mjs';
import {reviewOriginalR4TimeSlices} from './original-r4-time-slices.mjs';
import {refillMarket} from './original-sparse-all-plus.mjs';
import {registerStreetTurnRules} from './original-r4-street-turn.mjs';
const fail=m=>{throw new RangeError('street turn rules: '+m);};
const MAX_USER=50;
/** The shared inc-turn.cgi, for a street without a file of its own. */
const SHARED_TURN='b8a4980275f475a952846a8d6072fad45f8dff50';
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const shapeOf=count=>'whole-store-'+count;
/** The wholesale line as it is saved: only used slots, or all of them once the
 * original has written the whole list. */
export function writeStreetMarket(market,wholesale,slots){
 const count=wholesale.length,written=[...slots].sort((a,b)=>a-b),used=new Set(written),length=market.sourceWriteShape===shapeOf(count)?count:(written.at(-1)??-1)+1;
 return {...market,wholesale:[...wholesale],sparseWrittenSlots:written,originalWholesaleCsv:Array.from({length},(_,i)=>used.has(i)?String(wholesale[i]):'').join(',')};
}
const isMarket=(m,count)=>Array.isArray(m?.wholesale)&&m.wholesale.length===count&&m.wholesale.every(n=>Number.isSafeInteger(n)&&n>=0)&&
 [undefined,shapeOf(count)].includes(m.sourceWriteShape)&&Array.isArray(m.sparseWrittenSlots)&&m.sparseWrittenSlots.every((n,i,a)=>Number.isSafeInteger(n)&&n>=0&&n<count&&(i===0||n>a[i-1]))&&
 m.wholesale.every((n,i)=>n===0||m.sparseWrittenSlots.includes(i))&&writeStreetMarket(m,m.wholesale,m.sparseWrittenSlots).originalWholesaleCsv===m.originalWholesaleCsv;
/** turnSource is the street's own file if it has one, standardTurnSource the
 * shared one that the goods review reads. parts receives {itemDsl,model,
 * limits,goods} and returns saleStyle, startEvents, drawsPerShop, itemTurn,
 * prizes, start, happy and, for some streets, afterSettlement. */
export function reviewStreetTurn({itemDsl,rebelDsl,compilerSource,turnSource,standardTurnSource,showcaseSource,configSource},profile,parts){
 const count=profile.itemCount;
 const pins=streetSourcePins({itemDsl:'',rebelDsl:'',turnSource:SHARED_TURN},profile),sources={itemDsl,rebelDsl,turnSource};
 for(const [key,pin] of Object.entries(pins))if(typeof sources[key]!=='string'||blob(sources[key])!==pin)fail('source drift '+key);
 const model=loadStandardStreetModel(itemDsl,rebelDsl,profile),blocks=[itemDsl,rebelDsl].flatMap(t=>parseDsl(t,'custom').blocks);
 const limits=compileStreetItemLimits({items:blocks.filter(b=>b.kind==='ITEM'),model});
 const goods=reviewNormalCommerceItems({itemDsl,compilerSource,showcaseSource,turnSource:standardTurnSource},profile);
 const events=reviewOriginalCompiledEventCatalog({itemDsl,rebelDsl,compilerSource,turnSource},profile);
 const params=reviewR4EventItemParams({catalog:events,compilerSource,model},profile),{startEvents,...own}=parts({itemDsl,model,limits,goods});
 const plusSeconds=Object.freeze([...model.items].sort((a,b)=>a.id-b.id).map(({plusRaw})=>{
  if(plusRaw===null)return 0;
  const m=/^(-?)([1-9]\d*)([mhd])$/.exec(plusRaw);if(!m)fail('market refill '+plusRaw);
  return (m[1]?-1:1)*Number(m[2])*{m:60,h:3600,d:86400}[m[3]];
 }));
 if(plusSeconds.filter(Boolean).length!==profile.turnCounts.refilledGoods)fail('refilled goods');
 const messages={};
 for(const b of blocks)if(b.kind==='EVENT'&&b.fields.startmsg)
  messages[b.fields.code[0].value]=Object.freeze({startMessage:b.fields.startmsg[0].value,endMessage:b.fields.endmsg[0].value});
 for(const e of events.compiled)if(e.compiled&&(e.callbacks.start!==null)!==startEvents.includes(e.code)||Object.hasOwn(messages,e.code)!==(e.baseTimeSeconds>0))fail('event kind '+e.code);
 for(const [code,m] of Object.entries(messages)){const e=events.compiled.find(x=>x.code===code);messages[code]=Object.freeze({...m,baseTimeSeconds:e.baseTimeSeconds,plusTimeSeconds:e.plusTimeSeconds});}
 return registerStreetTurnRules({profile,limits,model,goods,upkeepCosts:goods.upkeepCosts,plusSeconds,
  catalog:events.compiled,eventCatalog:events,params,turnSlices:reviewOriginalR4TimeSlices({turnSource,configSource}),
  check:shop=>validateNormalCommerceInventory(shop,{limits},goods),
  timed:code=>Object.hasOwn(messages,code)?messages[code]:null,
  overlay({world,activeOrder,rebellion}){
   if(!isMarket(world.market,count))fail('market');
   const state=world.period.eventState,groups=activeOrder.map(code=>events.compiled.find(e=>e.code===code)?.group);
   if([...activeOrder].sort().join()!==Object.keys(state).sort().join()||activeOrder.some(code=>!Object.hasOwn(messages,code)&&!(code==='rebel'&&rebellion))||
    new Set(groups).size!==groups.length)fail('active events');
   let items=plusSeconds.map((plus,i)=>({itemId:i+1,popular:goods.saleRules[i+1]?.popularSeconds??0,point:goods.saleRules[i+1]?.point??0,plus}));
   for(const code of activeOrder)if(params.rules[code].length)items=projectR4EventItemParams({reviewed:params,eventCode:code,items}).items;
   return Object.freeze({activeOrder:Object.freeze([...activeOrder]),plusSeconds:Object.freeze(items.map(i=>i.plus)),
    saleRules:Object.freeze(Object.fromEntries(Object.entries(goods.saleRules).map(([id,r])=>[id,Object.freeze({...r,popularSeconds:items[id-1].popular,point:items[id-1].point})])))});
  },
  refill({shops,market,population,spanSeconds,plusSeconds,draw}){
   const {next,slots}=refillMarket({wholesale:market.wholesale,writtenSlots:market.sparseWrittenSlots,shops,limits,timespanSeconds:spanSeconds,population,maxUsers:MAX_USER,plusSeconds,rand:()=>draw()/1000000});
   return {market:writeStreetMarket(market,next,slots)};
  },
  ...own,
 });
}
