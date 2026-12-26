/** D188 private first request publication; no standalone IO or authority.
 * Source-normal cash reward new/end; explicit D189 completion opt-in.
 * Other source modes remain gated.
 */
import {createHash} from 'node:crypto';
import {reviewRequestBoard,parseRequestBoard} from './original-r4-request-board.mjs';
import {validateHouseFileBytes} from './original-r4-owner-house.mjs';
import {validateDwarfFileBytes} from './original-r4-owner-dwarf.mjs';
import {isStreetFile,isStreetFileName} from './street-local-files.mjs';
import {parseArmyFile} from './original-r4-army-files.mjs';
import {parseAccountRequestCommand,materializeAccountRequestEffect} from './b-account-request-effect.mjs';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const exact=(o,keys)=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(o,k);return d?.enumerable&&Object.hasOwn(d,'value')});
const fail=()=>{throw new RangeError('D188 reviewed request publication boundary');};
export const REQUEST_PUBLICATION_KIND='request-board-write';
export function reviewRequestPublication(sources,writeSource){
 if(typeof writeSource!=='string'||createHash('sha1').update('blob '+Buffer.byteLength(writeSource)+'\0').update(writeSource).digest('hex')!=='203f33b37511e838800a45b84183af98fcf46e4c')fail();
 return reviewRequestBoard(sources);
}
export function isReviewedRequestPublicationCommand(c,completion=false){
 if(!exact(c,['kind','expectedRevision','shopId','observedAtSeconds','request'])||c.kind!==REQUEST_PUBLICATION_KIND||!nat(c.expectedRevision)||!nat(c.shopId)||c.shopId<100||!nat(c.observedAtSeconds))return false;
 try{
  const {command}=parseAccountRequestCommand({expectedRevision:c.expectedRevision,command:c.request});
  return command.kind==='end'||command.kind==='new'&&command.itemno===-1&&command.unit===false||completion===true&&['plus','thank'].includes(command.kind);
 }catch{return false;}
}
// Canonical local file coverage: bride absent; request may be absent
// or a source-normal present file, including an actual zero-byte file.
// 'board' is the complete owner board: goods may be offered as well as cash,
// and the street may keep soldiers and rebels, parcels and couples.
function validArmy(f){
 if(Buffer.byteLength(f.bytes)>8192)return false;
 const {armyById}=parseArmyFile(f.bytes,[]);
 return f.bytes.split('\n')[1].split(',').every(id=>id===''||Number(id)>=100)&&Object.entries(armyById).every(([id,n])=>Number(id)>=100&&n>0);
}
const optionalFiles={'army.cgi':validArmy,'dwarf.cgi':f=>validateDwarfFileBytes(f.bytes)};
/** The clock of the latest write, for the layers that compare it. */
export const latestStreetLocalFileTime=files=>Math.max(0,...Object.values(files).map(f=>f.mtime??0));
export function validateStreetLocalFileState(files,completion=false){
 const extra=completion==='board'&&files!==null&&typeof files==='object'?[...Object.keys(optionalFiles).filter(n=>Object.hasOwn(files,n)),...Object.keys(files).filter(isStreetFileName)]:[];
 if(extra.some(n=>{const f=files[n];return !exact(f,['status','bytes','mtime'])||f.status!=='present'||typeof f.bytes!=='string'||!nat(f.mtime)||!(optionalFiles[n]?.(f)??isStreetFile(n,f))}))fail();
 if(!exact(files,['bride.cgi','request.cgi',...extra]))fail();
 const b=files['bride.cgi'];
 if(!(exact(b,['status'])&&b.status==='absent')&&!(completion==='board'&&exact(b,['status','bytes','mtime'])&&b.status==='present'&&nat(b.mtime)&&validateHouseFileBytes(b.bytes)))fail();
 const f=files['request.cgi'];
 if(exact(f,['status'])&&f.status==='absent')return files;
 if(!exact(f,['status','bytes','mtime'])||f.status!=='present'||typeof f.bytes!=='string'||Buffer.byteLength(f.bytes)>8192||!nat(f.mtime))fail();
 const rows=parseRequestBoard(f.bytes);
 if(rows.length>50||rows.some(r=>completion!=='board'&&r.itemno!==-1||r.id<100||r.mode!==0&&(!completion||r.mode<100||r.mode===r.id)))fail();
 return files;
}
export function projectReviewedRequestPublication({review,world,command,taxRate,completion=false}){
 if(!isReviewedRequestPublicationCommand(command,completion)||command.expectedRevision!==world.revision||command.observedAtSeconds<world.nowSeconds||
  world.shops.length<2||world.shops.some(s=>s.status!==1||s.guild||s.money>999999999||!s.foundation)||
  world.events!==null||Object.keys(world.period.eventState??{}).length!==0)fail();
 const f=validateStreetLocalFileState(world.period.disk.streetLocalFiles,completion)['request.cgi'];
 if(f.status==='present'&&parseRequestBoard(f.bytes).some(row=>!world.shops.some(s=>s.id===row.id)||row.mode!==0&&!world.shops.some(s=>s.id===row.mode)))fail();
 if(f.status==='present'&&(f.mtime>command.observedAtSeconds||parseRequestBoard(f.bytes).some(row=>row.tm<command.observedAtSeconds)))fail(); // sparse expiry lineage is not admitted in this first slice
 const e=materializeAccountRequestEffect({reviewed:review,world,actorId:command.shopId,requestFile:f,nowSeconds:command.observedAtSeconds,townTaxRate:taxRate,
  body:{expectedRevision:command.expectedRevision,command:command.request}});
 if(e.dataWrite!==true||e.committable!==false||e.stages.join(',')!=='request-stage,data-write,commit-request,unlock')fail();
 // Keep this cut below the source DataWrite cash ceiling; do not invent
 // a clamp for a boundary not exercised by the current source pairing.
 if(e.shops.some(s=>s.money>999999999))fail();
 const shops=e.shops.map(s=>s.id===command.shopId?{...s,lastlogin:command.observedAtSeconds}:s);
 const files={...world.period.disk.streetLocalFiles,'request.cgi':{status:'present',bytes:e.requestWrite.bytes,mtime:command.observedAtSeconds}};
 validateStreetLocalFileState(files,completion);
 return {shops,files,receipt:{action:REQUEST_PUBLICATION_KIND,shopId:command.shopId,...e.receipt}};
}
