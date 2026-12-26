/** Letters between owners of two streets over the real platform. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';

// Ordinary goods of the street: on the sea street salt,
// which a settlement never gives as a prize.
const GOODS=process.env.E_STREET_RULE==='watlas-street'?64:31;

// Something to post: new shops start with forty of item 31.
registerHooks({load(url,context,next){
 const loaded=next(url,context);if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 return {...loaded,source:String(loaded.source).replace('  return {\n    id, status: 1,',text=>'  item['+(GOODS-1)+']=40;\n'+text)};
}});
const {withStreet}=await import('../support/platform-street.mjs');

test('owners of two streets write to each other',{timeout:300000},()=>withStreet(async({advance,player,saves,restart,commonFile})=>{
 const one=player(1),two=player(2),far=player(2,'street-b'),bytes=()=>readFile(commonFile,'utf8');
 const view=async p=>{const v=await p.pages.mail();assert.equal(v.kind,'ok');return v};
 const submit=async(p,command,code)=>{const before=await bytes(),r=await p.pages.submitMail(command);
  if(code){assert.deepEqual([r.kind,r.code],['denied',code]);assert.equal(await bytes(),before)}else assert.equal(r.kind,'ok',JSON.stringify(r));return r.details};
 const letter={kind:'send',toTown:'street_b',toId:100,title:'問候',msg:"你好, 'B' 街"};
 await one.open();await far.open();assert.equal(await one.enter(),200);
 let v=await view(one);assert.deepEqual([v.inbox,v.sent,v.unread,v.remaining],[[],[],0,5]);
 assert.deepEqual(v.streets,[{code:'street_a',label:'street-a',shops:[{id:100,name:'第一小店'}]},{code:'street_b',label:'street-b',shops:[{id:100,name:'第二小店'}]}]);
 const world=await saves();
 await submit(one,{...letter,toId:101},'MAIL_RECIPIENT');await submit(one,{...letter,toTown:'street_c'},'MAIL_RECIPIENT');await submit(one,{...letter,msg:''},'MAIL_EMPTY');
 await submit(one,{...letter,msg:'字'.repeat(401)},'MAIL_LENGTH');await submit(one,letter);
 // Letters live outside the street: its save is the same as before.
 assert.deepEqual(await saves(),world);
 v=await view(one);assert.deepEqual([v.remaining,v.sent.length,v.sent[0].unread,v.sent[0].peer.name,v.sent[0].msg],[4,1,true,'第二小店','你好   B  街']);assert.deepEqual(v.inbox,[]);
 // The same shop number on the other street is another owner.
 assert.equal(await far.enter(),200);v=await view(far);assert.deepEqual([v.unread,v.inbox[0].title,v.inbox[0].peer.name,v.inbox[0].peer.streetLabel],[1,'問候','第一小店','street-a']);
 await restart();assert.equal(await far.enter(),200);assert.equal((await submit(far,{kind:'inbox'})).count,1);assert.deepEqual([(await view(far)).unread,(await view(far)).inbox.length],[0,1]);
 await submit(far,{...letter,toTown:'street_a',title:'',msg:'回信'});assert.equal(await one.enter(),200);v=await view(one);assert.deepEqual([v.inbox[0].title,v.sent[0].unread],['（未命名）',false]);
 await submit(one,{kind:'delete',mailbox:'inbox',numbers:[v.sent[0].no]},'MAIL_GONE');await submit(one,{kind:'delete',mailbox:'inbox',numbers:[v.inbox[0].no]});
 for(let n=0;n<4;n++)await submit(one,{...letter,title:'第'+n+'封'});await submit(one,letter,'MAIL_CAPACITY');
 v=await view(one);await submit(one,{kind:'delete',mailbox:'sent',numbers:v.sent.map(r=>r.no)});v=await view(one);assert.deepEqual([v.sent,v.remaining],[[],5]);
 // A parcel can announce itself; the notice disappears once it was read.
 await two.open();assert.equal(await one.enter(),200);
 const {revision}=(await one.game('commerce')).body,price=Number((await one.pages.dwarf()).items.find(o=>o.value===GOODS).label.match(/@￥([\d,]+)/)[1].replaceAll(',',''));
 const parcel={kind:'new',toId:101,itemId:GOODS,count:1,price,unit:false,notice:true};
 const posted=await one.pages.submitDwarf({expectedRevision:revision,command:parcel});assert.equal(posted.kind,'ok',JSON.stringify(posted));
 assert.equal(await two.enter(),200);v=await view(two);assert.deepEqual([v.unread,v.inbox[0].title,v.inbox[0].peer.name,v.inbox[0].msg],[1,'宅急便通知到貨通知','(宅急便通知)','這是矮人宅急便。來自第一小店的包裹已送達，請查收。']);
 assert.equal((await two.pages.dwarf()).incoming.length,1);await submit(two,{kind:'inbox'});assert.deepEqual((await view(two)).inbox,[]);
 // Without the notice nobody gets a letter.
 assert.equal(await one.enter(),200);const box=await bytes();
 assert.equal((await one.pages.submitDwarf({expectedRevision:(await one.game('commerce')).body.revision,command:{...parcel,notice:false}})).kind,'ok');assert.equal(await bytes(),box);
 await submit(one,letter);assert.equal(await far.enter(),200);assert.equal((await view(far)).unread,1);assert.equal(await one.enter(),200);
 // Bad requests, a visitor, and letters that grew old.
 for(const body of [{},{command:{kind:'read'}},{command:{...letter,extra:1}},{command:letter,shopId:100},{command:{kind:'delete',mailbox:'sent',numbers:[]}}])assert.equal((await one.game('mail/command',body)).status,400);
 await one.visit();assert.equal((await one.game('mail')).status,401);assert.equal((await one.game('mail/command',{command:letter})).status,401);
 await advance(172900);assert.equal(await far.enter(),200);assert.deepEqual((await view(far)).inbox,[]);
}, {streets:['street-a','street-b']}));
