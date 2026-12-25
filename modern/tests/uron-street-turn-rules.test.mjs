// The udon street's event list, what its events do to goods, and its market
// refill, each compared with the original code of that street.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {URON_STREET_PROFILE as profile} from '../src/uron-street-profile.mjs';
import {reviewOriginalCompiledEventCatalog} from '../src/original-event-compiled-catalog.mjs';
import {reviewR4EventItemParams,projectR4EventItemParams} from '../src/original-r4-event-item-param.mjs';
import {refillMarket} from '../src/original-sparse-all-plus.mjs';
import {loadStandardStreetModel} from '../src/standard-street-model.mjs';
import {compileStreetItemLimits} from '../src/street-item-limits.mjs';
import {reviewOriginalPeriodShopLedger,projectOriginalPeriodShopLedger} from '../src/original-period-shop-ledger.mjs';
import {parseDsl} from '../src/parse-dsl.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
const at=p=>new URL(p,import.meta.url),read=p=>normalizeLocalSourceText(readFileSync(at(p),'utf8'));
const itemDsl=read('../streets/uron/custom/inc-item-data.cgi'),rebelDsl=read('../streets/uron/custom/inc-rebel-data.cgi');
const compilerSource=read('original-perl/inc-makeitem.cgi'),turnSource=read('../streets/uron/custom/inc-turn.cgi');
const model=loadStandardStreetModel(itemDsl,rebelDsl,profile),blocks=[itemDsl,rebelDsl].flatMap(t=>parseDsl(t,'x').blocks).filter(b=>b.kind==='ITEM');
const limits=compileStreetItemLimits({items:blocks,model});
let state=7;const next=()=>{state=(state+0x6D2B79F5)>>>0;let x=Math.imul(state^state>>>15,state|1);x^=x+Math.imul(x^x>>>7,x|61);return Math.floor(((x^x>>>14)>>>0)/4294967296*1000000);},pick=n=>next()%n;
const plain=[...model.items].sort((a,b)=>a.id-b.id).map(i=>{
 if(i.plusRaw===null)return 0;
 const m=/^(-?)(\d+)([mhd])$/.exec(i.plusRaw);return (m[1]?-1:1)*m[2]*{m:60,h:3600,d:86400}[m[3]];
});
const runs=Array.from({length:200},(_,k)=>{
 const shops=k%10===0?0:pick(k%3?4:50)+1;
 return {span:[1,60,3600,40000,129600][pick(5)],people:[500000,1,123456,3000000][pick(4)],draws:Array.from({length:166},()=>pick(3)?next():pick(2)*999999),
  // While an event lasts, one goods is refilled at another speed.
  plus:plain.map(p=>pick(20)?p:pick(2)?300:500),wholesale:limits.map(l=>pick(3)?Math.trunc(Math.abs(l.wslimit)*pick(100)/60):0),
  stocks:Array.from({length:shops},()=>limits.map(l=>pick(2)?Math.trunc(l.limit*pick(4)/3):0))};
});
const perl=JSON.parse(execFileSync('perl',['original-uron-turn-rules.pl'],{cwd:fileURLToPath(at('original-perl/')),encoding:'utf8',maxBuffer:1<<27,
 input:JSON.stringify({caps:limits.map(l=>l.wslimit),runs})}));
const catalog=reviewOriginalCompiledEventCatalog({itemDsl,rebelDsl,compilerSource,turnSource},profile);

test('the udon street has the events the original compiler makes',()=>{
 assert.deepEqual(catalog.compiled.map(e=>({code:e.code,group:e.group,chance:e.startProba,base:e.baseTimeSeconds,more:e.plusTimeSeconds})),
  perl.events.map(({items,...e})=>e));
 assert.throws(()=>reviewOriginalCompiledEventCatalog({itemDsl,rebelDsl,compilerSource,turnSource}),/EVENT/);
});
test('its events change goods like the original',()=>{
 const reviewed=reviewR4EventItemParams({catalog,compilerSource,model},profile);
 const items=plain.map((plus,i)=>({itemId:i+1,popular:5000+20*(i+1),point:101+i,plus}));let changed=0;
 assert.deepEqual(plain,perl.plus);assert.equal(plain.filter(Boolean).length,profile.turnCounts.refilledGoods);
 for(const e of perl.events){
  const after=reviewed.rules[e.code].length?projectR4EventItemParams({reviewed,eventCode:e.code,items}).items:items;
  if(after!==items)changed++;
  assert.deepEqual(after.map(i=>[i.popular,i.point,i.plus]),e.items,e.code);
 }
 assert.equal(changed,4);
});
test('its market refills and is capped like the original',()=>{
 runs.forEach((q,i)=>{
  let used=0;
  const r=refillMarket({wholesale:q.wholesale,writtenSlots:[],shops:q.stocks.map(item=>({item})),limits,timespanSeconds:q.span,population:q.people,maxUsers:50,plusSeconds:q.plus,rand:()=>q.draws[used++]/1000000});
  assert.deepEqual({wholesale:r.next,drawn:used},perl.runs[i],'run '+i);
 });
});
test('settlement charges its own shelf upkeep and knows all 83 goods',()=>{
 const options={periodSource:read('original-perl/period.cgi'),configSource:read('../../_config.cgi'),itemDsl,model,compilerSource,includeReviewedMultiShelf:true};
 assert.throws(()=>reviewOriginalPeriodShopLedger(options),/maintenance/);
 const reviewed=reviewOriginalPeriodShopLedger(options,profile),caps=limits.map(l=>l.limit);
 [0,1000,2000,4000,8000,16000,32000,64000].forEach((cost,i)=>{
  const shop={id:100,status:1,showcasecount:i+1,showcase:Array(i+1).fill(0),price:Array(i+1).fill(0),item:Array(83).fill(0),money:5,profitstock:0,
   saletoday:0,paytoday:0,taxtoday:0,costtoday:7.9,itemtoday:{83:2},exp:{83:100}};
  const r=projectOriginalPeriodShopLedger({shop,reviewed,limits:caps});
  assert.equal(r.shop.money,5-7-cost);assert.deepEqual(r.shop.itemyesterday,{83:2});assert.deepEqual(r.shop.exp,{83:89});
  assert.throws(()=>projectOriginalPeriodShopLedger({shop:{...shop,itemtoday:{84:1}},reviewed,limits:caps}),/item id/);
 });
});
