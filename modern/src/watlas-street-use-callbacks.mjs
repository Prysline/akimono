/** The uses of the sea street that run code of their own (@@USE func, funcb).
 *
 * Each function repeats its block of streets/watlas/custom/inc-item-data.cgi:
 * the same order of draws, log rows and changes. The rule file is pinned by
 * the compiler, so a changed source never reaches this file. Text keeps the
 * original words with <br> as the only markup; pictures and faces are named
 * in `scene`, for the page to draw. Works on copies; the core commits them.
 */
import {requireGoods} from './platform/street-goods.mjs';
import {WATLAS_STREET_PROFILE as profile} from './watlas-street-profile.mjs';
import {StreetUseRefusal,readUseMessage} from './uron-street-use-callbacks.mjs';
import {SEA_NAMES,seaFile,fleetFile,voyageFile,readSea,writeSea,readFleet} from './watlas-street-sea.mjs';
const fail=m=>{throw new RangeError('sea street use: '+m);};
const refuse=message=>{throw new StreetUseRefusal(message);};
const int=Math.trunc,MAX_RANK=10000,FINE=500000;
/** The goods these effects take, give or look at. Reports and town maps are
 * numbered by sea, from the one of the first sea. */
const {BREAD,RUM,SEAMAN,COIN,ADVERTISING,DOG,REPORT,TOWN_MAP}=requireGoods(profile.settingsVersionId,{
 BREAD:'sea:bread',RUM:'sea:lamb',SEAMAN:'sea:seaman',COIN:'sea:coin',ADVERTISING:'sea:cm',DOG:'sea:defence-manbiki',REPORT:'sea:discover-a',TOWN_MAP:'sea:town-a'});
const money=n=>'￥'+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const TITLES=Object.freeze({shipb:'造船屋',explore:'冒險家',trader:'貿易商',pirate:'海盜',pros:'海軍司令'});
const raise=(shop,up)=>{shop.rank=Math.min(MAX_RANK,shop.rank+up);};

function career({shop,param,files,catalog,log}){
 const [bookText,gone,rate,job]=param,book=Number(bookText);
 shop.job=job;log(3,0,shop.shopname+'轉職成「'+TITLES[job]+'」了。');
 let own=shop.exp[book]??0,lost=0;
 let ret='拿著一本書，走向了轉職的神殿。<br><br>神官阿姆扎：<br>…嗯。想成為'+TITLES[job]+'啊<br>全知全能的神啊！<br>就在此時此刻，讓'+shop.shopname+
  '<br>在'+TITLES[job]+'的道路上前進吧！<br>轉職成'+TITLES[job]+'了。<br>';
 for(const id of gone.split(':').map(Number)){
  const exp=shop.exp[id];if(!shop.item[id-1]&&!exp)continue;
  lost+=exp??0;delete shop.exp[id];
  files.put(fleetFile(shop.id,id),null);files.put(voyageFile(shop.id,id),null);
  let text='失去了'+catalog[id-1].name;
  if(shop.item[id-1]){shop.item[id-1]=0;text+='（手續費 '+money(50000)+'）';shop.money+=50000;}
  text+='。';log(0,shop.id,text);ret+=text+'<br>';
 }
 own=Math.min(1000,own+int(lost*Number(rate)));
 const text=catalog[book-1].name+'的熟練度變成了 '+int(own/10)+'%。';
 log(0,shop.id,text);shop.exp[book]=own;
 return {text:ret+text+'<br>',scene:{face:'amza'}};
}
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
function armed({shop,param,files,now,rand,fleet,catalog,log}){
 const [itemId,n]=param.map(Number),ability=['pirate','pros'].includes(shop.job)?fleet.ability[n-1]:0,exp=shop.exp[itemId]??0,sea=readSea(files.get(seaFile(n))),navy=shop.job==='pros';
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
 const {shop,param,files,now,rand,fleet,add,use,log}=c,itemId=Number(param[0]),voyage=files.get(voyageFile(shop.id,itemId)).split(',');
 const scene=picture=>({back:'harbor',picture:'map/'+picture});
 if(now<Number(voyage[0]))return {text:'<br><br>去了港口，但似乎還沒有艦隊返回的跡象。<br>'+wait,scene:{back:'harbor'}};
 files.put(voyageFile(shop.id,itemId),null);
 if(Number(voyage[sunkAt]||0)){
  use(itemId,1);delete shop.exp[itemId];files.put(fleetFile(shop.id,itemId),null);log(2,0,shop.shopname+sunkLog);
  return {text:'<br><br>已經是艦隊返回的時間了。<br>然而，無論等了多久，都看不到艦隊返航。<br><br>顯然是已經葬身大海了。<br>'+sunkEnd+'<br>',scene:scene('ship2')};
 }
 const seamen=int(fleet.seamen*(survivors+rand(30))/100);add(SEAMAN,seamen);
 return {text:'<br><br>提督：'+greeting+'水手共 '+seamen+' 人平安無事歸來。<br>'+report({...c,voyage})+ending,scene:{...scene('ship1'),face}};
};
const STORM='途中不只遇到颱風還遭到海盜的襲擊，<br>';
const meetExplorers=meet({wait:'讓我們再等一會兒吧。',sunkAt:2,sunkEnd:'想知道他們是不是被海盜襲擊了呢・・・。',sunkLog:'的冒險艦隊葬身大海了。',face:'exp',
 greeting:'哦，我們剛剛抵達。<br>不只遇到颱風還遭到海盜的襲擊，<br>',survivors:70,ending:'報告到此結束。直到開始下一次航海前讓我們休息一會兒吧。',
 report({voyage,add}){
  const n=Number(voyage[1]);let ret='';
  if(Number(voyage[3]||0)){ret+='在這次航行中，我們發現了一些罕見的事物。<br>已經寫成報告書了，請閱讀。<br>';add(REPORT+n-1,1);}
  else ret+='在這次航行中，沒有發現任何罕見的事物。<br>';
  if(Number(voyage[4]||0)){ret+='重要的是，我們發現了新的陸地。可以建造新的貿易城市了！<br>';add(TOWN_MAP+n-1,1);}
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
const spoils=(gold,goods)=>({voyage,add,catalog})=>{
 const [,,,coins,id,count]=voyage;let ret='';
 if(Number(coins||0)){ret+=gold[0]+'<br>'+gold[1]+'金幣 '+coins+'枚。<br>';add(COIN,Number(coins));}
 if(Number(id||0)){ret+=goods[0]+'<br>'+goods[1]+catalog[id-1].name+' '+count+catalog[id-1].scale+'。<br>';add(Number(id),Number(count));}
 return ret;
};
const meetNavy=meet({wait:'還是晚點再來吧',sunkAt:2,sunkEnd:'輸給海盜了嗎・・・。',sunkLog:'的海軍敗給了海盜，葬身大海。',face:'pro',greeting:'哦，我們剛剛抵達。<br>'+STORM,survivors:40,
 ending:'報告到此結束。很自豪能為公共安全做出貢獻。',report:spoils(['這一次，我們找到並清理了一個海盜的營地。','沒收了'],['途中受到海盜船的攻擊，並擊敗了他們','沒收了'])});
const meetPirates=meet({wait:'還是晚點再來吧',sunkAt:2,sunkEnd:'輸給海軍了嗎・・・。',sunkLog:'的海盜船被海軍討伐了。',face:'pir',greeting:'嘿，我們回來啦。<br>'+STORM,survivors:40,
 ending:'怎樣，我們幹得如何呢？這果然是海盜的醍醐味啊！',report:spoils(['這一次，我們擊沉了四處遊蕩的冒險艦隊。','得到了'],['搶劫了途中經過的貿易艦隊','得到了'])});
const meetArmed=c=>(c.shop.job==='pros'?meetNavy:meetPirates)(c);

function report({param,rand,add,discoveries}){
 const n=Number(param[0]),rows=discoveries[n-1],k=int(rand(rows.length)),[name,words,coins]=rows[k];add(COIN,coins);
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
const WANTED=Object.freeze([['shipb',10],['explore',15],['trader',55],['pirate',10],['pros',10]]);
function wanted({shops}){
 const count={};let sum=0;for(const s of shops)if(s.job){count[s.job]=(count[s.job]??0)+1;sum++;}
 // 100 is balanced, more is too many shops of that job, less is too few.
 const jobs=WANTED.map(([job,share])=>({job,name:TITLES[job],percent:int(sum?(count[job]??0)/sum/share*100*100:100)}));
 return {text:'<br><br>'+jobs.map(j=>j.name+'：'+j.percent+'%<br>').join(''),scene:{back:'harbor',jobs}};
}
const advice=()=>({scene:{back:'harbor',face:'bal'},text:'<br><br>海雷丁：想尋求咱的意見，真是好膽量。<br>聽好了，禮物卷交換什麼，是非常重大的選擇。<br>你的第一個生活將由此決定，所以現在找出什麼職業是有利的。<br><br>'+
 '１．造船很適合初學者，但同業很多時會很難生存。<br>２．貿易，歐洲的海盜出現率太高的話會虧損。<br>３．冒險，歐洲的海盜出現率要低，未開拓的區域要高才好。<br>'+
 '４．海盜，歐洲的海軍偵察率太高的話還是別幹的好。<br>５．海軍，歐洲的海盜出現率太低的話會虧損。<br><br>知道了嗎？此外，不失敗的最大技巧是，去閱讀圖書館的資料吧。'});

const publicity=shop=>int(500*(2-shop.rank/5000));
function advertise({shop,rand,log}){
 const up=publicity(shop);let ret;
 if(rand(1000)<250){
  shop.rank=Math.max(1000,shop.rank-up);ret='廣告適得其反：人氣降低了'+int(up/100);
  log(0,shop.id,ret);log(3,0,shop.shopname+'把廣告貼出來後得到了反效果');return ret;
 }
 raise(shop,up);ret='進行廣告宣傳後：人氣上升了'+int(up/100)+'%';log(0,shop.id,ret);log(3,0,shop.shopname+'進行了廣告宣傳');return ret;
}
function advertiseOther({shop,target,log}){
 if(shop===target)return '沒辦法指定自己的商店';
 const up=publicity(target),ret='進行廣告宣傳後，'+target.shopname+'的人氣上升了'+int(up/100)+'%';raise(target,up);
 log(0,shop.id,ret);log(3,0,shop.shopname+'對'+target.shopname+'進行了廣告宣傳。');return ret;
}
function advertiseGuild({shop,shops,guildNames,log}){
 if(!shop.guild)return '沒有加入商會無法進行商會廣告';
 log(3,0,shop.shopname+'的商會「'+(guildNames[shop.guild]??'')+'」進行了廣告宣傳');
 for(const other of shops)if((other.guild??'')===shop.guild){
  const up=publicity(other);raise(other,up);log(0,shop.id,'進行商會廣告後，'+other.shopname+'的人氣上升了'+int(up/100)+'%');
 }
 return '進行商會廣告';
}
const resize=({shop,param,log})=>{
 const count=Number(param[0]),fit=list=>Array.from({length:count},(_,i)=>i<shop.showcasecount?list[i]:0);
 shop.showcase=fit(shop.showcase);shop.price=fit(shop.price);shop.showcasecount=count;
 const ret='展示架已經改成'+count+'個了';log(0,shop.id,ret);log(3,0,shop.shopname+'的展示架已經變成'+count+'個了');return ret;
};
const sellCoins=({shop,count})=>{shop.money+=8000*count;return '變賣金額：'+money(8000*count);};
function rumour({shop,target,rand,log}){
 const won=rand(1000)<800&&!target.exp[ADVERTISING],ret='散佈'+target.shopname+'謠言的作戰'+(won?'成功了。':'失敗了。');
 if(won){target.rank-=int(target.rank/3);log(0,shop.id,ret);log(2,0,target.shopname+'因為謠言的關係人氣下降了。');}
 else{
  target.exp[ADVERTISING]=Math.max(0,(target.exp[ADVERTISING]??0)-100);shop.rank-=int(shop.rank/4);
  log(0,shop.id,ret);log(3,0,shop.shopname+'的策畫散佈'+target.shopname+'的謠言。');
 }
 return ret;
}
function steal({shop,target,rand,limits,town,log}){
 if(shop.id===target.id)return '無法從自己店裡偷東西。偷竊失敗了。';
 const failed='偷竊失敗了。賠償金'+money(FINE)+'已經被扣留。';
 const pay=news=>{
  shop.rank-=int(shop.rank/4);target.money+=FINE;target.saletoday=(target.saletoday??0)+FINE;shop.money-=FINE;shop.paytoday+=FINE;
  log(3,0,shop.shopname+'曾經向'+target.shopname+'進行偷竊'+news);log(3,0,shop.shopname+'向'+target.shopname+'支付了賠償金'+money(FINE)+'。');log(0,shop.id,failed);return failed;
 };
 if(target.item[DOG-1])return pay('，但被看門狗捉到了。');
 if(rand(1000)>900)return pay('但失敗了。');
 let value=0;
 for(let i=0;i<target.showcasecount;i++){
  const id=target.showcase[i];if(!id)continue;
  const n=Math.min(int(target.item[id-1]*3/4),limits[id-1].limit-shop.item[id-1]);
  target.item[id-1]-=n;shop.item[id-1]+=n;value+=n*target.price[i];
 }
 town.safety=int(town.safety*18/19);
 log(2,0,value?target.shopname+'被偷了總價大概'+money(value)+'的損失':'闖進'+target.shopname+'的小偷什麼都沒拿就逃走了。');
 log(0,shop.id,'偷竊成功了');return '偷竊成功了';
}
const LOCAL=Object.freeze({'3:0':advertise,'3:1':advertiseOther,'3:2':advertiseGuild,'22:4':sellCoins,'88:0':rumour,...Object.fromEntries(Array.from({length:8},(_,i)=>['4:'+i,resize]))});
const NAMED=Object.freeze({jobport:career,exploring:explore,route:trade,attack:armed,meetexp:meetExplorers,meetrtp:meetTraders,meetpp:meetArmed,disc:report,newtown:found,jobwant:wanted,advice,stole:steal});
const BEFORE=Object.freeze(['jobcheck','beforeexp','routesel','nowpp','onlyexp']);
const effectOf=rule=>LOCAL[rule.itemId+':'+rule.useId]??NAMED[rule.streetCallback?.func??rule.callback?.func]??null;

/** Turn the closed rules of the compiler into runnable ones. */
export function openWatlasUses(rules){
 return Object.freeze(rules.map(r=>{
  if(r.supported)return r;
  const {callback,...rule}=r,message=r.args.find(a=>/^message\d+$/.test(a));
  if(!effectOf(r)||callback.before!==null&&!BEFORE.includes(callback.before))fail('no effect for '+r.itemId+'/'+r.useId);
  return Object.freeze({...rule,supported:true,...(callback.before?{streetBefore:callback.before}:{}),
   streetCallback:Object.freeze({func:callback.func,params:r.params,wholeStreet:true,needsTarget:r.args.includes('target'),messageLimit:message?Number(message.slice(7)):0,instant:r.time===0})});
 }));
}
/** The two tables of @@FUNCITEM: what can be found, and what towns sell. */
export function readWatlasTables({itemDsl,model}){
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
export function prepareWatlasUse({rule,shop,files}){
 const [first,second]=rule.params,before=rule.streetBefore,itemId=Number(first),atSea=files[voyageFile(shop.id,itemId)]!==undefined;
 if(before==='jobcheck')return shop.job===rule.params[3]?null:rule;
 if(before==='onlyexp')return atSea?rule:null;
 // The original lets a shop that is neither pirate nor navy send armed fleet
 // goods away as they are, without a fleet, supplies or a look at its voyage.
 if(before==='nowpp'&&!['pirate','pros'].includes(shop.job))return rule;
 const jobs={beforeexp:['explore'],routesel:['trader'],nowpp:['pirate','pros']}[before];
 if(!jobs.includes(shop.job)||atSea)return null;
 const fleet=readFleet(files[fleetFile(shop.id,itemId)]);if(!fleet)return null;
 const ability=fleet.ability[Number(second)-1];if(ability<1)return null;
 let selectOptions=null;
 if(before==='routesel'){
  const {towns}=readSea(files[seaFile(Number(second))]);if(!towns.length)return null;
  selectOptions=towns.map((t,i)=>Object.freeze({value:String(i+1),name:t.name}));
 }
 return Object.freeze({...rule,info:rule.info+ability+'%',...(before==='nowpp'?{name:rule.name+(shop.job==='pros'?'派遣偵察':'派遣掠奪')}:{}),
  uses:Object.freeze([[BREAD,fleet.bread],[RUM,fleet.rum],[SEAMAN,fleet.seamen]].map(([id,n])=>Object.freeze({itemId:id,countPerUse:n,probabilityPermille:1000}))),
  useMessages:Object.freeze([null,null,null]),...(selectOptions?{selectOptions:Object.freeze(selectOptions)}:{})});
}
/** Run one effect. shops holds the copies to change, shop and target among them. */
export function runWatlasUse({rule,shop,target,shops,count,message,select,random,limits,files,town,now,catalog,tables,guildNames={}}){
 const effect=effectOf(rule);if(!effect||!rule.streetCallback)fail('unknown effect');
 const logs=[],useItems=[],useMessages=[],addItems=[],addMessages=[],changed={},nextTown={...town};
 const access={get:name=>Object.hasOwn(changed,name)?changed[name]:files[name]??null,put:(name,bytes)=>{if(bytes===null&&files[name]===undefined)delete changed[name];else changed[name]=bytes;}};
 const itemId=Number(rule.params[0]),fleetBytes=itemId>=26&&itemId<=37?files[fleetFile(shop.id,itemId)]:undefined;
 const result=effect({shop,target,shops,count,message,select,limits,param:rule.params,files:access,town:nextTown,now,catalog,guildNames,...tables,
  fleet:fleetBytes===undefined?null:readFleet(fleetBytes),rand:n=>random()*(n||1),log:(level,id,text)=>logs.push([level,id,text]),
  use:(id,n,text=null)=>{const taken=Math.min(n,shop.item[id-1]);shop.item[id-1]-=taken;useItems.push([id,taken]);useMessages.push(text);},
  add:(id,n,text=null)=>{const have=shop.item[id-1],limit=limits[id-1].limit,given=limit<have+n?limit-have:n;shop.item[id-1]+=given;addItems.push([id,given]);addMessages.push(text);}});
 const {text,scene=null}=typeof result==='string'?{text:result}:result;
 return {returned:text,scene,logs,useItems,useMessages,addItems,addMessages,...(Object.keys(changed).length?{files:changed}:{}),...(nextTown.safety!==town?.safety?{town:nextTown}:{})};
}
export {readUseMessage};
