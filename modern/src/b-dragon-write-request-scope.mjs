/** B81: one source-only slime-s dispatch over the four reviewed effect
 * adapters. No dynamic require, due-clock dispatch, actor issuance, IO,
 * RNG consumption, publication, receipt, or second authority.
 */
import {reviewScopedDragonFacility,parseScopedDragonFacilityCommand,materializeScopedDragonFacilityEffect} from './b-account-dragon-facility-scope.mjs';
import {reviewScopedDragonPurchase,parseScopedDragonPurchaseCommand,materializeScopedDragonPurchaseEffect} from './b-account-dragon-purchase-scope.mjs';
import {reviewScopedDragonEntry,parseScopedDragonEntryCommand,materializeScopedDragonEntryEffect} from './b-account-dragon-entry-scope.mjs';
import {reviewScopedDragonParent,parseScopedDragonParentCommand,materializeScopedDragonParentEffect} from './b-account-dragon-parent-scope.mjs';
const reviews=new WeakMap();
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const data=(x,k)=>plain(x)&&Object.getOwnPropertyDescriptor(x,k)?.enumerable&&Object.hasOwn(Object.getOwnPropertyDescriptor(x,k),'value');
const fail=m=>{throw new RangeError('Scoped dragon write request: '+m)};
const families={
 facility:{review:reviewScopedDragonFacility,parse:parseScopedDragonFacilityCommand,effect:materializeScopedDragonFacilityEffect},
 purchase:{review:reviewScopedDragonPurchase,parse:parseScopedDragonPurchaseCommand,effect:materializeScopedDragonPurchaseEffect},
 entry:{review:reviewScopedDragonEntry,parse:parseScopedDragonEntryCommand,effect:materializeScopedDragonEntryEffect},
 parent:{review:reviewScopedDragonParent,parse:parseScopedDragonParentCommand,effect:materializeScopedDragonParentEffect}
};
const routes={'ranch-new':['rcedit','facility'],'stable-new':['stedit','facility'],'stable-large':['stedit','facility'],
 'jockey-new':['jkedit','facility'],'dragon-new':['dredit','purchase'],ent:['dredit','entry'],torace:['dredit','entry'],
 retire:['predit','parent'],preg:['predit','parent']};
export function reviewScopedDragonWriteRequest(sources){
 if(!exact(sources,Object.keys(families)))fail('exact source families');
 const tokens=Object.fromEntries(Object.entries(families).map(([key,f])=>[key,f.review(sources[key])]));
 const token=Object.freeze({committable:false});reviews.set(token,tokens);return token;
}
function select(mode,body){
 if(!exact(body,['expectedRevision','command'])||!data(body.command,'kind')||typeof body.command.kind!=='string'||
    !Object.hasOwn(routes,body.command.kind))fail('reviewed command required');
 const [sourceMode,family]=routes[body.command.kind];
 if(mode!==sourceMode)fail('original mode/command mismatch');
 return {family,body:families[family].parse(body)};
}
/** A server can validate the original handler selection before gathering
 * files. The branch-specific parser remains the only command schema.
 */
export function parseScopedDragonWriteRequest({mode,body}={}){
 const s=select(mode,body);
 return {mode,family:s.family,body:s.body};
}
/** D owns the real single CoLock/DataRead/CheckUserPass, request binding,
 * generation, clock, observations and ordered execution. Only dispatch
 * the selected existing adapter; never execute the main slime due handler.
 * Preserve the original effect object including partial failure semantics.
 */
export function materializeScopedDragonWriteRequest({review,mode,body,world,actor,commonScope,common,observedAtSeconds,draws,checkNGName}={}){
 const tokens=reviews.get(review);
 if(!tokens)fail('reviewed write request required');
 const s=select(mode,body);
 if(!exact(actor,['worldId','streetId','revision','shopId','ownerName']))fail('trusted owner scope');
 if(s.family==='entry'&&draws!==undefined&&(!Array.isArray(draws)||draws.length!==0))fail('entry has no source RNG');
 const args={review:tokens[s.family],world,actor,commonScope,common,observedAtSeconds,body:s.body};
 if(s.family!=='entry')args.draws=draws;
 if(s.family==='facility')args.checkNGName=checkNGName;
 return families[s.family].effect(args);
}
