/** The arena of all streets over the real platform, paid at the settlement. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {withStreet} from '../support/platform-street.mjs';
import {createFileCommonStore} from '../../src/platform/file-common-store.mjs';

test('owners race dragons and settle their fees',{timeout:600000},()=>withStreet(async({advance,player,saves,restart,commonFile})=>{
 const one=player(1),far=player(2,'street-b'),bytes=()=>readFile(commonFile,'utf8'),files=async()=>JSON.parse(await bytes()).files;
 const view=async(p,name,number)=>{const v=await p.pages.arena(name,number);assert.equal(v.kind,'ok',name);return v};
 const submit=async(p,command,code)=>{const before=await bytes(),r=await p.pages.submitArena(command);
  if(code){assert.deepEqual([r.kind,r.code],['denied',code]);assert.equal(await bytes(),before)}else assert.equal(r.kind,'ok',JSON.stringify(r))};
 const money=async()=>(await saves()).at(-1).shops[0].money;
 await one.open();await far.open();assert.equal(await one.enter(),200);
 // The first page starts the clock; the lists beside it only read.
 await view(one,'schedule');assert.ok(!Object.hasOwn(await files(),'dr-last'));const world=await saves();await view(one,'news');assert.ok(Object.hasOwn(await files(),'dr-last'));
 for(const [name,n] of [['race',0],['race',1],['entries',0],['ranch',0],['stable',0],['jockey',0],['dragons',0],['parents',0],['ranches',0],['stables',0],['jockeys',0]])await view(one,name,n);
 await submit(one,{kind:'ranch-new',name:'第一店的牧場'},'ARENA_FUNDS');await submit(one,{kind:'dragon-new',name:'第一店的飛龍',fm:0,dist:0},'ARENA_RANCH');assert.deepEqual(await saves(),world);
 // A prize from a race, as another street leaves it; both sides survive restarts.
 await restart(dir=>{const store=createFileCommonStore({directory:dir,mode:'open'});store.write('drapay-street_a',{bytes:'100\t5000000\n',mtime:1});store.close()});
 const start=await money();for(let i=0;i<5&&await money()<4e6;i++)await advance(9*3600);assert.ok(await money()>start+4.9e6);assert.ok(!Object.hasOwn(await files(),'drapay-street_a'));
 assert.equal(await one.enter(),200);await submit(one,{kind:'ranch-new',name:'第一店的牧場'});await submit(one,{kind:'ranch-new',name:'第一店的牧場'},'ARENA_OWNED');await submit(one,{kind:'dragon-new',name:'第一店的飛龍',fm:0,dist:0});
 const rich=await money();assert.ok(rich>4.9e6);assert.equal((await files())['drapay-street_a'].bytes,'100\t-1000000\n100\t-500000\n');
 await submit(one,{kind:'torace',dr:1,rcode:0,jock:0,str:0});await restart();assert.equal(await one.enter(),200);assert.equal(await far.enter(),200);
 const row=(await view(far,'race',0)).tables[0].rows[0];assert.equal(row.cells[1],'第一店的飛龍');assert.equal(row.cells[5],'第一店的牧場');assert.equal((await far.game('arena/dragon/1')).status,409);
 for(let i=0;i<5&&await money()>4.5e6;i++)await advance(9*3600);const paid=rich-await money();
 // Both payments, more than the larger one alone; subsidies of 100,000 may have come in.
 assert.ok(paid>1.05e6&&paid<1.6e6,String(paid));
 // Every page view moves the shared clock by at most one due step.
 assert.equal(await far.enter(),200);let news='';for(let i=0;i<12&&!/「第一店的牧場」/.test(news);i++)news=(await view(far,'news')).news.map(n=>n.text).join('\n');assert.match(news,/第一店的牧場/);
 for(const body of [{},{command:{kind:'x'}},{command:{kind:'ranch-new',name:'第一店的牧場',town:'x'}},{command:{kind:'ranch-new',name:'第一店的牧場'},shopId:100}])assert.equal((await far.game('arena/command',body)).status,400);
 assert.equal((await far.game('arena/race/2')).status,400);assert.equal((await far.game('arena/news/x')).status,404);
 await far.visit();assert.equal((await far.game('arena/news/0')).status,401);assert.equal((await far.game('arena/command',{command:{kind:'ranch-new',name:'第二店的牧場'}})).status,401);
},{streets:['street-a','street-b']}));
