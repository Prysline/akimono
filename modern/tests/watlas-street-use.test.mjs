import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {WATLAS_STREET_PROFILE as profile} from '../src/watlas-street-profile.mjs';
import {parseDsl} from '../src/parse-dsl.mjs';
import {loadStandardStreetModel} from '../src/standard-street-model.mjs';
import {compileStreetItemLimits} from '../src/street-item-limits.mjs';
import {compileStreetUses} from '../src/street-use-compiler.mjs';
import {projectSharedUseItem} from '../src/shared-use-item-core.mjs';
import {StreetUseRefusal} from '../src/uron-street-use-callbacks.mjs';
import {openWatlasUses,prepareWatlasUse,readWatlasTables,runWatlasUse} from '../src/watlas-street-use-callbacks.mjs';
import {normalizeLocalSourceText} from '../src/local-source-text.mjs';

const at=p=>new URL('../../'+p,import.meta.url),read=p=>normalizeLocalSourceText(readFileSync(at(p),'utf8'));
const dir='modern/streets/watlas/custom/',itemDsl=read(dir+'inc-item-data.cgi'),rebelDsl=read(dir+'inc-rebel-data.cgi');
const model=loadStandardStreetModel(itemDsl,rebelDsl,profile),blocks=parseDsl(itemDsl,'custom/inc-item-data.cgi').blocks;
const items=[...blocks,...parseDsl(rebelDsl,'custom/inc-rebel-data.cgi').blocks].filter(b=>b.kind==='ITEM');
const limits=compileStreetItemLimits({items,model}).map(({limit,wslimit})=>({code:true,limit,wslimit}));
const catalog=Array.from({length:88},(_,i)=>{const m=model.items.find(x=>x.id===i+1),b=items.find(x=>Number(x.fields.no[0].value)===i+1);return {name:m.name,price:m.price,limit:limits[i].limit,scale:b.fields.scale?.at(-1).value??'個'};});
const tables=readWatlasTables({itemDsl,model}),compiled=compileStreetUses({itemDsl,model,limits,profile}),rules=openWatlasUses(compiled);
const original=request=>JSON.parse(execFileSync('perl',['original-watlas-use.pl'],
 {cwd:fileURLToPath(at('modern/tests/original-perl/')),input:JSON.stringify(request),encoding:'utf8',maxBuffer:1<<28}));
/** Fixed pseudo-random samples: every run is the same on every machine. */
function mixed(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let x=Math.imul(a^a>>>15,a|1);x^=x+Math.imul(x^x>>>7,x|61);return Math.floor(((x^x>>>14)>>>0)/4294967296*1000000);};}
const now=100000000,NEED={beforeexp:['explore'],routesel:['trader'],nowpp:['pirate','pros']};
const discoveryGoods=tables.townGoods;
function runs(){
 const out=[];
 for(const rule of rules){
  const func=rule.streetCallback?.func??'',param=rule.params.map(Number),voyages=func.startsWith('meet'),sails=Object.hasOwn(NEED,rule.streetBefore??'');
  const times=func==='newtown'?60:func==='disc'?90:rule.streetCallback?.needsTarget?80:voyages||sails?26:rule.streetCallback?30:12;
  for(let k=0;k<times;k++){
   const next=mixed(rule.itemId*7919+rule.useId*631+k*17+5),pick=n=>next()%n,stock=()=>limits.map(l=>Math.trunc(l.limit*pick(4)/4)),item=stock();
   for(const r of rule.uses)item[r.itemId-1]=Math.min(limits[r.itemId-1].limit,Math.max(item[r.itemId-1],r.countPerUse*(k%3+1)));
   for(const id of [18,19,20])if(sails&&k%9)item[id-1]=limits[id-1].limit;
   item[rule.itemId-1]=Math.max(1,item[rule.itemId-1]);
   if(k===11&&rule.uses.length)item[rule.uses[0].itemId-1]=rule.uses[0].itemId===rule.itemId?1:0;
   if(k===10)for(const r of rule.creates)item[r.itemId-1]=limits[r.itemId-1].limit;
   const shelves=()=>{const n=pick(8)+1;return {showcasecount:n,showcase:Array.from({length:n},()=>pick(4)?pick(88)+1:0),price:Array.from({length:n},()=>pick(5000))};};
   const other=(id,name)=>{const s={id,status:1,shopname:name,item:stock(),money:900000,paytoday:3,saletoday:40,time:now-50000,rank:pick(10001),job:['',...profile.jobs][pick(6)],guild:pick(2)?'aka':'',exp:pick(3)===0?{3:[60,300][pick(2)]}:{},...shelves()};s.item[86]=pick(2);return s;};
   const others=[other(102,'隔壁店'),other(103,'對面店')];
   const files={},town=(name,i,n)=>[now+(pick(8)?100000+i:-5),name,[101,102,150][pick(3)],discoveryGoods[n-1][pick(7)][0],pick(5000)+100,pick(4)].join(',')+'\n';
   // The voyage that finds new land has always written its sea before: without
   // that file the original would overwrite the first town with the header.
   for(let n=1;n<=6;n++)if(pick(6)||func==='newtown'&&n===param[0]){
    const count=func==='newtown'&&k%12===7?10:pick(4);
    files['sea'+n]=[pick(101),[pick(100),pick(12)][pick(2)],[pick(100),pick(8)][pick(2)]].join(',')+'\n'+Array.from({length:count},(_,i)=>town('城'+i,i,n)).join('');
   }
   let job=k%4===3?'':rule.jobTimeModifier?.job??rule.needJob??['',...profile.jobs][pick(6)];
   if(sails)job=k%13===12?'shipb':NEED[rule.streetBefore][k%NEED[rule.streetBefore].length];
   if(func==='meetpp')job=['pirate','pros'][k%2];
   if(sails||voyages){
    const doubled=['pirate','pros'].includes(job)?[2,4,2]:[1,1,1],ability=Array.from({length:6},()=>pick(5)?pick(100)+1:0);
    if(k%11)files['101-abi'+rule.itemId]=['5','6','','','',...ability,...[16,8,16].map((v,i)=>v*doubled[i])].join(',');
    if(voyages&&k%11){
     const back=now+(k%7===0?500:-500),sea=pick(6)+1,sunk=k%5===4;
     files['101-exp'+rule.itemId]=(func==='meetexp'?[back,sea,...(sunk?[1]:[0,...[[],[1],['',1],[1,1]][k%4]])]:
      func==='meetrtp'?[back,sunk?1:'','遠方城',discoveryGoods[sea-1][pick(7)][0],pick(300),pick(9000000)]:
      [back,sea,...(sunk?[1]:[0,pick(30),...(k%3?[discoveryGoods[sea-1][pick(7)][0],pick(200)]:[])])]).join(',');
    }else if(sails&&k%12===11)files['101-exp'+rule.itemId]=now+500+',1,0';
   }
   const exp={[rule.itemId]:[1000,rule.needExperience,500,Math.max(rule.needExperience,40)][k%4]};
   if(k%5===4)Object.assign(exp,{[rule.itemId%88+1]:990,[(rule.itemId+1)%88+1]:980,[(rule.itemId+2)%88+1]:970});
   if(func==='jobport'){
    for(const id of rule.params[1].split(':').map(Number)){if(pick(3)===0)exp[id]=pick(1000)+1;if(id>25&&pick(2)){item[id-1]=1;files['101-abi'+id]='5,,,,,20,8,0,0,0,0,6,3,6';if(pick(2))files['101-exp'+id]=now+5+',1,0';}}
    if(k%3)delete exp[param[0]];
   }
   const run={itemId:rule.itemId,useId:rule.useId,count:rule.singleUseOnly?1:[1,3,40][k%3],now,safety:pick(10001),files,draws:Array.from({length:400},()=>pick(3)?next():pick(8)?Math.trunc(next()/20):0),
    shop:{id:101,status:1,name:'店主',shopname:'商船',item,job,guild:k%3?'aka':'',exp,money:[5000000,900000,rule.money||5000000][k%3],paytoday:7,saletoday:9,rank:pick(10001),time:now-[250000,90000,400000][k%3],point:k%6===5?100:30000,...shelves()},
    others,targetIndex:rule.streetCallback?.needsTarget?[1,2,1,0][k%4]:0,wholesale:limits.map(l=>Math.trunc(l.wslimit*pick(3)/2))};
   if(rule.streetCallback?.messageLimit)run.message=k%10===9?'':k%10===8?'城;名':k%10===6?'城0':'新城'+k;
   if(rule.streetBefore==='routesel'){const lines=(files['sea'+param[1]]??'\n').split('\n').length-2;run.select=String(lines>0?pick(lines)+1:1);}
   out.push(run);
  }
 }
 return out;
}
const requests=runs(),perl=original({runs:requests});
const bare=text=>(text??'').replace(/<br>/g,'\n').replace(/<[^>]*>/g,'').trim();

test('all 136 uses compile to what the original compiler makes of them',()=>{
 const rows=(list,messages)=>list.map((r,i)=>({no:r.itemId,count:r.countPerUse,proba:r.probabilityPermille,...(messages[i]?{message:messages[i]}:{})}));
 assert.deepEqual(compiled.map(r=>({itemId:r.itemId,useId:r.useId,name:r.name,info:r.info,scale:r.scale,action:r.action,time:r.time,exptime:r.exptime,
  exp:r.experienceCallback?.points??0,money:r.money,needExperience:r.needExperience,needJob:r.needJob??'',needPoint:r.needPoint??0,arg:r.args.join('|'),params:[...r.params],
  resultOk:r.resultOk,resultNg:r.resultNg,uses:rows(r.uses,r.useMessages),creates:rows(r.creates,r.createMessages)})),perl.uses);
 assert.equal(compiled.filter(r=>!r.supported).length,compiled.length-compiled.filter(r=>r.supported).length);
});
test('every use does exactly what the original does, with its seas and fleets',()=>{
 const byKey=new Map(rules.map(r=>[r.itemId+':'+r.useId,r])),made=new Set(),refusals=new Set(),texts=new Set(),pictures=new Set();let closed=0,empty=0;
 requests.forEach((q,i)=>{
  const key=q.itemId+':'+q.useId,rule=byKey.get(key),expected=perl.runs[i],label=JSON.stringify([key,rule.streetCallback?.func,i]);let pointer=0,prepared=null;
  const world={revision:0,nowSeconds:now,events:null,shops:[structuredClone(q.shop),...structuredClone(q.others)],market:{wholesale:[...q.wholesale]}},before=structuredClone(world);
  const target=rule.streetCallback?.needsTarget?{targetShopId:[101,102,103][q.targetIndex]}:{};
  const command={kind:'use-item',expectedRevision:0,shopId:101,itemId:q.itemId,useId:q.useId,requestedCount:q.count,...target,...(rule.streetCallback?.messageLimit?{message:q.message}:{}),...(q.select?{select:q.select}:{})};
  const project=()=>projectSharedUseItem({world,command,sample:()=>q.draws[pointer++],useItem:{getRule:()=>rule,validateWorld:()=>true,writeMarket:({original})=>original.wholesale,
   prepareStreetUse:({rule,shop})=>prepared=prepareWatlasUse({rule,shop,files:q.files}),resolveExperienceOrder:({exp})=>Object.keys(exp).sort((a,b)=>exp[a]-exp[b]),
   runStreetCallback:x=>runWatlasUse({...x,files:q.files,town:{safety:q.safety},now,catalog,tables,guildNames:{aka:'紅之會'}})}});
  if(!expected.ok||!expected.count&&!expected.refused){
   assert.throws(project,/effective count zero/,label);if(expected.ok)empty++;else closed++;return;
  }
  if(prepared===null&&rule.streetBefore){
   const p=prepareWatlasUse({rule,shop:q.shop,files:q.files});
   assert.deepEqual({name:p.name,info:p.info,uses:p.uses.map(u=>({no:u.itemId,count:u.countPerUse})),options:p.selectOptions?';'+p.selectOptions.map(o=>o.value+';'+o.name+';').join(''):''},
    {...expected.prepared,info:bare(expected.prepared.info)},label);
  }
  if(expected.refused){assert.throws(project,e=>e instanceof StreetUseRefusal&&e.message===expected.refused,label+expected.refused);assert.deepEqual(world,before);refusals.add(expected.refused.replace(/「.*」/,''));return;}
  const result=project(),shop=result.shops[0],r=result.receipt,none=list=>list.map(x=>x??null);
  const view=s=>({id:s.id,exp:s.exp,money:s.money,paytoday:s.paytoday,saletoday:s.saletoday,rank:s.rank,item:s.item,showcasecount:s.showcasecount,showcase:s.showcase,price:s.price});
  assert.deepEqual({shops:result.shops.map(view),job:shop.job,wholesale:[...result.market],time:shop.time,count:r.effectiveCount,log:r.originalInlineLogCalls??[],returned:bare(r.originalFunctionReturn),
   useitem:r.originalUseItem,usemsg:none(r.originalUseMsg),additem:r.originalAddItem,addmsg:none(r.originalAddMsg),drawn:pointer,safety:result.town?.safety??q.safety,
   files:Object.fromEntries(Object.entries({...q.files,...result.files}).filter(([,v])=>v!==null))},
   {shops:expected.shops,job:expected.job,wholesale:expected.wholesale,time:expected.time,count:expected.count,log:expected.log,returned:bare(expected.returned),
   useitem:expected.useitem,usemsg:none(expected.usemsg),additem:expected.additem,addmsg:none(expected.addmsg),drawn:expected.drawn,safety:expected.safety,files:expected.files},label);
  // The page draws what the original showed: background, picture and face.
  const html=expected.returned??'',scene=r.streetScene??{};
  assert.deepEqual([scene.back??null,scene.picture??null,scene.face??null],
   [/url\(img\/(\w+)\.png\)/.exec(html)?.[1]??null,/SRC="img\/([^"]+)\.(?:png|jpg)"/.exec(html)?.[1]??null,/<kao (\w+)>/.exec(html)?.[1]??null],label+' scene');
  assert.deepEqual(world,before,'input is left alone '+label);
  made.add(key);for(const x of [...expected.log.map(l=>l[2]),bare(expected.returned)])if(x)texts.add(x.replace(/\d[\d,]*/g,'#'));
  if(scene.picture)pictures.add(scene.picture);
 });
 assert.deepEqual([...byKey.keys()].filter(k=>!made.has(k)),[]);assert.ok(closed>50&&empty>20,closed+' '+empty);
 const unseen=['葬身大海了','還沒有艦隊返回','罕見的事物','新的陸地','沒有找到任何新的陸地','本次的貿易','海盜的營地','受到海盜船的攻擊','擊沉了四處遊蕩','搶劫了途中','輸給海盜了嗎','輸給海軍了嗎','已經有人在此建立',
  '發現了都市','廣告適得其反','人氣上升了','沒辦法指定自己','沒有加入商會','進行商會廣告後','謠言的作戰成功','謠言的作戰失敗','看門狗捉到','偷竊但失敗了','被偷了總價','無法從自己店裡','熟練度變成了','手續費','似乎有海盜出沒','派遣了海軍'].filter(part=>![...texts].some(x=>x.includes(part)));
 assert.deepEqual(unseen,[]);assert.equal([...pictures].filter(p=>p.startsWith('disc/')).length,48);
 assert.equal(refusals.size,4,[...refusals].join('|'));
});
