/** Street bulletin board source effect for the sole D common publisher.
 * All context except body is server-private. E supplies the actual common
 * namespace/version; D authenticates, acquires the source-equivalent lock,
 * reads the committed world and common file, and publishes/replays the effect.
 * This module cannot open files, authenticate, advance versions or publish.
 */
import {projectStreetBoardPost} from './original-r4-bulletin-boards.mjs';
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const id=n=>nat(n)&&n>=100;
const str=x=>typeof x==='string';
const nonempty=x=>str(x)&&x.length>0;
const version=x=>nat(x)||nonempty(x);
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{
 const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');
});
const fail=m=>{throw new RangeError('Account street board: '+m)};
export function parseAccountStreetBoardCommand(body){
 if(!exact(body,['expectedRevision','command'])||!nat(body.expectedRevision))fail('command envelope');
 const c=body.command;
 const keys=['kind','subject','message','category'];
 if(c?.kind==='reply')keys.push('parentNo','rootNo');
 if(!exact(c,keys)||!['new','reply'].includes(c.kind)||!str(c.subject)||!str(c.message)||
    !nat(c.category)||c.category>10||c.kind==='reply'&&(!nat(c.parentNo)||!c.parentNo||!nat(c.rootNo)||!c.rootNo))fail('normal board command');
 return structuredClone(body);
}
export function materializeAccountStreetBoardEffect(input={}){
 const {reviewed,world,actor,observedAtSeconds,commonScope,board,transport,townTitle,serverMetadata}=input;
 const {expectedRevision,command}=parseAccountStreetBoardCommand(input.body);
 if(world?.schema!=='akimono.memory-world.v2'||!nat(world.revision)||world.revision!==expectedRevision||
    !nat(world.nowSeconds)||!nat(observedAtSeconds)||observedAtSeconds<world.nowSeconds||
    !nonempty(world.worldId)||!nonempty(world.streetId)||!Array.isArray(world.shops)||
    world.shops.some(s=>!plain(s)||!id(s.id)||!nat(s.status))||
    new Set(world.shops.map(s=>s.id)).size!==world.shops.length)fail('full current committed street required');
 if(!actor||actor.worldId!==world.worldId||actor.streetId!==world.streetId||
    actor.revision!==world.revision||!id(actor.shopId)||!nonempty(actor.ownerName))fail('trusted owner scope');
 const shop=world.shops.find(s=>s.id===actor.shopId&&s.status===1&&s.name===actor.ownerName);
 if(!shop||!str(shop.shopname))fail('current active owner');
 // The original multipart decoder gates the entire request, not the
 // message length. D provides measured transport bytes, never client JSON.
 if(!exact(transport,['bodyBytes'])||!nat(transport.bodyBytes)||
    transport.bodyBytes<Buffer.byteLength(command.subject)+Buffer.byteLength(command.message)||
    transport.bodyBytes>10240)fail('source transport limit');
 if(!exact(commonScope,['namespace','version'])||!nonempty(commonScope.namespace)||!version(commonScope.version))fail('trusted common scope');
 const scope={worldId:world.worldId,streetId:world.streetId,revision:world.revision,
   observedAtSeconds,namespace:commonScope.namespace,commonVersion:commonScope.version,sourceName:'treelog'};
 if(!board)return {ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'};
 if(!exact(board,[...Object.keys(scope),'file'])||Object.entries(scope).some(([k,v])=>board[k]!==v))fail('common file scope or version mismatch');
 const f=board.file;
 if(exact(f,['status'])&&f.status==='unknown')return {ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'};
 const absent=exact(f,['status'])&&f.status==='absent';
 const present=exact(f,['status','bytes','mtime'])&&f.status==='present'&&str(f.bytes)&&nat(f.mtime)&&f.mtime<=observedAtSeconds;
 if(!absent&&!present)fail('invalid common file evidence');
 if(!nonempty(townTitle)||!exact(serverMetadata,['addr','host'])||!str(serverMetadata.addr)||!str(serverMetadata.host))fail('trusted server metadata');
 // Original treebbs opens an absent treelog as empty; unknown is not absent.
 const effect=projectStreetBoardPost({reviewed,actor:{id:shop.id,shopname:shop.shopname},
   boardBytes:present?f.bytes:'',nowSeconds:observedAtSeconds,townTitle,serverMetadata,command});
 return {ok:true,code:'STREET_BOARD_SOURCE_EFFECT',committable:false,
   scope:{...scope,shopId:shop.id},expectedBoard:structuredClone(board),
   commonWrite:{sourceName:'treelog',bytes:effect.boardBytes},
   dataWrite:false,logCalls:[],
   stages:['source-common-lock','source-data-read','source-check-user','source-board-read','source-stage-write','source-stage-close','source-common-publish','source-common-unlock'],
   responseAfterPublication:{ok:true,code:'STREET_BOARD_POSTED',shopId:shop.id,number:effect.number,
     sourceMessage:'書き込みを完了しました。'}};
}
