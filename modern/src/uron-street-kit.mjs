/** What the udon street brings to the shared street module: its goods, uses,
 * purchase voucher and turn rules. standard-street-module.mjs holds everything
 * both streets do the same way; without a kit it runs the standard street.
 */
import {URON_STREET_PROFILE as profile} from './uron-street-profile.mjs';
import {reviewUronStreetTurn} from './uron-street-turn-rules.mjs';
import {writeStreetMarket} from './street-turn-rules.mjs';
import {compileStreetUses} from './street-use-compiler.mjs';
import {openUronUses,runUronUse} from './uron-street-use-callbacks.mjs';
/** standardTurnSource is the shared inc-turn.cgi, see reviewUronStreetTurn. */
export function createUronStreetKit(sources){
 const turnRules=reviewUronStreetTurn(sources),{model,goods}=turnRules;
 const limits=Object.freeze(turnRules.limits.map(({limit,wslimit})=>Object.freeze({code:true,limit,wslimit})));
 const uses=openUronUses(compileStreetUses({itemDsl:sources.itemDsl,model,limits,profile}));
 const itemNames=Object.freeze(Array.from({length:profile.itemCount},(_,i)=>model.items.find(x=>x.id===i+1).name));
 return Object.freeze({profile,turnRules,model,goods,limits,uses,plusSeconds:turnRules.plusSeconds,
  clock:Object.freeze({periodSeconds:turnRules.turnSlices.periodSeconds,clockShiftSeconds:turnRules.turnSlices.shiftSeconds}),
  runUse:input=>runUronUse({...input,itemNames}),writeMarket:writeStreetMarket});
}
