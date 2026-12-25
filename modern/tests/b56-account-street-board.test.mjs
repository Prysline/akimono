import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewBulletinBoards,projectStreetBoardPost,listStreetBoardPosts} from '../src/original-r4-bulletin-boards.mjs';
import {parseAccountStreetBoardCommand,materializeAccountStreetBoardEffect as run} from '../src/b-account-street-board-effect.mjs';
const read=p=>readFileSync(new URL('./original-perl/'+p,import.meta.url),'utf8');
const reviewed=reviewBulletinBoards({guildView:read('pinned-gd-bbs.cgi'),guildEdit:read('pinned-inc-gd-bbs.cgi'),street:read('pinned-treebbs.cgi'),streetConfig:read('pinned-inc-treebbs.cgi'),streetEdit:read('pinned-inc-treebbs-edit.cgi'),streetView:read('pinned-inc-treebbs-view.cgi'),decoder:read('pinned-inc-dec.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi')});
function fixture(){
 const world={schema:'akimono.memory-world.v2',worldId:'w1',streetId:'s1',revision:4,nowSeconds:1000,
   shops:[{id:101,status:0,name:'closed',shopname:'closed'},{id:100,status:1,name:'owner',shopname:'shop',money:-3}]};
 const actor={worldId:'w1',streetId:'s1',revision:4,shopId:100,ownerName:'owner'};
 const commonScope={namespace:'shared-standard',version:'common-17'};
 const board={worldId:'w1',streetId:'s1',revision:4,observedAtSeconds:1001,namespace:commonScope.namespace,commonVersion:commonScope.version,sourceName:'treelog',file:{status:'absent'}};
 return {reviewed,world,actor,observedAtSeconds:1001,commonScope,board,transport:{bodyBytes:500},
   townTitle:'標準街',serverMetadata:{addr:'private-addr',host:'private-host'},
   body:{expectedRevision:4,command:{kind:'new',subject:'交易',message:'<木刀> & \n',category:8}}};
}
test('B56 common board source effect uses committed actor and original wire, not a second publisher',()=>{
 const f=fixture(),before=structuredClone(f.world),out=run(f);
 const expected=projectStreetBoardPost({reviewed,actor:{id:100,shopname:'shop'},boardBytes:'',nowSeconds:1001,townTitle:f.townTitle,serverMetadata:f.serverMetadata,command:f.body.command});
 assert.equal(out.commonWrite.bytes,expected.boardBytes);assert.equal(out.commonWrite.sourceName,'treelog');
 assert.equal(out.committable,false);assert.deepEqual(out.expectedBoard,f.board);assert.notEqual(out.expectedBoard,f.board);
 assert.deepEqual(f.world,before);assert.equal(out.dataWrite,false);assert.deepEqual(out.logCalls,[]);
 assert.deepEqual(out.stages,['source-common-lock','source-data-read','source-check-user','source-board-read','source-stage-write','source-stage-close','source-common-publish','source-common-unlock']);
 assert.equal(out.responseAfterPublication.number,1);assert.ok(!JSON.stringify(out.responseAfterPublication).includes('private-'));
});
test('B56 existing file reply preserves source thread order and prior file evidence',()=>{
 const f=fixture(),first=run(f).commonWrite.bytes;
 f.board.file={status:'present',bytes:first,mtime:1001};
 f.body.command={kind:'new',subject:'next',message:'new',category:2};
 const second=run(f).commonWrite.bytes;f.board.file.bytes=second;
 f.body.command={kind:'reply',parentNo:1,rootNo:1,subject:'Re: 交易',message:'yes',category:3};
 const effect=run(f),posts=listStreetBoardPosts(effect.commonWrite.bytes);
 assert.deepEqual(posts.map(p=>p.no),[1,3,2]);assert.equal(posts[0].res,1);
 assert.equal(effect.expectedBoard.file.bytes,second);assert.equal(effect.expectedBoard.file.mtime,1001);
 assert.ok(posts.every(p=>!Object.hasOwn(p,'host')));
 f.body.command.rootNo=2;assert.throws(()=>run(f),/selected thread/);
});
test('B56 unknown or missing common data never becomes confirmed absence',()=>{
 const f=fixture();f.board.file={status:'unknown'};
 assert.deepEqual(run(f),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 delete f.board;assert.deepEqual(run(f),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 const g=fixture();g.board.file={status:'present',bytes:'',mtime:1001};assert.equal(run(g).responseAfterPublication.number,1);
 g.board.file.mtime=1002;assert.throws(()=>run(g),/invalid common file/);
});
test('B56 rejects foreign world, street, common namespace/version and target',()=>{
 for(const [k,v] of Object.entries({worldId:'w2',streetId:'s2',revision:3,observedAtSeconds:1000,namespace:'different',commonVersion:'old',sourceName:'bbslog-other'})){
   const f=fixture();f.board[k]=v;assert.throws(()=>run(f),/scope or version mismatch/);
 }
 const f=fixture();f.commonScope={namespace:'shared-standard',version:18};assert.throws(()=>run(f),/scope or version mismatch/);
});
test('B56 owner and client envelope cannot impersonate or inject server data',()=>{
 for(const [k,v] of Object.entries({worldId:'w2',streetId:'s2',revision:3,shopId:101,ownerName:'other'})){
   const f=fixture();f.actor[k]=v;assert.throws(()=>run(f),/owner/);
 }
 const f=fixture();f.body.expectedRevision=3;assert.throws(()=>run(f),/current committed/);
 for(const k of ['shopId','actor','commonVersion','serverMetadata','townTitle','transport','boardBytes']){
   const g=fixture();g.body[k]='fake';assert.throws(()=>run(g),/envelope/);
 }
 const g=fixture();g.body.command.host='fake';assert.throws(()=>parseAccountStreetBoardCommand(g.body),/normal board command/);
});
test('B56 measured source transport boundary, blank message and original review guard',()=>{
 const f=fixture();f.transport.bodyBytes=10240;assert.equal(run(f).ok,true);
 f.transport.bodyBytes=10241;assert.throws(()=>run(f),/transport limit/);
 f.transport.bodyBytes=0;assert.throws(()=>run(f),/transport limit/);
 f.transport.bodyBytes=500;f.body.command.message='\n';assert.throws(()=>run(f),/subject\/message required/);
 f.body.command.message='ok';f.reviewed={};assert.throws(()=>run(f),/trusted street post context/);
});
