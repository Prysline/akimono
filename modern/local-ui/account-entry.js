import {createAccountEntryClient,allowsCommerceMutation} from './account-entry-client.js';
// Behind the platform the same page lives at /street/<id>/ and its requests
// stay below that prefix. The server decides admission; this only routes.
const platformStreet=/^\/street\/(street-[a-z0-9][a-z0-9-]{0,62})\/$/.exec(globalThis.location?.pathname??'')?.[1]??null;
async function platformFetch(path,options){
 const response=await fetch('/street/'+platformStreet+path,options);
 const entry=response.headers.get('x-akimono-platform-entry');
 if(entry==='login'||entry==='streets')location.replace('/platform/'+entry);
 return response;
}
const api=platformStreet===null?createAccountEntryClient():createAccountEntryClient(platformFetch);
// Another street brings its own name, goods, jobs and pictures with the page.
const ownStreet=JSON.parse(globalThis.document?.documentElement?.dataset?.street??'null');
const streetName=ownStreet?.name??'標準街';
// A street with its own art has larger job pictures and type marks.
const jobArt=code=>ownStreet?.largeArt&&code!==''?[48,64]:[32,48],typeArt=ownStreet?.largeArt?32:16;
if(ownStreet?.largeArt)document.documentElement.classList.add('large-street-art');
// The pictures of custom/inc-item-data.cgi beside the reports of a voyage: a
// fleet leaving, home again or lost, and a new trade house.
const voyagePicture=line=>/^向.+派遣了(?:冒險艦隊。|貿易艦隊。|海軍|海盜船)$/.test(line)||line.startsWith('提督：')?['ship.png',112,150,'']:
 line==='已經是艦隊返回的時間了。'?['lost-ship.png',112,150,'account-lost-ship']:line==='建立了商館。'?['trade.png',255,153,'']:null;
const atHarbor=line=>line.startsWith('提督：')||line.startsWith('去了港口，')||line==='已經是艦隊返回的時間了。';
const streetArt=path=>/^(?:item-|disc\/|(?:ship|lost-ship|trade|harbor|discover)\.png$|job\/job(?!guest|\.))/.test(path)&&ownStreet?'/assets/streets/'+ownStreet.rule+'/'+path:'/assets/image/'+path;
const goodsCount=ownStreet?Object.keys(ownStreet.items).length:79;
const knownJob=code=>code===''||(ownStreet?.jobs??['armor','book','cow','drug','material','peddle','tool','weapon']).includes(code);
// Names only, from frozen ITEM declarations 7a18185e98b32aee82ca1ce30d6f3c395157dbcb.
const sourceItemNames=Object.freeze({"1":"藥草","2":"野獸皮革","3":"樹枝","4":"木材","5":"鐵塊","6":"秘銀塊","7":"奧利哈鋼塊","8":"魔石","9":"到附近礦山的地圖","10":"書本寫作工具","11":"抽獎卷","12":"到附近山區的地圖","13":"資金賺取方法","14":"到劍市的地圖","15":"藥劑調和入門","16":"皮革加工入門","17":"木工加工入門","18":"鐵匠的技術","19":"魔法的知識","20":"劍的鍛造方法","21":"盾的製作方法","22":"鎧的製作方法","23":"杖的製作方法","24":"行家的精隨","25":"米諾陶洛斯♀","26":"米諾牛乳","27":"整隻烤火雞","28":"挑剔的朗姆酒","29":"時髦的靴子","30":"治療劑","31":"高級治療劑","32":"乙太","33":"高級乙太","34":"艾利草","35":"米諾優格","36":"米諾起司","37":"修行套組","38":"解體屋之魂","39":"拆解/打包工具","40":"木刀","41":"鐵劍","42":"鋼鐵劍","43":"秘銀劍","44":"奧利哈鋼劍","45":"皮盾","46":"木盾","47":"鐵盾","48":"鋼鐵盾","49":"秘銀盾","50":"奧利哈鋼盾","51":"皮胸甲","52":"木胸甲","53":"鐵鎧","54":"鋼鐵鎧","55":"秘銀鎧","56":"奧利哈鋼鎧","57":"木杖","58":"鐵杖","59":"鋼鐵杖","60":"秘銀杖","61":"奧利哈鋼杖","62":"廣告包","63":"展示架擴建拆卸工具","64":"看門機器人","65":"禁斷之書","66":"裝飾品加工入門","67":"鐵耳環","68":"秘銀戒指","69":"奧利哈鋼手鐲","70":"那由多的項鍊","71":"皮製裝備一套","72":"木製裝備一套","73":"鐵製裝備一套","74":"鋼鐵製裝備一套","75":"秘銀製裝備一套","76":"奧利哈鋼製裝備一套","77":"慶祝用套組","78":"轉職指南","79":"禮物卷"});
const sourceItemName=id=>(ownStreet?ownStreet.items[id]?.[0]:sourceItemNames[id])??'未陳列';
// Static ITEM scale and info only, frozen Standard Street DSL 7a18185e98b32aee82ca1ce30d6f3c395157dbcb; no owner state.
const sourceItemDetails=ownStreet?Object.fromEntries(Object.entries(ownStreet.items).map(([id,i])=>[id,i.slice(1)])):Object.freeze({"1":["份","可以做藥的草"],"2":["枚","鞣製野獸皮革"],"3":["根","跟手臂一樣粗的樹枝"],"4":["捆","木材"],"5":["kg","一整塊鐵"],"6":["kg","一整塊秘銀"],"7":["kg","一整塊奧利哈鋼"],"8":["個","蘊含魔力的礦石"],"9":["份","可以採集各種礦物"],"10":["組","寫書的基本工具包"],"11":["枚","夢想快速致富（抽獎日<B>機率</B>大概是2天抽1次）"],"12":["份","收集材料完美之選的山區。"],"13":["本","當需要錢的時候"],"14":["份","到劍市的地圖"],"15":["本","合成藥物的技術書籍"],"16":["本","對於那些想成為製皮匠的人"],"17":["本","對於那些立志成為木工的人"],"18":["技","鐵匠老爹直傳"],"19":["知識","魔法的基礎知識"],"20":["本","武器的代表「劍」的鍛造方法"],"21":["本","迴避型防禦裝備「盾牌」的製作方法"],"22":["本","抗打擊系防禦装備「鎧」的製作方法"],"23":["本","魔法攻擊裝備「法杖」的製作方法"],"24":["精隨","早點發現差異"],"25":["頭","有點可怕的家畜"],"26":["瓶","飲用對健康管理很有幫助"],"27":["隻","每次慶祝都不要錯過"],"28":["瓶","是傳說中的英雄喜歡的朗姆酒"],"29":["雙","這些是非常時尚的靴子"],"30":["個","恢復體力的藥"],"31":["個","一種藥"],"32":["個","恢復魔力的藥"],"33":["個","一種藥"],"34":["個","一種藥"],"35":["個","用米諾牛乳做的高檔優格，有點米諾味"],"36":["個","由米諾牛乳製成的高級起司，實在太米諾了"],"37":["組","各種修行套件"],"38":["魂","拼命分解"],"39":["組","拆解和打包工作所需的套件"],"40":["把","拿來當土產最好了"],"41":["把","鐵劍"],"42":["把","鋼鐵劍"],"43":["把","秘銀劍"],"44":["把","奧利哈鋼劍"],"45":["個","有總比沒有好"],"46":["個","給小孩子練習用的"],"47":["個","鐵盾"],"48":["個","鋼鐵盾"],"49":["個","秘銀盾"],"50":["個","奧利哈鋼盾"],"51":["個","沒有防寒效果"],"52":["個","幾乎沒什麼用的胸甲"],"53":["個","鐵鎧"],"54":["個","鋼鐵鎧"],"55":["個","秘銀鎧"],"56":["個","奧利哈鋼鎧"],"57":["把","玩具杖"],"58":["把","鐵杖"],"59":["把","鋼鐵杖"],"60":["把","秘銀杖"],"61":["把","奧利哈鋼杖"],"62":["包","可以變得受歡迎，但也會失敗…"],"63":["組","展架擴建或拆除所需的一套工具。"],"64":["架","他們會監視商店"],"65":["本","當不該做卻不得不做的時候…"],"66":["本","對於立志成為飾品匠的人"],"67":["個","非常有手工製作感的耳環"],"68":["個","秘銀戒指"],"69":["個","奧利哈鋼手鐲"],"70":["個","紀念傳奇英雄的項鍊"],"71":["組","皮製装備組合商品"],"72":["組","木製装備組合商品"],"73":["組","鐵製装備組合商品"],"74":["組","鋼鐵製装備組合商品"],"75":["組","秘銀製装備組合商品"],"76":["組","奧利哈鋼製装備組合商品"],"77":["組","突然想開派對的時候"],"78":["組","對於那些想換工作的人"],"79":["枚","得到你想要的！"]});
const $=id=>document.getElementById(id);
const back=()=>{const a=document.createElement('a');a.className='text-link';a.href='/#streets';a.textContent='［選擇商店街］';return a;};
if(platformStreet!==null){
 $('account-logout').before(back(),' ');$('account-login').append(back());
}
const login=$('account-login'),registration=$('account-register'),password=$('account-password'),renewal=$('account-renewal-form');
const sweep=$('account-sweep');
// Behind the platform a shop belongs to a master account. Whoever has none on
// this street is a visitor: no owner login, but a way to open a shop here.
let entry=null,openRequested=platformStreet!==null&&globalThis.location.hash==='#open';
const visitor=element('div');visitor.id='account-visitor';visitor.hidden=true;
if(platformStreet!==null){
 const open=element('button','在這條街開店'),sign=element('a','［登入主帳號］');
 open.type='button';open.id='account-visitor-open';open.addEventListener('click',()=>openRegistration());
 sign.className='text-link';sign.id='account-visitor-login';sign.href='/platform/login#street='+platformStreet;
 visitor.append(open,' ',sign,' ',back());login.after(visitor);
 // The portraits are always in view here, so nothing has to open or close them.
 for(const id of ['account-icons','account-icon-title','account-icon-close'])$(id).hidden=true;
}
async function platformWire(path,body){
 const response=await fetch('/api/platform/'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',
  ...(body===undefined?{}:{headers:{'Content-Type':'application/json','X-Akimono-Csrf':'1'},body:JSON.stringify(body)})});
 const data=await response.json();
 if(!response.ok)throw Object.assign(Error(typeof data?.code==='string'?data.code:'PLATFORM_REQUEST_FAILED'),{status:response.status});
 return data;
}
/** null while unknown: then the owner login stays, as it grants nothing. */
async function readEntry(){
 if(platformStreet===null)return;
 const street={operatingStreetId:platformStreet};
 try{
  const {accountId}=await platformWire('master');
  let row=await platformWire('street/select',street);
  // An opening whose answer was lost is looked up, never sent again.
  if(row.registrationState==='pending'){await platformWire('shop/reconcile',street);row=await platformWire('street/select',street);}
  entry={signedIn:true,owned:row.registrationState==='committed',accountId};
 }catch(error){entry=error.status===401?{signedIn:false,owned:false}:null;}
}
function paintEntry(){
 if(platformStreet===null)return;
 const visiting=entry!==null&&!entry.owned;
 login.hidden=visiting;visitor.hidden=!visiting;
 $('account-login-title').textContent=visiting?'● 參觀街道':'● 進入店舖';
 $('account-register-open').hidden=!visiting;
 $('account-visitor-login').hidden=entry?.signedIn!==false;$('account-visitor-open').disabled=pending||mode!=='guest';
}
function openRegistration(){
 if(platformStreet!==null&&entry?.signedIn===false){globalThis.location.assign('/platform/login#open='+platformStreet);return;}
 if(platformStreet!==null&&entry?.owned!==false)return;
 selectGuestPage('register');
 if(platformStreet!==null)showIconGallery();
}
// Back from signing in: go on where the visitor pressed the button.
function resumeRegistration(){
 if(!openRequested||!approvedScene||mode!=='guest'||pending||!entry?.signedIn)return;
 openRequested=false;history.replaceState(null,'',globalThis.location.pathname);openRegistration();
}
let mustRenew=false,revision=null,mode='unknown',pending=false,unconfirmed='',sweepOffer=null,ownerId=null,warehouseType=0;
let recoveryNeeded=false;
let sourceMenu=null,wisView=null,wisSent=false,wisMenuReceipt=null;
// A confirmed rejection may use the original error report layout. Unknown outcomes stay distinct.
const notice=(message,quiet=false,confirmedDenial=false)=>{const n=$('account-notice');n.textContent=message;n.dataset.quiet=quiet?'1':'0';const heading=$('account-error-heading');if(heading)heading.hidden=!confirmedDenial;};
function requestAccountRecovery(){recoveryNeeded=true;const b=$('account-refresh');if(b)b.hidden=false;}
function clearSecrets(){
 for(const f of [login,registration,password,renewal].filter(Boolean))for(const input of f.querySelectorAll('input[type=password]'))input.value='';
}
// Presentation only: reuse the authenticated renderer and existing actions.
const accountGroupLabels=Object.freeze({self:'自店',trade:'交易',info:'情報',facility:'設施',social:'交流'});
let accountGroup='self',accountPage='shop',guestPage='home',accountUseSelection=null,accountMarketSelection=null,accountMarketReceipt=null,accountMarketDetails=new WeakMap();
const accountPages=Object.freeze({
 shop:['self','店鋪'],stock:['self','倉庫'],use:['self','物品使用'],item:['self','商品詳細'],shelves:['self','展示架'],sweep:['self','打掃'],balance:['self','收支'],procedures:['self','手續'],
 market:['trade','市場'],streets:['trade','商店街'],survey:['trade','行情調查'],requests:['trade','委託所'],palace:['trade','皇宮'],tradehouse:['trade','商館'],scenery:['info','風景'],news:['info','新聞'],hall:['info','殿堂'],library:['info','圖書館'],staff:['info','製作名單'],lord:['facility','領主邸'],army:['facility','傭兵所'],dock:['facility','碼頭'],guild:['facility','商會'],arena:['facility','競技場'],dwarf:['social','宅急便'],mail:['social','郵局'],board:['social','留言板'],homes:['facility','住宅區'],church:['facility','教堂'],wis:['social','密語']
});
function ownerPageFor(target){
 return target?.closest('[data-account-page]')?.dataset.accountPage??target?.closest('[data-account-shared-page]')?.dataset.accountSharedPage;
}
function selectOwnerPage(page){
 if(mode!=='owner'||!Object.hasOwn(accountPages,page))return;
 if(accountPage==='item'&&page!=='item')clearAccountItemPage();
 accountUseSelection=null;accountMarketSelection=null;accountMarketReceipt?.remove();accountMarketReceipt=null;accountPage=page;accountGroup=accountPages[page][0];paintAccountNavigation();
}
function paintOwnerPages(){
 const separate=approvedScene&&mode==='owner';
 const brand=$('account-street-brand');if(brand)brand.hidden=separate||(approvedScene&&mode==='guest'&&guestPage!=='home');
 const shopHost=$('account-shop-shelf-host'),shelfHome=$('account-shelves-home'),rows=$('account-shelves-rows');
 if(shopHost&&shelfHome&&rows){const inShop=separate&&accountPage==='shop'&&!$('account-shelves').hidden;shopHost.hidden=!inShop;const host=inShop?shopHost:shelfHome;if(rows.parentNode!==host)host.append(rows);}
 const helper=$('account-shop-help');if(helper)helper.hidden=!separate;
 const guide=$('account-shop-guide');if(guide)guide.disabled=pending||mode!=='owner';
 for(const pane of document.querySelectorAll('[data-account-page]'))pane.hidden=separate&&pane.dataset.accountPage!==accountPage;
 for(const pane of document.querySelectorAll('[data-account-shared-page]')){
  const page=pane.dataset.accountSharedPage;
  pane.hidden=page==='staff'?(!approvedScene||wisSent||!(mode==='owner'&&accountPage==='staff'||mode==='guest'&&guestPage==='staff')):(separate&&page!==accountPage)||(approvedScene&&mode==='guest'&&page!==guestPage);
 }
 paintGuestPage();
 const location=$('account-page-location');
 if(location)location.textContent=accountGroupLabels[accountPages[accountPage][0]]+' > '+accountPages[accountPage][1];
 const home=$('account-owner-home');if(home)home.disabled=pending||mode!=='owner';
}
function paintGuestPage(){
 const native=approvedScene&&mode==='guest',heading=$('account-guest-heading'),fallback=$('account-default-heading'),home=$('account-guest-home'),newPage=$('account-guest-register'),footer=$('account-source-footer');
 if(heading)heading.hidden=!native;if(fallback)fallback.hidden=native;
 if(footer)footer.hidden=!approvedScene||mode==='unknown'||wisSent;
 const staffOpen=$('account-staff-open'),staffBack=$('account-staff-back');
 if(staffOpen)staffOpen.disabled=pending||!approvedScene||mode==='unknown'||wisSent;
 if(staffBack)staffBack.disabled=pending||!approvedScene||mode==='unknown'||wisSent;
 if(home)home.hidden=native&&guestPage!=='home';if(newPage)newPage.hidden=approvedScene&&(!native||guestPage!=='register');
 for(const [id,page] of [['account-guest-news-page','news'],['account-guest-directory','directory'],['account-guest-street-page','streets'],['account-guest-lord-page','lord'],['account-guest-scenery-page','scenery'],['account-guest-church-page','church'],['account-guest-tradehouse-page','tradehouse']]){const pane=$(id);if(pane)pane.hidden=approvedScene&&(!native||guestPage!==page);}
 const streetMenu=$('account-guest-directory-open');if(streetMenu)streetMenu.disabled=!native||pending;
 const marketLink=$('account-guest-market-open');if(marketLink){marketLink.hidden=!native;marketLink.disabled=!native||pending||$('account-public-market-open').disabled;}
 for(const id of ['account-guest-top','account-register-open','account-register-back','account-new-library']){const button=$(id);if(button)button.disabled=pending||mode!=='guest';}
 for(const button of heading?.querySelectorAll('[data-guest-shortcut]')??[]){const target=$(button.dataset.guestShortcut);button.disabled=pending||mode!=='guest'||!target||target.disabled===true;}
}
function selectGuestPage(page){
 if(!approvedScene||mode!=='guest'||pending||!['home','register','library','news','directory','streets','lord','scenery','church','tradehouse','market','staff'].includes(page))return;
 clearSecrets();if(page!=='register')closeAccountIconGallery();if(page!=='library')resetAccountLibrary();if(page!=='news')resetGuestNews();
 if(page!=='streets'){streetListsRequest++;const p=$('account-guest-street-lists-panel');p.hidden=true;p.replaceChildren();}
 if(page!=='lord'){lordRequest++;const p=$('account-guest-lord-panel');p.hidden=true;p.replaceChildren();}
 if(page!=='scenery'){sceneryRequest++;const p=$('account-guest-scenery-panel');if(p){p.hidden=true;p.replaceChildren();}}
 if(page!=='church'){houseRequest++;const p=$('account-guest-church-panel');if(p){p.hidden=true;p.replaceChildren();}}
 if(page!=='tradehouse'){seaRequest++;const p=$('account-guest-tradehouse-panel');if(p){p.hidden=true;p.replaceChildren();}}
 if(page!=='market'){publicMarketRequest++;const p=$('account-public-market-panel');p.hidden=true;p.replaceChildren();}
 guestPage=page;paintAccountNavigation();
 const target=$(({home:'account-street-brand',register:'account-guest-register',news:'account-guest-news-page',library:'account-library-panel',directory:'account-guest-directory',streets:'account-guest-street-page',lord:'account-guest-lord-page',scenery:'account-guest-scenery-page',church:'account-guest-church-page',tradehouse:'account-guest-tradehouse-page',market:'account-public-market-panel',staff:'account-staff-panel'})[page]);
 if(target){target.scrollIntoView({block:'start'});target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
}
const accountNavTarget=button=>mode==='owner'?button.dataset.accountOwnerTarget:mode==='guest'?button.dataset.accountGuestTarget:undefined;
function paintAccountNavigation(){
 const menu=$('account-menu'),sub=$('account-submenu');if(!menu||!sub)return;
 menu.hidden=sub.hidden=mode==='unknown'||(approvedScene&&mode==='guest')||wisSent;
 for(const button of menu.querySelectorAll('[data-account-group]')){
  const selected=button.dataset.accountGroup===accountGroup;
  button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));button.setAttribute('aria-expanded',String(selected));button.setAttribute('aria-controls','account-submenu');button.disabled=pending;
 }
 const groupCaption=$('account-submenu-caption'),close=$('account-submenu-close');
 if(groupCaption){groupCaption.hidden=!approvedScene||mode!=='owner';groupCaption.textContent=accountGroup?(streetName+' > '+accountGroupLabels[accountGroup]+' >'):(streetName+' > '+accountPages[accountPage][1]);}
 if(close){close.hidden=!approvedScene||mode!=='owner'||accountGroup===null;close.disabled=pending;}
 for(const group of sub.querySelectorAll('[data-account-subgroup]')){
  group.hidden=group.dataset.accountSubgroup!==accountGroup;
  for(const button of group.querySelectorAll('button')){
   const target=$(accountNavTarget(button));
   button.disabled=pending||!target||target.hidden||target.disabled===true;
   const selected=mode==='owner'&&approvedScene&&ownerPageFor(target)===accountPage;
   button.classList.toggle('selected',selected);if(selected)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
  }
 }
 for(const [id,target] of [['account-use-open','account-use'],['account-use-back','account-warehouse']]){
  const button=$(id);if(button){button.hidden=!approvedScene;button.disabled=pending||mode!=='owner'||$(target).hidden;}
 }
 if($('account-scene-stock'))$('account-scene-stock').disabled=pending||mode!=='owner'||$('account-warehouse').hidden;
 if($('account-scene-news'))$('account-scene-news').disabled=pending||mode!=='owner';
 for(const id of ['account-scene-mail','account-scene-dwarf'])if($(id))$(id).disabled=pending||mode!=='owner';
 if($('account-scene-bags'))$('account-scene-bags').disabled=pending||mode!=='owner'||$('account-sweep-section').hidden;
 for(const button of $('account-scene-items')?.querySelectorAll('button')??[])button.disabled=pending||mode!=='owner';
 for(const link of $('account-warehouse-rows')?.querySelectorAll('.account-full-item-link')??[])link.hidden=!approvedScene;
 paintOwnerPages();paintAccountUseSelection();paintAccountMarketSelection();mountAccountItemArt();
 if(approvedScene&&mode==='owner'&&!pending&&accountPage==='shop'&&revision!==null)void showAccountShopEvents();
}
function goAccountTarget(id){
 const target=$(id);if(!target||pending||mode==='unknown'||target.hidden||target.disabled===true)return;
 // A remark about the last page does not follow the owner to the next one.
 if(!recoveryNeeded)notice('');
 if(mode==='owner')selectOwnerPage(ownerPageFor(target));
 if(target.tagName==='BUTTON')target.click();
 // The native page hides these buttons; its menu is the way in.
 const view=approvedScene&&target.tagName==='BUTTON'?target.closest('[data-account-page],[data-account-shared-page]')??target:target;
 view.scrollIntoView({block:'start'});view.setAttribute('tabindex','-1');view.focus({preventScroll:true});
}
// Every source menu link loads a new page. The street moves on by itself, so
// read the shop again first when its revision is no longer the shown one.
async function openAccountTarget(id){
 const actor=ownerId;
 if(mode==='owner'&&!pending){
  const status=await api.status();
  if(pending||mode!=='owner'||ownerId!==actor)return;
  if(status.kind==='ok')sourceMenu=status.menu??null;
  if(status.kind==='ok'&&status.revision!==revision){
   await exclusive(()=>refresh());
   if(mode!=='owner'||ownerId!==actor)return;
  }
  // The original menu of every page hands over a waiting whisper.
  if(approvedScene){await readWisMenu(true);if(mode!=='owner'||ownerId!==actor)return;}
 }
 goAccountTarget(id);
}
$('account-menu')?.addEventListener('click',e=>{
 const button=e.target.closest('[data-account-group]');if(!button||pending||mode==='unknown'||!Object.hasOwn(accountGroupLabels,button.dataset.accountGroup))return;
 accountGroup=button.dataset.accountGroup;paintAccountNavigation();
});
$('account-submenu')?.addEventListener('click',e=>{
 const button=e.target.closest('button');if(!button||button.disabled)return;
 if(button.id==='account-submenu-close'){
  if(!approvedScene||mode!=='owner'||pending||accountGroup===null)return;
  const active=$('account-menu').querySelector('[data-account-group="'+accountGroup+'"]');
  accountGroup=null;paintAccountNavigation();active?.focus();return;
 }
 void openAccountTarget(accountNavTarget(button));
});
$('account-owner-home')?.addEventListener('click',()=>goAccountTarget('account-shop-scene'));
$('account-shop-guide')?.addEventListener('click',()=>goAccountTarget('account-library-open'));
$('account-guest-top')?.addEventListener('click',()=>selectGuestPage('home'));
// Source staff is static attribution, not a Turn, LoginMember or WIS read.
// Never transport a credential or source query string to a historical URL.
$('account-staff-open')?.addEventListener('click',()=>{
 if(!approvedScene||pending||wisSent)return;
 if(mode==='guest')selectGuestPage('staff');
 else if(mode==='owner'){
  selectOwnerPage('staff');const panel=$('account-staff-panel');
  panel.scrollIntoView({block:'start'});panel.focus({preventScroll:true});
 }
});
$('account-staff-back')?.addEventListener('click',()=>{
 if(!approvedScene||pending||wisSent)return;
 if(mode==='guest')selectGuestPage('home');
 else if(mode==='owner')goAccountTarget('account-shop-scene');
 const trigger=$('account-staff-open');if(!trigger.disabled)trigger.focus({preventScroll:true});
});
$('account-guest-directory-open')?.addEventListener('click',()=>selectGuestPage('directory'));
$('account-guest-market-open')?.addEventListener('click',()=>goAccountTarget('account-public-market-open'));
$('account-register-open')?.addEventListener('click',()=>openRegistration());
$('account-register-back')?.addEventListener('click',()=>selectGuestPage('home'));
$('account-new-library')?.addEventListener('click',()=>{selectGuestPage('home');goAccountTarget('account-library-open');});
$('account-guest-heading')?.addEventListener('click',event=>{const button=event.target.closest('[data-guest-shortcut]');if(!button||button.disabled)return;goAccountTarget(button.dataset.guestShortcut);});
$('account-scene-stock')?.addEventListener('click',()=>goAccountTarget('account-warehouse'));
$('account-use-open')?.addEventListener('click',()=>goAccountTarget('account-use'));
$('account-use-back')?.addEventListener('click',()=>goAccountTarget('account-warehouse'));
$('account-scene-news')?.addEventListener('click',()=>goAccountTarget('account-owner-news-open'));
$('account-scene-mail')?.addEventListener('click',()=>void openAccountTarget('account-mail-open'));
$('account-scene-dwarf')?.addEventListener('click',()=>void openAccountTarget('account-dwarf-open'));
$('account-scene-bags')?.addEventListener('click',()=>goAccountTarget('account-sweep-section'));
// D98 historical static intake intentionally has the old narrow allowlist.
// Probe the same-origin root capability, without game/API reads or speculative raster 404s.
let approvedScene=false;
if($('account-shop-art'))void fetch(platformStreet===null?'/':'/street/'+platformStreet+'/',{method:'HEAD',cache:'no-store'}).then(response=>{
 if(!response.ok||response.headers.get('x-akimono-approved-raster-manifest')!=='1')return;
 approvedScene=true;
 document.body?.setAttribute('data-account-native','1');
 const guestJob=$('account-guest-heading')?.querySelector('[data-account-guest-job]');if(guestJob)guestJob.src='/assets/image/job/jobguest.gif';
 const guide=$('account-guest-register')?.querySelector('[data-account-guide-raster]');if(guide)guide.src='/assets/image/kao/kaoguide.png';
 const staffGuide=$('account-staff-guide');if(staffGuide)staffGuide.src='/assets/image/kao/kaoguide.png';
 const help=$('account-shop-help')?.querySelector('[data-account-help-raster]');if(help)help.src='/assets/image/kao/kaohelp.png';
 for(const image of $('account-shop-art').querySelectorAll('[data-account-raster]'))image.src='/assets/'+image.dataset.accountRaster;
 const wisHelp=$('account-wis-content')?.querySelector('[data-wis-help]');if(wisHelp)wisHelp.src='/assets/image/kao/kaohelp.png';
 $('account-shop-art').hidden=false;
 if(mode==='owner'&&sceneCommerce){ownerView(sceneCommerce.shop,sceneCommerce.sweep,sceneCommerce.ownerClock,sceneCommerce);renderAccountScene(sceneCommerce);renderUseOffers(sceneCommerce);renderMarketOffers(sceneCommerce);renderWarehouseRows(sceneCommerce,$('account-warehouse-rows'),sceneCommerce.showcase?.rows??[]);const shelves=$('account-shelves-rows');if(shelves&&sceneCommerce.showcase){shelves.replaceChildren();renderAccountShelves(shelves,sceneCommerce,true);}const balance=$('account-balance-rows');if(balance&&sceneCommerce.balance){balance.replaceChildren();renderNativeAccountBalance(balance,sceneCommerce);}}
 paint();resumeRegistration();
}).catch(()=>{});
let sceneCommerce=null;
const currentCommerce=view=>mode==='owner'&&revision!==null&&sceneCommerce===view&&view?.revision===revision&&view.shop.id===ownerId;
function mountAccountItemArt(){
 if(!approvedScene||mode!=='owner')return;
 for(const parent of $('account-owner').querySelectorAll('[data-account-item-id]')){
  const id=Number(parent.dataset.accountItemId);
  if(!Number.isSafeInteger(id)||id<1||id>goodsCount||parent.querySelector('.account-item-art'))continue;
  const icon=element('img');icon.className='account-item-art';icon.alt='';icon.width=32;icon.height=32;
  icon.src=streetArt('item-no-'+id+'.png');(parent.querySelector('button.account-full-item-link')??parent).prepend(icon);
 }
}
// Frozen core-inc-main.cgi DevelopImage: visual count only, not a game effect.
function accountSceneBagCount(raw){
 return Number.isSafeInteger(raw)&&raw>=0?Math.min(6,Math.trunc(0.9+raw/1000000)):null;
}
function accountSceneDetail(commerce,itemId){
 const warehouse=commerce.warehouse;
 if(!warehouse||warehouse.blocked)return false;
 const row=warehouse.rows.find(r=>r.itemId===itemId&&r.count>0&&!r.storage);
 return Boolean(row&&(!Object.hasOwn(row,'itemLink')||row.itemLink!==null)&&warehouse.marketItems?.some(m=>m.itemId===itemId&&m.count===row.count&&m.storage===row.storage));
}
function openAccountSceneDetail(commerce,itemId,sourceNavigation=null){
 if(mode!=='owner'||pending||revision===null||sceneCommerce!==commerce||!accountSceneDetail(commerce,itemId))return;
 const wh=$('account-warehouse-rows');warehouseType=0;
 renderWarehouseRows(commerce,wh,commerce.showcase?.rows??[],sourceNavigation);
 const direct=wh.querySelector('[data-account-item-id="'+itemId+'"] button.account-native-item-link');
 if(direct){selectOwnerPage('stock');paint();direct.click();return;}
 const detail=wh.querySelector('[data-account-item-id="'+itemId+'"] details');
 if(!detail)return;
 selectOwnerPage('stock');paint();detail.open=true;
 detail.scrollIntoView({block:'center'});detail.querySelector('summary')?.focus({preventScroll:true});
}
// Frozen inc-func.cgi GetTagImgKao / GetTagImgJob and inc-info.cgi:
// these are the original portrait and job assets, not a guessed C-sprite ID.
function renderAccountIdentityArtwork(commerce){
 const sweepArt=$('account-sweep-art');
 if(sweepArt){
  const available=approvedScene&&mode==='owner'&&Boolean(commerce?.sweep);
  sweepArt.replaceChildren();sweepArt.hidden=!available;
  if(available){const img=element('img');img.src='/assets/image/kao/kaosweep.png';img.width=48;img.height=48;img.alt='清潔人員';sweepArt.append(img);}
 }
 const art=commerce?.ownerArtwork;
 const known=approvedScene&&mode==='owner'&&art&&Number.isSafeInteger(art.icon)&&art.icon>=1&&art.icon<=25&&
  knownJob(art.job);
 const header=$('account-header-job');if(header){header.replaceChildren();header.hidden=!known;}
 for(const id of ['account-owner-art','account-balance-art']){
  const host=$(id);if(!host)continue;
  host.replaceChildren();host.hidden=!known;
  if(!known)continue;
  const portrait=element('img');portrait.src='/assets/image/kao/kao'+art.icon+'.png';portrait.width=48;portrait.height=48;portrait.alt='店主頭像';
  const job=element('img');job.src=streetArt('job/job'+art.job+'.gif');[job.width,job.height]=jobArt(art.job);job.alt=commerce.balance?.jobName??'職業圖像';
  host.append(portrait);if(id==='account-owner-art'&&header)header.append(job);else host.append(job);
 }
}
// Original GetRankMessage / GetCleanMessage (core-detail.cgi / pinned-custom.cgi).
// Presentation only, from the same authenticated A49 read; never changes DT.
function sourceOwnerMetric(kind,value,mobile=false){
 if(!Number.isSafeInteger(value)||value<0||!['rank','clean'].includes(kind)||(kind==='rank'&&value>10000))return null;
 const percent=kind==='rank'?Math.trunc(value/100):Math.min(100,Math.trunc(value/50000));
 const label=kind==='rank'?percent+'%':['漂亮','乾淨','普通','髒亂','垃圾屋'][Math.min(4,Math.trunc(percent/20))];
 return {label,segments:mobile?[]:[[kind==='rank'?'b':'r',percent],['t',100-percent]].filter(([,width])=>width>0)};
}
function renderOwnerMetric(kind,value,mobile=false){
 const metric=sourceOwnerMetric(kind,value,mobile);
 const host=element('span');host.className='account-owner-source-metric';
 if(!metric)return host;
 if(metric.segments.length){
  const bar=element('span');bar.className='account-owner-source-bar';bar.setAttribute('aria-hidden','true');
  for(const [asset,width] of metric.segments){const img=element('img');img.src='/assets/image/'+asset+'.gif';img.width=width;img.height=12;img.alt='';bar.append(img);}
  host.append(bar);
 }
 host.append(element('span',metric.label));return host;
}
function renderAccountScene(commerce){
 sceneCommerce=commerce;renderAccountIdentityArtwork(commerce);
 const title=$('account-shop-title');if(title)title.textContent='● '+commerce.shop.shopName+'店鋪';
 const b=commerce.balance,full=b?.source==='r4-frozen-inc-info-owner.v1';
 for(const [id,value] of [['account-status-rank',full?b.rankPosition:null],['account-status-point',full?b.point:null]]){const el=$(id),label=$(id+'-label');if(el){el.hidden=value===null;el.textContent=value===null?'':String(value);}if(label)label.hidden=value===null;}
 for(const [id,value] of [['account-shop-rank',full?'RANK '+b.rankPosition:null],['account-shop-popularity',full?String(b.rank)+'（來源數值）':null],['account-shop-garbage',full?String(b.garbage)+'（來源數值）':null]]){
  const el=$(id);if(el){el.textContent=value??'';if(approvedScene&&full&&id!=='account-shop-rank')el.replaceChildren(renderOwnerMetric(id==='account-shop-popularity'?'rank':'clean',id==='account-shop-popularity'?b.rank:b.garbage,b.mobile));const row=id==='account-shop-rank'?el:$(id+'-row');if(row)row.hidden=value===null;}
 }
 const shelfTitle=$('account-shop-shelf-title');if(shelfTitle)shelfTitle.textContent='● 展示架'+(commerce.showcase?'：現在'+commerce.showcase.rows.length+'個':'')+(commerce.showcase&&b?'：維護費 '+moneyText(b.shelfMaintenance):'');
 if(!approvedScene||!$('account-scene-items'))return;
 const items=$('account-scene-items'),gold=$('account-scene-gold'),garbage=$('account-scene-bags');
 items.replaceChildren();gold.replaceChildren();garbage.replaceChildren();
 // Same stock-positive source condition as the earlier C scene; no simulated customer.
 let unknownStock=false;
 for(const row of commerce.showcase?.rows??[]){
  if(!Number.isSafeInteger(row.itemId)||row.itemId<1||row.itemId>goodsCount)continue;
  // The compact shelf DTO lacks stock. A filtered warehouse row can be absent
  // for a known zero-stock listing. Reuse the same-response owner projection,
  // never infer stock from absence or from a blocked warehouse.
  const warehouse=commerce.warehouse;
  const owned=warehouse?.blocked===false?(warehouse.rows.find(r=>r.itemId===row.itemId)??warehouse.marketItems?.find(r=>r.itemId===row.itemId&&!r.storage)):undefined;
  const stock=Number.isSafeInteger(row.stock)?row.stock:owned?.count;
  if(!Number.isSafeInteger(stock)||stock<0){unknownStock=true;continue;}
  if(stock===0)continue;
  const img=element('img');img.src=streetArt('item-no-'+row.itemId+'.png');img.alt=sourceItemName(row.itemId);img.title='架'+(row.shelf+1)+'：'+img.alt;img.className='shop-c-item-image';
  if(accountSceneDetail(commerce,row.itemId)){
   const button=element('button');button.type='button';button.className='account-scene-item-link';button.disabled=pending;button.setAttribute('aria-label','架'+(row.shelf+1)+'：'+img.alt+' 商品明細');
   button.append(img);button.addEventListener('click',()=>openAccountSceneDetail(commerce,row.itemId));items.append(button);
  }else items.append(img);
 }
 const empty=$('account-scene-empty');
 empty.textContent=unknownStock?'部分展示商品庫存尚未確認':'目前沒有展示商品';
 empty.hidden=!commerce.showcase||!unknownStock;
 const money=commerce.shop.money;
 const count=Number.isSafeInteger(money)?Math.max(0,Math.min(6,Math.trunc(money/5000000))):0;
 for(let i=0;i<count;i++){const img=element('img');img.src='/assets/preview-assets/shop-c/props/gold.png';img.alt='';img.className='shop-c-gold-image';gold.append(img);}
 const bags=accountSceneBagCount(commerce.sceneGarbage);
 garbage.hidden=bags===null||bags===0;
 for(let i=0;i<(bags??0);i++){const img=element('img');img.src='/assets/preview-assets/shop-c/props/garbage.png';img.alt='';img.className='shop-c-bag-image';garbage.append(img);}
}
function paint(){
 paintEntry();
 $('account-guest').hidden=mode!=='guest';
 $('account-owner').hidden=mode!=='owner';
 if(renewal){$('account-renewal').hidden=!mustRenew;for(const input of renewal.querySelectorAll('input,button'))input.disabled=pending||!mustRenew;}
 if($('account-owner-header'))$('account-owner-header').hidden=mode!=='owner'||wisSent;
 paintWis();
 for(const f of [login,registration])for(const input of f.querySelectorAll('input,select,button'))input.disabled=pending||mode!=='guest';
 for(const input of password.querySelectorAll('input,button'))input.disabled=pending||mode!=='owner';
 for(const host of ['account-profile','account-shop-comment-form'])for(const input of $(host)?.querySelectorAll('input,select,button')??[])input.disabled=pending||mode!=='owner'||!allowsCommerceMutation(sceneCommerce,'profile');
 for(const input of sweep.querySelectorAll('input,select,button'))input.disabled=pending||mode!=='owner'||sweepOffer?.canSweep!==true;
 for(const id of ['account-market-rows','account-use-rows','account-warehouse-rows','account-shelves-rows'])
  for(const input of $(id).querySelectorAll('input,select,button'))input.disabled=pending||mode!=='owner';
 for(const input of $('account-item-detail')?.querySelectorAll('input,select,button')??[])input.disabled=pending||mode!=='owner';
 $('account-logout').disabled=pending||mode!=='owner';
 $('account-refresh').disabled=pending;$('account-refresh').hidden=approvedScene&&mode!=='unknown'&&!recoveryNeeded&&!unconfirmed;
 for(const [id,required] of [['account-street-lists','owner'],['account-guest-street-lists','guest'],['account-survey','owner'],['account-guest-survey','guest'],['account-palace','owner'],['account-requests','owner'],['account-dwarf','owner'],['account-mail','owner'],['account-board','owner'],['account-guild','owner'],['account-arena','owner'],['account-homes','owner'],['account-church','owner'],['account-owner-scenery','owner'],['account-hall','owner'],['account-dock','owner'],['account-tradehouse','owner'],['account-guest-scenery','guest'],['account-guest-church','guest'],['account-guest-tradehouse','guest'],['account-army','owner'],['account-guest-news','guest'],['account-guest-home-top','guest'],['account-owner-news','owner'],['account-owner-topic','owner'],['account-guest-lord','guest'],['account-owner-lord','owner']]){
  const open=$(id+'-open'),panel=$(id+'-panel');if(open)open.disabled=pending||mode!==required;
  if(panel)for(const control of panel.querySelectorAll('button,select,input'))control.disabled=pending||mode!==required;
 }
 const publicOpen=$('account-public-market-open');if(publicOpen)publicOpen.disabled=pending||mode==='unknown';
 const publicPanel=$('account-public-market-panel');if(publicPanel)for(const input of publicPanel.querySelectorAll('input,select,button'))input.disabled=pending||mode==='unknown';
 paintAccountNavigation();
}

function element(tag,text){
 const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;
}
// Frozen local zh_TW locale 0504de7384a45b3fcf11003e0c5b984e638846b4.
let libraryRequest=0;
function resetAccountLibrary(){
 libraryRequest++;const section=$('account-library-panel');if(section){section.hidden=true;section.replaceChildren();}
}
async function showAccountLibrary(id=null){
 if(approvedScene&&mode==='guest'&&guestPage!=='library'){if(pending)return;selectGuestPage('library');}
 const section=$('account-library-panel'),request=++libraryRequest;
 section.hidden=false;section.replaceChildren(element('h3','● 圖書館'),element('p','讀取原版說明…'));
 const view=await api.library(id);
 if(request!==libraryRequest)return;
 section.replaceChildren(element('h3','● 圖書館'));
 if(view.kind!=='ok'){section.append(element('p','目前無法讀取圖書館。'));return;}
 const attendant=element('div');attendant.className='account-library-attendant';
 const portrait=element('img');portrait.src='/assets/image/kao/kaolib.png';portrait.width=48;portrait.height=48;portrait.alt='圖書館員';
 const copy=element('div');copy.className='account-library-copy';
 copy.append(element('strong','圖書館員：'));
 attendant.append(portrait,copy);section.append(attendant);
 if(id===null){
  copy.append(document.createTextNode('這裡從遊戲遊玩的基礎知識到進階資訊都有'),element('br'),document.createTextNode('都有按照項目整理好了。我們建議您仔細閱讀。'));
  const nav=element('div');nav.className='account-library-index';
  for(const c of view.chapters){
   const button=element('button','●'+c.title);button.type='button';button.className='text-link';
   button.addEventListener('click',()=>void showAccountLibrary(c.id));nav.append(button);
  }
  section.append(nav);
 }else{
  copy.append(document.createTextNode('關於'),element('strong',view.chapter.title),document.createTextNode('的內容，找到了以下的書籍。'),element('br'),document.createTextNode('--- '));
  const back=element('button','[回到項目列表]');back.type='button';back.className='text-link';back.addEventListener('click',()=>void showAccountLibrary());copy.append(back);
  const body=element('pre');body.className='account-library-body';
  for(const part of view.chapter.parts)body.append(element(part.heading?'strong':'span',part.text));
  section.append(body);
 }
}
let publicMarketRequest=0;
async function showPublicMarket(page=0){
 if(pending||mode==='unknown')return;
 if(approvedScene&&mode==='guest'&&guestPage!=='market')selectGuestPage('market');
 const panel=$('account-public-market-panel'),request=++publicMarketRequest,commerce=sceneCommerce;
 panel.hidden=false;panel.replaceChildren(element('p','讀取市場…'));
 const v=await api.wholesaleMarket(page);
 if(request!==publicMarketRequest)return;
 panel.replaceChildren(element('h3','● 市場'));
 if(v.kind!=='ok'||v.revision!==revision||v.guest!==(mode==='guest')){panel.append(element('p','市場狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 const nav=()=>{const n=element('div');const link=(text,index,disabled=false)=>{if(disabled){n.append(element('span',text+' '));return;}const b=element('button',text);b.type='button';b.addEventListener('click',()=>void showPublicMarket(index));n.append(b);};
  link('≪',0);link('＜',v.page-1,v.page===0);for(const index of v.pageNumbers)link(index===v.page?'['+(index+1)+']':String(index+1),index,index===v.page);link('＞',v.page+1,v.page===v.pageMax);link('≫',v.pageMax);return n;};
 if(v.pageNumbers.length)panel.append(nav());
 const rows=[];
 for(const r of v.rows){
  const name=element('span'),img=element('img');img.src=streetArt('item-type'+r.typeId+'.png');img.width=img.height=typeArt;img.alt='';name.append(img,element('span',r.name));
  const action=element('div'),o=v.offers.find(x=>x.itemId===r.itemId);
  if(!v.guest&&currentCommerce(commerce)&&allowsCommerceMutation(commerce,'buy')&&o?.canBuy&&!o.formInvalid&&o.form?.available!==false)commerceForm(action,'進貨',(expectedRevision,requestedCount)=>api.buy({expectedRevision,itemId:o.itemId,requestedCount,marketShelf:o.shelf,expectedPrice:o.price}),{options:o.form?.options??[],commerce,action:'buy'});
  rows.push([name,r.priceText,r.stockText,r.ownedText??'',action]);
 }
 tableRows(panel,[],rows);if(v.pageNumbers.length)panel.append(nav());paint();
}
// F85: original shop-a/shop-b reads, explicit public/owner paths and server selectors.
let streetListsRequest=0,palaceRequest=0,boardRequest=0,dwarfRequest=0,houseRequest=0,mailRequest=0,talkRequest=0,arenaRequest=0,guildRequest=0,sceneryRequest=0,armyRequest=0,newsRequest=0,topicRequest=0,lordRequest=0,homeRankingRequest=0,hallRequest=0,seaRequest=0;
async function showStreetLists(byShop=false,filters={}){
 if(pending||mode==='unknown')return;
 if(mode==='owner'&&approvedScene)selectOwnerPage('streets');
 if(mode==='guest'&&approvedScene&&guestPage!=='streets')selectGuestPage('streets');
 const guest=mode==='guest',panel=$(guest?'account-guest-street-lists-panel':'account-street-lists-panel');if(!panel)return;
 const request=++streetListsRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取商店街…'));
 const [v]=await Promise.all([api.streetLists({guest,filters}),loadGuildEmblems()]);
 if(request!==streetListsRequest||mode!==(guest?'guest':'owner'))return;
 panel.replaceChildren(element('h3','●商店街：'+(byShop?'依店名顯示':'依商品顯示')));
 if(v.kind!=='ok'||v.revision!==revision||(!guest&&(v.shopChoices.length?v.shopChoices.some(o=>o.id===ownerId):v.shopId!==ownerId))){panel.append(element('p','商店街狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 const native=!guest&&approvedScene;
 const controls=native?element('div'):panel;
 if(native){controls.className='account-trade-controls';panel.append(controls);}
 const button=(name,fn)=>{const b=element('button',name);b.type='button';b.addEventListener('click',fn);controls.append(b);};
 // shop-a and shop-b have no switch of their own: the two searches lead there.
 if(!native)for(const [name,shop] of [['依商品顯示',false],['依店名顯示',true]])button(name,()=>void showStreetLists(shop,v.filters));
 const selector=(name,choices,value)=>{const s=element('select');s.setAttribute('aria-label',name);
  for(const c of choices){const o=element('option',c.name==='なし'?'無':c.name);o.value=String(c.id);s.append(o);}
  if(choices.some(c=>c.id===value))s.value=String(value);controls.append(s);return s;};
 if(!native){
  const type=selector('商品分類',v.typeChoices,v.filters.tp);
  button('商品分類篩選',()=>void showStreetLists(false,{...v.filters,tp:Number(type.value),itn:0,productPage:0}));
 }
 const item=selector('商品搜尋',byShop?v.shopItemChoices:v.productItemChoices,v.filters.itn);
 button(native?'搜尋商品':'依商品搜尋',()=>void showStreetLists(false,{...v.filters,itn:Number(item.value),tp:byShop?0:v.filters.tp,productPage:0}));
 const shop=selector('店名搜尋',[{id:0,name:'全部'},...v.shopChoices],v.filters.ds);
 button(native?'搜尋店名':'依店名搜尋',()=>void showStreetLists(true,{...v.filters,ds:Number(shop.value),senditem:Number(shop.value),shopPage:0}));
 button('市場調查',()=>void showMarketSurvey());
 if(native&&!byShop){
  const categories=element('div');categories.className='account-trade-categories';
  for(const c of v.typeChoices){
   const b=element('button');b.type='button';b.dataset.sourceType=String(c.id);
   b.setAttribute('aria-pressed',String(v.filters.tp===c.id));
   if(c.id!==0){const icon=element('img');icon.src=streetArt('item-type'+c.id+'.png');icon.width=icon.height=typeArt;icon.alt='';b.append(icon);}
   b.append(element('span',c.name));
   b.addEventListener('click',()=>void showStreetLists(false,{...v.filters,tp:c.id,itn:0,productPage:0}));categories.append(b);
  }
  panel.append(categories);
 }
 const itemCell=r=>{
  if(!native)return r.name;
  const cell=element('span');cell.className='account-trade-item';
  const icon=element('img');icon.src=streetArt('item-no-'+r.itemId+'.png');icon.width=32;icon.height=32;icon.alt='';
  cell.append(icon,element('span',r.name));return cell;
 };
 const table=rows=>{
  if(!native){tableRows(panel,[],rows);return;}
  const wrap=element('div');wrap.className='account-trade-scroll';tableRows(wrap,[],rows);wrap.querySelector('table').className='account-market-table account-trade-table';panel.append(wrap);
 };
 // Only another shop's stocked shelf leads to buy.cgi.
 const rows=byShop?v.groups.flatMap(g=>g.rows):v.products,buyable=rows.some(r=>r.offer);
 const buyCell=r=>!buyable?[]:[r.offer?actionButton('購買',()=>void showPeerOffer(r.offer,()=>void showStreetLists(byShop,v.filters))):''];
 const stock=r=>r.stock?'剩下'+r.stock+r.scale:'已售完';
 if(byShop){
  for(const g of v.groups){
   const head=element('p','RANK '+g.rank+' ');head.append(guildShop(g.guildName,g.shopname));panel.append(head);
   table(g.rows.map(r=>[itemCell(r),'@'+moneyText(r.price),stock(r),'已售'+r.sold+r.scale,...buyCell(r)]));
  }
 }else table(v.products.map(r=>[itemCell(r),'@'+moneyText(r.price),stock(r),'RANK '+r.rank,guildShop(r.guildName,r.shopname),...buyCell(r)]));
 const [page,,,,,pageMax]=byShop?v.shopPageInfo:v.productPageInfo;
 if(pageMax>0){
  const nav=element('div');
  for(let n=0;n<=pageMax;n++){
   if(n===page){nav.append(element('span','['+(n+1)+']'));continue;}
   const b=element('button',String(n+1));b.type='button';
   b.addEventListener('click',()=>void showStreetLists(byShop,{...v.filters,[byShop?'shopPage':'productPage']:n}));nav.append(b);
  }
  panel.append(nav);
 }
 paint();
}
// buy.cgi: the price this owner pays, how many, and how long the trip takes.
async function showPeerOffer(offer,back){
 if(pending||mode!=='owner')return;
 const panel=$('account-street-lists-panel'),request=++streetListsRequest;
 panel.replaceChildren(element('p','讀取商品…'));
 const v=await api.peerOffer(offer);
 if(request!==streetListsRequest||mode!=='owner')return;
 panel.replaceChildren(element('h3','●購買'));
 const again=()=>panel.append(actionButton('返回商店街',back));
 if(v.kind==='denied'){panel.append(element('p',profileRefusals[v.code]));again();return;}
 if(v.kind!=='ok'||v.revision!==revision||v.shopId!==ownerId){panel.append(element('p','商品狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 const minutes=Math.floor(v.timeSeconds/60),seconds=v.timeSeconds%60,peerItem=element('span',v.name);
 if(!v.hired){const icon=element('img');icon.src=streetArt('item-no-'+offer.itemId+'.png');icon.width=32;icon.height=32;icon.alt='';peerItem.className='account-trade-item';peerItem.prepend(icon);}
 tableRows(panel,[],[['店名',guildShop(v.guildName,v.shopname)],[v.hired?'名稱':'商品',peerItem],['價格','@'+moneyText(v.basePrice)],
  ...(v.guildType===1?[['商會內折扣價','@'+moneyText(v.price)]]:v.guildType===2?[['商會間加價後價格','@'+moneyText(v.price)]]:v.guildType===-1?[['商會資金不足','商會內沒有折扣輔助']]:[]),
  ['販售庫存數',v.stock+v.scale],['自店持有數',v.owned+v.scale]],true);
 panel.append(element('hr'));
 if(!v.form.available){panel.append(element('p',v.form.reason+'。'));again();return;}
 const f=element('form'),count=element('select'),typed=element('input'),b=element('button',v.hired?'雇用':'購買');
 f.className='inline-form';count.setAttribute('aria-label','數量');typed.setAttribute('aria-label','自訂數量');typed.type='text';typed.inputMode='numeric';typed.size=5;b.type='submit';
 for(const o of v.form.options){const e=element('option',o.label);e.value=String(o.count);count.append(e);}
 f.append(element('span','上述物品以 '),count,element('span',' '+v.scale+'、或者是 '),typed,element('span',' '+v.scale+' '),b,element('small','（消耗時間：'+[minutes?minutes+' 分':'',seconds?seconds+' 秒':''].join(' ').trim()+'）'));
 f.addEventListener('submit',event=>{
  event.preventDefault();
  const n=typed.value.trim()===''?Number(count.value):positive(typed.value);
  if(n===null){notice('請輸入數量。');return;}
  if(pending||mode!=='owner'||v.revision!==revision)return;
  void exclusive(()=>mutate(()=>api.buyFromPeer({expectedRevision:revision,purchase:{...offer,price:v.price,count:n}}),'購買'));
 });
 panel.append(f);again();
}
async function showMarketSurvey(filters={}){
 if(pending||mode==='unknown')return;
 const guest=mode==='guest',separate=!guest&&approvedScene;
 if(guest&&approvedScene&&guestPage!=='streets')selectGuestPage('streets');
 const panel=$(guest?'account-guest-street-lists-panel':separate?'account-survey-panel':'account-street-lists-panel');if(!panel)return;
 if(separate)selectOwnerPage('survey');
 const request=++streetListsRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取市場相場…'));
 const v=await api.marketSurvey({guest,filters});
 if(request!==streetListsRequest||mode!==(guest?'guest':'owner'))return;
 if(v.kind!=='ok'||v.revision!==revision){panel.replaceChildren(element('p','相場狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 panel.replaceChildren(element('h3','●'+v.title));
 const controls=separate?element('div'):panel;
 if(separate){controls.className='account-trade-controls';panel.append(controls);}
 const button=(parent,name,fn)=>{const b=element('button',name);b.type='button';b.addEventListener('click',fn);parent.append(b);return b;};
 const select=(label,opts)=>{const s=element('select');s.setAttribute('aria-label',label);for(const o of opts){const opt=element('option',o.name);opt.value=String(o.id);opt.selected=o.selected;s.append(opt);}controls.append(s);return s;};
 const item=select('商品搜尋',v.productSearch.options.map(o=>({id:o.itemId,name:o.name,selected:o.selected})));
 button(controls,v.productSearch.label,()=>void showStreetLists(false,{tp:v.productSearch.tp,itn:Number(item.value)}));
 const shop=select('店名搜尋',v.shopSearch.options.map(o=>({id:o.shopId??0,name:o.name,selected:o.selected})));
 button(controls,v.shopSearch.label,()=>void showStreetLists(true,{ds:Number(shop.value),senditem:Number(shop.value)}));
 button(controls,v.surveyLabel,()=>void showMarketSurvey());
 const nav=()=>{const n=element('div');for(const p of v.pageNumbers){if(p===v.page)n.append(element('span','['+(p+1)+']'));else button(n,String(p+1),()=>void showMarketSurvey({...v.filters,page:p}));}return n;};
 if(v.pageNumbers.length)panel.append(nav());
 const price=n=>n===null?' ':moneyText(n);
 const rows=v.rows.map(r=>{
  const item=element('span'),icon=element('img');icon.src=separate?streetArt('item-no-'+r.itemId+'.png'):streetArt('item-type'+r.typeId+'.png');icon.width=icon.height=separate?32:typeArt;icon.alt='';
  if(separate)item.className='account-trade-item';
  item.append(icon);button(item,r.name,()=>void showStreetLists(false,{itn:r.itemId}));
  const graph=element('span');graph.setAttribute('aria-label',r.graphDisplay.text);
  for(const seg of r.graphDisplay.segments){if(seg.kind==='text')graph.append(element('span',seg.text));else{const img=element('img');img.src='/assets/image/'+seg.asset;img.width=Math.max(0,seg.width);img.height=seg.height;img.alt='';graph.append(img);}}
  return [item,r.soldToday+'/'+r.soldYesterday,price(r.lowestPrice),price(r.highestPrice),price(r.marketPrice),moneyText(r.standardPrice),graph];
 });
 if(separate){
  const wrap=element('div');wrap.className='account-trade-scroll';tableRows(wrap,v.headings,rows);wrap.querySelector('table').className='account-market-table account-trade-table';panel.append(wrap);
 }else tableRows(panel,v.headings,rows);
 if(v.pageNumbers.length)panel.append(nav());paint();
}
// Frozen inc-html-log.cgi 830196aa4a1b10f26934ec34675a239b19d822f8
// prints the original message inline. Preserve only inert source formatting.
// Unknown tags, attributes, unbalanced markup or stray angle brackets stay
// literal as a whole; never turn raw log data or a shop name into active HTML.
function appendSourceNewsText(parent,message){
 const tags={b:'strong',big:'big',small:'small',span:'span'};
 const root=document.createDocumentFragment(),stack=[{name:null,node:root}];
 let cursor=0;
 const literal=()=>{parent.append(document.createTextNode(message));};
 for(const match of message.matchAll(/<[^<>]*>/g)){
  const preceding=message.slice(cursor,match.index);
  if(/[<>]/.test(preceding)){literal();return;}
  if(preceding)stack.at(-1).node.append(document.createTextNode(preceding));
  const token=match[0].toLowerCase();
  if(token==='<br>')stack.at(-1).node.append(element('br'));
  else{
   const part=/^<(\/?)(b|big|small|span)>$/.exec(token);
   if(!part){literal();return;}
   const [,close,name]=part;
   if(close){
    if(stack.length===1||stack.at(-1).name!==name){literal();return;}
    stack.pop();
   }else{
    // Bound nesting; a pathological record is displayed literally.
    if(stack.length>=17){literal();return;}
    const node=element(tags[name]);stack.at(-1).node.append(node);stack.push({name,node});
   }
  }
  cursor=match.index+match[0].length;
 }
 const tail=message.slice(cursor);
 if(stack.length!==1||/[<>]/.test(tail)){literal();return;}
 if(tail)root.append(document.createTextNode(tail));
 parent.append(root);
}
// Native main page uses the existing authenticated, revision-checked topic read.
 // Its request state is independent of the newspaper page and never submits a command.
let shopEventRequest=0,shopEventKey=null;
async function showAccountShopEvents(){
 const panel=$('account-shop-events');if(!panel||mode!=='owner'||pending||revision===null)return;
 const key=ownerId+':'+revision;if(shopEventKey===key)return;
 shopEventKey=key;const request=++shopEventRequest,expected=revision,actor=ownerId;
 panel.hidden=false;panel.replaceChildren(element('h3',sceneCommerce?.shop.shopName+'的事件'),element('p','讀取店舖事件…'));
 const v=await api.news({guest:false,topic:true,filters:{}});
 if(request!==shopEventRequest||mode!=='owner'||ownerId!==actor||revision!==expected)return;
 if(v.kind!=='ok'||v.revision!==expected){panel.replaceChildren(element('h3',sceneCommerce?.shop.shopName+'的事件'),element('p','店舖事件狀態未能確認。'));return;}
 panel.replaceChildren(element('h3',sceneCommerce.shop.shopName+'的事件'));
 const rows=element('div');rows.className='account-news-rows';
 for(const r of v.rows.length?v.rows:[v.emptyRow]){
  const line=element('div');line.className='account-news-row account-news-'+r.kind;
  const message=element(r.kind==='action'&&!r.private?'strong':'span');message.className='account-news-message';appendSourceNewsText(message,r.message);
  if(r.private)line.append(message,document.createTextNode('('+r.label+')'));
  else{line.append(element('small',r.timeLabel+' '));if(r.label)line.append(element('span','['+r.label+']'));line.append(message);}
  rows.append(line);
 }
 panel.append(rows);
}
// Native public newspaper is a separate page; leaving it invalidates pending reads.
function resetGuestNews(){
 if(mode!=='guest')return;
 newsRequest++;const panel=$('account-guest-news-panel');if(panel){panel.hidden=true;panel.replaceChildren();}
}
function enterGuestNews(){
 if(approvedScene&&mode==='guest'&&guestPage!=='news')selectGuestPage('news');
}
// The links over a page, as every CGI prints them between two rules.
function pageTabs(rows,current){
 const line=element('div');line.className='inline-form account-tabs';
 for(const [key,text,run] of rows){const b=actionButton('['+text+']',run);b.className='text-link';if(key===current){const now=element('strong');now.append(b);line.append(now);}else line.append(b);}
 return line;
}
const newsTabs=current=>pageTabs([['news','速報',()=>void showNews()],['awards','得獎',()=>void showNewsAwards()],['ranking','排名',()=>void showNewsRanking('ranking')],['dignity','爵位',()=>void showNewsRanking('dignity')]],current);
async function showNews(topic=false,filters={}){
 if(pending||mode==='unknown'||(topic&&mode!=='owner'))return;
 enterGuestNews();
 const guest=mode==='guest',id=topic?'account-owner-topic':guest?'account-guest-news':'account-owner-news',panel=$(id+'-panel');
 const request=topic?++topicRequest:++newsRequest;panel.hidden=false;panel.replaceChildren(element('p','讀取新聞…'));
 const v=await api.news({guest,topic,filters});
 if(request!==(topic?topicRequest:newsRequest)||mode!==(guest?'guest':'owner'))return;
 if(v.kind!=='ok'||v.revision!==revision){panel.replaceChildren(element('p','新聞狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 panel.replaceChildren(element('h3',v.title));
 const button=(parent,name,fn)=>{const b=element('button',name);b.type='button';b.addEventListener('click',fn);parent.append(b);return b;};
 if(!topic)panel.prepend(newsTabs('news'));
 if(v.search){
  const s=v.search,form=element('form');form.className='inline-form';
  const target=element('select');target.setAttribute('aria-label','新聞店名');
  for(const t of s.targets){const o=element('option',t.label);o.value=t.name;target.append(o);}if(s.targets.some(t=>t.name===s.target))target.value=s.target;
  const keyword=element('input');keyword.setAttribute('aria-label','新聞關鍵字');keyword.maxLength=256;keyword.value=s.keyword;
  const filter=element('select');filter.setAttribute('aria-label','新聞種類');
  for(const m of s.modes){const o=element('option',m.label);o.value=String(m.value);filter.append(o);}filter.value=String(s.mode);
  const submit=element('button',s.submitLabel);submit.type='submit';form.append(target,keyword,filter,submit);
  form.addEventListener('submit',e=>{e.preventDefault();if(!pending)void showNews(false,{target:target.value,keyword:keyword.value,mode:Number(filter.value),page:0});});panel.append(form);
 }
 const nav=()=>{const n=element('div');const go=(name,p)=>button(n,name,()=>void showNews(false,{...v.filters,page:p}));
  if(v.page>0){go('≪',0);go('＜',v.page-1);}for(const p of v.pageNumbers){if(p===v.page)n.append(element('span','['+(p+1)+']'));else go(String(p+1),p);}
  if(v.page<v.pageMax){go('＞',v.page+1);go('≫',v.pageMax);}return n;};
 if(v.pageNumbers.length)panel.append(nav());
 for(const msg of v.eventMessages){const line=element('p','情報：');line.className='account-news-event';appendSourceNewsText(line,msg);panel.append(line);}
 const rows=element('div');rows.className='account-news-rows';
 for(const r of v.rows.length?v.rows:[v.emptyRow]){
  const line=element('div');line.className='account-news-row account-news-'+r.kind;
  const message=element(r.kind==='action'&&!r.private?'strong':'span');message.className='account-news-message';appendSourceNewsText(message,r.message);
  if(r.private){line.append(message,document.createTextNode('('+r.label+')'));}
  else{line.append(element('small',r.timeLabel+' '));if(r.label)line.append(element('span','['+r.label+']'));line.append(message);}
  rows.append(line);
 }
 panel.append(rows);if(v.pageNumbers.length)panel.append(nav());paint();
}
const newsTitle=text=>{const h=element('h3'),dot=element('span','●');dot.setAttribute('aria-hidden','true');h.append(dot,text);return h;};
async function showNewsAwards(){
 if(pending||mode==='unknown')return;
 enterGuestNews();
 const guest=mode==='guest',panel=$(guest?'account-guest-news-panel':'account-owner-news-panel'),request=++newsRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取入賞榜…'));
 const v=await api.newsAwards({guest});
 if(request!==newsRequest||mode!==(guest?'guest':'owner'))return;
 if(v.kind!=='ok'||v.revision!==revision){panel.replaceChildren(element('p','入賞榜未能確認，請重新讀取。'));requestAccountRecovery();return;}
 panel.replaceChildren(newsTitle(v.title));
 panel.prepend(newsTabs('awards'));
 const rows=v.rows.map(r=>{
  const portrait=element('img');portrait.src='/assets/image/kao/kao'+r.icon+'.png';portrait.width=48;portrait.height=48;portrait.alt=r.ownerName;
  const winner=element('div');winner.append(element('span',r.label),element('br'),element('strong',r.shopName));
  const metric=element('div');metric.append(element('span',r.metricLabel),element('br'));
  const d=r.display;
  if(d.bar)for(const [asset,width] of [[d.kind==='rank'?'b':'r',d.bar.filled],['t',d.bar.empty]])if(width){const img=element('img');img.src='/assets/image/'+asset+'.gif';img.width=width;img.height=12;img.alt='';metric.append(img);}
  metric.append(element('span',d.text));
  return [portrait,winner,metric,r.comment];
 });
 tableRows(panel,[],rows);paint();
}
async function showNewsRanking(kind='ranking',page=0,home=false){
 if((pending&&!home)||mode==='unknown'||(home&&(mode!=='guest'||kind!=='top')))return;
 if(!home)enterGuestNews();
 const guest=mode==='guest',panel=$(home?'account-guest-home-top-panel':guest?'account-guest-news-panel':'account-owner-news-panel'),request=home?++homeRankingRequest:++newsRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取榜單…'));
 const v=await api.newsRanking({guest,kind,page});
 if(request!==(home?homeRankingRequest:newsRequest)||mode!==(guest?'guest':'owner'))return;
 if(v.kind!=='ok'||v.revision!==revision||(!guest&&v.ownerInfo.shopId!==ownerId)){panel.replaceChildren(element('p','榜單未能確認，請重新讀取。'));requestAccountRecovery();return;}
 const a=v.ranking;
 panel.replaceChildren(home?element('h3',a.title):newsTitle(a.title));
 const button=(parent,name,fn)=>{const b=element('button',name);b.type='button';b.addEventListener('click',fn);parent.append(b);};
 if(!home)panel.prepend(newsTabs(kind));
 if(v.ownerInfo){
  // Frozen core-inc-html-ownerinfo.cgi: five distinct cells, owner only.
  const o=v.ownerInfo,summary=element('table'),tr=element('tr');summary.className='account-ranking-owner-info';
  for(const [label,value] of [[o.labels.rank+' ',o.rankPosition],[o.labels.shopName+'：',o.shopName],[o.labels.point+'：',o.point],[o.labels.money+'：',o.moneyText],[o.labels.time+'：',o.clock.label]]){
   const td=element('td');td.append(element('span',label),document.createTextNode(String(value)));tr.append(td);
  }
  summary.append(tr);const rule=element('hr');rule.className='account-ranking-owner-rule';panel.append(summary,rule);
 }
 const img=(path,alt)=>{const el=element('img');el.src=streetArt(path);el.alt=alt;return el;};
 if(kind==='dignity'){
  tableRows(panel,a.headings,a.rows.map(r=>{
   const cell=element('span');
   // Frozen inc-html-ranking-2.cgi: DignityDefine(level,2) uses the
   // corresponding original badge and title, descending level order.
   const badge=img('dig'+r.level+'.png','');badge.width=16;badge.height=16;
   cell.append(badge,element('span',r.name));return [cell,r.shopNamesText];
  }));paint();return;
 }
 tableRows(panel,a.headings,a.rows.map(r=>{
  const portrait=img('kao/kao'+r.icon+'.png',r.ownerName);portrait.width=48;portrait.height=48;
  const job=element('span',r.job.name);if((r.job.code==='guest'||knownJob(r.job.code)))job.prepend(img('job/job'+r.job.code+'.gif',r.job.name));
  const shop=element('div');
  if(r.guild)shop.append(guildShop(r.guild.name,''));
  if(r.shopLink?.kind==='shop-b')button(shop,r.shopName,()=>void showStreetLists(true,{ds:r.shopId,senditem:r.shopId}));else shop.append(element('span',r.shopName));
  if(r.wins)shop.append(img('rank'+r.wins.level+'.png',r.wins.text));
  shop.append(element('br'));
  for(const [asset,width] of [['b',r.popularity.bar.filled],['t',r.popularity.bar.empty]])if(width){const i=img(asset+'.gif','');i.width=width;i.height=12;shop.append(i);}
  shop.append(element('span',r.popularity.text));
  const products=element('div');
  if(r.specialtyTypeId)products.append(img('item-typesign'+r.specialtyTypeId+'.png',r.specialtyTypeName));
  for(const i of r.showcase){if(i.typeId>0)products.append(img('item-type'+i.typeId+'.png',i.typeName));else products.append(element('span',i.name));}
  if(r.representative)products.append(element('span',r.representative.name+' '+r.representative.priceText));
  // Frozen ranking/top: Perl's false comment includes the literal '0'.
  const founded=element('span','【'+r.foundedText+'】'+(r.comment&&r.comment!=='0'?r.comment:''));founded.className='account-ranking-founded';
  products.append(element('br'),founded);
  const score=element('span');score.className='account-ranking-score';
  score.append(element('strong','No.'+r.rankPosition));
  score.append(r.rankChange.previousRank===null?element('span',r.rankChange.text):element('small','('+r.rankChange.text+')'));
  score.append(element('br'),element('span',String(r.point)));
  const wealth=element('span');wealth.className='account-ranking-wealth';
  if(r.wealth.kind==='debt'){const debt=element('strong',r.wealth.text);debt.className='account-ranking-debt';wealth.append(debt);}
  else if(r.wealth.kind==='ceiling'){
   const amount=/^(\d+)(.*)$/.exec(r.wealth.text);
   if(amount)wealth.append(element('span',amount[1]),element('small',amount[2]));else wealth.textContent=r.wealth.text;
  }else wealth.textContent=r.wealth.text;
  return [score,portrait,job,shop,r.salesTodayText,wealth,r.experiencePercent+'%',products];
 }));
 if(a.pageNumbers.length){
  const nav=element('div');
  for(const n of a.pageNumbers){if(n===a.page)nav.append(element('span','['+(n+1)+']'));else button(nav,String(n+1),()=>void showNewsRanking(kind,n));}
  panel.append(nav);
 }
 if(a.detailLink){
  if(home){const heading=panel.querySelector('h3'),detail=element('button','詳細');detail.type='button';detail.className='text-link account-home-ranking-detail';detail.setAttribute('aria-label','詳細');detail.addEventListener('click',()=>void showNewsRanking('ranking'));const line=element('div');line.className='account-home-ranking-title';const dot=element('span','●');dot.setAttribute('aria-hidden','true');dot.className='account-home-ranking-dot';heading.before(line);line.append(dot,heading,document.createTextNode('：'),detail);}
  else button(panel,'詳細',()=>void showNewsRanking('ranking'));
 }
 paint();
}
// Udon street custom/orilist.cgi: the shops with noodles of their own.
async function showNoodleHall(kind='udon',page=0){
 if(pending||mode!=='owner')return;
 const panel=$('account-hall-panel'),request=++hallRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取殿堂…'));
 const v=await api.newsRanking({kind,page});
 if(request!==hallRequest||mode!=='owner')return;
 if(v.kind!=='ok'||v.revision!==revision||v.ownerInfo.shopId!==ownerId){panel.replaceChildren(element('p','殿堂未能確認，請重新讀取。'));requestAccountRecovery();return;}
 const a=v.ranking,img=(path,alt,width,height)=>{const el=element('img');el.src=path;el.alt=alt;if(width){el.width=width;el.height=height;}return el;};
 panel.replaceChildren(pageTabs([['udon','烏龍麵',()=>void showNoodleHall('udon')],['soba','蕎麥麵',()=>void showNoodleHall('soba')]],kind),element('h4','●'+a.title));
 if(!a.rows.length)panel.append(element('p','還沒有店鋪命名。'));
 else tableRows(panel,['店長','店鋪','評語'],a.rows.map(r=>{
  const shop=element('div'),noodle=element('span',r.noodle);noodle.className='account-hall-noodle';
  shop.append(img(streetArt('item-type'+(kind==='udon'?4:5)+'.png'),'',16,16),noodle,element('br'));
  if(r.specialtyTypeId)shop.append(img(streetArt('item-typesign'+r.specialtyTypeId+'.png'),r.specialtyTypeName));
  shop.append(element('strong',r.shopName));
  return [img('/assets/image/kao/kao'+r.icon+'.png',r.ownerName,48,48),shop,r.comment];
 }));
 if(a.pageNumbers.length){const nav=element('div');for(const n of a.pageNumbers)nav.append(n===a.page?element('span','['+(n+1)+']'):actionButton(String(n+1),()=>void showNoodleHall(kind,n)));panel.append(nav);}
 paint();
}
// custom/dock.cgi of a street that sails: fleets are made of the ships in stock.
async function readSea(page,call,guest=false){
 const panel=$('account-'+(guest?'guest-':'')+page+'-panel'),request=++seaRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取'+accountPages[page][1]+'…'));
 const v=await call();
 if(request!==seaRequest||mode!==(guest?'guest':'owner'))return {panel,v:null};
 if(v.kind!=='ok'||v.revision!==revision){panel.replaceChildren(element('p',accountPages[page][1]+'未能確認，請重新讀取。'));requestAccountRecovery();return {panel,v:null};}
 return {panel,v};
}
const goodsMark=(id,text)=>{const box=element('span');box.className='account-goods-mark';const img=element('img');img.src=streetArt('item-no-'+id+'.png');img.width=32;img.height=32;img.alt='';box.append(img,element('span',text));return box;};
async function showDock(){
 if(pending||mode!=='owner')return;
 const {panel,v}=await readSea('dock',()=>api.dock());if(!v)return;
 if(!v.fleets.length){panel.replaceChildren(element('p','需要從事相關的職業才能使用碼頭。'));return;}
 const draw=slot=>{
  const f=v.fleets[slot];
  panel.replaceChildren(pageTabs(['第一艦隊','第二艦隊','第三艦隊','第四艦隊'].map((name,i)=>[i,name,()=>draw(i)]),slot),element('h4','●碼頭'),goodsMark(f.itemId,f.name+(f.atSea?'（出航中）':'')));
  const ships=element('span');if(f.ships.length)for(const s of f.ships)ships.append(goodsMark(s.itemId,s.name),' ');else ships.append('無');
  tableRows(panel,[],[['組織',ships],...v.seas.map((sea,i)=>[sea+'海域適性',f.ability[i]+' %']),['派遣條件','麵包 '+f.bread+'份、蘭姆酒 '+f.rum+'桶、水手 '+f.seamen+'人']],true);
  panel.append(element('hr'),element('h4','●組織艦隊'));
  if(f.atSea){panel.append(element('p','無法修改出航中的船隊編制。'));return;}
  if(!f.choices.length){panel.append(element('p','由於沒有船，因此無法組織艦隊。'));return;}
  const form=element('form'),picks=f.choices.map(c=>{const s=element('select');s.setAttribute('aria-label',c.name);for(let n=0;n<=c.maximum;n++){const o=element('option',String(n));o.value=String(n);s.append(o);}
   s.value=String(f.ships.filter(x=>x.itemId===c.itemId).length);return [c,s];});
  tableRows(form,['船','艘數'],picks.map(([c,s])=>[goodsMark(c.itemId,c.name),s]));
  const send=element('button','組織艦隊');send.type='submit';form.append(element('p','最多可以選擇 5個。如果沒有選擇的話，船隊將會被解散。'),send);
  form.addEventListener('submit',event=>{
   event.preventDefault();if(pending||mode!=='owner'||v.revision!==revision)return;
   const chosen=Array(7).fill(0);for(const [c,s] of picks)chosen[c.ship]=Number(s.value);
   if(chosen.reduce((a,b)=>a+b,0)>5){notice('最多可以選擇 5個。');return;}
   void exclusive(()=>mutate(()=>api.changeDock({expectedRevision:revision,command:{slot,picks:chosen}}),'碼頭'));
  });
  panel.append(form);
 };
 draw(0);
}
// Sea street custom/tradehouse.cgi: what is known of each sea.
async function showTradeHouse(){
 if(pending||mode==='unknown')return;
 const guest=mode==='guest';if(approvedScene&&guest&&guestPage!=='tradehouse')selectGuestPage('tradehouse');
 const {panel,v}=await readSea('tradehouse',()=>api.tradeHouse({guest}),guest);if(!v)return;
 const draw=n=>{
  const s=v.seas[n];
  panel.replaceChildren(pageTabs(v.seas.map((x,i)=>[i,x.name,()=>draw(i)]),n),element('h4','●商館'));
  tableRows(panel,[],[[s.name,'未開拓的區域：'+s.unknown+' %'],['海盜出現率',s.pirates+' %'],['海軍偵察率',s.navy+' %']],true);
  if(!s.towns.length){panel.append(element('p','這個海域還沒有貿易城市。'));return;}
  const scroll=element('div');scroll.className='account-sea-towns';
  tableRows(scroll,['城市名稱','發現者','產品','收購價','出口量','航路'],s.towns.map(t=>{
   const goods=element('div'),price=element('div'),amount=element('div'),bar=element('meter');
   goods.append(goodsMark(t.itemId,t.itemName),element('br'),element('small','(定價 '+moneyText(t.listPrice)+')'));price.append(moneyText(t.price),element('br'),element('small','(定價的'+t.pricePercent+'%)'));
   bar.min=0;bar.max=100;bar.value=t.amountPercent;bar.setAttribute('aria-label','出口量 '+t.amountPercent+'%');amount.append(bar,' '+t.amount);
   return [t.name,t.finder??'無',goods,price,amount,'('+t.fleets+'個)'];
  }));panel.append(scroll);
 };
 draw(0);
}
const lordSay={'この街はオレの物だ。ぐわっはっは！':'這個城鎮是俺的啦。哇哈哈哈！'};
function lordFace(parent,l,title){
 parent.append(speaker('kao'+(l.kind==='npc'?'bal':l.icon),title,l.name+l.dignity+(l.shopname?'（'+l.shopname+'）':''),'>> '+(lordSay[l.comment]??l.comment)));
}
async function showLord(){
 if(pending||mode==='unknown')return;
 if(approvedScene&&mode==='guest'&&guestPage!=='lord')selectGuestPage('lord');
 const guest=mode==='guest',panel=$(guest?'account-guest-lord-panel':'account-owner-lord-panel'),request=++lordRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取領主情報…'));
 const v=await api.lord({guest});if(request!==lordRequest||mode!==(guest?'guest':'owner'))return;
 if(v.kind!=='ok'||v.revision!==revision){panel.replaceChildren(element('p','領主情報未能確認，請重新讀取。'));requestAccountRecovery();return;}
 panel.replaceChildren(element('h3','●領主情報'));
 const f=v.fiscal,m=v.military;
 lordFace(panel,v.leader,'領主');
 // Frozen locale zh_TW and the reviewed source bar widths.
 const bar=(b,color,label=b.label)=>{const span=element('span');for(const [asset,width] of [[color,b.filled],['t',b.empty]]){if(width){const img=element('img');img.src='/assets/image/'+asset+'.gif';img.width=width;img.height=12;img.alt='';span.append(img);}}span.append(element('span',' '+label));return span;};
 panel.append(element('h3','●內政狀態'));
 tableRows(panel,[],[['人口',String(f.people)+'人 '+f.trend.replace('発','發'),'方針',f.purpose==='人民解放'?'無為而治':f.purpose],['街道資金',f.money,'稅率',bar(f.taxBar,'r')],['上期稅收',f.income,'上期支出',f.expense],['開墾',bar(f.develop,'b'),'開墾經費',f.developmentBudget],['治安',bar(f.safety,'b'),'治安經費',f.safetyBudget]],true);
 for(const [name,shops] of [['免稅店',f.freeShops],['倍稅店',f.doubleShops]]){const tr=element('tr'),th=element('th',name),td=element('td',shops.join('， '));th.scope='row';td.colSpan=3;tr.append(th,td);panel.querySelector('table').append(tr);}
 panel.append(element('h3','●軍事狀態'));
 tableRows(panel,[],[['護衛軍',bar(m.guard,'b'),'兵力維護費',m.upkeep],m.rebellion?['反叛軍',bar(m.rebel,'r'),'狀態',element('strong','叛亂')]:['反叛軍','不明','狀態','平均']],true);
 if(m.rebellion)lordFace(panel,m.rebelLeader,'叛軍首領');
 if(v.officeAvailable)panel.append(actionButton('執行政務',()=>void showLordOffice()));
 paint();
}
// lord-f.cgi: the lord's own room. Every form is one command of lord-s.cgi.
async function showLordOffice(){
 if(pending||mode!=='owner')return;
 const panel=$('account-owner-lord-panel'),request=++lordRequest;
 panel.replaceChildren(element('p','讀取政務室…'));
 const v=await api.lordOffice();if(request!==lordRequest||mode!=='owner')return;
 if(v.kind!=='ok'||v.revision!==revision||v.shopId!==ownerId){panel.replaceChildren(element('p','政務室未能確認，請重新讀取。'));requestAccountRecovery();return;}
 panel.replaceChildren(element('h3','●政務室'),speaker('kaominister','大臣','這不是領主大人嘛。您有什麼事情嗎？','太努力了吧，可以的話請把政務什麼的事情都交給大臣我來處理就好了。唔。'),element('hr'));
 const send=command=>{if(!pending&&mode==='owner'&&v.revision===revision)void exclusive(()=>mutate(()=>api.govern({expectedRevision:revision,command}),'施政'));};
 const form=(parts,button,read)=>{
  const f=element('form'),b=element('button',button);f.className='inline-form';b.type='submit';b.disabled=!v.submissionAvailable;f.append(...parts,b);
  f.addEventListener('submit',event=>{event.preventDefault();const command=read();if(command)send(command);});panel.append(f);return f;
 };
 const number=(value,size)=>{const x=element('input');x.type='text';x.inputMode='numeric';x.size=size;x.value=value;return x;};
 const named=(text,control,after='')=>{const l=element('label',text+' ');l.append(control,element('span',after));return l;};
 const pick=rows=>{const x=element('select');for(const [value,text] of rows){const o=element('option',text);o.value=String(value);x.append(o);}return x;};
 panel.append(element('h3','●內政設定'));
 tableRows(panel,[],[['街道資金',moneyText(v.money),'預期稅收',moneyText(v.taxForecast)]],true);
 const rate=number(String(v.taxRate),5),devem=number(String(v.devem),10),safem=number(String(v.safem),10);
 form([named('稅率',rate,' %（標準 20%）'),named('開墾經費',devem,'（標準 ￥5,000,000）'),named('治安經費',safem,'（標準 ￥5,000,000）')],'根據上述內容進行',()=>{
  const [taxrate,d,s]=[rate,devem,safem].map(x=>x.value.trim());
  if(![taxrate,d,s].every(x=>/^[0-9]{1,15}$/.test(x))){notice('只能使用半形數字。');return null;}
  return {kind:'lord-inside',taxrate:String(Number(taxrate)),devem:String(Number(d)),safem:String(Number(s))};
 });
 const shops=v.targetShops.map(s=>[s.shopId,s.shopName+(s.taxMode===1?'（免稅）':s.taxMode===2?'（倍稅）':'')]);
 panel.append(element('hr'),element('h3','●獎懲'));
 const taxed=pick(shops),mode2=pick([['normal','正常'],['free','免除'],['double','２倍']]);
 form([named('個人稅率：',taxed),named('的稅率',mode2)],'設定',()=>({kind:'lord-tax-side',targetShopId:Number(taxed.value),mode:mode2.value}));
 form([element('span','重置稅率：全部店鋪的稅率回到正常的水準 ')],'重置',()=>({kind:'lord-tax-reset'}));
 if(v.canExpose){const target=pick(shops);form([named('鎮壓店鋪：以軍隊',target,'（費用 ￥1,000,000）')],'進行鎮壓',()=>({kind:'lord-expose',targetShopId:Number(target.value)}));}
 else panel.append(element('p','鎮壓店鋪：'+{rebellion:'叛亂期間無法執行',army:'沒有足夠的士兵進行鎮壓',funds:'費用不足'}[v.exposeReason]));
 panel.append(element('hr'),element('h3','●軍事設定'));
 tableRows(panel,[],[['目前兵力',v.army+'人（正規軍 '+v.regularArmy+'人，義勇軍 '+v.volunteerArmy+'人）'],['兵力維護費',moneyText(v.upkeep)+'（每個正規軍 '+moneyText(v.unitUpkeep)+'）']],true);
 const soldiers=(title,kind,button,open,options,cost)=>{
  if(!open)return;
  const most=options.at(-1)?.count,choice=pick([[0,''],...options.map((o,i)=>[o.count,o.count+(i===options.length-1&&o.count===most&&!/^\d+$/.test(o.label)?'（最多）':'')])]),count=number('',7);
  form([named(title+'：將士兵',choice),named('人、或者是',count,' 人'),element('span','（@'+moneyText(cost)+'）')],button,()=>{
   const cnt2=count.value.trim()===''?0:positive(count.value);
   if(cnt2===null||!cnt2&&!Number(choice.value)){notice('請用正整數填寫人數。');return null;}
   return {kind,cnt1:Number(choice.value),cnt2};
  });
 };
 soldiers('兵力増強','lord-outside','提高',v.canHire,v.hireOptions,'1,200');soldiers('兵力削減','lord-outdel','解雇',v.canFire,v.fireOptions,'0');
 panel.append(actionButton('回到領主情報',()=>void showLord()));paint();
}
// town.cgi and inc-town.cgi: the places lead to the facilities that are open.
const sceneryLabels=['競技場','','委託所','市場','','商會','','傭兵所','圖書館','留言板'];
const sceneryTargets={2:['account-requests-open',null],3:['account-market','account-public-market-open'],7:['account-army-open',null],8:['account-library-open','account-library-open'],
 lord:['account-owner-lord-open','account-guest-lord-open'],shops:['account-street-lists-open','account-guest-street-lists-open']};
const scenerySizes={house2:[128,80],housez:[128,80],consul:[240,80],tree:[128,80],house:[112,80],mapshop:[96,80],mapsign:[16,64],mapboard:[32,32],'c-a':[24,32],'c-b':[24,32],church:[96,192]};
// Pictures, empty widths and crossroads shared by both maps of the street.
function streetMap(stage,people,prefix){
 // Same empty widths around the people as CharaDefine.
 const gaps={'c-a':{'0e1':[0,96],'4e2':[16,0],'7b2':[96,16],'4c2':[48,0],'6c1':[0,16]},'c-b':{'3a1':[0,32],'3a2':[0,16],'0d2':[0,128],'1c1':[64,32]}}[prefix];
 const picture=(asset,label)=>{const img=element('img'),[width,height]=Object.entries(scenerySizes).find(([k])=>asset.startsWith(k))[1];img.className='source-map-image';img.src='/assets/image/map/'+asset;img.width=width;img.height=height;img.alt=img.title=label;return img;};
 const gap=width=>{const s=element('span');s.className='source-map-spacer';s.style.width=width+'px';s.setAttribute('aria-hidden','true');return s;};
 const table=element('table'),body=element('tbody'),row=()=>{const tr=element('tr');body.append(tr);return tr;};table.className='source-map-scene';table.append(body);
 const cell=(tr,span=1)=>{const td=element('td');td.colSpan=span;tr.append(td);return td;};
 const road=(tr,part,slot,span=1,align='center')=>{
  const td=cell(tr,span);td.className='source-map-road';td.style.textAlign=align;td.style.backgroundImage='url("/assets/image/map/maproad'+stage+part+'.png")';
  for(const b of people.filter(b=>b.slot===slot)){const [before,after]=gaps[slot+b.character]??[0,0];if(before)td.append(gap(before));td.append(picture(prefix+b.character+'.png',b.message));if(after)td.append(gap(after));}
 };
 const across=(left,right)=>{const tr=row();road(tr,'a',left,2,'right');road(tr,'c',-1);road(tr,'a',right,2,'left');};
 const scroll=element('div');scroll.className='source-map-scroll';scroll.append(table);
 return {scroll,row,cell,picture,gap,road,across};
}
async function showScenery(){
 if(pending||mode==='unknown')return;
 if(approvedScene&&mode==='guest'&&guestPage!=='scenery')selectGuestPage('scenery');
 const guest=mode==='guest',panel=$(guest?'account-guest-scenery-panel':'account-owner-scenery-panel'),request=++sceneryRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取風景…'));
 const v=await api.scenery({guest});if(request!==sceneryRequest||mode!==(guest?'guest':'owner'))return;
 if(v.kind!=='ok'||v.revision!==revision){panel.replaceChildren(element('p','風景未能確認，請重新讀取。'));requestAccountRecovery();return;}
 const {scroll,row,cell,picture,gap,road,across}=streetMap(v.road,v.bubbles,'c-a');
 const place=(tr,key,label,assets,span=1,lead=0)=>{
  const tile=element(label?'button':'span'),target=sceneryTargets[key]?.[guest?1:0];tile.className='source-map-tile';
  if(label){tile.type='button';tile.setAttribute('aria-label',label);tile.disabled=!target||!$(target)||$(target).disabled===true;if(tile.disabled)tile.title=label+'（尚未開放）';else tile.addEventListener('click',()=>void openAccountTarget(target));}
  if(lead)tile.append(gap(lead));for(const a of assets)tile.append(picture(a,label));
  if(key===9){const s=element('span','--/--');s.className='source-map-board-time';tile.append(s);}
  cell(tr,span).append(tile);
 };
 const four=(first,slot)=>{const tr=row();for(let i=first;i<first+4;i++){place(tr,i,sceneryLabels[i],v.places[i],1,[2,3,8].includes(i)?16:0);if(i===first+1)road(tr,'b',slot);}};
 const top=row();place(top,0,sceneryLabels[0],v.places[0]);place(top,'lord','領主邸',[v.palace],3);place(top,1,'',v.places[1]);
 across(0,1);four(2,2);across(3,4);four(6,5);across(6,7);
 const last=row();place(last,'shops','商店街',['mapshop.png','mapshop.png'],2);const active=cell(last,3);active.append(element('strong','現在活動中的店舖'),element('div',v.activeShops.length?v.activeShops.join('， '):'無'));
 panel.replaceChildren(scroll);
 if(v.bubbles.length)panel.append(...v.bubbles.map(b=>element('p','「'+b.message+'」')));
}
// F120: original mercenary facility; soldiers can be hired and dismissed.
async function showArmy(){
 if(pending||mode!=='owner')return;
 const panel=$('account-army-panel');if(!panel)return;
 const request=++armyRequest,expectedRevision=revision,expectedOwner=ownerId;
 panel.hidden=false;panel.replaceChildren(element('p','讀取傭兵所…'));
 const v=await api.army();
 if(request!==armyRequest||mode!=='owner'||revision!==expectedRevision||ownerId!==expectedOwner)return;
 panel.replaceChildren(element('h3','●傭兵所'));
 if(v.kind!=='ok'||v.revision!==revision||v.shopId!==ownerId){
  panel.append(element('p','傭兵所狀態未能確認，請重新讀取。'));requestAccountRecovery();return;
 }
 const guide=speaker('kaoarmy','嚮導','矮人士兵聚集在這裡尋找雇主。','由雇主召集他們發動叛亂或保護領主。');
 panel.append(guide,element('hr'),element('h3','●'+v.shopName+'的雇用狀態'));
 tableRows(panel,[],[['爵位',(v.dignityName||'')+'（經驗值 '+v.dignity+'pt）'],['雇用最大值',v.maximum+'人'],['雇用費','@'+moneyText(v.unitPrice)],['雇用數',v.count+'人'],['狀態',v.riot?element('strong','叛亂'):'待機']],true);
 const time='所需時間不足';
 const act=(title,verb,kind,reason,options,most,minutes)=>{
  panel.append(element('hr'),element('h3','●'+title));
  if(reason){panel.append(element('p',reason));return;}
  if(!v.submissionAvailable){panel.append(element('p','目前無法'+verb+'士兵，請稍後再試。'));return;}
  const f=element('form'),pick=element('select'),count=element('input'),l=element('label','將士兵 '),m=element('label','人、或者是 '),b=element('button',verb);
  f.className='inline-form';count.type='text';count.inputMode='numeric';count.size=7;b.type='submit';
  for(const n of options){const o=element('option',n===most?n+'（最多）':String(n));o.value=String(n);pick.append(o);}
  l.append(pick);m.append(count);f.append(l,m,element('span','人'),b,element('span','（消費時間：'+minutes+' 分）'));
  f.addEventListener('submit',event=>{
   event.preventDefault();
   if(pending||mode!=='owner'||v.revision!==revision)return;
   const requestedCount=count.value.trim()===''?Number(pick.value):positive(count.value);
   if(requestedCount===null){notice('請用正整數填寫人數。');return;}
   void exclusive(()=>mutate(()=>api.changeArmy({expectedRevision:revision,command:{kind,requestedCount}}),'傭兵所'));
  });
  panel.append(f);
 };
 act('雇用士兵','雇用','hire-army',{'dignity-capacity':'你需要提高你的爵位才能僱傭士兵',funds:'資金不足',time}[v.hireReason],v.hireOptions,v.hireMaximum,40);
 if(v.count>0)act('解雇士兵','解雇','fire-army',{time}[v.fireReason],v.fireOptions,v.fireMaximum,10);
 if(!v.conflict)return;
 // rebelon, rside and lside: the page shows a side only to an owner with soldiers.
 const side=(title,state,kind,button,text,minutes,confirm)=>{
  panel.append(element('hr'),element('h3','●'+title));
  if(state!=='ready'){panel.append(element('p',state==='soldiers'?'沒有足夠的士兵進行叛亂。（需要 2,500 人）':time));return;}
  const f=element('form'),b=element('button',button),word=element('input');f.className='inline-form';b.type='submit';b.disabled=!v.submissionAvailable;word.type='text';word.size=10;word.autocomplete='off';
  if(confirm){const l=element('label','請輸入 rebel ');l.append(word);f.append(l);}
  f.append(element('span',text),b,element('span','（消費時間：'+minutes+' 分）'));
  f.addEventListener('submit',event=>{
   event.preventDefault();if(pending||mode!=='owner'||v.revision!==revision)return;
   if(confirm&&word.value!=='rebel'){notice(confirm);return;}
   void exclusive(()=>mutate(()=>api.changeConflict({expectedRevision:revision,command:confirm?{kind,confirmation:'rebel'}:{kind}}),title));
  });
  panel.append(f);
 };
 if(v.conflict.start!==null)side('武裝起義',v.conflict.start,'start-rebellion','開始','叛亂 ',30,'請輸入 rebel 開始進行叛亂。');
 if(v.conflict.side!==null){
  side('幫助叛亂',v.conflict.side,'join-rebellion','響應號召','參與叛亂 ',20,'請輸入 rebel 以響應叛亂號召。');
  side('護衛合作',v.conflict.side,'dispatch-guard','派遣','士兵作為領主的護衛軍 ',20,null);
 }
}
// req.cgi, req-l.cgi and req-f.cgi: the list, one confirmation and the form.
const remainingText=s=>s<3600?Math.floor(s/60)+' 分':Math.floor(s/3600)+' 小時 '+Math.floor(s%3600/60)+' 分';
const requestSide=x=>x.kind==='money'?moneyText(x.count):x.name+' '+x.amountLabel;
function submitRequest(shown,command){
 if(pending||mode!=='owner'||shown!==revision)return;
 void exclusive(()=>mutate(()=>api.submitRequest({expectedRevision:revision,command}),'委託'));
}
// The attendant of a facility: portrait, name and one or more lines.
function speaker(kao,name,...lines){
 const box=element('div'),img=element('img'),words=element('div');box.className='account-speaker';
 img.src='/assets/image/kao/'+kao+'.png';img.width=48;img.height=48;img.alt=name;
 words.append(element('strong',name+'：'));lines.forEach((line,i)=>{if(i)words.append(element('br'));words.append(element('span',line));});
 box.append(img,words);return box;
}
const actionButton=(text,run)=>{const b=element('button',text);b.type='button';b.addEventListener('click',run);return b;};
async function openRequests(form,paintBoard){
 if(pending||mode!=='owner')return;
 const panel=$('account-requests-panel'),request=++boardRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取委託…'));
 const v=await api.requestBoard({form});
 if(request!==boardRequest||mode!=='owner')return;
 panel.replaceChildren();
 if(v.kind!=='ok'||v.revision!==revision){panel.append(element('p','委託所狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 paintBoard(panel,v);
}
const showRequests=()=>openRequests(false,(panel,v)=>{
 panel.append(speaker('kaoreq','委託所櫃台',v.rows.length?'收到了很多委託。':'目前沒有任何委託。想提出委託嗎？'));
 if(v.rows.length)tableRows(panel,['委託物品','報酬物品','委託人','狀態','期限',''],v.rows.map(r=>[requestSide(r.requested),requestSide(r.reward),r.ownerName==='なし'?'無':r.ownerName,r.fulfilled?'完成':'等待中','剩 '+remainingText(r.remainingSeconds),
  r.action===null?'':actionButton({plus:'完成委託',end:'取消委託',thank:'領取'}[r.action],()=>r.action==='thank'?submitRequest(v.revision,{kind:'thank',no:r.no}):confirmRequest(panel,v.revision,r))]));
 panel.append(v.canPost?actionButton('製作新的委託書',()=>void showRequestForm()):element('p','您一次只能提出 1 個委託。完成後請來領取；超過期限沒有領取，委託與報酬都會消失。'));
});
function confirmRequest(panel,shown,r){
 panel.replaceChildren(speaker('kaoreq','委託所櫃台',r.owned?'這個委託尚未完成，您要撤回嗎？':'您想完成這個委託嗎？'));
 tableRows(panel,[r.owned?'委託物品':'交出',r.owned?'退回':'收下','委託人','期限'],[[requestSide(r.requested),requestSide(r.reward),r.ownerName==='なし'?'無':r.ownerName,'剩 '+remainingText(r.remainingSeconds)]]);
 panel.append(actionButton(r.owned?'取消委託':'完成委託',()=>submitRequest(shown,{kind:r.action,no:r.no})),actionButton('回到委託列表',()=>void showRequests()));
}
const showRequestForm=()=>openRequests(true,(panel,v)=>{
 panel.append(speaker('kaoreq','委託所櫃台','想提出新的委託書嗎？敬請閱讀以下注意事項。','・您一次只能提出 1 個委託。','・委託完成後請來領取，48 小時以內沒有領取的委託會被刪除。','・販賣與購買會向委託人收取總價 '+v.taxRate+'% 的稅。'));
 const draw=(title,rows,build)=>{
  // Each kind is one sentence; a null name is a plain word of it.
  const f=element('form'),inputs={};f.className='inline-form account-request-form';f.append(element('h4','●'+title+'：'));
  for(const [name,text,options] of rows){
   if(!name){f.append(element('span',text));continue;}
   const i=element(options&&options!=='check'?'select':'input');i.setAttribute('aria-label',text);inputs[name]=i;
   if(options==='check'){const l=element('label');i.type='checkbox';l.append(i,text);f.append(l);continue;}
   if(options)for(const o of options){const e=element('option',o.label);e.value=String(o.value);i.append(e);}else{i.type='text';i.inputMode='numeric';i.size=7;i.required=true;}
   f.append(i);
  }
  const b=element('button','進行委託');b.type='submit';f.append(b);
  f.addEventListener('submit',event=>{
   event.preventDefault();
   const pick=n=>inputs[n]?.type==='checkbox'?inputs[n].checked:positive(inputs[n]?.value??'');
   const command=build(pick);
   if(Object.values(command).some(x=>x===null)){notice('請用正整數填寫數量與價格。');return;}
   if(command.itemno===command.prn){notice('委託物品和報酬物品不能相同。');return;}
   submitRequest(v.revision,{kind:'new',...command});
  });
  panel.append(f);
 };
 if(v.offered.length){
  draw('交換類型',[[null,'委託物品'],['prn','委託物品',v.wanted],[null,'以數量'],['pr','委託數量'],[null,'帶來的話，回禮'],['it','回禮物品',v.offered],[null,'以數量'],['num','回禮數量'],[null,'給予。']],p=>({itemno:p('it'),num:p('num'),prn:p('prn'),pr:p('pr'),unit:false}));
  draw('販賣類型',[[null,'販賣物品'],['it','販賣物品',v.offered],[null,'以數量'],['num','數量'],[null,'進行販售，價格'],['pr','價格'],[null,'円'],['unit','指定單價','check']],p=>({itemno:p('it'),num:p('num'),prn:-1,pr:p('pr'),unit:p('unit')}));
 }else panel.append(element('p','您沒有可以販賣或交換的商品，只能提出購買委託。'));
 draw('購買類型',[[null,'委託物品'],['prn','委託物品',v.wanted],[null,'以數量'],['pr','數量'],[null,'帶來的話，價格'],['num','價格'],[null,'円'],['unit','指定單價','check']],p=>({itemno:-1,num:p('num'),prn:p('prn'),pr:p('pr'),unit:p('unit')}));
 panel.append(actionButton('回到委託列表',()=>void showRequests()));
});
// hometown.cgi and bride.cgi share one read: the map, the couples, the own store.
const homeTalk={a1:'哇－ 哇－',a2:'哇－ 哇－',d1:'我必須快點蓋好我的家啊・・・',d2:'終於可以結婚了呢',c1:'等等啊～',c2:'鏘鏘',b1:'小偷...等一下！',b2:'這條街的戒備很鬆，真幸運♪'};
function churchHall(panel,couples){
 const talk=element('div');talk.className='account-church-hall';const words=speaker('kaofather','神父','你了解婚姻嗎？','當你結婚並建造房舍時，你可以把持有物品放在那裡。','在房屋蓋好之前，你可以使用這個教堂的儲藏區。','但真正重要的是兩人之間的強烈羈絆。');
 const church=element('img');church.src='/assets/image/map/church.png';church.width=96;church.height=192;church.style.width='96px';church.style.height='192px';church.alt='教堂';talk.append(church,words);panel.append(talk);
 tableRows(panel,['點數','狀態','詳細','天數','保管品'],couples.map(c=>['No.'+c.rank+'　'+c.point.toLocaleString('zh-TW'),['求婚','共用倉庫','','獨立住宅'][c.status]+(c.owned?'（自己）':''),c.status?c.couple.join(' ＆ '):c.couple[0]+' 對 '+c.couple[1],c.age,(c.fund||'—')+(c.items.some(Boolean)?'、商品 '+c.items.filter(Boolean).length+' 種':'')]));
}
async function showGuestChurch(){
 if(pending||mode!=='guest')return;
 if(approvedScene&&guestPage!=='church')selectGuestPage('church');
 const panel=$('account-guest-church-panel'),request=++houseRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取教堂…'));
 const v=await api.church();
 if(request!==houseRequest||mode!=='guest')return;
 panel.replaceChildren();
 if(v.kind!=='ok'||v.revision!==revision){panel.append(element('p','教堂狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 churchHall(panel,v.couples);if(!v.couples.length)panel.append(element('p','目前沒有任何伴侶。'));
}
async function showHouses(page){
 if(pending||mode!=='owner')return;
 const panel=$('account-'+page+'-panel'),request=++houseRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取'+accountPages[page][1]+'…'));
 const v=await api.house();
 if(request!==houseRequest||mode!=='owner')return;
 panel.replaceChildren();
 if(v.kind!=='ok'||v.revision!==revision||v.shopId!==ownerId){panel.append(element('p',accountPages[page][1]+'狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 const submit=command=>{if(pending||mode!=='owner'||v.revision!==revision)return;void exclusive(()=>mutate(()=>api.submitHouse({expectedRevision:revision,command}),'教堂'));};
 const own=v.own,area=element('div');
 // One question in the priest's words before a step that cannot be taken back.
 const ask=(lines,label,command)=>{area.replaceChildren(...lines.map(l=>element('p',l)),actionButton(label,()=>submit(command)),actionButton('返回',()=>area.replaceChildren()));area.scrollIntoView({block:'nearest'});};
 if(page==='homes'){
  const {scroll,row,cell,picture,gap,road,across}=streetMap(v.town.road,v.town.people.map(p=>({slot:p.slot,character:p.id,message:homeTalk[p.id]})),'c-b');
  const tile=(tr,t)=>{
   const lot=t.asset==='map/housez.png',mine=own?.role==='married'&&t.code===own.place&&t.code>100,build=lot&&own?.role==='married'&&own.mode===1;
   const label=t.code===0?'':t.code===100?'教堂':t.label,b=element(label?'button':'span');b.className='source-map-tile';
   if(label){b.type='button';b.setAttribute('aria-label',label);b.disabled=!(t.code===100||mine||build);
    b.addEventListener('click',()=>t.code===100?void openAccountTarget('account-church-open'):mine?store.scrollIntoView({block:'start'}):ask(['神父：想蓋房屋嗎？請注意以下內容。','・需要資金共 ￥1500 萬。會從共用倉庫裡面支付。','・房子蓋好後就不能換地點。'],'建築',{kind:'con',no:own.no,place:t.code}));}
   if(t.code===100)b.append(gap(16));b.append(picture(t.asset.slice(4),label));cell(tr).append(b);
  };
  const four=(first,slot)=>{const tr=row();for(let i=first;i<first+4;i++){tile(tr,v.town.tiles[i]);if(i===first+1)road(tr,'b',slot);}};
  four(0,-1);for(let n=0;n<3;n++){across(n*3,n*3+1);four(n*4+4,n*3+2);}
  panel.append(scroll);
 }else{
  churchHall(panel,v.couples);
 }
 const store=element('div');panel.append(area,store);
 if(!own){
  if(page!=='church')return;
  if(!v.partners.length){store.append(element('p','這條街目前沒有其他店主。'));return;}
  store.append(element('h4','求婚'),...['想擁有一個家庭嗎？請仔細閱讀以下內容。','・雙方各需要 ￥500 萬 的結婚資金。','・謹選你的婚姻伴侶。思考是否可以與那個人相互扶持。','・請提前告知。突然被求婚，對方也會覺得困擾。','・求婚的人成為丈夫，接受求婚的人成為妻子。'].map(s=>element('p',s)));
  const f=element('form'),s=element('select'),b=element('button','我發誓');f.className='inline-form';s.setAttribute('aria-label','求婚對象');for(const o of v.partners){const e=element('option',o.label);e.value=String(o.value);s.append(e);}b.type='submit';f.append(s,b);
  f.addEventListener('submit',event=>{event.preventDefault();submit({kind:'new',targetId:Number(s.value)});});store.append(f);return;
 }
 if(own.role==='asked'){store.append(element('h4','接受求婚'),element('p','您要接受求婚嗎？結婚資金需要準備 ￥500 萬。求婚的人成為丈夫，接受求婚的人成為妻子。'),actionButton('我發誓',()=>submit({kind:'agree',no:own.no})),actionButton('很抱歉',()=>submit({kind:'dis',no:own.no})));return;}
 if(own.role==='proposer'){store.append(element('h4','取消求婚'),element('p','您要取消求婚嗎？雖然有點尷尬，但也無可奈何。'),actionButton('取消求婚',()=>submit({kind:'end',no:own.no})));return;}
 store.append(element('h4',own.mode===1?'教堂的共用倉庫':'住宅'));
 tableRows(store,['物品','數量／最大'],[['資金',moneyText(own.money)+'／'+moneyText(own.moneyLimit)],...own.slots.map(s=>s.itemId?[s.name,s.count.toLocaleString('zh-TW')+s.scale+'／'+s.limit.toLocaleString('zh-TW')+s.scale]:['（空）','—'])]);
 const move=(kind,title,options)=>{
  const f=element('form'),s=element('select'),n=element('input'),b=element('button',title);f.className='inline-form';s.setAttribute('aria-label',title+'的物品');n.type='text';n.inputMode='numeric';n.size=9;n.setAttribute('aria-label',title+'數量');n.placeholder='空白為最大';b.type='submit';
  for(const o of options){const e=element('option',o.label);e.value=String(o.value);s.append(e);}f.append(s,n,b);
  f.addEventListener('submit',event=>{event.preventDefault();const count=n.value.trim()===''?0:positive(n.value);if(count===null){notice('請填寫正整數，或留白以使用最大數量。');return;}submit({kind,no:own.no,item:Number(s.value),count});});store.append(f);
 };
 move('plus','存放',own.offers);move('minus','取出',own.stored);
 if(own.mode===1)store.append(element('p','共用倉庫有 ￥1500 萬 時，可以到住宅區選擇空地興建房舍。'));
 else if(own.mode<7){const cost=own.mode*10000000;store.append(own.money>cost?actionButton('進行擴建（'+moneyText(cost)+'）',()=>submit({kind:'more',no:own.no})):element('p','擴建需要共用資金超過 '+moneyText(cost)+'。'));}
 store.append(actionButton('離婚',()=>ask(['神父：真的要離婚嗎？','物品全部會被刪除。'],'確定離婚',{kind:'divorce',no:own.no})));
}
// inc-dwarf.cgi and inc-dwarf-form.cgi: received and sent parcels, one form.
async function showDwarf(sending=false){
 if(pending||mode!=='owner')return;
 const panel=$('account-dwarf-panel'),request=++dwarfRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取宅急便…'));
 const v=await api.dwarf();
 if(request!==dwarfRequest||mode!=='owner')return;
 panel.replaceChildren();
 if(v.kind!=='ok'||v.revision!==revision||v.shopId!==ownerId){panel.append(element('p','宅急便狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 const submit=command=>{if(pending||mode!=='owner'||v.revision!==revision)return;void exclusive(()=>mutate(()=>api.submitDwarf({expectedRevision:revision,command}),'宅急便'));};
 const waiting=v.incoming.filter(r=>r.mode===1).length;
 panel.append(pageTabs([['list','宅急便列表',()=>void showDwarf()],['send','寄出宅急便',()=>void showDwarf(true)]],sending?'send':'list'));
 panel.append(speaker('kaodwarf','住在這的矮人',...(sending&&v.remaining?['還可以透過宅急便再發送 '+v.remaining+' 個包裹。','不要對收件人沒禮貌。']:waiting?['有 '+waiting+' 件宅急便送到了。','請決定接收還是拒絕接收。']:['矮人宅急便是一個歷史悠久的組織。','如果交給咱，可以隨時把貨物送到。'])));
 const list=(title,rows,peer,states,actions)=>{
  if(!rows.length)return;
  panel.append(element('h4',title));
  tableRows(panel,['貨物','定價','金額',peer,'狀態','期限',''],rows.map(r=>{const cell=element('span');cell.append(...actions(r));return [r.itemLabel,r.reference,r.price,r.peer??'無',states[r.mode],'還有 '+r.remaining,cell];}));
 };
 if(!sending){
 list('收到的宅急便',v.incoming,'來自',{1:'新的',2:'已接收',3:'拒絕接收'},r=>r.mode!==1?[]:[actionButton('付款並領取',()=>submit({kind:'receive',numbers:[r.no]})),actionButton('拒絕接收',()=>submit({kind:'reject',numbers:[r.no]}))]);
 list('寄出的宅急便',v.outgoing,'送達對象',{1:'等待接收',2:'已接收',3:'拒絕接收'},r=>[actionButton('刪除',()=>submit({kind:'delete',numbers:[r.no]}))]);
 return;}
 if(!v.remaining){panel.append(element('p','無法透過宅急便寄送更多的包裹了。請刪除不需要的宅急便。'));return;}
 if(!v.recipients.length){panel.append(element('p','這條街目前沒有其他店鋪。'));return;}
 if(!v.items.length){panel.append(element('p','您沒有可以寄送的商品。'));return;}
 const f=element('form');
 const select=options=>{const s=element('select');for(const o of options){const e=element('option',o.label);e.value=String(o.value);s.append(e);}return s;};
 const number=()=>{const i=element('input');i.type='text';i.inputMode='numeric';i.size=9;i.required=true;return i;};
 f.className='account-form-table';
 const named=(text,input)=>{input.setAttribute('aria-label',text);return input;},line=(...parts)=>{const cell=element('span');cell.append(...parts);return cell;},check=text=>{const l=element('label'),i=element('input');i.type='checkbox';l.append(i,text);return [l,i];};
 const to=named('收件人',select(v.recipients)),item=named('商品',select(v.items)),count=named('數量',number()),price=named('金額',number()),[unitLabel,unit]=check('指定單價'),[notifyLabel,notify]=check('郵件通知');
 notify.checked=true;
 const usage=element('span');for(const text of ['可以將商品發送給對方並收取貨款。','將收取金額的 '+v.taxRate+'% 作為稅金。','超過 48 小時未接收，包裹與貨物都會消失，請記得刪除以取回貨物。'])usage.append(element('div','・'+text));
 tableRows(f,[],[['收件人',line(to,' ',notifyLabel)],['商品',line(item,' ',count,' 個')],['金額',line(price,' 円（',unitLabel,'）')],['使用法',usage]],true);
 const b=element('button','確認發送');b.type='submit';f.append(b);
 f.addEventListener('submit',event=>{
  event.preventDefault();
  const command={kind:'new',toId:Number(to.value),itemId:Number(item.value),count:positive(count.value),price:positive(price.value),unit:unit.checked,notice:notify.checked};
  if(command.count===null||command.price===null){notice('請用正整數填寫數量與金額。');return;}
  submit(command);
 });
 panel.append(f);
}
// letter.cgi: one box for all streets. Opening the inbox marks it as read, but
// the page still shows what was new, as the original did.
// slime.cgi: races and dragons of all streets. Every page is drawn from the
// same few parts; the server has already chosen the words.
const arenaTabs=[['news','商物運動'],['race','賽龍'],['race','重賞賽',1],['ranch','牧場'],['stable','龍房'],['jockey','騎師']],
 arenaLists=[['schedule','時程表'],['dragons','賽龍列表'],['parents','隱居龍列表'],['ranches','牧場列表'],['stables','小屋一覽'],['jockeys','騎師列表']],
 arenaPaged=['news','dragons','parents','ranches','stables','jockeys'],arenaFields={name:'名稱',fm:'性別',dist:'距離',emp:'訓練方針',lar:'設施',ent:'龍房',rcode:'比賽',jock:'騎師',str:'跑法',pr:'對象',check:'確認'};
const arenaRefusals={ARENA_FUNDS:'資金不足。',ARENA_NAME:'這個名稱不能使用。名稱須為 6～20 個字，而且不能包含符號或禁用字詞。',ARENA_CAPACITY:'已達上限，無法再增加。',ARENA_OWNED:'已經擁有了。',ARENA_RANCH:'必須先擁有牧場。',ARENA_EARLY:'現在還不能再擴建。',ARENA_LEVEL:'這項設施已經不能再擴建。',
 ARENA_CLOSED:'報名已經截止。',ARENA_RACING:'這頭龍正在參賽。',ARENA_PRIZE:'這場比賽只限沒有獲勝過的龍參加。',ARENA_JOCKEY:'這位騎師現在無法出賽。',ARENA_RETIRE:'還不能引退，或確認文字不正確。',ARENA_BREED:'現在無法繁殖。',ARENA_GONE:'資料已經變更，請重新開啟競技場。'};
// gd.cgi and the pages behind it: the server sends each page as plain parts.
const arenaHosts={news:['kaoslime4','主編'],race:['kaoslime2','比賽接待員'],ranch:['kaoslime1','飼龍師'],stable:['kaoslime3','馴龍師'],jockey:['kaoslime5','騎師夥伴']};
// gd-detail.cgi: points, portrait, job, title over the shop, goods over the comment.
function guildMemberCells({cells:[rank,owner,job,shopTitle,comment],member:m}){
 const img=(path,alt,width,height)=>{const i=element('img');i.src=streetArt(path);i.alt=i.title=alt;if(width){i.width=width;i.height=height;}return i;};
 const lines=text=>{const box=element('span');text.split('\n').forEach((t,i)=>{if(i)box.append(element('br'));box.append(i?t:element('strong',t));});return box;};
 const shop=element('span'),[title,name]=shopTitle.split('\n'),goods=element('span'),open=element('button',name);
 if(title)shop.append(title,element('br'));
 open.type='button';open.className='text-link';open.addEventListener('click',()=>void showStreetLists(true,{ds:m.shopId,senditem:m.shopId}));shop.append(open);
 if(m.specialty)goods.append(img('item-typesign'+m.specialty+'.png','專門店'),' ');
 for(const g of m.goods)goods.append(img('item-type'+g.typeId+'.png',sourceItemName(g.itemId)));
 goods.append(element('br'),comment);
 const work=element('span');work.append(img('job/job'+m.job+'.gif',job,...jobArt(m.job)),job);
 return [lines(rank),img('kao/kao'+m.icon+'.png',owner,48,48),work,shop,goods];
}
async function showGuild(view='list',arg='0'){
 if(pending||mode!=='owner')return;
 const panel=$('account-guild-panel'),request=++guildRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取商會…'));
 const [v]=await Promise.all([api.guild(view,arg),loadGuildEmblems()]);
 if(request!==guildRequest||mode!=='owner')return;
 panel.replaceChildren();
 if(v.kind!=='ok'||v.shopId!==ownerId){panel.append(element('p','商會狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 const go=(text,to,n='0')=>{const b=actionButton(text,()=>void showGuild(to,n));b.className='text-link';return b;};
 const line=element('div');line.className='inline-form account-tabs';for(const m of v.menu)line.append(m.view===view?element('strong','['+m.label+']'):go('['+m.label+']',m.view),' ');panel.append(line);
 panel.append(element('h4','● '+v.title));if(v.messages.length)panel.append(speaker('kaoguild','商會櫃台',...v.messages));
 if(v.facts.length)tableRows(panel,[],v.facts.map(f=>{
  if(f.label!=='商會首頁')return [f.label,f.value];
  const a=element('a',f.value);if(/^https?:\/\//.test(f.value)){a.href=f.value;a.target='_blank';a.rel='noopener noreferrer nofollow';}return [f.label,a];}),true);
 const bar=n=>{const box=element('span'),part=element('i');box.className='arena-bar guild-bar';part.style.width=n+'%';box.title=n+'%';box.append(part);return box;};
 for(const t of v.tables){
  if(t.title)panel.append(element('h4','● '+t.title));const box=element('div');box.className='arena-table';
  if(t.rows.length)tableRows(box,t.columns,t.rows.map(r=>r.member?guildMemberCells(r):r.cells.map((c,i)=>Object.hasOwn(r.bars,i)?bar(r.bars[i]):i===1&&r.link?guildNamed(c,go(c,r.link.view,r.link.arg)):c)));else box.append(element('p','目前沒有資料。'));
  panel.append(box);
 }
 for(const f of v.forms){
  const form=element('form'),inputs=[];form.append(element('h4','● '+f.title));if(!f.kind){form.append(element('p',f.hint));panel.append(form);continue;}
  for(const x of f.fields){
   if(x.name==='emblem'){
    // One picture to choose, like the shopkeeper's portrait.
    const set=element('fieldset'),chosen={value:x.value};set.className='guild-emblems';set.append(element('legend',x.label));
    for(const o of x.options){const l=element('label'),radio=element('input');radio.type='radio';radio.name='emblem';radio.value=o.value;radio.checked=o.value===x.value;radio.addEventListener('change',()=>{chosen.value=o.value;});l.title=guildFigures[Number(o.value)-1][0];l.append(radio,guildEmblem(Number(o.value)));set.append(l);}
    form.append(set);inputs.push([x,chosen]);continue;
   }
   const input=element(x.options?'select':x.max>=100?'textarea':'input'),row=element('p'),l=element('label',x.label+' ');
   if(x.options){for(const o of x.options){const c=element('option',o.label);c.value=o.value;input.append(c);}if(x.value)input.value=x.value;}
   else{if(x.max>=100){input.rows=3;input.cols=50;}else{input.type='text';input.size=Math.min(40,Math.max(6,x.max));}input.maxLength=x.max;input.value=x.value;}
   l.append(input);row.append(l);form.append(row);inputs.push([x,input]);
  }
  const b=element('button',f.submit);b.type='submit';const empty=f.fields.some(x=>x.options&&!x.options.length);
  form.append(empty?'目前沒有可選的對象。':b);if(f.hint)form.append(' ',f.hint);
  form.addEventListener('submit',event=>{
   event.preventDefault();if(pending||empty)return;
   if(f.confirm&&!window.confirm('確定要'+f.submit+'嗎？'))return;
   const value=Object.fromEntries(inputs.map(([x,input])=>[x.name,x.options?input.value:input.value.trim()])),command={kind:f.kind,...f.fixed};
   if(f.kind==='found'||f.kind==='edit'){
    command.fields=Object.fromEntries(Object.entries(value).filter(([k])=>k!=='code'&&k!=='emblem'&&!k.startsWith('officer ')));command.emblem=Number(value.emblem);
    if(f.kind==='found')command.code=value.code;else command.officers=Object.fromEntries(Object.entries(value).filter(([k,n])=>k.startsWith('officer ')&&n).map(([k,n])=>[k.slice(8),Number(n)]));
   }else if(f.kind==='grant'){const [street,id]=value.shop.split(':');command.street=street;command.shopId=Number(id);}
   else if(f.kind==='fund'){const text=value.amount.replaceAll(',','');if(!/^[1-9]\d{0,14}$/.test(text)){notice('請指定捐款金額。');return;}command.amount=Number(text);}
   else for(const [k,x] of Object.entries(value))command[k]=k==='targetId'?Number(x):x;
   const expectedRevision=revision;let done=false;
   void exclusive(()=>mutate(async()=>{const r=await api.submitGuild({expectedRevision,command});done=r.kind==='ok'&&r.details.shopId===ownerId;return r;},'商會')).then(()=>{if(!done||mode!=='owner')return;selectOwnerPage('guild');void showGuild(...(['found','join','leave','fund','force','break'].includes(f.kind)?['list']:[view,view==='room'?'0':arg]));});
  });
  panel.append(form);
 }
 for(const p of v.posts){const head=element('p'),icon=element('img');icon.src='/assets/image/kao/kao'+p.icon+'.png';icon.width=48;icon.height=48;icon.alt='';head.append(icon,' ',element('strong','No.'+p.no),' ',element('span',p.shopName),' （'+p.street+'）'+p.time);head.className='guild-post';panel.append(head,element('p',p.message));}
 if(v.lastPage>0){const pages=element('div');pages.className='inline-form';for(let n=0;n<=v.lastPage;n++)pages.append(n===v.page?element('strong','['+(n+1)+']'):go('['+(n+1)+']',view,String(n)),' ');panel.append(pages);}
}
async function showArena(view='news',number=0){
 if(pending||mode!=='owner')return;
 const panel=$('account-arena-panel'),request=++arenaRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取競技場…'));
 const v=await api.arena(view,number);
 if(request!==arenaRequest||mode!=='owner')return;
 panel.replaceChildren();
 const go=(text,to,n=0)=>{const b=actionButton(text,()=>void showArena(to,n));b.className='text-link';return b;},image=key=>{const i=element('img');i.src='/assets/image/'+key+'.png';i.alt='';return i;};
 for(const row of view==='news'||arenaLists.some(([to])=>to===view)?[arenaTabs,arenaLists]:[arenaTabs]){const line=element('div');line.className='inline-form'+(row===arenaTabs?' account-tabs':'');for(const [to,text,n=0] of row){const b=go('['+text+']',to,n);if(to===view&&(arenaPaged.includes(to)||n===number)){const now=element('strong');now.append(b);line.append(now,' ');}else line.append(b,' ');}panel.append(line);}
 if(v.kind==='gone'){panel.append(element('p','這頭龍已經不在了。'));return;}
 if(v.kind!=='ok'||v.shopId!==ownerId){panel.append(element('p','競技場狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 const main=arenaTabs.some(([to])=>to===view),title=element('h4','●'+(main?'賽龍：':'')+v.title);if(v.weather)title.append(' ',image(v.weather));
 const lists=panel.children.length>1?panel.lastChild:null,above=x=>lists?lists.before(x):panel.append(x);above(title);
 const words=v.messages.length?v.messages:view==='news'?['商物運動報為賽龍提供有用的訊息。']:[];
 const said=view==='race'?words.slice(0,2):words;if(said.length)above(speaker(...(arenaHosts[view]??arenaHosts.news),...said));
 if(view==='race'){const facts=element('p',words.slice(2).join('　')+' ');facts.append(actionButton('參賽龍詳細',()=>void showArena('entries',number)));panel.append(facts);}
 for(const t of v.tables){
  if(t.title)panel.append(element('h4','● '+t.title));
  const box=element('div');box.className='arena-table';
  if(t.rows.length)tableRows(box,t.columns,t.rows.map(r=>r.cells.map((c,i)=>{
   const at=t.columns[0]==='龍卷編號'?1:0;if(i!==at||!r.image&&!r.link)return c;
   const cell=element('span');if(r.image)cell.append(image(r.image),' ');cell.append(r.link?go(c,r.link.view,r.link.number):c);return cell;
  })));else if(t.columns.length){tableRows(box,t.columns,[]);box.append(element('p','目前沒有資料。'));}else box.append(element('p','目前沒有資料。'));
  panel.append(box);
 }
 if(v.bars.length)tableRows(panel,[],v.bars.map(b=>{const bar=element('span');bar.className='arena-bar';b.parts.forEach((n,i)=>{const part=element('i');part.style.width=n+'%';if(i)part.className='grown';bar.append(part);});return [b.label,bar,b.text];}));
 for(const text of v.notices)panel.append(element('p',text));
 for(const f of v.forms){
  const form=element('form'),inputs=[],b=element('button',f.submit);form.className='inline-form arena-form';form.append(element('h4','●'+f.title+'：'));
  for(const x of f.fields){
   const input=element(x.options?'select':'input');if(x.options)x.options.forEach((o,i)=>{const c=element('option',o.label);c.value=String(i);input.append(c);});else{input.type='text';input.size=20;input.maxLength=20;}
   const l=element('label',x.name==='name'?'':(arenaFields[x.name]??x.name)+' ');if(x.name==='name')input.setAttribute('aria-label','名稱');l.append(input);form.append(l,x.name==='name'?'以此為名':' ');if(x.name==='check'&&f.hint)form.append(f.hint,' ');inputs.push([x,input]);
  }
  b.type='submit';form.append(f.fields.some(x=>x.options&&!x.options.length)?'目前沒有可選的對象。':b);if(f.advice.length){const advice=element('div');advice.className='account-note';for(const text of f.advice)advice.append(element('p','・'+text));form.append(advice);}
  form.addEventListener('submit',event=>{
   event.preventDefault();if(pending)return;
   const command={kind:f.kind,...f.fixed};for(const [x,input] of inputs)command[x.name]=x.options?x.options[Number(input.value)].value:input.value.trim();
   let done=false;void exclusive(async()=>{const r=await api.submitArena(command);done=r.kind==='ok'&&r.details.shopId===ownerId;
    notice(done?(['ent','torace','retire','preg'].includes(f.kind)?'手續完成。':'手續完成。費用會在下次決算時扣除。'):r.kind==='denied'&&arenaRefusals[r.code]?arenaRefusals[r.code]:r.kind==='denied'?rejection(r.code):'競技場結果未能確認，勿重送。請先重新開啟競技場查看。');
   }).then(()=>{if(done)void showArena(...(['retire','preg'].includes(f.kind)?['ranch']:[view,number]));});
  });
  panel.append(form);
 }
 if(view==='news'){if(!v.news.length)panel.append(element('p','--/-- 沒有資料'));for(const n of v.news){const p=element('p');p.append(element('small',n.time),' ',n.category?element('strong','['+n.category+'] '+n.text):n.text);panel.append(p);}}
 if(v.commentary.length){const box=element('div');box.className='arena-commentary';box.append(element('strong','實況播報員'));for(const line of v.commentary){const p=element('p');for(const part of line)p.append(part.image?image(part.image):part.text);box.append(p);}panel.append(box);}
 if(arenaPaged.includes(view)&&v.lastPage>0){const pages=element('div');pages.className='inline-form';for(let n=0;n<=v.lastPage;n++)pages.append(n===v.page?element('strong','['+(n+1)+']'):go('['+(n+1)+']',view,n),' ');panel.append(pages);}
}
// treebbs.cgi: every street reads and writes the same board.
const boardKinds=['(選擇)','聯絡','問題','回答','情報','委託','意見','感想','交易','解決','其他'];
async function showBoard(where={}){
 if(pending||mode!=='owner')return;
 const panel=$('account-board-panel'),request=++talkRequest,page=where.page??0;
 panel.hidden=false;panel.replaceChildren(element('p','讀取留言板…'));
 const v=where.write?{kind:'ok',shopId:ownerId}:await api.board(where);
 if(request!==talkRequest||mode!=='owner')return;
 panel.replaceChildren();
 if(v.kind==='gone'){panel.append(element('p','這篇文章已經不在了。'),actionButton('文章列表',()=>void showBoard({page})));return;}
 if(v.kind!=='ok'||v.shopId!==ownerId){panel.append(element('p','留言板狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 panel.append(pageTabs([['list','文章列表',()=>void showBoard({page})],['write','發新文章',()=>void showBoard({page,write:true})]],where.write?'write':where.number?'':'list'),element('h4','●留言板'));
 const link=(text,to)=>{const b=actionButton(text,()=>void showBoard({page,...to}));b.className='text-link';return b;};
 const title=r=>link(r.subjectText||'（無標題）',{rootNo:r.rootNo,number:r.number});
 const form=(kind,subject,fixed)=>{
  const f=element('form'),field=(text,input)=>{const row=element('p'),l=element('label',text+' ');l.append(input);row.append(l);f.append(row);return input;};
  const sub=element('input'),msg=element('textarea'),category=element('select'),b=element('button','發表文章');
  sub.type='text';sub.size=38;sub.maxLength=200;sub.value=subject;msg.rows=10;msg.cols=62;msg.maxLength=2500;boardKinds.forEach((text,i)=>{const o=element('option',text);o.value=String(i);category.append(o);});
  field('標題',sub);field('內容（最多 2500 字）',msg);field('文章種類',category);b.type='submit';f.append(b);
  f.addEventListener('submit',event=>{
   event.preventDefault();if(!sub.value.trim()){notice('請輸入標題。');return;}if(!msg.value.trim()){notice('沒有輸入訊息內容。');return;}if(pending)return;
   let done=false;void exclusive(async()=>{const r=await api.submitBoard({kind,...fixed,subject:sub.value,message:msg.value,category:Number(category.value)});done=r.kind==='ok'&&r.details.shopId===ownerId;
    notice(done?'文章發表完成。':r.kind==='denied'&&profileRefusals[r.code]?profileRefusals[r.code]:r.kind==='denied'?rejection(r.code):'留言板結果未能確認，勿重送。請先重新開啟留言板查看。');
   }).then(()=>{if(done)void showBoard();});
  });
  panel.append(f);
 };
 if(where.write){panel.append(element('p','◇文章標題應有助於理解文章內容。'),element('p','◇發問之前請先在圖書館查閱資料。'));form('new','',{});return;}
 const article=r=>{
  const box=element('article'),text=element('p');text.className='board-message';
  for(const part of r.messageParts){if(part.href){const a=element('a',part.text);a.href=part.href;a.target='_blank';a.rel='noopener noreferrer';text.append(a);}else text.append(part.text);}
  box.append(element('h4','■ '+r.subjectText),element('p','發言者：'+r.shopName+'（'+r.town+'）　發言日：'+r.timeLabel+(r.category?'　'+boardKinds[r.category]:'')),text,element('hr'));return box;
 };
 const tree=(heading,rows,selected)=>{
  panel.append(element('h4','▼'+heading));
  for(const r of rows){const line=element('p');line.style.paddingLeft=Math.min(r.depth,8)*1.5+'em';line.append(title(r),' - '+r.shopName+' ',element(r.number===selected?'strong':'span','No.'+r.number));panel.append(line);}
 };
 if(where.number){
  panel.append(article(v.article));if(v.related.length){tree('相關發言',v.related,v.article.number);panel.append(actionButton('顯示全部回覆',()=>void showBoard({page,rootNo:v.rootNo})));}
  panel.append(element('h4','● 回覆表單'));form('reply',v.replyDraft.subjectText,{parentNo:v.replyDraft.parentNo,rootNo:v.replyDraft.rootNo});return;
 }
 if(where.rootNo){tree('全部回覆',v.summary);panel.append(element('hr'),...v.rows.map(article));return;}
 tableRows(panel,['No.','標題','店名','街道','日期','種類'],v.rows.map(r=>{
  const cell=element('span');cell.append(r.depth===0?link('◆',{rootNo:r.rootNo}):r.depth===1?'├◇':'│　└◇',title(r));if(r.isNew){const mark=element('strong',' <-');mark.title='24 小時內的新文章';cell.append(mark);}
  return [String(r.number),cell,r.shopName,r.town,r.timeLabel,r.category&&r.category<10?boardKinds[r.category]:''];
 }));
 if(v.topicCount>10){const pages=element('div');pages.className='inline-form';for(let n=0;n*10<v.topicCount;n++)pages.append(n*10===page?element('strong','['+(n+1)+']'):link('['+(n+1)+']',{page:n*10}),' ');panel.append(pages);}
}
async function showUnreadLetters(){
 const line=$('account-shop-letters');if(!line||typeof api.mail!=='function')return;
 const v=await api.mail();line.hidden=true;
 if(v.kind!=='ok'||v.shopId!==ownerId||!v.unread)return;
 line.replaceChildren(element('span','小幫手：收到 '+v.unread+' 封新的信件。請嘗試打開信箱。'),actionButton('打開信箱',()=>void openAccountTarget('account-mail-open')));line.hidden=false;
}
async function showMail(view='inbox',draft=null){
 if(pending||mode!=='owner')return;
 const panel=$('account-mail-panel'),request=++mailRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取郵局…'));
 const v=await api.mail();
 if(request!==mailRequest||mode!=='owner')return;
 panel.replaceChildren();
 if(v.kind!=='ok'||v.shopId!==ownerId){panel.append(element('p','郵局狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 // Letters change nothing in the shop, so the page stays as it is.
 const submit=(command,next,done)=>{if(pending||mode!=='owner')return;let sent=false;void exclusive(async()=>{
   const r=await api.submitMail(command);sent=r.kind==='ok'&&r.details.shopId===ownerId;
   notice(sent?done:r.kind==='denied'&&profileRefusals[r.code]?profileRefusals[r.code]:r.kind==='denied'?rejection(r.code):'郵局結果未能確認，勿重送。請先重新開啟郵局查看。');
  }).then(()=>{if(sent)void showMail(next);});};
 const link=(text,key)=>{const b=actionButton(text,()=>void showMail(key));b.className='text-link';return b;};
 const tabs=element('div');tabs.className='inline-form account-tabs';
 for(const [key,text] of [['inbox','收件箱'],['sent','寄件箱'],['write','寫信']])tabs.append(key===view?element('strong','['+text+']'):link('['+text+']',key),' ');
 panel.append(tabs);
 const name=peer=>peer.name+'（'+peer.streetLabel+'）';
 if(view!=='write'){
  const rows=v[view],received=view==='inbox';
  if(!rows.length){panel.append(speaker('kaohelp','小幫手',received?'目前沒有收到信件。':'目前沒有寄出的信件。您總共可以發送 '+v.capacity+' 封信。','請注意，信件經過 48 小時後會消失。'));}
  else{
   panel.append(speaker('kaohelp','小幫手',received?'收到 '+rows.length+' 封信件，還有 '+v.unread+' 封未讀。':'目前寄出 '+rows.length+' 封信件，對方未讀的共有 '+rows.filter(r=>r.unread).length+' 封。','請注意，信件經過 48 小時後會消失。'));
   const f=element('form'),b=element('button','刪除選取的信件'),boxes=[];
   for(const r of rows){
    const letter=element('article'),line=element('p'),box=element('input');box.type='checkbox';box.value=String(r.no);box.setAttribute('aria-label','選取信件 '+r.title);boxes.push(box);
    line.append(box,element('strong',r.unread?' 未讀 ':received?' 已讀 ':' 寄出 '),r.timeLabel+' … '+(received?'來自：':'寄給：')+name(r.peer)+' ');
    if(received&&v.streets.some(t=>t.code===r.peer.street&&t.shops.some(s=>s.id===r.peer.id)))line.append(actionButton('回信',()=>void showMail('write',{to:r.peer.street+':'+r.peer.id,title:'',msg:''})));
    letter.append(line,element('p','「'+r.title+'」'),element('p',r.msg));f.append(letter,element('hr'));
   }
   b.type='submit';f.append(b);if(!received)f.append(element('small','（對方也會被刪除）'));
   f.addEventListener('submit',event=>{event.preventDefault();const numbers=boxes.filter(x=>x.checked).map(x=>Number(x.value));if(!numbers.length){notice('請先選取信件。');return;}submit({kind:'delete',mailbox:view,numbers},view,'已刪除選取的信件。');});
   panel.append(f);
   if(received&&rows.some(r=>r.unread||r.peer.id===1)){void api.submitMail({kind:'inbox'});$('account-shop-letters').hidden=true;}
  }
  return;
 }
 if(!v.remaining){panel.append(element('p','無法再傳送更多的信件了。請刪除已發送的信件。'));return;}
 panel.append(speaker('kaohelp','小幫手','您最多還可發送 '+v.remaining+' 封信。','對於發送的信件內容請注意禮貌。'));
 const f=element('form'),to=element('select'),title=element('input'),msg=element('input'),b=element('button','確認發送');
 const rows=[],field=(name,note,input)=>{input.setAttribute('aria-label',name);const th=element('span');th.append(element('strong',name),note);rows.push([th,input]);};
 to.append(element('option','選擇收件人'));to.options[0].value='';
 for(const t of v.streets){const g=document.createElement('optgroup');g.label=t.label;for(const s of t.shops){const o=element('option',s.name);o.value=t.code+':'+s.id;g.append(o);}if(t.shops.length)to.append(g);}
 title.type=msg.type='text';title.maxLength=40;title.size=40;msg.maxLength=400;msg.size=60;
 field('收件人','（任意 1 人）',to);field('標題','（40 字以內）',title);field('內容','（400 字以內）',msg);f.className='account-form-table';tableRows(f,[],rows,true);
 if(draft){to.value=draft.to;title.value=draft.title;msg.value=draft.msg;}
 b.type='submit';f.append(b);panel.append(f);
 f.addEventListener('submit',event=>{
  event.preventDefault();if(!to.value){notice('請指定收件人。');return;}if(!msg.value){notice('請輸入訊息內容。');return;}
  const [toTown,toId]=to.value.split(':'),check=element('div');
  check.append(element('p','傳送信件的內容如下。請確認以下內容是否正確。'),element('p','收件人：'+to.selectedOptions[0].textContent+'（'+to.selectedOptions[0].parentNode.label+'）'),element('p','標題：「'+(title.value||'（未命名）')+'」'),element('p','內容：'+msg.value),
   actionButton('送出',()=>submit({kind:'send',toTown,toId:Number(toId),title:title.value,msg:msg.value},'sent','信件已寄出。')),actionButton('修改',()=>{check.remove();f.hidden=false;}));
  f.hidden=true;panel.append(check);
 });
}
async function showPalace(){
 if(pending||mode!=='owner')return;
 const panel=$('account-palace-panel');if(!panel)return;const request=++palaceRequest;
 panel.hidden=false;panel.replaceChildren(element('p','讀取皇宮…'));
 const v=await api.palace();
 if(request!==palaceRequest||mode!=='owner')return;
 panel.replaceChildren(element('h3','●皇宮'));
 if(v.kind!=='ok'||v.revision!==revision){panel.append(element('p','皇宮狀態未能確認，請重新讀取。'));requestAccountRecovery();return;}
 const hall=(...words)=>{const box=element('div');box.className='account-palace-hall';box.append(speaker(...words));panel.append(box);};
 if(!v.canMeet){hall('kaominister','大臣','來皇宮有什麼事嗎？'+v.shopName+'的'+v.ownerName+'。','然而國王陛下卻說現在不想會見'+v.ownerName+'。','再提升點經營手段後再來吧。');return;}
 hall('kaoking','國王',v.mission.message);
 panel.append(element('p',v.mission.item.name+' '+v.mission.count+v.mission.item.scale),element('p','持有：'+v.mission.owned+v.mission.item.scale));
 if(!v.submissionAvailable){panel.append(element('p','目前無法交付使命，請稍後重新讀取。'));return;}
 if(!v.canComplete){panel.append(element('p','商品還沒有湊齊。'));return;}
 const give=element('button','交付使命');give.type='button';
 give.addEventListener('click',()=>{
  if(pending||mode!=='owner'||v.revision!==revision)return;
  void exclusive(()=>mutate(()=>api.completePalace({expectedRevision:revision}),'使命交付'));
 });
 panel.append(give);
}
function positive(raw){
 return /^\d+$/.test(raw)&&Number.isSafeInteger(Number(raw))&&Number(raw)>0?Number(raw):null;
}
// The original shows the guild's picture here, with its name as the text. The
// emblems are drawn from these 10 by 10 figures; their number is what is saved.
const guildFigures=[
 ['長劍','#8f2d2d','003 007 00e 01c 238 370 1e0 0e0 1b0 310'],
 ['王冠','#6b3f8f','000 231 333 37b 3ff 3ff 1fe 000 1fe 1fe'],
 ['星星','#23527c','030 030 078 3ff 1fe 0fc 0fc 1ce 186 102'],
 ['金幣','#8a6414','078 1fe 186 333 333 333 333 186 1fe 078'],
 ['葉子','#2f6b3a','00f 03f 0fe 1ee 1de 3dc 3bc 178 120 200'],
 ['火焰','#b0481c','020 030 072 0f6 1ff 1f7 367 346 18c 0f8'],
 ['月亮','#2b2f5e','078 0e0 1c0 1c0 1c0 1c0 1e2 0ff 07e 03c'],
 ['鐵鎚','#4a4a4a','0fe 0ff 0ff 0fe 018 018 018 018 018 018'],
 ['愛心','#a83260','000 1ce 3ff 3ff 3ff 1fe 0fc 078 030 000'],
 ['船錨','#1f6a73','030 048 030 0fc 030 231 333 1b6 0fc 030'],
 ['藥瓶','#3d7a5c','078 030 030 048 084 102 1fe 1fe 1fe 0fc'],
 ['盾牌','#5d4a2c','3cf 3cf 3cf 000 000 3cf 1ce 1ce 0cc 048'],
];
let guildEmblemOf=new Map();
async function loadGuildEmblems(){const v=await api.guildEmblems();if(v.kind==='ok')guildEmblemOf=new Map(v.emblems.map(e=>[e.name,e.emblem]));}
function guildEmblem(number){
 const [title,color,bits]=guildFigures[number-1],svg=(tag,set)=>{const x=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(set))x.setAttribute(k,v);return x;};
 const box=svg('svg',{viewBox:'0 0 14 14',width:20,height:20,class:'guild-emblem',role:'img','aria-label':title,'shape-rendering':'crispEdges'});
 box.append(svg('rect',{width:14,height:14,fill:'#2b2420'}),svg('rect',{x:1,y:1,width:12,height:12,fill:color}));
 bits.split(' ').forEach((row,y)=>{for(let x=0;x<10;x++)if(parseInt(row,16)>>(9-x)&1)box.append(svg('rect',{x:x+2,y:y+2,width:1,height:1,fill:'#f6e7b4'}));});
 return box;
}
const guildMark=name=>name?'〔'+name+'〕':'';
function guildNamed(name,text){
 const cell=element('span'),emblem=guildEmblemOf.get(name);if(emblem)cell.append(guildEmblem(emblem),' ');cell.append(text);return cell;
}
const guildShop=(name,shopname)=>guildNamed(name,guildMark(name)+shopname);
function commerceForm(row,label,submit,{options=[],single=false,max=null,buttonText=label,commerce,action,offer,before=null,scale='',lead='',note=''}={}){
 const f=element('form');f.method='post';f.className='inline-form';
 const select=element('select'),input=element('input'),button=element('button',buttonText);
 if(before)f.append(...before);if(lead)f.append(element('span',lead));
 if(options.length){
  for(const o of [...(lead?[]:[{count:0,label:'請選擇'}]),...options]){
   const opt=element('option',o.label);opt.value=String(o.count);select.append(opt);
  }
  select.setAttribute('aria-label','數量選擇');f.append(select);if(scale)f.append(element('span',scale+'、或者'));
 }
 if(!single){
  input.inputMode='numeric';input.size=7;input.setAttribute('aria-label','自訂數量');f.append(input);if(scale)f.append(element('span',scale));
 }
 button.type='submit';f.append(button);if(note)f.append(element('small',note));row.append(f);
 f.addEventListener('submit',e=>{
  e.preventDefault();if(mode!=='owner'||pending||revision===null||!currentCommerce(commerce)||!allowsCommerceMutation(commerce,action,offer)||!f.isConnected)return;
  const count=single?1:positive(input.value.trim()||select.value||'');
  if(count===null||(max!==null&&count>max)){notice('請指定有效的正整數數量。');return;}
  if(!single&&!input.value.trim()&&options.length&&!options.some(o=>o.count===count))return;
  const expectedRevision=revision;
  void exclusive(()=>mutate(()=>submit(expectedRevision,count),label));
 });
}
function renderCommerce(commerce){
 $('account-market').hidden=!Array.isArray(commerce.marketOffers);
 $('account-use').hidden=!Array.isArray(commerce.useOffers);
 renderMarketOffers(commerce);renderUseOffers(commerce);
}
function paintAccountMarketSelection(){
 if(!approvedScene)return;
 const host=$('account-market-rows'),section=$('account-market');
 if(!host||!section)return;
 const selected=mode==='owner'&&accountPage==='market'&&accountMarketSelection&&host.contains(accountMarketSelection)?accountMarketDetails.get(accountMarketSelection):null;
 const receipt=mode==='owner'&&accountPage==='market'&&accountMarketReceipt&&host.contains(accountMarketReceipt)?accountMarketReceipt:null;
 section.classList.toggle('account-market-focused',Boolean(selected||receipt));
 const list=host.querySelector('.account-market-list');if(list)list.hidden=Boolean(selected||receipt);
 for(const detail of host.querySelectorAll('.account-market-detail'))detail.hidden=detail!==selected;
 if(accountMarketReceipt)accountMarketReceipt.hidden=!receipt;
}
function openAccountMarketOffer(target){
 const host=$('account-market-rows'),detail=accountMarketDetails.get(target);
 if(!approvedScene||mode!=='owner'||pending||revision===null||!host||!host.contains(target)||!detail||!host.contains(detail))return;
 selectOwnerPage('market');accountMarketSelection=target;paint();
 const heading=detail.querySelector('h4');heading?.setAttribute('tabindex','-1');heading?.focus({preventScroll:false});
}
function marketReturn(text,action){
 const button=element('button',text);button.type='button';button.className='text-link';button.addEventListener('click',action);return button;
}
function marketBuyForm(row,o,native=false,commerce){
 if(!allowsCommerceMutation(commerce,'buy')){row.append(element('p','目前進貨操作尚未開放。'));return;}
 if(o.formInvalid){row.append(element('p','進貨表單來源無法確認，請重新讀取。'));requestAccountRecovery();return;}
 if(!o.canBuy||o.price===null||o.shelf===null||o.form?.available===false){
  row.append(element('p',o.form?.reason??o.reason??'目前無法購買'));return;
 }
 commerceForm(row,'進貨',(expectedRevision,requestedCount)=>api.buy({expectedRevision,itemId:o.itemId,requestedCount,marketShelf:o.shelf,expectedPrice:o.price}),
  {options:o.form?.options??[],...(native?{buttonText:'購買',scale:sourceItemDetails[o.itemId]?.[0]??'',lead:'上述物品以',note:o.timeSeconds?'（消耗時間：'+durationText(o.timeSeconds)+'）':''}:{}),commerce,action:'buy'});
}
const durationText=n=>[Math.floor(n/60)?Math.floor(n/60)+' 分':'',n%60?n%60+' 秒':''].filter(Boolean).join(' ');
const marketCountText=(o,n)=>String(n)+(sourceItemDetails[o.itemId]?.[0]??'');
function nativeMarketBuyDetail(o,open,commerce){
 const detail=element('section');detail.className='account-market-detail';detail.hidden=true;
 detail.setAttribute('data-market-item',String(o.itemId));detail.setAttribute('data-market-shelf',o.shelf===null?'':String(o.shelf));
 const back=()=>marketReturn('返回市場',()=>{
  if(mode!=='owner'||pending||revision===null||accountMarketSelection!==open)return;
  accountMarketSelection=null;paint();open.focus();
 });
 const top=element('nav');top.className='account-market-return';top.append(back());
 const rule=element('hr');rule.className='account-source-rule';
 const heading=element('h4','● 購買');heading.setAttribute('aria-label','購買');
 const table=element('table');table.className='account-use-facts account-buy-facts';
 const fact=(key,value)=>{
  const tr=element('tr'),th=element('th',key),td=element('td');th.setAttribute('scope','row');
  if(typeof value==='string')td.textContent=value;else td.append(value);tr.append(th,td);table.append(tr);
 };
 const item=element('span',o.name);item.setAttribute('data-account-item-id',String(o.itemId));
 fact('店名','市場');fact('商品',item);
 const source=sourceItemDetails[o.itemId];
 if(source){const description=element('span');for(const part of source[1].split(/(<B>[^<>]*<\/B>)/g)){if(!part)continue;const bold=/^<B>([^<>]*)<\/B>$/.exec(part);description.append(element(bold?'strong':'span',bold?bold[1]:part));}fact('說明',description);}
 fact('價格',o.price===null?'未有正式報價':'@'+moneyText(o.price));fact('販售庫存數',marketCountText(o,o.marketStock));fact('自店持有數',marketCountText(o,o.owned));
 detail.append(top,rule,heading,table);
 const itemDetail=commerce.warehouse?.marketItems?.find(m=>m.itemId===o.itemId&&m.count===o.owned);
 const warning={'not-listable':'此商品無法販售。','no-sales':'此商品即使陳列也不會售出。','rare-sales':'此商品即使陳列也幾乎不會售出。'}[itemDetail?.saleWarning];
 if(warning)detail.append(element('p',warning));
 const formRule=element('hr');formRule.className='account-source-rule';detail.append(formRule);
 const actions=element('div');actions.className='account-use-actions';marketBuyForm(actions,o,true,commerce);detail.append(actions);
 const bottom=element('nav');bottom.className='account-market-return';bottom.append(back());detail.append(bottom);
 return detail;
}
function renderMarketOffers(commerce){
 const market=$('account-market-rows');
 market.replaceChildren();accountMarketSelection=null;accountMarketReceipt=null;accountMarketDetails=new WeakMap();
 // Keep source order and current zero-based market shelf; no cached price.
 const offers=commerce.marketOffers?.filter(o=>o.marketStock>0)??[];
 if(!offers.length&&Array.isArray(commerce.marketOffers))market.append(element('p','目前市場沒有商品。'));
 if(!approvedScene){
  for(const o of offers){
   const row=element('div');row.className='postal-field';
   const label=element('p',o.name+'　@'+(o.price===null?'未有正式報價':moneyText(o.price))+'　剩餘 '+o.marketStock+'　持有 '+o.owned);
   label.setAttribute('data-account-item-id',String(o.itemId));row.append(label);
   market.append(row);marketBuyForm(row,o,false,commerce);
  }
  return;
 }
 if(!offers.length)return;
 const wrap=element('div');wrap.className='account-market-list';
 const table=element('table');table.className='account-market-table';table.setAttribute('aria-label','市場商品');
 if(!offers.some(o=>o.owned))table.classList.add('account-market-none-held');
 const details=[];
 for(const o of offers){
  const row=element('tr');row.setAttribute('data-market-item',String(o.itemId));row.setAttribute('data-market-shelf',o.shelf===null?'':String(o.shelf));
  const link=element('button',o.name);link.type='button';link.className='text-link account-market-item-link';link.setAttribute('data-account-item-id',String(o.itemId));
  link.addEventListener('click',()=>openAccountMarketOffer(link));
  const name=element('td');name.append(link);
  row.append(name,element('td',o.price===null?'未有正式報價':'@'+moneyText(o.price)),element('td','剩下'+marketCountText(o,o.marketStock)),element('td',o.owned?'持有'+marketCountText(o,o.owned):''));
  table.append(row);
  const detail=nativeMarketBuyDetail(o,link,commerce);accountMarketDetails.set(link,detail);details.push(detail);
 }
 wrap.append(table);market.append(wrap,...details);
}
function showAccountMarketReceipt(result){
 const host=$('account-market-rows'),d=result.details;
 if(!approvedScene||mode!=='owner'||!host||!d)return;
 selectOwnerPage('market');
 const panel=element('section');panel.className='account-market-receipt';
 const back=()=>marketReturn('返回市場',()=>goAccountTarget('account-market'));
 const top=element('nav');top.className='account-market-return';top.append(back());
 const actions=element('nav');actions.className='account-market-return';actions.append(marketReturn('去倉庫',()=>goAccountTarget('account-warehouse')),marketReturn('繼續備貨',()=>goAccountTarget('account-market')));
 const name=sourceItemName(d.itemId),count=marketCountText(d,d.purchasedCount);
 const message=element('p','購買市場的'+name+count+' @'+moneyText(d.unitPrice)+'（合計 '+moneyText(d.totalPaid)+'）；消費時間 '+durationText(d.timeConsumedSeconds)+'。');
 const bottom=element('nav');bottom.className='account-market-return';bottom.append(back());
 panel.append(top,actions,message,element('small','本次已提交版本：'+result.revision),bottom);
 host.append(panel);accountMarketReceipt=panel;paint();
}

function paintAccountUseSelection(){
 if(!approvedScene)return;
 const host=$('account-use-rows'),section=$('account-use');
 if(!host||!section)return;
 const selected=mode==='owner'&&accountPage==='use'&&accountUseSelection&&host.contains(accountUseSelection)?accountUseSelection:null;
 section.classList.toggle('account-use-focused',Boolean(selected));
 for(const head of host.querySelectorAll('.account-use-item'))head.hidden=Boolean(selected);
 for(const row of host.querySelectorAll('.account-use-offer')){
  const focused=Boolean(selected&&row.contains(selected));
  row.hidden=Boolean(selected&&!focused);
  row.querySelector('.account-use-summary').hidden=focused;
  row.querySelector('.account-use-detail').hidden=!focused;
 }
}
function openAccountUseOffer(target){
 const host=$('account-use-rows');
 if(!approvedScene||mode!=='owner'||pending||revision===null||!host||!host.contains(target)||!target.closest('.account-use-offer'))return;
 selectOwnerPage('use');accountUseSelection=target;paint();
 target.setAttribute('tabindex','-1');target.focus({preventScroll:false});
}
// GetTime2HMS of the original.
function useTimeText(seconds){
 const two=n=>String(n).padStart(2,'0'),s=seconds%60,m=Math.trunc(seconds/60)%60,h=Math.trunc(seconds/3600);
 if(seconds<60)return two(s)+'秒';
 if(seconds<3600)return m+'分';
 return h<72?h+'小時'+(m?two(m)+'分':''):Math.trunc(h/24)+'日';
}
// 1, 2, 3, 5 ... as on item-m.cgi, up to what money, time and materials allow.
function useCountOptions(o){
 const max=o.maxUseCount,limit=o.maxUseCountReason?'('+o.maxUseCountReason.replace('最大','最多')+')':'';
 return [...new Set([1,2,3,5,10,20,50,100,1000,10000,max])].filter(n=>n<=max).sort((a,b)=>a-b)
  .map(count=>({count,label:count+(count===max?limit:'')}));
}
function nativeUseDetail(row,label,o){
 const summary=element('div');summary.className='account-use-summary';
 const open=element('button','查看用途：'+o.useName);open.type='button';open.className='text-link';
 const heading=element('h4','● '+o.useName);
 heading.setAttribute('aria-label',o.useName);
 heading.setAttribute('data-account-item-id',String(o.itemId));heading.setAttribute('data-account-use-id',String(o.useId));
 open.addEventListener('click',()=>openAccountUseOffer(heading));
 // item.cgi: the names alone, and only this sign while the materials are missing.
 if(o.info===undefined&&!o.unknown)summary.append(label,open);
 else if(o.unknown)summary.append(element('p','●'+o.useName));
 else{open.textContent=o.useName;summary.append(open);open.before('●');}
 const detail=element('div');detail.className='account-use-detail';detail.hidden=true;
 const shopBack=()=>{
  const button=element('button','返回店鋪');button.type='button';button.className='text-link';
  button.addEventListener('click',()=>goAccountTarget('account-shop-scene'));return button;
 };
 const listBack=element('button','返回物品使用清單');listBack.type='button';listBack.className='text-link';
 listBack.addEventListener('click',()=>{
  if(mode!=='owner'||pending||revision===null||!row.contains(accountUseSelection))return;
  accountUseSelection=null;paint();open.focus();
 });
 const top=element('nav');top.className='account-use-return';top.append(shopBack(),listBack);
 const rule=element('hr');rule.className='account-source-rule';
 const facts=element('table');facts.className='account-use-facts';
 const fact=(key,value)=>{
  const tr=element('tr'),th=element('th',key),td=element('td');th.setAttribute('scope','row');
  if(typeof value==='string')td.textContent=value;else td.append(value);tr.append(th,td);facts.append(tr);
 };
 const native=o.info!==undefined,each=native&&!o.singleUseOnly?' (1'+o.scale+')':'';
 if(native){
  fact('備註',o.info);
  if(o.moneyPerUse)fact('費用'+each,moneyText(o.moneyPerUse));
  fact('時間'+each,useTimeText(o.timePerUseSeconds)+(o.proficiency?'（熟練度'+Math.trunc(o.proficiency/10)+'%）':''));
  if(o.requiredProficiency)fact('必要熟練度',Math.trunc(o.requiredProficiency/10)+'%');
 }else{
  fact('用途',o.useName);fact('費用',moneyText(o.moneyPerUse)+'／次');fact('時間',o.timePerUseSeconds+' 秒／次');
  fact('持有',o.itemName+' '+o.owned);
 }
 if(native&&o.materials?.length&&o.consumption){
  const materials=element('div');materials.className='account-use-materials';
  tableRows(materials,[],o.materials.map((m,i)=>[m.name,String(m.required),'剩下'+m.owned,
   o.consumption[i]===0?'不使用':o.consumption[i]===1000?'消耗':'耗損率'+o.consumption[i]/10+'%']));
  fact('使用'+each,materials);
 }else if(Array.isArray(o.materials)&&o.materials.length){
  const materials=element('div');materials.className='account-use-materials';
  tableRows(materials,['材料','需要','持有','不足'],o.materials.map(m=>[m.name,String(m.required),String(m.owned),String(m.missing)]));
  fact('使用材料',materials);
 }else if(o.materials===null)fact('使用材料','材料資料未能確認');
 if(native&&!o.singleUseOnly)fact('最大回數',String(o.maxUseCount));
 if(!native&&o.proficiency!==undefined)fact('熟練度',Math.trunc(o.proficiency/10)+'%'+(o.requiredProficiency?'／需要 '+Math.trunc(o.requiredProficiency/10)+'%':''));
 detail.append(top,rule,heading,facts);
 const actions=element('div');actions.className='account-use-actions';detail.append(actions);
 const bottom=element('nav');bottom.className='account-use-return';bottom.append(shopBack());detail.append(bottom);
 row.append(summary,detail);return actions;
}
function renderUseOffers(commerce){
 const uses=$('account-use-rows');accountUseSelection=null;uses.replaceChildren();
 if(approvedScene&&Array.isArray(commerce.useOffers)&&!commerce.useOffers.length)uses.append(element('p','目前沒有物品使用項目。'));
 let useItem=null;
 for(const o of commerce.useOffers??[]){
  if(approvedScene&&(o.info!==undefined||o.unknown)&&useItem!==o.itemId){
   const head=element('p',o.itemName),icon=element('img');head.className='account-use-item';
   icon.src=streetArt('item-no-'+o.itemId+'.png');icon.width=32;icon.height=32;icon.alt='';head.prepend(icon);uses.append(head);useItem=o.itemId;
  }
  const row=element('div');row.className=approvedScene?'postal-field account-use-offer':'postal-field';
  const label=element('p',o.itemName+'：'+o.useName+'　持有 '+o.owned+'　費用 '+moneyText(o.moneyPerUse)+'／次　時間 '+o.timePerUseSeconds+' 秒／次');
  let actions=row;
  if(approvedScene)actions=nativeUseDetail(row,label,o);
  else{
   label.setAttribute('data-account-item-id',String(o.itemId));label.setAttribute('data-account-use-id',String(o.useId));row.append(label);
   if(Array.isArray(o.materials)&&o.materials.length){
    const materials=element('ul');for(const m of o.materials)materials.append(element('li',m.name+'：需要 '+m.required+'，持有 '+m.owned+(m.missing?'（不足 '+m.missing+'）':'')));
    row.append(materials);
   }
   if(o.proficiency!==undefined)row.append(element('p','熟練度：'+Math.trunc(o.proficiency/10)+'%'+(o.requiredProficiency?'／需要 '+Math.trunc(o.requiredProficiency/10)+'%':'')));
  }
  uses.append(row);
  const reviewed=allowsCommerceMutation(commerce,'use',o),native=approvedScene&&o.info!==undefined;
  if(o.unknown&&approvedScene)continue;
  if(!reviewed||!o.canUse||o.maxUseCount<1){actions.append(element('p',o.reason??'目前無法使用'));continue;}
  if(!native)actions.append(element('p','最大回數：'+o.maxUseCount+(o.maxUseCountReason?'（'+o.maxUseCountReason+'）':'')));
  // <SELECT NAME=tg>: every shop of the street, as the original lists them.
  const target=o.targets?.length?element('select'):null;
  if(target){target.setAttribute('aria-label','對象店鋪');for(const s of o.targets){const x=element('option',s.shopName);x.value=String(s.id);target.append(x);}}
  // <INPUT NAME=msg>: a name for the shop's own noodles, or an advertisement.
  // The towns a trade fleet can be sent to.
  const choice=o.choices?.length?element('select'):null;
  if(choice){choice.setAttribute('aria-label','目的地');for(const c of o.choices){const x=element('option',c.name);x.value=c.value;choice.append(x);}}
  const text=o.messageLimit?element('input'):null;
  if(text){text.type='text';text.size=30;text.maxLength=o.messageLimit;text.setAttribute('aria-label','輸入文字（最多 '+o.messageLimit+' 字）');}
  commerceForm(actions,'使用',(expectedRevision,requestedCount)=>
    (o.itemId===79&&!native&&!ownStreet?api.gift:api.use)({expectedRevision,itemId:o.itemId,useId:o.useId,requestedCount,...(target?{targetShopId:Number(target.value)}:{}),...(choice?{select:choice.value}:{}),...(text?{message:text.value.trim()}:{})}),
    {single:o.singleUseOnly,max:o.maxUseCount,...(native?{buttonText:o.action,options:o.singleUseOnly?[]:useCountOptions(o)}:{}),commerce,action:'use',offer:o,before:[...(choice?[choice]:[]),...(target?[target,element('span','為目標')]:[]),...(text?[text]:[])]});
 }
}

// facts: every even cell names the value after it, as the coloured cells of the original.
function tableRows(container,header,rows,facts=false){
 const table=element('table');
 if(header.length){const top=element('tr');for(const h of header)top.append(element('th',h));table.append(top);}
 for(const row of rows){
  const tr=element('tr');row.forEach((cell,i)=>{const td=element(facts&&i%2===0?'th':'td');if(facts&&i%2===0)td.setAttribute('scope','row');if(typeof cell==='string')td.textContent=cell;else td.append(cell);tr.append(td);});table.append(tr);
 }
 container.append(table);
}
const moneyText=v=>v===null?'—':(v<0?'-':'')+'￥'+Math.abs(v).toLocaleString('zh-TW');
function shelfForm(row,offer,shelves,commerce){
 const f=element('form');f.method='post';f.className='inline-form';
 const shelf=element('select'),per=element('select'),price=element('input'),button=element('button','陳列');
 for(const r of shelves){const opt=element('option','架'+(r.shelf+1)+'（'+sourceItemName(r.itemId)+'）');opt.value=String(r.shelf);shelf.append(opt);}
 // Frozen inc-item-show.cgi 040665122724efadf530bd935ac448c680ec44bd.
 for(const n of [50,60,70,80,90,100,110,120]){const opt=element('option',n+'%');opt.value=String(n);per.append(opt);}
 per.value='100';price.inputMode='numeric';price.size=6;price.setAttribute('aria-label','自訂售價（留空使用百分比）');
 shelf.setAttribute('aria-label','展示架');per.setAttribute('aria-label','標準價格百分比');
 button.type='submit';f.append(shelf,element('span','標準售價的'),per,element('span','或者'),price,element('span','円'),button,element('small','（消耗時間 10 分）'));row.append(f);
 f.addEventListener('submit',e=>{
  e.preventDefault();if(mode!=='owner'||pending||revision===null||!currentCommerce(commerce)||!allowsCommerceMutation(commerce,'showcase')||!f.isConnected)return;
  const raw=price.value.trim(),priceOverride=raw===''||raw==='0'?0:positive(raw);
  if(priceOverride===null||priceOverride>999999999){notice('請指定有效的自訂售價。');return;}
  const shelfId=Number(shelf.value),percent=Number(per.value);
  if(!shelves.some(r=>r.shelf===shelfId)||![50,60,70,80,90,100,110,120].includes(percent))return;
  const expectedRevision=revision;
  void exclusive(()=>mutate(()=>api.showcase({expectedRevision,shelf:shelfId,itemId:offer.itemId,per:percent,priceOverride}),'陳列'));
 });
}
function clearAccountItemPage(){
 const panel=$('account-item-detail');if(panel){panel.hidden=true;panel.replaceChildren();}
}
// Same validated owner commerce projection as the warehouse. Reuse its exact
// reviewed forms and navigation, never derive an alternative price or command.
function openAccountItemPage(commerce,row,detail,sourcePanel,renderActions,focusTarget=null,returnPage='stock'){
 const panel=$('account-item-detail');
 if(!approvedScene||!panel||mode!=='owner'||pending||revision===null||sceneCommerce!==commerce||commerce.warehouse?.blocked)return;
 if(!commerce.warehouse.rows.includes(row)||!commerce.warehouse.marketItems?.includes(detail)||row.count<=0||row.itemLink===null||
    detail.itemId!==row.itemId||detail.count!==row.count||detail.storage!==row.storage)return;
 panel.replaceChildren();
 const itemName=row.name??sourceItemName(row.itemId);
 const heading=element('h3',itemName);heading.className='account-item-title';heading.setAttribute('tabindex','-1');heading.setAttribute('aria-label',itemName);
 const art=element('img');art.src=streetArt('item-no-'+row.itemId+'.png');art.width=32;art.height=32;art.alt='';art.className='account-item-art';
 const type=element('img');type.src=streetArt('item-type'+row.typeId+'.png');type.width=type.height=typeArt;type.alt='';type.className='account-item-category';
 heading.prepend(art);heading.append(type);
 const back=label=>{const button=element('button',label);button.type='button';button.className='text-link account-item-back';
  button.addEventListener('click',()=>{
   if(mode!=='owner'||pending||sceneCommerce!==commerce)return;
   selectOwnerPage(returnPage);paint();
   (focusTarget??sourcePanel.querySelector('summary'))?.focus({preventScroll:false});
  });return button;};
 panel.append(back('返回'),element('h4','● '+(row.storage?'保管倉庫':'倉庫')),heading);
 const source=sourceItemDetails[row.itemId],facts=[
  ['庫存',detail.count+(source?' '+source[0]:'')+'／'+detail.stockLimit],
  ['標準價格',moneyText(detail.standardPrice)],['維護費',moneyText(detail.compiledCost)]
 ];
 const sourceDescription=sourcePanel.querySelector('.account-item-source-description');
 if(sourceDescription){
  const description=sourceDescription.cloneNode(true);
  // Only the separately rendered source label is removed; preserve safe B/text.
  if(description.firstChild?.nodeType===3&&description.firstChild.nodeValue==='說明：')description.firstChild.remove();
  facts.push(['說明',description]);
 }
 if(!row.storage){
  facts.push(['市價',detail.marketPrice===null?'沒有販售店舖':moneyText(detail.marketPrice)]);
  if(detail.marketPrice!==null)facts.push(['最低價',moneyText(detail.lowestPrice)],['最高價',moneyText(detail.highestPrice)]);
  let balance=detail.balance.label+(detail.balance.percent===null?'':' '+detail.balance.percent+'%');
  if(detail.graphDisplay){
   const graph=element('span');graph.className='source-market-graph';graph.setAttribute('aria-label',detail.graphDisplay.text);
   for(const seg of detail.graphDisplay.segments){if(seg.kind==='text')graph.append(element('span',seg.text));else{const img=element('img');img.src='/assets/image/'+seg.asset;img.width=Math.max(0,seg.width);img.height=seg.height;img.alt='';graph.append(img);}}
   balance=graph;
  }
  facts.push(['供需',balance]);
 }
 const xp=Object.hasOwn(row,'experiencePercent')?row.experiencePercent:(row.experience?Math.trunc(row.experience/10):null);
 if(xp!==null)facts.push(['熟練',xp+'%']);
 if(!row.storage)facts.push(['本期／前期銷售數',row.soldToday+'／'+row.soldYesterday]);
 const table=element('table');table.className='account-item-facts';table.setAttribute('aria-label','商品資料');
 for(const [key,value] of facts){const tr=element('tr'),th=element('th',key),td=element('td');th.setAttribute('scope','row');if(typeof value==='string')td.textContent=value;else td.append(value);tr.append(th,td);table.append(tr);}panel.append(table);
 const warning={'not-listable':'此商品無法販售。','no-sales':'此商品即使陳列也不會售出。','rare-sales':'此商品即使陳列也幾乎不會售出。'}[detail.saleWarning];
 if(warning)panel.append(element('p',warning));
 const actions=element('div');renderActions(actions);
 // Reuse each existing form node and its exact handler. Source order is
 // showcase, discard, then USE. No second transaction or copied listener.
 const forms=[...actions.querySelectorAll('form')];
 forms.sort((a,b)=>Number(Boolean(b.querySelector('[aria-label="展示架"]')))-Number(Boolean(a.querySelector('[aria-label="展示架"]'))));
 for(const form of forms){
  const section=element('section');section.className='account-item-operation';
  const title=form.querySelector('button[type="submit"]')?.textContent??'操作';
  section.append(element('h4','● '+(title==='陳列'?'展示':title)),form);panel.append(section);
 }
 const links=element('div');links.className='account-item-navigation';
 // Each named source USE offer points at the already-rendered exact item/use
 // row; a denied offer remains visibly unavailable. No mutation here.
 const useSection=$('account-use');
 if(useSection&&!useSection.hidden){
  const list=element('div');list.className='account-item-use-links';
  for(const offer of (commerce.useOffers??[]).filter(o=>o.itemId===row.itemId)){
   if(offer.unknown&&approvedScene){list.append(element('p','● '+offer.useName));continue;}
   const target=useSection.querySelector('[data-account-item-id="'+row.itemId+'"][data-account-use-id="'+offer.useId+'"]');
   if(!target)continue;
   const button=element('button','● '+offer.useName+(offer.canUse&&allowsCommerceMutation(commerce,'use',offer)?'':'（目前不可使用）'));button.type='button';button.className='text-link';
   button.addEventListener('click',()=>{
    if(mode!=='owner'||pending||revision===null||sceneCommerce!==commerce||useSection.hidden||!useSection.contains(target))return;
    if(approvedScene){openAccountUseOffer(target);return;}
    selectOwnerPage('use');paint();target.setAttribute('tabindex','-1');target.focus({preventScroll:false});
   });list.append(button);
  }
  if(list.childElementCount)panel.append(list);
 }
 for(const [id,label] of [['account-use','查看物品使用'],['account-market','查看市場商品']]){
  const section=$(id),target=section?.querySelector('[data-account-item-id="'+row.itemId+'"]');
  if(!section||section.hidden||!target)continue;
  const link=element('button',label);link.type='button';
  link.addEventListener('click',()=>{
   if(mode!=='owner'||pending||revision===null||sceneCommerce!==commerce||section.hidden||!section.contains(target))return;
   if(approvedScene&&id==='account-use'){openAccountUseOffer(target);return;}
   if(approvedScene&&id==='account-market'){openAccountMarketOffer(target);return;}
   selectOwnerPage(ownerPageFor(section));paint();
   target.setAttribute('tabindex','-1');target.focus({preventScroll:false});
  });
  links.append(link);
 }
 if(links.childElementCount)panel.append(links);
 panel.append(back(returnPage==='shop'?'返回店內':returnPage==='shelves'?'返回展示架':'返回倉庫'));panel.hidden=false;
 selectOwnerPage('item');paint();heading.focus({preventScroll:false});
}
function renderWarehouseRows(commerce,wh,shelfRows,sourceNavigation=null){
 const native=Boolean($('account-warehouse-layout'))&&approvedScene;
 wh.replaceChildren();
 const warehouse=commerce.warehouse;
 if(warehouse?.blocked){
  wh.append(element('p','商品埋在垃圾裡，找不到了。請先掃除。'));
 }else if(warehouse){
  if(!warehouse.types.some(t=>t.id===warehouseType))warehouseType=0;
  for(const storage of [true,false]){
   const rows=warehouse.rows.filter(r=>r.storage===storage&&(storage||warehouseType===0||r.typeId===warehouseType));
   if(native&&storage&&!rows.length)continue;
   if(native&&!storage&&wh.childElementCount){const rule=element('hr');rule.className='account-source-rule';wh.append(rule);}
   const heading=element('h4',(native?'● ':'')+(storage?'保管倉庫':'販賣倉庫'));if(native)heading.className='account-stock-title';wh.append(heading);
   if(!storage){
    const nav=element('nav');nav.className='warehouse-categories';nav.setAttribute('aria-label','販售商品分類');
    for(const t of [{id:0,name:'全'},...warehouse.types]){
     const button=element('button',warehouseType===t.id?'［'+t.name+'］':t.name);button.type='button';button.className='text-link';
     button.setAttribute('aria-pressed',String(warehouseType===t.id));button.dataset.stockType=String(t.id);
     if(native&&t.id){const icon=element('img');icon.src=streetArt('item-type'+t.id+'.png');icon.alt='';icon.width=icon.height=typeArt;button.prepend(icon);}
     button.addEventListener('click',()=>{
      if(mode!=='owner'||pending||revision===null)return;
      warehouseType=t.id;renderWarehouseRows(commerce,wh,shelfRows);paint();
      if(native)wh.querySelector('[data-stock-type="'+t.id+'"]')?.focus({preventScroll:true});
     });nav.append(button);
    }
    wh.append(nav);
    if(native){const rule=element('hr');rule.className='account-source-rule';wh.append(rule);}
   }
   if(!rows.length){const empty=element('p',native?'沒有庫存':'沒有庫存紀錄');if(native){empty.className='account-stock-empty';empty.setAttribute('role','status');}wh.append(empty);continue;}
   const headers=native?(storage?['名稱','標準價格','維護費','數量／最多','熟練']:['名稱','標準價格','維護費','數量／最大','銷售數／前期','熟練','展示','市價','供需平衡']):['名稱','標準價格','維持費','數量／最大','熟練'];
   if(!native){if(!storage)headers.push('本期／前期銷售數','陳列','相場','需求供給');headers.push('操作');}
   const cells=rows.map(r=>{
    const name=r.name??sourceItemName(r.itemId),actions=element('div');
    const renderActions=target=>{
     const discard=commerce.discardOffers?.find(o=>o.itemId===r.itemId&&o.owned===r.count);
     if(r.count>0&&discard&&allowsCommerceMutation(commerce,'discard'))commerceForm(target,discard.human?'解雇':'丟棄',(expectedRevision,count)=>api.discard({expectedRevision,itemId:r.itemId,count}),{options:discard.options,scale:sourceItemDetails[r.itemId]?.[0]??'',note:'（不會消耗時間）',commerce,action:'discard'});
     if(!storage&&r.count>0&&shelfRows.length&&allowsCommerceMutation(commerce,'showcase'))shelfForm(target,r,shelfRows,commerce);
    };
    if(!native)renderActions(actions);
    const detail=warehouse.marketItems?.find(m=>m.itemId===r.itemId&&m.count===r.count&&m.storage===r.storage);
    const nameCell=element('span',name);nameCell.setAttribute('data-account-item-id',String(r.itemId));
    if(r.count>0&&detail&&(!Object.hasOwn(r,'itemLink')||r.itemLink!==null)){
     const panel=element('details');panel.append(element('summary',name));
     const source=sourceItemDetails[r.itemId];
     panel.append(element('p','庫存：'+detail.count+(source?' '+source[0]:'')+'／'+detail.stockLimit),element('p','標準價格：'+moneyText(detail.standardPrice)),element('p','維持費：'+moneyText(detail.compiledCost)));
     if(source){const description=element('p','說明：');description.className='account-item-source-description';
      // The sole frozen markup is a literal B pair. Everything else is text, never HTML injection.
      for(const part of source[1].split(/(<B>[^<>]*<\/B>)/g)){if(!part)continue;const bold=/^<B>([^<>]*)<\/B>$/.exec(part);description.append(element(bold?'strong':'span',bold?bold[1]:part));}
      panel.append(description);
     }
     if(!detail.storage){
      panel.append(element('p','相場：'+(detail.marketPrice?moneyText(detail.marketPrice):'沒有販售店舖')));
      if(detail.marketPrice)panel.append(element('p','最低價：'+moneyText(detail.lowestPrice)+'／最高價：'+moneyText(detail.highestPrice)));
      panel.append(element('p',detail.balance.label+(detail.balance.percent===null?'':' '+detail.balance.percent+'%')));
     }
     const warning={'not-listable':'此商品無法販售。','no-sales':'此商品即使陳列也不會售出。','rare-sales':'此商品即使陳列也幾乎不會售出。'}[detail.saleWarning];
     if(warning)panel.append(element('p',warning));
     if(native){
      const full=element('button',name);full.type='button';full.className='account-full-item-link account-native-item-link text-link';
      full.addEventListener('click',()=>{
       const origin=sourceNavigation?.itemId===r.itemId&&sourceNavigation.focus?.isConnected?sourceNavigation:null;
       openAccountItemPage(commerce,r,detail,panel,renderActions,origin?.focus??full,origin?.page??'stock');
      });
      nameCell.replaceChildren(full);
     }else{
      if($('account-item-detail')){
       const full=element('button','完整商品詳細');full.type='button';full.className='account-full-item-link';
       full.hidden=!approvedScene;full.addEventListener('click',()=>openAccountItemPage(commerce,r,detail,panel,renderActions));panel.append(full);
      }
      nameCell.replaceChildren(panel);
     }
    }else if(native){
     // Unknown detail cannot become an invented detail page; preserve any
     // separately reviewed discard/showcase action in a compact fallback.
     renderActions(actions);
     if(actions.childElementCount){const fallback=element('details');fallback.append(element('summary','操作'),actions);nameCell.append(fallback);}
    }
    const xp=Object.hasOwn(r,'experiencePercent')?r.experiencePercent:(r.experience?Math.trunc(r.experience/10):null);
    // stock.cgi: goods whose fleet is away.
    if(r.count>0&&commerce.fleetsAtSea?.includes(r.itemId))nameCell.append('（出航中）');
    const result=[nameCell,moneyText(r.standardPrice),moneyText(r.compiledCost),r.count+'／'+r.stockLimit,xp===null?'':xp+'%'];
    if(!storage){
     const listings=(r.shelfListings??shelfRows.filter(s=>s.itemId===r.itemId)).map(s=>'架'+(s.shelf+1)+' '+moneyText(s.price)).join('、')||'—';
     let balance=r.balance.label+(r.balance.percent===null?'':' '+r.balance.percent+'%');
     if(native&&r.graphDisplay){
      const graph=element('span');graph.className='source-market-graph';graph.setAttribute('aria-label',r.graphDisplay.text);
      for(const seg of r.graphDisplay.segments){if(seg.kind==='text')graph.append(element('span',seg.text));else{const img=element('img');img.src='/assets/image/'+seg.asset;img.width=Math.max(0,seg.width);img.height=seg.height;img.alt='';graph.append(img);}}
      balance=graph;
     }
     if(native)result.splice(4,0,r.soldToday+'／'+r.soldYesterday);
     else result.push(r.soldToday+'／'+r.soldYesterday);
     result.push(listings,moneyText(r.marketPrice),balance);
    }
    return native?result:[...result,actions];
   });
   if(native){const wrap=element('div');wrap.className='account-stock-table-scroll';wrap.setAttribute('role','region');wrap.setAttribute('aria-label',storage?'保管倉庫表格':'販賣倉庫表格');wrap.tabIndex=0;tableRows(wrap,headers,cells);wh.append(wrap);}
   else tableRows(wh,headers,cells);
  }
 }
}
function renderWarehouseCommerce(commerce){
 const wh=$('account-warehouse-rows'),shelves=$('account-shelves-rows'),balance=$('account-balance-rows');
 wh.replaceChildren();shelves.replaceChildren();balance.replaceChildren();
 $('account-warehouse').hidden=!commerce.warehouse;
 $('account-shelves').hidden=!commerce.showcase;
 $('account-balance').hidden=!commerce.balance;
 const warehouse=commerce.warehouse,shelfRows=commerce.showcase?.rows??[];
 if(commerce.showcase)renderAccountShelves(shelves,commerce,approvedScene);
 renderWarehouseRows(commerce,wh,shelfRows);
 const b=commerce.balance;
 if(b){if(approvedScene)renderNativeAccountBalance(balance,commerce);else renderAccountBalance(balance,b);}
 renderAccountScene(commerce);
}
function renderAccountShelves(parent,commerce,native=false){
 const view=commerce.showcase,full=view.source==='r4-frozen-inc-sc-owner.v1',rows=view.rows;
 const mobile=full&&view.mobile===true;
 if(commerce.balance)parent.append(element('p','目前 '+rows.length+' 架，維持費 '+moneyText(commerce.balance.shelfMaintenance)));
 const remove=r=>{
  const button=element('button',mobile?'下架':'停止陳列');button.type='button';
  button.addEventListener('click',()=>{
   if(mode!=='owner'||pending||revision===null||!currentCommerce(commerce)||!allowsCommerceMutation(commerce,'showcase')||!button.isConnected)return;
   const expectedRevision=revision;
   void exclusive(()=>mutate(()=>api.showcase({expectedRevision,shelf:r.shelf,itemId:0,per:100,priceOverride:0}),'陳列'));
  });return button;
 };
 if(!full&&native){
  // The compact native DTO has only price and tax. Use the validated same-response
  // owner warehouse projection, including all-item detail for a filtered-out row.
  // Missing/blocked data remains blank; no default stock or sales is invented.
  const cells=rows.map(r=>{
   const name=element('span',r.itemId?sourceItemName(r.itemId):'無'),actions=element('div');
   if(!r.itemId)return ['架'+(r.shelf+1),name,'','','','','','',actions];
   name.setAttribute('data-account-item-id',String(r.itemId));
   const warehouse=commerce.warehouse;
    const stock=warehouse?.blocked===false?(warehouse.rows.find(w=>w.itemId===r.itemId)??warehouse.marketItems?.find(w=>w.itemId===r.itemId&&!w.storage)):undefined;
   // Frozen inc-sc links a displayed item only with positive stock. A compact
   // shelf must also have a matching reviewed warehouse detail before opening.
   if(accountSceneDetail(commerce,r.itemId)){
    const link=element('button',sourceItemName(r.itemId));link.type='button';link.className='text-link account-full-item-link account-shelf-item-link';
    link.addEventListener('click',()=>{
     if(pending||!currentCommerce(commerce)||!link.isConnected||!['shop','shelves'].includes(accountPage))return;
     openAccountSceneDetail(commerce,r.itemId,{itemId:r.itemId,page:accountPage,focus:link});
    });name.replaceChildren(link);
   }
   const count=field=>Number.isSafeInteger(stock?.[field])?String(stock[field])+(sourceItemDetails[r.itemId]?.[0]??''):'';
   const standard=Number.isSafeInteger(stock?.standardPrice)?moneyText(stock.standardPrice):'';
   const tax=r.tax===null?'':moneyText(r.tax)+(r.taxRate===null?'':'（稅率 '+r.taxRate+'%）');
   if(allowsCommerceMutation(commerce,'showcase'))actions.append(remove(r));
   return ['架'+(r.shelf+1),name,moneyText(r.price),standard,tax,count('count'),count('soldToday'),count('soldYesterday'),actions];
  });
  tableRows(parent,['架No.','商品名','售價','標準價格','販售稅'+view.taxModeLabel,'庫存數量','本期銷售數','前期銷售數','操作'],cells);
  // Frozen inc-sc uses per-cell labels on mobile. One actual DOM/handler set;
  // responsive presentation must not duplicate or hide the actual commands.
  const table=parent.lastElementChild;table.classList.add('account-compact-shelf-table');
  const labels=['售價:','標準:','稅額:','庫存:','本售:','昨售:'];
  for(const [i,r] of rows.entries()){
   const tr=table.rows[i+1];tr.classList.toggle('account-empty-shelf',r.itemId===0);
   if(r.itemId)for(const [j,label] of labels.entries())if(tr.cells[j+2].textContent)tr.cells[j+2].dataset.shelfMobileLabel=label;
  }
  return;
 }
 if(!full){
  for(const r of rows){
   const row=element('div');row.className='postal-field';
   const listing=r.itemId?'　'+moneyText(r.price)+'　販售稅 '+moneyText(r.tax)+(r.taxRate===null?'':'（'+r.taxRate+'%）'):'';
   const label=element('p','架'+(r.shelf+1)+'　'+sourceItemName(r.itemId)+listing);if(r.itemId)label.setAttribute('data-account-item-id',String(r.itemId));row.append(label);
   if(r.itemId&&allowsCommerceMutation(commerce,'showcase'))row.append(remove(r));parent.append(row);
  }
  return;
 }
 const cells=rows.map(r=>{
  const name=native&&r.itemId===0?'無':sourceItemName(r.itemId),nameCell=element('span',name),actions=element('div');
  if(r.itemId===0)return ['架'+(r.shelf+1),nameCell,'','','','','','',actions];
  nameCell.setAttribute('data-account-item-id',String(r.itemId));
  // A49 permits item navigation only while in stock. A real source detail must also be present.
  const detail=r.itemLink&&commerce.warehouse?.marketItems?.find(m=>m.itemId===r.itemId&&m.count===r.stock&&m.standardPrice===r.standardPrice);
  if(detail){
   const d=element('details');d.append(element('summary',name),element('p','標準價格：'+moneyText(detail.standardPrice)),
    element('p','庫存：'+detail.count+'／'+detail.stockLimit),element('p','維持費：'+moneyText(detail.compiledCost)));
   if(!detail.storage)d.append(element('p','相場：'+(detail.marketPrice===null?'沒有販售店舖':moneyText(detail.marketPrice))));
   nameCell.replaceChildren(d);
  }
  if(r.removeLink&&allowsCommerceMutation(commerce,'showcase'))actions.append(remove(r));
  const values=[moneyText(r.price),moneyText(r.standardPrice),moneyText(r.tax)+'（稅率 '+r.taxRate+'%）',...['stock','soldToday','soldYesterday'].map(field=>String(r[field])+(sourceItemDetails[r.itemId]?.[0]??''))];
  // Frozen inc-sc mobile uses per-cell source labels, not a desktop header.
  const labels=['售價:','標準:','稅額:','庫存:','本售:','昨售:'];
  return ['架'+(r.shelf+1),nameCell,...(mobile?values.map((v,i)=>labels[i]+v):values),actions];
 });
 tableRows(parent,mobile?[]:[native?'架No.':'棚No.','商品名','售價','標準價格','販售稅'+view.taxModeLabel,native?'庫存數量':'庫存數','本期銷售數','前期銷售數','操作'],cells);
}
function renderAccountBalance(parent,b){
 const full=b.source==='r4-frozen-inc-info-owner.v1';
 const common=[
  ['創業',b.foundedLabel],['職業',b.jobName],['爵位',b.dignityName+'（'+b.dignity+' pt）'],
  ['本期維持費',moneyText(b.accruedMaintenance)+' + '+moneyText(b.shelfMaintenance)],
  ['前期維持費',moneyText(b.previousMaintenance)],['前期販售稅',moneyText(b.previousTax)],
  ['基本販售稅率',b.baseTaxRate+'%'+b.taxModeLabel],['熟練度合計',b.totalExperiencePercent+'%'],['優勝次數',b.rankingCount+' 次']
 ];
 if(!full){tableRows(parent,['項目','資料'],common);return;}
 // Raw popularity/garbage values only: A49 does not yet carry the original messages.
 const rows=[['RANK',String(b.rankPosition)],['點數',String(b.point)],['人氣（來源數值）',String(b.rank)],['垃圾（來源數值）',String(b.garbage)],
  ['本期銷售額',moneyText(b.salesToday)],['本期支出',moneyText(b.payToday)]];
 if(b.mobile)rows.push(common[3],common[1]);
 else{
  rows.push(['前期銷售額',moneyText(b.salesYesterday)],['前期支出',moneyText(b.payYesterday)],['本期販售稅',moneyText(b.taxToday)],...common);
  if(b.guildFee!==null)rows.push(['公會會費（決算時徵收）',moneyText(b.guildFee.amount)+'／銷售額 '+b.guildFee.ratePercent+'%']);
 }
 tableRows(parent,['項目','資料'],rows);
}

 // Source balance.html, original compact identity and paired ledger table.
 // Render only the already validated commerce projection; no local ledger or graph calculation.
function renderNativeAccountBalance(parent,commerce){
 const b=commerce.balance,full=b.source==='r4-frozen-inc-info-owner.v1';
 const table=element('table');table.className='account-native-balance';table.setAttribute('aria-label','店舖情報');
 const title=element('tr'),name=element('th',(full?'RANK '+b.rankPosition+' ： ':'')+commerce.shop.shopName);
 name.colSpan=4;name.className='account-balance-name';title.append(name);table.append(title);
 const pair=(left,right=null)=>{
  const row=element('tr');
  const add=([key,value])=>{const label=element('th',key);label.setAttribute('scope','row');const cell=element('td');if(typeof value==='string')cell.textContent=value;else cell.append(value);row.append(label,cell);};
  add(left);if(right)add(right);else row.lastChild.colSpan=3;
  table.append(row);
 };
 const fee=['本期維持費',moneyText(b.accruedMaintenance)+' + '+moneyText(b.shelfMaintenance)];
 const job=['職業',b.jobName],dignity=['爵位',b.dignityName+'（'+b.dignity+' pt）'];
 pair(dignity,job);
 if(full)pair(['點數',String(b.point)],['資金',moneyText(commerce.shop.money)]);
 else pair(['資金',moneyText(commerce.shop.money)]);
 pair(['擁有時間',commerce.ownerClock.label],['創業',b.foundedLabel]);
 if(full){
  pair(['人氣',renderOwnerMetric('rank',b.rank,b.mobile)],['垃圾',renderOwnerMetric('clean',b.garbage,b.mobile)]);
  if(b.mobile){pair(['本期銷售額',moneyText(b.salesToday)],['本期支出',moneyText(b.payToday)]);pair(fee);parent.append(table);return;}
  pair(['本期銷售額',moneyText(b.salesToday)],['前期銷售額',moneyText(b.salesYesterday)]);
  pair(['本期支出',moneyText(b.payToday)],['前期支出',moneyText(b.payYesterday)]);
 }
 pair(fee,['前期維持費',moneyText(b.previousMaintenance)]);
 if(full)pair(['本期販售稅',moneyText(b.taxToday)],['前期販售稅',moneyText(b.previousTax)]);
 else pair(['前期販售稅',moneyText(b.previousTax)]);
 pair(['基本販售稅率',b.baseTaxRate+'%'+b.taxModeLabel],['熟練度合計',b.totalExperiencePercent+'%']);
 pair(['優勝次數',b.rankingCount+' 次']);
 if(full&&b.guildFee!==null)pair(['公會會費（決算時徵收）',moneyText(b.guildFee.amount)+'／銷售額 '+b.guildFee.ratePercent+'%']);
 parent.append(table);
}

function ownerView(shop,offer,clock,commerce){
 ownerId=shop.id;
 $('account-owner-name').textContent='店主：'+shop.ownerName;
 $('account-shop-name').textContent=approvedScene?shop.shopName:'店名：'+shop.shopName;
 $('account-money').textContent=(approvedScene?'':'資金：')+moneyText(shop.money);
 // shop.time is an absolute consumed-time marker, not an available duration.
 $('account-time').textContent=approvedScene?clock.label:'行動時間：'+clock.label+(offer?'（掃除可用 '+offer.availableHours+' 小時）':'');
 $('account-status-shop').textContent=shop.shopName;
 paintOwnerProfile(commerce);
 $('account-status-money').textContent=moneyText(shop.money);
 $('account-status-time').textContent=clock.label;
 sweepOffer=offer?(allowsCommerceMutation(commerce,'sweep')?offer:{...offer,canSweep:false}):null;
 $('account-sweep-section').hidden=!sweepOffer;
 $('account-sweep-title').textContent=approvedScene?'● 打掃':'● 掃除';
 $('account-sweep-preset-label').textContent=approvedScene?'●指定時間：':'時間指定 ';
 $('account-sweep-custom-label').textContent=approvedScene?'或者是 ':'或 ';
 sweep.querySelector('button[type=submit]').textContent=approvedScene?'進行清掃':'掃除';
 sweep.hidden=!sweepOffer?.canSweep;
 if(sweepOffer){
  const s=sweepOffer;
  $('account-sweep-advice').textContent=approvedScene?(s.garbageKg===0?'清潔人員：目前店內沒有明顯的垃圾。':'清潔人員：目前有相當於 '+s.garbageKg+' kg 的垃圾。\n大概需要 '+s.estimatedHours+' 小時才可以全部打掃完。'+(s.canSweep?'':'\n時間不足或掃除尚不可用。')):(s.garbageKg===0?'掃除顧問：目前店內沒有明顯的垃圾。':'掃除顧問：目前約有 '+s.garbageKg+' kg 垃圾，全部清理估計 '+s.estimatedHours+' 小時。'+(s.canSweep?'':' 時間不足或掃除尚不可用。'));
  const select=sweep.elements.preset;
  select.replaceChildren();
  for(const o of [{hours:0,label:'請選擇'},...s.options]){
   const option=document.createElement('option');option.value=String(o.hours);option.textContent=o.label;select.append(option);
  }
  sweep.elements.hours.value='';
 }
}
function hideOwner(){
 wisView=null;wisSent=false;wisMenuReceipt=null;const wf=$('account-wis-form');if(wf){wf.elements.to.replaceChildren();wf.elements.msg.value='';}
 clearAccountItemPage();renderAccountIdentityArtwork(null);
 shopEventRequest++;shopEventKey=null;const shopEvents=$('account-shop-events');if(shopEvents){shopEvents.hidden=true;shopEvents.replaceChildren();}
 for(const id of ['account-shop-rank','account-shop-popularity','account-shop-garbage']){const el=$(id);if(el){el.textContent='';const row=id==='account-shop-rank'?el:$(id+'-row');if(row)row.hidden=true;}}
 const title=$('account-shop-title');if(title)title.textContent='● 店內';const shelfTitle=$('account-shop-shelf-title');if(shelfTitle)shelfTitle.textContent='● 展示架';
 sceneCommerce=null;for(const id of ['account-scene-items','account-scene-gold','account-scene-bags'])$(id)?.replaceChildren();
 if($('account-scene-bags'))$('account-scene-bags').hidden=true;
 for(const id of ['account-status-shop','account-status-money','account-status-time','account-status-rank','account-status-point'])if($(id))$(id).textContent='';
 for(const id of ['account-status-rank','account-status-point','account-status-rank-label','account-status-point-label'])if($(id))$(id).hidden=true;
 if($('account-scene-empty'))$('account-scene-empty').hidden=true;
 streetListsRequest++;palaceRequest++;boardRequest++;dwarfRequest++;houseRequest++;mailRequest++;talkRequest++;arenaRequest++;guildRequest++;sceneryRequest++;hallRequest++;seaRequest++;armyRequest++;newsRequest++;topicRequest++;lordRequest++;homeRankingRequest++;
 for(const id of ['account-street-lists-panel','account-guest-street-lists-panel','account-survey-panel','account-palace-panel','account-requests-panel','account-dwarf-panel','account-mail-panel','account-board-panel','account-guild-panel','account-arena-panel','account-shop-letters','account-homes-panel','account-church-panel','account-owner-scenery-panel','account-hall-panel','account-dock-panel','account-tradehouse-panel','account-guest-scenery-panel','account-guest-church-panel','account-guest-tradehouse-panel','account-army-panel','account-guest-news-panel','account-owner-news-panel','account-owner-topic-panel','account-guest-home-top-panel','account-guest-lord-panel','account-owner-lord-panel']){const panel=$(id);if(panel){panel.hidden=true;panel.replaceChildren();}}
 publicMarketRequest++;const publicPanel=$('account-public-market-panel');if(publicPanel){publicPanel.hidden=true;publicPanel.replaceChildren();}
 const result=$('account-use-result');if(result){result.hidden=true;result.replaceChildren();}
 ownerId=null;warehouseType=0;accountUseSelection=null;accountMarketSelection=null;accountMarketReceipt=null;accountMarketDetails=new WeakMap();
 for(const id of ['market','use','warehouse','shelves','balance']){$('account-'+id).hidden=true;$('account-'+id+'-rows').replaceChildren();}

 sweepOffer=null;$('account-sweep-section').hidden=true;sweep.hidden=true;$('account-sweep-advice').textContent='';
 for(const id of ['account-owner-name','account-shop-name','account-money','account-time'])$(id).textContent='';
}
async function refresh(message=''){
 const previousOwner=ownerId,previousPage=accountPage;
 recoveryNeeded=false;mustRenew=false;mode='unknown';revision=null;closeAccountIconGallery();hideOwner();resetAccountLibrary();paint();
 if(unconfirmed)message=unconfirmed+' '+message;
 const status=await api.status();
 if(status.kind!=='ok'){notice(message+'未能確認帳號服務，操作已停用。');return;}
 sourceMenu=status.menu??null;
 const commerce=await api.commerce();
 if(commerce.kind==='ok'){revision=commerce.revision;mode='owner';accountPage=previousOwner===commerce.shop.id&&['shop','stock','use','shelves','sweep','balance','procedures','market','wis'].includes(previousPage)?previousPage:'shop';accountGroup=previousOwner===commerce.shop.id&&accountGroup===null?null:accountPages[accountPage][0];ownerView(commerce.shop,commerce.sweep,commerce.ownerClock,commerce);renderCommerce(commerce);renderWarehouseCommerce(commerce);await readWisForm(commerce);await showUnreadLetters();}
 else if(renewal&&commerce.kind==='denied'&&commerce.code==='OWNER_PASSWORD_CHANGE_REQUIRED'){
  // Neither a guest nor an owner yet: only the temporary password is open.
  revision=status.revision;mustRenew=true;notice('請先更換臨時密碼。');return;
 }
 else if(commerce.kind==='denied'&&commerce.code==='OWNER_SESSION_DENIED'){
  // The native main/commerce entry can commit a source Turn before denying
  // a guest. Use a subsequent read-only status, never the pre-Turn revision.
  const guestStatus=await api.status();
  if(guestStatus.kind!=='ok'){notice(message+'未能確認帳號服務，操作已停用。');return;}
  revision=guestStatus.revision;mode='guest';accountPage='shop';accountGroup='self';guestPage='home';await showNewsRanking('top',0,true);
 }
 notice(message+(mode==='unknown'?'未能確認登入狀態，操作已停用。':mode==='owner'?'已讀取伺服器店舖資料。':'請登入或登記店舖。'),(!message&&mode!=='unknown')||(approvedScene&&mode==='owner'&&message==='登入已由伺服器確認。'));
}
async function exclusive(fn){
 if(pending)return;pending=true;paint();
 try{await fn();}finally{pending=false;paint();}
}
function rejection(code){
 return code==='REVISION_CONFLICT'?'版本已變更，請重新讀取後再確認操作。':
   code==='OWNER_LOGIN_DENIED'?'登入遭伺服器拒絕。請先按「重新讀取帳號狀態」，確認訪客狀態後再輸入正確密碼。':'操作遭伺服器拒絕，請核對輸入及帳號狀態。';
}
const loginRefusals={LOGIN_SUSPENDED:()=>'這家店鋪休業中，由管理者設定，目前不能進入。休業期間不會因為沒有登入而閉店。',
 LOGIN_BLOCKED:reason=>'這家店鋪已被管理者凍結，目前不能進入。原因：'+reason,
 LOGIN_OVERLAP:()=>'剛才有另一家店的店主用相同的網路位址和瀏覽器登入，所以不能進入。如果是家人或室友共用網路，請聯絡管理者開放重複登錄。'};
const profileRefusals={PASSWORD_UNCHANGED:'新密碼和臨時密碼相同，請換一個。',DOCK_JOB_REQUIRED:'需要從事相關的職業才能使用碼頭。',DOCK_FLEET_AT_SEA:'無法修改出航中的船隊編制。',DOCK_TOO_MANY_SHIPS:'最多可以選擇 5個。',DOCK_SHIPS_NOT_OWNED:'選擇的船超過持有數量。',PEER_GONE:'商店可能已經關門了。',PEER_STALE:'商品與價格好像都改變了，請重新讀取商店街。',PEER_SELF:'無法購買自己商店的商品。',PEER_FULL:'倉庫已滿。',PEER_FUNDS:'資金不足。',PEER_TIME:'所需時間不足。',PEER_CEILING:'對方店鋪的資金已達上限，現在無法購買。',GUILD_MEMBER:'已經加入商會。',GUILD_DIGNITY:'創立商會需要 16 點以上的爵位。',GUILD_CODE:'商會代碼只能使用半形英文小寫，最多 10 個字。',GUILD_TAKEN:'已存在相同的商會代碼。',GUILD_FULL:'商會數量已達上限。',
 GUILD_FIELDS:'有項目尚未填寫。（「#」之後的文字不會保存。）',GUILD_RATE:'折扣增加率與會費費率請輸入 10～500 的整數。',GUILD_CHARACTERS:'內容包含無法使用的文字。商會首頁須以 http:// 或 https:// 開頭。',GUILD_UNINVITED:'沒有加入許可，或許可已經過期。',
 GUILD_NONE:'沒有加入商會。',GUILD_LEADER:'商會會長是無法退出商會的。',GUILD_STAFF:'只有商會會長或軍師可以使用。',GUILD_GONE:'這家店鋪已不存在或已離開商會。',GUILD_INVITED:'已經允許了。',GUILD_EMPTY:'沒有輸入訊息內容。',GUILD_LENGTH:'字數太多。',
 GUILD_REPEAT:'剛才已經發表過相同的訊息。',GUILD_FUNDS:'資金不足。捐款後店裡至少要留下 ￥100,000。',GUILD_TITLE:'沒有頭銜，無法執行。',GUILD_TIME:'所需時間不足，需要 3 小時。',GUILD_STRONG:'沒有提高的必要性。',GUILD_TARGET:'你不能攻擊那個商會。',GUILD_FORMING:'商會尚在組建中，請稍候。',
 USE_SAME_JOB:'目前已經是這個職業了。',USE_TEXT_REQUIRED:'請輸入文字。',USE_NOODLES_REQUIRED:'請先開發自己的原創麵。',USE_NO_JOB:'目前沒有專門職業的招牌可以卸下。',
 USE_POWER_REQUIRED:'店力沒有 100 以上，無法解放。',USE_TEXT_CHARACTERS:'文字不能包含半形逗號或換行。',USE_TEXT_TOO_LONG:'輸入的文字太多了。',USE_TOWN_EMPTY:'那座城市的產品已經快沒有庫存了，無法進行派遣。請變更派遣目的地。',USE_TOWN_CHARACTERS:'城市名稱使用了無法使用的文字。',USE_TOWN_EXISTS:'已經有一座同名的城市。請使用其他名稱。',
 PROFILE_FUNDS:'資金不足，改名需要 ￥50,000。',PROFILE_CHARACTERS:'內容包含無法使用的文字。',PROFILE_TOO_LONG:'字數太多：評論最多 36 字，店鋪名稱最多 20 字，店長名稱最多 12 字。',PROFILE_TOO_SHORT:'名稱太短：店鋪名稱至少 4 個字，店長名稱至少 2 個字。',PROFILE_DUPLICATE:'已經有相同的名稱。',PROFILE_CONFIRMATION:'要重新開店，請輸入 restart。',REQUEST_FUNDS:'資金不足，無法支付報酬或稅金。',REQUEST_STOCK:'您持有的商品數量不足。',REQUEST_CAPACITY:'一次只能提出一個委託。',REQUEST_VALUE:'委託與報酬的價值相差太多，任一方都不能超過另一方的兩倍。',
 REQUEST_GOODS:'這個物品無法委託或販售，或委託的數量超過持有上限。',REQUEST_GONE:'這個委託已經完成、取消或過期，請重新開啟委託所。',REQUEST_CEILING:'收下後的資金會超過上限，無法完成。',HOUSE_MARRIED:'偷吃是禁止的。',HOUSE_FUNDS:'沒有足夠的資金結婚。',HOUSE_SELF:'不能跟自己結婚啊。',HOUSE_TAKEN:'不能再選這位店主了。',HOUSE_GONE:'對象或求婚狀態已經改變，請重新開啟頁面。',HOUSE_BUILDING:'共用倉庫沒有足夠的資金興建房舍。',HOUSE_PLACE:'看來房子已經蓋好了。',HOUSE_EXPAND:'無法擴建，或擴建房屋所需資金不足。',HOUSE_SPACE:'沒有可存取的數量，或已經沒有存放空間了。',HOUSE_GOODS:'這個物品無法存放。',HOUSE_CEILING:'資金會超過上限，無法完成。',BOARD_MESSAGE:'沒有輸入訊息內容。',BOARD_SUBJECT:'請輸入標題。',BOARD_GONE:'要回覆的文章已經不在了，請重新開啟留言板。',MAIL_CAPACITY:'無法再傳送更多的信件了。請刪除已發送的信件。',MAIL_RECIPIENT:'不存在的店舖。',MAIL_EMPTY:'請輸入訊息內容。',MAIL_LENGTH:'標題最多 40 字，內容最多 400 字。',MAIL_GONE:'這封信已經刪除或過期，請重新開啟郵局。',DWARF_CAPACITY:'無法再寄送更多包裹。請先刪除不需要的宅急便。',DWARF_STOCK:'指定的商品已無庫存。',DWARF_VALUE:'商品的價值與金額相差太多，任一方都不能超過另一方的兩倍。',DWARF_FUNDS:'資金不足，無法支付貨款或稅金。',
 DWARF_GOODS:'這個物品無法寄送，或收件店鋪已不存在。',DWARF_GONE:'這個包裹已經處理過或過期，請重新開啟宅急便。',DWARF_SENDER:'寄件店鋪已不存在，無法接收，只能拒絕。',DWARF_CEILING:'對方的資金會超過上限，無法完成。',ARMY_CAPACITY:'你需要提高你的爵位才能僱傭士兵。',ARMY_FUNDS:'資金不足。',ARMY_TIME:'所需時間不足。',ARMY_NONE:'您沒有士兵可以解雇。',REBELLION_SOLDIERS:'士兵數量不足。',REBELLION_TIME:'所需時間不足。',REBELLION_UNAVAILABLE:'叛亂的狀況已經改變，請重新開啟傭兵所。',
 LORD_LEADER:'政治活動只有領主才可以進行。',LORD_RATE:'不管是什麼都太貴了。（稅率最高 40%）',LORD_BUDGET:'一次消耗那麼多經費是沒有意義的。（最多 ￥10,000,000）',LORD_REBELLION:'無法於叛亂期間進行。',LORD_FUNDS:'費用不足。',LORD_ARMY:'沒有足夠的士兵進行鎮壓。',LORD_QUANTITY:'請輸入人數。',LORD_TARGET:'請選擇目標店鋪。',LORD_RANK:'對那個店鋪進行鎮壓似乎沒有太大的意義。',PALACE_AUDIENCE:'點數不足，國王目前無法接見您。',PALACE_STOCK:'商品還沒有湊齊。',PROFILE_AGE:'創業後 3 小時內不能重新開店。',PROFILE_CLOSE_CONFIRMATION:'要關閉店鋪，請輸入 closeshop。'};
async function mutate(call,label){
 const result=await call();clearSecrets();
 if(result.kind==='ok'&&result.details&&result.details.shopId!==ownerId)result.kind='unknown';
 if(result.kind==='unknown'){
   mode='unknown';revision=null;hideOwner();
   unconfirmed=label+'結果未能確認，勿重送。讀取帳號狀態並不代表該次操作已確認。';
   notice(unconfirmed+' 請先重新讀取帳號狀態。');return;
 }
 // A refused setting changed nothing: keep the page, as the original error did.
 if(result.kind==='denied'&&Object.hasOwn(loginRefusals,result.code)){notice(loginRefusals[result.code](result.reason));return;}
 if(result.kind==='denied'&&profileRefusals[result.code]){notice(profileRefusals[result.code]);return;}
 if(result.kind==='denied'){
   mode='unknown';revision=null;hideOwner();
   notice(rejection(result.code),false,true);return;
 }
 // The shop is gone: nothing of this street is left to read as its owner.
 if(result.kind==='ok'&&result.details?.mode==='close'){
  mode='unknown';revision=null;hideOwner();notice('店鋪已經關閉。感謝您參與本遊戲。');if(platformStreet!==null)$('account-notice').append(' ',back());return;
 }
 const committedOwner=ownerId;
 await refresh(label+'已由伺服器確認。'+(label==='購買'&&result.details?' 已買進 '+result.details.purchasedCount+' 件，每件 '+moneyText(result.details.unitPrice)+'，合計 '+moneyText(result.details.totalPaid)+'。':label==='教堂'&&result.details?{new:' 已送出求婚。',agree:' 恭喜兩位結婚！',end:' 已取消求婚並取回資金。',dis:' 已拒絕求婚。',con:' 房子蓋好了。',more:' 房子已擴建。',plus:' 已存放'+(result.details.count?' '+result.details.count.toLocaleString('zh-TW'):'')+'。',minus:' 已取出'+(result.details.count?' '+result.details.count.toLocaleString('zh-TW'):'')+'。',divorce:' 已離婚。'}[result.details.house]:label==='宅急便'&&result.details?{new:' 包裹已寄出。',receive:' 已付款並領取貨物。',reject:' 已拒絕接收。',delete:' 已刪除寄出的包裹，未被接收的貨物已退回。'}[result.details.parcel]+(result.details.tax?'稅金 '+moneyText(result.details.tax)+'。':''):label==='傭兵所'&&result.details?' '+(result.details.personnel==='hire-army'?'已雇用 '+result.details.count+' 名士兵，支付 '+moneyText(result.details.cost):'已解雇 '+result.details.count+' 名士兵')+'，目前 '+result.details.soldiers+' 名。':label==='委託'&&result.details?{new:' 已提出委託。',plus:' 委託已完成，報酬已收下。',end:' 委託已取消，報酬物品已退回。',thank:' 已領取委託物品。'}[result.details.request]+(result.details.tax?'稅金 '+moneyText(result.details.tax)+'。':''):label==='使命交付'&&result.details?' 國王收下了商品，爵位經驗值增加 1，目前 '+result.details.dignity+'。':label==='掃除'&&result.details?' 實際掃除時數：'+result.details.effectiveHours+'；耗時 '+result.details.timeSpentSeconds+' 秒。':label==='進貨'&&result.details?' 實際進貨 '+result.details.purchasedCount+' 件，支付 '+moneyText(result.details.totalPaid)+'。':label==='使用'&&result.details?' 實際使用 '+result.details.effectiveCount+' 次。':(label==='丟棄'||label==='解雇')&&result.details?' 實際處理 '+result.details.discardedCount+'，剩餘 '+result.details.stockAfter+'。':label==='陳列'&&result.details?' 架 '+(result.details.shelf+1)+'：'+sourceItemName(result.details.displayedItemId)+'。':''));
 if(label==='密語'&&result.details?.suppressMenu===true&&mode==='owner'&&ownerId===committedOwner){selectOwnerPage('wis');wisSent=true;paint();}
 if(label==='進貨'&&result.details&&mode==='owner'&&ownerId===committedOwner)showAccountMarketReceipt(result);
 if(label==='使用'&&result.useResultStatus){
  const panel=$('account-use-result');
  if(result.useResultStatus==='available'&&panel&&mode==='owner'&&ownerId===committedOwner){
   panel.append(element('h3','● '+result.useResult.title),element('small','本次已提交版本：'+result.useResult.revision));
   for(const line of result.useResult.lines){
    // #78 callback uses literal source <br> separators; only split that
    // exact token, never parse HTML or execute any markup.
    const parts=(ownStreet||result.useResult.itemId===78)&&line.kind==='message'?line.text.split('<br>'):[line.text];
    for(const part of parts){
     // A discovery is shown beside its name, as the original result page does.
     const found=ownStreet?.discoveries&&Object.hasOwn(ownStreet.discoveries,part)?ownStreet.discoveries[part]:null;
     const picture=(name,width,height,className)=>{const art=element('img');art.src=streetArt(name);art.width=width;art.height=height;art.alt='';art.className='account-result-art '+className;panel.append(art);};
     if(found){picture('discover.png',150,36,'');picture('disc/'+found+'.png',60,80,'account-discovery-art');}
     if(ownStreet?.discoveries&&line.kind==='message'){
      if(atHarbor(part))picture('harbor.png',165,41,'');
      const scene=voyagePicture(part);if(scene)picture(...scene);
     }
     panel.append(element('p',part));
    }
   }
   panel.hidden=false;selectOwnerPage('use');
  }else notice($('account-notice').textContent+' 本次交易已提交；原版結果未能呈現，請勿重送。');
 }
}
// WIS form read is not the source menu boundary: it never consumes mail.
function validWisView(){return mode==='owner'&&currentCommerce(sceneCommerce)&&wisView?.kind==='ok'&&wisView.revision===revision&&wisView.shopId===ownerId;}
// The original menu of every page took the waiting whisper out of the mailbox.
// So does each menu step of the player here; polling and refresh() never do.
function paintWisMenu(){
 for(const id of ['account-settlement','account-guest-settlement'])if($(id))$(id).textContent=sourceMenu?.settlement??'';
 const panel=$('account-wis-menu'),button=$('account-wis-menu-read'),output=$('account-wis-menu-output');
 if(!panel||!button||!output)return;
 const available=validWisView()&&!wisSent;
 panel.hidden=!available;button.disabled=pending||!available;
 output.replaceChildren();
 const d=wisMenuReceipt;
 if(!available){output.hidden=true;return;}
 output.hidden=false;
 if(!d||d.shopId!==ownerId||!d.mailboxPresent){
  const names=sourceMenu?.activeShops??[];
  output.append(element('strong','活動中'),element('span',' > '),element('small',names.length?names.slice(0,4).join('， ')+(names.length>4?' 其他':''):'無'));return;
 }
 // Original WisRead selects present bytes, even an empty file. Only text
 // from the authenticated receipt is rendered; no innerHTML, markup or history.
 if(d.display.kind==='wis')output.append(element('strong',d.display.sender),element('span',' > '),element('strong',d.display.text));
 else output.append(element('span',d.display.text));
}
async function readWisMenu(quiet=false){
 if(pending||wisSent||!validWisView())return;
 const actor=ownerId,expectedRevision=revision;
 await exclusive(async()=>{
  const result=await api.wisMenu({expectedRevision,shopId:actor});
  // Nothing was handed over: the next menu step asks again.
  if(quiet&&result.kind==='denied')return;
  if(result.kind!=='ok'){
   mode='unknown';revision=null;hideOwner();
   if(result.kind==='denied')notice(rejection(result.code),false,true);
   else{unconfirmed='選單密語讀取結果未能確認，勿重送。讀取帳號狀態並不代表該次操作已確認。';notice(unconfirmed+' 請先重新讀取帳號狀態。');}
   return;
  }
  if(result.details.mailboxPresent){
   await refresh(quiet?'':'已由伺服器確認讀取選單密語。');
   if(mode!=='owner'||ownerId!==actor){
    notice('選單密語已由伺服器確認讀取，但目前帳號狀態未能確認。請勿重送。');return;
   }
  }
  if(mode==='owner'&&ownerId===actor)wisMenuReceipt=result.details;
 });
}
$('account-wis-menu-read')?.addEventListener('click',()=>void readWisMenu());
function paintWis(){
 paintWisMenu();
 const open=$('account-wis-open'),form=$('account-wis-form');if(!open||!form)return;
 const available=validWisView();open.disabled=pending||!available||wisSent;
 $('account-wis-content').hidden=!available||wisSent;
 $('account-wis-result').hidden=!wisSent;
 for(const control of form.querySelectorAll('input,select,button'))control.disabled=pending||!available||wisSent;
 $('account-wis-return').disabled=pending;
}
async function readWisForm(commerce){
 if(!$('account-wis-form'))return;
 const v=await api.wisForm();if(!currentCommerce(commerce))return;
 if(v.kind!=='ok'||v.revision!==revision||v.shopId!==ownerId)return;
 wisView=v;const select=$('account-wis-form').elements.to;select.replaceChildren();
 for(const o of v.recipientOptions){const option=element('option',o.value===-1?'－－對象選擇－－':o.label);option.value=String(o.value);select.append(option);}
}
$('account-wis-open')?.addEventListener('click',()=>{if(validWisView()&&!pending&&!wisSent)selectOwnerPage('wis');});
$('account-wis-return')?.addEventListener('click',()=>{if(mode==='owner'&&!pending){wisSent=false;paint();}});
$('account-wis-form')?.addEventListener('submit',e=>{
 e.preventDefault();if(pending||wisSent||!validWisView())return;
 const form=e.currentTarget,recipientId=Number(form.elements.to.value),message=form.elements.msg.value;
 if(recipientId<100||!wisView.recipientOptions.some(o=>o.value===recipientId)){notice('請選擇對象。');return;}
 // The source Query normalization and length rule are checked by the server.
 // No client-side rewrite, truncation or local mailbox is introduced.
 if(!message){notice('請輸入訊息。');return;}
 const expectedRevision=revision;
 void exclusive(()=>mutate(()=>api.wisSend({expectedRevision,recipientId,message}),'密語'));
});
login.addEventListener('submit',e=>{
 e.preventDefault();if(mode!=='guest'||pending)return;
 const data={ownerName:login.elements.ownerName.value,password:login.elements.password.value};
 void exclusive(()=>mutate(()=>api.login(data),'登入')).then(()=>{if(approvedScene)void readWisMenu(true);});
});
// The rules of new.cgi, told beside the field they concern. The server checks
// them again and knows the words the original does not allow.
function registrationProblem(d){
 const length=text=>[...text].length,characters=/[,:;\t\r\n<>&]/;
 if(!d.ownerName.trim()||d.ownerName==='0')return ['ownerName','請輸入名稱。'];
 if(length(d.ownerName)>12)return ['ownerName','名稱最多 12 個字。'];
 if(characters.test(d.ownerName))return ['ownerName','名稱不能使用 , : ; < > &'];
 if(length(d.shopName)<4)return ['shopName','店名至少要 4 個字。'];
 if(length(d.shopName)>20)return ['shopName','店名最多 20 個字。'];
 if(characters.test(d.shopName))return ['shopName','店名不能使用 , : ; < > &'];
 if(!Number.isSafeInteger(d.icon)||d.icon<1||d.icon>25)return ['icon','請選一個頭像。'];
 if(!/^[-A-Za-z0-9_]{1,12}$/.test(d.password)||d.password==='0')return ['password','密碼最多 12 個字，只能用英文、數字、- 和 _'];
 if(d.password===d.ownerName)return ['password','密碼不能和名稱相同。'];
 if(d.password!==d.confirmation)return ['confirmation','兩次輸入的密碼不同。'];
 return null;
}
const registrationRefusals={OWNER_NAME_EXISTS:['ownerName','這條街已經有人使用這個名稱，請換一個。'],SHOP_NAME_EXISTS:['shopName','這條街已經有相同的店名，請換一個。'],
 REGISTRATION_REJECTED:['ownerName','沒有開店成功。名稱或店名可能含有遊戲不允許的字詞，請換一個再試。'],
 REGISTRATION_IP_DENIED:[null,'這個網路位址在這條街已經有營業中的店舖，不能再開一家。'],REGISTRATION_CAPACITY_FULL:[null,'這條街已經客滿，請等有空位再來，或到其他街道開店。'],
 REVISION_CONFLICT:[null,'街道剛才有變動，還沒有開店。請再按一次「登記」。']};
function showRegistrationProblem(problem){
 for(const old of registration.querySelectorAll('.account-field-error'))old.remove();
 for(const field of registration.querySelectorAll('[aria-invalid]'))field.removeAttribute('aria-invalid');
 if(!problem)return;
 const [name,text]=problem,field=name===null?null:registration.elements[name],line=element('small',text);
 line.className='account-field-error';line.setAttribute('role','alert');
 if(field){field.setAttribute('aria-invalid','true');field.closest('label').append(line);}else registration.querySelector('button[type=submit]').before(line);
 line.scrollIntoView({block:'center'});
}
async function openPlatformShop({expectedRevision:_seen,...input}){
 const street={operatingStreetId:platformStreet};let result;
 try{
  // Another tab may have signed in as somebody else: the shop would be theirs.
  if((await platformWire('master')).accountId!==entry?.accountId){clearSecrets();showRegistrationProblem([null,'主帳號已經在其他分頁變更，還沒有開店。請重新整理頁面再試。']);return;}
  const {expectedRevision}=await platformWire('shop/registration-revision',street);
  result=await platformWire('shop/register',{...street,registration:{expectedRevision,...input}});
 }catch(error){
  if(error.status===401){globalThis.location.assign('/platform/login#open='+platformStreet);return;}
  if(error.message==='PLATFORM_STREET_PAUSED'){showRegistrationProblem([null,'這條街正在維護，還沒有開店。請稍後再試。']);return;}
  clearSecrets();showRegistrationProblem([null,'沒有收到結果，無法確認是否已經開店。請重新整理頁面查看，不要連續按「登記」。']);return;
 }
 if(result?.state==='denied'){showRegistrationProblem(registrationRefusals[result.code]??[null,'沒有開店成功（'+result.code+'）。']);return;}
 if(result?.state!=='committed'){clearSecrets();showRegistrationProblem([null,'沒有收到結果，無法確認是否已經開店。請重新整理頁面查看。']);return;}
 // The shop is there. Its owner just chose the password: go straight in.
 entry={...entry,owned:true};registration.reset();markChosenIcon();guestPage='home';closeAccountIconGallery();
 await mutate(()=>api.login({ownerName:input.ownerName,password:input.password}),'登入');
 if(mode==='owner')notice('開店完成，歡迎光臨！下次進入店舖時，請輸入剛才設定的名稱和密碼。');
}
registration.noValidate=true;
registration.addEventListener('submit',e=>{
 e.preventDefault();if(mode!=='guest'||pending||revision===null)return;
 const data={expectedRevision:revision,ownerName:registration.elements.ownerName.value,shopName:registration.elements.shopName.value,icon:Number(registration.elements.icon.value),
   password:registration.elements.password.value,confirmation:registration.elements.confirmation.value};
 const problem=registrationProblem(data);showRegistrationProblem(problem);if(problem)return;
 void exclusive(()=>platformStreet===null?mutate(()=>api.register(data),'登記'):openPlatformShop(data));
});
password.addEventListener('submit',e=>{
 e.preventDefault();if(mode!=='owner'||pending||revision===null)return;
 const data={expectedRevision:revision,password:password.elements.password.value,confirmation:password.elements.confirmation.value};
 void exclusive(()=>mutate(()=>api.changePassword(data),'變更密碼'));
});
renewal?.addEventListener('submit',e=>{
 e.preventDefault();if(!mustRenew||pending||revision===null)return;
 const [first,second]=['password','confirmation'].map(name=>renewal.elements[name].value);
 if(first!==second||/[^-A-Za-z0-9_]/.test(first)){clearSecrets();notice(first!==second?'兩次輸入的新密碼不同，密碼沒有變更。':'密碼只能使用英文字母、數字、- 或 _，密碼沒有變更。');return;}
 void exclusive(()=>mutate(()=>api.changePassword({expectedRevision:revision,password:first,confirmation:second}),'變更密碼'));
});
// user.cgi settings. The random choice is made for the form, as in the original.
function paintOwnerProfile(commerce){
 const panel=$('account-profile'),profile=commerce?.ownerProfile;if(!panel)return;
 panel.hidden=!profile;if($('account-shop-comment'))$('account-shop-comment').textContent=profile?.comment??'';
 if(!profile)return;
 const form=m=>panel.querySelector('[data-profile-mode="'+m+'"]'),icons=form('icon').elements.value;
 form('comment').elements.value.value=profile.comment;const shopComment=$('account-shop-comment-form');if(shopComment){shopComment.hidden=!approvedScene;shopComment.elements.value.value=profile.comment;$('account-shop-comment').hidden=approvedScene;}form('shopname').elements.value.value='';form('owname').elements.value.value='';form('restart').elements.value.value='';if(form('close'))form('close').elements.value.value='';
 icons.replaceChildren();
 for(const [value,text] of [[1+Math.floor(Math.random()*25),'隨機'],...Array.from({length:25},(_,i)=>[i+1,'圖像'+(i+1)])]){const o=element('option',text);o.value=String(value);icons.append(o);}
 icons.selectedIndex=0;$('account-profile-icon').hidden=true;
}
$('account-profile')?.addEventListener('change',e=>{
 const icons=e.target;if(icons.form?.dataset.profileMode!=='icon')return;
 const img=$('account-profile-icon');img.hidden=icons.selectedIndex<1;if(!img.hidden)img.src='/assets/image/kao/kao'+icons.value+'.png';
});
for(const host of ['account-profile','account-shop-comment-form'])$(host)?.addEventListener('submit',e=>{
 e.preventDefault();if(mode!=='owner'||pending||revision===null||!currentCommerce(sceneCommerce)||!allowsCommerceMutation(sceneCommerce,'profile'))return;
 const profileMode=e.target.dataset.profileMode,raw=e.target.elements.value.value,expectedRevision=revision;
 void exclusive(()=>mutate(()=>api.profile({expectedRevision,mode:profileMode,value:profileMode==='icon'?Number(raw):raw}),{comment:'變更評論',icon:'變更頭像',shopname:'店鋪改名',owname:'店長改名',restart:'重新開店',close:'關店'}[profileMode]));
});
sweep.addEventListener('submit',e=>{
 e.preventDefault();if(mode!=='owner'||pending||revision===null||sweepOffer?.canSweep!==true||!currentCommerce(sceneCommerce)||!allowsCommerceMutation(sceneCommerce,'sweep'))return;
 const typed=sweep.elements.hours.value.trim();
 const raw=typed||sweep.elements.preset.value;
 if(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw))||Number(raw)<1){
  notice('請指定正整數掃除時數。');return;
 }
 const requestedHours=Number(raw);
 if(!typed&&!sweepOffer.options.some(o=>o.hours===requestedHours))return;
 const expectedRevision=revision;
 void exclusive(()=>mutate(()=>api.sweep({expectedRevision,requestedHours}),'掃除'));
});
$('account-logout').addEventListener('click',()=>{if(mode==='owner'&&!pending)void exclusive(()=>mutate(()=>api.logout(),'登出'));});
$('account-refresh').addEventListener('click',()=>void exclusive(()=>refresh()));
for(const id of ['account-street-lists-open','account-guest-street-lists-open']){const open=$(id);if(open)open.addEventListener('click',()=>void showStreetLists());}
for(const id of ['account-survey-open','account-guest-survey-open'])$(id)?.addEventListener('click',()=>void showMarketSurvey());
for(const id of ['account-guest-news-open','account-owner-news-open'])$(id).addEventListener('click',()=>void showNews());
$('account-owner-topic-open').addEventListener('click',()=>void showNews(true));
for(const id of ['account-guest-lord-open','account-owner-lord-open'])$(id).addEventListener('click',()=>void showLord());
const armyOpen=$('account-army-open');if(armyOpen)armyOpen.addEventListener('click',()=>void showArmy());
const palaceOpen=$('account-palace-open');for(const id of ['account-guest-scenery-open','account-owner-scenery-open'])$(id)?.addEventListener('click',()=>void showScenery());$('account-dock-open')?.addEventListener('click',()=>void showDock());for(const id of ['account-tradehouse-open','account-guest-tradehouse-open'])$(id)?.addEventListener('click',()=>void showTradeHouse());$('account-hall-open')?.addEventListener('click',()=>void showNoodleHall());$('account-guest-church-open')?.addEventListener('click',()=>void showGuestChurch());for(const page of ['homes','church'])$('account-'+page+'-open')?.addEventListener('click',()=>void showHouses(page));$('account-board-open')?.addEventListener('click',()=>void showBoard());$('account-guild-open')?.addEventListener('click',()=>void showGuild());$('account-arena-open')?.addEventListener('click',()=>void showArena());$('account-mail-open')?.addEventListener('click',()=>void showMail());$('account-dwarf-open')?.addEventListener('click',()=>void showDwarf());$('account-requests-open')?.addEventListener('click',()=>void showRequests());if(palaceOpen)palaceOpen.addEventListener('click',()=>void showPalace());
const publicMarketOpen=$('account-public-market-open');if(publicMarketOpen)publicMarketOpen.addEventListener('click',()=>void showPublicMarket());
const libraryOpen=$('account-library-open');if(libraryOpen)libraryOpen.addEventListener('click',()=>void showAccountLibrary());
for(let i=1;i<=25;i++){
 const option=document.createElement('option');option.value=String(i);option.textContent='頭像'+i;
 registration.elements.icon.append(option);
}
// icon.html: source order 1..25, five columns, 48px portraits. A portrait
// chooses itself in the form it belongs to; the original select stays too.
function closeAccountIconGallery(restoreFocus=false){
 const panel=$('account-icon-list'),trigger=$('account-icons');
 if(!panel||!trigger)return;
 panel.hidden=true;trigger.setAttribute('aria-expanded','false');
 if(restoreFocus&&!trigger.disabled)trigger.focus({preventScroll:true});
}
function fillIconGallery(grid){
 if(!grid.children.length)for(let i=1;i<=25;i++){
   const cell=element('button');cell.type='button';cell.className='account-icon-cell';cell.dataset.iconId=String(i);cell.setAttribute('aria-label','頭像 '+i);
   const label=element('span',String(i));const image=element('img');
   image.alt='';image.width=48;image.height=48;
   image.src='/assets/image/kao/kao'+i+'.png';cell.append(label,image);grid.append(cell);
 }
 markChosenIcon();
}
const iconFields=()=>[['account-icon-grid',registration.elements.icon],['account-profile-icon-grid',document.querySelector('[data-profile-mode="icon"]')?.elements.value]];
function markChosenIcon(){
 for(const [id,field] of iconFields())for(const cell of $(id)?.children??[])cell.setAttribute('aria-pressed',String(field?.value===cell.dataset.iconId));
}
for(const [id,field] of iconFields()){
 $(id)?.addEventListener('click',event=>{const cell=event.target.closest('.account-icon-cell');if(!cell||!field||field.disabled)return;field.value=cell.dataset.iconId;markChosenIcon();});
 field?.addEventListener('change',markChosenIcon);
}
function showIconGallery(){
 fillIconGallery($('account-icon-grid'));$('account-icon-list').hidden=false;$('account-icons').setAttribute('aria-expanded','true');
}
$('account-icons').addEventListener('click',()=>{
 if(mode!=='guest'||pending)return;
 if(!$('account-icon-list').hidden){closeAccountIconGallery(true);return;}
 showIconGallery();
 $('account-icon-title').focus({preventScroll:true});
});
$('account-profile-icons')?.addEventListener('click',()=>{
 const grid=$('account-profile-icon-grid');fillIconGallery(grid);grid.hidden=!grid.hidden;$('account-profile-icons').setAttribute('aria-expanded',String(!grid.hidden));
});
$('account-icon-close')?.addEventListener('click',()=>{if(!pending&&mode==='guest')closeAccountIconGallery(true);});
$('account-icon-list')?.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pending&&mode==='guest'){e.preventDefault();closeAccountIconGallery(true);}});
void readEntry().then(()=>exclusive(()=>refresh())).then(resumeRegistration);
