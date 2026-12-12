import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewBulletinBoards,projectGuildBoardPost,projectStreetBoardPost} from '../src/original-r4-bulletin-boards.mjs';
import {reviewAccountBoardScope,parseAccountGuildBoardCommand,materializeAccountGuildBoardEffect as post,describeAccountBoard as readBoard} from '../src/b-account-board-scope.mjs';
const read=p=>readFileSync(new URL('./original-perl/'+p,import.meta.url),'utf8');
const sources={guildView:read('pinned-gd-bbs.cgi'),guildEdit:read('pinned-inc-gd-bbs.cgi'),street:read('pinned-treebbs.cgi'),streetConfig:read('pinned-inc-treebbs.cgi'),streetEdit:read('pinned-inc-treebbs-edit.cgi'),streetView:read('pinned-inc-treebbs-view.cgi'),decoder:read('pinned-inc-dec.cgi'),sub:read('pinned-sub.cgi'),query:read('inc-func.cgi'),config:read('../../../_config.cgi')};
const review=reviewAccountBoardScope({...sources,guildMenu:read('pinned-inc-gd.cgi')});
const reviewed=reviewBulletinBoards(sources);
function fixture(kind='guild'){
 const shop={id:100,status:1,name:'甲',shopname:'甲店',guild:'alpha',icon:3,dignity:0,money:-3};
 const world={schema:'akimono.memory-world.v2',worldId:'w1',streetId:'s1',revision:4,nowSeconds:1000,shops:[shop,{id:101,status:0,name:'closed',shopname:'closed',guild:'alpha',icon:0},{id:102,status:1,name:'other',shopname:'other',guild:'beta',icon:1}]};
 const actor={worldId:'w1',streetId:'s1',revision:4,shopId:100,ownerName:'甲'};
 const commonScope={namespace:'shared-standard',version:'v17'};
 const board={worldId:'w1',streetId:'s1',revision:4,observedAtSeconds:1001,namespace:commonScope.namespace,commonVersion:commonScope.version,sourceName:kind==='guild'?'bbslog-alpha':'treelog',file:{status:'absent'}};
 return {review,world,actor,observedAtSeconds:1001,commonScope,board,townTitle:'標準街',body:{expectedRevision:4,command:{kind:'guild-post',message:'交易 & <木刀>'}}};
}
const asRead=(f,boardKind='guild')=>({...f,body:{expectedRevision:4,boardKind}});
test('B57 normal guild member including forming state derives own board and exact source bytes',()=>{
 const f=fixture(),before=structuredClone(f.world),e=post(f);
 const expected=projectGuildBoardPost({reviewed,actor:f.world.shops[0],definition:{code:'alpha'},boardBytes:'',nowSeconds:1001,townTitle:f.townTitle,message:f.body.command.message});
 assert.equal(e.commonWrite.bytes,expected.boardBytes);assert.equal(e.commonWrite.sourceName,'bbslog-alpha');
 assert.equal(e.committable,false);assert.equal(e.dataWrite,false);assert.deepEqual(e.logCalls,[]);
 assert.deepEqual(f.world,before);assert.deepEqual(e.expectedBoard,f.board);assert.notEqual(e.expectedBoard,f.board);
 assert.deepEqual(e.stages,['source-data-read','source-check-user','source-read-guild','source-board-read','source-duplicate-check','source-common-lock','source-board-reread','source-stage-write','source-stage-close','source-common-publish','source-common-unlock','source-board-read-after-publish']);
 assert.deepEqual(e.responseAfterPublication,{ok:true,code:'GUILD_BOARD_POSTED',shopId:100,guild:'alpha',number:1});
});
test('B57 preserves source duplicate strict 900s, length and twenty rows',()=>{
 const f=fixture();f.board.file={status:'present',bytes:post(f).commonWrite.bytes,mtime:1001};
 f.observedAtSeconds=f.board.observedAtSeconds=1900;assert.throws(()=>post(f),/duplicate/);
 f.observedAtSeconds=f.board.observedAtSeconds=1901;assert.equal(post(f).ok,true);
 f.body.command.message='x'.repeat(181);assert.throws(()=>post(f),/message length/);
 for(let i=0;i<21;i++){f.body.command.message='message '+i;f.board.file.bytes=post(f).commonWrite.bytes;}
 const rows=readBoard(asRead(f)).rows;assert.equal(rows.length,20);assert.equal(rows[0].messageText,'message 20');assert.equal(rows.at(-1).messageText,'message 1');
});
test('B57 exact member scope rejects guest, closed, foreign owner and forged guild selection',()=>{
 const a=fixture();a.world.shops[0].guild='';assert.throws(()=>post(a),/membership/);assert.throws(()=>readBoard(asRead(a)),/membership/);
 const b=fixture();b.actor.shopId=101;b.actor.ownerName='closed';assert.throws(()=>post(b),/active owner/);
 const c=fixture();c.actor.shopId=102;c.actor.ownerName='other';assert.throws(()=>post(c),/scope or version/);
 const d=fixture();d.actor.streetId='s2';assert.throws(()=>post(d),/owner scope/);
 const e=fixture();e.body.command.guild='beta';assert.throws(()=>parseAccountGuildBoardCommand(e.body),/exact guild/);
 const q=asRead(fixture());q.body.guild='beta';assert.throws(()=>readBoard(q),/exact board read/);
});
test('B57 common file status, mtime and exact version fail closed for reads and writes',()=>{
 const f=fixture();f.board.file={status:'unknown'};assert.deepEqual(post(f),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});assert.deepEqual(readBoard(asRead(f)),{ok:false,code:'ACCOUNT_TRANSITION_NOT_REVIEWED'});
 delete f.board;assert.equal(post(f).ok,false);
 for(const [k,v] of Object.entries({worldId:'w2',streetId:'s2',revision:3,observedAtSeconds:1000,namespace:'other',commonVersion:'old',sourceName:'bbslog-beta'})){
   const g=fixture();g.board[k]=v;assert.throws(()=>post(g),/scope or version/);assert.throws(()=>readBoard(asRead(g)),/scope or version/);
 }
 const h=fixture();h.board.file={status:'present',bytes:'',mtime:1002};assert.throws(()=>readBoard(asRead(h)),/file evidence/);
 h.board.file.mtime=1001;assert.deepEqual(readBoard(asRead(h)).rows,[]);
});
test('B57 guild read DTO is ordered plain text, includes source admin row but no raw common bytes',()=>{
 const f=fixture();const e=post(f);f.board.file={status:'present',bytes:e.commonWrite.bytes+'999,20,0,0,notice &lt;b&gt;,7\n',mtime:1001};
 const v=readBoard(asRead(f));assert.deepEqual(v.rows.map(r=>r.number),[1,7]);
 assert.equal(v.rows[0].messageText,'交易 & <木刀>');assert.equal(v.rows[0].shopName,'甲店');
 assert.equal(v.rows[1].shopName,'★管理者');assert.equal(v.rows[1].ownerName,null);assert.equal(v.rows[1].messageText,'notice <b>');
 assert.equal(v.submissionAvailable,false);assert.ok(!Object.hasOwn(v,'expectedBoard'));assert.ok(!Object.hasOwn(v,'commonWrite'));
});
test('B57 street read DTO strips private host/address and preserves literal escaped markup and breaks',()=>{
 const f=fixture('street');
 const e=projectStreetBoardPost({reviewed,actor:f.world.shops[0],boardBytes:'',nowSeconds:1001,townTitle:'標準街',serverMetadata:{host:'secret-host',addr:'secret-addr'},command:{kind:'new',subject:'<script>',message:'a\n<br>&lt;',category:8}});
 f.board.file={status:'present',bytes:e.boardBytes,mtime:1001};
 const v=readBoard(asRead(f,'street'));assert.equal(v.rows[0].subjectText,'<script>');assert.equal(v.rows[0].messageText,'a\n<br>&lt;');
 assert.equal(v.rows[0].parentNo,null);assert.equal(v.rows[0].category,8);assert.equal(v.guild,null);
 assert.ok(!JSON.stringify(v).includes('secret-'));assert.ok(!Object.hasOwn(v.rows[0],'host'));
});
test('B57 read review and stale revision are mandatory; malformed wire is not displayed',()=>{
 const f=fixture();f.review={};assert.throws(()=>readBoard(asRead(f)),/source review/);
 assert.throws(()=>reviewAccountBoardScope({...sources,guildMenu:'changed'}),/source drift/);
 const g=asRead(fixture());g.body.expectedRevision=3;assert.throws(()=>readBoard(g),/current committed/);
 const h=fixture();h.board.file={status:'present',bytes:'1001,3,town,100,broken,1\n',mtime:1001};assert.throws(()=>readBoard(asRead(h)),/author row/);
});
