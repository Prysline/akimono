/** Sea trade street, item set 05-01-20(WA).
 * In progress: not in the list of runnable street rules, so no player or
 * administrator can open this street yet. Add it to street-rule-profiles.mjs
 * only when buying, fleets, selling and settlement are reviewed.
 */
import {defineStreetRuleProfile} from './platform/street-rule-profiles.mjs';
export const WATLAS_STREET_PROFILE=defineStreetRuleProfile({
 ruleModuleId:'watlas-street',streetName:'海商街',
 settingsVersionId:'watlas-street-source-v1',
 itemCount:88,palaceTaskCount:5,
 // Free goods the market refills: anyone may take them for nothing.
 freeGoods:{4:{code:'edit-showcase',plus:'1d',flag:'noshowcase|norequest'},22:{code:'book-help',plus:'4h',flag:'noshowcase'}},
 peerGoods:58,openingMoney:200000,openingGoods:[[4,1],[24,10]],openingSeconds:50400,openingNews:'開設新商店了。',
 typeCount:9,
 sourceCounts:{items:88,uses:136,events:4,functions:7},
 // The rumours start at 150%: more than once a day on average.
 turnCounts:{greatestChance:1500,events:4,chancelessEvents:2,goodsEvents:0,refilledGoods:87},
 // UpdateResetAfter: see watlas-street-turn-rules.mjs.
 afterSettlement:true,
 shelfCosts:[0,2000,4000,8000,16000,32000,64000,128000],
 currencyPrefix:'￥',
 rumourEvents:[],
 timedEvents:['happy'],
 ownerTexts:['_so_e'],ownerCounters:[],
 jobs:['shipb','pirate','pros','explore','trader'],
 // These can be displayed, but the original gives them no buyers.
 zeroPopularityGoods:[2,88],
 // @@FUNCBUY of this street is a draw, not a reward for the amount paid:
 // more than 10 goods in one market purchase win a gift voucher once in 100.
 wholesaleVoucher:{key:'watlas-street-global-wholesale-voucher',itemId:24,itemName:'禮物卷',limit:10,
  minTotal:0,moreThan:10,drawAbove:990000,sourceLine:3787,logBefore:'在市場的抽獎中得到禮物卷',logAfter:'枚。'},
 transport:{kind:'explorer',job:'explore'},
 sourceBaseline:'14c64c80',
 originalCoreCommit:'738d71a2985fd088f2ca90f25145706392ee2365',
 contentPins:{
  'modern/streets/watlas/custom/inc-item-data.cgi':'88e0bede047408191f613b5675657e2a126b2ced',
  'modern/streets/watlas/custom/inc-rebel-data.cgi':'923634e58a05beca9ab004515fc7669d53a1ba3a',
  'modern/streets/watlas/custom/inc-palace.cgi':'be9d45df629b040e34253813e6c400be71bc5d8a',
  'modern/streets/watlas/custom/inc-sea.cgi':'67f4b8195088cbe5062a4d42b0b6cdf2d89d6fb8',
  'modern/streets/watlas/custom/inc-atlas.cgi':'0751f26a9799af1b167fa674e2844bd7ab59b15e',
  'modern/streets/watlas/custom/inc-dock.cgi':'13500445cf5a642ddf58d4421fb9754220040dcb',
 },
});
