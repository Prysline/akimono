import {describeStreets,streetCard} from './street-cards.js';
// Presentation only. E owns identity, selection, binding and reconciliation.
const notice=document.querySelector('#notice');
const say=message=>{notice.textContent=message};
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
// A visitor who wants to open a shop, or came from a street, goes back there
// after signing in. Only a street name travels, never an address.
const [,purpose,origin]=/^#(open|street)=(street-[a-z0-9][a-z0-9-]{0,62})$/.exec(location.hash)??[];
if(origin)for(const link of document.querySelectorAll('a[href="/platform/login"],a[href="/platform/register"]'))link.hash=location.hash;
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
    await wire('master/register',credentials);location.assign('/platform/login'+(origin?location.hash:''));
   }else{
    await wire('master/login',credentials);location.assign(origin?'/street/'+origin+'/'+(purpose==='open'?'#open':''):'/platform/streets');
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
 const logout=document.querySelector('#logout'),identityLabel=document.querySelector('#identity');
 const validAccount=id=>typeof id==='string'&&/^account-[a-z0-9][a-z0-9-]{0,62}$/.test(id);
 let activeAccountId=null,restoring=false;
 function invalidate(){activeAccountId=null;streets.replaceChildren();identityLabel.textContent='';logout.disabled=true}
 const changed=()=>{invalidate();return Object.assign(Error('MASTER_SESSION_CHANGED'),{status:409})};
 function present(signed,administrator=false){
  for(const part of document.querySelectorAll('[data-signed-in]'))part.hidden=!signed;
  for(const part of document.querySelectorAll('[data-signed-out]'))part.hidden=signed;
  document.querySelector('#administration').hidden=!administrator;
  identityLabel.textContent=signed?'主帳號已登入':'可以先參觀街道。要開店時，再登入或登記主帳號。';
  logout.disabled=!signed;
 }
 async function load(){
  invalidate();
  try{
   let identity=null;
   try{identity=await wire('master')}catch(error){if(error.status!==401)throw error}
   if(identity&&!validAccount(identity.accountId))throw changed();
   const rows=await wire(identity?'streets':'streets/public');
   if(restoring)return;
   // Another tab may have signed in as somebody else in the meantime.
   if(identity&&rows.some?.(row=>row?.binding&&row.binding.accountId!==identity.accountId))throw changed();
   const cards=describeStreets(rows).map(streetCard);
   activeAccountId=identity?.accountId??null;present(identity!==null,identity?.administrator===true);
   streets.replaceChildren(...cards);
   if(!cards.length)streets.textContent='目前沒有開放的商店街。';
  }catch(error){invalidate();failure(error)}
 }
 logout.addEventListener('click',async()=>{
  if(logout.disabled||activeAccountId===null)return;
  const expected=activeAccountId;invalidate();say('');
  try{
   if((await wire('master')).accountId!==expected)throw changed();
   await wire('master/logout',{});location.replace('/platform/login');
  }catch(error){failure(error)}
 });
 // A restored page must never show the streets of an earlier session.
 window.addEventListener('pageshow',event=>{
  if(!event.persisted)return;
  restoring=true;invalidate();say('正在重新確認登入狀態…');location.reload();
 });
 void load();
}
