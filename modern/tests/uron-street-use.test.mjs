import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {URON_STREET_PROFILE as profile} from '../src/uron-street-profile.mjs';
import {parseDsl} from '../src/parse-dsl.mjs';
import {loadStandardStreetModel} from '../src/standard-street-model.mjs';
import {compileStreetItemLimits} from '../src/street-item-limits.mjs';
import {compileStreetUses} from '../src/street-use-compiler.mjs';
import {projectSharedUseItem} from '../src/shared-use-item-core.mjs';
import {StreetUseRefusal,openUronUses,readUseMessage,runUronUse} from '../src/uron-street-use-callbacks.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';

const at=p=>new URL('../../'+p,import.meta.url),read=p=>normalizeLocalSourceText(readFileSync(at(p),'utf8'));
const dir='modern/streets/uron/custom/',itemDsl=read(dir+'inc-item-data.cgi'),rebelDsl=read(dir+'inc-rebel-data.cgi');
const model=loadStandardStreetModel(itemDsl,rebelDsl,profile);
const items=[...parseDsl(itemDsl,'custom/inc-item-data.cgi').blocks,...parseDsl(rebelDsl,'custom/inc-rebel-data.cgi').blocks].filter(b=>b.kind==='ITEM');
const limits=compileStreetItemLimits({items,model}).map(({limit,wslimit})=>({code:true,limit,wslimit}));
const rules=compileStreetUses({itemDsl,model,limits,profile});
const original=request=>JSON.parse(execFileSync('perl',['original-uron-use.pl'],
 {cwd:fileURLToPath(at('modern/tests/original-perl/')),input:JSON.stringify(request),encoding:'utf8',maxBuffer:1<<27}));
/** Fixed pseudo-random samples: every run is the same on every machine. */
function generator(seed){let x=seed>>>0;return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return Math.floor(x/4294967296*1000000);};}
const now=1000000;
function runs(){
 const out=[];
 for(const rule of rules.filter(r=>r.supported))for(let k=0;k<12;k++){
  const next=generator(rule.itemId*1000+rule.useId*20+k+1),item=limits.map(l=>Math.trunc(l.limit*(next()%4)/4));
  for(const r of rule.uses)item[r.itemId-1]=Math.min(limits[r.itemId-1].limit,Math.max(item[r.itemId-1],r.countPerUse*(k%3+1)));
  item[rule.itemId-1]=Math.max(1,item[rule.itemId-1]);
  // Now and then a material is missing, or stock is at its limit.
  if(k===11&&rule.uses.length)item[rule.uses[0].itemId-1]=rule.uses[0].itemId===rule.itemId?1:0;
  if(k===10)for(const r of rule.creates)item[r.itemId-1]=limits[r.itemId-1].limit;
  const jobs=['',...profile.jobs,rule.jobTimeModifier?.job??'',rule.fallbackJobTimeModifier?.job??''];
  const exp={[rule.itemId]:[rule.needExperience,1000,500][k%3]};
  if(k===4)Object.assign(exp,{[rule.itemId%83+1]:990,[(rule.itemId+1)%83+1]:980,[(rule.itemId+2)%83+1]:970,[rule.itemId]:rule.needExperience||650});
  out.push({itemId:rule.itemId,useId:rule.useId,count:rule.singleUseOnly?1:[1,3,40][k%3],now,draws:Array.from({length:400},next),
   shop:{id:101,status:1,name:'店主',shopname:'麵店',item,job:k%2?rule.jobTimeModifier?.job??rule.fallbackJobTimeModifier?.job??'':jobs[k%jobs.length],exp,
    money:[5000000,900000,rule.money][k%3]||5000000,paytoday:7,rank:5000,time:now-[250000,90000,400000][k%3],point:0},
   wholesale:limits.map(l=>Math.trunc(l.wslimit*(next()%3)/2))});
 }
 return out;
}
/** The 37 uses with code of their own. Every third draw is small or zero, so the rare
 * branches (prizes, burnt recipes, gifts) come up as well. */
function mixed(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let x=Math.imul(a^a>>>15,a|1);x^=x+Math.imul(x^x>>>7,x|61);return Math.floor(((x^x>>>14)>>>0)/4294967296*1000000);};}
const opened=openUronUses(rules),special=opened.filter(r=>r.streetCallback);
function specialRuns(){
 const out=[];
 for(const rule of special)for(let k=0;k<(rule.itemId===58?200:rule.streetCallback.needsTarget?160:40);k++){
  const next=mixed(rule.itemId*7919+rule.useId*631+k*17+5),pick=n=>next()%n;
  const stock=()=>limits.map(l=>Math.trunc(l.limit*pick(4)/4)),item=stock();
  for(const r of rule.uses)item[r.itemId-1]=Math.min(limits[r.itemId-1].limit,Math.max(item[r.itemId-1],r.countPerUse*(k%3+1)));
  item[rule.itemId-1]=Math.max(1,item[rule.itemId-1]);
  // Gifts and feeding depend on small holdings.
  if(k%2)for(const id of [8,9,15,18,20,21,22,60,61])if(id!==rule.itemId&&!rule.uses.some(r=>r.itemId===id))item[id-1]=Math.min(item[id-1],pick(4));
  if(rule.itemId===8&&k%5===4)item[57]=Math.min(item[57],99);
  const shelves=()=>{const n=pick(8)+1;return {showcasecount:n,showcase:Array.from({length:n},()=>pick(4)?pick(83)+1:0),price:Array.from({length:n},()=>pick(5000))};};
  const user=k%4?{udoncnt:String(pick(90)),sobacnt:String(pick(90)),udon:['','手打麵','唐努拉烏龍麵'][pick(3)],soba:['','山藥麵','滑頭鬼蕎麥麵'][pick(3)]}:{};
  const other={id:102,status:1,shopname:'隔壁店',item:stock(),money:900000,paytoday:3,time:now-50000,rank:pick(10001),...shelves()};other.item[80]=k%2;
  if(rule.itemId===8&&rule.useId===3&&[2,3].includes(k%8))other.item[44]=other.item[56]=1990;
  const run={itemId:rule.itemId,useId:rule.useId,count:rule.singleUseOnly?1:[1,3,25,60][k%4],now,draws:Array.from({length:rule.itemId===59?400:130},()=>pick(3)?next():pick(8)?Math.trunc(next()/20):0),
   shop:{id:101,status:1,name:'店主',shopname:'麵店',item,job:['',...profile.jobs][pick(8)],exp:{[rule.itemId]:1000},money:5000000,paytoday:7,rank:pick(10001),time:now-[250000,90000][k%2],point:0,user,...shelves()},
   other,targetIndex:rule.streetCallback.needsTarget&&k%8!==7?1:0,wholesale:limits.map(l=>Math.trunc(l.wslimit/2))};
  // Praying draws once per gift: lead it to each of its ten gifts in turn.
  if(rule.itemId===58&&k<80){
   const gift=k%10;run.draws=[...Array(gift).fill(999999),0,k%20<10?0:999999,...run.draws];
   run.shop.user={udon:'手打麵',soba:'山藥麵'};for(const id of [8,9,15,18,20,21,22,60,61])item[id-1]=[20,22].includes(id)?3:0;
  }
  if(rule.streetCallback.messageLimit)run.message=k%6===5?'':readUseMessage('特製<麵>'+k,rule.streetCallback.messageLimit);
  out.push(run);
 }
 return out;
}
const own=specialRuns(),request={runs:runs()},all=original({runs:[...request.runs,...own]});
const perl={uses:all.uses,runs:all.runs.slice(0,request.runs.length)},perlOwn=all.runs.slice(request.runs.length);

test('all 154 uses compile to what the original compiler makes of them',()=>{
 const rows=(list,messages)=>list.map((r,i)=>({no:r.itemId,count:r.countPerUse,proba:r.probabilityPermille,...(messages[i]?{message:messages[i]}:{})}));
 assert.deepEqual(rules.map(r=>({itemId:r.itemId,useId:r.useId,name:r.name,info:r.info,scale:r.scale,action:r.action,time:r.time,exptime:r.exptime,
  exp:r.experienceCallback?.points??0,money:r.money,needExperience:r.needExperience,arg:r.args.join('|'),params:[...r.params],
  resultOk:r.resultOk,resultNg:r.resultNg,uses:rows(r.uses,r.useMessages),creates:rows(r.creates,r.createMessages)})),perl.uses);
});
test('the shared compiler keeps uses with code of their own closed',()=>{
 const closed=rules.filter(r=>!r.supported);
 assert.equal(closed.length,rules.length-rules.filter(r=>r.supported).length);
 assert.equal(rules.filter(r=>r.afterCallback).length,24);assert.equal(rules.filter(r=>r.beforeCallback).length,5);
 assert.ok(closed.every(r=>r.callback.func!==null&&r.callback.func!=='lostman'),JSON.stringify(closed.map(r=>[r.itemId,r.useId,r.callback])));
 assert.equal(closed.length,37);
});
test('making goods gives exactly what the original UseItem gives',()=>{
 const byKey=new Map(rules.map(r=>[r.itemId+':'+r.useId,r])),seen={made:0,refused:0,doubled:0,left:0,redistributed:0,overflow:0};
 request.runs.forEach((q,i)=>{
  const rule=byKey.get(q.itemId+':'+q.useId),expected=perl.runs[i],label=JSON.stringify([q.itemId,q.useId,i%12]);
  let pointer=0,result;
  const world={revision:0,nowSeconds:now,events:null,shops:[structuredClone(q.shop)],market:{wholesale:[...q.wholesale]}};
  const project=()=>projectSharedUseItem({world,command:{kind:'use-item',expectedRevision:0,shopId:101,itemId:q.itemId,useId:q.useId,requestedCount:q.count},
   sample:()=>q.draws[pointer++],useItem:{getRule:()=>rule,validateWorld:()=>true,writeMarket:({original})=>original.wholesale,resolveExperienceOrder:({exp})=>Object.keys(exp).sort((a,b)=>exp[a]-exp[b])}});
  if(!expected.ok||!expected.count){assert.throws(project,/effective count zero/,label);seen.refused++;return;}
  result=project();
  const shop=result.shops[0],r=result.receipt,none=list=>list.map(x=>x??null);
  assert.deepEqual({item:shop.item,wholesale:[...result.market],money:shop.money,paytoday:shop.paytoday,time:shop.time,exp:shop.exp,count:r.effectiveCount,
   useitem:r.originalUseItem,usemsg:none(r.originalUseMsg),additem:r.originalAddItem,addmsg:none(r.originalAddMsg),ok_message:r.originalResultOk,drawn:pointer},
   {item:expected.item,wholesale:expected.wholesale,money:expected.money,paytoday:expected.paytoday,time:expected.time,exp:expected.exp,count:expected.count,
   useitem:expected.useitem,usemsg:none(expected.usemsg),additem:expected.additem,addmsg:none(expected.addmsg),ok_message:expected.ok_message,drawn:expected.drawn},label);
  seen.made++;if(r.doubleRewardTriggered)seen.doubled++;if(r.mapDestroyed)seen.left++;if(r.experienceReductions.length)seen.redistributed++;if(r.discarded.length)seen.overflow++;
 });
 assert.ok(Object.values(seen).every(n=>n>0),JSON.stringify(seen));
});
test('the 37 uses with code of their own do exactly what the original does',()=>{
 assert.equal(special.length,37);assert.ok(opened.every(r=>r.supported));
 const itemNames=model.items.map(i=>i.name),byKey=new Map(special.map(r=>[r.itemId+':'+r.useId,r])),made=new Map(),refusals=new Set(),texts=new Set(),capped=new Set();
 own.forEach((q,i)=>{
  const key=q.itemId+':'+q.useId,rule=byKey.get(key),expected=perlOwn[i],label=JSON.stringify([key,i]);let pointer=0;
  const world={revision:0,nowSeconds:now,events:null,shops:[structuredClone(q.shop),structuredClone(q.other)],market:{wholesale:[...q.wholesale]}},before=structuredClone(world);
  const command={kind:'use-item',expectedRevision:0,shopId:101,itemId:q.itemId,useId:q.useId,requestedCount:q.count,
   ...(rule.streetCallback.needsTarget?{targetShopId:[101,102][q.targetIndex]}:{}),...(rule.streetCallback.messageLimit?{message:q.message}:{})};
  const project=()=>projectSharedUseItem({world,command,sample:()=>q.draws[pointer++],useItem:{getRule:()=>rule,validateWorld:()=>true,writeMarket:({original})=>original.wholesale,
   resolveExperienceOrder:({exp})=>Object.keys(exp).sort((a,b)=>exp[a]-exp[b]),runStreetCallback:x=>runUronUse({...x,itemNames})}});
  if(expected.refused){assert.throws(project,e=>e instanceof StreetUseRefusal&&e.message===expected.refused,label+expected.refused);assert.deepEqual(world,before);refusals.add(expected.refused);return;}
  if(!expected.ok||!expected.count){assert.throws(project,/effective count zero/,label);return;}
  const result=project(),[shop,other]=result.shops,r=result.receipt,none=list=>list.map(x=>x??null);
  const shelf=s=>({rank:s.rank,item:s.item,showcasecount:s.showcasecount,showcase:s.showcase,price:s.price});
  assert.deepEqual({own:shelf(shop),other:shelf(other),job:shop.job,user:Object.fromEntries(Object.entries(shop.user).map(([k,v])=>[k,String(v)])),wholesale:[...result.market],
   money:shop.money,paytoday:shop.paytoday,time:shop.time,exp:shop.exp,count:r.effectiveCount,log:r.originalInlineLogCalls,returned:r.originalFunctionReturn,
   useitem:r.originalUseItem,usemsg:none(r.originalUseMsg),additem:r.originalAddItem,addmsg:none(r.originalAddMsg),drawn:pointer},
   {own:expected.own,other:expected.other,job:expected.job,user:expected.user,wholesale:expected.wholesale,
   money:expected.money,paytoday:expected.paytoday,time:expected.time,exp:expected.exp,count:expected.count,log:expected.log,returned:expected.returned,
   useitem:expected.useitem,usemsg:none(expected.usemsg),additem:expected.additem,addmsg:none(expected.addmsg),drawn:expected.drawn},label);
  assert.deepEqual(world,before,'input is left alone '+label);
  made.set(key,(made.get(key)??0)+1);
  if(key==='8:3'&&q.targetIndex)for(const id of [45,57])if(other.item[id-1]===2000&&q.other.item[id-1]!==2000)capped.add(id+(q.other.item[id-1]>2000?' over':' under'));
  if(key==='60:1')assert.match(r.originalFunctionReturn,/^原創烏龍麵的名稱/);
  for(const x of [...expected.log.map(l=>l[2]),expected.returned,...none(expected.addmsg),...none(expected.usemsg)])if(x)texts.add(x.replace(/\d[\d,]*/g,'#'));
 });
 assert.deepEqual([...capped].sort(),['45 over','45 under','57 over','57 under'],'swapped noodles are capped at 2000');
 assert.equal(made.size,37,[...byKey.keys()].filter(k=>!made.has(k)).join());
 // Every branch must have come up at least once.
 const unseen=['厭倦打工','金券行的大叔','雞的飼料不夠','升天了','豬欄的打掃','深山裡跑走','烏龍麵師傅默默離去','蕎麥麵師傅默默離去','把原創烏龍麵食譜燒了','把原創蕎麥麵食譜燒了',
  '換成暗黑蕎麥麵','破壞了警報器','警報器響了','換成暗黑烏龍麵','什麼都沒做就離開','雖然將警報器','偷竊失敗了。','被偷了總價','什麼都沒拿就逃走','偷竊但失敗','策畫散佈','因為謠言的關係',
  '時空裂縫','持有時間增加了','次特獎','次頭獎','次二獎','次三獎','次四獎','次五獎','安慰獎','竟然是某間店的「原創烏龍麵','竟然是某間店的「原創蕎麥麵','野生的豬','野生的鵝','唐辛子。','産みました','5個松露','請雇用他',
  '唐努拉烏龍麵','超級厲害','脫離貧窮','滑頭鬼','店力使得能量','躺在病床','貧血','生意不錯'].map(s=>s.replace(/\d/g,'#')).filter(part=>![...texts].some(x=>x.includes(part)));
 assert.deepEqual(unseen,[]);
 assert.ok(refusals.size>=10,[...refusals].join());
});
test('text for a use is escaped and limited as in the original form',()=>{
 assert.equal(readUseMessage('<b>&"',30),'&lt;b&gt;&amp;&quot;');assert.equal(readUseMessage('麵'.repeat(30),30).length,30);
 for(const [raw,limit] of [['麵'.repeat(31),30],['<<<<<<<<',30],['a,b',30],['a\nb',30],[5,30]])assert.throws(()=>readUseMessage(raw,limit),StreetUseRefusal);
});
