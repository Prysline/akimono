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
import {readUseMessage} from './uron-street-use-callbacks.mjs';
import {fleetFile,sailingOf,voyageFile} from './street-sailing.mjs';
import {SAILING_BEFORE,SAILING_USES,prepareSailingUse,readSailingTables} from './street-sailing-uses.mjs';
const fail=m=>{throw new RangeError('sea street use: '+m);};
const int=Math.trunc,MAX_RANK=10000,FINE=500000;
/** The goods these effects look at. Going to sea is street-sailing-uses.mjs. */
const {ADVERTISING,DOG}=requireGoods(profile.settingsVersionId,{ADVERTISING:'sea:cm',DOG:'sea:defence-manbiki'}),sailing=sailingOf(profile.ruleModuleId);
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
const NAMED=Object.freeze({...SAILING_USES,jobport:career,jobwant:wanted,advice,stole:steal});
const BEFORE=Object.freeze(['jobcheck',...SAILING_BEFORE]);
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
/** funcb: the rule as this shop may use it now, or null. */
export function prepareWatlasUse({rule,shop,files}){
 if(rule.streetBefore==='jobcheck')return shop.job===rule.params[3]?null:rule;
 return prepareSailingUse({sailing,rule,shop,files});
}
/** Run one effect. shops holds the copies to change, shop and target among them. */
export function runWatlasUse({rule,shop,target,shops,count,message,select,random,limits,files,town,now,catalog,tables,guildNames={}}){
 const effect=effectOf(rule);if(!effect||!rule.streetCallback)fail('unknown effect');
 const logs=[],useItems=[],useMessages=[],addItems=[],addMessages=[],changed={},nextTown={...town};
 const access={get:name=>Object.hasOwn(changed,name)?changed[name]:files[name]??null,put:(name,bytes)=>{if(bytes===null&&files[name]===undefined)delete changed[name];else changed[name]=bytes;}};
 const itemId=Number(rule.params[0]),fleetBytes=sailing.fleetIds.includes(itemId)?files[fleetFile(shop.id,itemId)]:undefined;
 const result=effect({sailing,shop,target,shops,count,message,select,limits,param:rule.params,files:access,town:nextTown,now,catalog,guildNames,...tables,
  fleet:fleetBytes===undefined?null:sailing.readFleet(fleetBytes),rand:n=>random()*(n||1),log:(level,id,text)=>logs.push([level,id,text]),
  use:(id,n,text=null)=>{const taken=Math.min(n,shop.item[id-1]);shop.item[id-1]-=taken;useItems.push([id,taken]);useMessages.push(text);},
  add:(id,n,text=null)=>{const have=shop.item[id-1],limit=limits[id-1].limit,given=limit<have+n?limit-have:n;shop.item[id-1]+=given;addItems.push([id,given]);addMessages.push(text);}});
 const {text,scene=null}=typeof result==='string'?{text:result}:result;
 return {returned:text,scene,logs,useItems,useMessages,addItems,addMessages,...(Object.keys(changed).length?{files:changed}:{}),...(nextTown.safety!==town?.safety?{town:nextTown}:{})};
}
export {readUseMessage,readSailingTables as readWatlasTables};
