/** Source identity projection only. The trusted deployment supplies reviewed
 * original SCRIPT_NAME values bound to E's actual durable world identities.
 * Never infer MYDIR from a modern URL, rule ID, or client input. No global
 * common snapshot, filesystem, or transaction authority is created here. */
const fail=code=>{throw Object.assign(new Error(code),{code})};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&
 Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const street=s=>typeof s==='string'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const world=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(s);
export function createSourceStreetIdentityReader({bindings=[],readActiveStreet}={}){
 if(!Array.isArray(bindings)||typeof readActiveStreet!=='function')fail('INVALID_SOURCE_STREET_BINDINGS');
 const byStreet=new Map(),worlds=new Set(),codes=new Set();
 for(const row of bindings){
  if(!exact(row,['operatingStreetId','worldId','scriptName'])||!street(row.operatingStreetId)||
     !world(row.worldId)||typeof row.scriptName!=='string')fail('INVALID_SOURCE_STREET_BINDINGS');
  // inc-func.cgi derives MYDIR from SCRIPT_NAME's penultimate component.
  // Admit only the reviewed ASCII postal code domain and canonical absolute
  // CGI paths; unreviewed paths are not normalized or guessed.
  const match=/^\/(?:[A-Za-z0-9_-]+\/)*([A-Za-z0-9_]+)\/[A-Za-z0-9_-]+\.cgi$/.exec(row.scriptName);
  if(!match||match[0]!==row.scriptName)fail('INVALID_SOURCE_STREET_BINDINGS');
  const sourceStreetCode=match[1];
  if(byStreet.has(row.operatingStreetId)||worlds.has(row.worldId)||codes.has(sourceStreetCode))
   fail('SOURCE_STREET_BINDING_CONFLICT');
  byStreet.set(row.operatingStreetId,Object.freeze({worldId:row.worldId,sourceStreetCode}));
  worlds.add(row.worldId);codes.add(sourceStreetCode);
 }
 return Object.freeze({read(selection){
  if(!exact(selection,['operatingStreetId'])||!street(selection.operatingStreetId))fail('INVALID_STREET_SELECTION');
  const id=selection.operatingStreetId,configured=byStreet.get(id),active=readActiveStreet(id);
  if(!configured)fail('SOURCE_STREET_BINDING_UNAVAILABLE');
  if(!exact(active,['operatingStreetId','worldId','ruleModuleId','settingsVersionId','state','lifecycleRevision'])||
     active.operatingStreetId!==id||active.worldId!==configured.worldId||active.state!=='active'||
     active.ruleModuleId!=='standard-street'||active.settingsVersionId!=='standard-street-source-v1'||
     !Number.isSafeInteger(active.lifecycleRevision)||active.lifecycleRevision<1)
   fail('SOURCE_STREET_BINDING_CONFLICT');
  return Object.freeze({operatingStreetId:id,worldId:active.worldId,ruleModuleId:active.ruleModuleId,
   lifecycleRevision:active.lifecycleRevision,sourceStreetCode:configured.sourceStreetCode});
 }});
}
