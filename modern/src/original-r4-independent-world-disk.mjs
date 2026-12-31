import {MAX_SOURCE_DISK_BYTES,MAX_SOURCE_FILE_BYTES} from './world-size-limits.mjs';
import {STANDARD_STREET_PROFILE,streetSourcePins} from './platform/street-rule-profiles.mjs';
import {MAX_SOURCE_TURN_SLICES} from './r4-source-time-duration.mjs';
import {isReviewedMultiSweepCommand} from './original-r4-sweep.mjs';
import {isOwnerActionKind,isOwnerActionCommand,isReviewedMultiOwnerActionCommand,ownerActionSource,projectOwnerActionLogRows,projectOwnerActionTown,projectOwnerActionFiles,ownerActionRenewsLog,ownerActionChangesMarket,ownerActionKeepsPeer,ownerActionStampsActor,ownerActionCloses,ownerActionRemaining,ownerActionKeepsPeriod,ownerActionTaxRate} from './original-r4-owner-actions.mjs';
import {OWNER_REQUEST_KIND} from './original-r4-owner-requests.mjs';
import {OWNER_PROFILE_KIND} from './original-r4-owner-profile.mjs';
import {isReviewedMultiMarketBuyCommand} from './market-buy-core.mjs';
/** Reviewed independent local world file projection.
 * B43 publishes a complete immutable file generation, not four live renames.
 * No original account/session, dragon or guild membership is manufactured.
 */
import {createHash} from 'node:crypto';
import {validateStreetLocalFileState,isReviewedRequestPublicationCommand,latestStreetLocalFileTime} from './r4-reviewed-request-publication.mjs';
import {isShopFileName,isStreetFileName,keepsStreetFiles,openingStreetFiles,writeStreetFiles} from './street-local-files.mjs';
import {validateWisSubdata} from './r4-reviewed-wis-subdata.mjs';
import {isReviewedMultiDiscardCommand} from './original-r4-discard.mjs';
import {registrationCommandClock} from './original-r4-account-registration-command.mjs';
import {isRenewingLogin} from './original-r4-owner-login.mjs';
import {passwordChangeCommandClock} from './original-r4-account-password-command.mjs';
import {isReviewedMultiGiftCommand,isStableGiftUseCommand} from './original-r4-stable-gift-use.mjs';
import {isStableShowcaseResizeUseCommand,projectStableShowcaseResizeLogRows} from './original-r4-stable-showcase-resize-use.mjs';
import {isStableCareerUseCommand,projectStableCareerLogRows} from './original-r4-stable-career-use.mjs';
import {isStableBookWorkUseCommand,projectStableBookWorkLogRows} from './original-r4-stable-book-work-use.mjs';
import {reviewPeriodPlay,serializePeriodPlay,parsePeriodPlay} from './original-r4-period-play-file.mjs';
import {reviewR4LifecycleHeader,projectR4LifecycleHeader} from './original-r4-lifecycle-header.mjs';
import {reviewTownFiles} from './original-r4-town-files.mjs';
import {reviewBackupDisk} from './original-r4-backup-disk.mjs';
import {reviewPeriodLog,projectCrossPeriodLogRows,projectStreetTurnLogRows,projectReviewedEventLogRows} from './original-r4-period-log-disk.mjs';
import {projectOriginalSoloSort} from './original-period-solo-sort.mjs';
import {reviewOriginalCommerceLocale} from './original-r4-commerce-locale.mjs';
import {reviewOriginalWholesaleBuyLog,projectOriginalWholesaleBuyLog} from './original-r4-buy-log.mjs';
import {isReviewedMultiShowcaseCommand,reviewOriginalShowcaseLog,projectOriginalShowcaseLog} from './original-r4-showcase-log.mjs';
import {projectReviewedWholesaleVoucherLogRows} from './original-r4-wholesale-voucher.mjs';
import {reviewR4CloseShopArchiveSource,projectR4CloseShopArchiveGeneration} from './original-r4-close-shop-archive-file.mjs';
import {EMPTY_GUILD_FILE as guild,validateStreetGuildFiles,commandGuildFiles,isGuildCode} from './original-r4-street-guild.mjs';
export const R4_INDEPENDENT_DISK='r4-independent-source-disk.v1';
export const R4_SETTLED_STATE='source-reviewed-independent-settlement.v1';
const CANDIDATE='source-cross-period-candidate-not-committed';
const fail=s=>{throw new RangeError('R4 independent disk: '+s)};
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===k.split(',').sort().join(',');
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const backups=['log0.cgi','log1.cgi','log2.cgi','guildbal.cgi','play.cgi'];
// CloseShop appends the closed shop to log/delete.cgi, which rotates once to
// log/delete-old.cgi. Both exist only after a source closure and are never
// part of period.cgi's backup set.
const liveNames=[...backups,'guild.cgi','lasttime.cgi'],archives=['log/delete.cgi','log/delete-old.cgi'];
export const hasClosedShopArchive=disk=>Object.hasOwn(disk?.live??{},archives[0]);
function liveFileNames(live){
  const present=archives.filter(n=>Object.hasOwn(live??{},n));
  if(present.length===1&&present[0]!==archives[0])fail('closed shop archive rotation');
  return [...liveNames,...present];
}
// The archive has its own source bound (30000 bytes plus one command, twice).
const ARCHIVE_CAPACITY=150000;
export function withinIndependentDiskCapacity(disk){
  const archive=archives.reduce((n,name)=>n+Buffer.byteLength(JSON.stringify(disk.live?.[name]??'')),0);
  return archive<=ARCHIVE_CAPACITY&&Buffer.byteLength(JSON.stringify(disk))-archive<=MAX_SOURCE_DISK_BYTES;
}
// Explicit, absence-only coverage for freshly created isolated source worlds.
// A legacy disk without this record remains unknown, never inferred empty.
export function validateFreshStreetFileAbsence(files){
  if(!exact(files,'bride.cgi,request.cgi')||!Object.values(files).every(f=>exact(f,'status')&&f.status==='absent'))fail('fresh local file absence envelope');
  return files;
}
function freshStreetFileAbsence(){return {'bride.cgi':{status:'absent'},'request.cgi':{status:'absent'}};}
function reviewFreshStreetFiles(sources,local){
  // Admin init creates no bride/request file in a NEW namespace; it does
  // not delete either file from an already existing original street.
  for(const [s,pin] of [[sources.adminSource,'2164b7e5abfea7a466235a8deba1543c2cc41515'],[sources.configSource,'87e4fd4eefba063d982e3b79aa7cfa6565e1a1e0'],[local?.bride,'18aa0de78bd75eb3c34c2b83139db457af045624'],[local?.request,'29de51b7b519fcfcfbd0810a3c180e7357374d34'],[local?.brideEdit,'faed450880743d798c878377fc99ba8755b93fde'],[local?.requestSubmit,'e2fb94dd67755b274d1706de6e2f28087dc121cb']])
    if(sha1(s)!==pin)fail('fresh local file source drift');
}
export function independentCandidateWorld(world){
  const {disk,...period}=world.period;
  return {...world,period:{...period,state:period.state===R4_SETTLED_STATE?CANDIDATE:period.state}};
}
function sha1(s){return typeof s==='string'?createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex'):null}
// Same reviewed locale row for the formal first-store path and the isolated
// later-store candidate. Timestamp is request NOW_TIME, not DTlasttime.
export function projectRegistrationAnnouncement({observedAtSeconds,shopName,profile=STANDARD_STREET_PROFILE}){
  if(!safe(observedAtSeconds)||typeof shopName!=='string'||!shopName||/[\t\r\n\0]/.test(shopName))fail('source registration announcement');
  return [observedAtSeconds,1,0,shopName+profile.openingNews].join('\t')+'\n';
}
// D112: the deterministic file-generation projection is shared by the
// existing publisher and a future distinct request-clock transition.
// This does not authorize a command, change the persisted schema or do IO.
// Frozen new.cgi, item-t.cgi and buy-s.cgi renew logs BEFORE DataWrite; other reviewed paths retain
// their existing order. Source file mtimes use the observed write instant,
// except lasttime.cgi which write.cgi explicitly touches to DTlasttime.
export function projectIndependentSourceFileWrite({old,play,observedAtSeconds,lasttimeSeconds,crossings,logRows,commandKind,guildFiles=null}){
  if(!safe(observedAtSeconds)||!safe(lasttimeSeconds)||lasttimeSeconds>observedAtSeconds||
     !safe(crossings)||crossings>=MAX_SOURCE_TURN_SLICES||typeof play!=='string'||!Array.isArray(logRows)||
     (commandKind==='register-owner'&&crossings!==0))fail('source file write clock or operation');
  const now=observedAtSeconds;
  const checkedFiles=(files,names)=>{
    if(!exact(files,names.join(',')))fail('source file write prior file set');
    for(const f of Object.values(files))if(!exact(f,'bytes,mtime')||typeof f.bytes!=='string'||
      !safe(f.mtime)||f.mtime>now||Buffer.byteLength(f.bytes)>MAX_SOURCE_FILE_BYTES)fail('source file write prior file clock or bytes');
  };
  const localFiles=Object.hasOwn(old??{},'streetLocalFiles');
  if(localFiles&&latestStreetLocalFileTime(validateStreetLocalFileState(old.streetLocalFiles,'board'))>now)fail('local file clock regression');
  if(!exact(old,'source,live,backup,generations'+(Object.hasOwn(old??{},'subdata')?',subdata':'')+(localFiles?',streetLocalFiles':''))||old.source!==R4_INDEPENDENT_DISK||
    !Array.isArray(old.generations)||old.generations.length!==3)fail('source file write prior generation');
  checkedFiles(old.live,liveFileNames(old.live));
  checkedFiles(old.backup,backups);
  for(const files of old.generations)if(files!==null)checkedFiles(files,backups);
  if(old.live['lasttime.cgi'].mtime>lasttimeSeconds)fail('source file write clock regression');
  const entry=(bytes,mtime)=>({bytes,mtime});
  const live={...old.live};
  const captureCopy=(files,missingRotatedLog0=false)=>Object.fromEntries(backups.map(n=>{
    if(!Object.hasOwn(files,n)){
      if(missingRotatedLog0&&n==='log0.cgi')return [n,entry('',now)];
      fail('source file write missing copy input');
    }
    return [n,entry(files[n].bytes,now)];
  }));
  // period.cgi copies the prior LIVE files, not the new settled play. A Turn
  // with several settlements rotates once per settlement; live stays unwritten
  // until the end, so every one of those generations is the same copy.
  const generations=crossings?[...Array.from({length:crossings},()=>captureCopy(old.live)),...old.generations].slice(0,3):old.generations;
  const rotates=logRows.length>0&&old.live['log1.cgi'].mtime<now-129600;
  function rotateLiveLogs(){
    live['log2.cgi']=old.live['log1.cgi'];
    live['log1.cgi']=old.live['log0.cgi'];
    delete live['log0.cgi']; // original rename removes live log0 until commit
  }
  // Clocked multi-showcase follows frozen sc-s.cgi RenewLog before DataWrite.
  // Keep the prior single-owner disk projection for historical replay.
  const renewBeforeWrite=commandKind==='register-owner'||commandKind==='discard-item'||ownerActionRenewsLog(commandKind)||commandKind==='market-buy'||commandKind==='multi-edit-showcase';
  if(renewBeforeWrite&&rotates)rotateLiveLogs();
  // Source DataFilesBackup reads live paths (not staged log0/play).
  // In registration+rotation, log0 has been moved, so source writes an
  // empty backup log0. Never substitute the staged announcement.
  const copy=old.backup['play.cgi'].mtime<now-3600;
  const backup=copy?captureCopy(live,renewBeforeWrite&&rotates):old.backup;
  if(guildFiles){
    // Every Turn writes the money rows; only a refresh writes the list.
    if(guildFiles.definitions!==null)live['guild.cgi']=entry(guildFiles.definitions,now);
    live['guildbal.cgi']=entry(guildFiles.ledger,now);
  }else if(crossings){
    if(old.live['guild.cgi'].bytes!==guild||old.live['guildbal.cgi'].bytes!=='')fail('settlement without its guild files');
    live['guild.cgi']=entry(guild,now);live['guildbal.cgi']=entry('',now);
  }
  live['play.cgi']=entry(play,now);live['lasttime.cgi']=entry('',lasttimeSeconds);
  if(logRows.length){
    if(rotates){
      if(!renewBeforeWrite)rotateLiveLogs();
      live['log0.cgi']=entry(logRows.join(''),now);
    }else live['log0.cgi']=entry(logRows.join('')+old.live['log0.cgi'].bytes,now);
  }
  // Preserve the canonical key order of the existing live envelope, even
  // when the source temporarily removed log0 before committing the stage.
  const orderedLive=Object.fromEntries(Object.keys(old.live).map(n=>[n,live[n]]));
  return {source:R4_INDEPENDENT_DISK,live:orderedLive,backup,generations,...(Object.hasOwn(old,'subdata')?{subdata:old.subdata}:{}),...(localFiles?{streetLocalFiles:old.streetLocalFiles}:{})};
}

export function createIndependentDiskProjection({sources,sort,street,verifyCommittedMultiWorld=null,enableReviewedWisSubdata=false,localFileSources=null,enableReviewedRequestPublication=false,enableReviewedRequestCompletion=false}){
  if(sha1(sources.newSource)!=='9f0a590a6f1d4e93d2534056a0dc96c4d5c80ba7')fail('frozen new.cgi required');
  const stableAccount=street.reviewedAccountRegistration===true;
  const localFiles=localFileSources!==null;
  const requestBoard=street.reviewedOwnerActions?.includes(OWNER_REQUEST_KIND)===true;
  if(requestBoard&&(!localFiles||enableReviewedRequestPublication))fail('one request board writer with fresh local files required');
  const validateLocalFiles=files=>requestBoard?validateStreetLocalFileState(files,'board'):enableReviewedRequestPublication?validateStreetLocalFileState(files,enableReviewedRequestCompletion):validateFreshStreetFileAbsence(files);
  if(localFiles){if(!stableAccount)fail('fresh local files require reviewed account world');reviewFreshStreetFiles(sources,localFileSources);}
  if(enableReviewedRequestPublication&&!localFiles)fail('request publication requires fresh local file coverage');
  if(enableReviewedRequestCompletion&&!enableReviewedRequestPublication)fail('request completion requires publication');
  const lifecycle=stableAccount?reviewR4LifecycleHeader({read:sources.readSource,write:sources.writeSource,register:sources.newSource,membership:sources.membershipSource}):null;
  const profile=street.profile??STANDARD_STREET_PROFILE;
  const codec={itemCount:profile.itemCount,reviewed:reviewPeriodPlay({writeSource:sources.writeSource,incFuncSource:sources.readSource,detailSource:sources.detailSource,configSource:sources.configSource},{crossPeriod:true,ordinaryMultiShelf:true,stableSingleSource:stableAccount,signedCash:true}),
    townReview:reviewTownFiles({custom:sources.customSource,read:sources.readSource,write:sources.writeSource})};
  reviewBackupDisk({period:sources.periodSource,write:sources.writeSource,config:sources.configSource});
  const multiCodec=stableAccount?{...codec,reviewed:reviewPeriodPlay({writeSource:sources.writeSource,incFuncSource:sources.readSource,detailSource:sources.detailSource,configSource:sources.configSource},{crossPeriod:true,ordinaryMultiShelf:true,stableMultiSource:true,signedCash:true})}:null;
  const worldCodec=world=>world.shops.length>1&&multiCodec?multiCodec:codec;
  const closeArchive=stableAccount&&sources.errorSource!==undefined?reviewR4CloseShopArchiveSource(sources):null;
  const log=reviewPeriodLog({log:sources.logSource,period:sources.periodSource,dsl:sources.itemDsl,config:sources.configSource},{stableSingleSource:stableAccount,profile});
  // Source log activation follows the existing staged market-commerce
  // capability. Legacy adapter logs stay unchanged in the default mode.
  const reviewedLocale=street.marketBuy?.reviewedVoucher||stableAccount?reviewOriginalCommerceLocale(sources):null;
  // Frozen new.cgi emits PushLog after FUNCNEW unless NOLOG is set.
  // The exact reviewed Standard Street DSL only comments out that option.
  if(reviewedLocale&&(sha1(sources.itemDsl)!==streetSourcePins({itemDsl:'7a18185e98b32aee82ca1ce30d6f3c395157dbcb'},profile).itemDsl||
    !sources.newSource.includes('PushLog(1,0,l("%1が新装開店しました。",$Q{sname})) if !$DEFINE_FUNCNEW || !$DEFINE_FUNCNEW_NOLOG;')))
    fail('frozen new-shop announcement source');
  const buyLog=reviewedLocale&&street.marketBuy?.reviewedVoucher?reviewOriginalWholesaleBuyLog({...sources,catalog:street.catalog,reviewedLocale},{stableSingleSource:stableAccount,profile}):null;
  const showcaseLog=reviewedLocale&&street.marketBuy?.reviewedVoucher?reviewOriginalShowcaseLog({...sources,catalog:street.catalog,reviewedLocale},{stableSingleSource:stableAccount,profile}):null;
  const initialHeader={nextid:100,blockip:'',town:{},taxRate:0};
  function sourceHeader(world){
    const p=parsePeriodPlay({...worldCodec(world),bytes:world.period.disk.live['play.cgi'].bytes});
    if(p.nextid<100||p.blockip!==''&&!/^ip-[a-f0-9]{64}$/.test(p.blockip))fail('stable account source header');
    // DTtown has no other home than this wire. The palace task is its only
    // reviewed key on an independent street.
    if(Object.entries(p.town).some(([k,v])=>k!=='evt'||!/^\d$/.test(v)||Number(v)>=street.profile.palaceTaskCount))fail('unreviewed shared town data');
    // DTTaxrate has no other home either; only a lord or a rebellion sets it.
    if(!safe(p.taxRate)||p.taxRate>40)fail('committed play tax rate');
    return {lasttime:p.lasttime,nextid:p.nextid,blockip:p.blockip,town:p.town,taxRate:p.taxRate};
  }
  function wire(world,header=null){
    if(!world.market||world.period.eventState===null)fail('known source market and events required');
    const h=stableAccount?(header??sourceHeader(world)):initialHeader;
    return serializePeriodPlay({...worldCodec(world),world:{lasttime:world.nowSeconds,people:world.period.dtPeople,nextid:h.nextid,blockip:h.blockip,taxRate:h.taxRate,
      state:world.period.town,town:h.town,events:world.period.eventState,wholesale:world.market.wholesale,wholesaleCsv:world.market.originalWholesaleCsv,shops:world.shops}});
  }
  const entry=(bytes,mtime)=>({bytes,mtime});
  const capture=live=>Object.fromEntries(backups.map(n=>[n,live[n]]));
  function validateFiles(files,names,now){
    if(!exact(files,names.join(',')))fail('exact independent file set');
    for(const f of Object.values(files))if(!exact(f,'bytes,mtime')||typeof f.bytes!=='string'||!safe(f.mtime)||f.mtime>now||Buffer.byteLength(f.bytes)>MAX_SOURCE_FILE_BYTES)fail('bounded source file');
  }
  // A later registration projection is not an authenticated committed
  // snapshot. Only finalize may validate its newly derived file generation
  // at request NOW_TIME; the exported committed validator remains strict
  // until exact history/CAS/checkpoint lineage is connected.
  function validateDisk(world,registrationProjection=null){
    const d=world.period.disk;
    if(registrationProjection!==null&&(!stableAccount||world.shops.length<2||
       registrationProjection.disk!==d||registrationProjection.observedAtSeconds<world.nowSeconds))
      fail('registration projection provenance');
    if(registrationProjection===null&&world.shops.length>1)fail('committed multi-shop disk lineage not reviewed');
    const fileClock=registrationProjection?.observedAtSeconds??world.nowSeconds;
    const readCodec=registrationProjection===null?codec:multiCodec;
    if(world.revision===0&&world.market===null){if(d!==undefined)fail('fresh world has no disk');return true;}
    if(!exact(d,'source,live,backup,generations'+(enableReviewedWisSubdata&&Object.hasOwn(d??{},'subdata')?',subdata':'')+(localFiles?',streetLocalFiles':''))||d.source!==R4_INDEPENDENT_DISK||!Array.isArray(d.generations)||d.generations.length!==3)fail('independent disk envelope required');
    if(localFiles&&latestStreetLocalFileTime(validateLocalFiles(d.streetLocalFiles))>fileClock)fail('request file clock');
    validateFiles(d.live,liveFileNames(d.live),fileClock);
    if(enableReviewedWisSubdata)validateWisSubdata(d,world.shops,world.streetId);
    if(!keepsStreetFiles(world.streetId)&&(Object.keys(d.streetLocalFiles??{}).some(isStreetFileName)||Object.keys(d.subdata??{}).some(isShopFileName)))fail('files of another street');
    if(d.live['play.cgi'].bytes!==wire(world)||d.live['lasttime.cgi'].mtime!==world.nowSeconds||d.live['lasttime.cgi'].bytes!=='')fail('live source bytes differ from world');
    if(stableAccount){
      validateStreetGuildFiles({definitions:d.live['guild.cgi'].bytes,ledger:d.live['guildbal.cgi'].bytes});
      if(world.shops.some(s=>s.guild&&!isGuildCode(s.guild)))fail('guild membership');
    }else if(d.live['guildbal.cgi'].bytes!==''||d.live['guild.cgi'].bytes!==guild)fail('live source bytes differ from world');
    parsePeriodPlay({...readCodec,bytes:d.live['play.cgi'].bytes});
    for(const f of [d.backup,...d.generations])if(f!==null){validateFiles(f,backups,fileClock);parsePeriodPlay({...(multiCodec??codec),bytes:f['play.cgi'].bytes});}
    if(!withinIndependentDiskCapacity(d))fail('independent source file history capacity');
    return true;
  }
  function validate(world){return validateDisk(world);}
  function finalize({before,command,applied,logRows=[],closures=[],streetTurn=false,guildFiles=null,lord=null,streetFiles=null}){
    const multiDiscard=before.shops.length>1&&stableAccount&&street.reviewedDiscard===true&&isReviewedMultiDiscardCommand(command);
    const multiBuy=before.shops.length>1&&stableAccount&&street.marketBuy?.reviewedMultiMarketBuy===true&&isReviewedMultiMarketBuyCommand(command);
    const multiSweep=before.shops.length>1&&stableAccount&&street.reviewedSweep===true&&isReviewedMultiSweepCommand(command);
    const multiShowcase=before.shops.length>1&&stableAccount&&street.reviewedStableShowcase===true&&isReviewedMultiShowcaseCommand(command);
    const multiGift=before.shops.length>1&&stableAccount&&isReviewedMultiGiftCommand(command,street);
    const ownerAction=stableAccount&&isOwnerActionCommand(command,street);
    const multiOwnerAction=before.shops.length>1&&ownerAction&&isReviewedMultiOwnerActionCommand(command,street);
    const multiTrade=multiDiscard||multiBuy||multiSweep||multiShowcase||multiGift||multiOwnerAction;
    if(before.shops.length>1&&(command.kind!=='register-owner'&&
       !(stableAccount&&street.reviewedOwnerLogin===true&&command.kind==='owner-login')&&
       !(stableAccount&&street.reviewedAccountPasswordChange===true&&command.kind==='change-owner-password')&&!multiTrade&&!(stableAccount&&streetTurn===true)))fail('multi-shop ordinary disk command not reviewed');
    // Frozen main.cgi does not DataWrite on normal password login. Only the
    // private authenticated index changes; no play/backup/log file rewrite.
    // A renewing login is saved like the password change: only lastlogin moves.
    const renews=stableAccount&&isRenewingLogin(command);
    if(renews&&street.reviewedOwnerLogin!==true)fail('source login');
    if(command.kind==='owner-login'&&!renews){
      if(street.reviewedOwnerLogin!==true||!same(applied.shops,before.shops)||
         (applied.market!==undefined&&!same(applied.market,before.market))||
         (applied.period!==undefined&&!same(applied.period,before.period))||logRows.length||
         (applied.nowSeconds!==undefined&&applied.nowSeconds!==before.nowSeconds)||
         applied.receipt.action!=='owner-login'||applied.receipt.shopId!==command.shopId)fail('source login is read-only game state');
      return {...applied,market:before.market,period:before.period};
    }
    const registration=command.kind==='register-owner';
    const clockedRegistration=registration&&Object.hasOwn(command,'observedAtSeconds');
    if(registration&&!stableAccount)fail('stable registration clock required');
    const registrationClock=registration?registrationCommandClock({world:before,command}):null;
    const multiRepass=before.shops.length>1&&(renews||command.kind==='change-owner-password');
    const repassClock=!multiRepass?null:renews?{lasttimeSeconds:before.nowSeconds,observedAtSeconds:command.observedAtSeconds}:passwordChangeCommandClock({world:before,command});
    const now=registrationClock?.lasttimeSeconds??repassClock?.lasttimeSeconds??(applied.nowSeconds??before.nowSeconds);
    const observedAtSeconds=registrationClock?.observedAtSeconds??repassClock?.observedAtSeconds??(multiTrade?command.observedAtSeconds:now);
    const laterRegistration=registration&&before.shops.length>0;
    if(multiRepass&&((applied.nowSeconds!==undefined&&applied.nowSeconds!==now)||
       (applied.market!==undefined&&!same(applied.market,before.market))||
       (applied.period!==undefined&&!same(applied.period,before.period))||logRows.length||
       !same(applied.shops,before.shops.map(s=>s.id===command.shopId?{...s,lastlogin:observedAtSeconds}:s))||
       applied.receipt?.action!==command.kind||applied.receipt.shopId!==command.shopId))fail('multi-shop repass must preserve other source state');
    if(laterRegistration&&(!clockedRegistration||command.expectedRevision!==before.revision||
       (applied.nowSeconds!==undefined&&applied.nowSeconds!==now)||
       (applied.market!==undefined&&!same(applied.market,before.market))||
       (applied.period!==undefined&&!same(applied.period,before.period))||logRows.length||
       applied.shops.length!==before.shops.length+1||!same(applied.shops.slice(0,-1),before.shops)))
      fail('registration must preserve prior world and shops');
    // The owner may close the own shop: every other row stays in its place.
    const ownerClose=ownerAction&&ownerActionCloses(command),kept=ownerActionRemaining({command,shops:before.shops});
    if(ownerClose){
      if(closures.length||!same(applied.shops,kept))fail('source voluntary closure');
      // The archived row is private: it goes to the save, never to a receipt.
      closures=[street.projectOwnerClosure({world:before,command})];
    }
    if(multiTrade&&(command.expectedRevision!==before.revision||observedAtSeconds<now||
       applied.shops.length!==kept.length||!(multiOwnerAction?ownerActionKeepsPeriod({command,before:before.period,after:applied.period,profile}):same(applied.period??before.period,before.period))||logRows.length||
       kept.some((row,i)=>row.id!==applied.shops[i]?.id||
         row.id!==command.shopId&&!(multiOwnerAction?ownerActionKeepsPeer({command,before:row,after:applied.shops[i],profile}):same(row,applied.shops[i])))||
       !(multiOwnerAction?ownerActionStampsActor({command,before:before.shops.find(row=>row.id===command.shopId),after:applied.shops.find(row=>row.id===command.shopId),nowSeconds:observedAtSeconds}):
         applied.shops.find(row=>row.id===command.shopId)?.lastlogin===observedAtSeconds)))
      fail('multi-shop ordinary command must preserve other source state');
    if(isOwnerActionKind(command.kind)&&(!ownerAction||!ownerActionChangesMarket(command.kind)&&!same(applied.market??before.market,before.market)||!ownerActionKeepsPeriod({command,before:before.period,after:applied.period,profile})||
       applied.receipt?.source!==ownerActionSource(command.kind)||applied.receipt.shopId!==command.shopId))fail('source owner action');
    if(multiSweep&&(!same(applied.market??before.market,before.market)||applied.receipt?.action!=='sweep-shop'||
       applied.receipt.source!=='r4-frozen-sweep-s.v1'||applied.receipt.shopId!==command.shopId))fail('source sweep market or receipt');
    if(multiShowcase&&(!same(applied.market??before.market,before.market)||applied.receipt?.action!=='edit-showcase'||
       applied.receipt.shopId!==command.shopId))fail('source showcase market or receipt');
    if(Object.hasOwn(applied.receipt??{},'guildLedger')){
      if(!stableAccount||guildFiles!==null||!(command.kind==='discard-item'&&street.reviewedDiscard===true||ownerAction))fail('guild money without its command');
      guildFiles=commandGuildFiles({world:before,ledger:applied.receipt.guildLedger});
    }
    const raw=applied.period??before.period;
    const {disk:unused,...period}=raw;
    if(period.state===CANDIDATE)period.state=R4_SETTLED_STATE;
    const shops=applied.shops.map((s,i)=>{
      if(laterRegistration&&i<before.shops.length||multiTrade&&s.id!==command.shopId&&same(s,kept[i]))return s;
      let next={...s};
      if(command.kind==='open-shop'){
        // Local single account has no original login/password/IP/session.
        // Only original unset fields are normalized on source-backed creation.
        next={pass:'',comment:'',remoteaddr:'',guild:'',blocklogin:'',nocheckip:'',job:'',
          rankingcount:0,dignity:0,profitstock:0,taxmode:0,drmoney:0,trush:0,exp:{},user:{},...next};
      }
      if(['edit-showcase','market-buy','use-item'].includes(command.kind))next.lastlogin=multiBuy||multiShowcase||multiGift?observedAtSeconds:now;
      return projectOriginalSoloSort({shop:next,reviewed:sort}).shop;
    });
    const after={...before,shops,market:applied.market??before.market,nowSeconds:now,period,revision:before.revision+1};
    const old=before.period.disk;
    let header=stableAccount&&old?sourceHeader(before):initialHeader;
    const sourceTown=header.town;
    let taxRate=old&&stableAccount?header.taxRate:0;
    if(ownerAction){taxRate=ownerActionTaxRate({command,taxRate,receipt:applied.receipt});if(!safe(taxRate)||taxRate>40)fail('source tax rate');}
    if(ownerAction)header={...header,town:projectOwnerActionTown({command,town:sourceTown,townReview:codec.townReview,receipt:applied.receipt,taskCount:street.profile.palaceTaskCount})};
    // cls remembers the address of the owner who left, as new.cgi does.
    if(ownerClose)header={...projectR4LifecycleHeader({reviewed:lifecycle,header,shops:before.shops,nowSeconds:observedAtSeconds,operation:'close-shop',actorId:command.shopId}).canonicalReloadHeader,town:header.town};
    const registeredShop=registration?shops.at(-1):null;
    if(registration){
      if(!stableAccount||!old||shops.length!==before.shops.length+1||header.lasttime!==before.nowSeconds||
         registeredShop.id!==header.nextid||registeredShop.id!==command.shopId||
         registeredShop.remoteaddr!==command.sourceIpToken)fail('source registration header');
      if(laterRegistration&&(registeredShop.name!==command.ownerName||registeredShop.shopname!==command.shopName||
         registeredShop.icon!==command.icon||registeredShop.status!==1||registeredShop.pass!==''||
         registeredShop.foundation!==observedAtSeconds||registeredShop.lastlogin!==observedAtSeconds||
         registeredShop.time!==observedAtSeconds-profile.openingSeconds||applied.receipt?.action!=='register-owner'||
         applied.receipt.shopId!==command.shopId))fail('source registration successor identity or clock');
      header=projectR4LifecycleHeader({reviewed:lifecycle,header,shops:before.shops,nowSeconds:observedAtSeconds,operation:'register',registrationIp:command.sourceIpToken}).canonicalReloadHeader;
      header={...header,town:sourceTown};
      if(header.lasttime!==now)fail('source registration header clock');
    }
    // Registration and closing rebuild the header from their own fields.
    if(lord!==null&&(!streetTurn||!localFiles||!safe(lord.taxRate)||lord.taxRate>40))fail('lord data without its source Turn');
    header={...header,taxRate:lord?.taxRate??taxRate};
    const play=wire(after,header);
    const newRows=[...logRows];
    // Local ordinary operation messages are explicit adapter logs, not a
    // claim of historical locale / original login / CGI formatting parity.
    // Source locale is enabled only in the same staged commerce mode.
    if(registration)newRows.unshift(projectRegistrationAnnouncement({observedAtSeconds,shopName:registeredShop.shopname,profile}));
    if(command.kind==='open-shop')newRows.unshift([now,1,0,shops[0].shopname+(reviewedLocale?'開設新商店了。':'が新装開店しました。')].join('\t')+'\n');
    if(street.reviewedDiscard===true&&command.kind==='discard-item'){
      if(applied.receipt.source!=='r4-frozen-item-t-no-guild.v1'||applied.receipt.shopId!==command.shopId||!before.shops.some(s=>s.id===applied.receipt.shopId)||!shops.some(s=>s.id===applied.receipt.shopId)||
         (!multiDiscard&&(applied.receipt.shopId!==before.shops[0]?.id||applied.receipt.shopId!==shops[0]?.id))||(!stableAccount&&applied.receipt.shopId!==1)||typeof applied.receipt.originalMessage!=='string')fail('source discard log identity');
      newRows.unshift([observedAtSeconds,0,applied.receipt.shopId,applied.receipt.originalMessage].join('\t')+'\n');
    }
    if(ownerAction)newRows.unshift(...projectOwnerActionLogRows({before:before.shops.find(s=>s.id===command.shopId),after:shops.find(s=>s.id===command.shopId),command,receipt:applied.receipt,nowSeconds:observedAtSeconds,profile}));
    const sourceShowcase=showcaseLog&&command.kind==='edit-showcase';
    const sourceBuy=buyLog&&command.kind==='market-buy';
    if(multiShowcase&&!sourceShowcase)fail('multi-owner source showcase log required');
    if(sourceShowcase)newRows.unshift(projectOriginalShowcaseLog({reviewed:showcaseLog,before:multiShowcase?before.shops.find(s=>s.id===command.shopId):before.shops[0],after:multiShowcase?shops.find(s=>s.id===command.shopId):shops[0],command,receipt:applied.receipt,nowSeconds:observedAtSeconds}));
    const buyBefore=multiBuy?before.shops.find(s=>s.id===command.shopId):before.shops[0];
    const buyAfter=multiBuy?shops.find(s=>s.id===command.shopId):shops[0];
    if(multiBuy&&!sourceBuy)fail('multi-owner source buy log required');
    if(sourceBuy)newRows.unshift(projectOriginalWholesaleBuyLog({reviewed:buyLog,before:buyBefore,command,receipt:applied.receipt,nowSeconds:observedAtSeconds}));
    // Frozen item-s.cgi has no generic USE PushLog; the exact first gift
    // recipes have no callbacks. Retain old local fixture logs in ID1 mode.
    const sourceGift=stableAccount&&command.kind==='use-item'&&command.itemId===79;
    const sourceResize=stableAccount&&command.kind==='use-item'&&isStableShowcaseResizeUseCommand(command,street);
    const sourceWork=stableAccount&&command.kind==='use-item'&&isStableBookWorkUseCommand(command,street);
    const sourceCareer=stableAccount&&command.kind==='use-item'&&isStableCareerUseCommand(command,street);
    if(stableAccount&&command.kind==='use-item'&&!sourceGift&&!sourceResize&&!sourceWork&&!sourceCareer)fail('unreviewed stable USE log boundary');
    if(sourceGift&&(!isStableGiftUseCommand(command,street)&&!multiGift||applied.receipt.action!=='use-item'||
       applied.receipt.shopId!==command.shopId||applied.receipt.itemId!==79||applied.receipt.useId!==command.useId||
       applied.receipt.randomDrawsUsed!==0||Object.hasOwn(applied.receipt,'originalInlineLogCalls')))
      fail('stable gift use log boundary');
    if(!sourceShowcase&&!sourceBuy&&!sourceGift&&!sourceResize&&!sourceWork&&!sourceCareer&&['edit-showcase','market-buy','use-item'].includes(command.kind))
      newRows.unshift([now,0,1,'local '+command.kind].join('\t')+'\n');
    if(command.kind==='market-buy'&&street.marketBuy?.reviewedVoucher)newRows.unshift(...projectReviewedWholesaleVoucherLogRows({
      review:street.marketBuy.reviewedVoucher,before:buyBefore,after:buyAfter,command,receipt:applied.receipt,nowSeconds:observedAtSeconds}));
    if(newRows.some(s=>typeof s!=='string'||!(ownerAction?/^\d+\t[0-3]\t\d+\t[^\r\n\t]*\n$/:/^\d+\t[012]\t\d+\t[^\r\n\t]*\n$/).test(s)))fail('bounded log rows');
    // Mode 3 is allowed only through source-pinned projectors: owner actions
    // (proposals of bride.cgi) and the career callbacks.
    if(sourceCareer)newRows.unshift(...projectStableCareerLogRows({street,command,receipt:applied.receipt,before:before.shops[0],after:shops[0],nowSeconds:now}));
    if(sourceWork)newRows.unshift(...projectStableBookWorkLogRows({street,command,receipt:applied.receipt,before:before.shops[0],after:shops[0],nowSeconds:now}));
    if(sourceResize)newRows.unshift(...projectStableShowcaseResizeLogRows({street,command,receipt:applied.receipt,before:before.shops[0],after:shops[0],nowSeconds:now}));
    let d;
    if(!old){
      if(command.kind!=='initialize-source-market'||before.revision!==0)fail('only fresh source initialization');
      const live=Object.fromEntries(backups.map(n=>[n,entry(n==='play.cgi'?play:'',now)]));
      live['guild.cgi']=entry(guild,now);live['lasttime.cgi']=entry('',now);
      d={source:R4_INDEPENDENT_DISK,live,backup:capture(live),generations:[null,null,null],...(localFiles?{streetLocalFiles:{...freshStreetFileAbsence(),...openingStreetFiles(before.streetId,now)}}:{})};
    }else{
      const crossings=period.settledCount-before.period.settledCount;
      if(!safe(crossings))fail('source settlement count');
      d=projectIndependentSourceFileWrite({old,play,observedAtSeconds,lasttimeSeconds:now,crossings,logRows:newRows,commandKind:multiShowcase?'multi-edit-showcase':command.kind,guildFiles});
    }
    const actionFiles=ownerAction?projectOwnerActionFiles({command,files:d.streetLocalFiles,receipt:applied.receipt,nowSeconds:observedAtSeconds}):null;
    if(actionFiles)d.streetLocalFiles=actionFiles;
    // Seas, fleets and voyages: part of the save this command makes.
    const written=ownerAction?applied.receipt.streetFiles??null:streetFiles;
    if(written)d=writeStreetFiles({disk:d,streetId:before.streetId,written,nowSeconds:observedAtSeconds});
    // WriteArmy of the rebel EVENT, in the same commit as play.cgi.
    if(lord&&lord.armyBytes!==null)d.streetLocalFiles={...d.streetLocalFiles,'army.cgi':{status:'present',bytes:lord.armyBytes,mtime:now}};
    if(ownerAction&&command.kind===OWNER_PROFILE_KIND&&command.mode==='restart'&&Object.hasOwn(d,'subdata')){
      // user.cgi::restart unlinks every "<id>-*.cgi" of the restarted shop.
      const kept=Object.entries(d.subdata).filter(([n])=>!n.startsWith(command.shopId+'-'));
      if(kept.length)d.subdata=Object.fromEntries(kept);else delete d.subdata;
    }
    if(closures.length){
      // A source Turn or the owner closed these shops: same command, same
      // generation. The archive keeps no visitor data: a Turn has no visitor,
      // and an owner's network address stays out of it.
      const closed=closures.map(c=>c.shopId),left=before.shops.filter(s=>!closed.includes(s.id)).map(s=>s.id).sort();
      if(!closeArchive||!old||new Set(closed).size!==closed.length||closures.some(c=>c.effect?.shop?.id!==c.shopId)||
         !same(left,shops.map(s=>s.id).sort())||before.shops.length!==shops.length+closed.length)fail('source closure scope');
      let previous=old.live[archives[0]]??null,previousOld=old.live[archives[1]]??null;
      for(const {effect} of closures){
        const g=projectR4CloseShopArchiveGeneration({reviewed:closeArchive,effect,previous,previousOld,nowSeconds:observedAtSeconds,
          scriptName:'',remoteAddress:'',remoteHost:'',trueIp:'',user:''});
        previous=g.live;previousOld=g.old;
      }
      d.live={...d.live,[archives[0]]:previous,...(previousOld?{[archives[1]]:previousOld}:{})};
      if(Object.hasOwn(d,'subdata')){
        const deleted=new Set(closures.flatMap(c=>c.effect.deletedSessions));
        const kept=Object.entries(d.subdata).filter(([n])=>!deleted.has(n));
        if(kept.length)d.subdata=Object.fromEntries(kept);else delete d.subdata;
      }
    }else if(before.shops.some(s=>!shops.some(n=>n.id===s.id)))fail('shop removal requires a source closure');
    const next={...applied,...(clockedRegistration?{nowSeconds:now}:{}),shops,period:{...period,disk:d}};
    validateDisk({...after,period:next.period},laterRegistration||multiRepass||(multiTrade||streetTurn)&&shops.length>1?{disk:d,observedAtSeconds}:null);
    return next;
  }
  // Internal source header read: use the same exact world/disk validation,
  // never trust a header supplied by a player or create another allocator.
  function readLifecycleHeader(world){
    if(world.shops.length>1){
      // Only the owning reviewed controller can establish the exact
      // committed digest. Do not infer a file clock from the header.
      if(!stableAccount||typeof verifyCommittedMultiWorld!=='function')fail('committed multi-shop disk lineage not reviewed');
      verifyCommittedMultiWorld(world);
    }else validate(world);
    if(!world.period.disk)fail('initialized source disk required');
    // Preserve the legacy/single-shop reader's prior codec and shape.
    const {lasttime,nextid,blockip}=world.shops.length>1?sourceHeader(world):
      parsePeriodPlay({...codec,bytes:world.period.disk.live['play.cgi'].bytes});
    return Object.freeze({lasttime,nextid,blockip});
  }
  // Source tax is decoded by the existing reviewed play codec, not a new
  // tax setting, caller field, or hard-coded replacement for the header.
  // Exact source WriteAuc -> DataWrite: request and play become visible
  // together through the existing signed slot pointer, not separate renames.
  function finalizeRequest({before,command,effect}){
    if(!enableReviewedRequestPublication||before.shops.length<2||!isReviewedRequestPublicationCommand(command,enableReviewedRequestCompletion)||command.expectedRevision!==before.revision)fail('request publication mode');
    readLifecycleHeader(before);
    const shops=effect.shops.map(s=>s.id===command.shopId?projectOriginalSoloSort({shop:s,reviewed:sort}).shop:s);
    const {disk:old,...period}=before.period;
    const after={...before,shops,period,revision:before.revision+1};
    const d=projectIndependentSourceFileWrite({old,play:wire(after,sourceHeader(before)),observedAtSeconds:command.observedAtSeconds,lasttimeSeconds:before.nowSeconds,crossings:0,logRows:[],commandKind:command.kind});
    d.streetLocalFiles=validateStreetLocalFileState(effect.files,enableReviewedRequestCompletion);
    const next={shops,period:{...period,disk:d},receipt:effect.receipt};
    validateDisk({...after,period:next.period},{disk:d,observedAtSeconds:command.observedAtSeconds});
    return next;
  }
  function readStreetFileAbsence(world){
    readLifecycleHeader(world);
    if(!localFiles)return null;
    return validateLocalFiles(world.period.disk.streetLocalFiles);
  }
  function readPlayTaxRate(world){
    readLifecycleHeader(world);
    const {taxRate}=parsePeriodPlay({...worldCodec(world),bytes:world.period.disk.live['play.cgi'].bytes});
    if(!safe(taxRate)||taxRate>40)fail('committed play tax rate');
    return taxRate;
  }
  return Object.freeze({validate,finalize,readLifecycleHeader,readPlayTaxRate,readStreetFileAbsence,finalizeRequest,crossLogs:candidate=>projectCrossPeriodLogRows({reviewed:log,candidate}),
    streetLogs:candidate=>projectStreetTurnLogRows({reviewed:log,candidate}),
    normalLogs:(logs,nowSeconds)=>projectReviewedEventLogRows({reviewed:log,logs,nowSeconds})});
}
