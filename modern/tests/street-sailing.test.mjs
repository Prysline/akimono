/** Sailing as a module of its own: it must work the same in a street whose
 * goods have other numbers and whose jobs have other names, and a street that
 * lacks what it needs must be refused with the full list. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {WATLAS_STREET_PROFILE,defineSailing,listStreetRuleProfiles} from '../src/platform/street-rule-profiles.mjs';
import {openSailing,readSea,sailingOf} from '../src/street-sailing.mjs';
import {SAILING_USES,prepareSailingUse} from '../src/street-sailing-uses.mjs';
import {isShopFile,keepsStreetFiles,openingStreetFiles,readStreetFiles,writeStreetFiles} from '../src/street-local-files.mjs';

const sea=sailingOf('watlas-street'),COUNT=88,TOTAL=130;
/** Goods n of the sea street is goods moved(n) of the other one. */
const moved=n=>(n*37)%131,back=new Map(Array.from({length:COUNT},(_,i)=>[moved(i+1),i+1]));
const names={explore:'voyager',trader:'merchant',pirate:'raider',pros:'guard',shipb:'wright'};
const other=openSailing({goods:Object.fromEntries(Object.entries(sea.goods).map(([k,v])=>[k,Array.isArray(v)?v.map(moved):moved(v)])),
 jobs:Object.fromEntries(Object.entries(sea.jobs).map(([k,v])=>[k,names[v]]))});
function mixed(seed){let a=seed>>>0;return n=>{a=(a+0x6D2B79F5)>>>0;let x=Math.imul(a^a>>>15,a|1);x^=x+Math.imul(x^x>>>7,x|61);return Math.floor(((x^x>>>14)>>>0)/4294967296*n);};}
const spread=(list,fill)=>{const out=Array(TOTAL).fill(fill);list.forEach((v,i)=>{out[moved(i+1)-1]=v;});return out;};
const gather=list=>Array.from({length:COUNT},(_,i)=>list[moved(i+1)-1]);
const catalog=Array.from({length:COUNT},(_,i)=>({name:'商品'+(i+1),price:100*(i+1),limit:50+i,scale:'個'}));
const discoveries=Array.from({length:6},(_,i)=>Array.from({length:8},(_,k)=>['發現'+i+k,'說明',k+1])),townGoods=Array.from({length:6},(_,i)=>Array.from({length:7},(_,k)=>[52+i*6+k%6,40,30]));

test('only the sea street sails, and its goods and jobs are those of its own item file',()=>{
 assert.deepEqual(listStreetRuleProfiles().filter(p=>sailingOf(p.ruleModuleId)).map(p=>p.ruleModuleId),['watlas-street']);
 assert.deepEqual(WATLAS_STREET_PROFILE.sailing,{jobs:{explorer:'explore',trader:'trader',pirate:'pirate',navy:'pros'},goods:{ships:[5,6,7,8,9,10,11],bread:18,rum:19,seaman:20,coin:51,
  exploreFleets:[26,27,28,29],tradeFleets:[30,31,32,33],armedFleets:[34,35,36,37],reports:[39,40,41,42,43,44],townMaps:[45,46,47,48,49,50],firstTownGoods:55}});
 for(const id of [null,'','standard-street','uron-street','constructor'])assert.equal(sailingOf(id),null);
});
test('a street that lacks goods for sailing is refused with everything it lacks',()=>{
 const needs={jobs:{},goods:{ships:'abcdefg'.split('').map(c=>'sea:ship-'+c),bread:'sea:bread',rum:'sea:lamb',seaman:'sea:seaman',coin:'sea:coin',firstTownGoods:'standard:maruta',
  ...Object.fromEntries([['exploreFleets','a'],['tradeFleets','b'],['armedFleets','c']].map(([k,f])=>[k,[...'abcd'].map(c=>'sea:convoy-'+f+c)])),reports:[...'abcdef'].map(c=>'sea:discover-'+c),townMaps:[...'abcdef'].map(c=>'sea:town-'+c)}};
 assert.throws(()=>defineSailing('standard-street-source-v1',needs),error=>{
  assert.equal(error.message.split('(sea:').length-1,35);assert.ok(!error.message.includes('standard:maruta'));return error.message.includes('bread (sea:bread)')&&error.message.includes('tradeFleets.3 (sea:convoy-bc)');});
 assert.throws(()=>defineSailing('watlas-street-source-v1',{...needs,goods:{...needs.goods,ships:['sea:ship-a']}}),/7 ships/);
 assert.throws(()=>openSailing({jobs:sea.jobs,goods:{...sea.goods,rum:sea.goods.bread}}),/goods and jobs/);
 assert.throws(()=>openSailing({goods:sea.goods,jobs:{...sea.jobs,navy:'pirate'}}),/goods and jobs/);
});
test('fleets are the same in a street with other numbers and jobs',()=>{
 let formed=0;
 for(let k=0;k<400;k++){
  const next=mixed(k*31+7),job=['explore','trader','pirate','pros','shipb'][next(5)],slot=next(4),item=Array.from({length:COUNT},()=>next(4)),picks={};
  for(let n=next(5);n>0;n--){const id=sea.goods.ships[next(7)];picks[id]=(picks[id]??0)+1;}
  const run=(sailing,shop,chosen)=>{try{return sailing.formFleet({shop,slot,picks:chosen,fleet:null,atSea:false});}catch(e){return {code:e.code};}};
  const a=run(sea,{id:101,job,item},picks),b=run(other,{id:101,job:names[job],item:spread(item,0)},Object.fromEntries(Object.entries(picks).map(([id,n])=>[moved(Number(id)),n])));
  if(a.code){assert.equal(b.code,a.code);continue;}
  assert.equal(b.itemId,moved(a.itemId));assert.deepEqual(gather(b.item),a.item);
  const x=sea.readFleet(a.bytes),y=other.readFleet(b.bytes);
  if(x){formed++;assert.deepEqual({...y,ships:y.ships.map(id=>back.get(id))},x);}else assert.equal(y,null);
 }
 assert.ok(formed>50,String(formed));
});
test('voyages, reports and new towns are the same in a street with other numbers and jobs',()=>{
 const seen={};
 for(const [func,effect] of Object.entries(SAILING_USES))for(let k=0;k<120;k++){
  const next=mixed(k*977+func.length*13),n=next(6)+1,{goods}=sea;
  const job={exploring:'explore',route:'trader',meetexp:'explore',meetrtp:'trader'}[func]??['pirate','pros'][k%2];
  const itemId=sea.fleetGoods(job)[next(4)],first=['disc','newtown'].includes(func)?n:itemId;
  const row=()=>[1000000+next(9000),'城'+next(1000)+k,101+next(2),52+next(30),100+next(900),next(3)],towns=Array.from({length:1+next(3)},row).filter((t,i,all)=>all.findIndex(u=>u[1]===t[1]||u[0]===t[0])===i);
  const header=[next(60),next(30),next(30)].join(','),sunk=k%5===4;
  const voyage=func==='meetexp'?[500,n,...(sunk?[1]:[0,1,1])]:func==='meetrtp'?[500,sunk?1:'','遠方城',52+next(30),1+next(30),next(90000)]:[500,n,...(sunk?[1]:[0,next(30),52+next(30),1+next(40)])];
  const stock=Array.from({length:COUNT},(_,i)=>next(catalog[i].limit)),draws=mixed(k+5),draws2=mixed(k+5);
  const play=(sailing,to,jobName,items,cat,rows)=>{
   const changed={},logs=[],files={['sea'+n]:header+'\n'+towns.map(t=>t.map((v,i)=>i===3?to(v):v).join(',')+'\n').join(''),
    ['101-exp'+to(itemId)]:voyage.map((v,i)=>v!==''&&(func==='meetrtp'?i===3:func==='meetpp'&&i===4)?to(v):v).join(',')};
   const shop={id:101,job:jobName,shopname:'商船',item:items,money:900000,paytoday:0,exp:{[to(itemId)]:600}},draw=sailing===sea?draws:draws2;
   const result=effect({sailing,shop,shops:[shop,{id:102,shopname:'隔壁',money:0}],param:[String(first===itemId?to(itemId):first),String(n)],select:'1',message:'新城',now:1000,catalog:cat,discoveries,townGoods:rows,
    fleet:{ships:[],ability:[40,50,60,70,80,90],bread:5,rum:3,seamen:20},rand:m=>draw(1000000)/1000000*(m||1),files:{get:x=>Object.hasOwn(changed,x)?changed[x]:files[x]??null,put:(x,b)=>{changed[x]=b;}},
    log:(...r)=>logs.push(r),use:(id,c)=>{shop.item[id-1]-=c;},add:(id,c)=>{shop.item[id-1]+=c;}});
   return {result,logs,changed,shop};
  };
  const a=play(sea,x=>x,job,[...stock],catalog,townGoods),b=play(other,moved,names[job],spread(stock,0),spread(catalog,null),townGoods.map(g=>g.map(([id,...r])=>[moved(id),...r])));
  assert.deepEqual(b.result,a.result,func+k);assert.deepEqual(b.logs,a.logs);assert.equal(b.shop.money,a.shop.money);assert.deepEqual(gather(b.shop.item),a.shop.item,func+k);
  const plain=(files,from)=>Object.fromEntries(Object.entries(files).map(([name,text])=>{
   const m=/^(101-(?:exp|abi))(\d+)$/.exec(name);if(!m){const s=readSea(text);return [name,{...s,towns:s.towns.map(t=>({...t,itemId:from(t.itemId)}))}];}
   const v=text?.split(',');if(v&&func==='route')v[3]=String(from(Number(v[3])));if(v&&func==='attack'&&v[4])v[4]=String(from(Number(v[4])));return [m[1]+from(Number(m[2])),v?.join(',')??null];}));
  assert.deepEqual(plain(b.changed,id=>back.get(id)),plain(a.changed,id=>id),func+k);seen[func]=(seen[func]??0)+1;
 }
 assert.deepEqual(Object.values(seen),Array(8).fill(120));
 // What a shop needs before it can send a fleet names the goods of its street.
 const files={'sea1':'5,5,0\n9000000,倫敦市,0,'+moved(55)+',800,0\n',['101-abi'+moved(30)]:[moved(5),'','','','',20,8,0,0,0,0,6,3,6].join(',')},rule={streetBefore:'routesel',params:[String(moved(30)),'1'],info:'',name:''};
 assert.deepEqual(prepareSailingUse({sailing:other,rule,shop:{id:101,job:'merchant'},files}).uses.map(u=>[back.get(u.itemId),u.countPerUse]),[[18,6],[19,3],[20,6]]);
 assert.equal(prepareSailingUse({sailing:other,rule,shop:{id:101,job:'trader'},files}),null);
});
test('the save takes only the seas and fleets of a street that sails',()=>{
 const file=bytes=>({bytes,mtime:1}),fleet='5,,,,,20,8,0,0,0,0,6,3,6';
 assert.ok(isShopFile('101-abi26.cgi',file(fleet),'watlas-street'));assert.ok(isShopFile('101-exp30.cgi',file('9,,城,55,1,2'),'watlas-street'));assert.ok(isShopFile('101-exp26.cgi',file('9,1,0'),'watlas-street'));
 for(const [name,bytes,street] of [['101-abi25.cgi',fleet,'watlas-street'],['101-abi38.cgi',fleet,'watlas-street'],['101-abi26.cgi',fleet.replace('5','4'),'watlas-street'],['101-exp30.cgi','9,1,0','watlas-street'],
  ['101-exp26.cgi','9,,城,55,1,2','watlas-street'],['101-abi26.cgi',fleet,'standard-street'],['101-abi26.cgi',fleet,'uron-street'],['101-abi26.cgi',fleet,undefined]])assert.ok(!isShopFile(name,file(bytes),street),name+' '+street);
 assert.equal(openingStreetFiles('watlas-street',1000)['sea1.cgi'].bytes,'5,5,0\n433000,倫敦市,0,55,800,0\n');
 for(const street of ['standard-street','uron-street']){
  assert.ok(!keepsStreetFiles(street));assert.deepEqual(openingStreetFiles(street,1000),{});assert.deepEqual(readStreetFiles({streetId:street,period:{disk:{streetLocalFiles:{'sea1.cgi':{bytes:'1,1,1\n'}}}}}),{});
  assert.throws(()=>writeStreetFiles({disk:{streetLocalFiles:{}},streetId:street,written:{sea1:'1,1,1\n'},nowSeconds:1}),RangeError);
 }
 const write=written=>writeStreetFiles({disk:{streetLocalFiles:{}},streetId:'watlas-street',written,nowSeconds:7});
 assert.equal(write({'101-abi26':fleet}).subdata['101-abi26.cgi'].mtime,7);assert.throws(()=>write({'101-abi25':fleet}),RangeError);
});
