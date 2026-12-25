// Whole turns of the udon street, each compared with the original program.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {URON_STREET_PROFILE as profile} from '../src/uron-street-profile.mjs';
import {reviewUronStreetTurn} from '../src/uron-street-turn-rules.mjs';
import {projectR4StreetTurnCandidate} from '../src/original-r4-street-turn.mjs';
import {reviewR4SortedPreEvent} from '../src/original-r4-sorted-pre-event.mjs';
import {reviewR4HashPolicy} from '../src/original-r4-perl-hash-replay.mjs';
import {reviewOriginalSoloPeriodPhaseChain} from '../src/original-period-solo-chain.mjs';
import {reviewR4CloseArchiveHash} from '../src/original-r4-close-archive-hash.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
const at=p=>new URL(p,import.meta.url),read=p=>normalizeLocalSourceText(readFileSync(at(p),'utf8')),core=n=>read('original-perl/'+n);
const src={itemDsl:read('../streets/uron/custom/inc-item-data.cgi'),rebelDsl:read('../streets/uron/custom/inc-rebel-data.cgi'),turnSource:read('../streets/uron/custom/inc-turn.cgi'),
 standardTurnSource:core('inc-turn.cgi'),compilerSource:core('inc-makeitem.cgi'),showcaseSource:core('sc-s.cgi'),configSource:read('../../_config.cgi'),
 readSource:core('inc-func.cgi'),writeSource:core('write.cgi'),detailSource:core('core-detail.cgi'),periodSource:core('period.cgi'),adminSource:core('core-inc-admin-func.cgi'),userSource:core('pinned-user.cgi')};
const rules=reviewUronStreetTurn(src),stable={stableSingleSource:true};
const common={rules,reviewedR4:reviewR4SortedPreEvent(src,stable),reviewedHash:reviewR4HashPolicy(src,profile),reviewedCloseHash:reviewR4CloseArchiveHash(src,profile),
 reviewedPeriod:reviewOriginalSoloPeriodPhaseChain({...src,model:rules.model,originalAddItemSource:core('use.cgi'),bootstrapMeta:'500000,100,,0,0:0:0:0:5001:0:5001:0:0:2000:0',
  compiledLimits:rules.limits.map(l=>l.limit),includeReviewedDignity:true,includeReviewedShopExpiry:true,includeReviewedSaleTax:true,includeReviewedActualCloseShop:true},stable,profile)};
const START=1000000,sellable=Object.keys(rules.goods.saleRules).map(Number);
let state=11;const next=()=>{state=(state+0x6D2B79F5)>>>0;let x=Math.imul(state^state>>>15,state|1);x^=x+Math.imul(x^x>>>7,x|61);return Math.floor(((x^x>>>14)>>>0)/4294967296*1000000);},pick=n=>next()%n;
const town={leader:0,money:0,in:0,out:0,develop:5001,devem:0,safety:5001,safem:0,army:0,robina:2000,robinb:0};
function shop(i,fields={}){
 const n=pick(8)+1,showcase=Array.from({length:n},()=>pick(6)?sellable[pick(sellable.length)]:0),item=rules.limits.map(l=>pick(3)?0:Math.trunc(l.limit*pick(4)/3));
 for(const id of showcase)if(id&&pick(4))item[id-1]=pick(rules.limits[id-1].limit+1);
 item[62]=[0,1500,9990][pick(3)];item[64]=pick(4);for(const id of [10,77,80,81,82,83])item[id-1]=pick(2);
 return {id:100+i,name:'owner'+i,shopname:'麵店'+i,pass:'',comment:'',remoteaddr:'',icon:'',guild:'',job:['','udon','man','black'][pick(4)],blocklogin:'',nocheckip:'',
  status:1,rank:500+pick(9501),money:pick(2000000)-100000,time:START-pick(200000),lastlogin:START+4000000,foundation:1,dignity:pick(3)*17,taxmode:0,trush:pick(5000),drmoney:0,
  saletoday:pick(900000),saleyesterday:pick(9),paytoday:pick(400000),payyesterday:pick(9),taxtoday:0,taxyesterday:0,costtoday:pick(9000),costyesterday:0,profitstock:pick(3000000)-500000,
  rankingcount:pick(3),rankingyesterday:pick(4)?i+1:0,item,showcasecount:n,showcase,price:showcase.map(id=>id?Math.max(1,Math.trunc(rules.goods.saleRules[id].unitPrice*(pick(13)+6)/10)):0),
  itemtoday:{},itemyesterday:{34:3},exp:{8:900,83:4},user:pick(3)?{black:String(pick(80)),udon:'手打麵',soba:'山藥:麵',udoncnt:3}:{},...fields};
}
const world=(name,shops,events={})=>{
 const wholesale=rules.limits.map(l=>Math.trunc(Math.abs(l.wslimit)*pick(4)/4));
 return {schema:'akimono.memory-world.v2',worldId:name,streetId:'uron-street',revision:3,nowSeconds:START,events:null,shops,
  market:{sourceWriteShape:'whole-store-83',wholesale,sparseWrittenSlots:wholesale.map((_,i)=>i),originalWholesaleCsv:wholesale.join(',')},
  period:{state:'x',dtPeople:500000,settledCount:0,lastSettledBoundarySeconds:null,town,eventState:events}};
};
const run=(runs,seed)=>new Promise((resolve,reject)=>{
 const child=execFile('perl',['original-uron-full-turn.pl'],{cwd:fileURLToPath(at('original-perl/')),encoding:'utf8',maxBuffer:1<<28,env:{...process.env,PERL_HASH_SEED:seed,PERL_PERTURB_KEYS:'0'}},(e,out,err)=>e?reject(new Error(err||e.message)):resolve(JSON.parse(out)));
 child.stdin.end(JSON.stringify({runs}));
});
// The original compiler doubles each space of a function and narrows wide
// ones; a page shows any run of them as one.
const shown=logs=>logs.map(([a,b,m])=>[a,b,m.replace(/\s+/g,' ')]),seen=new Set();
async function compare(w,seconds){
 const before=structuredClone(w),r=projectR4StreetTurnCandidate({world:w,exactSeconds:seconds,...common}),slices=r.evidence.slices;assert.deepEqual(w,before);
 const [p]=await run([{start:START,now:START+seconds,people:w.period.dtPeople,town:w.period.town,market:w.market.originalWholesaleCsv,events:Object.entries(w.period.eventState).flat().join(','),shops:w.shops,
  samples:slices.flatMap(s=>s.draws.map((n,i)=>[n,s.ranges[i]]))}],r.evidence.seed),label=w.worldId;
 assert.deepEqual(shown(slices.flatMap(s=>[...s.itemTurnLogs,...(s.settlement?.logs??[]),...s.eventLogs])),shown(p.logs),label+' logs');
 assert.equal(r.evidence.drawsUsed,p.used,label+' samples');assert.deepEqual(r.market.wholesale,p.market,label);assert.deepEqual(r.period.eventState,p.events,label);
 assert.equal(r.period.dtPeople,p.people);assert.deepEqual(Object.fromEntries(Object.keys(p.town).map(k=>[k,r.period.town[k]])),p.town,label);assert.deepEqual(r.shops.map(s=>s.id),p.shops.map(s=>s.id));
 r.shops.forEach((s,i)=>{for(const [k,v] of Object.entries(p.shops[i]))
  if(k==='costtoday')assert.ok(Math.abs(s[k]-v)<=Math.abs(v)*1e-12+1e-9,label+' '+k);else assert.deepEqual(typeof v==='number'?s[k]??0:s[k],v,label+' shop '+s.id+' '+k);});
 assert.equal(r.closures.length,p.closed.length);
 for(const s of slices)for(const [,,m] of [...s.itemTurnLogs,...s.eventLogs])seen.add(m);
 return r;
}
test('turns of one or several udon shops match the original program',async()=>{
 const events=[{},{happy:START+90000,'udon-boom':START+50000,'plusup-katuo':START+300000},{'soba-boom':START+100,'plusup-tyouzame':START+200000}];
 await Promise.all([1,60,301,3600,25999].flatMap((seconds,i)=>[1,6].map(n=>compare(world('short-'+seconds+'-'+n,Array.from({length:n},(_,k)=>shop(k)),events[(i+n)%3]),seconds))));
});
test('settlements, prizes and every udon event match the original program',async()=>{
 const long=await Promise.all(['a','b','c','d'].map((n,i)=>compare(world('long-'+n,Array.from({length:[1,4,12,23][i]},(_,k)=>shop(k)),i%2?{happy:START+500000}:{}),[26000,400000,900000,604800][i])));
 assert.deepEqual(long.map(r=>r.period.settledCount),[1,3,7,5]);
 for(const text of ['彩卷的開獎','補助金','雜誌上介紹','偷了','強盜','招財貓','洗碗機','汽車','難聞的氣味','話題','時間漩渦','孵出了鵝'])assert.ok([...seen].some(m=>m.includes(text)),'never seen: '+text);
});
test('an absent owner loses the udon shop and its own noodle names are archived',async()=>{
 const gone={lastlogin:START-604800,user:{black:12,udon:'手打麵',soba:'山藥:麵',udoncnt:3}};
 const r=await compare(world('absent',[shop(0,gone),shop(1),shop(2,gone)]),200000);
 assert.deepEqual(r.closures.map(c=>c.shopId).sort(),[100,102]);assert.match(r.closures[0].effect.archived,/山藥:麵/);
});
test('the udon rules open no other street and other rules are refused',()=>{
 const w=world('x',[shop(0)]);
 assert.throws(()=>projectR4StreetTurnCandidate({world:{...w,streetId:'standard-street'},exactSeconds:60,...common}),/stable street/);
 assert.throws(()=>projectR4StreetTurnCandidate({world:w,exactSeconds:60,...common,rules:{...rules}}),/stable street/);
});
