/** The one list of street rules this build can run.
 * A street is created with a rule ID and a settings version. Platform and core
 * code asks this table instead of naming the standard street, so adding a
 * street with other rules means adding a reviewed row here. A pair that is not
 * listed is always refused. The rule ID and settings version are part of saved
 * data: never rename or reuse a released one.
 */
const profile=o=>Object.freeze({...o,contentPins:Object.freeze({...o.contentPins})});
export const STANDARD_STREET_PROFILE=profile({
 ruleModuleId:'standard-street',
 settingsVersionId:'standard-street-source-v1',
 itemCount:79,
 sourceBaseline:'08fdd3b31ff130e66d0337360430fda3d73fdc8d',
 originalCoreCommit:'738d71a2985fd088f2ca90f25145706392ee2365',
 contentPins:{
  'custom/inc-item-data.cgi':'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',
  'custom/inc-rebel-data.cgi':'923634e58a05beca9ab004515fc7669d53a1ba3a',
 },
});
const profiles=Object.freeze([STANDARD_STREET_PROFILE]);
export const listStreetRuleProfiles=()=>profiles;
export const findStreetRuleProfile=ruleModuleId=>profiles.find(p=>p.ruleModuleId===ruleModuleId)??null;
export const findStreetSettingsProfile=settingsVersionId=>profiles.find(p=>p.settingsVersionId===settingsVersionId)??null;
export const isStreetRule=ruleModuleId=>findStreetRuleProfile(ruleModuleId)!==null;
export const isStreetSettingsVersion=settingsVersionId=>findStreetSettingsProfile(settingsVersionId)!==null;
/** True only when both IDs belong to the same listed street rule. */
export const isStreetRulePair=(ruleModuleId,settingsVersionId)=>
 findStreetRuleProfile(ruleModuleId)?.settingsVersionId===settingsVersionId&&typeof settingsVersionId==='string';
