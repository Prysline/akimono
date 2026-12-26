// Whole turns of the sea street, with its towns and seas, each compared with the original program.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {WATLAS_STREET_PROFILE as profile} from '../src/watlas-street-profile.mjs';
import {reviewWatlasStreetTurn} from '../src/watlas-street-turn-rules.mjs';
import {projectR4StreetTurnCandidate} from '../src/original-r4-street-turn.mjs';
import {reviewR4SortedPreEvent} from '../src/original-r4-sorted-pre-event.mjs';
import {reviewR4HashPolicy} from '../src/original-r4-perl-hash-replay.mjs';
import {reviewOriginalSoloPeriodPhaseChain} from '../src/original-period-solo-chain.mjs';
import {reviewR4CloseArchiveHash} from '../src/original-r4-close-archive-hash.mjs';
import {reviewR4StreetArena} from '../src/original-r4-street-turn.mjs';
import {reviewR4StreetGuild,writeGuildFile,writeGuildLedger,parseGuildLedger} from '../src/original-r4-street-guild.mjs';
import {reviewR4StreetLord,EMPTY_ARMY_FILE} from '../src/original-r4-street-lord.mjs';
import {parseArmyFile} from '../src/original-r4-army-files.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
const at=p=>new URL(p,import.meta.url),read=p=>normalizeLocalSourceText(readFileSync(at(p),'utf8')),core=n=>read('original-perl/'+n);
const src={itemDsl:read('../streets/watlas/custom/inc-item-data.cgi'),rebelDsl:read('../streets/watlas/custom/inc-rebel-data.cgi'),turnSource:core('inc-turn.cgi'),
 standardTurnSource:core('inc-turn.cgi'),compilerSource:core('inc-makeitem.cgi'),showcaseSource:core('sc-s.cgi'),configSource:read('../../_config.cgi'),
 readSource:core('inc-func.cgi'),writeSource:core('write.cgi'),detailSource:core('core-detail.cgi'),periodSource:core('period.cgi'),adminSource:core('core-inc-admin-func.cgi'),userSource:core('pinned-user.cgi')};
const rules=reviewWatlasStreetTurn(src),stable={stableSingleSource:true};
const common={rules,reviewedR4:reviewR4SortedPreEvent(src,stable),reviewedHash:reviewR4HashPolicy(src,profile),reviewedCloseHash:reviewR4CloseArchiveHash(src,profile),
 reviewedPeriod:reviewOriginalSoloPeriodPhaseChain({...src,model:rules.model,originalAddItemSource:core('use.cgi'),bootstrapMeta:'500000,100,,0,0:0:0:0:5001:0:5001:0:0:2000:0',
  compiledLimits:rules.limits.map(l=>l.limit),includeReviewedDignity:true,includeReviewedShopExpiry:true,includeReviewedSaleTax:true,includeReviewedActualCloseShop:true},stable,profile)};
const arenaReview={reviewedArena:reviewR4StreetArena({periodSource:src.periodSource,funcSource:src.readSource})},lordReview={reviewedLord:reviewR4StreetLord({...src,compiledCatalog:rules.eventCatalog},profile)};
const guildReview={reviewedGuild:reviewR4StreetGuild({guildSource:core('pinned-guild.cgi'),guildsubSource:core('pinned-guildsub.cgi'),periodSource:src.periodSource})};
const guildDefinition=([,shortname,dealrate,feerate])=>'name=正式'+shortname+'\nshortname='+shortname+'\ndealrate='+dealrate+'\nfeerate='+feerate+'\nmember=會員\n';
const START=1000000,sellable=Object.keys(rules.goods.saleRules).map(Number);
let state=11;const next=()=>{state=(state+0x6D2B79F5)>>>0;let x=Math.imul(state^state>>>15,state|1);x^=x+Math.imul(x^x>>>7,x|61);return Math.floor(((x^x>>>14)>>>0)/4294967296*1000000);},pick=n=>next()%n;
const town={leader:0,money:0,in:0,out:0,develop:5001,devem:0,safety:5001,safem:0,army:0,robina:2000,robinb:0};
function shop(i,fields={}){
 const n=pick(8)+1,showcase=Array.from({length:n},()=>pick(6)?sellable[pick(sellable.length)]:0),item=rules.limits.map(l=>pick(3)?0:Math.trunc(l.limit*pick(4)/3));
 for(const id of showcase)if(id&&pick(4))item[id-1]=pick(rules.limits[id-1].limit+1);
 for(let id=26;id<=37;id++)item[id-1]=pick(2);
 return {id:100+i,name:'owner'+i,shopname:'商館'+i,pass:'',comment:'',remoteaddr:'',icon:'',guild:'',job:['',...profile.jobs][pick(6)],blocklogin:'',nocheckip:'',
  status:1,rank:500+pick(9501),money:pick(2000000)-100000,time:START-pick(200000),lastlogin:START+4000000,foundation:1,dignity:pick(3)*17,taxmode:0,trush:pick(5000),drmoney:0,
  saletoday:pick(900000),saleyesterday:pick(9),paytoday:pick(400000),payyesterday:pick(9),taxtoday:0,taxyesterday:0,costtoday:pick(9000),costyesterday:0,profitstock:pick(3000000)-500000,
  rankingcount:pick(3),rankingyesterday:pick(4)?i+1:0,item,showcasecount:n,showcase,price:showcase.map(id=>id?Math.max(1,Math.trunc(rules.goods.saleRules[id].unitPrice*(pick(13)+6)/10)):0),
  itemtoday:{},itemyesterday:{34:3},exp:{8:900,26:4},user:{},...fields};
}
const world=(name,shops,events={})=>{
 const wholesale=rules.limits.map(l=>Math.trunc(Math.abs(l.wslimit)*pick(4)/4));
 return {schema:'akimono.memory-world.v2',worldId:name,streetId:'watlas-street',revision:3,nowSeconds:START,events:null,shops,
  market:{sourceWriteShape:'whole-store-88',wholesale,sparseWrittenSlots:wholesale.map((_,i)=>i),originalWholesaleCsv:wholesale.join(',')},
  period:{state:'x',dtPeople:500000,settledCount:0,lastSettledBoundarySeconds:null,town,eventState:events}};
};
const run=(runs,seed)=>new Promise((resolve,reject)=>{
 const child=execFile('perl',['original-uron-full-turn.pl'],{cwd:fileURLToPath(at('original-perl/')),encoding:'utf8',maxBuffer:1<<28,env:{...process.env,AKIMONO_STREET:'watlas',PERL_HASH_SEED:seed,PERL_PERTURB_KEYS:'0'}},(e,out,err)=>e?reject(new Error(err||e.message)):resolve(JSON.parse(out)));
 child.stdin.end(JSON.stringify({runs}));
});
// The original compiler doubles each space of a function and narrows wide
// ones; a page shows any run of them as one.
const shown=logs=>logs.map(([a,b,m])=>[a,b,m.replace(/\s+/g,' ')]),seen=new Set();
const goodsOfTown=[5,12,40,60];
/** Six seas: unknown, without towns, and with towns that close early or late. */
const seasOf=()=>Object.fromEntries([1,2,3,4,5,6].filter(()=>pick(6)).map(n=>['sea'+n,[pick(101),pick(101),pick(101)].join(',')+'\n'+
 Array.from({length:pick(4)},(_,i)=>[START+[500,30000,200000,900000][pick(4)]+i,'城'+n+i,100+pick(4),goodsOfTown[pick(4)],pick(5000)+1,pick(9)].join(',')+'\n').join('')]));
async function compare(w,seconds,{arena=null,guild=null,lord=null}={}){
 const seas=seasOf(),extra={streetFiles:seas,...(lord?{...lordReview,lord}:{}),...(arena?{...arenaReview,arena}:w.shops.some(s=>s.drmoney)?arenaReview:{}),...(guild?{...guildReview,guildFiles:guild.files,guild:guild.input}:{})};
 const before=structuredClone(w),r=projectR4StreetTurnCandidate({world:w,exactSeconds:seconds,...common,...extra}),slices=r.evidence.slices;assert.deepEqual(w,before);
 const [p]=await run([{start:START,now:START+seconds,people:w.period.dtPeople,town:w.period.town,market:w.market.originalWholesaleCsv,events:Object.entries(w.period.eventState).flat().join(','),shops:w.shops,
  ...(lord?{taxRate:lord.taxRate,army:lord.armyBytes??EMPTY_ARMY_FILE}:{}),...(arena?{arena:arena.map(a=>a.join('\t')+'\n').join('')}:{}),
  ...(guild?{guild:{...guild.files,rebuild:guild.input?.rebuild??false,common:Object.fromEntries(guild.common.map(g=>[g[0],guildDefinition(g)]))}}:{}),
  seas,
  samples:slices.flatMap(s=>s.draws.map((n,i)=>[n,s.ranges[i]]))}],r.evidence.seed),label=w.worldId;
 assert.deepEqual(shown(slices.flatMap(s=>[...s.itemTurnLogs,...(s.settlement?.logs??[]),...s.eventLogs]).concat(r.guild?.logs??[])),shown(p.logs),label+' logs');
 assert.equal(r.evidence.drawsUsed,p.used,label+' samples');assert.deepEqual(r.market.wholesale,p.market,label);assert.deepEqual(r.period.eventState,p.events,label);
 assert.equal(r.period.dtPeople,p.people);assert.deepEqual(Object.fromEntries(Object.keys(p.town).map(k=>[k,r.period.town[k]])),p.town,label);assert.deepEqual(r.shops.map(s=>s.id),p.shops.map(s=>s.id));
 r.shops.forEach((s,i)=>{for(const [k,v] of Object.entries(p.shops[i]))
  if(k==='rankName')assert.equal(s.user._so_e??null,v,label+' '+k);else if(k==='costtoday')assert.ok(Math.abs(s[k]-v)<=Math.abs(v)*1e-12+1e-9,label+' '+k);else assert.deepEqual(typeof v==='number'?s[k]??0:s[k],v,label+' shop '+s.id+' '+k);});
 assert.equal(r.closures.length,p.closed.length);assert.deepEqual({...seas,...r.streetFiles},p.seas,label+' seas');
 if(lord){const ids=r.shops.map(s=>s.id);assert.equal(r.lord.taxRate,p.taxRate,label);assert.deepEqual(parseArmyFile(r.lord.armyBytes??lord.armyBytes??EMPTY_ARMY_FILE,ids),parseArmyFile(p.army,ids),label+' army');}
 if(guild){
  const rows=text=>text.split(/(?<=\],)/).map(x=>x.replace(/^.*%GUILD=\(|\);1;$/gs,'')).filter(Boolean).sort();
  const ledger=Object.fromEntries(p.guild.ledger.split('\n').filter(Boolean).map(l=>{const [c,...v]=l.split('\t'),o={};for(let i=0;i<v.length-1;i+=2)o[v[i]]=Number(v[i+1]);return [c,o];}));
  assert.deepEqual(Object.fromEntries(parseGuildLedger(r.guild.files.ledger)),ledger,label+' guildbal.cgi');assert.deepEqual(rows(r.guild.files.definitions??guild.files.definitions),rows(p.guild.definitions),label+' guild.cgi');
  assert.deepEqual(p.guild.common,guild.common.map(g=>g[0]).filter(c=>!r.guild.dissolved.includes(c)),label);
 }
 for(const s of slices)for(const [,,m] of [...s.itemTurnLogs,...s.eventLogs])seen.add(m);
 return r;
}
const said=(r,text)=>r.evidence.slices.some(s=>[...(s.settlement?.logs??[]),...s.eventLogs].some(l=>l[2].includes(text)));
test('turns of one or several sea street shops match the original program',async()=>{
 await Promise.all([1,60,301,3600,25999].flatMap((seconds,i)=>[1,6].map(n=>compare(world('short-'+seconds+'-'+n,Array.from({length:n},(_,k)=>shop(k)),(i+n)%2?{happy:START+90000}:{}),seconds))));
});
test('settlements, prizes, feasts, rumours and closing towns match the original program',async()=>{
 const rich=i=>shop(i,{money:[50000001,900000000,49000000,300000][i%4],profitstock:[5000000,-900000,4999999,-1000000][i%4]});
 const long=await Promise.all(['a','b','c','d'].map((n,i)=>compare(world('long-'+n,Array.from({length:[1,4,12,23][i]},(_,k)=>rich(k)),i%2?{happy:START+500000}:{}),[26000,400000,900000,604800][i])));
 assert.deepEqual(long.map(r=>r.period.settledCount),[1,3,7,5]);
 for(const text of ['感謝祭','哲學家','水手「','航海家'])assert.ok([...seen].some(m=>m.includes(text)),'never seen: '+text);
 for(const text of ['舉辦了慶祝活動','失去了貿易價值','特別獎10名','被丟棄了'])assert.ok(long.some(r=>said(r,text)),'never seen: '+text);
});
test('an absent owner loses the sea street shop',async()=>{
 const gone={lastlogin:START-604800},r=await compare(world('absent',[shop(0,gone),shop(1),shop(2,gone)]),200000);
 assert.deepEqual(r.closures.map(c=>c.shopId).sort(),[100,102]);
});
const ruled=(name,shops,fields,events={})=>{const w=world(name,shops,events);return {...w,period:{...w.period,town:{...town,...fields}}}};
test('arena money, guild fees and the seas settle in the original order',async()=>{
 const A=['aka','紅之會',300,30],B=['ao','青之會',100,500],live=[A,B],map=rows=>new Map(rows.map(([c,shortname,dealrate,feerate])=>[c,{shortname,dealrate,feerate}]));
 const files={definitions:writeGuildFile(map(live)),ledger:writeGuildLedger(new Map(Object.entries({aka:{money:50000,in:7,out:8,atk:990,def:980},ao:{money:-5,in:1,out:2,atk:3}})),live.map(g=>g[0]))};
 const rows=()=>[shop(0,{guild:'aka',user:{_so_e:'軍師'},saletoday:7654321,drmoney:-700000}),shop(1,{guild:'ao',money:90000000}),shop(2,{guild:'aka',dignity:30}),shop(3)];
 const [arena,guild]=await Promise.all([compare(world('arena',rows().map(s=>({...s,guild:'',user:{}}))),26000,{arena:[[100,-1000000],[101,2500000],[149,900000]]}),compare(world('guild',rows()),160000,{guild:{files,common:live,input:{rows:live,rebuild:false}}})]);
 assert.ok(said(arena,'賽龍收支 ￥'));assert.deepEqual(guild.guild.dissolved,['ao']);
});
test('a lord, taxes and a rebellion on the sea street',async()=>{
 const calm={leader:101,money:90000000,develop:9000,safety:9000,devem:5000000,safem:4000000,army:12000,robina:300},rows=()=>Array.from({length:5},(_,i)=>shop(i,{taxmode:i%3}));
 const [settled,won]=await Promise.all([compare(ruled('lord',rows(),calm),200000,{lord:{taxRate:13,armyBytes:'100,700\n\n'}}),
  compare(ruled('won',rows(),{...calm,leader:104,army:100,robina:200},{rebel:START+259200}),3600,{lord:{taxRate:30,armyBytes:'100,9000,102,3000\n102,100\n'}})]);
 assert.ok(settled.evidence.slices.some(s=>s.settlement?.town.in>0));assert.equal(won.period.town.leader,100);
});
test('the sea rules open no other street and need their seas',()=>{
 const w=world('x',[shop(0)]);
 assert.throws(()=>projectR4StreetTurnCandidate({world:{...w,streetId:'uron-street'},exactSeconds:60,...common,streetFiles:{}}),/stable street/);
 assert.throws(()=>projectR4StreetTurnCandidate({world:w,exactSeconds:60,...common}),/files of the street/);
});
