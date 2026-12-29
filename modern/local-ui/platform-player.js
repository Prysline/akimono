import {createShopRegistrationForm} from './shop-registration.js';
// Presentation only. E owns identity, selection, binding and reconciliation.
const notice=document.querySelector('#notice');
const say=message=>{notice.textContent=message};
// The goods and rules a street runs, by its settings version.
const streetLabel=row=>{const name={'standard-street-source-v1':'標準街','uron-street-source-v1':'烏龍麵街','watlas-street-source-v1':'海商街'}[row.settingsVersionId];return row.operatingStreetId+(name?'（'+name+'）':'')};
async function wire(path,body){
 const response=await fetch('/api/platform/'+path,{
  method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',
  ...(body===undefined?{}:{headers:{'Content-Type':'application/json','X-Akimono-Csrf':'1'},body:JSON.stringify(body)})
 });
 const data=await response.json();
 if(!response.ok)throw Object.assign(new Error(typeof data?.code==='string'?data.code:'PLATFORM_REQUEST_FAILED'),{status:response.status,wait:Number(response.headers.get('Retry-After'))||0});
 return data;
}
function failure(error){
 if(error.message==='MASTER_PASSWORD_CHANGE_REQUIRED'){location.replace('/platform/password');return}
 if(error.status===401&&['/platform/streets','/platform/password'].includes(location.pathname)){location.replace('/platform/login');return}
 if(error.message==='MASTER_PASSWORD_WAIT'){say('這個帳號連續輸入錯誤的密碼，請等 '+Math.ceil((error.wait||60)/60)+' 分鐘再試。');return}
 if(error.message==='INVALID_MASTER_LOGIN'){say('主帳號或密碼不正確。');return}
 if(error.message==='MASTER_LOGIN_UNAVAILABLE'){say('這個帳號已經有人使用，請換一個。');return}
 if(error.message==='INVALID_MASTER_CREDENTIALS'){say('帳號或密碼不符合規則，沒有登記。帳號為 3–64 個字元，以英文字母開頭，只能使用英文、數字和 . _ -；密碼至少 8 個字元。');return}
 say('操作未完成：'+(error.status?error.message:'連線或回應異常。請先查核狀態，勿自動重送。'));
}
// Account names are kept in small letters; the page says which characters fit.
function guideLoginName(field){
 const check=()=>{field.setCustomValidity('');if(field.value&&!field.validity.valid)field.setCustomValidity('帳號為 3–64 個字元，以英文字母開頭，只能使用英文、數字和 . _ -。')};
 field.addEventListener('input',check);
 field.addEventListener('change',()=>{field.value=field.value.toLowerCase();check()});
 check();
}
const form=document.querySelector('#credentials');
if(form){
 guideLoginName(form.elements.loginName);
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=form.querySelector('button');if(button.disabled)return;
  button.disabled=true;say('');
  const fields=new FormData(form),credentials={loginName:fields.get('loginName'),password:fields.get('password')};
  form.elements.password.value='';
  try{
   if(location.pathname==='/platform/register'){
    await wire('master/register',credentials);location.assign('/platform/login');
   }else{
    await wire('master/login',credentials);location.assign('/platform/streets');
   }
  }catch(error){failure(error)}finally{button.disabled=false}
 });
 form.querySelector('button').disabled=false;
}
const change=document.querySelector('#change-password');
if(change){
 const button=change.querySelector('button');
 const reasons={MASTER_PASSWORD_DENIED:'目前密碼不正確，密碼沒有更改。',MASTER_PASSWORD_UNCHANGED:'新密碼和目前密碼相同，請換一個。',
  MASTER_PASSWORD_CHANGE_CONFLICT:'帳號狀態剛剛有變動，密碼沒有更改，請重新登入後再試。',INVALID_MASTER_PASSWORD_CHANGE:'新密碼不符合規則，密碼沒有更改。',
  PLATFORM_AUTH_RATE_LIMIT:'目前驗證密碼的人太多，請一分鐘後再試。',MASTER_AUTH_BUSY:'目前登入人數較多，請稍後再試。'};
 change.addEventListener('submit',async event=>{
  event.preventDefault();
  if(button.disabled)return;
  const fields=new FormData(change),newPassword=fields.get('newPassword');
  if(newPassword!==fields.get('confirmation')){say('兩次輸入的新密碼不同，密碼沒有更改。');return}
  button.disabled=true;say('');change.reset();
  try{
   await wire('master/password',{currentPassword:fields.get('currentPassword'),newPassword});
   say('密碼已更改，其他裝置上的主帳號已登出。');
  }catch(error){
   if(reasons[error.message])say(reasons[error.message]);
   else if(error.status)failure(error);
   else say('沒有收到結果，無法確認密碼是否已更改。請重新登入，先試新密碼，再試舊密碼。');
  }finally{button.disabled=false}
 });
 // Only a signed-in account can use this page; others go to the login page.
 wire('master').then(me=>{button.disabled=false;if(me.passwordChangeRequired)say('你用的是管理者給的臨時密碼。請先換成自己的密碼，才能繼續使用。')},failure);
}
const streets=document.querySelector('#streets');
if(streets){
 const selection=document.querySelector('#selection'),binding=document.querySelector('#binding'),reconcile=document.querySelector('#reconcile'),enter=document.querySelector('#enter-shop'),logout=document.querySelector('#logout');
 let selected=null,busy=false,activeAccountId=null,restoring=false;
 const registration=createShopRegistrationForm({container:selection,submit:registerObserved});
 const identityLabel=document.querySelector('#identity');
 const validAccount=id=>typeof id==='string'&&/^account-[a-z0-9][a-z0-9-]{0,62}$/.test(id);
 function clear(){selected=null;selection.hidden=true;binding.textContent='';reconcile.hidden=true;enter.hidden=true;enter.removeAttribute('href');registration.clear()}
 function invalidate(){activeAccountId=null;clear();streets.replaceChildren();identityLabel.textContent='';logout.disabled=true}
 function lock(value){busy=restoring||value;for(const button of document.querySelectorAll('button'))button.disabled=busy;logout.disabled=busy||activeAccountId===null;registration.lock(busy)}
 function changedSession(){invalidate();throw Object.assign(Error('MASTER_SESSION_CHANGED'),{status:409})}
 async function verifyIdentity(expected){
  let identity;
  try{identity=await wire('master')}catch(error){invalidate();throw error}
  if(restoring||!validAccount(identity?.accountId)||identity.accountId!==expected||activeAccountId!==expected)changedSession();
 }
 function verifyBinding(row,expected){
  if(row?.binding&&row.binding.accountId!==expected)changedSession();
 }
 function show(row,retry=false){
  if(!row||typeof row.operatingStreetId!=='string'||!['unbound','pending','committed','closed'].includes(row.registrationState))throw Error('invalid selection');
  selected=row.operatingStreetId;selection.hidden=false;
  const paused=row.paused===true;
  binding.textContent=streetLabel(row)+'：'+(paused?'維護中，暫時不能進入或開店。':'')+({unbound:'尚無店鋪歸屬',pending:'開店紀錄待確認',committed:'已確認店鋪歸屬',closed:'店鋪已閉店（自行關店，或超過 7 天未登入），可以重新開店'}[row.registrationState]);
  reconcile.hidden=paused||row.registrationState!=='pending';
  // E rechecks the binding on entry; this link grants nothing by itself.
  if(!paused&&row.registrationState==='committed'&&/^street-[a-z0-9][a-z0-9-]{0,62}$/.test(selected)){enter.href='/street/'+selected+'/';enter.hidden=false}else{enter.hidden=true;enter.removeAttribute('href')}
  if(!paused)registration.show(row,retry);
 }
 async function selectObserved(id,expected,retry=false){
  await verifyIdentity(expected);
  const row=await wire('street/select',{operatingStreetId:id});
  await verifyIdentity(expected);
  if(row.operatingStreetId!==id)throw Error('scope mismatch');
  verifyBinding(row,expected);show(row,retry);return row;
 }
 function actionFailure(error){clear();if(error.status===401)invalidate();failure(error)}
 async function select(id){
  if(busy||activeAccountId===null)return;const expected=activeAccountId;clear();lock(true);say('');
  try{await selectObserved(id,expected)}catch(error){actionFailure(error)}finally{lock(false)}
 }
 reconcile.addEventListener('click',async()=>{
  if(busy||!selected||activeAccountId===null)return;const id=selected,expected=activeAccountId;clear();lock(true);say('');
  try{
   await verifyIdentity(expected);
   const result=await wire('shop/reconcile',{operatingStreetId:id});
   // Recheck before the follow-up select; never replay under another account.
   await selectObserved(id,expected,result?.state==='pending');
  }catch(error){actionFailure(error)}finally{lock(false)}
 });
 async function registerObserved(scope,input){
  if(busy||restoring||selected!==scope.operatingStreetId||activeAccountId===null)return;
  const expected=activeAccountId,id=scope.operatingStreetId;
  clear();lock(true);say('');
  try{
   await verifyIdentity(expected);
   const preflight=await wire('shop/registration-revision',{operatingStreetId:id});
   if(preflight?.operatingStreetId!==id||preflight.worldId!==scope.worldId||!Number.isSafeInteger(preflight.expectedRevision)||preflight.expectedRevision<1)throw Error('registration scope mismatch');
   await verifyIdentity(expected);
   const result=await wire('shop/register',{operatingStreetId:id,registration:{expectedRevision:preflight.expectedRevision,...input}});
   if(result?.state==='denied'){
    await selectObserved(id,expected);say(result.code==='REGISTRATION_IP_DENIED'?'開店未完成：這個網路位址在這條街已經有營業中的店鋪。':'開店未完成：'+result.code+'。請先查核待確認紀錄。');return;
   }
   if(result?.state!=='committed'||result.accountId!==expected||result.operatingStreetId!==id||result.worldId!==scope.worldId||result.receipt?.worldId!==scope.worldId||!Number.isSafeInteger(result.receipt?.shopId))throw Error('registration receipt unverified');
   const row=await selectObserved(id,expected);
   if(row.registrationState!=='committed'||row.worldId!==scope.worldId||row.binding?.shopId!==result.receipt.shopId||row.binding?.accountId!==expected){clear();throw Error('binding receipt mismatch')}
   say('開店紀錄已確認，可以進入店鋪。');
  }catch(error){actionFailure(error)}finally{lock(false)}
 }
 logout.addEventListener('click',async()=>{
  if(busy||activeAccountId===null)return;const expected=activeAccountId;clear();streets.replaceChildren();identityLabel.textContent='';lock(true);
  try{await verifyIdentity(expected);await wire('master/logout',{});invalidate();location.replace('/platform/login')}catch(error){invalidate();failure(error)}finally{lock(false)}
 });
 async function load(){
  invalidate();lock(true);
  try{
   const identity=await wire('master');if(!validAccount(identity?.accountId))changedSession();
   activeAccountId=identity.accountId;
   const rows=await wire('streets');await verifyIdentity(identity.accountId);
   if(!Array.isArray(rows)||!rows.every(row=>typeof row?.operatingStreetId==='string'))throw Error('invalid streets');
   for(const row of rows)verifyBinding(row,identity.accountId);
   identityLabel.textContent='主帳號已登入';
   document.querySelector('#administration').hidden=identity.administrator!==true;
   streets.replaceChildren();
   if(!rows.length){streets.textContent='目前沒有可選擇的商店街。';return}
   for(const row of rows){
    const button=document.createElement('button');button.type='button';button.textContent=streetLabel(row)+(row.paused===true?'：維護中':'');
    button.addEventListener('click',()=>select(row.operatingStreetId));streets.append(button);
   }
  }catch(error){invalidate();failure(error)}finally{lock(false)}
 }
 // A restored authenticated page must never display the previous session's
 // street/binding snapshot. Clear synchronously and re-authenticate via GET.
 window.addEventListener('pageshow',event=>{
  if(!event.persisted)return;
  restoring=true;invalidate();lock(true);say('正在重新確認登入狀態…');
  location.reload();
 });
 void load();
}
