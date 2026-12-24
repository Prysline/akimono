import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {reviewOriginalPalaceRules,materializeAccountPalaceMissionEffect,parseAccountPalaceMissionCommand,PALACE_COMMAND} from '../src/original-r4-palace-mission.mjs';
import {reviewTownFiles} from '../src/original-r4-town-files.mjs';
import {sourceCommandDraws} from '../src/local-source-command-draws.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
const read=p=>normalizeLocalSourceText(readFileSync(new URL(p,import.meta.url),'utf8'));
const sources={viewSource:read('./original-perl/pinned-palace.cgi'),handlerSource:read('./original-perl/pinned-palace-s.cgi'),configSource:read('../../custom/inc-palace.cgi'),readSource:read('./original-perl/inc-func.cgi')};
const reviewed=reviewOriginalPalaceRules(sources);
const townReview=reviewTownFiles({custom:read('./original-perl/pinned-custom.cgi'),read:sources.readSource,write:read('./original-perl/write.cgi')});
const probe=fileURLToPath(new URL('./original-perl/original-r4-palace-multishop-probe.pl',import.meta.url));
const shop=(id,n=300,rank=10000)=>{const item=Array(79).fill(0);item[56]=n;return {id,status:1,name:'Owner'+id,shopname:'Shop'+id,item,dignity:0,rank,profitstock:500000,saletoday:0,taxtoday:0,paytoday:0,rankingcount:0,point:999999};};
const closed={id:101,status:0,archive:{money:7}};
const base=()=>({reviewed,townReview,world:{schema:'akimono.memory-world.v2',worldId:'w',streetId:'s',revision:9,nowSeconds:1000000,events:null,shops:[shop(100),closed,shop(102)]},
 actor:{worldId:'w',streetId:'s',revision:9,shopId:100,ownerName:'Owner100'},town:{dominion:'red'},body:{expectedRevision:9,command:{kind:PALACE_COMMAND}}});
const draw=x=>sourceCommandDraws({world:x.world,kind:PALACE_COMMAND,args:{shopId:x.actor.shopId},count:1})[0];
function oracle(x){
 const shops=x.world.shops.filter(s=>s.status===1),actorId=x.actor.shopId;
 return JSON.parse(execFileSync('perl',[probe],{input:JSON.stringify({shops,town:x.town,actorId,sample:draw(x),cachedPoint:shops.find(s=>s.id===actorId).point}),encoding:'utf8',timeout:30000}));
}
test('B42 stable owner consumes only own task stock, preserves closed rows/town and exact source draw',()=>{
 for(const id of [100,102]){
  const x=base();x.actor={...x.actor,shopId:id,ownerName:'Owner'+id};
  const before=structuredClone({world:x.world,town:x.town}),a=materializeAccountPalaceMissionEffect(x),o=oracle(x);
  assert.deepEqual(a.shops.filter(s=>s.status===1),o.shops);assert.deepEqual(a.shops[1],closed);
  assert.deepEqual(a.town,o.town);assert.deepEqual(a.expectedTown,x.town);assert.equal(o.drawCount,1);assert.deepEqual(a.drawRanges,[6]);
  assert.deepEqual(a.logCalls.map(([a,b,m])=>[a,b,m.key]),o.logs);
  assert.deepEqual(a.logCalls[0][2].args,['Shop'+id]);assert.equal(a.receipt.nextMissionIndex,Math.floor(draw(x)*6/1000000));
  assert.equal(a.committable,false);assert.equal(a.dataWrite,true);assert.deepEqual(a.stages,['push-log','renew-log','data-write','commit-request','unlock']);
  assert.deepEqual(materializeAccountPalaceMissionEffect(x),a);assert.deepEqual({world:x.world,town:x.town},before);
 }
});
test('B42 point and own inventory refusals match original zero draws, no peer stock or cached point',()=>{
 for(const row of [shop(100,300,4999),shop(100,299)]){
  const x=base();x.world.shops[0]=row;
  const o=oracle(x);assert.equal(o.drawCount,0);assert.equal(o.trace.includes('commit-request'),false);
  assert.throws(()=>materializeAccountPalaceMissionEffect(x),/20000|inventory insufficient/);
 }
});
test('B42 stable actor, revision, strict request and exact one-draw policy',()=>{
 const x=base();
 for(const patch of [{actor:{...x.actor,shopId:101}},{actor:{...x.actor,ownerName:'Owner102'}},{actor:{...x.actor,revision:8}},{body:{...x.body,shopId:102}},{body:{...x.body,command:{kind:PALACE_COMMAND,sample:0}}}])
 assert.throws(()=>materializeAccountPalaceMissionEffect({...x,...patch}));
 assert.deepEqual(parseAccountPalaceMissionCommand(x.body),x.body);
 for(const args of [{shopId:0},{shopId:100,randomDraws:[0]},{}])assert.throws(()=>sourceCommandDraws({world:x.world,kind:PALACE_COMMAND,args,count:1}));
 assert.throws(()=>sourceCommandDraws({world:x.world,kind:PALACE_COMMAND,args:{shopId:100},count:2}));
});
