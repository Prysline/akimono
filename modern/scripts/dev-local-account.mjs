/** Explicit desktop loopback account entry. No legacy ID1 API or reset. */
export {isShopRestriction} from '../src/original-r4-shop-restriction.mjs';
import http from 'node:http';
import fs from 'node:fs';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
import {checkRuntimeEnvironment} from '../src/runtime-environment.mjs';
import {createStandardStreetModule} from '../src/standard-street-module.mjs';
import {reviewOriginalPeriodBootstrap,createOriginalPeriodSeed} from '../src/original-period-world-seed.mjs';
import {createPeriodMemoryWorld,createSourceReviewedMemoryWorldAdapter,executeMemoryCommand} from '../src/game-core-contract.mjs';
import {beginReviewedWorldHistory,verifyReviewedWorldHistory} from '../src/reviewed-world-time-history.mjs';
import {createReviewedHistoryCheckpointStore,fingerprintReviewedCheckpointRuntime,CHECKPOINT_DIRECTORY} from '../src/reviewed-history-checkpoint-store.mjs';
import {STANDARD_STREET_PROFILE,findStreetRuleProfile} from '../src/platform/street-rule-profiles.mjs';
import {createWatlasStreetKit} from '../src/watlas-street-kit.mjs';
import {createUronStreetKit} from '../src/uron-street-kit.mjs';
import {isReviewedOrdinaryCommand} from '../src/reviewed-ordinary-command-policy.mjs';
import {createLocalWorldSaveStore,AccountRecoveryRequiredError,AccountPublicationUncertainError} from '../src/local-world-save-store.mjs';
import {createIndependentPeriodDiskStore,independentPeriodDiskDigest,PERIOD_DISK_DIRECTORY} from '../src/r4-independent-period-disk-store.mjs';
import {createCommittedOwnerCredentialReader,createCredentialOwnerAuthenticator} from '../src/r4-owner-credential-record.mjs';
import {createStableOwnerSessions} from '../src/r4-stable-owner-sessions.mjs';
import {reviewCommittedAccountSchedule,projectCommittedAccountSchedule} from '../src/r4-committed-account-schedule.mjs';
import {createAccountWorldPublisher} from '../src/r4-account-world-publisher.mjs';
import {createAccountEntryStaticHandler} from '../src/r4-account-entry-static.mjs';
import {reviewOriginalLibrary,describeOriginalLibrary,libraryFileOf} from '../src/original-library-view.mjs';
import {createAccountUseResultPresenter} from '../src/r4-account-use-result.mjs';
import {createAccountHttpHandler} from '../src/r4-account-http.mjs';
import {reviewAccountStreetLists} from '../src/b-account-street-lists.mjs';
import {reviewAccountPalace} from '../src/b-account-palace-read.mjs';
import {reviewAccountLord} from '../src/b-account-lord-read.mjs';
import {reviewAccountArmy} from '../src/b-account-army-read.mjs';
import {reviewOriginalStreetNews} from '../src/original-r4-news-view.mjs';
import {reviewOriginalNewsAwards} from '../src/original-r4-news-awards.mjs';
import {reviewOriginalNewsInformation} from '../src/original-r4-news-ranking.mjs';

const root=new URL('../../',import.meta.url);
const sourcePaths={
 itemDsl:'custom/inc-item-data.cgi',rebelDsl:'custom/inc-rebel-data.cgi',originalConfigSource:'_config.cgi',
 originalPalaceViewSource:'modern/tests/original-perl/pinned-palace.cgi',
 originalPalaceSubmitSource:'modern/tests/original-perl/pinned-palace-s.cgi',
 originalPalaceConfigSource:'custom/inc-palace.cgi',
 originalBoardListSource:'modern/tests/original-perl/pinned-req.cgi',originalBoardDetailSource:'modern/tests/original-perl/pinned-req-l.cgi',originalBoardFormSource:'modern/tests/original-perl/pinned-req-f.cgi',
 originalBoardSubmitSource:'modern/tests/original-perl/pinned-req-s.cgi',originalBoardReaderSource:'modern/tests/original-perl/pinned-inc-req.cgi',
 originalBrideSource:'modern/tests/original-perl/pinned-bride.cgi',originalBrideEditSource:'modern/tests/original-perl/pinned-inc-html-bride-edit.cgi',
 originalStreetProductSource:'modern/tests/original-perl/pinned-shop-a.cgi',
 originalStreetShopSource:'modern/tests/original-perl/pinned-shop-b.cgi',
 originalStreetPageSource:'modern/tests/original-perl/pinned-street-shop-page.cgi',
 originalLordPublicSource:'modern/tests/original-perl/pinned-lord-public.cgi',
 originalLordOfficeSource:'modern/tests/original-perl/pinned-lord-f.cgi',
 originalLordCommandSource:'modern/tests/original-perl/pinned-lord-s.cgi',
 originalBrideSource:'modern/tests/original-perl/pinned-bride.cgi',originalHometownSource:'modern/tests/original-perl/pinned-hometown.cgi',originalBrideEditSource:'modern/tests/original-perl/pinned-inc-html-bride-edit.cgi',originalBrideFormSource:'modern/tests/original-perl/pinned-inc-html-bride.cgi',originalBrideViewSource:'modern/tests/original-perl/pinned-inc-html-bride-list.cgi',
 originalHometownMapSource:'custom/inc-hometown.cgi',originalBrideTimeSource:'modern/tests/original-perl/pinned-time.cgi',
 originalScenerySource:'modern/tests/original-perl/pinned-town-scenery.cgi',originalSceneryMapSource:'custom/inc-town.cgi',
 originalDwarfSource:'modern/tests/original-perl/pinned-dwarf.cgi',originalDwarfEditSource:'modern/tests/original-perl/pinned-inc-dwarf-edit.cgi',originalDwarfFormSource:'modern/tests/original-perl/pinned-inc-dwarf-form.cgi',originalDwarfViewSource:'modern/tests/original-perl/pinned-inc-dwarf.cgi',
 originalGuildConfigSource:'modern/tests/original-perl/pinned-config.cgi',originalGuildHallSource:'modern/tests/original-perl/pinned-gd.cgi',originalGuildEstablishSource:'modern/tests/original-perl/pinned-gd-b.cgi',originalGuildPermitSource:'modern/tests/original-perl/pinned-gd-m.cgi',originalGuildEntrySource:'modern/tests/original-perl/pinned-inc-gd-entry.cgi',
 originalGuildPersonnelSource:'modern/tests/original-perl/pinned-gd-e.cgi',originalGuildCommandSource:'modern/tests/original-perl/pinned-gd-s.cgi',originalGuildCommandFormSource:'modern/tests/original-perl/pinned-inc-guild-cmd.cgi',originalGuildDetailSource:'modern/tests/original-perl/pinned-gd-o.cgi',originalGuildInfoSource:'modern/tests/original-perl/pinned-gd-i.cgi',
 originalGuildBoardSource:'modern/tests/original-perl/pinned-gd-bbs.cgi',originalGuildBoardEditSource:'modern/tests/original-perl/pinned-inc-gd-bbs.cgi',originalGuildMenuSource:'modern/tests/original-perl/pinned-inc-gd.cgi',
 originalMessageBoardSource:'modern/tests/original-perl/pinned-treebbs.cgi',originalMessageBoardConfigSource:'modern/tests/original-perl/pinned-inc-treebbs.cgi',originalMessageBoardEditSource:'modern/tests/original-perl/pinned-inc-treebbs-edit.cgi',originalMessageBoardViewSource:'modern/tests/original-perl/pinned-inc-treebbs-view.cgi',
 originalMessageBoardListSource:'modern/tests/original-perl/pinned-inc-treebbs-list.cgi',originalMessageBoardThreadSource:'modern/tests/original-perl/pinned-inc-treebbs-all.cgi',originalMessageBoardDecoderSource:'modern/tests/original-perl/pinned-inc-dec.cgi',
 originalArenaDragonSource:'modern/tests/original-perl/pinned-inc-dragon.cgi',originalArenaMainSource:'modern/tests/original-perl/pinned-slime.cgi',originalArenaListSource:'modern/tests/original-perl/pinned-slime-l.cgi',originalArenaEditSource:'modern/tests/original-perl/pinned-slime-s.cgi',
 originalArenaReadASource:'modern/tests/original-perl/pinned-drreada.cgi',originalArenaReadBSource:'modern/tests/original-perl/pinned-drreadb.cgi',originalArenaReadCSource:'modern/tests/original-perl/pinned-drreadc.cgi',originalArenaWriterSource:'modern/tests/original-perl/pinned-drwrite.cgi',
 originalArenaLogSource:'modern/tests/original-perl/pinned-drlog.cgi',originalArenaRanchEditSource:'modern/tests/original-perl/pinned-inc-dras-rcedit.cgi',originalArenaStableEditSource:'modern/tests/original-perl/pinned-inc-dras-stedit.cgi',originalArenaJockeyEditSource:'modern/tests/original-perl/pinned-inc-dras-jkedit.cgi',
 originalArenaDragonEditSource:'modern/tests/original-perl/pinned-inc-dras-dredit.cgi',originalArenaParentEditSource:'modern/tests/original-perl/pinned-inc-dras-predit.cgi',originalArenaTrainingStepSource:'modern/tests/original-perl/pinned-inc-dr-edit1.cgi',originalArenaRaceStepSource:'modern/tests/original-perl/pinned-inc-dr-edit2.cgi',
 originalArenaNewsSource:'modern/tests/original-perl/pinned-dragon-info.cgi',originalArenaRaceSource:'modern/tests/original-perl/pinned-dragon-rd.cgi',originalArenaRanchSource:'modern/tests/original-perl/pinned-dragon-ranch.cgi',originalArenaStableSource:'modern/tests/original-perl/pinned-dragon-stable.cgi',
 originalArenaJockeySource:'modern/tests/original-perl/pinned-dragon-jock.cgi',originalArenaDetailSource:'modern/tests/original-perl/pinned-dragon-detail.cgi',originalArenaParentSource:'modern/tests/original-perl/pinned-dragon-pr.cgi',
 originalLetterSource:'modern/tests/original-perl/pinned-letter.cgi',originalLetterEditSource:'modern/tests/original-perl/pinned-inc-letter-edit.cgi',originalLetterFormSource:'modern/tests/original-perl/pinned-inc-letter-form.cgi',originalLetterViewSource:'modern/tests/original-perl/pinned-inc-letter.cgi',originalLetterHelperSource:'modern/tests/original-perl/pinned-plug-letter.cgi',originalSubSource:'modern/tests/original-perl/pinned-sub.cgi',
 originalArmySubmitSource:'modern/tests/original-perl/pinned-army-s.cgi',
 originalArmySource:'modern/tests/original-perl/pinned-army.cgi',
 originalArmyFacilitySource:'modern/tests/original-perl/pinned-army-view.cgi',
 originalAdminInitSource:'modern/tests/original-perl/core-inc-admin-func.cgi',
 originalDataReadSource:'modern/tests/original-perl/inc-func.cgi',
 originalDataWriteSource:'modern/tests/original-perl/write.cgi',
 originalTurnSource:'modern/tests/original-perl/inc-turn.cgi',
 originalRequestIndexSource:'index.cgi',
 originalRequestActionSource:'action.cgi',
 originalRequestBuyViewSource:'modern/tests/original-perl/core-buy-view.cgi',
 originalRequestItemFormSource:'modern/tests/original-perl/core-item-form.cgi',
 originalRequestItemSubmitSource:'modern/tests/original-perl/core-item-submit.cgi',
 originalWholeSource:'modern/tests/original-perl/whole.cgi',
 originalCompilerSource:'modern/tests/original-perl/inc-makeitem.cgi',
 originalBuySource:'modern/tests/original-perl/buy-s.cgi',
 originalBuyItemSource:'modern/tests/original-perl/item.cgi',
 originalBuyCalcSource:'modern/tests/original-perl/calc.cgi',
 originalMarketSource:'modern/tests/original-perl/market.cgi',
 originalWholesaleMarketListSource:'modern/tests/original-perl/core-shop-m.cgi',originalWholesalePageSource:'modern/tests/original-perl/core-page.cgi',originalWholesaleLocaleSource:'modern/tests/original-perl/core-news-zh_TW.po',originalWholesaleImageSource:'modern/tests/original-perl/core-img.cgi',
 originalItemSource:'modern/tests/original-perl/item.cgi',
 originalDetailSource:'modern/tests/original-perl/core-detail.cgi',
 originalPeriodSource:'modern/tests/original-perl/period.cgi',
 originalUseSource:'modern/tests/original-perl/use.cgi',
 originalItemHelperSource:'modern/tests/original-perl/core-inc-item.cgi',
 originalNewSource:'modern/tests/original-perl/new.cgi',
 originalCustomSource:'modern/tests/original-perl/pinned-custom.cgi',
 originalLogSource:'modern/tests/original-perl/pinned-log.cgi',
 originalNewsViewSource:'modern/tests/original-perl/core-log-view.cgi',
 originalNewsHtmlSource:'modern/tests/original-perl/core-inc-html-log.cgi',
 originalNewsAwardSource:'modern/tests/original-perl/core-inc-html-ranking-3.cgi',
 originalNewsRankingSource:'modern/tests/original-perl/core-inc-html-ranking.cgi',originalNewsTopSource:'modern/tests/original-perl/core-inc-html-top.cgi',
 originalNewsDignitySource:'modern/tests/original-perl/core-inc-html-ranking-2.cgi',originalNewsOwnerInfoSource:'modern/tests/original-perl/core-inc-html-ownerinfo.cgi',
 originalNewsTimeSource:'modern/tests/original-perl/core-time.cgi',
 originalShowcaseSource:'modern/tests/original-perl/sc-s.cgi',
 coreLocaleSource:'modern/tests/original-perl/pinned-core-zh_TW.po',localLocaleSource:'locale/zh_TW.po',localeLoaderSource:'custom/inc-locale.cgi',
 originalMembershipSource:'modern/tests/original-perl/pinned-membership-user.cgi',
 originalUserSource:'modern/tests/original-perl/pinned-user.cgi',originalErrorSource:'modern/tests/original-perl/pinned-error.cgi',originalGuildSource:'modern/tests/original-perl/pinned-guild.cgi',originalGuildsubSource:'modern/tests/original-perl/pinned-guildsub.cgi',
 originalLoginSource:'modern/tests/original-perl/pinned-login.cgi',
 originalIpSource:'modern/tests/original-perl/pinned-ip.cgi',
 originalLoginMainSource:'modern/tests/original-perl/core-main.cgi',
 originalNameSource:'modern/tests/original-perl/core-name.cgi',
 originalSettingsFormSource:'modern/tests/original-perl/pinned-other.cgi',originalOwnerMainViewSource:'modern/tests/original-perl/core-inc-main.cgi',
 originalIconListSource:'modern/tests/original-perl/core-icon.cgi',originalImagePluginSource:'modern/tests/original-perl/core-img.cgi',originalNewFormSource:'custom/inc-new.cgi',
 originalStockViewSource:'modern/tests/original-perl/core-stock.cgi',
 originalMarketSurveySource:'modern/tests/original-perl/core-shop-c.cgi',
 originalItemDetailViewSource:'modern/tests/original-perl/core-item-detail.cgi',
 originalShowcaseViewSource:'modern/tests/original-perl/core-inc-sc.cgi',
 originalBalanceViewSource:'modern/tests/original-perl/core-balance.cgi',
 originalInfoViewSource:'modern/tests/original-perl/core-inc-info.cgi',
 originalUseSubmitSource:'modern/tests/original-perl/core-item-s.cgi',
 originalDiscardFormSource:'modern/tests/original-perl/core-inc-item-throw.cgi',
 originalDiscardSubmitSource:'modern/tests/original-perl/core-item-t.cgi',
 originalSweepFormSource:'modern/tests/original-perl/core-sweep.cgi',
 originalSweepSubmitSource:'modern/tests/original-perl/core-sweep-s.cgi',
 originalWisSource:'modern/tests/original-perl/pinned-wis.cgi',originalWisMenuSource:'custom/inc-menu.cgi',
};
// A street other than the standard one replaces its own files. The standard
// turn file stays beside them: the udon rules are reviewed against it.
const streetSourcePaths={'uron-street':{itemDsl:'modern/streets/uron/custom/inc-item-data.cgi',rebelDsl:'modern/streets/uron/custom/inc-rebel-data.cgi',
 originalPalaceConfigSource:'modern/streets/uron/custom/inc-palace.cgi',originalTurnSource:'modern/streets/uron/custom/inc-turn.cgi',standardTurnSource:sourcePaths.originalTurnSource},
 'watlas-street':{...Object.fromEntries(Object.entries({itemDsl:'inc-item-data',rebelDsl:'inc-rebel-data',originalPalaceConfigSource:'inc-palace',
  dockSource:'dock',dockSubmitSource:'inc-dock',seaSource:'inc-sea',tradeHouseSource:'tradehouse'}).map(([k,f])=>[k,'modern/streets/watlas/custom/'+f+'.cgi'])),standardTurnSource:sourcePaths.originalTurnSource}};
const streetKits={'uron-street':s=>createUronStreetKit({itemDsl:s.itemDsl,rebelDsl:s.rebelDsl,turnSource:s.originalTurnSource,standardTurnSource:s.standardTurnSource,
 compilerSource:s.originalCompilerSource,showcaseSource:s.originalShowcaseSource,configSource:s.originalConfigSource}),
 'watlas-street':s=>createWatlasStreetKit({itemDsl:s.itemDsl,rebelDsl:s.rebelDsl,turnSource:s.originalTurnSource,standardTurnSource:s.standardTurnSource,
  compilerSource:s.originalCompilerSource,showcaseSource:s.originalShowcaseSource,configSource:s.originalConfigSource,
  dockSource:s.dockSource,dockSubmitSource:s.dockSubmitSource,seaSource:s.seaSource,tradeHouseSource:s.tradeHouseSource})};
const STANDARD_RULE=STANDARD_STREET_PROFILE.ruleModuleId;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const streetListSourceStrings=sources=>({product:sources.originalStreetProductSource,
 shop:sources.originalStreetShopSource,page:sources.originalStreetPageSource,config:sources.originalConfigSource,read:sources.originalDataReadSource});
const palaceSourceStrings=sources=>({view:sources.originalPalaceViewSource,handler:sources.originalPalaceSubmitSource,
 palaceConfig:sources.originalPalaceConfigSource,read:sources.originalDataReadSource,write:sources.originalDataWriteSource,
 detail:sources.originalDetailSource,custom:sources.originalCustomSource,config:sources.originalConfigSource});
const lordSourceStrings=s=>({public:s.originalLordPublicSource,army:s.originalArmySource,detail:s.originalDetailSource,custom:s.originalCustomSource,func:s.originalDataReadSource,config:s.originalConfigSource,office:s.originalLordOfficeSource,command:s.originalLordCommandSource,calc:s.originalBuyCalcSource,write:s.originalDataWriteSource});
const armySourceStrings=s=>({view:s.originalArmyFacilitySource,army:s.originalArmySource,calc:s.originalBuyCalcSource,
 config:s.originalConfigSource,turn:s.originalTurnSource,write:s.originalDataWriteSource,read:s.originalDataReadSource,
 detail:s.originalDetailSource,custom:s.originalCustomSource});
const newsSourceStrings=sources=>({newsViewSource:sources.originalNewsViewSource,newsHtmlSource:sources.originalNewsHtmlSource,newsPageSource:sources.originalWholesalePageSource,newsTimeSource:sources.originalNewsTimeSource,logSource:sources.originalLogSource,configSource:sources.originalConfigSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,compilerSource:sources.originalCompilerSource,ownerMainSource:sources.originalLoginMainSource,readSource:sources.originalDataReadSource,localeSource:sources.originalWholesaleLocaleSource});
const awardSourceStrings=s=>({newsSource:s.originalNewsViewSource,awardSource:s.originalNewsAwardSource,readSource:s.originalDataReadSource,detailSource:s.originalDetailSource,customSource:s.originalCustomSource,configSource:s.originalConfigSource,localeSource:s.originalWholesaleLocaleSource});
const rankingSourceStrings=s=>({...awardSourceStrings(s),rankingSource:s.originalNewsRankingSource,topSource:s.originalNewsTopSource,dignitySource:s.originalNewsDignitySource,ownerInfoSource:s.originalNewsOwnerInfoSource,pageSource:s.originalWholesalePageSource,timeSource:s.originalNewsTimeSource,imageSource:s.originalWholesaleImageSource,itemDsl:s.itemDsl,compilerSource:s.originalCompilerSource,showcaseSource:s.originalShowcaseSource,turnSource:s.originalTurnSource});
export const readAccountSources=async(ruleModuleId=STANDARD_RULE)=>Object.fromEntries(await Promise.all(Object.entries({...sourcePaths,...streetSourcePaths[ruleModuleId]}).map(async([k,p])=>[k,normalizeLocalSourceText(await readFile(new URL(p,root),'utf8'))])));
async function loadAccountRuntime({ruleModuleId=STANDARD_RULE,enableReviewedOwnerInformation=false,enableReviewedStableCareerChange=false}={}){
const profile=findStreetRuleProfile(ruleModuleId);
if(profile===null||profile!==STANDARD_STREET_PROFILE&&!Object.hasOwn(streetKits,ruleModuleId))throw Error('unknown street rule');
const runtime=checkRuntimeEnvironment();
const sources=await readAccountSources(ruleModuleId),streetKit=streetKits[ruleModuleId]?.(sources)??null;
const streetModule=createStandardStreetModule({...sources,streetKit,expectedNativeInterpreter:runtime.interpreter,
 enableReviewedOwnerInformation,enableReviewedStableCareerChange:enableReviewedStableCareerChange&&!streetKit,
 enableReviewedNormalTime:true,enableReviewedCrossPeriod:true,enableReviewedMarketCommerce:true,enableReviewedStableSourceTime:true,
 enableReviewedOwnerLogin:true,enableReviewedAccountPasswordChange:true,enableReviewedAccountRegistration:true,
 localFileSources:{bride:sources.originalBrideSource,brideEdit:sources.originalBrideEditSource,request:sources.originalBoardReaderSource,requestSubmit:sources.originalBoardSubmitSource},
 ownerRequestSources:{handler:sources.originalBoardSubmitSource,reader:sources.originalBoardReaderSource,detail:sources.originalBoardDetailSource,list:sources.originalBoardListSource,
  form:sources.originalBoardFormSource,calc:sources.originalBuyCalcSource,config:sources.originalConfigSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,action:sources.originalRequestActionSource,
  func:sources.originalDataReadSource,compiler:sources.originalCompilerSource,write:sources.originalDataWriteSource},
 peerBuyFormSource:sources.originalRequestBuyViewSource,originalBuyFormSource:sources.originalRequestBuyViewSource,
 ownerGuildSources:{handler:sources.originalGuildCommandSource,guild:sources.originalGuildSource,calc:sources.originalBuyCalcSource,personnel:sources.originalGuildPersonnelSource,user:sources.originalMembershipSource},
 ownerHouseSources:{wrapper:sources.originalBrideSource,town:sources.originalHometownSource,edit:sources.originalBrideEditSource,form:sources.originalBrideFormSource,view:sources.originalBrideViewSource,
  map:sources.originalHometownMapSource,calc:sources.originalBuyCalcSource,config:sources.originalConfigSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,func:sources.originalDataReadSource,
  time:sources.originalBrideTimeSource,detail:sources.originalDetailSource,compiler:sources.originalCompilerSource},
 ownerDwarfSources:{wrapper:sources.originalDwarfSource,edit:sources.originalDwarfEditSource,form:sources.originalDwarfFormSource,view:sources.originalDwarfViewSource,calc:sources.originalBuyCalcSource,
  config:sources.originalConfigSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,func:sources.originalDataReadSource,
  letterSources:letterSourceStrings(sources)},
 ownerArmySources:{...armySourceStrings(sources),command:sources.originalArmySubmitSource},
 ownerLordSources:{conflict:{armyCommand:sources.originalArmySubmitSource,army:sources.originalArmySource,calc:sources.originalBuyCalcSource,config:sources.originalConfigSource,view:sources.originalArmyFacilitySource},
  office:{view:sources.originalLordOfficeSource,command:sources.originalLordCommandSource,calc:sources.originalBuyCalcSource,config:sources.originalConfigSource},
  play:{read:sources.originalDataReadSource,write:sources.originalDataWriteSource,custom:sources.originalCustomSource,detail:sources.originalDetailSource,config:sources.originalConfigSource}},
 ownerPalaceSources:{viewSource:sources.originalPalaceViewSource,handlerSource:sources.originalPalaceSubmitSource,palaceConfigSource:sources.originalPalaceConfigSource},
 enableReviewedOwnerProfile:true,ownerProfileSources:{formSource:sources.originalSettingsFormSource,ownerMainSource:sources.originalOwnerMainViewSource,
  listSource:sources.originalIconListSource,imagePluginSource:sources.originalImagePluginSource,newFormSource:sources.originalNewFormSource,turnSource:sources.originalTurnSource},
 enableReviewedOwnerUse:true,
 enableReviewedDiscard:true,enableReviewedSweep:true,enableReviewedStableGiftVariants:!streetKit,enableReviewedStableShowcaseResize:!streetKit,enableReviewedStableBookWork:!streetKit,
 wisSources:{wis:sources.originalWisSource,menu:sources.originalWisMenuSource,query:sources.originalDataReadSource}});
if(streetModule.capabilities.includes('open-shop')||
 !['initialize-source-market','market-buy','edit-showcase',streetKit?'owner-use-item':'use-item'].every(c=>streetModule.capabilities.includes(c)))
 throw Error('account source capabilities missing');
 reviewAccountStreetLists({sources:streetListSourceStrings(sources),streetModule,itemDsl:sources.itemDsl});
 reviewAccountPalace(palaceSourceStrings(sources));
 reviewAccountLord(lordSourceStrings(sources));
 reviewAccountArmy(armySourceStrings(sources));
 reviewOriginalStreetNews(newsSourceStrings(sources),profile);
 reviewOriginalNewsAwards(awardSourceStrings(sources));
 reviewOriginalNewsInformation(rankingSourceStrings(sources));
const reviewed=reviewOriginalPeriodBootstrap({periodSource:sources.originalPeriodSource,adminSource:sources.originalAdminInitSource,
 readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,reviewedB41:streetModule.reviewedB41??streetKit?.clock});
const createInitialWorld=({worldId,nowSeconds})=>createPeriodMemoryWorld({worldId,streetId:streetModule.id,nowSeconds,period:createOriginalPeriodSeed(reviewed)});
const historyPolicy={streetModule,createInitialWorld,isOrdinaryCommand:c=>isReviewedOrdinaryCommand(c,streetModule),
 verifyOrdinaryDraws:(_world,c)=>!Object.hasOwn(c,'randomDraws')};
const identity=fingerprintReviewedCheckpointRuntime({sourceDirectory:fileURLToPath(new URL('modern/src/',root)),
 entrypoint:fileURLToPath(import.meta.url),sources:['D80-account-local.v1',...Object.values(sources)]});
if(identity.interpreter!==runtime.interpreter)throw Error('native interpreter changed during account startup');
return {sources,streetModule,profile,createInitialWorld,historyPolicy,identity};
}

// Trusted deployment discovery, never request input. The fingerprint includes
// source bytes, executable policy and Node version; interpreter is pinned too.
export async function getAccountWorldRuntimePin(ruleModuleId=STANDARD_RULE){
 const {identity,profile}=await loadAccountRuntime({ruleModuleId});
 return Object.freeze({settingsVersionId:profile.settingsVersionId,ruleModuleId:profile.ruleModuleId,...identity});
}

async function openAccountWorld({directory,worldId=null,runtimePin=null,initialize=true,enableReviewedOwnerInformation=false,enableReviewedStableCareerChange=false}){
 if(runtimePin&&findStreetRuleProfile(runtimePin.ruleModuleId)===null)throw Error('ACCOUNT_WORLD_SOURCE_PIN_MISMATCH');
 const {sources,streetModule,profile,createInitialWorld,historyPolicy,identity}=await loadAccountRuntime({ruleModuleId:runtimePin?.ruleModuleId??STANDARD_RULE,enableReviewedOwnerInformation,enableReviewedStableCareerChange});
 if(worldId!==null&&(typeof worldId!=='string'||!UUID.test(worldId)||
    !runtimePin||Object.keys(runtimePin).sort().join(',')!=='interpreter,ruleModuleId,settingsVersionId,sourceFingerprint'||
    runtimePin.settingsVersionId!==profile.settingsVersionId||runtimePin.ruleModuleId!==streetModule.id||
    runtimePin.sourceFingerprint!==identity.sourceFingerprint||runtimePin.interpreter!==identity.interpreter))
   throw Error('ACCOUNT_WORLD_SOURCE_PIN_MISMATCH');
 directory=path.resolve(directory);
 if(!initialize){
  try{fs.lstatSync(directory);}catch(error){if(error.code==='ENOENT')return null;throw error;}
 }
// One local process owns the account publisher. Crash leaves a lock for
// explicit operator inspection; never steal it or remove it on startup.
if(initialize){try{fs.mkdirSync(directory,{mode:0o700});}catch(error){if(error.code!=='EEXIST')throw error;}}
const stat=fs.lstatSync(directory);
if(!stat.isDirectory()||stat.isSymbolicLink()||(process.platform!=='win32'&&(stat.mode&0o077)!==0))
 throw Error('account save directory must be real and private');
const lock=path.join(directory,'.account-server-lock');
fs.mkdirSync(lock,{mode:0o700});
let ownsLock=true;
function release(){if(ownsLock){fs.rmdirSync(lock);ownsLock=false;}}
try{
 const checkpointStore=createReviewedHistoryCheckpointStore({directory,...identity,crossPeriod:true});
 const periodDiskStore=createIndependentPeriodDiskStore({directory});
 const saveStore=createLocalWorldSaveStore({directory,accountMode:true,historyReplay:{checkpointStore,periodDiskStore,
  verify:({world,proof,generation})=>verifyReviewedWorldHistory({world,proof,generation,checkpointStore,...historyPolicy})}});
 const status=saveStore.status();
 if(status.recoveryWarning||status.unreadable)throw new AccountRecoveryRequiredError();
 if(!status.available){
  // Missing slots with existing key, disk generation or unrelated data
  // are not a fresh world. Do not create a replacement key or slot.
  if(fs.readdirSync(directory).some(name=>name!=='.account-server-lock'))throw new AccountRecoveryRequiredError();
  if(!initialize){release();return null;}
  const initialWorld=createInitialWorld({worldId:worldId??randomUUID(),nowSeconds:Math.floor(Date.now()/1000)});
  const seed=createSourceReviewedMemoryWorldAdapter({initialWorld,streetModule});
  const initial=executeMemoryCommand({repository:seed,streetModule,command:{kind:'initialize-source-market',expectedRevision:0}});
  if(!initial.ok)throw Error('original market initialization rejected');
  saveStore.save(initial.world,{expectedGeneration:0,careerProof:beginReviewedWorldHistory(initial.world),ownerCredentials:[],ownerDirectory:[]});
 }
 const committed=saveStore.loadCommittedAccountState();
 const loadedStatus=saveStore.status();
 if(loadedStatus.recoveryWarning||loadedStatus.unreadable||loadedStatus.generation!==committed.generation||
    committed.world.streetId!==streetModule.id||(worldId!==null&&committed.world.worldId!==worldId))
  throw new AccountRecoveryRequiredError();
 // A reserved world after its first generation must retain both slots.
 // Missing backup must not be treated as a completed E initialization.
 if(worldId!==null){
  if(committed.generation>1&&['world-a.json','world-b.json'].some(n=>!fs.existsSync(path.join(directory,n))))
   throw new AccountRecoveryRequiredError();
  // A lone generation 1 is legitimate only for a pristine bootstrap. If
  // the newest generation disappeared, residual staged files, later disk
  // digests or history must not be mistaken for a fresh initialized world.
  // This detects surviving evidence, not rollback of the entire namespace.
  if(committed.generation===1){
   const matches=(dir,names)=>JSON.stringify(fs.readdirSync(dir).sort())===JSON.stringify([...names].sort());
   if(committed.world.revision!==1||committed.world.shops.length!==0||
      !matches(directory,['.account-server-lock','world-b.json',CHECKPOINT_DIRECTORY,PERIOD_DISK_DIRECTORY])||
      !matches(path.join(directory,CHECKPOINT_DIRECTORY),['key'])||
      !matches(path.join(directory,PERIOD_DISK_DIRECTORY),[independentPeriodDiskDigest(committed.world)]))
    throw new AccountRecoveryRequiredError();
  }
  // The world store syncs its own directory. The parent namespace entry
  // must also be durable before E can record its initialization receipt.
  if(process.platform!=='win32'){
   try{
    const fd=fs.openSync(path.dirname(directory),fs.constants.O_RDONLY|(fs.constants.O_DIRECTORY??0)|(fs.constants.O_NOFOLLOW??0));
    try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
   }catch{throw new AccountPublicationUncertainError(committed.generation,committed.world.revision);}
  }
 }
 const receipt=Object.freeze({worldId:committed.world.worldId,ruleModuleId:streetModule.id,
   settingsVersionId:profile.settingsVersionId,generation:committed.generation,revision:committed.world.revision,reloadVerified:true});
 return {sources,streetModule,profile,historyPolicy,checkpointStore,saveStore,committed,receipt,release};
 }catch(error){
  // Keep the shared namespace lock on an uncertain E publication. No
  // automatic retry may convert an unconfirmed durable result to success.
  if(worldId===null||!(error instanceof AccountPublicationUncertainError))release();
  throw error;
 }
}

// E calls only from a trusted server-private namespace mapping under its
// street lease. This uses the same lock, bootstrap and authenticated store
// as the account CLI. No world or private credential data is returned.
function checkReservedNamespace({directory,worldId,initialize}){
 if(typeof directory!=='string'||!path.isAbsolute(directory)||path.resolve(directory)!==directory||
    !worldId||typeof initialize!=='boolean')
  throw Error('ACCOUNT_WORLD_EXPLICIT_RESERVATION_REQUIRED');
 const parent=path.dirname(directory),st=fs.lstatSync(parent);
 if(!st.isDirectory()||st.isSymbolicLink()||fs.realpathSync(parent)!==parent||
    (process.platform!=='win32'&&(st.mode&0o077)!==0))
  throw Error('account reservation parent must be real and private');
}

export async function prepareReservedAccountWorld({directory,worldId,runtimePin,initialize}={}){
 checkReservedNamespace({directory,worldId,initialize});
 const opened=await openAccountWorld({directory,worldId,runtimePin,initialize});
 if(opened===null)return null;
 try{return opened.receipt;}finally{opened.release();}
}
function scheduleSources(sources){
 return {readSource:sources.originalDataReadSource,writeSource:sources.originalDataWriteSource,
  configSource:sources.originalConfigSource,turnSource:sources.originalTurnSource};
}
// Server-private stopped-world inspection. An active publisher instead
// uses its own synchronous readCommittedSchedule under the existing lock.
export async function readReservedAccountWorldSchedule({directory,worldId,runtimePin}={}){
 checkReservedNamespace({directory,worldId,initialize:false});
 const opened=await openAccountWorld({directory,worldId,runtimePin,initialize:false});
 if(opened===null)return null;
 try{
  return projectCommittedAccountSchedule({reviewed:reviewCommittedAccountSchedule(scheduleSources(opened.sources)),
   snapshot:opened.committed,streetModule:opened.streetModule});
 }finally{opened.release();}
}

// E2.10 candidate lifecycle: share exactly one startup path with CLI.
// The optional D106 platformRegistration is supplied only by the trusted
// reserved-world supervisor, never read from env or player HTTP.
const boardSourceStrings=sources=>({guildView:sources.originalGuildBoardSource,guildEdit:sources.originalGuildBoardEditSource,guildMenu:sources.originalGuildMenuSource,
 street:sources.originalMessageBoardSource,streetConfig:sources.originalMessageBoardConfigSource,streetEdit:sources.originalMessageBoardEditSource,streetView:sources.originalMessageBoardViewSource,list:sources.originalMessageBoardListSource,all:sources.originalMessageBoardThreadSource,decoder:sources.originalMessageBoardDecoderSource,
 sub:sources.originalSubSource,query:sources.originalDataReadSource,config:sources.originalConfigSource,wis:{wis:sources.originalWisSource,menu:sources.originalWisMenuSource,query:sources.originalDataReadSource},page:sources.originalStreetPageSource,time:sources.originalBrideTimeSource});
const guildSourceStrings=s=>({establish:s.originalGuildEstablishSource,sub:s.originalSubSource,config:s.originalGuildConfigSource,permit:s.originalGuildPermitSource,entry:s.originalGuildEntrySource,
 hall:s.originalGuildHallSource,menu:s.originalGuildMenuSource,page:s.originalStreetPageSource,time:s.originalBrideTimeSource,commandForms:s.originalGuildCommandFormSource,detail:s.originalGuildDetailSource,
 letter:s.originalLetterHelperSource,intelligence:s.originalGuildInfoSource,itemDsl:s.itemDsl,board:boardSourceStrings(s)});
export const arenaSourceStrings=s=>({dragon:s.originalArenaDragonSource,main:s.originalArenaMainSource,list:s.originalArenaListSource,edit:s.originalArenaEditSource,readA:s.originalArenaReadASource,readB:s.originalArenaReadBSource,readC:s.originalArenaReadCSource,writer:s.originalArenaWriterSource,log:s.originalArenaLogSource,ranchEdit:s.originalArenaRanchEditSource,stableEdit:s.originalArenaStableEditSource,jockeyEdit:s.originalArenaJockeyEditSource,dragonEdit:s.originalArenaDragonEditSource,parentEdit:s.originalArenaParentEditSource,trainingStep:s.originalArenaTrainingStepSource,raceStep:s.originalArenaRaceStepSource,news:s.originalArenaNewsSource,race:s.originalArenaRaceSource,ranch:s.originalArenaRanchSource,stable:s.originalArenaStableSource,jockey:s.originalArenaJockeySource,detail:s.originalArenaDetailSource,parent:s.originalArenaParentSource,
 config:s.originalConfigSource,auth:s.originalDataReadSource,name:s.originalNameSource,page:s.originalWholesalePageSource,time:s.originalBrideTimeSource,coreWords:s.coreLocaleSource,newsWords:s.originalWholesaleLocaleSource});
const letterSourceStrings=sources=>({wrapper:sources.originalLetterSource,edit:sources.originalLetterEditSource,form:sources.originalLetterFormSource,view:sources.originalLetterViewSource,helper:sources.originalLetterHelperSource,
 sub:sources.originalSubSource,query:sources.originalDataReadSource,config:sources.originalConfigSource});
async function startAccountServer({directory,port,worldId=null,runtimePin=null,initialize=true,platformRegistration=null,platformTime=null,platformCommon=null,enableReviewedMultiOwnerLifecycle=false,enableReviewedOwnerInformation=false,enableReviewedStableCareerChange=false,enableReviewedUseResult=false}){
const env=process.env;
if(env.AKIMONO_E2E_DETERMINISTIC_RNG==='1'||env.AKIMONO_R2_TARGET_AD_MEMORY_ONLY==='1'||env.AKIMONO_REVIEWED_NORMAL_TIME==='0')
 throw Error('account mode rejects fixture and legacy modes');
if(!Number.isSafeInteger(port)||port<0||port>65535||port===80)throw Error('invalid account port');
let server,opened;
try{
 const staticEntry=await createAccountEntryStaticHandler({uiRoot:new URL('modern/local-ui/',root)});
 opened=await openAccountWorld({directory,worldId,runtimePin,initialize,enableReviewedOwnerInformation,enableReviewedStableCareerChange});
 if(opened===null)throw new AccountRecoveryRequiredError();
 const {sources,streetModule,historyPolicy,checkpointStore,saveStore}=opened;
 const libraryReview=reviewOriginalLibrary(normalizeLocalSourceText(await readFile(new URL(libraryFileOf(streetModule.id),root),'utf8')));
 const ownerClockSources={menuSource:normalizeLocalSourceText(await readFile(new URL('custom/inc-menu.cgi',root),'utf8')),configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,timeSource:normalizeLocalSourceText(await readFile(new URL('modern/tests/original-perl/pinned-time.cgi',root),'utf8')),incMainSource:normalizeLocalSourceText(await readFile(new URL('modern/tests/original-perl/core-inc-main.cgi',root),'utf8')),infoSource:sources.originalInfoViewSource};
 let publisher;
 const reader=createCommittedOwnerCredentialReader({readCommittedSnapshot:()=>publisher.readCommittedSnapshot()});
 const sessions=createStableOwnerSessions({configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,loginSource:sources.originalLoginSource,
  readWorld:()=>publisher.read(),authenticateOwner:createCredentialOwnerAuthenticator({readCredentialRecord:reader,readCredentials:r=>r.credentials}),
  readSessionToken:r=>r.token,readRequiredShopId:r=>typeof r.readPlatformShopId==='function'?r.readPlatformShopId():null,publishAuthenticatedLogin:ticket=>publisher.publishAuthenticatedLogin(ticket)});
 const source={mainSource:sources.originalLoginMainSource,configSource:sources.originalConfigSource,readSource:sources.originalDataReadSource,
  writeSource:sources.originalDataWriteSource,itemDsl:sources.itemDsl,rebelDsl:sources.rebelDsl,compilerSource:sources.originalCompilerSource,
  detailSource:sources.originalDetailSource,customSource:sources.originalCustomSource,newSource:sources.originalNewSource,
  loginSource:sources.originalLoginSource,ipSource:sources.originalIpSource,membershipSource:sources.originalMembershipSource,nameSource:sources.originalNameSource};
 // Replay support is shared by all open/inspect paths. Only explicit V2
 // composition receives this source clock and the private lease-gated port.
 // In particular neither ordinary HTTP nor due inspection can trigger it.
 const sourceTurn=platformTime===null?null:{clock:()=>Math.floor(Date.now()/1000),sources:{
  ...scheduleSources(sources),actionSource:sources.originalRequestActionSource,routeSources:{
   index:sources.originalRequestIndexSource,main:sources.originalLoginMainSource,item:sources.originalItemDetailViewSource,
   stock:sources.originalStockViewSource,balance:sources.originalBalanceViewSource,sweep:sources.originalSweepFormSource,
   'sweep-s':sources.originalSweepSubmitSource,buy:sources.originalRequestBuyViewSource,'buy-s':sources.originalBuySource,
   'item-m':sources.originalRequestItemFormSource,'item-s':sources.originalRequestItemSubmitSource,
   'sc-s':sources.originalShowcaseSource,new:sources.originalNewSource}}};
 publisher=createAccountWorldPublisher({common:platformCommon===null?null:{port:platformCommon,mail:{...letterSourceStrings(sources),time:sources.originalBrideTimeSource},board:boardSourceStrings(sources),arena:arenaSourceStrings(sources),guild:guildSourceStrings(sources)},
  saveStore,streetModule,historyPolicy,checkpointStore,sourceTurn,platformTime,enableReviewedMultiOwnerLifecycle,loginRenewsActivity:enableReviewedMultiOwnerLifecycle,
  ownerLogin:{...source,readClientContext:request=>request.client},registration:source,registrationClock:()=>Math.floor(Date.now()/1000),ownerClockSources,sourceSchedule:scheduleSources(sources),platformRegistration,streetListSources:streetListSourceStrings(sources),palaceSources:palaceSourceStrings(sources),lordSources:lordSourceStrings(sources),scenerySources:{town:sources.originalScenerySource,custom:sources.originalSceneryMapSource},armySources:armySourceStrings(sources),newsSources:newsSourceStrings(sources),newsAwardSources:awardSourceStrings(sources),newsRankingSources:rankingSourceStrings(sources),
  wholesaleMarketSources:{marketListSource:sources.originalWholesaleMarketListSource,wholeSource:sources.originalWholeSource,pageSource:sources.originalWholesalePageSource,compilerSource:sources.originalCompilerSource,itemDsl:sources.itemDsl,configSource:sources.originalConfigSource,localeSource:sources.originalWholesaleLocaleSource,imageSource:sources.originalWholesaleImageSource,showcaseSource:sources.originalShowcaseSource,turnSource:sources.originalTurnSource},
  passwordChange:{membershipSource:source.membershipSource,readSource:source.readSource,itemDsl:source.itemDsl,sessions}});
 let handler,closing,active=0,idle;
 function requireServing(){
  if(closing)throw Object.assign(Error('Account server is closing or closed'),{code:'ACCOUNT_SERVER_CLOSING'});
 }
 function finish(){
  if(--active===0&&idle){const resolve=idle;idle=null;resolve();}
 }
 // Both HTTP and trusted private asynchronous operations share admission
 // and drain accounting. Socket close alone is not a CAS/KDF barrier.
 server=http.createServer((req,res)=>{
  if(!handler||closing){res.writeHead(503);res.end();return;}
  active++;
  Promise.resolve().then(()=>handler(req,res)).catch(()=>{
   if(res.headersSent)res.destroy();else {res.writeHead(500);res.end();}
  }).finally(finish);
 });
 server.listen(port,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;
 const useResultPresenter=enableReviewedUseResult?createAccountUseResultPresenter({
  submitSource:sources.originalUseSubmitSource,useSource:sources.originalUseSource,itemDsl:sources.itemDsl,
  compilerSource:sources.originalCompilerSource,calcSource:sources.originalBuyCalcSource,readSource:sources.originalDataReadSource,
  localeSource:sources.coreLocaleSource}):null;
 const accountHandler=createAccountHttpHandler({publisher,sessions,origin,useResultPresenter,library:id=>describeOriginalLibrary(libraryReview,id)});
 handler=(req,res)=>staticEntry({req,res,origin})||accountHandler(req,res);
 function close(){
  if(!closing)closing=(async()=>{
   await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
   if(active)await new Promise(resolve=>{idle=resolve;});
   opened.release();
  })();
  return closing;
 }
 function readCommittedSchedule(scope){
  requireServing();return publisher.readCommittedSchedule(scope);
 }
 function submitPlatformSourceTime(args){
  requireServing();return publisher.submitPlatformSourceTime(args);
 }
 function inspectPlatformRegistration(args){
  requireServing();return publisher.inspectPlatformRegistration(args);
 }
 function isPlatformShopClosed(args){
  requireServing();return publisher.isPlatformShopClosed(args);
 }
 function readStreetMembers(){
  requireServing();return publisher.readStreetMembers();
 }
 function readShopGlance(args){
  requireServing();return publisher.readShopGlance(args);
 }
 function restrictShop(args){
  requireServing();return publisher.restrictShop(args);
 }
 async function resetOwnerPassword(args){
  requireServing();active++;
  try{return await publisher.resetOwnerPassword(args);}
  finally{finish();}
 }
 async function registerPlatformOwner(args){
  requireServing();active++;
  try{return await publisher.registerPlatformOwner(args);}
  finally{finish();}
 }
 // In-process entry for the trusted platform ingress. The platform supplies
 // admission and transport facts; this handler still authenticates the owner.
 async function handlePlatformOwnerRequest({req,res,entry}){
  requireServing();active++;
  try{return await accountHandler(req,res,entry);}
  finally{finish();}
 }
 // Never expose raw publisher, saveStore, session authority or mutable world.
 // Schedule/managed receipt methods exist only on the trusted private handle.
 return Object.freeze({origin,receipt:opened.receipt,close,
  ...(worldId!==null?{readCommittedSchedule}:{}),
  ...(platformRegistration!==null?{inspectPlatformRegistration,isPlatformShopClosed,readStreetMembers,readShopGlance,resetOwnerPassword,restrictShop,registerPlatformOwner,handlePlatformOwnerRequest}:{}),
  ...(platformCommon!==null?{readShopNames(){requireServing();return publisher.readShopNames();}}:{}),
  ...(platformTime!==null?{submitPlatformSourceTime}:{})});
}catch(error){
 if(server?.listening)await new Promise(resolve=>server.close(resolve));
 opened?.release();throw error;
}

}
// E owns the namespace lease and genuine platform admission callback.
// Starting an already-reserved world never bootstraps or repairs it.
export async function startReservedAccountServer({directory,worldId,runtimePin,port=0,platformRegistration=null}={}){
 checkReservedNamespace({directory,worldId,initialize:false});
 return startAccountServer({directory,worldId,runtimePin,initialize:false,port,platformRegistration});
}
// D111 versioned, server-private managed factory. Presence of this exact
// export is the capability contract, not a substitute for the independently
// reviewed runtime pin. No unmanaged fallback and no extra authority.
function requireManagedRegistration(platformRegistration,runtimePin){
 const keys=['operatingStreetId','settingsVersionId','authorizeIntent'];
 const denied=()=>Object.assign(Error('Explicit managed registration configuration required'),{code:'PLATFORM_MANAGED_REGISTRATION_REQUIRED'});
 if(!platformRegistration||Object.getPrototypeOf(platformRegistration)!==Object.prototype||
    Reflect.ownKeys(platformRegistration).length!==keys.length)throw denied();
 for(const k of keys){
  const d=Object.getOwnPropertyDescriptor(platformRegistration,k);
  if(!d?.enumerable||!Object.hasOwn(d,'value'))throw denied();
 }
 const platform=Object.freeze({...platformRegistration});
 if(typeof platform.operatingStreetId!=='string'||!/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(platform.operatingStreetId)||
    platform.settingsVersionId!==(findStreetRuleProfile(runtimePin?.ruleModuleId)??STANDARD_STREET_PROFILE).settingsVersionId||typeof platform.authorizeIntent!=='function')throw denied();
 return platform;
}
export async function startManagedReservedAccountServerV1({directory,worldId,runtimePin,port=0,platformRegistration}={}){
 const platform=requireManagedRegistration(platformRegistration,runtimePin);
 return startReservedAccountServer({directory,worldId,runtimePin,port,platformRegistration:platform});
}
// Versioned opt-in, server-private only. E still owns actual operating lease
// and trigger decision. V1 and ordinary CLI do not acquire a time submit port.
function requireManagedTime(platformTime){
 const d=platformTime&&Object.getOwnPropertyDescriptor(platformTime,'authorizeLease');
 if(!platformTime||Object.getPrototypeOf(platformTime)!==Object.prototype||
    Reflect.ownKeys(platformTime).length!==1||!d?.enumerable||typeof d.value!=='function')
  throw Object.assign(Error('Explicit managed time lease configuration required'),{code:'PLATFORM_MANAGED_TIME_REQUIRED'});
 return Object.freeze({authorizeLease:d.value});
}
export async function startManagedReservedAccountServerV2({directory,worldId,runtimePin,port=0,platformRegistration,platformTime}={}){
 const platform=requireManagedRegistration(platformRegistration,runtimePin),time=requireManagedTime(platformTime);
 checkReservedNamespace({directory,worldId,initialize:false});
 return startAccountServer({directory,worldId,runtimePin,initialize:false,port,platformRegistration:platform,platformTime:time});
}
// V3 is an explicit server-private lifecycle capability. V1/V2 and CLI
// retain the original default gate. Multi-owner Turn and commerce remain
// independently guarded; a valid managed registration is not a time grant.
export async function startManagedReservedAccountServerV3({directory,worldId,runtimePin,port=0,platformRegistration,platformTime,platformCommon=null}={}){
 const platform=requireManagedRegistration(platformRegistration,runtimePin),time=requireManagedTime(platformTime);
 checkReservedNamespace({directory,worldId,initialize:false});
 return startAccountServer({directory,worldId,runtimePin,initialize:false,port,platformRegistration:platform,platformTime:time,platformCommon,
  enableReviewedMultiOwnerLifecycle:true,enableReviewedOwnerInformation:true,enableReviewedUseResult:true});
}
async function runAccountServer(){
 const env=process.env;
 // F68: the A49 reviewed read projection is a local CLI-only opt-in.
// The reserved-world factory and runtime-pin discovery never read this flag.
if(env.AKIMONO_REVIEWED_OWNER_INFORMATION!==undefined&&!['0','1'].includes(env.AKIMONO_REVIEWED_OWNER_INFORMATION))throw Error('invalid owner information review mode');
if(env.AKIMONO_REVIEWED_USE_RESULT!==undefined&&!['0','1'].includes(env.AKIMONO_REVIEWED_USE_RESULT))throw Error('invalid USE result review mode');
if(env.AKIMONO_REVIEWED_CAREER_CHANGE!==undefined&&!['0','1'].includes(env.AKIMONO_REVIEWED_CAREER_CHANGE))throw Error('invalid career change review mode');
 if(!env.AKIMONO_SAVE_DIR?.trim())throw Error('account mode requires explicit AKIMONO_SAVE_DIR');
 const started=await startAccountServer({directory:env.AKIMONO_SAVE_DIR,port:Number(env.AKIMONO_PORT??'4173'),enableReviewedOwnerInformation:env.AKIMONO_REVIEWED_OWNER_INFORMATION==='1',enableReviewedStableCareerChange:env.AKIMONO_REVIEWED_CAREER_CHANGE==='1',enableReviewedUseResult:env.AKIMONO_REVIEWED_USE_RESULT==='1'});
 const stop=()=>{started.close().catch(error=>{console.error(error);process.exitCode=1;});};
 process.once('SIGINT',stop);process.once('SIGTERM',stop);
 // Supervisor disconnect is a graceful process lifecycle, not a game API.
 if(process.connected)process.once('disconnect',stop);
 console.log('AKIMONO_ACCOUNT_READY '+started.origin);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await runAccountServer();
