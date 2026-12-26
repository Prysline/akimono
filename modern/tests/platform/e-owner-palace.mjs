/** Two owners share the king's task: the whole way from login to the signed
 * save and its replay is the real one. Only the start of a new shop is raised
 * in this process, because 20,000 points take days of trading. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const udon=process.env.E_STREET_RULE==='uron-street';
const sea=process.env.E_STREET_RULE==='watlas-street';
const stock=sea?[[15,100],[16,100],[87,1],[18,1000],[19,500]]:udon?[[18,500],[19,500],[31,500],[43,50],[55,50],[45,5000],[57,5000]]:[[57,600],[68,100],[31,2500],[41,500],[53,500],[47,500]];
let raised=0;
registerHooks({load(url,context,next){
 const loaded=next(url,context);if(!url.endsWith('/src/standard-street-model.mjs'))return loaded;
 const source=String(loaded.source).replace('const CORE_RANK = 5010;',()=>{raised++;return 'const CORE_RANK = 10000;'})
  .replace('  return {\n    id, status: 1,',text=>{raised++;return '  for(const [id,limit] of '+JSON.stringify(stock)+')item[id-1]=limit;\n'+text.replace('id, status: 1,','id, status: 1, profitstock: 500000,')});
 return {...loaded,source};
}});
const {withStreet}=await import('../support/platform-street.mjs');
const {sourceCommandDraws}=await import('../../src/local-source-command-draws.mjs');
const palaceProbe=fileURLToPath(new URL('../original-perl/original-r4-palace-multishop-probe.pl',import.meta.url));

test('two owners take turns with the task of the king',{timeout:300000},()=>{
 assert.equal(raised,2);
 return withStreet(async({advance,player,saves,restart})=>{
  const one=player(1),two=player(2);
  let compared=0;
  const give=async p=>{const {revision}=(await p.game('commerce')).body;return p.pages.completePalace({expectedRevision:revision})};
  const deliver=async(p,peer)=>{
   assert.equal(await p.enter(),200);
   const before=await p.pages.palace();assert.equal(before.kind,'ok');assert.equal(before.submissionAvailable,true);
   // The next task is drawn, so the same goods may be asked for once too often.
   if(!before.canComplete){assert.equal((await give(p)).code,'PALACE_STOCK');return before.mission.index}
   const result=await give(p);assert.equal(result.kind,'ok',JSON.stringify(result));
   assert.deepEqual([result.details.itemId,result.details.consumedCount,result.details.dignity],[before.mission.item.itemId,before.mission.count,before.dignity+1]);
   const after=await p.pages.palace();assert.equal(after.dignity,before.dignity+1);
   const [was,now]=await saves(),me=now.shops.find(s=>s.name===p.owner.ownerName);
   assert.equal(me.item[before.mission.item.itemId-1],before.mission.owned-before.mission.count);
   assert.deepEqual(now.shops.filter(s=>s.id!==me.id),was.shops.filter(s=>s.id!==me.id));
   // The frozen palace.cgi and palace-s.cgi, fed with the save before it.
   if(process.platform!=='win32'&&!udon&&!sea){
    const [sample]=sourceCommandDraws({world:was,kind:'complete-palace-mission',args:{shopId:me.id},count:1}),own=was.shops.find(s=>s.id===me.id);
    const o=JSON.parse(execFileSync('perl',[palaceProbe],{encoding:'utf8',input:JSON.stringify({shops:was.shops,town:before.mission.index?{evt:String(before.mission.index)}:{},actorId:me.id,sample,cachedPoint:own.point})}));
    assert.equal(o.drawCount,1);assert.equal(Number(o.town.evt),after.mission.index);compared++;
    const native=o.shops.find(s=>s.id===me.id);assert.deepEqual([me.item,me.dignity,me.money,me.rank,me.time],[native.item,native.dignity,native.money,native.rank,native.time].map(x=>Array.isArray(x)?x.map(Number):Number(x)));
   }
   if(peer){assert.equal(await peer.enter(),200);const seen=await peer.pages.palace();assert.equal(seen.mission.index,after.mission.index,'one task for the street')}
   assert.match(JSON.stringify((await p.pages.news()).rows),/小店達成了國王的使命/);
   return after.mission.index;
  };
  await one.open();await advance(301);
  // The first task is number 0; a street with one shop, a Turn, then two.
  assert.equal(await one.enter(),200);assert.equal((await one.pages.palace()).mission.index,0);
  let index=await deliver(one);await advance(400);
  assert.equal(await one.enter(),200);assert.equal((await one.pages.palace()).mission.index,index,'a Turn keeps the task');
  await two.open();assert.equal(await two.enter(),200);assert.equal((await two.pages.palace()).mission.index,index,'a registration keeps the task');
  // The newcomer outranks the first owner, so the saved rows are in another order.
  assert.equal((await two.pages.lord()).kind,'ok');assert.equal((await two.pages.army()).kind,'ok');
  await deliver(two,one);await deliver(one,two);await advance(400);index=await deliver(two,one);
  // A stale revision and a body with a foreign field change nothing.
  assert.equal(await two.enter(),200);const {revision}=(await two.game('commerce')).body;
  assert.equal((await two.game('palace/mission',{expectedRevision:revision-1})).status,409);
  assert.equal((await two.game('palace/mission',{expectedRevision:revision,shopId:100})).status,400);
  assert.equal((await two.game('commerce')).body.revision,revision);
  await restart();
  assert.equal(await two.enter(),200);assert.equal((await two.pages.palace()).mission.index,index,'the replayed save keeps the task');
  await advance(400);await deliver(two,one);
  // Handing in until the stock is gone ends with the original refusal.
  // One login for all of them: the platform allows only so many in a minute.
  assert.equal(await two.enter(),200);let refused;for(let n=0;n<60&&!refused;n++){const r=await give(two);if(r.kind!=='ok')refused=r}
  assert.equal(refused?.code,'PALACE_STOCK');assert.equal((await two.pages.palace()).canComplete,false);
  if(process.platform!=='win32'&&!udon&&!sea)assert.ok(compared>=2);
 });
});
