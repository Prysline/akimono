/** Commands an owner gives for the own shop that share one shape: no market
 * change, no simulated time, and on a shared street the request clock. The
 * street, history, save and publisher layers ask this list, so another such
 * command needs its rule module and one entry here. */
import {OWNER_PROFILE_KIND,OWNER_PROFILE_SOURCE,isOwnerProfileCommand,projectOwnerProfileLogRows} from './original-r4-owner-profile.mjs';
import {OWNER_PALACE_KIND,OWNER_PALACE_SOURCE,isOwnerPalaceCommand,projectOwnerPalaceLogRows,projectOwnerPalaceTown} from './original-r4-owner-palace.mjs';
const actions=new Map([
 [OWNER_PROFILE_KIND,{source:OWNER_PROFILE_SOURCE,accepts:isOwnerProfileCommand,logRows:projectOwnerProfileLogRows}],
 [OWNER_PALACE_KIND,{source:OWNER_PALACE_SOURCE,accepts:isOwnerPalaceCommand,logRows:projectOwnerPalaceLogRows,town:projectOwnerPalaceTown}],
]);
export const isOwnerActionKind=kind=>actions.has(kind);
/** The street lists the kinds it has reviewed sources for. */
export const isOwnerActionCommand=(command,street)=>actions.has(command?.kind)&&
 street?.reviewedOwnerActions?.includes(command.kind)===true&&actions.get(command.kind).accepts(command);
export const isReviewedMultiOwnerActionCommand=(command,street)=>isOwnerActionCommand(command,street)&&Object.hasOwn(command,'observedAtSeconds');
export const ownerActionSource=kind=>actions.get(kind).source;
export const projectOwnerActionLogRows=input=>actions.get(input.command.kind).logRows(input);
/** Shared street data after the command; most commands leave it alone. */
export const projectOwnerActionTown=({command,town,...rest})=>actions.get(command.kind).town?.({...rest,town})??town;
