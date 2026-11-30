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
 $('account-logout').disabled=pending||mode!=='owner';
 $('account-refresh').disabled=pending;
}
function ownerView(shop,offer,clock){
 ownerId=shop.id;
 $('account-owner-name').textContent='店主：'+shop.ownerName;
 $('account-shop-name').textContent='店名：'+shop.shopName;
 $('account-money').textContent='資金：'+shop.money.toLocaleString('zh-TW')+' G';
 // shop.time is an absolute consumed-time marker, not an available duration.
 $('account-time').textContent=clock.label+(offer?'（掃除可用 '+offer.availableHours+' 小時）':'');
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
 sweepOffer=null;$('account-sweep-section').hidden=true;sweep.hidden=true;$('account-sweep-advice').textContent='';
 for(const id of ['account-owner-name','account-shop-name','account-money','account-time'])$(id).textContent='';
}
async function refresh(message=''){
 mode='unknown';revision=null;hideOwner();paint();
 if(unconfirmed)message=unconfirmed+' '+message;
 const status=await api.status();
 if(status.kind!=='ok'){notice(message+'未能確認帳號服務，操作已停用。');return;}
 const commerce=await api.commerce();
 if(commerce.kind==='ok'){revision=commerce.revision;mode='owner';ownerView(commerce.shop,commerce.sweep,commerce.ownerClock);}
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
 await refresh(label+'已由伺服器確認。'+(label==='掃除'&&result.details?' 實際掃除時數：'+result.details.effectiveHours+'；耗時 '+result.details.timeSpentSeconds+' 秒。':''));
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
