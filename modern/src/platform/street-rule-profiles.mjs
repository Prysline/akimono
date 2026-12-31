import {createHash} from 'node:crypto';
import {listStreetGoods,requireGoods} from './street-goods.mjs';
/** The one list of street rules this build can run.
 * A street is created with a rule ID and a settings version. Platform and core
 * code asks this table instead of naming the standard street, so adding a
 * street with other rules means adding a reviewed row here. A pair that is not
 * listed is always refused. The rule ID and settings version are part of saved
 * data: never rename or reuse a released one.
 * Goods are named by code (street-goods.mjs) and stored here as the numbers of
 * the street.
 */
export const defineStreetRuleProfile=o=>Object.freeze({...o,contentPins:Object.freeze({...o.contentPins}),openingGoods:Object.freeze(o.openingGoods.map(x=>Object.freeze([...x]))),
 sourceCounts:Object.freeze({...o.sourceCounts}),turnCounts:Object.freeze({...o.turnCounts}),shelfCosts:Object.freeze([...o.shelfCosts]),
 rumourEvents:Object.freeze([...o.rumourEvents]),...(o.targetUses?{targetUses:Object.freeze([...o.targetUses]),messageUses:Object.freeze({...o.messageUses})}:{}),...(o.choiceUses?{choiceUses:Object.freeze([...o.choiceUses])}:{}),...(o.sailing?{sailing:Object.freeze({...o.sailing})}:{}),...(o.noodles?{noodles:Object.freeze({...o.noodles})}:{}),...(o.freeGoods?{freeGoods:Object.freeze({...o.freeGoods})}:{}),...(o.timedEvents?{timedEvents:Object.freeze([...o.timedEvents])}:{}),ownerTexts:Object.freeze([...o.ownerTexts]),ownerCounters:Object.freeze([...o.ownerCounters]),jobs:Object.freeze([...o.jobs]),
 zeroPopularityGoods:Object.freeze([...o.zeroPopularityGoods]),
 wholesaleVoucher:Object.freeze({...o.wholesaleVoucher}),transport:Object.freeze({...o.transport})});
const STANDARD='standard-street-source-v1',URON='uron-street-source-v1',WATLAS='watlas-street-source-v1';
/** What a street needs before its shops can go to sea: goods by code and the
 * four jobs. Returns the numbers of this street, or refuses with everything
 * the street lacks. street-sailing.mjs runs on the result. */
export function defineSailing(settingsVersionId,{goods,jobs}){
 for(const [role,n] of Object.entries({ships:7,exploreFleets:4,tradeFleets:4,armedFleets:4,reports:6,townMaps:6}))
  if(goods[role]?.length!==n)throw new RangeError('sailing needs '+n+' '+role);
 const roles=['bread','rum','seaman','coin','firstTownGoods'],ids=requireGoods(settingsVersionId,Object.fromEntries([...roles.map(r=>[r,goods[r]]),
  ...Object.entries(goods).filter(([,v])=>Array.isArray(v)).flatMap(([role,codes])=>codes.map((code,i)=>[role+'.'+(i+1),code]))]));
 return Object.freeze({jobs:Object.freeze({explorer:jobs.explorer,trader:jobs.trader,pirate:jobs.pirate,navy:jobs.navy}),
  goods:Object.freeze(Object.fromEntries(Object.entries(goods).map(([role,v])=>[role,Array.isArray(v)?Object.freeze(v.map((_,i)=>ids[role+'.'+(i+1)])):ids[role]])))});
}
const standard=requireGoods(STANDARD,{shelfTool:'standard:edit-showcase',voucher:'standard:gift',forbiddenBook:'standard:badgossip',appraising:'standard:skill-mekiki'});
const udon=requireGoods(URON,{guide:'udon:tool-hint',lots:'udon:tool-huku',ownUdon:'udon:udon-origi',ownSoba:'udon:soba-origi',dirtyBowl:'udon:tool-yogore',token:'udon:tool-syou',
 bicycle:'udon:tool-ziten',car:'udon:tool-kuruma',udonCook:'udon:man-udon',sobaCook:'udon:man-soba',handyman:'udon:man-benri',gang:'udon:man-black',udonRecipe:'udon:tool-udon',sobaRecipe:'udon:tool-soba'});
const sea=requireGoods(WATLAS,{shelfTool:'sea:edit-showcase',helpBook:'sea:book-help',voucher:'sea:gift',jobSecrets:'sea:jobchange',berry:'sea:badgossip',advertising:'sea:cm'});
const each=(head,tails)=>tails.split(' ').map(t=>head+t);
const seaSailing=defineSailing(WATLAS,{jobs:{explorer:'explore',trader:'trader',pirate:'pirate',navy:'pros'},goods:{
 // Ships from the weakest to the strongest; reports and maps by sea.
 ships:each('sea:ship-','a c b d e f g'),bread:'sea:bread',rum:'sea:lamb',seaman:'sea:seaman',coin:'sea:coin',
 exploreFleets:each('sea:convoy-','aa ab ac ad'),tradeFleets:each('sea:convoy-','ba bb bc bd'),armedFleets:each('sea:convoy-','ca cb cc cd'),
 reports:each('sea:discover-','a b c d e f'),townMaps:each('sea:town-','a b c d e f'),
 // What the one town of a new street sells.
 firstTownGoods:'sea:woolen'}});
export const STANDARD_STREET_PROFILE=defineStreetRuleProfile({
 ruleModuleId:'standard-street',streetName:'標準街',
 settingsVersionId:STANDARD,
 itemCount:listStreetGoods(STANDARD).length,palaceTaskCount:6,
 // @@FUNCNEW: the time a new shop starts with, and the news of its opening.
 openingMoney:100000,openingGoods:[[standard.shelfTool,1],[standard.voucher,5]],openingSeconds:43200,openingNews:'開設新商店了。',
 typeCount:10,
 sourceCounts:{items:79,uses:116,events:25,functions:7},
 // Events the original compiler keeps, those without a chance of their own,
 // those that change goods, and goods the market refills or uses up.
 turnCounts:{events:17,chancelessEvents:2,goodsEvents:9,refilledGoods:59},
 // CostShowcase1 to 8: upkeep of one to eight shelves at each settlement.
 shelfCosts:[0,2000,4000,8000,16000,32000,64000,128000],
 currencyPrefix:'\\',
 // Events a player starts by using goods; the event list does not hold them.
 rumourEvents:['kill-ken','kill-yoroi','kill-tate','kill-tue'],
 // Entries a shop may keep in its own record ($DT->{user}).
 ownerTexts:['_so_e'],ownerCounters:[],
 // Goods with a price that players may buy from each other's shelves.
 peerGoods:67,
 jobs:['drug','tool','weapon','armor','material','book','peddle','cow'],
 // The forbidden book can be displayed but the original natural sale gives it no buyers.
 zeroPopularityGoods:[standard.forbiddenBook],
 // @@FUNCBUY: one voucher per minTotal spent in a market purchase.
 wholesaleVoucher:{key:'standard-street-global-wholesale-voucher',itemId:standard.voucher,itemName:'禮物卷',limit:10,
  minTotal:500000,sourceLine:3369,logBefore:'收到了市場贈送的禮物卷',logAfter:'枚'},
 // @@FUNCINIT: who needs less time to send goods.
 transport:{kind:'appraiser-and-peddler',appraiserIndex:standard.appraising-1,job:'peddle'},
 sourceBaseline:'08fdd3b31ff130e66d0337360430fda3d73fdc8d',
 originalCoreCommit:'738d71a2985fd088f2ca90f25145706392ee2365',
 contentPins:{
  'custom/inc-item-data.cgi':'7a18185e98b32aee82ca1ce30d6f3c395157dbcb',
  'custom/inc-rebel-data.cgi':'923634e58a05beca9ab004515fc7669d53a1ba3a',
 },
});
export const URON_STREET_PROFILE=defineStreetRuleProfile({
 ruleModuleId:'uron-street',streetName:'烏龍麵街',
 settingsVersionId:URON,
 itemCount:listStreetGoods(URON).length,palaceTaskCount:7,
 peerGoods:61,openingMoney:200000,openingGoods:[[udon.guide,1]],openingSeconds:86400,openingNews:'拉著一輛拖車，出現在城鎮上了。',
 typeCount:6,
 sourceCounts:{items:83,uses:154,events:19,functions:8},
 turnCounts:{events:19,chancelessEvents:2,goodsEvents:4,refilledGoods:41},
 shelfCosts:[0,1000,2000,4000,8000,16000,32000,64000],
 currencyPrefix:'￥',
 rumourEvents:[],
 // Uses that name another shop, and uses that take a text of so many characters.
 targetUses:[3,4,5].map(n=>udon.gang+':'+n),messageUses:{[udon.udonCook+':11']:30,[udon.sobaCook+':11']:30,[udon.handyman+':10']:100,[udon.udonRecipe+':1']:30,[udon.sobaRecipe+':1']:30},
 // Events that last for a while and change goods or popularity meanwhile.
 timedEvents:['udon-boom','soba-boom','plusup-katuo','plusup-tyouzame','happy'],
 // Names of the shop's own noodles, how often they were made, and time tricks.
 ownerTexts:['_so_e','udon','soba'],ownerCounters:['black','udoncnt','sobacnt'],
 // The noodles a shop can name, and the entry that holds the name.
 noodles:{[udon.ownUdon]:'udon',[udon.ownSoba]:'soba'},
 jobs:['agri','fish','temp','udon','soba','man','black'],
 // These can be displayed, but the original gives them no buyers.
 zeroPopularityGoods:[udon.dirtyBowl,udon.token],
 wholesaleVoucher:{key:'uron-street-global-wholesale-voucher',itemId:udon.lots,itemName:'抽獎卷',limit:1000,
  minTotal:500000,sourceLine:4116,logBefore:'收到來自市場的抽獎卷',logAfter:'枚了'},
 transport:{kind:'bicycle-and-car',bicycleIndex:udon.bicycle-1,carIndex:udon.car-1},
 sourceBaseline:'14c64c80',
 originalCoreCommit:'738d71a2985fd088f2ca90f25145706392ee2365',
 contentPins:{
  'modern/streets/uron/custom/inc-item-data.cgi':'5623f8bebc2bd941cf8520d7b0f3d7cc7ceb278f',
  'modern/streets/uron/custom/inc-rebel-data.cgi':'923634e58a05beca9ab004515fc7669d53a1ba3a',
  'modern/streets/uron/custom/inc-turn.cgi':'5da4a602dda254124c0ffb7eb2cffdba1ee2c72d',
  'modern/streets/uron/custom/inc-palace.cgi':'399dafc49cc4021c72ed5ae1dee896dd36d606ca',
 },
});
/** Sea trade street, item set 05-01-20(WA). */
export const WATLAS_STREET_PROFILE=defineStreetRuleProfile({
 ruleModuleId:'watlas-street',streetName:'海商街',
 settingsVersionId:WATLAS,
 itemCount:listStreetGoods(WATLAS).length,palaceTaskCount:5,
 // Free goods the market refills: anyone may take them for nothing.
 freeGoods:{[sea.shelfTool]:{code:'edit-showcase',plus:'1d',flag:'noshowcase|norequest'},[sea.helpBook]:{code:'book-help',plus:'4h',flag:'noshowcase'}},
 peerGoods:58,openingMoney:200000,openingGoods:[[sea.shelfTool,1],[sea.voucher,10]],openingSeconds:50400,openingNews:'開設新商店了。',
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
 targetUses:[sea.advertising+':1',sea.berry+':0',sea.berry+':1'],messageUses:Object.fromEntries(seaSailing.goods.townMaps.map(id=>[id+':0',18])),
 // A trading fleet is sent to one of the towns of its sea.
 choiceUses:seaSailing.goods.tradeFleets.flatMap(id=>[0,1,2,3,4,5].map(n=>id+':'+n)),
 jobs:['shipb','pirate','pros','explore','trader'],
 sailing:seaSailing,
 // These can be displayed, but the original gives them no buyers.
 zeroPopularityGoods:[sea.jobSecrets,sea.berry],
 // @@FUNCBUY of this street is a draw, not a reward for the amount paid:
 // more than 10 goods in one market purchase win a gift voucher once in 100.
 wholesaleVoucher:{key:'watlas-street-global-wholesale-voucher',itemId:sea.voucher,itemName:'禮物卷',limit:10,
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
  'modern/streets/watlas/custom/dock.cgi':'250db8fc8c02b987e27c86cc16f7b74741fd294d',
  'modern/streets/watlas/custom/tradehouse.cgi':'52ba38bc57f7b4f9327b505a744cf8811f2f8e03',
 },
});
/** True when a shop of this street may keep this entry in its own record.
 * A noodle name may hold a colon; the record is joined with commas only. */
export const isOwnerEntry=(profile,key,value)=>profile.ownerCounters.includes(key)?
 Number.isSafeInteger(Number(value))&&/^\d{1,15}$/.test(String(value)):
 profile.ownerTexts.includes(key)&&typeof value==='string'&&value!==''&&
 !(key==='_so_e'?/[\r\n\t,:]/:/[\r\n,]/).test(value);
/** Pins for reading a street's sources: the shared ones, with the files this
 * street has of its own in their place. */
export function streetSourcePins(shared,profile){
 const own=name=>Object.entries(profile.contentPins).find(([file])=>file.endsWith('/'+name))?.[1];
 return Object.fromEntries(Object.entries(shared).map(([key,pin])=>[key,
  own({itemDsl:'inc-item-data.cgi',dsl:'inc-item-data.cgi',rebelDsl:'inc-rebel-data.cgi',rebel:'inc-rebel-data.cgi',turnSource:'inc-turn.cgi',turn:'inc-turn.cgi'}[key])??pin]));
}
const profiles=Object.freeze([STANDARD_STREET_PROFILE,URON_STREET_PROFILE,WATLAS_STREET_PROFILE]);
/** The street whose own files these are. All of them must belong to the same
 * listed street; anything else is read as the standard street, whose pins then
 * refuse it. For reviews that get the sources but not the street. */
export function streetProfileOf(pins,sources){
 return profiles.find(p=>Object.entries(streetSourcePins(pins,p)).every(([k,pin])=>pin===pins[k]||
  typeof sources?.[k]==='string'&&createHash('sha1').update('blob '+Buffer.byteLength(sources[k])+'\0').update(sources[k]).digest('hex')===pin)&&
  Object.entries(streetSourcePins(pins,p)).some(([k,pin])=>pin!==pins[k]))??STANDARD_STREET_PROFILE;
}
export const listStreetRuleProfiles=()=>profiles;
export const findStreetRuleProfile=ruleModuleId=>profiles.find(p=>p.ruleModuleId===ruleModuleId)??null;
export const findStreetSettingsProfile=settingsVersionId=>profiles.find(p=>p.settingsVersionId===settingsVersionId)??null;
export const isStreetRule=ruleModuleId=>findStreetRuleProfile(ruleModuleId)!==null;
export const isStreetSettingsVersion=settingsVersionId=>findStreetSettingsProfile(settingsVersionId)!==null;
/** True only when both IDs belong to the same listed street rule. */
export const isStreetRulePair=(ruleModuleId,settingsVersionId)=>
 findStreetRuleProfile(ruleModuleId)?.settingsVersionId===settingsVersionId&&typeof settingsVersionId==='string';

/** Shape checks for shared code that sees a goods list but not its street.
 * They accept the count of any listed rule; the world validator in
 * game-core-contract.mjs pins each world to the count of its own street. */
const goodsCounts=new Set(profiles.map(p=>p.itemCount));
const eventCounts=new Set(profiles.map(p=>p.turnCounts.events));
/** How many kinds of EVENT the order of a turn lists: all of its street. */
export const isEventCount=n=>eventCounts.has(n);
export const isGoodsCount=n=>goodsCounts.has(n);
export const MAX_GOODS_ID=Math.max(...goodsCounts);
/** Bound for pure calculations only, which also run for a street that is still
 * being built (sea street, 88 goods). Requests, saves and worlds must use
 * MAX_GOODS_ID: a listed street never accepts goods it does not have. */
export const MAX_CALCULATED_GOODS=Math.max(MAX_GOODS_ID,88);
/** MAX_USER of the original _config.cgi: how many shops one street holds. */
export const MAX_STREET_SHOPS=50;
/** Length of a well-formed goods list; otherwise a count no such list has. */
export const goodsLength=list=>Array.isArray(list)&&isGoodsCount(list.length)?list.length:MAX_GOODS_ID;
/** Saved marker: the market line holds every goods slot, not only used ones. */
export const wholeStoreShape=list=>'whole-store-'+goodsLength(list);
