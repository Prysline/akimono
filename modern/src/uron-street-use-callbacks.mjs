/** The 37 uses of the udon street that run code of their own (@@USE func).
 *
 * Each function repeats its _local_ block of streets/uron/custom/
 * inc-item-data.cgi: the same order of draws, log rows and changes. The rule
 * file is pinned by the compiler, so a changed source never reaches this file.
 * Runs after the shared USE core has taken time, money and materials and
 * before it adds experience. Works on copies; the core commits or drops them.
 *
 * Corrected on purpose, approved 2026-12-28 (CORE-25):
 * - 8/3 caps the swapped noodles at 2000. The original tests a variable that is
 *   never set, so it looks at the last goods (#83) and its cap never applies.
 * - 60/1 renames udon; the original message says soba.
 */
import {requireGoods} from './platform/street-goods.mjs';
import {URON_STREET_PROFILE as profile} from './uron-street-profile.mjs';
import {StreetUseRefusal} from './street-use-refusal.mjs';
const fail=m=>{throw new RangeError('udon street use: '+m);};
export {StreetUseRefusal};
/** The page knows a refusal by its code; the words stay those of the original. */
const REFUSALS=[[/^目前已經是/,'USE_SAME_JOB'],[/^請輸入/,'USE_TEXT_REQUIRED'],[/^請先開發原創/,'USE_NOODLES_REQUIRED'],
 [/^無法卸下專門職業/,'USE_NO_JOB'],[/^店力沒有100/,'USE_POWER_REQUIRED'],[/^文字不能包含/,'USE_TEXT_CHARACTERS'],[/^輸入的文字太多/,'USE_TEXT_TOO_LONG'],
 [/產品已經快沒有庫存/,'USE_TOWN_EMPTY'],[/^城市名稱使用了/,'USE_TOWN_CHARACTERS'],[/^已經有一座同名/,'USE_TOWN_EXISTS']];
export const useRefusalCode=reason=>typeof reason==='string'?REFUSALS.find(([words])=>words.test(reason))?.[1]??null:null;
const refuse=message=>{throw new StreetUseRefusal(message);};
const int=Math.trunc;
/** GetMoneyString with this street's sign. */
const money=n=>'￥'+String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const MAX_RANK=10000,MAX_SWAPPED=2000;
/** The goods these effects take, give or look at. */
const {TEMP,UDON_COOK,SOBA_COOK,GANG,EGG,PEPPER,SOY,CORN,TRUFFLE,CHICKEN,GOOSE,PIG,DARK_UDON,DARK_SOBA,POWER,UDON_RECIPE,SOBA_RECIPE,CLEAN,TOKEN,GUIDE,BICYCLE,WASHER,ALARM,CAR,CAT}=requireGoods(profile.settingsVersionId,{
 TEMP:'udon:man-free',UDON_COOK:'udon:man-udon',SOBA_COOK:'udon:man-soba',GANG:'udon:man-black',EGG:'udon:riku-tamagoa',PEPPER:'udon:riku-tougarasi',SOY:'udon:riku-daizu',
 CORN:'udon:riku-toukibi',TRUFFLE:'udon:riku-toryuhu',CHICKEN:'udon:riku-niwatori',GOOSE:'udon:riku-gatyou',PIG:'udon:riku-buta',DARK_UDON:'udon:udon-yami',DARK_SOBA:'udon:soba-yami',
 POWER:'udon:tool-tikara',UDON_RECIPE:'udon:tool-udon',SOBA_RECIPE:'udon:tool-soba',CLEAN:'udon:tool-kirei',TOKEN:'udon:tool-syou',GUIDE:'udon:tool-hint',
 BICYCLE:'udon:tool-ziten',WASHER:'udon:tool-syokki',ALARM:'udon:tool-keihou',CAR:'udon:tool-kuruma',CAT:'udon:tool-neko'});
const TITLES={man:'人力仲介',agri:'農業專門家',fish:'漁業專門家',temp:'天婦羅師傅',udon:'烏龍麵師傅',soba:'蕎麥麵師傅',black:'黑道'};

const career=job=>({shop,log})=>{
 if(shop.job===job)refuse('目前已經是'+TITLES[job]+'了');
 shop.job=job;const ret='成為'+TITLES[job]+'了';log(0,shop.id,ret);return ret;
};
const work=({shop,param,count,rand,use,name,log})=>{
 shop.money+=param[0]*count;const ret='賺到'+money(param[0]*count)+'了';
 if(rand(1000)<200)use(TEMP,1,name(TEMP)+'厭倦打工而離開商店了');
 log(0,shop.id,'去打工了，'+ret);log(3,0,shop.shopname+'的臨時工開始打工了');return ret;
};
const exchange=label=>({shop,param,count,rand,log})=>{
 let ret='';const paid=(rand(1000)<300?(ret='金券行的大叔好像會買的樣子<br>',param[0]):param[1])*count;
 shop.money+=paid;log(0,shop.id,label);return ret+'換到'+money(paid)+'了';
};
const resize=({shop,param,log})=>{
 const count=param[0];
 const fit=list=>Array.from({length:count},(_,i)=>i<shop.showcasecount?list[i]:0);
 shop.showcase=fit(shop.showcase);shop.price=fit(shop.price);shop.showcasecount=count;
 const ret='展示架已經改成'+count+'個了';
 log(0,shop.id,ret);log(3,0,shop.shopname+'的展示架已經變成'+count+'個了');return ret;
};
const leftOf=({param,count,rand})=>{let n=0;for(let i=0;i<count;i++)if(rand(1000)<param[0]*param[0])n++;return n;};
function feedChicken(c){
 const {shop,param,count,rand,use,add,name,log}=c,birds=shop.item[CHICKEN-1];let ret;
 if(birds*count>shop.item[CORN-1]){add(POWER,count);ret='看來雞的飼料不夠了，所以只打掃了雞舍。';}
 else{
  const eggs=int(rand(param[0]*count*birds)*2)+1;
  add(EGG,eggs);add(POWER,count);use(CORN,birds*count,'給每隻雞餵了'+count+'個玉米');
  const gone=leftOf(c);if(gone)use(CHICKEN,gone,name(CHICKEN)+'吃飽後，就升天了。');
  ret='獲得了'+eggs+'個雞蛋';
 }
 log(0,shop.id,ret);return ret;
}
function feedPig(c){
 const {shop,param,count,rand,use,add,name,log}=c,pigs=shop.item[PIG-1];let ret;
 if(pigs*count*5>shop.item[SOY-1]){add(POWER,count*2);ret='因為飼料不足，所以只進行了豬欄的打掃';}
 else{
  const found=int(rand(param[0]*count*pigs)*3)+1;
  add(TRUFFLE,found);add(POWER,count);use(SOY,pigs*count*5,'給每頭豬餵食了'+count*5+'kg的大豆');
  const gone=leftOf(c);if(gone)use(PIG,gone,name(PIG)+'往深山裡跑走了');
  ret='帶吃飽的豬去山上散步，豬發現了'+found+'個松露';
 }
 log(0,shop.id,ret);return ret;
}
/** Making the shop's own noodles: the cook may leave, the recipe may burn. */
const ownNoodles=(kind,cook,recipe,label)=>({shop,rand,use,log})=>{
 const key=kind+'cnt';shop.user[key]=Number(shop.user[key]??0)+1;
 if(rand(1000)<100)use(cook,1,'<br>工作完成後，'+label+'師傅默默離去了');
 if(rand(1000)<100&&shop.user[key]>50){
  shop.user[key]=0;use(recipe,1,'<br>原創'+label+'食譜無意間被點燃，然後就燒毀了');
  log(0,shop.id,'失去原創'+label+'食譜了');log(2,0,shop.shopname+'好像不小心把原創'+label+'食譜燒了。');
 }
 return '';
};
const nameNoodles=(kind,label)=>({shop,message,log})=>{
 if(!message)refuse('請輸入名稱');
 const ret='原創'+label+'【'+message+'】製作完成了';
 log(3,0,shop.shopname+'的特製'+label+'「'+message+'」完成了。');log(0,shop.id,ret);
 shop.user[kind]=message;return ret;
};
const renameNoodles=(kind,label)=>({shop,message,log})=>{
 if(!shop.user[kind])refuse('請先開發原創'+label);
 if(!message)refuse('請輸入名稱');
 const ret='原創'+label+'的名稱變成【'+message+'】了';
 log(3,0,shop.shopname+'改變原創'+label+'的名稱了');log(0,shop.id,ret);
 shop.user[kind]=message;return ret;
};
const raise=(shop,up)=>{shop.rank=Math.min(MAX_RANK,shop.rank+up);};
function advertise({shop,param,message,log}){
 if(!message)refuse('請輸入廣告文宣');
 const up=int(param[0]*(2-shop.rank/5000));raise(shop,up);
 const ret='在[新聞]上頭放廣告，人氣提升了'+int(up/100)+'%';
 log(2,0,'【廣告】'+message);log(0,shop.id,ret);return ret;
}
function takeDownSign({shop,log}){
 if(!shop.job)refuse('無法卸下專門職業的招牌');
 shop.money+=30000;shop.job='';
 log(0,shop.id,'拿下招牌並且接受了慰問金');log(3,0,shop.shopname+'卸下專門職業的招牌後，商店街自治會發給了慰問金');
 return '卸下招牌後，獲得了30000的慰問金';
}
function swapGoods({shop,target,rand,log}){
 const count=int(rand(100))+1;let ret='因為替換作戰失敗的關係，店裡的人氣下降了';
 const swap=(itemId)=>{target.showcase[0]=itemId;target.price[0]=20;target.item[itemId-1]=Math.min(MAX_SWAPPED,target.item[itemId-1]+count);ret='替換作戰成功了';};
 if(rand(1000)<900){
  if(target.item[ALARM-1]){
   if(rand(1000)<200){
    swap(DARK_SOBA);target.item[ALARM-1]--;
    log(2,0,target.shopname+'展示架的商品被換成暗黑蕎麥麵，生氣的店長將警報器弄壞了');
   }else if(rand(1000)<700){
    shop.rank-=int(shop.rank/3);target.item[ALARM-1]--;
    log(3,0,'入侵'+target.shopname+'後，'+shop.shopname+'的黑道小弟雖然破壞了警報器，但最後還是被逮捕了');
   }else{
    shop.rank-=int(shop.rank/3);
    log(3,0,target.shopname+'的警報器響了，想進行入侵的'+shop.shopname+'的黑道小弟被逮捕了');
   }
  }else{swap(DARK_UDON);log(2,0,target.shopname+'展示架的商品被換成暗黑烏龍麵了');}
 }else{ret='替換作戰失敗了';log(3,0,'不知為何，出現在'+target.shopname+'中的黑道小弟什麼都沒做就離開了。');}
 log(0,shop.id,ret);return ret;
}
function steal({shop,target,rand,limits,name,log}){
 let ret='偷竊失敗，店裡的人氣下降了';
 if(rand(1000)<700){
  if(target.item[ALARM-1]){
   shop.rank-=int(shop.rank/2);
   if(rand(1000)<700){
    target.item[ALARM-1]--;
    log(3,0,shop.shopname+'的黑道小弟想去'+target.shopname+'偷竊，雖然將'+name(ALARM)+'破壊，但最後還是被逮捕了。');
   }else log(3,0,shop.shopname+'的黑道小弟想去'+target.shopname+'偷竊失敗了。');
  }else{
   let value=0;
   for(let i=0;i<target.showcasecount;i++){
    const id=target.showcase[i];if(!id)continue;
    let n=int(target.item[id-1]/4);
    if(shop.item[id-1]+n>limits[id-1].limit)n=limits[id-1].limit-shop.item[id-1];
    target.item[id-1]-=n;shop.item[id-1]+=n;value+=n*target.price[i];
   }
   ret=value?'成功進行偷竊了':'黑道小弟改變了主意，停止了入室行竊。';
   log(2,0,value?target.shopname+'被偷了總價大概'+money(value)+'的財物。':'闖進'+target.shopname+'的小偷什麼都沒拿就逃走了。');
  }
 }else{
  shop.rank-=int(shop.rank/3);
  log(3,0,shop.shopname+'的黑道小弟想去'+target.shopname+'偷竊但失敗了。');
 }
 log(0,shop.id,ret);return ret;
}
function rumour({shop,target,rand,log}){
 const won=rand(1000)<750,ret='散佈'+target.shopname+'謠言的作戰'+(won?'成功了。':'失敗了。');
 if(won)target.rank-=int(target.rank/4);else shop.rank-=int(shop.rank/2);
 log(0,shop.id,ret);
 log(3,0,won?target.shopname+'因為謠言的關係人氣下降了。':shop.shopname+'的黑道小弟策畫散佈'+target.shopname+'的謠言。');
 return ret;
}
function releasePower({shop,use,log}){
 const held=shop.item[POWER-1];if(held<100)refuse('店力沒有100以上沒辦法進行解放');
 const up=int(held*3*(2-shop.rank/5000));raise(shop,up);
 const ret='全部的店力被解放了（人気提升'+int(up/100)+'%）';
 use(POWER,held,null);log(0,shop.id,ret);log(3,0,shop.shopname+'將全部的店力解放了。');return ret;
}
function turnBackTime({shop,rand,add,log}){
 const hours=int(rand(6))+1;
 if(rand(1000)<100){
  log(3,0,shop.shopname+'的黑道小弟似乎在進行時間操作的時候失敗了。');
  add(GANG,1,'有1位黑道小弟從時空裂縫中回來了');log(0,shop.id,'的時間操作失敗了');return '時間操作失敗了';
 }
 shop.time-=3600*hours;shop.user.black=Number(shop.user.black??0)+1;
 log(3,0,shop.shopname+'的黑道小弟似乎進行了時間操作。');log(0,shop.id,'因為時間操作的結果，持有時間增加了');
 return '時間操作成功了　（＋'+hours+'時間）';
}
/** Prize, goods, chance (each draw happens only when the ones above missed). */
const PRIZES=[[1,CAT,'天啊！抽中了','次特獎的招財貓'],[3,CAR,'天啊！抽中了','次頭獎的汽車'],[10,WASHER,'抽中了','次二獎的洗碗機'],
 [50,BICYCLE,'抽中了','次三獎的腳踏車'],[100,GUIDE,'抽中了','次四獎的攻略本'],[200,TOKEN,'抽中了','次五獎的商品券']];
function drawLots({shop,count,rand,add,log}){
 const hits=PRIZES.map(()=>0);let missed=0;
 for(let i=0;i<count;i++){const prize=PRIZES.findIndex(([chance])=>rand(1000)<chance);if(prize<0)missed++;else hits[prize]++;}
 PRIZES.forEach(([,itemId,before,after],i)=>{if(hits[i])add(itemId,hits[i],before+hits[i]+after);});
 if(missed)add(CLEAN,missed,'抽到'+missed+'次安慰獎乾淨的碗');
 const ret=missed<count?'抽到獎品了':'抽獎什麼都沒中';log(0,shop.id,ret);return ret;
}
function bathe({shop,rand,add,log}){
 let ret='沐浴在店力中祈禱後似乎有股神秘的力量';const own=id=>shop.item[id-1],user=shop.user;
 const got=(itemId,count,message,what)=>{add(itemId,count,message);log(0,shop.id,'得到'+what+'了');};
 const paper=label=>'突然颳起一陣風吹來了張紙片，天啊！竟然是某間店的「原創'+label+'食譜」';
 const rename=(kind,label,first,second)=>{
  const name=rand(1000)<500?first:second;
  ret+='<br>突然腦中閃過，開發的原創'+label+'的名稱變成「'+name+'」了<br>';user[kind]=name;
  log(0,shop.id,'原創'+label+'名稱修改完成了');log(3,0,shop.shopname+'的店長沐浴在店力之下，原創'+label+'的名稱變更了');
 };
 const U=['唐努拉烏龍麵','超級厲害ＵＤＯＮ'],S=['愛的脫離貧窮蕎麥麵','滑頭鬼蕎麥麵'];
 if(rand(1000)<20&&!own(UDON_RECIPE))got(UDON_RECIPE,1,paper('烏龍麵'),'原創烏龍麵食譜');
 else if(rand(1000)<20&&!own(SOBA_RECIPE))got(SOBA_RECIPE,1,paper('蕎麥麵'),'原創蕎麥麵食譜');
 else if(rand(1000)<100&&own(PIG)<=10)got(PIG,10,'一群野生的豬衝進了店裡','豬');
 else if(rand(1000)<100&&own(GOOSE)<=10)got(GOOSE,10,'一群野生的鵝衝進了店裡','鵝');
 else if(rand(1000)<100&&own(PEPPER)<=500)got(PEPPER,500,'遠房親戚寄了一小包唐辛子。','唐辛子');
 else if(rand(1000)<100&&own(CHICKEN)&&own(EGG)<=2700)got(EGG,own(CHICKEN)*10,'飼っている雞が一斉に雞蛋を10個ずつ産みました','雞蛋');
 else if(rand(1000)<100&&own(PIG)&&own(TRUFFLE)<=50)got(TRUFFLE,own(PIG)*5,'飼養的豬隻竟然，嘴巴裡都含著5個松露','松露');
 else if(rand(1000)<100&&own(GANG)<2)got(GANG,1,'黑道小弟偷偷的溜進店裡後說，請雇用他吧','黑道小弟');
 else if(rand(1000)<20&&user.udon&&!U.includes(user.udon))rename('udon','烏龍麵',...U);
 else if(rand(1000)<20&&user.soba&&!S.includes(user.soba))rename('soba','蕎麥麵',...S);
 else{
  ret+='<br>店力使得能量增幅，可以活動的時間增加了';const hours=int(rand(6))+5;
  shop.time-=3600*hours;ret+='（＋'+hours+'時間）<br>';log(0,shop.id,'沐浴在店力中祈禱後，持有的時間增加了');
 }
 return ret;
}
function worshipCat({shop,count,rand,log}){
 if(count>=50){
  shop.rank=Math.max(0,shop.rank-count*2);
  log(2,0,shop.shopname+'店主昏倒，被救護車抬走了。');log(2,0,'一次拜了'+count+'回招財貓，不一定是理智的。');
  return '..當醒來時躺在病床上';
 }
 let ret;
 if(count>=20)ret='膜拜太多次引起貧血 要等'+count+'回合後才可以膜拜。';
 else{raise(shop,int(rand(count+1))+count);ret='膜拜招財貓後，感覺今天生意不錯。';}
 log(0,shop.id,ret);return ret;
}
const EFFECTS=new Map(Object.entries({
 '1:6':work,'1:7':work,'1:8':career('man'),'2:7':feedChicken,'2:10':feedPig,'2:11':career('agri'),'3:4':career('fish'),'4:4':career('temp'),
 '5:10':ownNoodles('udon',UDON_COOK,UDON_RECIPE,'烏龍麵'),'5:11':nameNoodles('udon','烏龍麵'),'5:12':career('udon'),
 '6:10':ownNoodles('soba',SOBA_COOK,SOBA_RECIPE,'蕎麥麵'),'6:11':nameNoodles('soba','蕎麥麵'),'6:12':career('soba'),
 ...Object.fromEntries(Array.from({length:8},(_,i)=>['7:'+i,resize])),'7:10':advertise,'7:11':takeDownSign,
 '8:3':swapGoods,'8:4':steal,'8:5':rumour,'8:6':releasePower,'8:7':turnBackTime,'8:8':career('black'),
 '58:0':bathe,'59:0':drawLots,'60:1':renameNoodles('udon','烏龍麵'),'61:1':renameNoodles('soba','蕎麥麵'),
 '66:6':exchange('將商品券換成了錢'),'67:14':exchange('將攻略本換成錢了'),'83:0':worshipCat,
}));
export const hasUronUseEffect=rule=>EFFECTS.has(rule.itemId+':'+rule.useId);
/** Turn the closed rules of the compiler into runnable ones. */
export function openUronUses(rules){
 const open=rules.map(r=>{
  if(r.supported)return r;
  if(!hasUronUseEffect(r)||r.callback.before!==null)fail('no effect for '+r.itemId+'/'+r.useId);
  const {callback,...rule}=r,params=r.params.map(Number),message=r.args.find(a=>/^message\d+$/.test(a));
  if(params.some(n=>!Number.isSafeInteger(n)))fail('param of '+r.itemId+'/'+r.useId);
  return Object.freeze({...rule,supported:true,streetCallback:Object.freeze({func:callback.func,params:Object.freeze(params),
   needsTarget:r.args.includes('target'),messageLimit:message?Number(message.slice(7)):0,instant:r.time===0})});
 });
 if(open.filter(r=>r.streetCallback).length!==EFFECTS.size)fail('number of effects');
 return Object.freeze(open);
}
/** EscapeHTML and the length check of item-s.cgi. A comma would break the
 * saved user record (join ","), which the original overlooks: refused here. */
export function readUseMessage(raw,limit){
 if(typeof raw!=='string'||/[\u0000-\u001f\u007f,]/.test(raw))refuse('文字不能包含半形逗號或換行');
 const text=raw.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 if([...text].length>limit)refuse('輸入的文字太多了');
 return text;
}
/** Run one effect. shop and target are the copies to change; they are the
 * same object when the owner names their own shop, as in the original. */
export function runUronUse({rule,shop,target,count,message,random,limits,itemNames}){
 const effect=EFFECTS.get(rule.itemId+':'+rule.useId);if(!effect||!rule.streetCallback)fail('unknown effect');
 const logs=[],useItems=[],useMessages=[],addItems=[],addMessages=[];
 shop.user={...shop.user};
 const returned=effect({shop,target,count,message,limits,param:rule.streetCallback.params,rand:n=>random()*(n||1),name:id=>itemNames[id-1],
  log:(level,id,text)=>logs.push([level,id,text]),
  use:(id,n,text)=>{const taken=Math.min(n,shop.item[id-1]);shop.item[id-1]-=taken;useItems.push([id,taken]);useMessages.push(text);},
  add:(id,n,text=null)=>{const have=shop.item[id-1],limit=limits[id-1].limit,given=limit<have+n?limit-have:n;shop.item[id-1]+=given;addItems.push([id,given]);addMessages.push(text);}});
 return {returned,logs,useItems,useMessages,addItems,addMessages};
}
