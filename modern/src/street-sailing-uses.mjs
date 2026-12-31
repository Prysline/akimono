/** Using fleet goods, reports and town maps (@@USE func, funcb), for any
 * street that sails. `sailing` is the street's entry of street-sailing.mjs.
 *
 * Each function repeats its block of streets/watlas/custom/inc-item-data.cgi:
 * the same order of draws, log rows and changes. Works on copies.
 */
import {StreetUseRefusal} from './street-use-refusal.mjs';
import {SEA_NAMES,fleetFile,readSea,seaFile,voyageFile,writeSea} from './street-sailing.mjs';
const fail=m=>{throw new RangeError('sailing use: '+m);};
const refuse=message=>{throw new StreetUseRefusal(message);};
const int=Math.trunc;
const money=n=>'￥'+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const HOUR=3600;
function explore({shop,param,files,now,rand,fleet,log}){
 const [itemId,n]=param.map(Number),ability=fleet.ability[n-1],exp=shop.exp[itemId]??0,sea=readSea(files.get(seaFile(n)));
 const voyage=[now+HOUR*11+int(rand(7200)),n];
 // Both finds are drawn at departure and only told on the return.
 if(sea.pir*12>100+rand(1900-exp))voyage.push(1);
 else{
  voyage.push(0);
  if(sea.civ+20<rand(ability)+int(exp/50)){voyage[3]=1;sea.civ=Math.min(100,sea.civ+int(rand(3)+1));}
  if(rand(100)+sea.towns.length*12<ability+int(exp/50)){voyage[3]??='';voyage[4]=1;}
 }
 files.put(seaFile(n),writeSea(sea));files.put(voyageFile(shop.id,itemId),voyage.join(','));
 log(0,0,shop.shopname+'已經向'+SEA_NAMES[n]+'派遣了冒險艦隊。');
 return {text:'<br>向'+SEA_NAMES[n]+'派遣了冒險艦隊。',scene:{picture:'map/ship1'}};
}
function trade({shop,shops,param,files,now,rand,fleet,select,catalog}){
 const [itemId,n]=param.map(Number),hold=int(fleet.ability[n-1]/2),sea=readSea(files.get(seaFile(n))),town=sea.towns[Number(select)-1];
 if(town.until<now)refuse('「'+town.name+'」的產品已經快沒有庫存了，無法進行派遣。<br>請變更派遣目的地。');
 town.fleets++;files.put(seaFile(n),writeSea(sea));
 const back=now+HOUR*11+int(rand(7200)),sunk=sea.pir*12>100+rand(1900-(shop.exp[itemId]??0))?1:'';
 const count=int(catalog[town.itemId-1].limit*hold/100),total=town.price*count;
 // Half of the price goes to the shop that found the town, at departure.
 const finder=shops.find(s=>s.id===town.finder);
 if(finder){finder.money+=int(total/2);finder.saletoday=(finder.saletoday??0)+int(total/2);}
 files.put(voyageFile(shop.id,itemId),[back,sunk,town.name,town.itemId,count,total].join(','));
 return {text:'<br>向「'+town.name+'」派遣了貿易艦隊。',scene:{picture:'map/ship1'}};
}
function armed({sailing,shop,param,files,now,rand,fleet,catalog,log}){
 const [itemId,n]=param.map(Number),ability=sailing.armedJobs.includes(shop.job)?fleet.ability[n-1]:0,exp=shop.exp[itemId]??0,sea=readSea(files.get(seaFile(n))),navy=shop.job===sailing.jobs.navy;
 const voyage=[now+HOUR*11+int(rand(7200)),n];
 const sunk=(navy?sea.pir*6:sea.pro*16)>100+rand(1900-exp);
 if(!sunk){
  if(navy){sea.pir=Math.max(0,sea.pir-(int(rand(5))+6));sea.pro=Math.min(100,sea.pro+int(rand(5))+4);}
  else sea.pir=Math.min(100,sea.pir+int(rand(5))+4);
 }
 if(navy)log(0,0,shop.shopname+'向'+SEA_NAMES[n]+'派遣了海軍。');else log(2,0,SEA_NAMES[n]+'似乎有海盜出沒。');
 if(sunk)voyage.push(1);
 else{
  voyage.push(0,int(ability/4+exp/100+rand(5)));
  if(sea.towns.length>0&&sea.pir>rand(20)){
   const {itemId:id}=sea.towns[int(rand(sea.towns.length))];voyage.push(id,int(catalog[id-1].limit*ability/200));
  }
 }
 files.put(seaFile(n),writeSea(sea));files.put(voyageFile(shop.id,itemId),voyage.join(','));
 return {text:'<br>向'+SEA_NAMES[n]+'派遣了'+(navy?'海軍':'海盜船'),scene:{picture:'map/ship1'}};
}
/** Going to the harbour to see whether the fleet is back. */
const meet=({wait,sunkAt,sunkEnd,sunkLog,face,greeting,survivors,report,ending})=>c=>{
 const {sailing,shop,param,files,now,rand,fleet,add,use,log}=c,itemId=Number(param[0]),voyage=files.get(voyageFile(shop.id,itemId)).split(',');
 const scene=picture=>({back:'harbor',picture:'map/'+picture});
 if(now<Number(voyage[0]))return {text:'<br><br>去了港口，但似乎還沒有艦隊返回的跡象。<br>'+wait,scene:{back:'harbor'}};
 files.put(voyageFile(shop.id,itemId),null);
 if(Number(voyage[sunkAt]||0)){
  use(itemId,1);delete shop.exp[itemId];files.put(fleetFile(shop.id,itemId),null);log(2,0,shop.shopname+sunkLog);
  return {text:'<br><br>已經是艦隊返回的時間了。<br>然而，無論等了多久，都看不到艦隊返航。<br><br>顯然是已經葬身大海了。<br>'+sunkEnd+'<br>',scene:scene('ship2')};
 }
 const seamen=int(fleet.seamen*(survivors+rand(30))/100);add(sailing.goods.seaman,seamen);
 return {text:'<br><br>提督：'+greeting+'水手共 '+seamen+' 人平安無事歸來。<br>'+report({...c,voyage})+ending,scene:{...scene('ship1'),face}};
};
const STORM='途中不只遇到颱風還遭到海盜的襲擊，<br>';
const meetExplorers=meet({wait:'讓我們再等一會兒吧。',sunkAt:2,sunkEnd:'想知道他們是不是被海盜襲擊了呢・・・。',sunkLog:'的冒險艦隊葬身大海了。',face:'exp',
 greeting:'哦，我們剛剛抵達。<br>不只遇到颱風還遭到海盜的襲擊，<br>',survivors:70,ending:'報告到此結束。直到開始下一次航海前讓我們休息一會兒吧。',
 report({sailing,voyage,add}){
  const n=Number(voyage[1]);let ret='';
  if(Number(voyage[3]||0)){ret+='在這次航行中，我們發現了一些罕見的事物。<br>已經寫成報告書了，請閱讀。<br>';add(sailing.goods.reports[n-1],1);}
  else ret+='在這次航行中，沒有發現任何罕見的事物。<br>';
  if(Number(voyage[4]||0)){ret+='重要的是，我們發現了新的陸地。可以建造新的貿易城市了！<br>';add(sailing.goods.townMaps[n-1],1);}
  else ret+='在這次航行中，並沒有找到任何新的陸地。<br>';
  return ret;
 }});
const meetTraders=meet({wait:'還是晚點再來吧',sunkAt:1,sunkEnd:'想知道他們是不是被海盜襲擊了呢・・・。',sunkLog:'的貿易艦隊葬身大海了。',face:'rtp',
 greeting:'哦，我們剛剛抵達。<br>'+STORM,survivors:70,ending:'以上是本次的報告',
 report({shop,voyage,add,catalog}){
  const [,,name,id,count,total]=voyage,goods=catalog[id-1];
  // Paid on the return, even when the shop no longer has the money.
  shop.money-=Number(total);shop.paytoday+=Number(total);add(Number(id),Number(count));
  return '本次的貿易，從都市「'+name+'」，<br>購買了'+goods.name+' '+count+goods.scale+'。<br>收購的費用一共是'+money(total)+'。<br>';
 }});
const spoils=(gold,goods)=>({sailing,voyage,add,catalog})=>{
 const [,,,coins,id,count]=voyage;let ret='';
 if(Number(coins||0)){ret+=gold[0]+'<br>'+gold[1]+'金幣 '+coins+'枚。<br>';add(sailing.goods.coin,Number(coins));}
 if(Number(id||0)){ret+=goods[0]+'<br>'+goods[1]+catalog[id-1].name+' '+count+catalog[id-1].scale+'。<br>';add(Number(id),Number(count));}
 return ret;
};
const meetNavy=meet({wait:'還是晚點再來吧',sunkAt:2,sunkEnd:'輸給海盜了嗎・・・。',sunkLog:'的海軍敗給了海盜，葬身大海。',face:'pro',greeting:'哦，我們剛剛抵達。<br>'+STORM,survivors:40,
 ending:'報告到此結束。很自豪能為公共安全做出貢獻。',report:spoils(['這一次，我們找到並清理了一個海盜的營地。','沒收了'],['途中受到海盜船的攻擊，並擊敗了他們','沒收了'])});
const meetPirates=meet({wait:'還是晚點再來吧',sunkAt:2,sunkEnd:'輸給海軍了嗎・・・。',sunkLog:'的海盜船被海軍討伐了。',face:'pir',greeting:'嘿，我們回來啦。<br>'+STORM,survivors:40,
 ending:'怎樣，我們幹得如何呢？這果然是海盜的醍醐味啊！',report:spoils(['這一次，我們擊沉了四處遊蕩的冒險艦隊。','得到了'],['搶劫了途中經過的貿易艦隊','得到了'])});
const meetArmed=c=>(c.shop.job===c.sailing.jobs.navy?meetNavy:meetPirates)(c);

function report({sailing,param,rand,add,discoveries}){
 const n=Number(param[0]),rows=discoveries[n-1],k=int(rand(rows.length)),[name,words,coins]=rows[k];add(sailing.goods.coin,coins);
 return {text:'<br><br>'+name+'<br><br>'+words+'<br>做為獎勵，國王給了'+coins+'枚金幣。',scene:{back:'discover',picture:'disc/'+n+'-'+(k+1)}};
}
function found({shop,param,message,files,now,rand,log,catalog,townGoods}){
 const n=Number(param[0]),sea=readSea(files.get(seaFile(n)));
 if(sea.towns.length>9)return {text:'令人驚訝的是，在這個新發現的城市中已經有設立了商館。<br>看來已經有人在此建立的商館。<br>是誰！誰先建的？'};
 if(!message)refuse('請輸入城市名稱。');
 if(/[,:;\t\r\n<>&]/.test(message))refuse('城市名稱使用了無法使用的文字。');
 const rows=townGoods[n-1],[itemId,from,span]=rows[int(rand(rows.length))];
 const price=int(catalog[itemId-1].price*(from+rand(span))/100);let until=now+86400*8+int(rand(86400)*4);
 for(const t of sea.towns){if(t.until===until)until++;if(t.name===message)refuse('已經有一座同名的城市。請使用其他名稱。');}
 sea.towns.push({until,name:message,finder:shop.id,itemId,price,fleets:0});
 sea.civ=Math.min(100,sea.civ+int(rand(3)));sea.pir=Math.min(100,sea.pir+int(rand(4)));
 files.put(seaFile(n),writeSea(sea));log(2,0,shop.shopname+'發現了都市「'+message+'」。');
 return {text:'<br><br>建立了商館。<br>都市「'+message+'可以進行貿易了。',scene:{picture:'map/trade'}};
}
/** By the name the item file calls them. */
export const SAILING_USES=Object.freeze({exploring:explore,route:trade,attack:armed,meetexp:meetExplorers,meetrtp:meetTraders,meetpp:meetArmed,disc:report,newtown:found});
export const SAILING_BEFORE=Object.freeze(['beforeexp','routesel','nowpp','onlyexp']);
/** The two tables of @@FUNCITEM: what can be found, and what towns sell. */
export function readSailingTables({itemDsl,model}){
 const between=(from,to)=>{const i=itemDsl.indexOf(from),j=itemDsl.indexOf(to,i);if(i<0||j<i)fail('table '+from);return itemDsl.slice(i,j).split('\n');};
 const read=(lines,row)=>{
  const groups=[];
  for(const line of lines){if(/^\t{2}\[\s*$/.test(line))groups.push([]);const m=row.exec(line);if(m)groups.at(-1).push(Object.freeze(m.slice(1)));}
  return groups;
 };
 const discoveries=read(between('my @DISCOVER=(','my @MYDIS=@{$DISCOVER'),/^\t{2}\['([^']+)','([^']+)',(\d+)\],/).map(g=>Object.freeze(g.map(([a,b,n])=>Object.freeze([a,b,Number(n)]))));
 const townGoods=read(between('my @TOWN=(','$no=$data - 1;'),/^\t{2}\[@@ITEMNO "([^"]+)",(\d+),(\d+)\],/).map(g=>Object.freeze(g.map(([name,a,b])=>{
  const item=model.items.find(i=>i.name===name);if(!item)fail('town goods '+name);return Object.freeze([item.id,Number(a),Number(b)]);})));
 if(discoveries.map(g=>g.length).join()!=='8,8,8,8,8,8'||townGoods.map(g=>g.length).join()!=='7,7,7,7,7,7')fail('table sizes');
 return Object.freeze({discoveries:Object.freeze(discoveries),townGoods:Object.freeze(townGoods)});
}
/** funcb: the rule as this shop may use it now, or null. files maps the name
 * of a sea, fleet or voyage file to its text. */
export function prepareSailingUse({sailing,rule,shop,files}){
 const [first,second]=rule.params,before=rule.streetBefore,itemId=Number(first),atSea=files[voyageFile(shop.id,itemId)]!==undefined;
 if(before==='onlyexp')return atSea?rule:null;
 // The original lets a shop that is neither pirate nor navy send armed fleet
 // goods away as they are, without a fleet, supplies or a look at its voyage.
 if(before==='nowpp'&&!sailing.armedJobs.includes(shop.job))return rule;
 const jobs={beforeexp:[sailing.jobs.explorer],routesel:[sailing.jobs.trader],nowpp:sailing.armedJobs}[before];
 if(!jobs)fail('condition '+before);
 if(!jobs.includes(shop.job)||atSea)return null;
 const fleet=sailing.readFleet(files[fleetFile(shop.id,itemId)]);if(!fleet)return null;
 const ability=fleet.ability[Number(second)-1];if(ability<1)return null;
 let selectOptions=null;
 if(before==='routesel'){
  const {towns}=readSea(files[seaFile(Number(second))]);if(!towns.length)return null;
  selectOptions=towns.map((t,i)=>Object.freeze({value:String(i+1),name:t.name}));
 }
 return Object.freeze({...rule,info:rule.info+ability+'%',...(before==='nowpp'?{name:rule.name+(shop.job===sailing.jobs.navy?'派遣偵察':'派遣掠奪')}:{}),
  uses:Object.freeze([[sailing.goods.bread,fleet.bread],[sailing.goods.rum,fleet.rum],[sailing.goods.seaman,fleet.seamen]].map(([id,n])=>Object.freeze({itemId:id,countPerUse:n,probabilityPermille:1000}))),
  useMessages:Object.freeze([null,null,null]),...(selectOptions?{selectOptions:Object.freeze(selectOptions)}:{})});
}
