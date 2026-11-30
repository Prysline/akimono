import {createAccountEntryClient} from './account-entry-client.js';
const api=createAccountEntryClient();
const $=id=>document.getElementById(id);
const login=$('account-login'),registration=$('account-register'),password=$('account-password');
const sweep=$('account-sweep');
let revision=null,mode='unknown',pending=false,unconfirmed='',sweepOffer=null,ownerId=null;
const notice=message=>$('account-notice').textContent=message;
function clearSecrets(){
 for(const f of [login,registration,password])for(const input of f.querySelectorAll('input[type=password]'))input.value='';
}
function paint(){
 $('account-guest').hidden=mode!=='guest';
 $('account-owner').hidden=mode!=='owner';
 for(const f of [login,registration])for(const input of f.querySelectorAll('input,select,button'))input.disabled=pending||mode!=='guest';
 for(const input of password.querySelectorAll('input,button'))input.disabled=pending||mode!=='owner';
 for(const input of sweep.querySelectorAll('input,select,button'))input.disabled=pending||mode!=='owner'||sweepOffer?.canSweep!==true;
 for(const id of ['account-market-rows','account-use-rows'])
  for(const input of $(id).querySelectorAll('input,select,button'))input.disabled=pending||mode!=='owner';
 $('account-logout').disabled=pending||mode!=='owner';
 $('account-refresh').disabled=pending;
}

function element(tag,text){
 const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;
}
function positive(raw){
 return /^\d+$/.test(raw)&&Number.isSafeInteger(Number(raw))&&Number(raw)>0?Number(raw):null;
}
function commerceForm(row,label,submit,{options=[],single=false,max=null}={}){
 const f=element('form');f.method='post';f.className='inline-form';
 const select=element('select'),input=element('input'),button=element('button',label);
 if(options.length){
  for(const o of [{count:0,label:'請選擇'},...options]){
   const opt=element('option',o.label);opt.value=String(o.count);select.append(opt);
  }
  select.setAttribute('aria-label','數量選擇');f.append(select);
 }
 if(!single){
  input.inputMode='numeric';input.size=7;input.setAttribute('aria-label','自訂數量');f.append(input);
 }
 button.type='submit';f.append(button);row.append(f);
 f.addEventListener('submit',e=>{
  e.preventDefault();if(mode!=='owner'||pending||revision===null)return;
  const count=single?1:positive(input.value.trim()||select.value||'');
  if(count===null||(max!==null&&count>max)){notice('請指定有效的正整數數量。');return;}
  if(!single&&!input.value.trim()&&options.length&&!options.some(o=>o.count===count))return;
  const expectedRevision=revision;
  void exclusive(()=>mutate(()=>submit(expectedRevision,count),label));
 });
}
function renderCommerce(commerce){
 const market=$('account-market-rows'),uses=$('account-use-rows');
 market.replaceChildren();uses.replaceChildren();
 $('account-market').hidden=!Array.isArray(commerce.marketOffers);
 $('account-use').hidden=!Array.isArray(commerce.useOffers);
 // Keep source order and current zero-based market shelf; no cached price.
 const offers=commerce.marketOffers?.filter(o=>o.marketStock>0)??[];
 if(!offers.length&&Array.isArray(commerce.marketOffers))market.append(element('p','目前市場沒有商品。'));
 for(const o of offers){
  const row=element('div');row.className='postal-field';
  row.append(element('p',o.name+'　@'+(o.price===null?'未有正式報價':o.price+' G')+'　剩餘 '+o.marketStock+'　持有 '+o.owned));
  market.append(row);
  if(!o.canBuy||o.price===null||o.shelf===null||o.form?.available===false){
   row.append(element('p',o.form?.reason??o.reason??'目前無法購買'));continue;
  }
  if(!o.form)row.append(element('small','數量預設選項尚無來源介面，請使用自訂數量。'));
  commerceForm(row,'進貨',(expectedRevision,requestedCount)=>api.buy({expectedRevision,itemId:o.itemId,requestedCount,marketShelf:o.shelf,expectedPrice:o.price}),
    {options:o.form?.options??[]});
 }
 for(const o of commerce.useOffers??[]){
  const row=element('div');row.className='postal-field';
  row.append(element('p',o.itemName+'：'+o.useName+'　持有 '+o.owned+'　費用 '+o.moneyPerUse+' G／次　時間 '+o.timePerUseSeconds+' 秒／次'));
  uses.append(row);
  const reviewed=o.itemId===79&&o.useId<=4||o.itemId===63&&o.useId<=7||o.itemId===13&&o.useId<=1;
  if(!reviewed||!o.canUse||o.maxUseCount<1){row.append(element('p',o.reason??'目前無法使用'));continue;}
  row.append(element('p','最大回數：'+o.maxUseCount));
  commerceForm(row,'使用',(expectedRevision,requestedCount)=>
    (o.itemId===79?api.gift:api.use)({expectedRevision,itemId:o.itemId,useId:o.useId,requestedCount}),
    {single:o.singleUseOnly,max:o.maxUseCount});
 }
}
function ownerView(shop,offer){
 ownerId=shop.id;
 $('account-owner-name').textContent='店主：'+shop.ownerName;
 $('account-shop-name').textContent='店名：'+shop.shopName;
 $('account-money').textContent='資金：'+shop.money.toLocaleString('zh-TW')+' G';
 // shop.time is an absolute consumed-time marker, not an available duration.
 $('account-time').textContent=offer?'可用行動時間（整小時）：'+offer.availableHours:'行動時間尚無可顯示契約';
 sweepOffer=offer??null;
 $('account-sweep-section').hidden=!sweepOffer;
 sweep.hidden=!sweepOffer?.canSweep;
 if(sweepOffer){
  const s=sweepOffer;
  $('account-sweep-advice').textContent=s.garbageKg===0?'掃除顧問：目前店內沒有明顯的垃圾。':
   '掃除顧問：目前約有 '+s.garbageKg+' kg 垃圾，全部清理估計 '+s.estimatedHours+' 小時。'+(s.canSweep?'':' 時間不足或掃除尚不可用。');
  const select=sweep.elements.preset;
  select.replaceChildren();
  for(const o of [{hours:0,label:'請選擇'},...s.options]){
   const option=document.createElement('option');option.value=String(o.hours);option.textContent=o.label;select.append(option);
  }
  sweep.elements.hours.value='';
 }
}
function hideOwner(){
 ownerId=null;
 for(const id of ['market','use']){$('account-'+id).hidden=true;$('account-'+id+'-rows').replaceChildren();}

 sweepOffer=null;$('account-sweep-section').hidden=true;sweep.hidden=true;$('account-sweep-advice').textContent='';
 for(const id of ['account-owner-name','account-shop-name','account-money','account-time'])$(id).textContent='';
}
async function refresh(message=''){
 mode='unknown';revision=null;hideOwner();paint();
 if(unconfirmed)message=unconfirmed+' '+message;
 const status=await api.status();
 if(status.kind!=='ok'){notice(message+'未能確認帳號服務，操作已停用。');return;}
 const commerce=await api.commerce();
 if(commerce.kind==='ok'){revision=commerce.revision;mode='owner';ownerView(commerce.shop,commerce.sweep);renderCommerce(commerce);}
 else if(commerce.kind==='denied'&&commerce.code==='OWNER_SESSION_DENIED'){revision=status.revision;mode='guest';}
 notice(message+(mode==='unknown'?'未能確認登入狀態，操作已停用。':mode==='owner'?'已讀取伺服器店舖資料。':'請登入或登記店舖。'));
}
async function exclusive(fn){
 if(pending)return;pending=true;paint();
 try{await fn();}finally{pending=false;paint();}
}
function rejection(code){
 return code==='REVISION_CONFLICT'?'版本已變更，請重新讀取後再確認操作。':
   code==='OWNER_LOGIN_DENIED'?'登入遭伺服器拒絕。':'操作遭伺服器拒絕，請核對輸入及帳號狀態。';
}
async function mutate(call,label){
 const result=await call();clearSecrets();
 if(result.kind==='ok'&&result.details&&result.details.shopId!==ownerId)result.kind='unknown';
 if(result.kind==='unknown'){
   mode='unknown';revision=null;hideOwner();
   unconfirmed=label+'結果未能確認，勿重送。讀取帳號狀態並不代表該次操作已確認。';
   notice(unconfirmed+' 請先重新讀取帳號狀態。');return;
 }
 if(result.kind==='denied'){
   mode='unknown';revision=null;hideOwner();
   notice(rejection(result.code));return;
 }
 await refresh(label+'已由伺服器確認。'+(label==='掃除'&&result.details?' 實際掃除時數：'+result.details.effectiveHours+'；耗時 '+result.details.timeSpentSeconds+' 秒。':label==='進貨'&&result.details?' 實際進貨 '+result.details.purchasedCount+' 件，支付 '+result.details.totalPaid+' G。':label==='使用'&&result.details?' 實際使用 '+result.details.effectiveCount+' 次。':''));
}
login.addEventListener('submit',e=>{
 e.preventDefault();if(mode!=='guest'||pending)return;
 const data={ownerName:login.elements.ownerName.value,password:login.elements.password.value};
 void exclusive(()=>mutate(()=>api.login(data),'登入'));
});
registration.addEventListener('submit',e=>{
 e.preventDefault();if(mode!=='guest'||pending||revision===null)return;
 const icon=Number(registration.elements.icon.value);if(!Number.isSafeInteger(icon)||icon<1||icon>25)return;
 const data={expectedRevision:revision,ownerName:registration.elements.ownerName.value,shopName:registration.elements.shopName.value,icon,
   password:registration.elements.password.value,confirmation:registration.elements.confirmation.value};
 void exclusive(()=>mutate(()=>api.register(data),'登記'));
});
password.addEventListener('submit',e=>{
 e.preventDefault();if(mode!=='owner'||pending||revision===null)return;
 const data={expectedRevision:revision,password:password.elements.password.value,confirmation:password.elements.confirmation.value};
 void exclusive(()=>mutate(()=>api.changePassword(data),'變更密碼'));
});
sweep.addEventListener('submit',e=>{
 e.preventDefault();if(mode!=='owner'||pending||revision===null||sweepOffer?.canSweep!==true)return;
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
for(let i=1;i<=25;i++){
 const option=document.createElement('option');option.value=String(i);option.textContent='圖片'+i;
 registration.elements.icon.append(option);
}
$('account-icons').addEventListener('click',()=>{
 const list=$('account-icon-list');list.hidden=!list.hidden;
 if(list.children.length)return;
 for(let i=1;i<=25;i++){
   const label=document.createElement('span');label.textContent='圖片'+i+' ';
   const image=document.createElement('img');image.alt='';image.width=48;image.height=48;
   // The approved owner image manifest is the only source for these IDs.
   image.src='/assets/image/kao/kao'+i+'.png';label.append(image);list.append(label);
 }
});
void exclusive(()=>refresh());
