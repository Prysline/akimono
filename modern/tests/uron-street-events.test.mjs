import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {URON_STREET_PROFILE as profile} from '../src/uron-street-profile.mjs';
import {reviewUronPrizes,projectUronPrizes,projectUronLottery,URON_LOTTERY_RANGE} from '../src/uron-street-turn.mjs';
import {URON_START_EVENTS,projectUronEventStart,projectUronHappy} from '../src/uron-street-events.mjs';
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
const scale=id=>items.find(b=>b.fields.no[0].value===String(id)).fields.scale?.at(-1)?.value??'';
const goodsRows=goods.items.map((g,i)=>({...g,limit:limits[i].limit,name:model.items[i].name,scale:scale(g.id)}));
const prizes=reviewUronPrizes({itemDsl,model,limits});
const CODES=[...URON_START_EVENTS,'loto-original','happy','prizes'];
const runs=CODES.flatMap((code,c)=>Array.from({length:80},(_,k)=>{
 const next=mixed(c*100003+k*911+1),pick=n=>next()%n,lottery=code.startsWith('loto');
 const shops=Array.from({length:code==='prizes'?[1,2,3,11,25][k%5]:pick(5)+1},(_,s)=>{
  const n=pick(8)+1,item=limits.map(l=>Math.trunc(l.limit*pick(4)/3)),showcase=Array.from({length:n},()=>pick(4)?pick(83)+1:0);
  item[62]=[0,999,1000,9000][pick(4)];item[64]=lottery?pick(6):0;for(const id of [80,81,82,83])item[id-1]=pick(2);
  return {id:100+s,status:1,shopname:'麵店'+s,rank:[pick(10001),9900,0][pick(3)],money:[pick(1000000),999950000,-5000][pick(3)],time:pick(1000000),guild:pick(3)?'':'g1',
   item,showcasecount:n,showcase,price:showcase.map(id=>id?pick(5000)+1:0),user:pick(4)?{black:String([0,10,11,57,200][pick(5)]),udon:['','n','手打麵'][pick(3)],soba:['','n','山藥麵'][pick(3)]}:{}};
 });
 const near=[0,1,5,6,215,216,9999,10000,152410,152411];
 return {code,shops,span:[1,30,300,40000,129600][pick(5)],draws:Array.from({length:60},()=>lottery?pick(2)?near[pick(near.length)]:Math.trunc(next()/1000000*URON_LOTTERY_RANGE):pick(3)?next():Math.trunc(next()/10))};
}));
const perl=JSON.parse(execFileSync('perl',['original-uron-events.pl'],{cwd:fileURLToPath(at(perlDir)),encoding:'utf8',maxBuffer:1<<27,input:JSON.stringify({goods:goodsRows,runs})}));

test('every event of the udon street that runs code is covered',()=>{
 assert.deepEqual([...CODES].sort(),perl.codes);
});
test('events, prizes and the corrected lottery match the original blocks',()=>{
 const texts={};let raised=0;
 runs.forEach((q,i)=>{
  if(q.code==='loto-original')return;
  let at=0;const input=structuredClone(q.shops),draw=()=>q.draws[at++],e=perl.runs[i],label=q.code+' '+i;
  const r=q.code==='prizes'?projectUronPrizes({reviewed:prizes,shops:q.shops,draw}):
   q.code==='happy'?{shops:projectUronHappy({shops:q.shops,spanSeconds:q.span,draw}),logs:[]}:
   projectUronEventStart({code:q.code,shops:q.shops,draw,drawLottery:range=>{assert.equal(range,URON_LOTTERY_RANGE);return draw();}});
  assert.equal(at,e.drawn,label);assert.deepEqual(r.logs,e.log,label);
  assert.deepEqual(r.shops.map(s=>({id:s.id,rank:s.rank,money:s.money,time:s.time,stock:0,black:Number(s.user?.black??0),item:s.item})),e.shops,label);
  assert.deepEqual(q.shops,input,'input is left alone '+label);
  if(q.code==='happy')r.shops.forEach((s,j)=>{if(s.rank>q.shops[j].rank)raised++;});
  for(const [,,text] of r.logs)(texts[q.code]??=new Set()).add(text.replace(/[0-9,]+/g,'#').replace(/麵店#/g,'店'));
 });
 assert.ok(raised>50,'the sale raises popularity: '+raised);
 assert.deepEqual(Object.fromEntries(Object.entries(texts).map(([k,v])=>[k,v.size>=({loto:6,manbiki:4,goutou:3}[k]??1)])),Object.fromEntries(CODES.filter(c=>!['happy','loto-original'].includes(c)).map(c=>[c,true])));
});
test('the original lottery only knows the fifth prize and never pays it out',()=>{
 let hits=0;
 runs.forEach((q,i)=>{
  if(q.code!=='loto-original')return;const e=perl.runs[i];
  e.shops.forEach((s,j)=>assert.equal(s.money,Math.min(q.shops[j].money,999999999)));
  for(const [,,text] of e.log.slice(1)){assert.match(text,/五獎/);hits++;}
 });
 assert.ok(hits>0);
 const shop=(item65,money)=>({...runs[0].shops[0],money,item:runs[0].shops[0].item.map((n,i)=>i===64?item65:n)});
 const won=projectUronLottery({shops:[shop(1,5)],draw:()=>0});
 assert.equal(won.shops[0].money,999999999);assert.equal(won.shops[0].item[64],0);
});
