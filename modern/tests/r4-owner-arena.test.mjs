/** The arena through its own files: buying, racing and money, step by step. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ARENA_FILES,reviewOwnerArena,isArenaView,isArenaCommand,arenaViewMoves,stepOwnerArena,projectOwnerArena,readOwnerArena} from '../src/original-r4-owner-arena.mjs';
import {arenaSourceStrings,readAccountSources} from '../scripts/dev-local-account.mjs';
const review=reviewOwnerArena(arenaSourceStrings(await readAccountSources()));
const NOW=1_790_000_000,DAY=86400,streets=[{code:'street_a',label:'street-a',shops:[{id:100,name:'甲店'},{id:101,name:'乙店'}]},{code:'street_b',label:'street-b',shops:[{id:100,name:'丙店'}]}];
function arena(){
 const files=new Map();let seed=7,now=NOW;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const read=n=>files.has(n)?{status:'present',...files.get(n)}:{status:'absent'};
 const put=changes=>{for(const [n,f] of Object.entries(changes??{}))f===null?files.delete(n):files.set(n,f)};
 const at=(street,id)=>{const own=streets.find(t=>t.code===street);return {review,street,streets,read,random,now,actor:{shopId:id},
  world:{schema:'akimono.memory-world.v2',worldId:'w-'+street,streetId:street,revision:4,nowSeconds:NOW,shops:own.shops.map(s=>({id:s.id,status:1,name:'店主'+s.id,shopname:s.name,money:5_000_000}))}}};
 return {files,text:n=>files.get(n)?.bytes??'',
  wait(seconds){now+=seconds},
  step(street='street_a',id=100,known=streets){const c=stepOwnerArena({...at(street,id),streets:known});put(c);return c&&Object.keys(c).sort()},
  view(view,number=0,street='street_a',id=100){assert.ok(isArenaView(view,number));return readOwnerArena({...at(street,id),view,number})},
  act(command,street='street_a',id=100,money){assert.ok(isArenaCommand(command),JSON.stringify(command));const w=at(street,id);if(money!==undefined)w.world.shops[0].money=money;const r=projectOwnerArena({...w,command});put(r.changes);return r.refusal??'done'}};
}
const japanese=/[ぁ-ゖァ-ヺ]/;
test('three owners raise and race dragons; every fee and prize lands in a payment file',()=>{
 const a=arena();assert.deepEqual(a.step(),['dr-last']);assert.equal(a.step(),null);
 let v=a.view('ranch');assert.equal(v.forms[0].kind,'ranch-new');assert.match(v.forms[0].advice[0],/1,000,000 G/);
 assert.equal(a.act({kind:'dragon-new',name:'沒有牧場的龍',fm:0,dist:1}),'ranch');assert.equal(a.act({kind:'ranch-new',name:'太短'}),'name');assert.equal(a.act({kind:'ranch-new',name:'測試<b>牧場'}),'name');
 assert.equal(a.act({kind:'ranch-new',name:'甲店的大牧場'},'street_a',100,999999),'funds');
 const all=[['street_a',100,'甲'],['street_a',101,'乙'],['street_b',100,'丙']];
 for(const [street,id,n] of all){
  assert.equal(a.act({kind:'ranch-new',name:n+'店的大牧場'},street,id),'done');assert.equal(a.act({kind:'ranch-new',name:n+'店的大牧場'},street,id),'owned');
  for(let i=1;i<4;i++)assert.equal(a.act({kind:'dragon-new',name:n+'店的飛龍'+i,fm:i%2,dist:i-1},street,id),'done');
  assert.equal(a.act({kind:'dragon-new',name:n+'店的飛龍四',fm:0,dist:0},street,id),'capacity');
 }
 assert.equal(a.text('drapay-street_a'),['100\t-1000000','100\t-500000','100\t-500000','100\t-500000','101\t-1000000','101\t-500000','101\t-500000','101\t-500000',''].join('\n'));
 assert.equal(a.act({kind:'stable-new',name:'甲店的訓練房',emp:0}),'done');assert.equal(a.act({kind:'jockey-new',name:'甲店的騎師'}),'name');assert.equal(a.act({kind:'jockey-new',name:'甲店的好騎師'}),'done');assert.equal(a.act({kind:'stable-large',lar:1}),'done');assert.equal(a.act({kind:'stable-large',lar:1}),'early');
 v=a.view('ranch');assert.equal(v.tables[1].rows.length,3);const mine=v.tables[1].rows.map(r=>r.link.number);
 assert.equal(a.act({kind:'ent',dr:mine[0],ent:1}),'done');assert.equal(a.act({kind:'ent',dr:mine[0],ent:9}),'gone');assert.equal(a.act({kind:'ent',dr:mine[0],ent:1},'street_a',101),'gone');
 v=a.view('dragon',mine[0]);assert.deepEqual(v.forms.map(f=>f.kind),['ent','torace']);assert.equal(v.bars.length,9);assert.equal(v.tables[0].rows[0].cells[4],'甲店的訓練房');assert.equal(a.view('dragon',99),null);
 const race=dr=>({kind:'torace',dr,rcode:0,jock:0,str:2});
 assert.equal(a.act({...race(mine[0]),jock:1}),'done');assert.equal(a.act({...race(mine[1]),jock:1}),'jockey');assert.equal(a.act(race(mine[0])),'racing');assert.equal(a.act({kind:'retire',dr:mine[1],check:'retire'}),'retire');
 for(const [street,id] of all.slice(1))for(const r of a.view('ranch',0,street,id).tables[1].rows)assert.equal(a.act(race(r.link.number),street,id),'done');
 v=a.view('race');assert.equal(v.tables[0].rows.length,7);assert.ok(v.tables[0].rows.some(r=>r.cells[5]==='丙店的大牧場'));assert.equal(a.view('entries').tables[0].rows.length,7);
 // Follow the clock until the race is over; one page view is one step at most.
 const paid=()=>['street_a','street_b'].map(t=>a.text('drapay-'+t).split('\n').length).reduce((x,y)=>x+y),before=paid();let steps=0,trained=false,phases=new Set();
 while(!/獲得勝利/.test(a.text('dra-log0'))){
  a.wait(1800);
  // With a street missing, money steps wait and nothing is lost.
  const was=JSON.stringify([...a.files]);const held=a.step('street_a',100,streets.slice(0,1));if(held===null&&a.step()!==null){assert.notEqual(JSON.stringify([...a.files]),was);trained=true;steps++}else if(held)steps++;
  phases.add(a.text('dra-rd0')[0]);v=a.view('race');for(const p of v.commentary.flat())assert.ok(p.image||!japanese.test(p.text)&&!/[<>]/.test(p.text),p.text);assert.ok(steps<40);
 }
 assert.ok(trained);assert.deepEqual([...phases].sort(),['0','1','2','3','4']);assert.ok(paid()>=before+4);
 assert.match(a.text('dra-rd0'),/^0,1,[01]\n$/);assert.ok(v.commentary.length>20);assert.ok(v.commentary.flat().some(p=>/^dragon[12][1-5]$/.test(p.image)));
 const news=a.view('news');assert.match(news.news[0].text,/^「.店的飛龍\d」在若葉新龍中獲得勝利。$/);assert.equal(news.news[0].category,'賽龍');assert.ok(news.news.some(n=>n.text==='已開設新的牧場「丙店的大牧場」。'));assert.ok(news.news.every(n=>!japanese.test(n.text)));
 const winner=a.view('dragons').tables[0].rows[0];assert.match(winner.cells[10],/^[1-9]\d*萬$/);assert.match(winner.cells[11],/1$/);
 // Every page is in the frozen Chinese words, apart from two terms the
 // original catalog itself left in Japanese.
 for(const [view,n] of [['news',0],['race',0],['race',1],['entries',0],['ranch',0],['stable',0],['jockey',0],['dragon',mine[1]],['schedule',0],['dragons',0],['parents',0],['ranches',0],['stables',0],['jockeys',0]])
  for(const [street,id] of [['street_a',100],['street_b',100]]){const page=a.view(view,n,street,id);if(page){const left=JSON.stringify(page).replace(/\(スピード上昇\)/g,'');assert.ok(!japanese.test(left),view+' '+left.match(/.{0,20}[ぁ-ゖァ-ヺ].{0,20}/)?.[0]);}}
});
test('old dragons retire into breeding and a young one is born',()=>{
 const a=arena();a.step();a.act({kind:'ranch-new',name:'甲店的大牧場'});for(const fm of [0,1])a.act({kind:'dragon-new',name:'甲店的飛龍'+fm,fm,dist:1});
 // Only a prize of three millions opens the way to breeding.
 const f=a.files.get('dra-dr');f.bytes=f.bytes.split('\n').map(l=>{const c=l.split(',');if(c.length>1)c[25]='300';return c.join(',')}).join('\n');
 a.wait(6*DAY);const [mare,sire]=a.view('ranch').tables[1].rows.map(r=>r.link.number);
 assert.ok(a.view('dragon',mare).forms.some(x=>x.kind==='retire'));assert.equal(isArenaCommand({kind:'retire',dr:mare,check:'yes'}),false);
 for(const dr of [mare,sire])assert.equal(a.act({kind:'retire',dr,check:'retire'}),'done');
 let v=a.view('ranch');const dam=v.tables[1].rows[0];assert.equal(dam.link.view,'parent');
 v=a.view('parent',dam.link.number);assert.equal(v.forms[0].kind,'preg');const [father]=v.forms[0].fields.find(x=>x.name==='pr').options;
 assert.equal(a.act({kind:'preg',dr:dam.link.number,pr:father.value,name:'甲店的小飛龍'}),'done');assert.equal(a.act({kind:'preg',dr:dam.link.number,pr:father.value,name:'甲店的小飛龍'}),'breed');
 assert.equal(a.view('ranch').tables[1].rows[0].cells[0],'甲店的小飛龍');assert.equal(a.view('parents').tables[0].rows.length,2);assert.ok(!a.text('dra-log0').includes('undefined'));
});
test('only known pages and exact commands are taken',()=>{
 for(const [view,n] of [['race',2],['ranch',1],['dragon',0],['x',0],['__proto__',0],['news',-1],['news',1.5]])assert.equal(isArenaView(view,n),false,view+n);
 for(const c of [null,{},{kind:'x'},{kind:'__proto__'},{kind:'ranch-new'},{kind:'ranch-new',name:''},{kind:'ranch-new',name:'甲店的大牧場',extra:1},{kind:'stable-new',name:'甲店的訓練房',emp:6},{kind:'torace',dr:1,rcode:2,jock:0,str:0},{kind:'ent',dr:'1',ent:1},{kind:'jockey-new',name:'字'.repeat(201)}])assert.equal(isArenaCommand(c),false,JSON.stringify(c));
 assert.deepEqual(['news','race','dragon','schedule','entries'].map(arenaViewMoves),[true,true,true,false,false]);assert.equal(new Set(ARENA_FILES).size,13);
});
