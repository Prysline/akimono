/** treebbs.cgi for a signed-in owner: one board all streets share. The rules
 * are the reviewed board modules; this composes them for the page. The
 * original also kept each writer's address and host name. Nothing in the game
 * reads them, so they stay empty here. */
import {reviewStreetBoardDateDisplay,describeStreetBoardDateDisplay} from './b-street-board-date-display.mjs';
import {parseAccountStreetBoardCommand,materializeAccountStreetBoardEffect} from './b-account-street-board-effect.mjs';
import {reviewBulletinBoards,listStreetBoardPosts} from './original-r4-bulletin-boards.mjs';
export const BOARD_FILE='treelog',BOARD_BODY_LIMIT=10240;
export function reviewOwnerBoard({wis,page,time,list,all,guildMenu,...board}){
 return Object.freeze({post:reviewBulletinBoards(board),display:reviewStreetBoardDateDisplay({...board,guildMenu,list,all,wis,page,time})});
}
export function isBoardCommand(command){try{parseAccountStreetBoardCommand({expectedRevision:0,command});return true}catch{return false}}
const scope=({world,actor,file,nowSeconds})=>({world,actor,observedAtSeconds:nowSeconds,commonScope:{namespace:'common',version:0},
 board:{worldId:world.worldId,streetId:world.streetId,revision:world.revision,observedAtSeconds:nowSeconds,namespace:'common',commonVersion:0,sourceName:'treelog',file}});
/** selection: {view:'list',page}, {view:'thread',page,rootNo} or {view:'detail',page,rootNo,number}. */
export function readOwnerBoard({review,selection,...input}){
 return describeStreetBoardDateDisplay({...scope(input),review:review.display,body:{expectedRevision:input.world.revision,...selection}});
}
const blank=s=>/^(?:\x81\x40|\s)*$/.test(s);
export function refuseOwnerBoard({command:c,file}){
 if(blank(c.message))return 'message';
 if(blank(c.subject))return 'subject';
 const rows=c.kind==='reply'&&file.status==='present'?listStreetBoardPosts(file.bytes):[];
 return c.kind==='reply'&&!rows.some(r=>r.no===c.parentNo&&r.oya===c.rootNo)?'gone':null;
}
export function projectOwnerBoard({review,command,label,...input}){
 const r=materializeAccountStreetBoardEffect({...scope(input),reviewed:review.post,townTitle:label,serverMetadata:{addr:'',host:''},transport:{bodyBytes:BOARD_BODY_LIMIT},body:{expectedRevision:input.world.revision,command}});
 return {bytes:r.commonWrite.bytes,number:r.responseAfterPublication.number};
}
