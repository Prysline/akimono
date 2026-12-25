/** The message board all streets share, over the real platform. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {withStreet} from '../support/platform-street.mjs';

test('owners of two streets talk on one board',{timeout:300000},()=>withStreet(async({player,saves,restart,commonFile})=>{
 const one=player(1),far=player(2,'street-b'),bytes=()=>readFile(commonFile,'utf8');
 const view=async(p,selection)=>{const v=await p.pages.board(selection);assert.equal(v.kind,'ok');return v};
 const submit=async(p,command,code)=>{const before=await bytes(),r=await p.pages.submitBoard(command);
  if(code){assert.deepEqual([r.kind,r.code],['denied',code]);assert.equal(await bytes(),before)}else assert.equal(r.kind,'ok',JSON.stringify(r));return r.details?.number};
 const topic={kind:'new',subject:'開店',message:'第一行\n<b>不是標籤</b> https://example.test/a?x=1&y=2',category:1};
 await one.open();await far.open();assert.equal(await one.enter(),200);
 let v=await view(one,{});assert.deepEqual([v.rows,v.topicCount],[[],0]);const world=await saves();
 await submit(one,{...topic,message:' \n '},'BOARD_MESSAGE');await submit(one,{...topic,subject:'　'},'BOARD_SUBJECT');await submit(one,{...topic,kind:'reply',parentNo:1,rootNo:1},'BOARD_GONE');
 const no=await submit(one,topic);assert.equal(no,1);assert.deepEqual(await saves(),world);
 assert.equal(await far.enter(),200);v=await view(far,{});assert.deepEqual([v.rows[0].subjectText,v.rows[0].shopName,v.rows[0].town,v.rows[0].category,v.rows[0].isNew],['開店','第一小店','street-a',1,true]);
 v=await view(far,{rootNo:no,number:no});assert.equal(v.article.messageText,topic.message);assert.deepEqual(v.article.messageParts.map(p=>p.href??null),[null,'https://example.test/a?x=1&y=2']);assert.equal(v.replyDraft.subjectText,'Re: 開店');
 await submit(far,{kind:'reply',parentNo:no,rootNo:no,subject:'Re: 開店',message:'恭喜',category:3});await restart();assert.equal(await one.enter(),200);
 v=await view(one,{rootNo:no});assert.deepEqual(v.rows.map(r=>[r.number,r.depth,r.shopName,r.messageText]),[[1,0,'第一小店',topic.message],[2,1,'第二小店','恭喜']]);
 // Ten topics to a page; an answer lifts its topic to the top.
 for(let n=0;n<10;n++)await submit(one,{...topic,subject:'題'+n});v=await view(one,{page:10});assert.deepEqual([v.rows.length,v.topicCount,v.nextPage,v.previousPage],[2,11,null,0]);
 await submit(one,{kind:'reply',parentNo:2,rootNo:1,subject:'Re^2:開店',message:'謝謝',category:0});assert.deepEqual((await view(one,{})).rows.slice(0,3).map(r=>r.number),[1,2,13]);
 // Nothing the server knows about a connection is kept or shown.
 assert.ok(!(await bytes()).includes('127.0.0'));
 assert.equal((await one.game('board/article/1/99')).status,409);await submit(one,{...topic,message:'字'.repeat(2500)});
 for(const body of [{},{command:{...topic,category:11}},{command:{...topic,town:'x'}},{command:topic,shopId:100},{command:{...topic,message:'字'.repeat(4000)}}])assert.equal((await one.game('board/command',body)).status,400);
 assert.equal((await one.game('board/page/x')).status,404);
 await one.visit();assert.equal((await one.game('board')).status,401);assert.equal((await one.game('board/command',{command:topic})).status,401);
},{streets:['street-a','street-b']}));
