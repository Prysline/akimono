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
const request={runs:runs()},perl=original(request);

test('all 154 uses compile to what the original compiler makes of them',()=>{
 const rows=(list,messages)=>list.map((r,i)=>({no:r.itemId,count:r.countPerUse,proba:r.probabilityPermille,...(messages[i]?{message:messages[i]}:{})}));
 assert.deepEqual(rules.map(r=>({itemId:r.itemId,useId:r.useId,name:r.name,info:r.info,scale:r.scale,action:r.action,time:r.time,exptime:r.exptime,
  exp:r.experienceCallback?.points??0,money:r.money,needExperience:r.needExperience,arg:r.args.join('|'),params:[...r.params],
  resultOk:r.resultOk,resultNg:r.resultNg,uses:rows(r.uses,r.useMessages),creates:rows(r.creates,r.createMessages)})),perl.uses);
});
test('uses with a callback of their own stay closed',()=>{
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
