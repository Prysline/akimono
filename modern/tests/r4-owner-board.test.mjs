/** The board's own rules are compared with Perl elsewhere (b95, b98, b99 and
 * r4-bulletin-boards); here the owner's commands and refusals around them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewOwnerBoard,isBoardCommand,readOwnerBoard,refuseOwnerBoard,projectOwnerBoard} from '../src/original-r4-owner-board.mjs';
const read=name=>readFileSync(new URL('./original-perl/'+name,import.meta.url),'utf8'),root=name=>readFileSync(new URL('../../'+name,import.meta.url),'utf8');
const review=reviewOwnerBoard({guildView:read('pinned-gd-bbs.cgi'),guildEdit:read('pinned-inc-gd-bbs.cgi'),guildMenu:read('pinned-inc-gd.cgi'),street:read('pinned-treebbs.cgi'),streetConfig:read('pinned-inc-treebbs.cgi'),
 streetEdit:read('pinned-inc-treebbs-edit.cgi'),streetView:read('pinned-inc-treebbs-view.cgi'),list:read('pinned-inc-treebbs-list.cgi'),all:read('pinned-inc-treebbs-all.cgi'),decoder:read('pinned-inc-dec.cgi'),sub:read('pinned-sub.cgi'),
 query:read('inc-func.cgi'),config:root('_config.cgi'),wis:{wis:read('pinned-wis.cgi'),menu:root('custom/inc-menu.cgi'),query:read('inc-func.cgi')},page:read('pinned-street-shop-page.cgi'),time:read('pinned-time.cgi')});
const world={schema:'akimono.memory-world.v2',worldId:'w',streetId:'s',revision:7,nowSeconds:1000000,shops:[{id:100,status:1,name:'owner',shopname:'甲店'}]};
const actor={worldId:'w',streetId:'s',revision:7,shopId:100,ownerName:'owner'},absent={status:'absent'};
const at=file=>({review,world,actor,file,nowSeconds:1000000}),topic={kind:'new',subject:'題',message:'文',category:1},present=bytes=>({status:'present',bytes,mtime:1000000});
test('a board command has one exact shape',()=>{
 assert.equal(isBoardCommand(topic),true);assert.equal(isBoardCommand({...topic,kind:'reply',parentNo:1,rootNo:1}),true);
 for(const c of [null,{...topic,kind:'reply'},{...topic,category:11},{...topic,shop:1},{...topic,kind:'delete'},{...topic,message:1}])assert.equal(isBoardCommand(c),false);
});
test('empty text and replies to a missing article are refused before the board is touched',()=>{
 const {bytes,number}=projectOwnerBoard({...at(absent),command:topic,label:'甲街'});assert.equal(number,1);
 const reply={...topic,kind:'reply',parentNo:1,rootNo:1};
 for(const [command,file,reason] of [[topic,absent,null],[{...topic,message:' \n　'},absent,'message'],[{...topic,subject:''},absent,'subject'],[reply,absent,'gone'],[reply,present(bytes),null],[{...reply,rootNo:2},present(bytes),'gone']])assert.equal(refuseOwnerBoard({command,file}),reason);
 const next=projectOwnerBoard({...at(present(bytes)),command:reply,label:'乙街'}),v=readOwnerBoard({...at(present(next.bytes)),selection:{view:'thread',page:0,rootNo:1}});
 assert.deepEqual(v.rows.map(r=>[r.number,r.depth,r.town]),[[1,0,'甲街'],[2,1,'乙街']]);
 // Addresses and host names stay empty in the shared file.
 assert.match(next.bytes,/^2<><>1000000<>\n/);
});
