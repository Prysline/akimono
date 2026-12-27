/** Commands an owner gives for the own shop that share one shape: no market
 * change (except goods a use throws away), no simulated time, and on a shared street the request clock. The
 * street, history, save and publisher layers ask this list, so another such
 * command needs its rule module and one entry here. */
import {OWNER_PROFILE_KIND,OWNER_PROFILE_SOURCE,isOwnerProfileCommand,projectOwnerProfileLogRows,closesOwnerShop} from './original-r4-owner-profile.mjs';
import {OWNER_PALACE_KIND,OWNER_PALACE_SOURCE,isOwnerPalaceCommand,projectOwnerPalaceLogRows,projectOwnerPalaceTown} from './original-r4-owner-palace.mjs';
import {OWNER_REQUEST_KIND,OWNER_REQUEST_SOURCE,isOwnerRequestCommand,projectOwnerRequestFiles} from './original-r4-owner-requests.mjs';
import {OWNER_ARMY_KIND,OWNER_ARMY_SOURCE,isOwnerArmyCommand,projectOwnerArmyLogRows,projectOwnerArmyFiles} from './original-r4-owner-army.mjs';
import {OWNER_DWARF_KIND,OWNER_DWARF_SOURCE,isOwnerDwarfCommand,projectOwnerDwarfFiles,keepsOwnerDwarfPeer} from './original-r4-owner-dwarf.mjs';
import {OWNER_HOUSE_KIND,OWNER_HOUSE_SOURCE,isOwnerHouseCommand,projectOwnerHouseLogRows,projectOwnerHouseFiles,houseCommandSavesShop} from './original-r4-owner-house.mjs';
import {OWNER_GUILD_KIND,OWNER_GUILD_SOURCE,isOwnerGuildCommand,projectOwnerGuildLogRows,keepsOwnerGuildPeer} from './original-r4-owner-guild.mjs';
import {OWNER_PEER_BUY_KIND,OWNER_PEER_BUY_SOURCE,isOwnerPeerBuyCommand,projectOwnerPeerBuyLogRows,keepsOwnerPeerSeller} from './original-r4-owner-peer-buy.mjs';
import {OWNER_REBELLION_KIND,OWNER_REBELLION_SOURCE,isOwnerRebellionCommand,projectOwnerRebellionLogRows,projectOwnerRebellionFiles,keepsOwnerRebellionPeriod,
 OWNER_LORD_KIND,OWNER_LORD_SOURCE,isOwnerLordCommand,projectOwnerLordLogRows,keepsOwnerLordPeriod,keepsOwnerLordPeer} from './original-r4-owner-lord.mjs';
import {OWNER_USE_KIND,OWNER_USE_SOURCE,isOwnerUseCommand,projectOwnerUseLogRows,keepsOwnerUsePeer,keepsOwnerUsePeriod} from './original-r4-owner-use.mjs';
import {OWNER_DOCK_KIND,OWNER_DOCK_SOURCE,isOwnerDockCommand} from './original-r4-owner-dock.mjs';
import {SHOP_RESTRICTION_KIND,SHOP_RESTRICTION_SOURCE,isShopRestrictionCommand,stampsRestrictedShop} from './original-r4-shop-restriction.mjs';
const actions=new Map([
 [OWNER_PROFILE_KIND,{source:OWNER_PROFILE_SOURCE,accepts:isOwnerProfileCommand,logRows:projectOwnerProfileLogRows}],
 [OWNER_PALACE_KIND,{source:OWNER_PALACE_SOURCE,accepts:isOwnerPalaceCommand,logRows:projectOwnerPalaceLogRows,town:projectOwnerPalaceTown}],
 // req-s.cgi writes no announcement and never calls RenewLog.
 [OWNER_REQUEST_KIND,{source:OWNER_REQUEST_SOURCE,accepts:isOwnerRequestCommand,logRows:()=>[],files:projectOwnerRequestFiles,renewsLog:false}],
 [OWNER_ARMY_KIND,{source:OWNER_ARMY_SOURCE,accepts:isOwnerArmyCommand,logRows:projectOwnerArmyLogRows,files:projectOwnerArmyFiles}],
 // inc-dwarf-edit.cgi: no announcement either. A paid parcel credits its sender.
 [OWNER_DWARF_KIND,{source:OWNER_DWARF_SOURCE,accepts:isOwnerDwarfCommand,logRows:()=>[],files:projectOwnerDwarfFiles,keepsPeer:keepsOwnerDwarfPeer,renewsLog:false}],
 [OWNER_HOUSE_KIND,{source:OWNER_HOUSE_SOURCE,accepts:isOwnerHouseCommand,logRows:projectOwnerHouseLogRows,files:projectOwnerHouseFiles,savesShop:houseCommandSavesShop}],
 [OWNER_GUILD_KIND,{source:OWNER_GUILD_SOURCE,accepts:isOwnerGuildCommand,logRows:projectOwnerGuildLogRows,keepsPeer:keepsOwnerGuildPeer}],
 [OWNER_PEER_BUY_KIND,{source:OWNER_PEER_BUY_SOURCE,accepts:isOwnerPeerBuyCommand,logRows:projectOwnerPeerBuyLogRows,keepsPeer:keepsOwnerPeerSeller}],
 [OWNER_USE_KIND,{source:OWNER_USE_SOURCE,accepts:isOwnerUseCommand,logRows:projectOwnerUseLogRows,changesMarket:true,keepsPeer:keepsOwnerUsePeer,keepsPeriod:keepsOwnerUsePeriod}],
 // inc-dock.cgi writes no announcement; its fleet file is in the receipt.
 [OWNER_DOCK_KIND,{source:OWNER_DOCK_SOURCE,accepts:isOwnerDockCommand,logRows:()=>[],renewsLog:false}],
 // The administrator's change: only the restriction itself, no announcement.
 [SHOP_RESTRICTION_KIND,{source:SHOP_RESTRICTION_SOURCE,accepts:isShopRestrictionCommand,logRows:()=>[],renewsLog:false,stampsActor:stampsRestrictedShop}],
 [OWNER_REBELLION_KIND,{source:OWNER_REBELLION_SOURCE,accepts:isOwnerRebellionCommand,logRows:projectOwnerRebellionLogRows,files:projectOwnerRebellionFiles,keepsPeriod:keepsOwnerRebellionPeriod}],
 [OWNER_LORD_KIND,{source:OWNER_LORD_SOURCE,accepts:isOwnerLordCommand,logRows:projectOwnerLordLogRows,keepsPeer:keepsOwnerLordPeer,keepsPeriod:keepsOwnerLordPeriod,setsTax:true}],
]);
export const isOwnerActionKind=kind=>actions.has(kind);
export const ownerActionRenewsLog=kind=>actions.has(kind)&&actions.get(kind).renewsLog!==false;
/** The street lists the kinds it has reviewed sources for. */
export const isOwnerActionCommand=(command,street)=>actions.has(command?.kind)&&
 street?.reviewedOwnerActions?.includes(command.kind)===true&&actions.get(command.kind).accepts(command,street.profile);
export const isReviewedMultiOwnerActionCommand=(command,street)=>isOwnerActionCommand(command,street)&&Object.hasOwn(command,'observedAtSeconds');
export const ownerActionSource=kind=>actions.get(kind).source;
export const projectOwnerActionLogRows=input=>actions.get(input.command.kind).logRows(input);
/** Shared street data after the command; most commands leave it alone. */
export const projectOwnerActionTown=({command,town,...rest})=>actions.get(command.kind).town?.({...rest,town})??town;
/** Street files beside play.cgi after the command, or null when untouched. */
export const projectOwnerActionFiles=({command,...rest})=>actions.get(command.kind).files?.(rest)??null;
/** A command that saves play.cgi stamps the owner's login; one that changes
 * only a street file leaves the owner's row exactly as it was. */
export const ownerActionStampsActor=({command,before,after,nowSeconds})=>ownerActionCloses(command)?before!==undefined&&after===undefined:actions.get(command?.kind)?.stampsActor?actions.get(command.kind).stampsActor({command,before,after,nowSeconds}):actions.get(command?.kind)?.savesShop?.(command)===false?
 JSON.stringify(before)===JSON.stringify(after):after?.lastlogin===nowSeconds;
/** Only closing the own shop removes a row, and only the owner's. */
export const ownerActionCloses=command=>closesOwnerShop(command);
/** The rows before the command that must still be there after it, in order. */
export const ownerActionRemaining=({command,shops})=>ownerActionCloses(command)?shops.filter(s=>s.id!==command.shopId):shops;
/** The street's period, except where a rebellion or the lord changes the town. */
export const ownerActionKeepsPeriod=({command,before,after,profile=null})=>after===undefined||JSON.stringify(before)===JSON.stringify(after)||
 actions.get(command?.kind)?.keepsPeriod?.({command,before,after,profile})===true;
/** What does not fit into the warehouse of the owner falls to the market. */
export const ownerActionChangesMarket=kind=>actions.get(kind)?.changesMarket===true;
/** The committed tax rate after the command; only the lord sets it. */
export const ownerActionTaxRate=({command,taxRate,receipt})=>actions.get(command.kind).setsTax?receipt.taxRate:taxRate;
/** Another shop stays as it was, except where the original changes it too. */
export const ownerActionKeepsPeer=({command,before,after,profile=null})=>JSON.stringify(before)===JSON.stringify(after)||
 actions.get(command?.kind)?.keepsPeer?.({command,before,after,profile})===true;
