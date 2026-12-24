/** req-s.cgi on an account street. The rule, its file and its pages are the
 * already reviewed ones; this file binds them to one owner command, so the
 * board works for one or several shops, during EVENTs, with goods or cash on
 * either side, and with rows that have run out or outlived their shop. */
import {isOrdinaryEventState} from './original-r4-pre-event-item-overlay.mjs';
import {selectOriginalOwnerReadShop,originalOwnerReadNow} from './original-r4-owner-read-scope.mjs';
import {parseAccountRequestCommand,materializeAccountRequestEffect} from './b-account-request-effect.mjs';
import {reviewScopedAccountRequest,projectScopedAccountRequestRead} from './b-account-request-scope.mjs';
import {reviewRequestBoard} from './original-r4-request-board.mjs';
import {reviewPeriodPlay,parsePeriodPlay} from './original-r4-period-play-file.mjs';
import {reviewTownFiles} from './original-r4-town-files.mjs';
export const OWNER_REQUEST_KIND='owner-request';
export const OWNER_REQUEST_SOURCE='r4-frozen-req-s.v1';
export const REQUEST_FILE='request.cgi';
const reviews=new WeakMap();
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const fail=m=>{throw new RangeError('R4 owner request: '+m)};
export function reviewOriginalOwnerRequests({board,readSource,writeSource,customSource,detailSource,configSource}){
 const token=Object.freeze({committable:false});
 const play=many=>reviewPeriodPlay({writeSource,incFuncSource:readSource,detailSource,configSource},{crossPeriod:true,ordinaryMultiShelf:true,signedCash:true,...many});
 reviews.set(token,{effect:reviewRequestBoard(board),read:reviewScopedAccountRequest(board),
  town:reviewTownFiles({custom:customSource,read:readSource,write:writeSource}),play:play({stableSingleSource:true}),multiPlay:play({stableMultiSource:true})});
 return token;
}
export function isOwnerRequestCommand(c){
 const clocked=c&&Object.hasOwn(c,'observedAtSeconds');
 if(c===null||typeof c!=='object'||Object.getPrototypeOf(c)!==Object.prototype||
  Object.keys(c).sort().join(',')!==(clocked?'expectedRevision,kind,observedAtSeconds,request,shopId':'expectedRevision,kind,request,shopId')||
  c.kind!==OWNER_REQUEST_KIND||!safe(c.shopId)||c.shopId<100||clocked&&!safe(c.observedAtSeconds))return false;
 try{parseAccountRequestCommand({expectedRevision:c.expectedRevision,command:c.request});return true}catch{return false}
}
// The save layer keeps play.cgi equal to the world, so its tax is committed.
const taxRate=(r,world)=>parsePeriodPlay({reviewed:world.shops.length>1?r.multiPlay:r.play,townReview:r.town,bytes:world.period.disk.live['play.cgi'].bytes}).taxRate;
const requestFile=world=>world.period.disk.streetLocalFiles[REQUEST_FILE];
const refusals=[[/insufficient cash|tax cash/,'funds'],[/insufficient stock/,'stock'],[/one request per owner/,'capacity'],[/value range/,'value'],
 [/flags or limit/,'goods'],[/unavailable/,'gone'],[/cash ceiling/,'ceiling']];
function effect(r,{world,shopId,request,nowSeconds}){
 const e=materializeAccountRequestEffect({reviewed:r.effect,world,actorId:shopId,requestFile:requestFile(world),nowSeconds,townTaxRate:taxRate(r,world),
  body:{expectedRevision:world.revision,command:request}});
 if(e.shops.some(s=>s.money>999999999))fail('cash ceiling');
 return e;
}
/** null when the board accepts it, otherwise a reason the page can explain. */
export function refuseOwnerRequest({reviewed,...input}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 try{effect(r,input);return null}
 catch(error){const known=error instanceof RangeError&&refusals.find(([pattern])=>pattern.test(error.message));if(!known)throw error;return known[1]}
}
export function projectOwnerRequest({reviewed,world,command}){
 const r=reviews.get(reviewed),multi=world?.shops?.length>1;
 if(!r||!isOwnerRequestCommand(command)||command.expectedRevision!==world.revision||Object.hasOwn(command,'observedAtSeconds')!==multi)fail('exact command');
 const s=selectOriginalOwnerReadShop({world,ownerId:command.shopId});
 if(!s||s.status!==1)fail('active owner shop');
 if(multi&&(world.events!==null||!isOrdinaryEventState(world.period?.eventState??null)||command.observedAtSeconds<s.lastlogin))fail('trusted actor or clock');
 const now=multi?originalOwnerReadNow({world,shop:s,observedAtSeconds:command.observedAtSeconds}):world.nowSeconds;
 const e=effect(r,{world,shopId:s.id,request:command.request,nowSeconds:now});
 return {shops:e.shops.map(row=>row.id===s.id?{...row,lastlogin:now}:row),
  receipt:{action:OWNER_REQUEST_KIND,source:OWNER_REQUEST_SOURCE,shopId:s.id,request:e.receipt.kind,no:e.receipt.no,tax:e.receipt.tax,requestBytes:e.requestWrite.bytes}};
}
/** WriteAuc: the whole file is replaced in the same commit as play.cgi. */
export function projectOwnerRequestFiles({files,receipt,nowSeconds}){
 if(receipt?.source!==OWNER_REQUEST_SOURCE||typeof receipt.requestBytes!=='string'||!safe(nowSeconds))fail('committed request required');
 return {...files,[REQUEST_FILE]:{status:'present',bytes:receipt.requestBytes,mtime:nowSeconds}};
}
/** The three pages of the board for a visitor or the authenticated owner. */
export function readOwnerRequests({reviewed,world,generation,observedAtSeconds,actor=null,guest=false,view='list',no=null}){
 const r=reviews.get(reviewed);if(!r)fail('source review required');
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,generation,observedAtSeconds};
 return projectScopedAccountRequestRead({review:r.read,world,actor,guest,view,no,generation,observedAtSeconds,
  requestFile:{...scope,sourceName:REQUEST_FILE,file:requestFile(world)},playHeader:{...scope,sourceName:'play.cgi',taxRate:taxRate(r,world)}});
}
