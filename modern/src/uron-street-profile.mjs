/** Udon and soba street, item set 05-01-06(URon).
 * In progress: not in the list of runnable street rules, so no player or
 * administrator can open this street yet. Add it to street-rule-profiles.mjs
 * only when buying, making, selling and settlement are reviewed.
 */
import {defineStreetRuleProfile} from './platform/street-rule-profiles.mjs';
export const URON_STREET_PROFILE=defineStreetRuleProfile({
 ruleModuleId:'uron-street',
 settingsVersionId:'uron-street-source-v1',
 itemCount:83,
 typeCount:6,
 sourceCounts:{items:83,uses:154,events:19,functions:8},
 turnCounts:{events:19,chancelessEvents:2,goodsEvents:4,refilledGoods:41},
 shelfCosts:[0,1000,2000,4000,8000,16000,32000,64000],
 currencyPrefix:'￥',
 rumourEvents:[],
 // Names of the shop's own noodles, how often they were made, and time tricks.
 ownerTexts:['_so_e','udon','soba'],ownerCounters:['black','udoncnt','sobacnt'],
 jobs:['agri','fish','temp','udon','soba','man','black'],
 // These can be displayed, but the original gives them no buyers.
 zeroPopularityGoods:[63,66],
 wholesaleVoucher:{key:'uron-street-global-wholesale-voucher',itemId:59,itemName:'抽獎卷',limit:1000,
  minTotal:500000,sourceLine:4116,logBefore:'收到來自市場的抽獎卷',logAfter:'枚了'},
 transport:{kind:'bicycle-and-car',bicycleIndex:78,carIndex:81},
 sourceBaseline:'14c64c80',
 originalCoreCommit:'738d71a2985fd088f2ca90f25145706392ee2365',
 contentPins:{
  'modern/streets/uron/custom/inc-item-data.cgi':'5623f8bebc2bd941cf8520d7b0f3d7cc7ceb278f',
  'modern/streets/uron/custom/inc-rebel-data.cgi':'923634e58a05beca9ab004515fc7669d53a1ba3a',
  'modern/streets/uron/custom/inc-turn.cgi':'5da4a602dda254124c0ffb7eb2cffdba1ee2c72d',
 },
});
