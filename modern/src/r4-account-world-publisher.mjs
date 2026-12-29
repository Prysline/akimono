import {useRefusalCode} from './uron-street-use-callbacks.mjs';
import {STANDARD_STREET_PROFILE,MAX_STREET_SHOPS} from './platform/street-rule-profiles.mjs';
import {isStreetRulePair} from './platform/street-rule-profiles.mjs';
import {MAX_SOURCE_TURN_SECONDS} from './r4-source-time-duration.mjs';
import {isReviewedMultiGiftCommand} from './original-r4-stable-gift-use.mjs';
import {reviewOriginalWholesaleMarket,describeOriginalWholesaleMarket} from './original-r4-wholesale-market.mjs';
import {reviewNormalCommerceItems} from './reviewed-normal-commerce-items.mjs';
/** Single-process durable publication boundary for an authenticated account
 * generation. Uses the existing GameCore memory CAS and the same dual-slot
 * save/replay authority. Not an HTTP service. Only the opt-in reviewed
 * repass command may change a private credential through this publisher.
 * The owning server must exclusively own this store and publisher. */
import {REQUEST_PUBLICATION_KIND,isReviewedRequestPublicationCommand} from './r4-reviewed-request-publication.mjs';
import {parseAccountRequestCommand} from './b-account-request-effect.mjs';
import {isWisKind} from './r4-reviewed-wis-subdata.mjs';
import {parseAccountWisCommand} from './b-account-wis.mjs';
import {applyGameCommand,createSourceReviewedMemoryWorldAdapter,encodeMemorySnapshot} from './game-core-contract.mjs';
import {hasClosedShopArchive} from './original-r4-independent-world-disk.mjs';
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {appendReviewedWorldHistory} from './reviewed-world-time-history.mjs';
import {REVIEWED_WORLD_TIME_COMMAND} from './original-r4-reviewed-world-time.mjs';
import {isOperatingStreetId,validatePlatformRegistrationIntent,createPlatformRegistrationBinding,samePlatformRegistrationIntent,samePlatformRegistrationSubmission,platformRegistrationReceipt} from './r4-platform-registration-binding.mjs';
import {reviewCommittedAccountSchedule,projectCommittedAccountSchedule} from './r4-committed-account-schedule.mjs';
import {reviewOriginalR4RequestTurn,projectOriginalR4RequestTurn} from './original-r4-turn-trigger.mjs';
import {isStableOwnerUseCommand} from './original-r4-stable-showcase-resize-use.mjs';
import {validateCommittedOwnerCredentials,changeOwnerCredentialPassword,resetOwnerCredentialPassword,verifyOwnerCredential,createOwnerCredentialRecord,rebindOwnerCredentialForRename} from './r4-owner-credential-record.mjs';
import {isStableOwnerSessionAuthority,isVerifiedOwnerLoginTicket} from './r4-stable-owner-sessions.mjs';
import {canRenewLogin,reviewOriginalOwnerLogin,planPrivateOwnerLogin} from './original-r4-owner-login.mjs';
import {validateOwnerDirectory} from './r4-owner-directory-record.mjs';
import {reviewOriginalRegistrationCommand,planPrivateOwnerRegistration} from './original-r4-account-registration-command.mjs';
import {reviewOriginalAccountPasswordChange,passwordChangeCommandClock} from './original-r4-account-password-command.mjs';
import {AccountPublicationUncertainError,AccountRecoveryRequiredError,isAccountLocalWorldSaveStore} from './local-world-save-store.mjs';
import {isReviewedHistoryCheckpointStore} from './reviewed-history-checkpoint-store.mjs';
import {describeOriginalOwnerClock,describeOriginalSettlementMenu,reviewOriginalOwnerClock,reviewOriginalSettlementMenu} from './original-r4-settlement-menu.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {reviewAccountStreetLists,projectAccountStreetLists} from './b-account-street-lists.mjs';
import {reviewAccountPalace,projectAccountPalace} from './b-account-palace-read.mjs';
import {PALACE_COMMAND} from './original-r4-palace-mission.mjs';
import {OWNER_REQUEST_KIND} from './original-r4-owner-requests.mjs';
import {reviewAccountScenery,projectAccountScenery} from './b-account-scenery-read.mjs';
import {OWNER_HOUSE_KIND,isHouseCommand} from './original-r4-owner-house.mjs';
import {SHOP_RESTRICTION_KIND,isShopRestriction} from './original-r4-shop-restriction.mjs';
import {OWNER_DOCK_KIND,isDockOrder} from './original-r4-owner-dock.mjs';
import {OWNER_DWARF_KIND,isDwarfParcelCommand} from './original-r4-owner-dwarf.mjs';
import {OWNER_ARMY_KIND} from './original-r4-owner-army.mjs';
import {OWNER_REBELLION_KIND,OWNER_LORD_KIND} from './original-r4-owner-lord.mjs';
import {parseAccountArmyConflictCommand} from './original-r4-army-conflict.mjs';
import {parseAccountLordOfficeCommand} from './b-account-lord-office-effect.mjs';
import {projectAccountLordOfficeHttpResult} from './b-account-external-office-http.mjs';
import {parseAccountArmyPersonnelCommand} from './original-r4-army-personnel.mjs';
import {isOwnerActionKind,ownerActionCloses} from './original-r4-owner-actions.mjs';
import {OWNER_USE_KIND,isOwnerUseCommand,needsTargetShop,needsUseChoice,useMessageLimit} from './original-r4-owner-use.mjs';
import {OWNER_PEER_BUY_KIND,isPeerOffer,isPeerPurchase} from './original-r4-owner-peer-buy.mjs';
import {createArenaPayoutTransfer} from './r4-arena-payout-transfer.mjs';
import {hasPlainGuildField,streetGuildNames} from './original-r4-street-guild.mjs';
import {OWNER_GUILD_KIND} from './original-r4-owner-guild.mjs';
import {reviewGuildOffice,isGuildOfficeCommand,isGuildView,planGuildOffice,readGuildOffice,readGuildEmblems} from './r4-guild-office.mjs';
import {createGuildDissolution} from './r4-guild-definitions.mjs';
import {randomInt} from 'node:crypto';
import {ARENA_FILES,reviewOwnerArena,isArenaView,isArenaCommand,arenaViewMoves,stepOwnerArena,projectOwnerArena,readOwnerArena} from './original-r4-owner-arena.mjs';
import {BOARD_FILE,reviewOwnerBoard,isBoardCommand,readOwnerBoard,refuseOwnerBoard,projectOwnerBoard} from './original-r4-owner-board.mjs';
import {MAIL_FILE,reviewOwnerMail,isMailCommand,readOwnerMail,refuseOwnerMail,projectOwnerMail,projectParcelNotice} from './original-r4-owner-mail.mjs';
import {reviewAccountLord,projectAccountLord} from './b-account-lord-read.mjs';
import {reviewAccountArmy,projectAccountArmy} from './b-account-army-read.mjs';
import {reviewAccountSharedHouseRead,projectAccountSharedHouseRead} from './b-account-shared-house-read.mjs';
import {reviewOriginalStreetNews,describeOriginalStreetNews} from './original-r4-news-view.mjs';
import {reviewOriginalNewsAwards,describeOriginalNewsAwards} from './original-r4-news-awards.mjs';
import {reviewOriginalNewsInformation,describeOriginalNewsRanking,describeNoodleHall,isNoodleHallKind,describeOriginalNewsDignity,describeOriginalNewsOwnerInfo} from './original-r4-news-ranking.mjs';
const fail=()=>{throw new RangeError('Account publisher: trusted account authority required');};
export function createAccountWorldPublisher({saveStore,streetModule,historyPolicy,checkpointStore,passwordChange=null,ownerLogin=null,registration=null,registrationClock=null,enableReviewedMultiOwnerLifecycle=false,loginRenewsActivity=false,ownerClockSources=null,sourceTurn=null,sourceSchedule=null,platformRegistration=null,platformTime=null,wholesaleMarketSources=null,streetListSources=null,palaceSources=null,newsSources=null,lordSources=null,scenerySources=null,armySources=null,newsAwardSources=null,newsRankingSources=null,houseReadSources=null,common=null}={}){
  if(!isAccountLocalWorldSaveStore(saveStore)||!isReviewedHistoryCheckpointStore(checkpointStore)||
     !streetModule||streetModule.reviewedNormalTime!==true||
     ['createInitialWorld','isOrdinaryCommand','verifyOrdinaryDraws'].some(k=>typeof historyPolicy?.[k]!=='function'))fail();
  if(passwordChange!==null){
    if(streetModule.reviewedAccountPasswordChange!==true||!isStableOwnerSessionAuthority(passwordChange.sessions))fail();
    reviewOriginalAccountPasswordChange(passwordChange,streetModule.profile);
  }
  if(ownerLogin!==null&&(streetModule.reviewedOwnerLogin!==true||typeof ownerLogin.readClientContext!=='function'))fail();
  const loginReview=ownerLogin===null?null:reviewOriginalOwnerLogin(ownerLogin,streetModule.profile);
  if(registration!==null&&(streetModule.reviewedAccountRegistration!==true||ownerLogin===null||passwordChange===null))fail();
  const registrationReview=registration===null?null:reviewOriginalRegistrationCommand(registration,streetModule.profile);
  // Trusted construction only; never accept an observed clock in HTTP body.
  if(registrationClock!==null&&(!registrationReview||streetModule.reviewedRegistrationRequestClock!==true||typeof registrationClock!=='function'))fail();
  // Trusted server construction only. The default startup contract remains
  // unchanged until this publication path has its own raw integration proof.
  if(typeof enableReviewedMultiOwnerLifecycle!=='boolean'||
     enableReviewedMultiOwnerLifecycle&&(!registrationReview||!loginReview||!passwordChange||
       !registrationClock||streetModule.reviewedCrossPeriod!==true||
       typeof streetModule.readReviewedLifecycleHeader!=='function'))fail();
  if(typeof loginRenewsActivity!=='boolean'||loginRenewsActivity&&(!loginReview||!registrationClock))fail();
  const wisEnabled=enableReviewedMultiOwnerLifecycle&&streetModule.reviewedWisSubdata===true;
  const multiDiscardEnabled=enableReviewedMultiOwnerLifecycle&&streetModule.reviewedMultiDiscard===true;
  const multiBuyEnabled=enableReviewedMultiOwnerLifecycle&&streetModule.reviewedMultiMarketBuy===true;
  const multiSweepEnabled=enableReviewedMultiOwnerLifecycle&&streetModule.reviewedMultiSweep===true;
  const multiOwnerActionsEnabled=enableReviewedMultiOwnerLifecycle&&streetModule.reviewedMultiOwnerActions===true;
  const multiShowcaseEnabled=enableReviewedMultiOwnerLifecycle&&streetModule.reviewedMultiShowcase===true;
  // A street never accepts goods it does not have.
  const goodsCount=(streetModule.profile??STANDARD_STREET_PROFILE).itemCount;
  const ownerUseEnabled=streetModule.reviewedOwnerActions?.includes(OWNER_USE_KIND)===true;
  const multiGiftEnabled=enableReviewedMultiOwnerLifecycle&&streetModule.reviewedMultiGift===true;
  if(wisEnabled&&(typeof streetModule.previewReviewedWisCommand!=='function'||typeof streetModule.describeReviewedWisForm!=='function'))fail();
  if(ownerClockSources!==null&&!registrationReview)fail();
  if(wholesaleMarketSources!==null&&!registrationReview)fail();
  const wholesaleReview=wholesaleMarketSources===null?null:reviewOriginalWholesaleMarket(wholesaleMarketSources,streetModule.profile);
  const wholesaleItems=wholesaleReview?reviewNormalCommerceItems(wholesaleMarketSources):null;
  const settlementReview=ownerClockSources===null?null:reviewOriginalSettlementMenu(ownerClockSources);
  const ownerClock=ownerClockSources===null?null:reviewOriginalOwnerClock({reviewed:settlementReview,incMainSource:ownerClockSources.incMainSource,infoSource:ownerClockSources.infoSource},{stableSingleSource:true});
  if(streetListSources!==null&&(!registrationReview||!passwordChange?.sessions))fail();
  const streetLists=streetListSources===null?null:reviewAccountStreetLists({sources:streetListSources,streetModule,itemDsl:registration.itemDsl});
  if(palaceSources!==null&&!streetLists)fail();
  const palaceReview=palaceSources===null?null:reviewAccountPalace(palaceSources);
  if(lordSources!==null&&(!registrationReview||!passwordChange?.sessions))fail();
  const lordReview=lordSources===null?null:reviewAccountLord(lordSources);
  if(scenerySources!==null&&(!registrationReview||!passwordChange?.sessions))fail();
  const sceneryReview=scenerySources===null?null:reviewAccountScenery(scenerySources);
  // The files all streets share belong to the platform; it lends this street
  // those files, the names of every open shop and the code of this street.
  if(common!==null&&(!registrationReview||!passwordChange?.sessions||!registrationClock||typeof common.port?.streetCode!=='string'||
     ['read','write','replace','streets'].some(k=>typeof common.port[k]!=='function')))fail();
  const mailReview=common===null?null:reviewOwnerMail(common.mail),boardReview=common===null?null:reviewOwnerBoard(common.board),arenaReview=common===null?null:reviewOwnerArena(common.arena),officeReview=common===null?null:reviewGuildOffice(common.guild),commonPort=common===null?null:common.port;
  if(armySources!==null&&(!registrationReview||!passwordChange?.sessions))fail();
  const armyReview=armySources===null?null:reviewAccountArmy(armySources);
  if(newsSources!==null&&!streetLists)fail();
  const newsReview=newsSources===null?null:reviewOriginalStreetNews(newsSources,streetModule.profile);
  if(newsAwardSources!==null&&!streetLists)fail();
  const awardReview=newsAwardSources===null?null:reviewOriginalNewsAwards(newsAwardSources,streetModule.profile);
  if(newsRankingSources!==null&&!streetLists)fail();
  const rankingReview=newsRankingSources===null?null:reviewOriginalNewsInformation(newsRankingSources);
  // This opt-in is server construction only. Review tokens never become
  // request data or history authority. Only explicit managed V2 startup selects it.
  if(sourceTurn!==null&&(!registrationReview||streetModule.reviewedStableSourceTime!==true||
    typeof sourceTurn.clock!=='function'))fail();
  const sourceTurnReview=sourceTurn===null?null:reviewOriginalR4RequestTurn(sourceTurn.sources);
  const sourceClock=sourceTurn===null?null:sourceTurn.clock;
  if(sourceSchedule!==null&&!registrationReview)fail();
  const scheduleReview=sourceSchedule===null?null:reviewCommittedAccountSchedule(sourceSchedule);
  // Managed mode is a trusted server composition, not an HTTP option.
  // E owns administrator/master-account admission and the durable intent.
  const platform=platformRegistration===null?null:Object.freeze({...platformRegistration});
  if(platform!==null&&(!registrationReview||!isOperatingStreetId(platform.operatingStreetId)||
     !isStreetRulePair(streetModule?.id,platform.settingsVersionId)||typeof platform.authorizeIntent!=='function'))fail();
  // E may compose this explicit private port only with its own synchronous
  // lease authority. No browser timestamp, background trigger or second clock.
  const timePort=platformTime===null?null:platformTime;
  if(timePort!==null&&(!platform||!sourceTurnReview||!scheduleReview||
     Object.getPrototypeOf(timePort)!==Object.prototype||
     Reflect.ownKeys(timePort).length!==1||
     !Object.getOwnPropertyDescriptor(timePort,'authorizeLease')?.enumerable||
     typeof Object.getOwnPropertyDescriptor(timePort,'authorizeLease')?.value!=='function'))fail();
  const authorizeTimeLease=timePort===null?null:timePort.authorizeLease;
  let checkingTimeLease=false;
  const initial=saveStore.loadCommittedAccountState();
  const startupStatus=saveStore.status();
  if(startupStatus.recoveryWarning||startupStatus.generation!==initial.generation)throw new AccountRecoveryRequiredError();
  let ownerCredentials=validateCommittedOwnerCredentials({world:initial.world,records:initial.ownerCredentials,generation:initial.generation});
  // Never attach a platform account to an existing shop by name, and never
  // reopen a managed world as a standalone account publisher.
  if(ownerCredentials.some(r=>platform===null?Boolean(r.platformBinding):
     !r.platformBinding||r.platformBinding.operatingStreetId!==platform.operatingStreetId||
     r.platformBinding.settingsVersionId!==platform.settingsVersionId))fail();
  let ownerDirectory=initial.ownerDirectory; // private source-equivalent index; only reviewed login replaces it
  let generation=initial.generation,proof=initial.careerProof;
  let busy=false,pending=null,fenced=null,recoveryBlocked=false;
  const arenaTransfer=common===null||streetModule.reviewedStreetTime!==true?null:createArenaPayoutTransfer({port:common.port});
  arenaTransfer?.resolve(initial.world.revision);
  const guildFiles=arenaTransfer===null?null:createGuildDissolution({port:common.port});
  guildFiles?.resolve(initial.world.revision);
  const policy={streetModule,createInitialWorld:historyPolicy.createInitialWorld,
    isOrdinaryCommand:historyPolicy.isOrdinaryCommand,verifyOrdinaryDraws:historyPolicy.verifyOrdinaryDraws};
  const repository=createSourceReviewedMemoryWorldAdapter({initialWorld:initial.world,streetModule,
    beforePublish({before,after,command}){
      if(!busy||!pending||pending.command!==command||encodeMemorySnapshot(before)!==pending.beforeWire||
         encodeMemorySnapshot(after)!==pending.afterWire)fail();
      // The core CAS has already checked the exact source successor. Disk
      // publication is synchronous and can only precede the in-memory swap.
      const saved=saveStore.save(after,{expectedGeneration:generation,careerProof:pending.proof,ownerCredentials:pending.credentials,ownerDirectory:pending.directory});
      pending.durable=true;
      if(saved.generation!==generation+1||saved.revision!==after.revision)
        throw new AccountPublicationUncertainError(generation+1,after.revision);
    }});
  function assertAvailable(){
    if(fenced)throw new AccountPublicationUncertainError(fenced.generation,fenced.revision);
    if(recoveryBlocked)throw new AccountRecoveryRequiredError();
    if(busy)throw new RangeError('Account publisher: transaction in progress');
  }
  function read(){assertAvailable();return repository.read();}
  function readCommittedSnapshot(){return Object.freeze({world:read(),ownerCredentials});}
  function readCommittedOwnerDirectory(){return Object.freeze({world:read(),ownerDirectory});}
  function status(){return Object.freeze({generation,revision:read().revision});}
  // What the original menu shows on every page: when the period ends and which
  // shops were used in the last two minutes (LoginMember).
  function readMenu(){
    assertAvailable();
    const world=read(),period=world.period?.periodSeconds,shift=world.period?.clockShiftSeconds;
    if(!settlementReview||!Number.isSafeInteger(period)||!Number.isSafeInteger(shift))return null;
    const now=Math.max(world.nowSeconds,registrationClock?.()??0);
    return Object.freeze({revision:world.revision,
      settlement:describeOriginalSettlementMenu({reviewed:settlementReview,lasttime:world.nowSeconds,
        nextSettlementAtSeconds:(Math.floor((world.nowSeconds+shift)/period)+1)*period-shift}).label,
      activeShops:Object.freeze(world.shops.filter(s=>s.status===1&&s.lastlogin>=now-120).map(s=>s.shopname))});
  }
  function commit(command){return commitInternal(command,null);}
  function commitInternal(command,transition){
    assertAvailable();
    busy=true;
    try{
      const before=repository.read();
      if(streetModule.reviewedAccountRegistration===true&&command?.kind===REVIEWED_WORLD_TIME_COMMAND&&
        (!sourceTurnReview||transition?.sourceTurn!==sourceTurnReview))
        return Object.freeze({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED',world:before,details:null});
      if(command?.kind===REQUEST_PUBLICATION_KIND&&(!requestEnabled||transition?.requestBoard!==true))return Object.freeze({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED',world:before,details:null});
      if(isWisKind(command?.kind)&&(!wisEnabled||transition?.wis!==true))return Object.freeze({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED',world:before,details:null});
      if((['change-owner-password','owner-login','register-owner'].includes(command?.kind)||
          (streetModule.reviewedAccountRegistration===true&&['discard-item','sweep-shop','market-buy','edit-showcase','use-item'].includes(command?.kind))||isOwnerActionKind(command?.kind))&&!transition)return Object.freeze({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED',world:before,details:null});
      const proposal=applyGameCommand({world:before,command,streetModule});
      if(!proposal.ok)return proposal;
      // No implicit registration, rename or close transition until the
      // private credential successor is included by a reviewed command. A
      // source Turn that closes absent owners retires exactly their records;
      // the stale login index row stays, as in the original user.cgi.
      // An owner who closes the own shop retires that one record the same way.
      const closedShopIds=ownerActionCloses(command)?[command.shopId]:command.kind===REVIEWED_WORLD_TIME_COMMAND?proposal.details?.sourceTrace?.closedShopIds??[]:[];
      let nextCredentials,nextDirectory;
      try{nextCredentials=validateCommittedOwnerCredentials({world:proposal.world,records:(transition?.records??ownerCredentials).filter(r=>!closedShopIds.includes(r.binding.shopId))});nextDirectory=validateOwnerDirectory(transition?.directory??ownerDirectory);}
      catch{return Object.freeze({ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED',world:before,details:null});}
      let nextProof;
      try{
        nextProof=appendReviewedWorldHistory({proof,before,command,result:proposal,
          ...policy,continuation:{...policy,checkpointStore,generation}});
      }catch{return Object.freeze({ok:false,code:'HISTORY_REJECTED',world:before,details:null});}
      pending={command,beforeWire:encodeMemorySnapshot(before),afterWire:encodeMemorySnapshot(proposal.world),proof:nextProof,credentials:nextCredentials,directory:nextDirectory,generation:generation+1,revision:proposal.world.revision,durable:false};
      const result=repository.compareAndSwap({expectedRevision:command.expectedRevision,nextWorld:proposal.world,command,
        advanceSeconds:proposal.world.nowSeconds-before.nowSeconds});
      if(!result.ok){
        if(pending.durable)throw new AccountPublicationUncertainError(generation+1,proposal.world.revision);
        return result;
      }
      if(!pending.durable)throw new AccountPublicationUncertainError(generation+1,proposal.world.revision);
      proof=nextProof;generation++;ownerCredentials=nextCredentials;ownerDirectory=nextDirectory;
      // No await or request processing between durable CAS and revocation.
      // On an unexpected revocation failure, the entire authority is fenced.
      if(transition?.revoke&&transition.revoke()!==true)
        throw new AccountPublicationUncertainError(pending.generation,pending.revision);
      return Object.freeze({ok:true,code:'COMMITTED',world:result.world,details:proposal.details});
    }catch(error){
      if(error instanceof AccountPublicationUncertainError||pending?.durable){
        fenced={generation:pending?.generation??error.attemptedGeneration,revision:pending?.revision??error.attemptedRevision};
        throw new AccountPublicationUncertainError(fenced.generation,fenced.revision);
      }
      if(error instanceof AccountRecoveryRequiredError){recoveryBlocked=true;throw error;}
      // Only failures before a successful disk rename can reach this path.
      // Return no filesystem or credential details.
      return Object.freeze({ok:false,code:'PERSISTENCE_REJECTED',world:repository.read(),details:null});
    }finally{pending=null;busy=false;}
  }
  const deny=code=>Object.freeze({ok:false,code});
  function reloadCommittedAuthority(before,{sourceFiles=false}={}){
    try{
      // Full authenticated disk reload (including period bytes/mtimes), not
      // a second world or a separate clock file outside the slot authority.
      const saved=sourceFiles?saveStore.loadCommittedSourceFileState():saveStore.loadCommittedAccountState(),status=saveStore.status();
      if(status.recoveryWarning||status.generation!==generation||saved.generation!==generation||
        encodeMemorySnapshot(saved.world)!==encodeMemorySnapshot(before)||
        JSON.stringify(saved.careerProof)!==JSON.stringify(proof)||
        JSON.stringify(saved.ownerCredentials)!==JSON.stringify(ownerCredentials)||
        JSON.stringify(saved.ownerDirectory)!==JSON.stringify(ownerDirectory))throw new AccountRecoveryRequiredError();
      return saved;
    }catch(error){
      if(error instanceof AccountPublicationUncertainError)throw error;
      recoveryBlocked=true;throw new AccountRecoveryRequiredError();
    }
  }
  function reviewedMultiLifecycle(world){
    if(!enableReviewedMultiOwnerLifecycle||!world.shops.length||
       !selectOriginalOwnerReadShop({world,ownerId:world.shops[0].id}))return false;
    // The exact source header is already checked by the single disk/replay
    // authority, including provenance of a multi-store predecessor.
    try{streetModule.readReviewedLifecycleHeader(world);return true;}catch{return false;}
  }
  // Private same-generation observation for the source-file adapters.
  // Legacy envelopes have no bride/request coverage: UNKNOWN, not absent.
  // Explicit reviewed coverage plus actual file verification can attest
  // absence or the exact committed request bytes/mtime. No HTTP
  // route, actor, new file authority or mutation is admitted here.
  const localFileScopeEnabled=Boolean(platform&&enableReviewedMultiOwnerLifecycle&&
    typeof saveStore.loadCommittedSourceFileState==='function'&&typeof streetModule.readReviewedPlayTaxRate==='function');
  const requestEnabled=localFileScopeEnabled&&streetModule.reviewedRequestPublication===true;
  // Explicit private read composition only. Legacy signed slots remain UNKNOWN.
  if(houseReadSources!==null&&(!localFileScopeEnabled||!loginReview||!passwordChange))fail();
  const houseReview=houseReadSources===null?null:reviewAccountSharedHouseRead(houseReadSources);
  function readCommittedStreetFileScope({worldId,ruleModuleId}={}){
    const before=read();
    if(!localFileScopeEnabled||worldId!==before.worldId||ruleModuleId!==streetModule.id)fail();
    const saved=reloadCommittedAuthority(before,{sourceFiles:true});
    const observedAtSeconds=registrationClock();
    if(!Number.isSafeInteger(observedAtSeconds)||observedAtSeconds<saved.world.nowSeconds)fail();
    let taxRate,localFiles;
    try{taxRate=streetModule.readReviewedPlayTaxRate(saved.world);
      localFiles=streetModule.reviewedFreshStreetFiles===true?streetModule.readReviewedStreetFileAbsence(saved.world):null;}
    catch{recoveryBlocked=true;throw new AccountRecoveryRequiredError();}
    const scope={worldId:saved.world.worldId,streetId:saved.world.streetId,revision:saved.world.revision,generation:saved.generation,observedAtSeconds};
    return Object.freeze({
      playHeader:Object.freeze({...scope,sourceName:'play.cgi',taxRate}),
      bride:Object.freeze({...scope,sourceName:'bride.cgi',file:Object.freeze(localFiles?.['bride.cgi']??{status:'unknown'})}),
      requestFile:Object.freeze({...scope,sourceName:'request.cgi',file:Object.freeze(localFiles?.['request.cgi']??{status:'unknown'})})});
  }
  // D211: one signed local generation, source-reviewed B62 DTO, no mutation.
  // Only the publisher supplies the actor, source-file scope and request clock.
  function readSharedHouse({request,guest=false,view='church',no=null,place=null,divorce=false}={}){
    assertAvailable();
    if(!houseReview)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const pos=n=>Number.isSafeInteger(n)&&n>0;
    if(typeof guest!=='boolean'||typeof divorce!=='boolean'||!['church','town','detail','propose','construct'].includes(view)||
       (view==='detail'?(!pos(no)||place!==null):view==='construct'?(!pos(no)||!pos(place)||place<101||place>110||divorce):(no!==null||place!==null||divorce)))return deny('BAD_REQUEST');
    const before=read(),beforeGeneration=generation;
    let actor=null;
    if(guest){
      if(!request||request.token!==null||view!=='church')return deny('OWNER_SESSION_DENIED');
    }else{
      actor=resolveWisActor(request,before);
      if(!actor)return deny('OWNER_SESSION_DENIED');
    }
    let bride;
    try{
      bride=readCommittedStreetFileScope({worldId:before.worldId,ruleModuleId:streetModule.id}).bride;
    }catch(error){
      if(error instanceof AccountRecoveryRequiredError||error instanceof AccountPublicationUncertainError)throw error;
      return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    }
    // Trusted callbacks are synchronous, but must not splice different
    // generations or revoked sessions into a single read.
    const current=read();
    if(generation!==beforeGeneration||current.revision!==before.revision||
       bride.generation!==generation||bride.revision!==current.revision||
       bride.worldId!==current.worldId||bride.streetId!==current.streetId)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(!guest){
      const next=resolveWisActor(request,current);
      if(!next||next.shopId!==actor.shopId||next.ownerName!==actor.ownerName)return deny('OWNER_SESSION_DENIED');
      actor=next;
    }
    if(generation!==beforeGeneration||read().revision!==current.revision)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    // Recheck signed physical generation after the last trusted clock/session
    // callback. The projection itself has no IO, callbacks or publication.
    reloadCommittedAuthority(current,{sourceFiles:true});
    try{
      return projectAccountSharedHouseRead({review:houseReview,world:current,actor,guest,
        generation:beforeGeneration,observedAtSeconds:bride.observedAtSeconds,bride,view,no,place,divorce});
    }catch{return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');}
  }
  // D196 private read: authenticate the current account slot and its
  // actual login directory. This is not a user.cgi hash/mtime or a lease.
  function readCommittedPostalDirectoryScope({worldId,ruleModuleId}={}){
    const before=read();
    if(!loginReview||worldId!==before.worldId||ruleModuleId!==streetModule.id)fail();
    const saved=reloadCommittedAuthority(before);
    const shops=saved.ownerDirectory.map(row=>Object.freeze({id:row.shopId,name:row.shopName}));
    return Object.freeze({worldId:saved.world.worldId,streetId:saved.world.streetId,
      ruleModuleId:streetModule.id,generation:saved.generation,revision:saved.world.revision,
      shops:Object.freeze(shops)});
  }
  function readCommittedSchedule({worldId,ruleModuleId}={}){
    assertAvailable();
    if(!scheduleReview)fail();
    const before=repository.read();
    if(worldId!==before.worldId||ruleModuleId!==streetModule.id)fail();
    const saved=reloadCommittedAuthority(before);
    try{return projectCommittedAccountSchedule({reviewed:scheduleReview,snapshot:saved,streetModule});}
    catch{recoveryBlocked=true;throw new AccountRecoveryRequiredError();}
  }
  // Source closure evidence for the platform, never an absence guess: shop IDs
  // are issued once below DTnextid, and only a source Turn or its owner can
  // remove one, which also writes the closed-shop archive.
  function isPlatformShopClosed({worldId,ruleModuleId,shopId}={}){
    assertAvailable();
    const before=repository.read();
    if(!platform||worldId!==before.worldId||ruleModuleId!==streetModule.id||!Number.isSafeInteger(shopId)||shopId<100)fail();
    // Asked for every shop after every Turn: one still in the committed world is
    // open. Only a missing shop needs the full authenticated reload as evidence.
    if(before.shops.some(s=>s.id===shopId))return false;
    const {world}=reloadCommittedAuthority(before);
    return !world.shops.some(s=>s.id===shopId)&&hasClosedShopArchive(world.period.disk)&&
      shopId<streetModule.readReviewedLifecycleHeader(world).nextid;
  }
  // closing: the owner of one of the last two shops leaves. A street with one
  // shop keeps no file newer than its own time, so time first catches up.
  function refreshMainSourceTime({closing=false}={}){
    assertAvailable();
    if(!sourceTurnReview)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    // One source NOW_TIME sample; the same authenticated reload is shared
    // with the read-only schedule projection. No new trigger policy.
    const nowSeconds=sourceClock(),before=repository.read();
    const saved=reloadCommittedAuthority(before);
    let lasttimeMtime,lockedLastSeconds;
    try{
      lasttimeMtime=saved.world.period.disk.live['lasttime.cgi'].mtime;
      lockedLastSeconds=streetModule.readReviewedLifecycleHeader(saved.world).lasttime;
    }catch{recoveryBlocked=true;throw new AccountRecoveryRequiredError();}
    let request;
    try{request=projectOriginalR4RequestTurn({reviewed:sourceTurnReview,route:'main',
      nowSeconds,lasttimeMtime,lockedLastSeconds});}
    catch{return deny('SOURCE_TIME_SCOPE_UNREVIEWED');}
    if(!request.due&&(!closing||nowSeconds<=lockedLastSeconds))return Object.freeze({ok:true,code:'SOURCE_TURN_NOT_DUE',revision:before.revision});
    // An empty street waits: its next registration resets DTlasttime anyway.
    if(before.shops.length===0)return deny('SOURCE_STREET_VACANT');
    // One Turn is bounded. The bound exceeds the source absence limit, so a
    // longer gap closes the absent shops first and the rest follows, if any.
    let exactSeconds=Math.min((request.plan?.nowAfter??nowSeconds)-lockedLastSeconds,MAX_SOURCE_TURN_SECONDS);
    if(before.shops.length!==1&&!(streetModule.reviewedStreetTime===true&&reviewedMultiLifecycle(before))||exactSeconds<1)
      return deny('SOURCE_TIME_SCOPE_UNREVIEWED');
    const turn=arenaTransfer?streetModule.planArenaTurn({world:before,exactSeconds}):null;
    const guilds=guildFiles?.plan({world:before,settles:turn.settles})??{input:null,ending:[]};
    const advance=arena=>{
      const commit=()=>commitInternal({kind:REVIEWED_WORLD_TIME_COMMAND,expectedRevision:before.revision,exactSeconds,...(request.due?{}:{closing:true}),...(arena?{arena}:{}),...(guilds.input?{guild:guilds.input}:{})},
        {sourceTurn:sourceTurnReview});
      if(!guilds.ending.length)return commit();
      // As with the arena rows: between the mark and its removal nothing else may run.
      try{return guildFiles.run({revision:before.revision,ending:guilds.ending,mtime:nowSeconds,commit});}
      catch(error){recoveryBlocked=true;throw error;}
    };
    let result;
    if(!turn?.settles||commonPort.read(arenaTransfer.live).status!=='present')result=advance(null);
    else{
      exactSeconds=turn.exactSeconds;
      // While the rows are neither here nor there, no other commit may run.
      try{result=arenaTransfer.settle({revision:before.revision,shopIds:before.shops.map(s=>s.id),commit:advance});}
      catch(error){recoveryBlocked=true;throw error;}
    }
    return result.ok?Object.freeze({ok:true,code:'SOURCE_TURN_COMMITTED',revision:result.world.revision}):deny(result.code);
  }
  // A due projection is not authority to publish. The E-owned lease must
  // cover this exact scope and generation, and the source main trigger
  // still decides whether a Turn is due using D's own source clock.
  function submitPlatformSourceTime(input){
    assertAvailable();
    if(!authorizeTimeLease||checkingTimeLease)return deny('PLATFORM_TIME_DENIED');
    const keys=['context','lease','operatingStreetId','worldId','ruleModuleId','expectedRevision','expectedGeneration'];
    if(!input||Object.getPrototypeOf(input)!==Object.prototype||Reflect.ownKeys(input).length!==keys.length||
       !keys.every(k=>{const d=Object.getOwnPropertyDescriptor(input,k);return d?.enumerable&&Object.hasOwn(d,'value');}))
      return deny('PLATFORM_TIME_DENIED');
    const {context,lease,operatingStreetId,worldId,ruleModuleId,expectedRevision,expectedGeneration}=input;
    const before=repository.read();
    if(lease==null||operatingStreetId!==platform.operatingStreetId||worldId!==before.worldId||ruleModuleId!==streetModule.id||
       !Number.isSafeInteger(expectedRevision)||expectedRevision<1||!Number.isSafeInteger(expectedGeneration)||expectedGeneration<1)
      return deny('PLATFORM_TIME_DENIED');
    const scope=Object.freeze({operatingStreetId,worldId,ruleModuleId,expectedRevision,expectedGeneration});
    let allowed=false;
    checkingTimeLease=true;
    try{allowed=authorizeTimeLease({context,lease,scope})===true;}catch{allowed=false;}
    finally{checkingTimeLease=false;}
    if(!allowed)return deny('PLATFORM_TIME_DENIED');
    assertAvailable();
    if(repository.read().revision!==expectedRevision||generation!==expectedGeneration)
      return deny('REVISION_CONFLICT');
    const result=refreshMainSourceTime();
    if(!result.ok)return deny(result.code);
    // Legacy main refresh treats a non-due observation as success. The
    // managed submission port must not issue a receipt for a non-commit.
    if(result.code==='SOURCE_TURN_NOT_DUE'&&result.revision===expectedRevision&&
       repository.read().revision===expectedRevision&&generation===expectedGeneration)
      return deny('SOURCE_TURN_NOT_DUE');
    const saved=reloadCommittedAuthority(repository.read());
    if(result.code!=='SOURCE_TURN_COMMITTED'||result.revision!==expectedRevision+1||
       saved.world.revision!==expectedRevision+1||saved.generation!==expectedGeneration+1){
      fenced={generation:expectedGeneration+1,revision:expectedRevision+1};
      throw new AccountPublicationUncertainError(fenced.generation,fenced.revision);
    }
    return Object.freeze({ok:true,code:'SOURCE_TURN_COMMITTED',receipt:Object.freeze({
      operatingStreetId,worldId,ruleModuleId,revision:saved.world.revision,generation:saved.generation,reloadVerified:true})});
  }
  async function changePassword({request,body}={}){
    assertAvailable();
    if(passwordChange===null)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(!body||Object.getPrototypeOf(body)!==Object.prototype||
       Reflect.ownKeys(body).sort().join(',')!=='confirmation,expectedRevision,password'||
       !Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0)return deny('BAD_REQUEST');
    const {expectedRevision,password,confirmation}=body;
    const before=readCommittedSnapshot();
    if(before.world.revision!==expectedRevision)return deny('REVISION_CONFLICT');
    let actor;
    try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world:before.world});}
    catch{return deny('OWNER_SESSION_DENIED');}
    const {revision,...binding}=actor;
    if(revision!==expectedRevision)return deny('REVISION_CONFLICT');
    const multi=before.world.shops.length>1;
    if(multi&&!reviewedMultiLifecycle(before.world))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const command={kind:'change-owner-password',expectedRevision,shopId:binding.shopId};
    if(multi){
      reloadCommittedAuthority(before.world);
      try{
        command.observedAtSeconds=registrationClock();
        passwordChangeCommandClock({world:before.world,command});
      }catch{return deny('PASSWORD_CHANGE_REJECTED');}
    }
    const record=before.ownerCredentials.find(r=>r.binding.shopId===binding.shopId);
    if(record?.temporary&&await verifyOwnerCredential({record,binding,password}))return deny('PASSWORD_UNCHANGED');
    let successor;
    try{successor=await changeOwnerCredentialPassword({membershipSource:passwordChange.membershipSource,record,binding,password,confirmation});}
    catch{return deny('PASSWORD_CHANGE_REJECTED');}
    // KDF is asynchronous: recheck the same committed world and private
    // credential, and re-resolve the actual session (logout/relogin races).
    const current=readCommittedSnapshot();
    if(encodeMemorySnapshot(current.world)!==encodeMemorySnapshot(before.world)||
       JSON.stringify(current.ownerCredentials)!==JSON.stringify(before.ownerCredentials))
      return deny('REVISION_CONFLICT');
    let currentActor;
    try{currentActor=passwordChange.sessions.resolveAuthenticatedActor({request,world:current.world});}
    catch{return deny('OWNER_SESSION_DENIED');}
    if(JSON.stringify(currentActor)!==JSON.stringify(actor))return deny('OWNER_SESSION_DENIED');
    if(multi)reloadCommittedAuthority(current.world);
    const records=current.ownerCredentials.map(r=>r.binding.shopId===binding.shopId?successor:r);
    return commitInternal(command,{records,revoke:()=>passwordChange.sessions.revoke(request)});
  }
  /** For the platform administrator only: the same committed command as the
   * owner's own change, so the shop also counts as used at this moment. */
  async function resetOwnerPassword({shopId}={}){
    assertAvailable();
    if(passwordChange===null)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const before=readCommittedSnapshot(),record=before.ownerCredentials.find(r=>r.binding.shopId===shopId);
    if(!record)return deny('SHOP_MISSING');
    const command={kind:'change-owner-password',expectedRevision:before.world.revision,shopId};
    if(before.world.shops.length>1){
      if(!reviewedMultiLifecycle(before.world))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
      reloadCommittedAuthority(before.world);
      try{command.observedAtSeconds=registrationClock();passwordChangeCommandClock({world:before.world,command});}
      catch{return deny('PASSWORD_CHANGE_REJECTED');}
    }
    const next=await resetOwnerCredentialPassword({record}),current=readCommittedSnapshot();
    if(encodeMemorySnapshot(current.world)!==encodeMemorySnapshot(before.world)||
       JSON.stringify(current.ownerCredentials)!==JSON.stringify(before.ownerCredentials))return deny('REVISION_CONFLICT');
    if(before.world.shops.length>1)reloadCommittedAuthority(current.world);
    const result=commitInternal(command,{records:current.ownerCredentials.map(r=>r===current.ownerCredentials.find(x=>x.binding.shopId===shopId)?next.record:r),
      revoke:()=>passwordChange.sessions.revokeShop(shopId)});
    return result.ok?Object.freeze({ok:true,password:next.password}):deny(result.code);
  }
  /** For the platform administrator only. An owner who is shut out is also
   * signed out in the same step. */
  function restrictShop({shopId,restriction}={}){
    assertAvailable();
    if(!registrationReview||!streetModule.reviewedOwnerActions?.includes(SHOP_RESTRICTION_KIND))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(!isShopRestriction(restriction))return deny('BAD_REQUEST');
    const world=read(),multi=world.shops.length>1;
    if(!world.shops.some(s=>s.id===shopId&&s.status===1))return deny('SHOP_MISSING');
    if(multi){
      if(!multiOwnerActionsEnabled||!reviewedMultiLifecycle(world))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
      reloadCommittedAuthority(world);
    }
    const result=commitInternal({kind:SHOP_RESTRICTION_KIND,expectedRevision:world.revision,shopId,restriction,...(multi?{observedAtSeconds:registrationClock()}:{})},
      ['freeze','stop'].includes(restriction.mode)?{revoke:()=>passwordChange.sessions.revokeShop(shopId)}:{});
    return result.ok?Object.freeze({ok:true}):deny(result.code);
  }
  /** Signed in with a temporary password: nothing but replacing it is allowed. */
  function mustChangeOwnerPassword(request){
    if(passwordChange===null||!ownerCredentials.some(r=>r.temporary))return false;
    try{const {shopId}=passwordChange.sessions.resolveAuthenticatedActor({request,world:read()});return ownerCredentials.some(r=>r.temporary===true&&r.binding.shopId===shopId);}
    catch{return false;}
  }
  // Narrow stable-ID gameplay entrance. No client identity, world, draws or
  // generic command forwarding. Replay uses the same source command, not a session token.
  function resolveWisActor(request,world){
    try{
      const actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});
      if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||
        !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return null;
      return actor;
    }catch{return null;}
  }
  // Private managed session entrance. No raw actor, generation, clock, tax,
  // bytes or generic command accepted; no public HTTP route in this slice.
  function mutateOwnerRequestBoard({request,body}={}){
    if(!requestEnabled)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    let parsed;try{parsed=parseAccountRequestCommand(body,goodsCount);}catch{return deny('BAD_REQUEST');}
    const world=read(),actor=resolveWisActor(request,world);
    if(!actor)return deny('OWNER_SESSION_DENIED');
    if(parsed.expectedRevision!==world.revision)return deny('REVISION_CONFLICT');
    reloadCommittedAuthority(world,{sourceFiles:true});
    const command={kind:REQUEST_PUBLICATION_KIND,expectedRevision:world.revision,shopId:actor.shopId,observedAtSeconds:registrationClock(),request:parsed.command};
    if(!isReviewedRequestPublicationCommand(command,streetModule.reviewedRequestCompletion===true))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    return commitInternal(command,{requestBoard:true});
  }
  function readOwnerWisForm({request}={}){
    if(!wisEnabled)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const world=read(),actor=resolveWisActor(request,world);
    if(!actor)return deny('OWNER_SESSION_DENIED');
    reloadCommittedAuthority(world);
    try{
      const dto=streetModule.describeReviewedWisForm({world,actor,observedAtSeconds:registrationClock()});
      return Object.freeze({...dto,submissionAvailable:true});
    }catch{return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');}
  }
  function mutateWis({request,body,consume}={}){
    if(!wisEnabled)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    let parsed;
    try{
      if(consume){
        if(!body||Object.getPrototypeOf(body)!==Object.prototype||Reflect.ownKeys(body).join(',')!=='expectedRevision'||
          !Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0)return deny('BAD_REQUEST');
        parsed={expectedRevision:body.expectedRevision};
      }else parsed=parseAccountWisCommand(body);
    }catch{return deny('BAD_REQUEST');}
    const world=read(),actor=resolveWisActor(request,world);
    if(!actor)return deny('OWNER_SESSION_DENIED');
    if(parsed.expectedRevision!==world.revision)return deny('REVISION_CONFLICT');
    reloadCommittedAuthority(world);
    let command,preview;
    try{
      command={kind:consume?'consume-wis':'send-wis',expectedRevision:world.revision,shopId:actor.shopId,
        observedAtSeconds:registrationClock(),...(consume?{}:{recipientId:parsed.command.recipientId,message:parsed.command.message})};
      preview=streetModule.previewReviewedWisCommand(world,command);
    }catch{return deny('BAD_REQUEST');}
    // Confirmed absence is a read-only result. No synthetic deletion or history.
    if(!preview.changed)return Object.freeze({ok:true,code:'WIS_EMPTY',world:{revision:world.revision},details:preview.applied.receipt});
    return commitInternal(command,{wis:true});
  }
  const sendOwnerWis=({request,body}={})=>mutateWis({request,body,consume:false});
  const consumeOwnerWis=({request,body}={})=>mutateWis({request,body,consume:true});
  function discardOwnerItem({request,body}={}){
    assertAvailable();
    if(!registrationReview||streetModule.reviewedDiscard!==true)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const fields=['expectedRevision','itemId','count'];
    if(!body||Object.getPrototypeOf(body)!==Object.prototype||Reflect.ownKeys(body).length!==fields.length||
       !fields.every(k=>{const d=Object.getOwnPropertyDescriptor(body,k);return d&&Object.hasOwn(d,'value')&&d.enumerable;})||
       !Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0||
       !Number.isSafeInteger(body.itemId)||body.itemId<1||body.itemId>goodsCount||!Number.isSafeInteger(body.count)||body.count<1)return deny('BAD_REQUEST');
    const world=read();
    if(world.revision!==body.expectedRevision)return deny('REVISION_CONFLICT');
    let actor;
    try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
    if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
       !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
    const command={kind:'discard-item',expectedRevision:world.revision,shopId:actor.shopId,itemId:body.itemId,count:body.count};
    if(world.shops.length>1){
      if(!multiDiscardEnabled||!reviewedMultiLifecycle(world)||!isOrdinaryEventState(world.period?.eventState??null))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
      reloadCommittedAuthority(world);
      command.observedAtSeconds=registrationClock();
    }
    return commitInternal(command,{});
  }
  function sweepOwnerShop({request,body}={}){
    assertAvailable();
    if(!registrationReview||streetModule.reviewedSweep!==true)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const fields=['expectedRevision','requestedHours'];
    if(!body||Object.getPrototypeOf(body)!==Object.prototype||Reflect.ownKeys(body).length!==fields.length||
       !fields.every(k=>{const d=Object.getOwnPropertyDescriptor(body,k);return d&&Object.hasOwn(d,'value')&&d.enumerable;})||
       !Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0||!Number.isSafeInteger(body.requestedHours)||body.requestedHours<1)return deny('BAD_REQUEST');
    const world=read();
    if(world.revision!==body.expectedRevision)return deny('REVISION_CONFLICT');
    let actor;
    try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
    if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
       !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
    const command={kind:'sweep-shop',expectedRevision:world.revision,shopId:actor.shopId,requestedHours:body.requestedHours};
    if(world.shops.length>1){
      if(!multiSweepEnabled||!reviewedMultiLifecycle(world)||!isOrdinaryEventState(world.period?.eventState??null))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
      reloadCommittedAuthority(world);
      command.observedAtSeconds=registrationClock();
    }
    return commitInternal(command,{});
  }
  // Shared entrance of the owner actions: exact body, current revision and
  // the authenticated owner of an active shop. The clock is the request's own
  // on a shared street and the street's on a street with one shop.
  function beginOwnerAction({request,body,kind,fields,valid=()=>true}){
    assertAvailable();
    if(!registrationReview||!streetModule.reviewedOwnerActions?.includes(kind))return {denied:deny('ACCOUNT_TRANSITION_NOT_REVIEWED')};
    if(!body||Object.getPrototypeOf(body)!==Object.prototype||Reflect.ownKeys(body).length!==fields.length||
       !fields.every(k=>{const d=Object.getOwnPropertyDescriptor(body,k);return d&&Object.hasOwn(d,'value')&&d.enumerable;})||
       !Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0||!valid(body))return {denied:deny('BAD_REQUEST')};
    const world=read();
    if(world.revision!==body.expectedRevision)return {denied:deny('REVISION_CONFLICT')};
    let actor;
    try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return {denied:deny('OWNER_SESSION_DENIED')};}
    if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
       !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return {denied:deny('OWNER_SESSION_DENIED')};
    const shop=selectOriginalOwnerReadShop({world,ownerId:actor.shopId});
    if(!shop)return {denied:deny('ACCOUNT_TRANSITION_NOT_REVIEWED')};
    if(world.shops.length>1){
      if(!multiOwnerActionsEnabled||!reviewedMultiLifecycle(world)||!isOrdinaryEventState(world.period?.eventState??null))return {denied:deny('ACCOUNT_TRANSITION_NOT_REVIEWED')};
      reloadCommittedAuthority(world);
    }
    const now=world.shops.length>1?registrationClock():world.nowSeconds;
    const command={kind,expectedRevision:world.revision,shopId:actor.shopId,...(world.shops.length>1?{observedAtSeconds:now}:{})};
    return {world,actor,shop,now,command};
  }
  function editOwnerProfile({request,body}={}){
    const begin=body=>beginOwnerAction({request,body,kind:'edit-owner-profile',fields:['expectedRevision','mode','value'],
      valid:b=>['comment','icon','shopname','owname','restart','close'].includes(b.mode)&&
        (b.mode==='icon'?Number.isSafeInteger(b.value)&&b.value>=1&&b.value<=25:typeof b.value==='string'&&b.value.length<=100)});
    let begun=begin(body);
    if(begun.denied)return begun.denied;
    if(body.mode==='close'&&body.value==='closeshop'&&begun.world.shops.length===2){
      const turn=refreshMainSourceTime({closing:true});
      if(!turn.ok)return deny(turn.code);
      begun=begin({...body,expectedRevision:turn.revision});
      if(begun.denied)return begun.denied;
      // The same moment for both, unless the street was too far behind.
      if(begun.world.shops.length===2){
        if(begun.now-begun.world.nowSeconds>60)return deny('REVISION_CONFLICT');
        begun.now=begun.command.observedAtSeconds=begun.world.nowSeconds;
      }
    }
    const {world,actor,shop,now,command}=begun;
    // GetDoubleName reads the login index, not the current shop rows.
    const plan=streetModule.planOwnerProfile({shop,mode:body.mode,value:body.value,nowSeconds:now,
      duplicateName:({kind,name})=>kind==='owname'?ownerDirectory.some(row=>row.ownerName===name)||world.shops.some(row=>row.name===name):
        ownerDirectory.some(row=>row.shopName===name)});
    if(!plan.ok)return deny('PROFILE_'+plan.reason.replaceAll('-','_').toUpperCase());
    Object.assign(command,{mode:body.mode,value:body.value});
    if(body.mode==='close')return commitInternal(command,{revoke:()=>passwordChange.sessions.revoke(request)});
    if(body.mode!=='owname')return commitInternal(command,{});
    // The private record follows the new name in the same commit, and the
    // owner enters again under it, as the original asks.
    const {revision,...binding}=actor;
    const records=ownerCredentials.map(r=>r.binding.shopId===actor.shopId?rebindOwnerCredentialForRename({membershipSource:passwordChange.membershipSource,record:r,binding,nextBinding:{...binding,ownerName:body.value}}):r);
    return commitInternal(command,{records,revoke:()=>passwordChange.sessions.revoke(request)});
  }
  function completeOwnerPalace({request,body}={}){
    const {denied,world,actor,command}=beginOwnerAction({request,body,kind:PALACE_COMMAND,fields:['expectedRevision']});
    if(denied)return denied;
    const refusal=streetModule.refuseOwnerPalace({world,shopId:actor.shopId});
    return refusal?deny('PALACE_'+refusal.toUpperCase()):commitInternal(command,{});
  }
  function submitOwnerRequest({request,body}={}){
    const {denied,world,actor,now,command}=beginOwnerAction({request,body,kind:OWNER_REQUEST_KIND,fields:['expectedRevision','command'],
      valid:b=>{try{parseAccountRequestCommand(b,goodsCount);return true;}catch{return false;}}});
    if(denied)return denied;
    const refusal=streetModule.refuseOwnerRequest({world,shopId:actor.shopId,request:body.command,nowSeconds:now});
    return refusal?deny('REQUEST_'+refusal.toUpperCase()):commitInternal({...command,request:body.command},{});
  }
  function changeOwnerArmy({request,body}={}){
    const {denied,world,actor,now,command}=beginOwnerAction({request,body,kind:OWNER_ARMY_KIND,fields:['expectedRevision','command'],
      valid:b=>{try{parseAccountArmyPersonnelCommand(b);return true;}catch{return false;}}});
    if(denied)return denied;
    const refusal=streetModule.refuseOwnerArmy({world,actor,personnel:body.command,observedAtSeconds:now});
    return refusal?deny('ARMY_'+refusal.toUpperCase()):commitInternal({...command,personnel:body.command},{});
  }
  function changeOwnerRebellion({request,body}={}){
    if(!lordEnabled)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const {denied,world,actor,now,command}=beginOwnerAction({request,body,kind:OWNER_REBELLION_KIND,fields:['expectedRevision','command'],
      valid:b=>{try{parseAccountArmyConflictCommand(b);return true;}catch{return false;}}});
    if(denied)return denied;
    const refusal=streetModule.refuseOwnerRebellion({world,actor,conflict:body.command,observedAtSeconds:now});
    return refusal?deny('REBELLION_'+refusal.toUpperCase()):commitInternal({...command,conflict:body.command},{});
  }
  function submitOwnerLord({request,body}={}){
    if(!lordEnabled)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const {denied,world,actor,command}=beginOwnerAction({request,body,kind:OWNER_LORD_KIND,fields:['expectedRevision','command'],
      valid:b=>{try{parseAccountLordOfficeCommand(b);return true;}catch{return false;}}});
    if(denied)return denied;
    const refusal=streetModule.refuseOwnerLord({world,actor,office:body.command});
    return refusal?deny('LORD_'+refusal.toUpperCase()):commitInternal({...command,office:body.command},{});
  }
  function submitOwnerDwarf({request,body}={}){
    // The notice is a letter in the shared box, not part of this street.
    const notify=body?.command?.notice===true&&mailReview!==null,parcel=notify?{...body.command,notice:false}:body?.command;
    const {denied,world,actor,shop,now,command}=beginOwnerAction({request,body,kind:OWNER_DWARF_KIND,fields:['expectedRevision','command'],valid:()=>isDwarfParcelCommand(parcel)});
    if(denied)return denied;
    const refusal=streetModule.refuseOwnerDwarf({world,shopId:actor.shopId,parcel,nowSeconds:now});
    if(refusal)return deny('DWARF_'+refusal.toUpperCase());
    const result=commitInternal({...command,parcel},{});
    // The parcel is sent now. A letter that cannot be written changes nothing
    // about that: the receiver still finds the parcel in the service.
    if(result.ok&&notify)try{const seconds=registrationClock();commonPort.write(MAIL_FILE,{bytes:projectParcelNotice({...mailScope(shop,seconds),toId:parcel.toId}),mtime:seconds});}catch{}
    return result;
  }
  const mailScope=(shop,nowSeconds)=>({review:mailReview,box:commonPort.read(MAIL_FILE),street:commonPort.streetCode,streets:commonPort.streets(),actor:{id:shop.id,shopname:shop.shopname},nowSeconds});
  function openCommon(request){
    assertAvailable();
    if(!commonPort)return {denied:deny('ACCOUNT_TRANSITION_NOT_REVIEWED')};
    const world=read(),actor=resolveWisActor(request,world);
    return actor?{world,actor}:{denied:deny('OWNER_SESSION_DENIED')};
  }
  function openMail(request){
    const {denied,world,actor}=openCommon(request);
    return denied?{denied}:{world,scope:mailScope(world.shops.find(s=>s.id===actor.shopId),registrationClock())};
  }
  function openBoard(request){
    const {denied,world,actor}=openCommon(request);
    if(denied)return {denied};
    const file=commonPort.read(BOARD_FILE);
    return {world,actor,scope:{review:boardReview,world,actor,file,nowSeconds:Math.max(registrationClock(),world.nowSeconds,file.mtime??0)}};
  }
  function readBoard({request,selection}={}){
    const {denied,scope}=openBoard(request);
    return denied??readOwnerBoard({...scope,selection});
  }
  function submitBoard({request,body}={}){
    const {denied,world,actor,scope}=openBoard(request);
    if(denied)return denied;
    if(!body||Object.keys(body).join()!=='command'||!isBoardCommand(body.command))return deny('BAD_REQUEST');
    const refusal=refuseOwnerBoard({command:body.command,file:scope.file});
    if(refusal)return deny('BOARD_'+refusal.toUpperCase());
    const {bytes,number}=projectOwnerBoard({...scope,command:body.command,label:commonPort.label});
    commonPort.write(BOARD_FILE,{bytes,mtime:scope.nowSeconds});
    return Object.freeze({ok:true,code:'BOARD_DONE',world,details:{shopId:actor.shopId,number}});
  }
  // slime.cgi: the page itself moves the shared race clock, one step a view.
  // Fees and prizes stay in the payment files until a settlement reads them.
  function openArena(request){
    const {denied,world,actor}=openCommon(request);
    if(denied)return {denied};
    const read=name=>commonPort.read(name),now=Math.max(registrationClock(),world.nowSeconds,...ARENA_FILES.map(name=>read(name).mtime??0));
    return {world,actor,scope:{review:arenaReview,world,actor,read,street:commonPort.streetCode,streets:commonPort.streets(),now,random:()=>randomInt(2**32)/2**32}};
  }
  function readArena({request,view,number}={}){
    const {denied,world,scope}=openArena(request);
    if(denied)return denied;
    if(!isArenaView(view,number))return deny('BAD_REQUEST');
    const step=arenaViewMoves(view)?stepOwnerArena(scope):null;
    if(step)commonPort.replace(step);
    const page=readOwnerArena({...scope,view,number});
    return page?{...page,revision:world.revision}:deny('ARENA_GONE');
  }
  function submitArena({request,body}={}){
    const {denied,world,actor,scope}=openArena(request);
    if(denied)return denied;
    if(!body||Object.keys(body).join()!=='command'||!isArenaCommand(body.command))return deny('BAD_REQUEST');
    // A race clock that never started belongs to a page nobody has opened.
    const {refusal,changes}=projectOwnerArena({...scope,command:body.command});
    if(refusal)return deny('ARENA_'+refusal.toUpperCase());
    commonPort.replace(changes);
    return Object.freeze({ok:true,code:'ARENA_DONE',world,details:{shopId:actor.shopId,done:body.command.kind}});
  }
  // gd.cgi and the pages behind it. Definitions, invitations and war rooms are
  // shared files; membership, titles and guild money belong to the street.
  function readGuild({request,view,arg}={}){
    const {denied,world,actor}=openCommon(request);
    if(denied)return denied;
    if(!isGuildView(view,arg))return deny('BAD_REQUEST');
    if(guildFiles===null||world.shops.some(s=>s.status!==1||!hasPlainGuildField(s)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const now=Math.max(registrationClock(),world.nowSeconds);
    return readGuildOffice({review:officeReview,world,actor,port:commonPort,now,streetNow:world.shops.length>1?now:world.nowSeconds,view,arg});
  }
  // Public like the guild names beside which the emblems stand.
  function readGuildMarks(){
    if(guildFiles===null)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    return {ok:true,code:'GUILD_EMBLEMS',emblems:readGuildEmblems({world:read(),port:commonPort})};
  }
  function submitGuild({request,body}={}){
    if(guildFiles===null)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const {denied,world,actor,now,command}=beginOwnerAction({request,body,kind:OWNER_GUILD_KIND,fields:['expectedRevision','command'],valid:b=>isGuildOfficeCommand(b.command)});
    if(denied)return denied;
    if(!isOrdinaryEventState(world.period?.eventState??null))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const at=Math.max(registrationClock(),now),done=(next,details={})=>Object.freeze({ok:true,code:'GUILD_DONE',world:next,details:{shopId:actor.shopId,done:body.command.kind,count:details.count??0,income:details.income??0}});
    const plan=planGuildOffice({review:officeReview,world,actor,port:commonPort,now:at,command:body.command,random:()=>randomInt(1000000)});
    if(plan.refusal)return deny('GUILD_'+plan.refusal.toUpperCase());
    if(plan.shared){commonPort.replace(plan.shared);return done(world);}
    const {refusal,ending}=streetModule.planOwnerGuild({world,shopId:actor.shopId,guild:plan.street,nowSeconds:now});
    if(refusal)return deny('GUILD_'+refusal.toUpperCase());
    let result;
    // Between the mark and its removal nothing else may run.
    try{result=guildFiles.run({revision:world.revision,ending,founded:plan.found??null,mtime:at,commit:()=>commitInternal({...command,guild:plan.street},{})});}
    catch(error){if(ending.length||plan.found)recoveryBlocked=true;throw error;}
    if(!result.ok)return result;
    // An invitation left behind by a stop here expires by itself.
    if(plan.after)commonPort.replace(plan.after);
    return done(result.world,result.details);
  }
  function readMail({request}={}){
    const {denied,world,scope}=openMail(request);
    return denied??{...readOwnerMail(scope),revision:world.revision};
  }
  // Reading, checking and writing the box happen in one synchronous step.
  function submitMail({request,body}={}){
    const {denied,world,scope}=openMail(request);
    if(denied)return denied;
    if(!body||Object.keys(body).join()!=='command'||!isMailCommand(body.command))return deny('BAD_REQUEST');
    const refusal=refuseOwnerMail({...scope,command:body.command});
    if(refusal)return deny('MAIL_'+refusal.toUpperCase());
    const {bytes,count}=projectOwnerMail({...scope,command:body.command});
    if(bytes!==null)commonPort.write(MAIL_FILE,{bytes,mtime:scope.nowSeconds});
    return Object.freeze({ok:true,code:'MAIL_DONE',world,details:{shopId:scope.actor.id,mail:body.command.kind,count}});
  }
  // Names on the doors of the open shops, for the other streets' letters.
  // For the platform administrator only. The login directory holds addresses
  // and browser names; what leaves here is only which shops share them.
  function readStreetMembers(){
    assertAvailable();
    const world=read(),clients=new Map(ownerDirectory.map(r=>[r.shopId,r]));
    const sharing=(id,same)=>{const own=clients.get(id);return own?world.shops.filter(s=>s.id!==id&&clients.has(s.id)&&same(own,clients.get(s.id))).map(s=>s.id):[];};
    const files=world.period?.disk?.live??{},closed=[];
    for(const name of ['log/delete-old.cgi','log/delete.cgi']){
      const lines=(files[name]?.bytes??'').split('\n');
      lines.forEach((line,i)=>{
        const head=/^(\d+)\t[^\t]*\t[^\t]*\t[^\t]*\t[^\t]*\t[^\t]*\t([^\t]*)$/.exec(line),row=/^(\d+),\d+,([^,]*),([^,]*),/.exec(lines[i+1]??'');
        if(head&&row)closed.push({closedAt:Number(head[1]),reason:head[2],shopId:Number(row[1]),ownerName:row[2],shopName:row[3]});
      });
    }
    return {revision:world.revision,nowSeconds:world.nowSeconds,closed:closed.reverse(),
      shops:world.shops.filter(s=>s.status===1).map(s=>({shopId:s.id,ownerName:s.name,shopName:s.shopname,foundedAt:s.foundation,lastLoginAt:s.lastlogin,
        money:s.money,popularity:s.rank,trash:s.trush,saleToday:s.saletoday,payToday:s.paytoday,shelves:s.showcasecount,
        block:s.blocklogin??'',sharingAllowed:Boolean(s.nocheckip)&&s.nocheckip!=='0',
        sameBrowser:sharing(s.id,(a,b)=>a.ip===b.ip&&a.userAgent===b.userAgent),sameAddress:sharing(s.id,(a,b)=>a.ip===b.ip&&a.userAgent!==b.userAgent)}))};
  }
  /** What the holder of one shop may see without entering it. Read only; the
   * platform names the shop from the committed binding, never from a request. */
  function readShopGlance({shopId}={}){
    assertAvailable();
    const world=read(),s=world.shops.find(row=>row.id===shopId&&row.status===1);
    if(!s||!ownerClock)return null;
    const scope=world.shops.length>1?{observedAtSeconds:originalOwnerReadNow({world,shop:s,observedAtSeconds:registrationClock()})}:{};
    const shelves=s.showcase.slice(0,s.showcasecount);
    return Object.freeze({shopName:s.shopname,money:s.money,time:describeOriginalOwnerClock({reviewed:ownerClock,world,ownerId:s.id,...scope}).label,
      shelves:shelves.length,emptyShelves:shelves.filter(id=>!id).length,soldOutShelves:shelves.filter(id=>id&&!(s.item[id-1]>0)).length});
  }
  const readShopNames=()=>{assertAvailable();return read().shops.filter(s=>s.status===1).map(s=>({id:s.id,name:s.shopname}));};
  function submitOwnerHouse({request,body}={}){
    const {denied,world,actor,now,command}=beginOwnerAction({request,body,kind:OWNER_HOUSE_KIND,fields:['expectedRevision','command'],valid:b=>isHouseCommand(b.command)});
    if(denied)return denied;
    const refusal=streetModule.refuseOwnerHouse({world,shopId:actor.shopId,house:body.command,nowSeconds:now});
    return refusal?deny('HOUSE_'+refusal.toUpperCase()):commitInternal({...command,house:body.command},{});
  }
  // Pages of the files the shops of one street share, for their owners.
  function readStreetFilePage(kind,name,request){
    assertAvailable();
    if(!streetModule.reviewedOwnerActions?.includes(kind))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const world=read(),actor=resolveWisActor(request,world);
    if(!actor)return deny('OWNER_SESSION_DENIED');
    if(world.shops.some(s=>s.status!==1||!hasPlainGuildField(s)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    return streetModule[name]({world,actor,nowSeconds:world.shops.length>1?registrationClock():world.nowSeconds});
  }
  const readOwnerDwarf=({request}={})=>readStreetFilePage(OWNER_DWARF_KIND,'readOwnerDwarf',request);
  // dock.cgi and tradehouse.cgi of the sea street.
  function readSeaPage(name,request,guest=false){
    assertAvailable();
    if(!streetModule.reviewedOwnerActions?.includes(OWNER_DOCK_KIND))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const world=read(),actor=guest?null:resolveWisActor(request,world);
    if(guest?request?.token!==null:!actor)return deny('OWNER_SESSION_DENIED');
    return Object.freeze({ok:true,code:'SEA_PAGE',revision:world.revision,page:streetModule[name]({world,shopId:actor?.shopId??null,
      nowSeconds:guest?Math.max(world.nowSeconds,registrationClock?.()??0):world.shops.length>1?registrationClock():world.nowSeconds})});
  }
  const readDock=({request}={})=>readSeaPage('readOwnerDock',request),readTradeHouse=({request,guest=false}={})=>readSeaPage('readTradeHouse',request,guest);
  function changeOwnerDock({request,body}={}){
    const {denied,world,actor,command}=beginOwnerAction({request,body,kind:OWNER_DOCK_KIND,fields:['expectedRevision','command'],valid:b=>isDockOrder(b.command)});
    if(denied)return denied;
    const refusal=streetModule.refuseOwnerDock({world,shopId:actor.shopId,order:body.command});
    return refusal?deny(refusal):commitInternal({...command,dock:body.command},{});
  }
  const readOwnerHouse=({request}={})=>readStreetFilePage(OWNER_HOUSE_KIND,'readOwnerHouse',request);
  // bride.cgi lists the couples for visitors without a shop as well.
  function readChurchCouples({request}={}){
    assertAvailable();
    if(!streetModule.reviewedOwnerActions?.includes(OWNER_HOUSE_KIND))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(!request||request.token!==null)return deny('OWNER_SESSION_DENIED');
    const world=read();
    if(world.shops.some(s=>s.status!==1||!hasPlainGuildField(s)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    return streetModule.readChurchCouples({world,nowSeconds:Math.max(world.nowSeconds,registrationClock?.()??0)});
  }
  function readRequestBoard({request,guest=false,view='list',no=null}={}){
    assertAvailable();
    if(!streetModule.reviewedOwnerActions?.includes(OWNER_REQUEST_KIND))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const world=read();
    if(!world.shops.length||world.shops.some(s=>s.status!==1||!hasPlainGuildField(s)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const actor=guest?null:resolveWisActor(request,world);
    if(guest?request?.token!==null:!actor)return deny('OWNER_SESSION_DENIED');
    return streetModule.readOwnerRequests({world,generation,actor,guest,view,no,observedAtSeconds:world.shops.length>1?registrationClock():world.nowSeconds});
  }
  const peerPurchaseOpen=world=>world.shops.length>1&&multiOwnerActionsEnabled&&streetModule.reviewedOwnerActions?.includes(OWNER_PEER_BUY_KIND)===true&&
    reviewedMultiLifecycle(world)&&isOrdinaryEventState(world.period?.eventState??null);
  // buy.cgi shows one shelf of another shop, buy-s.cgi takes from it.
  function readPeerOffer({request,offer}={}){
    assertAvailable();
    const world=read(),actor=resolveWisActor(request,world);
    if(!actor)return deny('OWNER_SESSION_DENIED');
    if(!isPeerOffer(offer,goodsCount))return deny('BAD_REQUEST');
    if(!peerPurchaseOpen(world)||world.shops.some(s=>s.status!==1||!hasPlainGuildField(s)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    return streetModule.readOwnerPeerOffer({world,actor,offer,nowSeconds:registrationClock()});
  }
  function buyFromPeer({request,body}={}){
    const {denied,world,actor,now,command}=beginOwnerAction({request,body,kind:OWNER_PEER_BUY_KIND,fields:['expectedRevision','purchase'],valid:b=>isPeerPurchase(b.purchase,goodsCount)});
    if(denied)return denied;
    if(world.shops.length<2)return deny('PEER_GONE');
    const refusal=streetModule.refuseOwnerPeerBuy({world,shopId:actor.shopId,purchase:body.purchase,nowSeconds:now});
    return refusal?deny('PEER_'+refusal.toUpperCase()):commitInternal({...command,purchase:body.purchase,draw:randomInt(1000000)},{});
  }
  function buyOwnerMarket({request,body}={}){
    assertAvailable();
    if(!registrationReview||streetModule.reviewedStableMarketBuy!==true)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const fields=['expectedRevision','itemId','requestedCount','marketShelf','expectedPrice'];
    if(!body||Object.getPrototypeOf(body)!==Object.prototype||Reflect.ownKeys(body).length!==fields.length||
       !fields.every(k=>{const d=Object.getOwnPropertyDescriptor(body,k);return d&&Object.hasOwn(d,'value')&&d.enumerable;})||
       fields.some(k=>!Number.isSafeInteger(body[k]))||body.expectedRevision<0||body.itemId<1||body.itemId>goodsCount||
       body.requestedCount<1||body.marketShelf<0||body.marketShelf>goodsCount||body.expectedPrice<0)return deny('BAD_REQUEST');
    const world=read();
    if(world.revision!==body.expectedRevision)return deny('REVISION_CONFLICT');
    let actor;
    try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
    if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
       !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
    const command={kind:'market-buy',expectedRevision:world.revision,shopId:actor.shopId,itemId:body.itemId,
      requestedCount:body.requestedCount,marketShelf:body.marketShelf,expectedPrice:body.expectedPrice,
      ...(streetModule.marketBuy?.reviewedVoucher?.drawn===true?{draw:randomInt(1000000)}:{})};
    if(world.shops.length>1){
      if(!multiBuyEnabled||!reviewedMultiLifecycle(world)||!isOrdinaryEventState(world.period?.eventState??null))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
      reloadCommittedAuthority(world);
      command.observedAtSeconds=registrationClock();
    }
    return commitInternal(command,{});
  }
  function editOwnerShowcase({request,body}={}){
    assertAvailable();
    if(!registrationReview||streetModule.reviewedStableShowcase!==true)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const fields=['expectedRevision','shelf','itemId','per','priceOverride'];
    if(!body||Object.getPrototypeOf(body)!==Object.prototype||Reflect.ownKeys(body).length!==fields.length||
       !fields.every(k=>{const d=Object.getOwnPropertyDescriptor(body,k);return d&&Object.hasOwn(d,'value')&&d.enumerable;})||
       fields.some(k=>!Number.isSafeInteger(body[k]))||body.expectedRevision<0||body.shelf<0||body.shelf>7||
       body.itemId<0||body.itemId>goodsCount||body.per<1||body.per>200||body.priceOverride<0||body.priceOverride>999999999)return deny('BAD_REQUEST');
    const world=read();
    if(world.revision!==body.expectedRevision)return deny('REVISION_CONFLICT');
    let actor;
    try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
    if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
       !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
    const command={kind:'edit-showcase',expectedRevision:world.revision,shopId:actor.shopId,shelf:body.shelf,
      itemId:body.itemId,per:body.per,priceOverride:body.priceOverride};
    if(world.shops.length>1){
      if(!multiShowcaseEnabled||!reviewedMultiLifecycle(world)||!isOrdinaryEventState(world.period?.eventState??null))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
      reloadCommittedAuthority(world);
      command.observedAtSeconds=registrationClock();
    }
    return commitInternal(command,{});
  }
  // One committed snapshot, no Turn, no guest access to the private quote DTO.
  function readWholesaleMarket({request,page=0}={}){
    assertAvailable();
    if(!wholesaleReview)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(!request||!Number.isSafeInteger(page)||page<0)return deny('BAD_REQUEST');
    const world=read();let owner=null;
    if(request.token!==null){
      let actor;
      try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
      if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
         !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
      owner=world.shops.find(row=>row.id===actor.shopId&&row.name===actor.ownerName&&row.status===1);
      if(!owner)return deny('OWNER_SESSION_DENIED');
    }
    const market=describeOriginalWholesaleMarket({reviewed:wholesaleReview,normalCommerce:wholesaleItems,wholesale:world.market.wholesale,owner,page,mobile:false});
    // Same reviewed actor scope and trusted clock as readOwnerCommerce.
    // No mutation or world-time advance; never use a peer's identity or quote.
    let scope;
    const single=owner&&world.shops.length===1&&world.shops[0].id===owner.id;
    if(owner&&world.shops.length>1&&multiBuyEnabled&&reviewedMultiLifecycle(world)&&isOrdinaryEventState(world.period?.eventState??null)&&registrationClock&&selectOriginalOwnerReadShop({world,ownerId:owner.id})===owner){
      try{scope={ownerId:owner.id,observedAtSeconds:originalOwnerReadNow({world,shop:owner,observedAtSeconds:registrationClock()})};}
      catch{return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');}
    }
    const offers=owner&&(single||scope)&&streetModule.reviewedStableMarketBuy===true?
      streetModule.listMarketOffers(world,scope).filter(o=>market.rows.some(r=>r.itemId===o.itemId&&r.shelf===o.shelf&&r.price===o.price&&r.stock===o.marketStock&&r.owned===o.owned)):[];
    return Object.freeze({ok:true,code:'WHOLESALE_MARKET',revision:world.revision,market,offers});
  }
  function readArmy({request}={}){
    assertAvailable();
    if(!armyReview)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const world=read();let actor;
    try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
    if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
       !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
    const shop=world.shops.find(row=>row.id===actor.shopId&&row.name===actor.ownerName&&row.status===1);
    if(!shop)return deny('OWNER_SESSION_DENIED');
    let observedAtSeconds;
    if(world.shops.length>1){
      if(!registrationClock||selectOriginalOwnerReadShop({world,ownerId:actor.shopId})!==shop)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
      try{observedAtSeconds=originalOwnerReadNow({world,shop,observedAtSeconds:registrationClock()});}
      catch{return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');}
    }
    if(!streetModule.reviewedOwnerActions?.includes(OWNER_ARMY_KIND))return projectAccountArmy({review:armyReview,world,actor,observedAtSeconds});
    const view=streetModule.readOwnerArmy({world,actor,observedAtSeconds});
    return view.ok!==true?view:{...view,...(lordEnabled?{conflict:streetModule.readOwnerRebellion({world,actor,observedAtSeconds})}:{}),submissionAvailable:isOrdinaryEventState(world.period?.eventState??null)&&(world.shops.length===1||multiOwnerActionsEnabled)};
  }
  const lordEnabled=streetModule.reviewedOwnerActions?.includes(OWNER_LORD_KIND)===true;
  const lordArmy=world=>lordEnabled?{armyFile:world.period.disk?.streetLocalFiles?.['army.cgi']??{status:'absent'}}:{};
  function readLordOffice({request}={}){
    assertAvailable();
    if(!lordEnabled)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const world=read(),actor=resolveWisActor(request,world);
    if(!actor)return deny('OWNER_SESSION_DENIED');
    const view=streetModule.readOwnerLord({world,actor});
    return view===null?deny('LORD_LEADER'):projectAccountLordOfficeHttpResult({...view,submissionAvailable:
      isOrdinaryEventState(world.period?.eventState??null)&&(world.shops.length===1||multiOwnerActionsEnabled)});
  }
  function readLord({request,guest=false}={}){
    assertAvailable();
    if(!lordReview)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const world=read();
    if(world.shops.some(s=>s.status!==1||!hasPlainGuildField(s)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(guest){
      if(!request||request.token!==null)return deny('OWNER_SESSION_DENIED');
      return projectAccountLord({review:lordReview,world,guest:true,...lordArmy(world)});
    }
    let actor;
    try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
    if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
       !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
    const shop=world.shops.find(row=>row.id===actor.shopId&&row.name===actor.ownerName&&row.status===1);
    if(!shop)return deny('OWNER_SESSION_DENIED');
    const lordView=projectAccountLord({review:lordReview,world,actor,...lordArmy(world)});
    // The office is its own page; this one only says who may enter it.
    return lordView.ok!==true||!lordEnabled?lordView:{...lordView,forms:[],officeAvailable:lordView.forms.length>0};
  }
  function readScenery({request,guest=false}={}){
    assertAvailable();
    if(!sceneryReview)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const world=read();
    if(world.shops.some(s=>s.status!==1||!hasPlainGuildField(s)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(guest?!request||request.token!==null:!resolveWisActor(request,world))return deny('OWNER_SESSION_DENIED');
    return projectAccountScenery({review:sceneryReview,world,guest,observedAtSeconds:Math.max(world.nowSeconds,registrationClock?.()??0)});
  }
  function readStreetLists({request,guest=false,filters}={}){
    assertAvailable();
    if(!streetLists)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const world=read();
    if(world.shops.some(s=>s.status!==1||!hasPlainGuildField(s)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(guest){
      if(!request||request.token!==null)return deny('OWNER_SESSION_DENIED');
      return projectAccountStreetLists({review:streetLists,world,guest:true,filters});
    }
    let actor;
    try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
    if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
       !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
    const shop=world.shops.find(row=>row.id===actor.shopId&&row.name===actor.ownerName&&row.status===1);
    if(!shop)return deny('OWNER_SESSION_DENIED');
    const view=projectAccountStreetLists({review:streetLists,world,actor,filters,peerPurchase:peerPurchaseOpen(world)});
    // Preserve the D110/F80 authenticated no-query DTO; explicit filters opt into the expanded projection.
    if(filters!==undefined||!view.ok)return view;
    const {guest:visibility,filters:selection,typeChoices,products,shops,...legacy}=view;
    const narrow=({itemChoices,shopChoices,...rows})=>rows;
    return {...legacy,products:narrow(products),shops:narrow(shops)};
  }
  function readMarketSurvey({request,guest=false,filters}={}){
    assertAvailable();
    if(!streetLists||typeof streetModule.describeMarketSurvey!=='function')return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(!filters||Object.keys(filters).sort().join(',')!=='itn,page,senditem,tp'||Object.values(filters).some(n=>!Number.isSafeInteger(n)||n<0)||filters.tp>10||filters.itn>goodsCount)return deny('BAD_REQUEST');
    const world=read();let viewerId=null;
    if(world.shops.some(s=>s.status!==1||!hasPlainGuildField(s)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(guest){if(!request||request.token!==null)return deny('OWNER_SESSION_DENIED');}
    else{
      let actor;
      try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
      if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
         !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
      const shop=world.shops.find(row=>row.id===actor.shopId&&row.name===actor.ownerName&&row.status===1);
      if(!shop)return deny('OWNER_SESSION_DENIED');viewerId=shop.id;
    }
    const survey=streetModule.describeMarketSurvey(world,{...filters,viewerId});
    return survey?{ok:true,code:'MARKET_SURVEY',revision:world.revision,guest,filters:{...filters},survey}:deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
  }
  // F97: original log t=3 reads only the already committed street rows.
  // Keep the same independent-world and authenticated actor boundary as news.
  function readNewsAwards({request,guest=false}={}){
    assertAvailable();
    if(!awardReview||typeof guest!=='boolean')return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const world=read();
    if(world.shops.some(s=>s.status!==1||!hasPlainGuildField(s)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(guest){if(!request||request.token!==null)return deny('OWNER_SESSION_DENIED');}
    else{
      let actor;
      try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
      if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
         !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
      if(!world.shops.some(row=>row.id===actor.shopId&&row.name===actor.ownerName&&row.status===1))return deny('OWNER_SESSION_DENIED');
    }
    const awards=describeOriginalNewsAwards({reviewed:awardReview,shops:world.shops,mobile:false});
    return {ok:true,code:'NEWS_AWARDS',revision:world.revision,guest,awards};
  }
  function readNewsRanking({request,guest=false,kind='ranking',page=0}={}){
    assertAvailable();
    if(!rankingReview||typeof guest!=='boolean')return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const hall=isNoodleHallKind(kind);
    if(!hall&&!['ranking','dignity','top'].includes(kind)||!Number.isSafeInteger(page)||page<0||(!hall&&kind!=='ranking'&&page!==0)||hall&&(guest||!Object.values(rankingReview.ranking.noodles).includes(kind)))return deny('BAD_REQUEST');
    const world=read();let ownerId=null;
    if(world.shops.some(s=>s.status!==1||!hasPlainGuildField(s)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(guest){if(!request||request.token!==null)return deny('OWNER_SESSION_DENIED');}
    else{
      let actor;
      try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
      if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
         !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
      if(!world.shops.some(row=>row.id===actor.shopId&&row.name===actor.ownerName&&row.status===1))return deny('OWNER_SESSION_DENIED');
      ownerId=actor.shopId;
    }
    let observedAtSeconds=world.nowSeconds;
    if(world.shops.length>1){
      // A guest has no shop of its own; the clock must then cover every shop.
      const readers=guest?world.shops:[selectOriginalOwnerReadShop({world,ownerId})];
      if(readers.includes(null)||!registrationClock)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
      try{const now=registrationClock();for(const shop of readers)observedAtSeconds=originalOwnerReadNow({world,shop,observedAtSeconds:now});}
      catch{return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');}
    }
    const ownerInfo=guest?null:describeOriginalNewsOwnerInfo({reviewed:rankingReview,shops:world.shops,ownerId,nowSeconds:observedAtSeconds,guest:false,mobile:false});
    const ranking=hall?describeNoodleHall({reviewed:rankingReview.ranking,shops:world.shops,kind,page}):kind==='dignity'?describeOriginalNewsDignity({reviewed:rankingReview,shops:world.shops}):describeOriginalNewsRanking({reviewed:rankingReview.ranking,shops:world.shops,guildNames:streetGuildNames(world),nowSeconds:observedAtSeconds,guest,mobile:false,page,homepage:kind==='top'});
    return {ok:true,code:'NEWS_RANKING',revision:world.revision,guest,kind,ranking,ownerInfo};
  }
  function readStreetNews({request,guest=false,topic=false,filters}={}){
    assertAvailable();
    if(!newsReview)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(!filters||Object.keys(filters).sort().join(',')!=='keyword,mode,page,target'||![0,1,2,3].includes(filters.mode)||!Number.isSafeInteger(filters.page)||filters.page<0||!['keyword','target'].every(k=>typeof filters[k]==='string'&&filters[k].length<=256&&!/[\x00-\x1f\x7f]/.test(filters[k]))||typeof guest!=='boolean'||typeof topic!=='boolean'||(guest&&topic))return deny('BAD_REQUEST');
    if(topic&&(filters.mode!==0||filters.page!==0||filters.keyword!==''||filters.target!==''))return deny('BAD_REQUEST');
    const world=read();let ownerId=null;
    if(world.shops.some(s=>s.status!==1||!hasPlainGuildField(s)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    if(guest){if(!request||request.token!==null)return deny('OWNER_SESSION_DENIED');}
    else{
      let actor;
      try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
      if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
         !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
      const shop=world.shops.find(row=>row.id===actor.shopId&&row.name===actor.ownerName&&row.status===1);
      if(!shop)return deny('OWNER_SESSION_DENIED');ownerId=shop.id;
    }
    let observedAtSeconds=world.nowSeconds;
    if(world.shops.length>1){
      // A guest has no shop of its own; the clock must then cover every shop.
      const readers=guest?world.shops:[selectOriginalOwnerReadShop({world,ownerId})];
      if(readers.includes(null)||!registrationClock)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
      try{const now=registrationClock();for(const shop of readers)observedAtSeconds=originalOwnerReadNow({world,shop,observedAtSeconds:now});}
      catch{return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');}
    }
    const news=describeOriginalStreetNews({reviewed:newsReview,shops:world.shops,ownerId,live:world.period.disk.live,nowSeconds:observedAtSeconds,eventState:world.period.eventState,mobile:false,topic,...filters});
    return {ok:true,code:'STREET_NEWS',revision:world.revision,news};
  }
  function readPalace({request}={}){
    assertAvailable();
    if(!palaceReview)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const world=read();let actor;
    try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
    if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
       !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
    const shop=world.shops.find(row=>row.id===actor.shopId&&row.name===actor.ownerName&&row.status===1);
    if(!shop)return deny('OWNER_SESSION_DENIED');
    if(world.shops.some(s=>s.status!==1||!hasPlainGuildField(s)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const view=projectAccountPalace({review:palaceReview,streetReview:streetLists,world,actor});
    return {...view,submissionAvailable:view.canMeet&&streetModule.reviewedOwnerActions?.includes(PALACE_COMMAND)===true&&
      (world.shops.length===1||multiOwnerActionsEnabled&&isOrdinaryEventState(world.period?.eventState??null))};
  }
  function readOwnerCommerce({request}={}){
    assertAvailable();
    if(!registrationReview)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const world=read();let actor;
    try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
    if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
       !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
    const multi=world.shops.length>1;
    // Managed multi-owner publishers also require the proven lifecycle header.
    // Otherwise D160's scoped read stays available with mutationsReviewed:false.
    if(multi&&enableReviewedMultiOwnerLifecycle&&!reviewedMultiLifecycle(world))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const s=world.shops.find(row=>row.id===actor.shopId&&row.name===actor.ownerName&&row.status===1);
    if(!s)return deny('OWNER_SESSION_DENIED');
    let observedAtSeconds;
    if(multi){
      if(!registrationClock||selectOriginalOwnerReadShop({world,ownerId:actor.shopId})!==s)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
      try{observedAtSeconds=originalOwnerReadNow({world,shop:s,observedAtSeconds:registrationClock()});}
      catch{return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');}
    }
    // Multi-store mutations are individually reviewed; form visibility alone
    // never authorizes a command or advances DTlasttime.
    const scope=multi?{ownerId:actor.shopId,observedAtSeconds}:undefined;
    // F67 candidate: derive both projections from this authenticated committed world only.
    const clock=ownerClock?describeOriginalOwnerClock({reviewed:ownerClock,world,ownerId:actor.shopId,observedAtSeconds}):null;
    const information=clock?streetModule.describeOwnerInformation?.(world,s,{observedAtSeconds:observedAtSeconds??null}):null;
    if(information&&(!information.balance?.clock||!['source','remainingSeconds','displaySeconds','label'].every(k=>information.balance.clock[k]===clock[k])||information.balance.shopId!==s.id||information.showcase?.shopId!==s.id))fail();
    // Explicit DTO, never return world, private index, credentials, disk or raw shop.
    return Object.freeze({ok:true,code:'OWNER_COMMERCE',revision:world.revision,nowSeconds:world.nowSeconds,
      shop:Object.freeze({id:s.id,shopName:s.shopname,ownerName:s.name,money:s.money,time:s.time,showcaseCount:s.showcasecount,
        showcase:Object.freeze([...s.showcase]),prices:Object.freeze([...s.price]),garbage:s.trush}),
      ...(multi?{observedAtSeconds,mutationsReviewed:false,...(ownerUseEnabled?{useMutationReviewed:multiOwnerActionsEnabled&&isOrdinaryEventState(world.period?.eventState??null)}:{}),discardMutationReviewed:multiDiscardEnabled&&isOrdinaryEventState(world.period?.eventState??null),buyMutationReviewed:multiBuyEnabled&&isOrdinaryEventState(world.period?.eventState??null),profileMutationReviewed:multiOwnerActionsEnabled&&isOrdinaryEventState(world.period?.eventState??null),sweepMutationReviewed:multiSweepEnabled&&isOrdinaryEventState(world.period?.eventState??null),showcaseMutationReviewed:multiShowcaseEnabled&&isOrdinaryEventState(world.period?.eventState??null),giftMapMutationReviewed:multiGiftEnabled&&world.shops.length<=12&&isOrdinaryEventState(world.period?.eventState??null),giftVariantsMutationReviewed:multiGiftEnabled&&streetModule.reviewedStableGiftVariants===true&&world.shops.length<=12&&isOrdinaryEventState(world.period?.eventState??null)}:{}),
      ...(ownerClock?{ownerClock:clock}:{}),
      // F's authenticated presentation projection: original GetTagImgKao/
      // GetTagImgJob keys from this same committed actor, never guessed.
      ...(Number.isSafeInteger(s.icon)&&s.icon>=1&&s.icon<=25&&(s.job===''||(streetModule.profile??STANDARD_STREET_PROFILE).jobs.includes(s.job))?
        {ownerArtwork:Object.freeze({shopId:s.id,icon:s.icon,job:s.job})}:{}),
      marketOffers:streetModule.reviewedStableMarketBuy===true?streetModule.listMarketOffers(world,scope):[],
      useOffers:(ownerUseEnabled||streetModule.reviewedStableGiftUse===true||streetModule.reviewedStableShowcaseResize===true||streetModule.reviewedStableBookWork===true||streetModule.reviewedStableCareerChange===true)?streetModule.listUseOffers(world,scope):[],
      discardOffers:streetModule.reviewedDiscard===true?streetModule.listDiscardOffers(world,scope):[],
      ...(streetModule.reviewedOwnerProfile===true?{ownerProfile:Object.freeze({comment:s.comment??'',commentLength:streetModule.ownerProfileRules.commentLength,renameCost:streetModule.ownerProfileRules.renameCost})}:{}),
      sweep:streetModule.reviewedSweep===true?streetModule.describeSweep(world,scope):null,
      ...(streetModule.fleetsAtSea?{fleetsAtSea:streetModule.fleetsAtSea(world,actor.shopId)}:{}),
      warehouse:streetModule.describeWarehouse?.(world,{ownerId:actor.shopId})??null,
      balance:information?.balance??streetModule.describeBalance?.(world,{ownerId:actor.shopId,observedAtSeconds})??null,
      showcase:information?.showcase??streetModule.describeShowcase?.(world,{ownerId:actor.shopId})??null});
  }
  function useOwnerGiftMap(input){return exchangeGiftInternal(input,false);}
  function exchangeOwnerGift(input){return exchangeGiftInternal(input,true);}
  function useOwnerItem(input){return ownerUseEnabled?useOwnItem(input):exchangeGiftInternal(input,true,true);}
  // item-s.cgi: every reviewed use that needs no other shop.
  function useOwnItem({request,body}={}){
    // Some uses name another shop, some take a text of the owner.
    const profile=streetModule.profile??STANDARD_STREET_PROFILE,extra=[...(needsTargetShop(body??{},profile)?['targetShopId']:[]),...(useMessageLimit(body??{},profile)?['message']:[]),...(needsUseChoice(body??{},profile)?['select']:[])];
    const {denied,command}=beginOwnerAction({request,body,kind:OWNER_USE_KIND,fields:['expectedRevision','itemId','useId','requestedCount',...extra],
      valid:b=>isOwnerUseCommand({kind:OWNER_USE_KIND,shopId:100,draw:0,...b},profile)});
    if(denied)return denied;
    const result=commitInternal({...command,itemId:body.itemId,useId:body.useId,requestedCount:body.requestedCount,...Object.fromEntries(extra.map(k=>[k,body[k]])),draw:randomInt(2**40)},{});
    // The page shows the receipt of the use itself.
    if(result.ok)return Object.freeze({...result,details:result.details.use});
    const refusal=result.code==='SOURCE_BOUNDARY_REJECTED'?useRefusalCode(result.details?.reason):null;
    return refusal?deny(refusal):result;
  }
  function exchangeGiftInternal({request,body}={},variants=false,allReviewed=false){
    assertAvailable();
    if(!registrationReview||(allReviewed?(streetModule.reviewedStableShowcaseResize!==true&&streetModule.reviewedStableBookWork!==true&&streetModule.reviewedStableCareerChange!==true):(streetModule.reviewedStableGiftUse!==true||(variants&&streetModule.reviewedStableGiftVariants!==true))))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const fields=['expectedRevision','itemId','useId','requestedCount'];
    if(!body||Object.getPrototypeOf(body)!==Object.prototype||Reflect.ownKeys(body).length!==fields.length||
       !fields.every(k=>{const d=Object.getOwnPropertyDescriptor(body,k);return d&&Object.hasOwn(d,'value')&&d.enumerable;})||
       !Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0||!Number.isSafeInteger(body.itemId)||(!allReviewed&&body.itemId!==79)||!Number.isSafeInteger(body.useId)||body.useId<0||(!allReviewed&&body.useId>(variants?4:0))||
       !Number.isSafeInteger(body.requestedCount)||body.requestedCount<1)return deny('BAD_REQUEST');
    const world=read();
    if(world.revision!==body.expectedRevision)return deny('REVISION_CONFLICT');
    let actor;
    try{actor=passwordChange.sessions.resolveAuthenticatedActor({request,world});}catch{return deny('OWNER_SESSION_DENIED');}
    if(actor.revision!==world.revision||actor.worldId!==world.worldId||actor.streetId!==world.streetId||actor.shopId<100||
       !ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_SESSION_DENIED');
    const command={kind:'use-item',expectedRevision:world.revision,shopId:actor.shopId,itemId:body.itemId,useId:body.useId,requestedCount:body.requestedCount};
    if(allReviewed&&!isStableOwnerUseCommand(command,streetModule))return deny('BAD_REQUEST');
    if(world.shops.length>1){
      if(!multiGiftEnabled||world.shops.length>MAX_STREET_SHOPS||!reviewedMultiLifecycle(world)||!isOrdinaryEventState(world.period?.eventState??null)||command.itemId!==79||
        (command.useId!==0&&(!variants||streetModule.reviewedStableGiftVariants!==true||command.useId>4)))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
      reloadCommittedAuthority(world);
      command.observedAtSeconds=registrationClock();
      if(!isReviewedMultiGiftCommand(command,streetModule))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    }
    return commitInternal(command,{});
  }
  // A one-use synchronous ticket exists only inside the session authority's
  // post-KDF, revision-checked callback. No request body can construct it.
  function publishAuthenticatedLogin(ticket){
    assertAvailable();
    if(!loginReview||!isVerifiedOwnerLoginTicket(ticket))return deny('OWNER_LOGIN_DENIED');
    const current=read();
    if(encodeMemorySnapshot(current)!==encodeMemorySnapshot(ticket.world))return deny('REVISION_CONFLICT');
    if(current.shops.length>1){
      if(!reviewedMultiLifecycle(current))return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
      reloadCommittedAuthority(current);
    }
    const actor=ticket.binding;
    if(!ownerCredentials.some(r=>r.binding.shopId===actor.shopId&&r.binding.ownerName===actor.ownerName))return deny('OWNER_LOGIN_DENIED');
    let planned;
    try{planned=planPrivateOwnerLogin({reviewed:loginReview,world:current,ownerDirectory,actor,client:ownerLogin.readClientContext(ticket.request)});}
    catch{return deny('OWNER_LOGIN_DENIED');}
    if(!planned.ok)return planned;
    const command={kind:'owner-login',expectedRevision:current.revision,shopId:actor.shopId};
    if(loginRenewsActivity){
      // Without a usable clock the owner still gets in, only unrenewed.
      let now;try{now=current.shops.length>1?registrationClock():current.nowSeconds;}catch{now=undefined;}
      if(canRenewLogin({world:current,shopId:actor.shopId,observedAtSeconds:now}))command.observedAtSeconds=now;
    }
    return commitInternal(command,{directory:planned.ownerDirectory});
  }
  function authorizedPlatformIntent(context,input){
    try{
      if(!platform)return null;
      const intent=validatePlatformRegistrationIntent(input),world=read();
      if(intent.worldId!==world.worldId||intent.ruleModuleId!==streetModule.id||
         intent.operatingStreetId!==platform.operatingStreetId||intent.settingsVersionId!==platform.settingsVersionId||
         platform.authorizeIntent({context,intent})!==true)return null;
      return intent;
    }catch(error){
      if(error instanceof AccountPublicationUncertainError||error instanceof AccountRecoveryRequiredError)throw error;
      return null;
    }
  }
  function findPlatformRecord(intent,snapshot){
    const records=snapshot.ownerCredentials.filter(r=>r.platformBinding&&
      (r.platformBinding.operationId===intent.operationId||r.platformBinding.accountId===intent.accountId));
    if(records.length===0)return null;
    if(records.length!==1||!samePlatformRegistrationIntent(records[0].platformBinding,intent))
      throw Object.assign(new Error('Platform registration conflict'),{code:'PLATFORM_REGISTRATION_CONFLICT'});
    return records[0];
  }
  function inspectPlatformRegistration({context,intent:input}={}){
    assertAvailable();
    const intent=authorizedPlatformIntent(context,input);
    if(!intent)throw Object.assign(new Error('Platform registration denied'),{code:'PLATFORM_REGISTRATION_DENIED'});
    const record=findPlatformRecord(intent,reloadCommittedAuthority(read()));
    return record?platformRegistrationReceipt(record):null;
  }
  async function registerPlatformOwner({context,intent:input,request,body}={}){
    assertAvailable();
    const intent=authorizedPlatformIntent(context,input);
    if(!intent)return deny('PLATFORM_REGISTRATION_DENIED');
    let existing;
    try{existing=findPlatformRecord(intent,reloadCommittedAuthority(read()));}
    catch(error){if(error.code==='PLATFORM_REGISTRATION_CONFLICT')return deny(error.code);throw error;}
    if(existing){
      if(!samePlatformRegistrationSubmission(existing.platformBinding,body))return deny('PLATFORM_REGISTRATION_CONFLICT');
      return Object.freeze({ok:true,code:'PLATFORM_REGISTRATION_ALREADY_COMMITTED',receipt:platformRegistrationReceipt(existing)});
    }
    const result=await registerOwnerInternal({request,body},{context,intent});
    if(!result.ok)return deny(result.code);
    // Exact same authenticated generation, no subsequent name lookup or
    // second write. If reload is uncertain, E must recover the intent.
    const committed=findPlatformRecord(intent,reloadCommittedAuthority(read()));
    if(!committed)throw new AccountRecoveryRequiredError();
    return Object.freeze({ok:true,code:'COMMITTED',receipt:platformRegistrationReceipt(committed)});
  }
  async function registerOwner(args={}){
    assertAvailable();
    if(platform!==null)return deny('PLATFORM_REGISTRATION_REQUIRED');
    return registerOwnerInternal(args,null);
  }
  async function registerOwnerInternal({request,body}={},managed){
    assertAvailable();
    if(!registrationReview)return deny('ACCOUNT_TRANSITION_NOT_REVIEWED');
    const before=readCommittedSnapshot();
    if(body?.expectedRevision!==before.world.revision)return deny('REVISION_CONFLICT');
    let sourceIp,sourceIpToken,planned;
    try{
      sourceIp=ownerLogin.readClientContext(request).ip;
      sourceIpToken=checkpointStore.accountAddressToken({worldId:before.world.worldId,streetId:before.world.streetId,ip:sourceIp});
      const observedAtSeconds=registrationClock===null?undefined:registrationClock();
      if(registrationClock!==null&&(!Number.isSafeInteger(observedAtSeconds)||observedAtSeconds<before.world.nowSeconds))return deny('REGISTRATION_REJECTED');
      planned=planPrivateOwnerRegistration({reviewed:registrationReview,world:before.world,ownerCredentials:before.ownerCredentials,ownerDirectory,body,sourceIp,sourceIpToken,observedAtSeconds,
        readReviewedLifecycleHeader:world=>streetModule.readReviewedLifecycleHeader(world)});
    }catch{return deny('REGISTRATION_REJECTED');}
    if(!planned.ok)return deny(planned.code);
    const later=before.world.shops.length>0;
    if(later){
      if(!reviewedMultiLifecycle(before.world))return deny('REGISTRATION_CAPACITY_NOT_REVIEWED');
      reloadCommittedAuthority(before.world);
    }
    const command=planned.command, binding={worldId:before.world.worldId,streetId:before.world.streetId,shopId:command.shopId,ownerName:command.ownerName};
    let record;
    try{
      const platformBinding=managed?createPlatformRegistrationBinding({intent:managed.intent,credentialBinding:binding,body,
        generation:generation+1,revision:before.world.revision+1}):null;
      record=await createOwnerCredentialRecord({newSource:registration.newSource,binding,password:body.password,platformBinding});
    }
    catch{return deny('REGISTRATION_REJECTED');}
    const current=readCommittedSnapshot();
    if(encodeMemorySnapshot(current.world)!==encodeMemorySnapshot(before.world)||JSON.stringify(current.ownerCredentials)!==JSON.stringify(before.ownerCredentials))return deny('REVISION_CONFLICT');
    if(managed&&!authorizedPlatformIntent(managed.context,managed.intent))return deny('PLATFORM_REGISTRATION_DENIED');
    if(managed||later)reloadCommittedAuthority(current.world);
    return commitInternal(command,{records:[...current.ownerCredentials,record]});
  }
  return Object.freeze({goodsCount,read,readCommittedSnapshot,readCommittedOwnerDirectory,...(loginReview?{readCommittedPostalDirectoryScope}:{}),status,...(settlementReview?{readMenu}:{}),commit,...(requestEnabled?{mutateOwnerRequestBoard}:{}),...(wisEnabled?{readOwnerWisForm,sendOwnerWis,consumeOwnerWis}:{}),...(wholesaleReview?{readWholesaleMarket}:{}),mustChangeOwnerPassword,...(platform?{resetOwnerPassword,restrictShop,readStreetMembers,readShopGlance,isPlatformShopClosed,inspectPlatformRegistration,registerPlatformOwner}:{}),...(scheduleReview?{readCommittedSchedule}:{}),...(localFileScopeEnabled?{readCommittedStreetFileScope}:{}),...(houseReview?{readSharedHouse}:{}),...(sourceTurnReview&&!authorizeTimeLease?{refreshMainSourceTime}:{}),...(authorizeTimeLease?{submitPlatformSourceTime}:{}),...(passwordChange?{changePassword}:{}),...(loginReview?{publishAuthenticatedLogin}:{}),...(streetLists?{readStreetLists}:{}),...(streetLists&&typeof streetModule.describeMarketSurvey==='function'?{readMarketSurvey}:{}),...(palaceReview?{readPalace}:{}),...(lordReview?{readLord}:{}),...(sceneryReview?{readScenery}:{}),...(armyReview?{readArmy}:{}),...(newsReview?{readStreetNews}:{}),...(awardReview?{readNewsAwards}:{}),...(rankingReview?{readNewsRanking}:{}),...(commonPort?{readMail,submitMail,readBoard,submitBoard,readArena,submitArena,readGuild,readGuildMarks,submitGuild,readShopNames}:{}),...(registrationReview?{registerOwner,readOwnerCommerce,...(streetModule.reviewedDiscard===true?{discardOwnerItem}:{}),...(streetModule.reviewedSweep===true?{sweepOwnerShop}:{}),...(streetModule.reviewedOwnerProfile===true?{editOwnerProfile}:{}),...(streetModule.reviewedOwnerActions?.includes(PALACE_COMMAND)?{completeOwnerPalace}:{}),...(streetModule.reviewedOwnerActions?.includes(OWNER_PEER_BUY_KIND)?{readPeerOffer,buyFromPeer}:{}),...(streetModule.reviewedOwnerActions?.includes(OWNER_REQUEST_KIND)?{submitOwnerHouse,readOwnerHouse,readChurchCouples,submitOwnerDwarf,readOwnerDwarf,changeOwnerArmy,submitOwnerRequest,readRequestBoard}:{}),...(streetModule.reviewedOwnerActions?.includes(OWNER_DOCK_KIND)?{readDock,readTradeHouse,changeOwnerDock}:{}),...(lordEnabled?{changeOwnerRebellion,submitOwnerLord,readLordOffice}:{}),...(streetModule.reviewedStableMarketBuy===true?{buyOwnerMarket}:{}),...(streetModule.reviewedStableShowcase===true?{editOwnerShowcase}:{}),...(streetModule.reviewedStableGiftUse===true?{useOwnerGiftMap}:{}),...(streetModule.reviewedStableGiftVariants===true?{exchangeOwnerGift}:{}),...((ownerUseEnabled||streetModule.reviewedStableShowcaseResize===true||streetModule.reviewedStableBookWork===true||streetModule.reviewedStableCareerChange===true)?{useOwnerItem}:{})}:{})});
}
