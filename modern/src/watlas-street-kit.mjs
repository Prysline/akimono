/** What the sea street brings to the shared street module, as
 * uron-street-kit.mjs does for the udon street: besides goods, uses and turn
 * rules it reads seas, fleets and voyages from the save. */
import {WATLAS_STREET_PROFILE as profile} from './watlas-street-profile.mjs';
import {reviewWatlasStreetTurn} from './watlas-street-turn-rules.mjs';
import {writeStreetMarket} from './street-turn-rules.mjs';
import {compileStreetUses} from './street-use-compiler.mjs';
import {openWatlasUses,prepareWatlasUse,readWatlasTables,runWatlasUse} from './watlas-street-use-callbacks.mjs';
import {readStreetFiles} from './street-local-files.mjs';
import {streetGuildNames} from './original-r4-street-guild.mjs';
import {parseDsl} from './parse-dsl.mjs';
export function createWatlasStreetKit(sources){
 const turnRules=reviewWatlasStreetTurn(sources),{model,goods}=turnRules;
 const limits=Object.freeze(turnRules.limits.map(({limit,wslimit})=>Object.freeze({code:true,limit,wslimit})));
 const uses=openWatlasUses(compileStreetUses({itemDsl:sources.itemDsl,model,limits,profile}));
 const key=r=>r.itemId+':'+r.useId,listed=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
 if(!listed(uses.filter(r=>r.streetCallback?.needsTarget).map(key),profile.targetUses)||!listed(uses.filter(r=>r.streetBefore==='routesel').map(key),profile.choiceUses)||
  !listed(uses.filter(r=>r.streetCallback?.messageLimit).map(r=>key(r)+r.streetCallback.messageLimit),Object.entries(profile.messageUses).map(([k,n])=>k+n)))throw new RangeError('sea street kit: special uses');
 const scales=new Map([...parseDsl(sources.itemDsl,'custom/inc-item-data.cgi').blocks,...parseDsl(sources.rebelDsl,'custom/inc-rebel-data.cgi').blocks]
  .filter(b=>b.kind==='ITEM').map(b=>[Number(b.fields.no[0].value),b.fields.scale?.at(-1).value??'個']));
 const catalog=Object.freeze(Array.from({length:profile.itemCount},(_,i)=>{const m=model.items.find(x=>x.id===i+1);return Object.freeze({name:m.name,price:m.price,limit:limits[i].limit,scale:scales.get(i+1)});}));
 const tables=readWatlasTables({itemDsl:sources.itemDsl,model});
 return Object.freeze({profile,turnRules,model,goods,limits,uses,plusSeconds:turnRules.plusSeconds,
  clock:Object.freeze({periodSeconds:turnRules.turnSlices.periodSeconds,clockShiftSeconds:turnRules.turnSlices.shiftSeconds}),
  prepareUse:({rule,world,shop})=>prepareWatlasUse({rule,shop,files:readStreetFiles(world)}),
  runUse:({world,now,...input})=>runWatlasUse({...input,now,files:readStreetFiles(world),town:world.period.town,catalog,tables,
   guildNames:{...Object.fromEntries(world.shops.filter(s=>s.guild).map(s=>[s.guild,''])),...streetGuildNames(world)}}),writeMarket:writeStreetMarket,
  dockSources:Object.freeze({dock:sources.dockSource,submit:sources.dockSubmitSource,sea:sources.seaSource,tradehouse:sources.tradeHouseSource})});
}
