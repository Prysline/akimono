import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {URON_STREET_PROFILE as profile} from '../src/uron-street-profile.mjs';
import {URON_SALE_STYLE as saleStyle,projectUronItemTurn} from '../src/uron-street-turn.mjs';
import {projectStreetDemand,projectSharedNaturalSale} from '../src/shared-natural-sale-core.mjs';
import {reviewNormalCommerceItems} from '../src/reviewed-normal-commerce-items.mjs';
import {parseDsl} from '../src/parse-dsl.mjs';
import {loadStandardStreetModel} from '../src/standard-street-model.mjs';
import {compileStreetItemLimits} from '../src/street-item-limits.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';
const at=p=>new URL('../../'+p,import.meta.url),read=p=>normalizeLocalSourceText(readFileSync(at(p),'utf8')),perlDir='modern/tests/original-perl/';
const itemDsl=read('modern/streets/uron/custom/inc-item-data.cgi'),rebelDsl=read('modern/streets/uron/custom/inc-rebel-data.cgi');
const core=n=>read('modern/tests/original-perl/'+n);
const goods=reviewNormalCommerceItems({itemDsl,compilerSource:core('inc-makeitem.cgi'),showcaseSource:core('sc-s.cgi'),turnSource:core('inc-turn.cgi')},profile);
const model=loadStandardStreetModel(itemDsl,rebelDsl,profile);
const items=[...parseDsl(itemDsl,'custom/inc-item-data.cgi').blocks,...parseDsl(rebelDsl,'custom/inc-rebel-data.cgi').blocks].filter(b=>b.kind==='ITEM');
const limits=compileStreetItemLimits({items,model});
function mixed(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let x=Math.imul(a^a>>>15,a|1);x^=x+Math.imul(x^x>>>7,x|61);return Math.floor(((x^x>>>14)>>>0)/4294967296*1000000);};}
const sellable=Object.keys(goods.saleRules).map(Number);
const runs=Array.from({length:400},(_,k)=>{
 const next=mixed(k*977+3),pick=n=>next()%n;
 const shops=Array.from({length:[1,2,5][k%3]},(_,s)=>{
  const n=pick(8)+1,item=limits.map(l=>Math.trunc(l.limit*pick(4)/3)),oneType=pick(3)===0,noodles=sellable.filter(id=>id>=34&&id<=57);
  const showcase=Array.from({length:n},()=>pick(6)===0?0:oneType||pick(2)?noodles[pick(noodles.length)]:sellable[pick(sellable.length)]);
  if(k%10===0)showcase[0]=k%20?45:57;if(k%10===1)showcase[n-1]=63;
  for(const id of showcase)if(id&&pick(5)===0)item[id-1]=pick(3);
  item[62]=[0,9990,10000,500][pick(4)];item[9]=pick(3);item[76]=pick(3);if(k%4===0){item[19]=limits[19].limit;item[77]=limits[77].limit;}
  return {id:100+s,status:1,rank:[pick(10001),pick(300),9990][pick(3)],money:pick(1000000)-200000,trush:pick(100000),saletoday:0,taxtoday:0,costtoday:0,itemtoday:{},itemyesterday:{},taxmode:0,
   item,showcasecount:n,showcase,price:showcase.map(id=>id?Math.max(1,Math.trunc(goods.saleRules[id].unitPrice*(pick(16)+4)/10)):0)};
 });
 return {shops,population:[500000,120000,900000][pick(3)],spans:k%2?[pick(7000)+1]:[300,pick(20000)+60],draws:Array.from({length:500},next),turnDraws:Array.from({length:40},()=>pick(2)?next():Math.trunc(next()/30))};
});
const perl=JSON.parse(execFileSync('perl',['original-uron-turn.pl'],{cwd:fileURLToPath(at(perlDir)),encoding:'utf8',maxBuffer:1<<27,input:JSON.stringify({goods:goods.items.map((g,i)=>({...g,limit:limits[i].limit})),runs})}));
/** Perl keeps doubles and prints fifteen digits. */
const near=(a,b,label)=>assert.ok(Math.abs(a-b)<=Math.abs(b)*1e-12+1e-9,label+' '+a+' '+b);

test('udon street sales and turn callbacks match its own inc-turn.cgi',()=>{
 const seen={dark:0,bowls:0,full:0,mixedShelves:0,goose:0,ripe:0,soldOut:0,down:0,up:0};
 runs.forEach((q,i)=>{
  let shops=structuredClone(q.shops),base={},used=0;const input=structuredClone(shops);
  for(const spanSeconds of q.spans){
   const demand=projectStreetDemand({shops,saleRules:goods.saleRules,population:q.population,sourceDemandBaseBefore:base,saleStyle});base=demand.sourceDemandBase;
   shops=shops.map(shop=>{
    const single=shop.showcase.length===1;
    const r=projectSharedNaturalSale({shop,rule:single&&shop.showcase[0]?goods.saleRules[shop.showcase[0]]:null,saleRules:single?null:goods.saleRules,upkeepCosts:goods.upkeepCosts,
     spanSeconds,randomDraws:q.draws.slice(used,used+121),population:q.population,reviewedSignedCash:true,streetDemand:demand,saleStyle});
    used+=r.drawsUsed;if(r.soldByItem[45]||r.soldByItem[57])seen.dark++;
    if(r.shop.item[62]>shop.item[62])seen.bowls++;else if(shop.item[62]===10000&&Object.keys(r.soldByItem).some(id=>id>=34&&id<=56&&id!=='45'))seen.full++;
    return r.shop;
   });
  }
  const e=perl[i],label='run '+i;
  assert.equal(used,e.drawn,label);assert.deepEqual(shops.map(s=>s.item),e.saleItem,label);
  let at=0;const turned=projectUronItemTurn({shops,spanSeconds:q.spans.at(-1),limits,draw:()=>q.turnDraws[at++]});
  assert.equal(at,e.turnDrawn,label);assert.deepEqual(turned.logs,e.log,label);
  turned.shops.forEach((s,j)=>{
   const x=e.shops[j];near(s.costtoday,x.costtoday,label);
   for(const key of ['id','rank','money','trush','saletoday','taxtoday'])assert.equal(s[key],x[key],label+' '+key);
   assert.deepEqual([s.item,s.itemtoday],[x.item,x.itemtoday],label);
   if(s.rank<input[j].rank)seen.down++;if(s.rank>input[j].rank)seen.up++;
   if(Object.keys(s.itemtoday).some(id=>s.item[id-1]===0))seen.soldOut++;
   if(new Set(s.showcase.filter(Boolean).map(id=>goods.saleRules[id].itemType)).size>1)seen.mixedShelves++;
   if(s.item[77]>shops[j].item[77])seen.ripe++;
  });
  seen.goose+=turned.logs.length;
 });
 assert.ok(Object.values(seen).every(n=>n>0),JSON.stringify(seen));
});
test('a street without any popularity sells as if it had one point',()=>{
 const types=id=>goods.saleRules[id].itemType,cases=Array.from({length:60},(_,k)=>{
  const next=mixed(k*31+7),pick=n=>next()%n;
  const shops=Array.from({length:k%3+1},(_,s)=>{
   const first=sellable[pick(sellable.length)],others=sellable.filter(id=>types(id)!==types(first)),showcase=[first,others[pick(others.length)]];
   return {id:100+s,status:1,rank:0,money:1000,trush:0,saletoday:0,taxtoday:0,costtoday:0,itemtoday:{},itemyesterday:{},taxmode:0,item:limits.map(l=>l.limit),showcasecount:2,showcase,price:showcase.map(id=>goods.saleRules[id].unitPrice)};
  });
  return {shops,population:500000,spans:[300],draws:Array.from({length:500},next),turnDraws:Array(40).fill(999999)};
 });
 // The original divides by zero without that point, so its last shop has it.
 const originals=cases.map(q=>({...q,shops:q.shops.map((s,i)=>({...s,rank:i===q.shops.length-1?1:0}))}));
 const run=list=>JSON.parse(execFileSync('perl',['original-uron-turn.pl'],{cwd:fileURLToPath(at(perlDir)),encoding:'utf8',maxBuffer:1<<27,stdio:['pipe','pipe','pipe'],input:JSON.stringify({goods:goods.items.map((g,i)=>({...g,limit:limits[i].limit})),runs:list})}));
 assert.throws(()=>run(cases.slice(0,1)),/division by zero/);
 const expected=run(originals);let sold=0;
 cases.forEach((q,i)=>{
  const demand=projectStreetDemand({shops:q.shops,saleRules:goods.saleRules,population:q.population,saleStyle});let used=0;
  const items=q.shops.map(shop=>{
   const r=projectSharedNaturalSale({shop,saleRules:goods.saleRules,upkeepCosts:goods.upkeepCosts,spanSeconds:300,randomDraws:q.draws.slice(used,used+121),population:q.population,reviewedSignedCash:true,streetDemand:demand,saleStyle});
   used+=r.drawsUsed;sold+=Object.keys(r.soldByItem).length;assert.ok(r.shop.rank>=0);return r.shop.item;
  });
  assert.deepEqual(items,expected[i].saleItem,'run '+i);
 });
 assert.ok(sold>60,String(sold));
});
test('goods and styles of the udon street do not open standard street sales',()=>{
 const shop=runs[0].shops[0];
 assert.throws(()=>projectSharedNaturalSale({shop,saleRules:goods.saleRules,upkeepCosts:goods.upkeepCosts,spanSeconds:60,randomDraws:[]}));
 assert.throws(()=>projectSharedNaturalSale({shop,saleRules:goods.saleRules,upkeepCosts:goods.upkeepCosts,spanSeconds:60,randomDraws:[],saleStyle}),/street demand/);
 assert.throws(()=>projectStreetDemand({shops:[shop],saleRules:goods.saleRules,saleStyle:{...saleStyle}}),/registered sale style/);
});
